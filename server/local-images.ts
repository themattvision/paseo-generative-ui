import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { extname, join } from "node:path";

// IMMAGINI LOCALI (16 novembre 2026): il telefono non legge i file del Mac, quindi un Image("file:///...") o con
// percorso assoluto restava un segnaposto vuoto. Lo fa il BRIDGE (gira nel plugin sul Mac, dove il file esiste) e non
// il programma MCP di ogni chat: le chat già aperte hanno ancora il vecchio programma MCP (letto alla creazione) e
// così funzionano comunque (SINTOMO: nella chat «Porting Prince of Persia» le foto restavano vuote anche dopo la
// prima correzione, che stava solo nel programma MCP). Il file viene letto, rimpicciolito con /usr/bin/sips (solo
// macOS) e incorporato come data URI; il tetto complessivo sulle immagini lo applica index.server.ts.

export const maxImageBytes = 260 * 1024;
const mimeByExtension: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };

/** Percorso reale di un file immagine da Image("/percorso") o file://..., con il decode di %20 se serve. */
export function normalizeImagePath(rawPath: string): string {
  let file = rawPath.startsWith("file://") ? rawPath.slice("file://".length) : rawPath;
  if (!existsSync(file)) {
    try { file = decodeURIComponent(file); } catch { /* percorso non codificato */ }
  }
  return file;
}

// GIF E VIDEO COME IMMAGINI ANIMATE (21 dicembre 2026, richiesta di Matteo: «aggiungiamo il supporto alle gif e ai
// video»). SINTOMO: una GIF sopra il tetto veniva schiacciata da sips in un JPEG fermo; un mp4 dato a Image non si
// vedeva. L'app del telefono non ha un riproduttore video per i plugin (vedi video-slide.tsx), ma il suo Image muove
// le GIF: quindi una GIF troppo pesante si rimpicciolisce RESTANDO GIF (ffmpeg, palette a 64 colori, scala di
// larghezze e fotogrammi al secondo) e un video diventa un breve ciclo animato (primi 6 secondi, muto).
// shortcut: i video lunghi si tagliano ai primi 6 secondi, per vederli interi servono InstagramPost o un file Scambio.
// Homebrew sta in /opt/homebrew su un Mac normale e in ~/homebrew sul Mac mini (senza sudo); il daemon non ha sempre il PATH di Matteo.
const ffmpegBin = process.env.GENERATIVE_UI_FFMPEG
  ?? [ "/opt/homebrew/bin/ffmpeg", join(homedir(), "homebrew/bin/ffmpeg"), "/usr/local/bin/ffmpeg" ].find((candidate) => existsSync(candidate))
  ?? "ffmpeg";
const animatedSteps: Array<[number, number]> = [[360, 12], [300, 10], [240, 10], [200, 8], [160, 8], [120, 6]];
const videoExtensions = new Set(["mp4", "mov", "m4v", "webm"]);

/** Data URI di una GIF animata sotto `limit` byte da una GIF o da un video, oppure null se non ci sta. */
function animatedGif(file: string, limit: number): string | null {
  const folder = mkdtempSync(join(tmpdir(), "genui-gif-"));
  try {
    for (const [width, fps] of animatedSteps) {
      const target = join(folder, `out-${width}.gif`);
      try {
        execFileSync(ffmpegBin, ["-y", "-v", "error", "-t", "6", "-i", file, "-vf",
          `fps=${fps},scale='min(${width},iw)':-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`,
          "-loop", "0", target], { stdio: "ignore", timeout: 60_000 });
      } catch {
        continue;
      }
      const out = readFileSync(target);
      if (out.length <= limit) return `data:image/gif;base64,${out.toString("base64")}`;
    }
    return null;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

export function loadLocalImage(rawPath: string, limit: number = maxImageBytes): string {
  const file = normalizeImagePath(rawPath);
  if (!existsSync(file) || !statSync(file).isFile()) {
    throw new Error(`Image not found: ${file}. The phone cannot read the Mac: pass a file that exists on this computer.`);
  }
  const mime = mimeByExtension[extname(file).slice(1).toLowerCase()];
  const original = readFileSync(file);
  if (mime && original.length <= limit) return `data:${mime};base64,${original.toString("base64")}`;
  const extension = extname(file).slice(1).toLowerCase();
  if (extension === "gif" || videoExtensions.has(extension)) {
    const animated = animatedGif(file, limit);
    if (animated) return animated;
    if (extension !== "gif") throw new Error(`Cannot turn the video ${file} into a loop below ${Math.round(limit / 1024)} KiB: use a shorter or simpler clip.`);
  }
  const folder = mkdtempSync(join(tmpdir(), "genui-img-"));
  try {
    for (const [size, quality] of [[960, 70], [720, 60], [540, 50], [400, 45], [320, 40]]) {
      const target = join(folder, `out-${size}.jpg`);
      try {
        execFileSync("/usr/bin/sips", ["-s", "format", "jpeg", "-s", "formatOptions", String(quality), "-Z", String(size), file, "--out", target], { stdio: "ignore", timeout: 20_000 });
      } catch {
        continue;
      }
      const resized = readFileSync(target);
      if (resized.length <= limit) return `data:image/jpeg;base64,${resized.toString("base64")}`;
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  throw new Error(`Cannot shrink the image ${file} below ${Math.round(limit / 1024)} KiB: use a smaller file.`);
}

// Tetto complessivo sulle immagini incorporate (caratteri base64, lo stesso conteggio di index.server.ts).
// Con molte immagini (un carosello da 13 slide) ognuna ha una quota più piccola di 260 KiB.
const base64Overhead = 1.37;

/** Percorsi di file immagine presenti nel testo: Image("/p"), ma anche elenchi come InstagramPost(["/a.png", "/b.png"]). */
export function localImagePaths(text: string): string[] {
  const paths = new Set<string>();
  for (const match of text.matchAll(/Image\(\s*"((?:file:\/\/)?\/[^"]*)"/g)) paths.add(match[1] ?? "");
  for (const match of text.matchAll(/"((?:file:\/\/)?\/[^"\n]*\.(?:png|jpe?g|gif|webp))"/gi)) paths.add(match[1] ?? "");
  return [...paths];
}

/** Sostituisce ogni percorso locale di immagine del testo OpenUI (Image e InstagramPost) con il data URI del file. */
export function embedLocalImages(text: string, totalBudget: number = 2 * 1024 * 1024): string {
  const found = new Map<string, string>();
  const paths = localImagePaths(text);
  const perImage = Math.max(60 * 1024, Math.min(maxImageBytes, Math.floor(totalBudget / base64Overhead / Math.max(1, paths.length))));
  for (const path of paths) {
    if (!found.has(path)) found.set(path, loadLocalImage(path, perImage));
  }
  let result = text;
  for (const [path, uri] of found) result = result.split(`"${path}"`).join(`"${uri}"`);
  return result;
}
