import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, type FileHandle } from "node:fs/promises";
import { delimiter, isAbsolute, join } from "node:path";
import { Readable } from "node:stream";

// Qualità piena: con 16 kHz mono gli effetti sonori e la musica suonavano come al telefono (26 dicembre 2026).
const sampleRate = 44_100;
const channels = 2;
const pcmBytesPerSecond = sampleRate * channels * 2;
const previewSeconds = 120;
const pcmPreviewBytes = pcmBytesPerSecond * previewSeconds;
// One extra second tells us whether the audio was actually cut, without trusting container duration metadata.
const maxPcmBytes = pcmBytesPerSecond * (previewSeconds + 1);
const maxMp3Bytes = 1024 * 1024;
// Sopra il minuto il bitrate si dimezza: due minuti restano sotto maxMp3Bytes.
const bitrate = (pcmBytes: number) => (pcmBytes <= pcmBytesPerSecond * 60 ? "128k" : "64k");
const timeoutMs = 60_000;

async function findFfmpeg(): Promise<string> {
  const dirs = [...(process.env.PATH || "").split(delimiter), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"];
  for (const dir of dirs) {
    if (!dir || !isAbsolute(dir)) continue;
    const candidate = join(dir, "ffmpeg");
    try { await access(candidate, constants.X_OK); return candidate; } catch { /* try the next location */ }
  }
  throw new Error("Per preparare l'anteprima audio serve FFmpeg, ma non è disponibile su questo computer.");
}

/** Run without a shell. Both output and elapsed time are bounded, including malformed inputs. */
async function convert(executable: string, args: string[], input: Readable | number, limit: number): Promise<Buffer> {
  const stream = typeof input === "number" ? undefined : input;
  const fd = typeof input === "number" ? input : "ignore";
  return new Promise((resolve, reject) => {
    const child = spawn(executable, ["-hide_banner", "-loglevel", "error", "-nostdin", ...args], {
      stdio: ["pipe", "pipe", "ignore", fd],
    });
    const { stdin, stdout } = child;
    if (!stdin || !stdout) {
      child.on("error", () => {});
      child.kill("SIGKILL");
      reject(new Error("Non riesco ad avviare FFmpeg per preparare l'anteprima audio."));
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let failure: Error | undefined;
    const fail = (error: Error) => {
      if (!failure) failure = error;
      stream?.destroy();
      child.kill("SIGKILL");
    };
    const timer = setTimeout(() => fail(new Error("La preparazione dell'anteprima audio ha impiegato troppo tempo.")), timeoutMs);
    stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) return fail(new Error("L'anteprima audio supera la dimensione consentita."));
      chunks.push(chunk);
    });
    stream?.on("error", () => fail(new Error("Non riesco a leggere il file audio.")));
    // FFmpeg may stop reading as soon as it has decoded the preview.
    stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE" && error.code !== "ERR_STREAM_DESTROYED") fail(new Error("Non riesco a leggere il file audio."));
    });
    child.on("error", () => fail(new Error("Non riesco ad avviare FFmpeg per preparare l'anteprima audio.")));
    child.on("close", (code) => {
      clearTimeout(timer);
      stream?.destroy();
      if (failure) reject(failure);
      else if (code !== 0) reject(new Error("Non riesco a convertire questo file: il formato audio potrebbe non essere supportato o il file potrebbe essere danneggiato."));
      else resolve(Buffer.concat(chunks, size));
    });
    if (stream) stream.pipe(stdin);
    else stdin.end();
  });
}

export type AudioPreview = { bytes: Buffer; mime: "audio/wav" | "audio/mpeg"; clipped: boolean };

function isShortPcmWave(wav: Buffer): boolean {
  if (wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") return false;
  let bytesPerSecond = 0;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const chunk = wav.toString("ascii", offset, offset + 4);
    const length = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + length > wav.length) return false;
    if (chunk === "fmt " && length >= 16 && wav.readUInt16LE(start) === 1) {
      bytesPerSecond = wav.readUInt32LE(start + 8);
    }
    if (chunk === "data") {
      return bytesPerSecond > 0 && length > 0 && length <= bytesPerSecond * previewSeconds;
    }
    offset = start + length + (length % 2);
  }
  return false;
}

/** Use the original for small standard PCM WAVs, including TastiNo voice clips. */
export async function loadLocalAudio(file: FileHandle, size: number): Promise<AudioPreview> {
  if (size >= 44 && size <= 256 * 1024) {
    const wav = Buffer.alloc(size);
    const { bytesRead } = await file.read(wav, 0, size, 0);
    if (bytesRead === size && isShortPcmWave(wav)) {
      return { bytes: wav, mime: "audio/wav", clipped: false };
    }
  }
  const ffmpeg = await findFfmpeg();
  // The inherited descriptor supports seeking (for example an M4A with its index at the end).
  // The whitelist prevents nested media references from opening local paths or going online.
  const pcm = await convert(ffmpeg, ["-protocol_whitelist", "fd", "-fd", "3", "-i", "fd:", "-map", "0:a:0", "-vn", "-sn", "-dn", "-t", String(previewSeconds + 1), "-ac", String(channels), "-ar", String(sampleRate), "-f", "s16le", "pipe:1"], file.fd, maxPcmBytes);
  if (!pcm.length) throw new Error("Il file non contiene audio riproducibile.");
  const clipped = pcm.length > pcmPreviewBytes;
  const preview = pcm.subarray(0, pcmPreviewBytes);
  const bytes = await convert(ffmpeg, ["-f", "s16le", "-ar", String(sampleRate), "-ac", String(channels), "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", bitrate(preview.length), "-f", "mp3", "pipe:1"], Readable.from(preview), maxMp3Bytes);
  if (!bytes.length) throw new Error("Non riesco a creare l'anteprima audio.");
  return { bytes, mime: "audio/mpeg", clipped };
}
