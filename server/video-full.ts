import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { videoChunkBytes } from "../shared/video.js";
import { normalizeImagePath } from "./local-images.js";
import { readChunk } from "./media-files.js";

// VIDEO COMPLETO (21 dicembre 2026), corretto lo stesso giorno su richiesta di Matteo: in chat NON arriva l'originale
// ma una copia leggera preparata qui con ffmpeg (al massimo 1280 px sul lato lungo, peso massimo 40 MiB, in cache).
// Il file arriva al telefono a pezzi con `video.chunk`. L'originale resta sul Mac e si scarica solo col pulsante
// «Scarica originale» (RPC `media.info` e `media.chunk`, server/media-files.ts).

const run = promisify(execFile);
const dataDirectory = join(process.env.PASEO_PLUGIN_DATA_DIR ?? join(process.env.PASEO_HOME ?? join(homedir(), ".paseo"), "plugin-data", "generative-ui"));
const cacheDirectory = join(dataDirectory, "video-cache");
const binary = (name: string) => [join(homedir(), "homebrew", "bin", name), `/opt/homebrew/bin/${name}`].find((path) => existsSync(path)) ?? name;
const ffmpeg = process.env.GENERATIVE_UI_FFMPEG ?? binary("ffmpeg");
const ffprobe = process.env.GENERATIVE_UI_FFPROBE ?? binary("ffprobe");

const maxStreamBytes = 40 * 1024 * 1024;
const transcodeTimeoutMs = 15 * 60_000;

export type Served = { path: string; kind: "stream"; originalSize: number; size: number; mime: string; durationMs: number; width: number; height: number; hasAudio: boolean; key: string };
export type VideoInfo = Omit<Served, "path"> & { chunkSize: number; chunks: number; poster?: string };

type Probe = { hasAudio: boolean; width: number; height: number; durationMs: number };

/** Stessa formula di video-previews (percorso, dimensione, data di modifica), così la cache si riusa. */
export function fileKey(file: string, size: number, mtimeMs: number): string {
  return createHash("sha256").update([file, size, mtimeMs].join("\0")).digest("hex").slice(0, 32);
}

async function probe(file: string): Promise<Probe> {
  const { stdout } = await run(ffprobe, ["-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height", "-of", "json", file], { timeout: 30_000 });
  const parsed = JSON.parse(stdout) as { streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }>; format?: { duration?: string } };
  const streams = parsed.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === "video");
  const audio = streams.find((stream) => stream.codec_type === "audio");
  return { hasAudio: audio !== undefined, width: video?.width ?? 0, height: video?.height ?? 0, durationMs: Math.round(Number(parsed.format?.duration ?? 0) * 1000) };
}

// Bitrate scelto in modo che anche un video lungo resti sotto il tetto di peso (audio 96 kbit/s compreso).
export function streamBitrate(durationMs: number): number {
  const budget = Math.floor((maxStreamBytes * 8 * 0.9) / Math.max(1, durationMs / 1000)) - 96_000;
  return Math.max(300_000, Math.min(2_000_000, budget));
}

// Scritto su un file provvisorio e poi rinominato, così una copia interrotta non viene mai servita.
async function transcode(file: string, target: string, durationMs: number): Promise<void> {
  mkdirSync(dirname(target), { recursive: true });
  const partial = join(dirname(target), "video.part.mp4");
  await run(ffmpeg, ["-y", "-v", "error", "-i", file, "-map", "0:v:0", "-map", "0:a?", "-vf", "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", "-c:v", "h264_videotoolbox", "-b:v", String(streamBitrate(durationMs)), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", partial], { timeout: transcodeTimeoutMs, maxBuffer: 1024 * 1024 });
  renameSync(partial, target);
}

async function serve(file: string, originalSize: number, id: string): Promise<Served> {
  const source = await probe(file);
  const path = join(cacheDirectory, `stream-${id}`, "video.mp4");
  if (!existsSync(path)) await transcode(file, path, source.durationMs);
  const info = await probe(path);
  const stat = statSync(path);
  return { path, kind: "stream", originalSize, size: stat.size, mime: "video/mp4", durationMs: info.durationMs, width: info.width, height: info.height, hasAudio: info.hasAudio, key: fileKey(path, stat.size, stat.mtimeMs) };
}

// Una sola preparazione per file, le richieste successive (info e pezzi) aspettano la stessa promessa.
const resolved = new Map<string, Promise<Served>>();

export function resolveVideo(rawPath: string): Promise<Served> {
  const file = normalizeImagePath(rawPath);
  if (!existsSync(file) || !statSync(file).isFile()) return Promise.reject(new Error(`Video not found: ${file}`));
  const { size, mtimeMs } = statSync(file);
  const id = fileKey(file, size, mtimeMs);
  let pending = resolved.get(id);
  if (!pending) {
    pending = serve(file, size, id);
    resolved.set(id, pending);
    void pending.catch(() => resolved.delete(id));
  }
  return pending;
}

// Il fotogramma iniziale è opzionale, se non si riesce a farlo l'anteprima resta senza poster.
async function posterOf(rawPath: string): Promise<string | undefined> {
  const file = normalizeImagePath(rawPath);
  try {
    const { size, mtimeMs } = statSync(file);
    const id = fileKey(file, size, mtimeMs);
    const previewPoster = join(cacheDirectory, id, "poster.jpg");
    const target = existsSync(previewPoster) ? previewPoster : join(cacheDirectory, `poster-${id}.jpg`);
    if (!existsSync(target)) await run(ffmpeg, ["-y", "-v", "error", "-i", file, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", target], { timeout: 60_000 });
    return `data:image/jpeg;base64,${readFileSync(target).toString("base64")}`;
  } catch {
    return undefined;
  }
}

export async function videoInfo(rawPath: string): Promise<VideoInfo> {
  const served = await resolveVideo(rawPath);
  return {
    size: served.size,
    chunkSize: videoChunkBytes,
    chunks: Math.ceil(served.size / videoChunkBytes),
    mime: served.mime,
    durationMs: served.durationMs,
    width: served.width,
    height: served.height,
    hasAudio: served.hasAudio,
    kind: served.kind,
    key: served.key,
    originalSize: served.originalSize,
    poster: await posterOf(rawPath),
  };
}

export async function videoChunk(rawPath: string, index: number): Promise<string> {
  const served = await resolveVideo(rawPath);
  return readChunk(served.path, served.size, index);
}
