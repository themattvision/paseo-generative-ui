import { createHmac, timingSafeEqual } from "node:crypto";
import { constants, type BigIntStats } from "node:fs";
import { open, realpath, stat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseOpenUi } from "../shared/openui-signatures.js";
import { loadLocalAudio } from "./local-audio.js";

function localSources(source: string): Set<string> {
  const paths = new Set<string>();
  function collect(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("typeName" in value && value.typeName === "Audio" && "props" in value) {
      const props = value.props;
      if (props && typeof props === "object" && "src" in props && typeof props.src === "string") paths.add(props.src);
    }
    for (const child of Object.values(value)) collect(child);
  }
  if (source.includes("Audio")) collect(parseOpenUi(source).root);
  return paths;
}

async function resolveSource(src: string) {
  let path = src;
  try {
    if (path.startsWith("file://")) path = fileURLToPath(path);
  } catch {
    throw new Error("Il percorso del file audio non è valido.");
  }
  if (!isAbsolute(path) || path.includes("\0")) throw new Error("Indica il percorso assoluto di un file audio locale.");
  try {
    return await realpath(path);
  } catch {
    throw new Error("Il file audio non è più disponibile. Verifica che sia ancora sul computer.");
  }
}

function signSource(src: string, path: string, info: BigIntStats, secret: string) {
  if (!info.isFile()) throw new Error("Indica un file audio, per esempio WAV, MP3 o M4A.");
  const identity = [src, path, info.dev, info.ino, info.size, info.mtimeNs].join("\0");
  return createHmac("sha256", secret).update(identity).digest("hex");
}

export async function authorizeAudioSources(source: string, secret: string): Promise<Record<string, string> | undefined> {
  const paths = localSources(source);
  if (!paths.size) return undefined;
  const entries = await Promise.all([...paths].map(async (src) => {
    const path = await resolveSource(src);
    return [src, signSource(src, path, await stat(path, { bigint: true }), secret)];
  }));
  return Object.fromEntries(entries);
}

export function createAudioLoader(secret: string) {
  const pending = new Map<string, ReturnType<typeof loadLocalAudio>>();
  return async ({ src, signature }: { src: string; signature: string }) => {
    try {
      const path = await resolveSource(src);
      const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
      try {
        const info = await file.stat({ bigint: true });
        const expected = signSource(src, path, info, secret);
        if (!timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"))) {
          throw new Error("Il file audio è cambiato. Aggiungilo di nuovo alla chat per ascoltarlo.");
        }
        let job = pending.get(signature);
        if (!job) {
          job = loadLocalAudio(file, Number(info.size)).finally(() => pending.delete(signature));
          pending.set(signature, job);
        }
        const { bytes, mime, clipped } = await job;
        return { ok: true as const, base64: bytes.toString("base64"), mime, clipped };
      } finally {
        await file.close();
      }
    } catch (error) {
      const message = error instanceof Error && !("code" in error) ? error.message : "Non riesco ad aprire il file audio. Verifica che sia ancora disponibile.";
      return { ok: false as const, message };
    }
  };
}
