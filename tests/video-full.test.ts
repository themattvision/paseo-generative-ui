import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { videoChunkBytes } from "../shared/video.js";
import { streamBitrate, videoChunk, videoInfo } from "../server/video-full.js";
import { mediaChunk, mediaInfo } from "../server/media-files.js";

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

  // In chat arriva la copia leggera, mai l'originale.
  const stream = await readAll(mp4);
  assert.equal(stream.info.kind, "stream", "il telefono riceve la copia leggera");
  assert.equal(stream.info.originalSize, readFileSync(mp4).length, "originalSize è il peso del file vero");
  assert.equal(stream.info.chunkSize, videoChunkBytes);
  assert.equal(stream.info.chunks, Math.ceil(stream.info.size / videoChunkBytes), "chunks deve essere ceil(size / chunkSize)");
  assert.equal(stream.info.hasAudio, true, "l'audio deve essere riconosciuto");
  assert.equal(stream.info.width, 640);
  assert.ok(Math.abs(stream.info.durationMs - 3000) < 300, "durata circa 3 secondi");
  assert.equal(stream.info.mime, "video/mp4");
  assert.match(stream.info.key, /^[0-9a-f]{32}$/);
  assert.ok(stream.info.poster?.startsWith("data:image/jpeg;base64,"), "il poster è un JPEG");
  assert.equal(stream.bytes.length, stream.info.size);
  assert.notEqual(sha256(stream.bytes), sha256(readFileSync(mp4)), "la copia leggera non è l'originale");
  await assert.rejects(videoChunk(mp4, stream.info.chunks), /out of range/, "un pezzo fuori elenco va rifiutato");

  // L'originale si scarica a parte, a pezzi, identico byte per byte.
  const media = mediaInfo(mp4);
  assert.equal(media.kind, "video");
  assert.equal(media.name, "clip.mp4");
  assert.equal(media.size, readFileSync(mp4).length);
  assert.ok(media.chunks >= 2, "il test deve produrre più pezzi");
  const parts: Buffer[] = [];
  for (let index = 0; index < media.chunks; index += 1) parts.push(Buffer.from(await mediaChunk(mp4, index), "base64"));
  assert.equal(sha256(Buffer.concat(parts)), sha256(readFileSync(mp4)), "i pezzi dell'originale concatenati devono essere identici al file");
  await assert.rejects(mediaChunk(mp4, media.chunks), /out of range/);

  const zip = join(dir, "pacchetto.zip");
  writeFileSync(zip, Buffer.from("PK\u0003\u0004prova"));
  assert.equal(mediaInfo(zip).kind, "zip");
  assert.equal(mediaInfo(join(dir, "clip.webm")).kind, "video");

  // Tetto di peso: un video lungo scende di bitrate ma mai sotto il minimo.
  assert.equal(streamBitrate(60_000), 2_000_000);
  assert.ok(streamBitrate(3600_000) < 500_000);
  assert.equal(streamBitrate(100_000_000), 300_000);

  const webmStream = await readAll(webm);
  assert.equal(webmStream.info.kind, "stream");
  assert.equal(webmStream.bytes.length, webmStream.info.size);
  assert.equal(webmStream.bytes.subarray(4, 8).toString("latin1"), "ftyp", "la copia è un contenitore mp4");
  const served = join(dir, "served.mp4");
  writeFileSync(served, webmStream.bytes);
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
