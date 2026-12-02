import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { normalizeImagePath } from "./local-images.js";

// ANTEPRIME VIDEO (29 novembre 2026). Un mp4 da 13 a 28 MB non passa dall'RPC: il plugin ne prepara una versione
// leggera (H.264 con l'encoder hardware del Mac, 540 px di larghezza, circa 0,8 Mbit/s, massimo 60 secondi) e un
// fotogramma iniziale, li tiene in cache su disco (per percorso, dimensione e data di modifica) e li serve alla
// slide che si sta guardando. L'originale non si tocca. Sotto il tetto di `maxPreviewBytes` il video arriva intero;
// se anche alla qualità minima lo supera, la slide resta un fermo immagine con l'icona play (degrado gentile).

const run = promisify(execFile);
const dataDirectory = join(process.env.PASEO_PLUGIN_DATA_DIR ?? join(process.env.PASEO_HOME ?? join(homedir(), ".paseo"), "plugin-data", "generative-ui"));
const cacheDirectory = join(dataDirectory, "video-cache");
const ffmpeg = process.env.GENERATIVE_UI_FFMPEG ?? (existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg");
const ffprobe = process.env.GENERATIVE_UI_FFPROBE ?? (existsSync("/opt/homebrew/bin/ffprobe") ? "/opt/homebrew/bin/ffprobe" : "ffprobe");

export const maxPreviewBytes = 6 * 1024 * 1024;
export const maxPreviewSeconds = 60;
// Livelli di qualità tentati in ordine: larghezza e bitrate video.
const ladder: Array<[number, string]> = [[540, "800k"], [432, "450k"], [360, "280k"]];

export type PreparedVideo = { dir: string; hasAudio: boolean; clipped: boolean; previewOk: boolean };
const inFlight = new Map<string, Promise<PreparedVideo>>();

function cacheKey(file: string): string {
  const info = statSync(file);
  return createHash("sha256").update([file, info.size, info.mtimeMs].join("\0")).digest("hex").slice(0, 32);
}

async function probe(file: string): Promise<{ hasAudio: boolean; duration: number }> {
  const { stdout } = await run(ffprobe, ["-v", "error", "-show_entries", "stream=codec_type:format=duration", "-of", "json", file], { timeout: 20_000 });
  const parsed = JSON.parse(stdout) as { streams?: Array<{ codec_type?: string }>; format?: { duration?: string } };
  return { hasAudio: (parsed.streams ?? []).some((stream) => stream.codec_type === "audio"), duration: Number(parsed.format?.duration ?? 0) };
}

async function prepare(file: string): Promise<PreparedVideo> {
  if (!existsSync(file) || !statSync(file).isFile()) throw new Error(`Video not found: ${file}`);
  const dir = join(cacheDirectory, cacheKey(file));
  const metaFile = join(dir, "meta.json");
  if (existsSync(metaFile)) {
    try { return { dir, ...(JSON.parse(readFileSync(metaFile, "utf8")) as Omit<PreparedVideo, "dir">) }; } catch { /* cache rovinata: si rifà */ }
  }
  mkdirSync(dir, { recursive: true });
  const { hasAudio, duration } = await probe(file);
  const clipped = duration > maxPreviewSeconds;
  await run(ffmpeg, ["-y", "-v", "error", "-i", file, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", join(dir, "poster.jpg")], { timeout: 30_000 });
  let previewOk = false;
  for (const [width, bitrate] of ladder) {
    const target = join(dir, "preview.mp4");
    const audio = hasAudio ? ["-c:a", "aac", "-b:a", "64k", "-ac", "2"] : ["-an"];
    try {
      await run(ffmpeg, ["-y", "-v", "error", "-i", file, "-t", String(maxPreviewSeconds), "-vf", `scale='min(${width},iw)':-2`, "-c:v", "h264_videotoolbox", "-b:v", bitrate, "-pix_fmt", "yuv420p", ...audio, "-movflags", "+faststart", target], { timeout: 180_000 });
    } catch {
      continue;
    }
    if (statSync(target).size <= maxPreviewBytes) { previewOk = true; break; }
  }
  const meta = { hasAudio, clipped, previewOk };
  writeFileSync(metaFile, JSON.stringify(meta));
  return { dir, ...meta };
}

export function prepareVideo(rawPath: string): Promise<PreparedVideo> {
  const file = normalizeImagePath(rawPath);
  let pending = inFlight.get(file);
  if (!pending) {
    pending = prepare(file);
    inFlight.set(file, pending);
    void pending.finally(() => inFlight.delete(file)).catch(() => undefined);
  }
  return pending;
}

export function posterDataUri(prepared: PreparedVideo): string {
  return `data:image/jpeg;base64,${readFileSync(join(prepared.dir, "poster.jpg")).toString("base64")}`;
}

export function previewDataUri(prepared: PreparedVideo): string {
  return `data:video/mp4;base64,${readFileSync(join(prepared.dir, "preview.mp4")).toString("base64")}`;
}
