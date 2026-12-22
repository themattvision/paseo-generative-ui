/**
 * Lettore audio nativo di Finale iPhone (22 dicembre 2026).
 *
 * Il bundle del plugin non può importare expo-audio, quindi l'app Finale pubblica su globalThis `__finaleAudio`
 * (packages/app/src/finale/audio/intelligent-ui-audio-bridge.tsx in paseo-finale). Senza ponte (app Paseo normale,
 * vecchia versione di Finale) `getFinaleAudio()` ritorna null e il blocco audio mostra il messaggio desktop.
 * Contratto version 1: currentTime, duration e seek sono in secondi. Cambiarlo richiede di aggiornare entrambi i repo.
 */
export interface FinaleAudioState {
  status: "loading" | "ready" | "error";
  playing: boolean;
  currentTime: number;
  duration: number;
  toggle: () => void;
  seek: (seconds: number) => void;
}

export interface FinaleAudio {
  version: 1;
  useAudio: (args: { uri: string }) => FinaleAudioState;
}

export function getFinaleAudio(): FinaleAudio | null {
  const bridge = (globalThis as unknown as { __finaleAudio?: FinaleAudio }).__finaleAudio;
  return bridge?.version === 1 ? bridge : null;
}
