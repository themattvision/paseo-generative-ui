import type { ComponentType, ReactNode } from "react";
import type { PluginTheme } from "@getpaseo/plugin";

/**
 * Blocchi fatti con le funzioni dell'iPhone (mappe, calendario, contatti, fotocamera, sensori: 22 dicembre 2026).
 *
 * Il plugin non può importare moduli nativi, quindi l'app Finale pubblica su globalThis `__finaleNativi`
 * (packages/app/src/finale/nativi/ponte.ios.ts in paseo-finale-ios). `componente(nome)` carica il modulo solo al
 * primo uso e ritorna null se quella versione dell'app non lo ha: allora si vede il ripiego di openui/native.tsx.
 * Contratto version 1: cambiarlo richiede di aggiornare entrambi i repo.
 */
export interface NativoInvio {
  /** Quello che si legge nella chat come risposta dell'utente. */
  etichetta: string;
  messaggio: string;
  valori?: unknown;
  immagini?: { data: string; mimeType: string }[];
  /** File già caricati sul computer della chat. */
  allegati?: any[];
}

export interface NativoProps {
  props: Record<string, any>;
  theme: PluginTheme;
  compact: boolean;
  agentId: string;
  /** Uguale finché il blocco è lo stesso: serve a ritrovare un timer dopo uno scorrimento. */
  chiave: string;
  /** Manda all'agente ciò che l'utente ha scelto. Solo dopo un suo tocco. */
  invia: (invio: NativoInvio) => Promise<void>;
  /** Per i componenti legati a una $variabile. */
  value?: any;
  onChange?: (value: any) => void;
  children?: ReactNode;
}

export interface FinaleNativi {
  version: 1;
  componente(nome: string): ComponentType<NativoProps> | null;
}

export function getNativo(nome: string): ComponentType<NativoProps> | null {
  const bridge = (globalThis as unknown as { __finaleNativi?: FinaleNativi }).__finaleNativi;
  return bridge?.version === 1 ? bridge.componente(nome) : null;
}
