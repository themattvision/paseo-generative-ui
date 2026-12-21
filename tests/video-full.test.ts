import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { videoChunkBytes } from "../shared/video.js";
import { videoChunk, videoInfo } from "../server/video-full.js";

// Fixture reali create con ffmpeg (lavfi), nessuna rete.
const binary = (name: string) => [join(homedir(), "homebrew", "bin", name), `/opt/homebrew/bin/${name}`].find((path) => existsSync(path)) ?? name;
const ffmpeg = process.env.GENERATIVE_UI_FFMPEG ?? binary("ffmpeg");
const ffprobe = process.env.GENERATIVE_UI_FFPROBE ?? binary("ffprobe");
const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

const dir = mkdtempSync(join(tmpdir(), "video-full-test-"));
// Rumore: un test pattern si comprime troppo e non supererebbe 1 MiB.
const source = ["-f", "lavfi", "-i", "color=c=gray:size=640x360:rate=25:duration=3,noise=alls=100:allf=t+u", "-f", "lavfi", "-i", "sine=frequency=440:duration=3"];

async function main() {
try {
  const mp4 = join(dir, "clip.mp4");
  const webm = join(dir, "clip.webm");
  // 4 Mbit/s: il file supera 1 MiB e quindi arriva in più pezzi.
  execFileSync(ffmpeg, ["-y", "-v", "error", ...source, "-c:v", "libx264", "-b:v", "4M", "-pix_fmt", "yuv420p", "-c:a", "aac", mp4], { timeout: 120_000 });
  execFileSync(ffmpeg, ["-y", "-v", "error", ...source, "-c:v", "libvpx", "-b:v", "1M", "-c:a", "libopus", webm], { timeout: 120_000 });

  const readAll = async (file: string) => {
    const info = await videoInfo(file);
    const parts: Buffer[] = [];
    for (let index = 0; index < info.chunks; index += 1) parts.push(Buffer.from(await videoChunk(file, index), "base64"));
    return { info, bytes: Buffer.concat(parts) };
  };

  const original = await readAll(mp4);
  assert.equal(original.info.kind, "original", "un mp4 h264 con audio aac deve essere servito tale e quale");
  assert.equal(original.info.chunkSize, videoChunkBytes);
  assert.equal(original.info.chunks, Math.ceil(original.info.size / videoChunkBytes), "chunks deve essere ceil(size / chunkSize)");
  assert.ok(original.info.chunks >= 2, "il test deve produrre più pezzi");
  assert.equal(original.info.hasAudio, true, "l'audio deve essere riconosciuto");
  assert.equal(original.info.width, 640);
  assert.ok(Math.abs(original.info.durationMs - 3000) < 300, "durata circa 3 secondi");
  assert.equal(original.info.mime, "video/mp4");
  assert.match(original.info.key, /^[0-9a-f]{32}$/);
  assert.ok(original.info.poster?.startsWith("data:image/jpeg;base64,"), "il poster è un JPEG");
  assert.equal(original.bytes.length, original.info.size);
  assert.equal(sha256(original.bytes), sha256(readFileSync(mp4)), "i pezzi concatenati devono essere identici al file");
  await assert.rejects(videoChunk(mp4, original.info.chunks), /out of range/, "un pezzo fuori elenco va rifiutato");

  const hq = await readAll(webm);
  assert.equal(hq.info.kind, "hq", "un webm va trasformato in copia di alta qualità");
  assert.equal(hq.bytes.length, hq.info.size);
  assert.equal(hq.bytes.subarray(4, 8).toString("latin1"), "ftyp", "la copia è un contenitore mp4");
  const served = join(dir, "served.mp4");
  writeFileSync(served, hq.bytes);
  const format = execFileSync(ffprobe, ["-v", "error", "-show_entries", "format=format_name", "-of", "csv=p=0", served], { encoding: "utf8" });
  assert.match(format, /mp4/, "ffprobe legge la copia come mp4");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
