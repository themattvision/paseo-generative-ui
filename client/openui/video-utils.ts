// Funzioni pure del lettore video completo (video-player.tsx): tempo, tocco sulla barra, pezzi base64.

/** Millisecondi in «mm:ss» (valori non validi diventano 00:00). */
export function formatTime(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Posizione in millisecondi di un punto della barra (x in punti dal bordo sinistro), limitata fra 0 e la durata. */
export function positionFromX(x: number, width: number, durationMs: number): number {
  if (!(width > 0) || !(durationMs > 0)) return 0;
  const ratio = Math.min(1, Math.max(0, x / width));
  return Math.round(ratio * durationMs);
}

/** Pezzo del video (base64 da video.chunk) in byte. */
export function decodeChunk(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
