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
