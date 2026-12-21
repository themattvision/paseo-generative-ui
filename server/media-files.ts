import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { open } from "node:fs/promises";
import { basename, extname } from "node:path";
import { videoChunkBytes, type MediaKind } from "../shared/video.js";
import { normalizeImagePath } from "./local-images.js";

// ORIGINALE DI QUALUNQUE FILE, A PEZZI (21 dicembre 2026). Stessa idea del video completo: pezzi da 1 MiB in base64,
// uno alla volta, così la dimensione non è limitata dal messaggio RPC. Il tipo si riconosce dall'estensione.

const kinds: Record<string, [MediaKind, string]> = {
  mp4: ["video", "video/mp4"], mov: ["video", "video/quicktime"], m4v: ["video", "video/x-m4v"], webm: ["video", "video/webm"],
  png: ["photo", "image/png"], jpg: ["photo", "image/jpeg"], jpeg: ["photo", "image/jpeg"], gif: ["photo", "image/gif"], webp: ["photo", "image/webp"], heic: ["photo", "image/heic"],
  mp3: ["audio", "audio/mpeg"], m4a: ["audio", "audio/mp4"], wav: ["audio", "audio/wav"], aac: ["audio", "audio/aac"], flac: ["audio", "audio/flac"],
  zip: ["zip", "application/zip"], pdf: ["file", "application/pdf"],
};

export function mediaKindOf(file: string): { kind: MediaKind; mime: string } {
  const [kind, mime] = kinds[extname(file).slice(1).toLowerCase()] ?? ["file", "application/octet-stream"];
  return { kind, mime };
}

function statOf(rawPath: string) {
  const file = normalizeImagePath(rawPath);
  if (!existsSync(file) || !statSync(file).isFile()) throw new Error(`File not found: ${file}`);
  return { file, stat: statSync(file) };
}

export function mediaInfo(rawPath: string) {
  const { file, stat } = statOf(rawPath);
  return {
    size: stat.size,
    chunkSize: videoChunkBytes,
    chunks: Math.ceil(stat.size / videoChunkBytes),
    name: basename(file),
    ...mediaKindOf(file),
    key: createHash("sha256").update([file, stat.size, stat.mtimeMs].join("\0")).digest("hex").slice(0, 32),
  };
}

/** Un pezzo di un file qualunque (base64). Usata anche dal video, che serve la sua copia leggera con lo stesso formato. */
export async function readChunk(file: string, size: number, index: number): Promise<string> {
  const chunks = Math.ceil(size / videoChunkBytes);
  if (!Number.isInteger(index) || index < 0 || index >= chunks) throw new Error(`Chunk ${index} out of range (0 to ${chunks - 1}).`);
  const start = index * videoChunkBytes;
  const length = Math.min(videoChunkBytes, size - start);
  const handle = await open(file, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, start);
    if (bytesRead !== length) throw new Error("File changed while it was being read.");
    return buffer.toString("base64");
  } finally {
    await handle.close();
  }
}

export function mediaChunk(rawPath: string, index: number): Promise<string> {
  const { file, stat } = statOf(rawPath);
  return readChunk(file, stat.size, index);
}
