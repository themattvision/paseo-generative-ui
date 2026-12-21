import type { ReactElement } from "react";

/**
 * Lettore video nativo di Finale iPhone (29 novembre 2026).
 *
 * Il bundle del plugin non può importare expo-video, quindi l'app Finale pubblica su globalThis `__finaleVideo`
 * (packages/app/src/finale/video/intelligent-ui-video-bridge.tsx in paseo-finale-ios). Senza ponte (app Paseo
 * normale, vecchia versione di Finale) `getFinaleVideo()` ritorna null e la slide resta un fermo immagine.
 * Il video si passa come data URI: il ponte lo scrive in un file della cache e lo riproduce in loop.
 * Contratto version 1: cambiarlo richiede di aggiornare entrambi i repo.
 */
export interface FinaleVideo {
  version: 1;
  Video: (props: { uri: string; playing: boolean; muted: boolean; style?: unknown }) => ReactElement | null;
}

export function getFinaleVideo(): FinaleVideo | null {
  const bridge = (globalThis as unknown as { __finaleVideo?: FinaleVideo }).__finaleVideo;
  return bridge?.version === 1 ? bridge : null;
}

/**
 * Contratto version 2 (21 dicembre 2026), video completo a pezzi. `prepare` riceve i pezzi in base64 (readChunk),
 * li scrive in un file della cache dell'app e ritorna il suo file:// uri. `Player` riproduce quel file con audio;
 * `seekToMs` è un comando: per saltare si cambia `seekNonce`. Va aggiornato insieme al repo di Finale iPhone.
 */
export interface FinaleVideoStatus {
  positionMs: number;
  durationMs: number;
  playing: boolean;
  ended: boolean;
  hasAudio: boolean;
  loading: boolean;
}

export interface FinaleVideoV2 {
  version: 2;
  prepare(args: {
    key: string;
    size: number;
    chunks: number;
    readChunk: (index: number) => Promise<string>;
    onProgress?: (done: number, total: number) => void;
    /** Con un nome il file va in una cartella propria con quel nome (originali di ogni tipo). */
    fileName?: string;
    /** Se ritorna true la scrittura si ferma (pulsante Annulla) e il file parziale si cancella. */
    cancelled?: () => boolean;
  }): Promise<string>;
  /** Aree di sicurezza di iOS, da usare come margini dei comandi a schermo intero. */
  useInsets(): { top: number; right: number; bottom: number; left: number };
  /** Salva nella libreria Foto. `denied` se manca il permesso. */
  saveToPhotos(uri: string): Promise<"saved" | "denied">;
  /** Foglio di condivisione di iOS (da lì «Salva su File»). */
  shareFile(uri: string, mime?: string): Promise<void>;
  Player(props: {
    uri: string;
    playing: boolean;
    muted: boolean;
    loop?: boolean;
    contentFit?: "contain" | "cover";
    seekToMs?: number | null;
    seekNonce?: number;
    onStatus?: (status: FinaleVideoStatus) => void;
    style?: unknown;
  }): ReactElement | null;
}

/** Il contratto v2 è il campo `v2` dello stesso oggetto `__finaleVideo`. Con Finale vecchio il campo manca e ritorna null. */
export function getFinaleVideoV2(): FinaleVideoV2 | null {
  const v2 = (globalThis as unknown as { __finaleVideo?: { v2?: FinaleVideoV2 } }).__finaleVideo?.v2;
  return v2?.version === 2 ? v2 : null;
}
