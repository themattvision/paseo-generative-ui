import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

// VIDEO NELLE SLIDE DI InstagramPost (29 novembre 2026). Come per le immagini la riga del blocco porta solo il percorso
// del file; il plugin, che gira sul Mac, prepara una versione leggera per l'anteprima (ffmpeg, cache su disco) e la
// serve con due RPC: `video.poster` (fotogramma iniziale + info, piccolo e veloce) e `video.load` (il video vero,
// chiesto solo per la slide che si sta guardando e le sue vicine).

export const videoExtensions = ["mp4", "mov", "m4v", "webm"] as const;
const videoPattern = new RegExp(`\\.(?:${videoExtensions.join("|")})(?:\\?.*)?$`, "i");

/** Vero se il riferimento (percorso locale o URL) punta a un file video, riconosciuto dall'estensione. */
export const isVideoPath = (value: unknown): value is string => typeof value === "string" && videoPattern.test(value);

/** Percorsi assoluti di file video presenti nel testo OpenUI (per esempio dentro InstagramPost). */
export function localVideoPaths(text: string): string[] {
  const paths = new Set<string>();
  for (const match of text.matchAll(new RegExp(`"((?:file:\\/\\/)?\\/[^"\\n]*\\.(?:${videoExtensions.join("|")}))"`, "gi"))) paths.add(match[1] ?? "");
  return [...paths];
}

export const loadVideoPoster = defineRpc({
  name: "video.poster",
  input: z.object({ path: z.string().min(1).max(2048) }),
  output: z.object({ ok: z.boolean(), poster: z.string().optional(), hasAudio: z.boolean(), message: z.string().optional() }),
});

export const loadVideo = defineRpc({
  name: "video.load",
  input: z.object({ path: z.string().min(1).max(2048) }),
  output: z.object({ ok: z.boolean(), uri: z.string().optional(), hasAudio: z.boolean(), clipped: z.boolean(), message: z.string().optional() }),
});

// VIDEO COMPLETO (21 dicembre 2026). Il file intero arriva a pezzi da 1 MiB grezzi (circa 1,4 MB in base64).
export const videoChunkBytes = 1024 * 1024;

export const loadVideoInfo = defineRpc({
  name: "video.info",
  input: z.object({ path: z.string().min(1).max(2048) }),
  output: z.object({
    size: z.number(),
    chunkSize: z.number(),
    chunks: z.number(),
    mime: z.string(),
    durationMs: z.number(),
    width: z.number(),
    height: z.number(),
    hasAudio: z.boolean(),
    kind: z.enum(["original", "hq"]),
    key: z.string(),
    poster: z.string().optional(),
  }),
});

export const loadVideoChunk = defineRpc({
  name: "video.chunk",
  input: z.object({ path: z.string().min(1).max(2048), index: z.number().int().min(0) }),
  output: z.object({ data: z.string() }),
});
