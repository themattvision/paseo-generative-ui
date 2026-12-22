import type { ReactElement } from "react";

/**
 * Visualizzatore HTML nativo di Finale iPhone (22 dicembre 2026).
 *
 * Il bundle del plugin non può importare react-native-webview, quindi l'app Finale pubblica su globalThis
 * `__finaleHtml` (packages/app/src/finale/html/intelligent-ui-html-bridge.tsx in paseo-finale). Senza ponte
 * `getFinaleHtml()` ritorna null e il blocco HTML mostra il messaggio «Spec non visualizzabile».
 * Contratto version 1: cambiarlo richiede di aggiornare entrambi i repo.
 */
export interface FinaleHtml {
  version: 1;
  Html: (props: { html: string; height: number }) => ReactElement;
}

export function getFinaleHtml(): FinaleHtml | null {
  const bridge = (globalThis as unknown as { __finaleHtml?: FinaleHtml }).__finaleHtml;
  return bridge?.version === 1 ? bridge : null;
}
