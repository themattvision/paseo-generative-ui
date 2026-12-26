import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { atEnd } from "./openui/video-utils.js";
import { getFinaleAudio, type FinaleAudio, type FinaleAudioState } from "./finale-audio.js";

/**
 * Riproduzione dell'audio dentro il blocco, ovunque con lo stesso contratto (26 dicembre 2026).
 *
 * - Finale iPhone: il ponte dell'app (`finale-audio.ts`).
 * - App Paseo ufficiale su telefono: il bundle non può importare expo-audio, ma l'app lo ha già compilato (57.0.5 nella
 *   0.22.4) ed Expo pubblica i moduli nativi su `globalThis.expo.modules`, lo stesso posto da cui li legge
 *   `requireNativeModule`. L'audio arriva come data URI: su iOS lo converte il modulo stesso.
 * - Web e desktop: l'elemento Audio del browser.
 *
 * Se il modulo non c'è `getAudio()` ritorna null e il blocco lo dice, senza rompersi.
 */
interface NativeStatus {
  isLoaded: boolean;
  playing: boolean;
  currentTime: number;
  duration: number;
  error?: string | null;
}

interface NativePlayer {
  currentStatus: NativeStatus;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  release: () => void;
  addListener: (event: "playbackStatusUpdate", listener: (status: NativeStatus) => void) => { remove: () => void };
}

interface ExpoAudioModule {
  AudioPlayer: new (source: { uri: string }, updateInterval: number, keepSession: boolean, buffer: number) => NativePlayer;
  setAudioModeAsync: (mode: Record<string, unknown>) => Promise<void>;
}

type ExpoModules = { ExpoAudio?: ExpoAudioModule; ExpoTwoWayAudio?: { isRecording?: () => boolean } };

const expoModules = () => (globalThis as unknown as { expo?: { modules?: ExpoModules } }).expo?.modules;

const EMPTY = { status: "loading" as FinaleAudioState["status"], playing: false, currentTime: 0, duration: 0 };

async function playNative(modules: ExpoModules, player: NativePlayer) {
  // Con la suoneria spenta si deve sentire lo stesso. Mentre si detta la sessione audio è della dettatura: non la tocco.
  if (!modules.ExpoTwoWayAudio?.isRecording?.()) {
    await modules.ExpoAudio!
      .setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, interruptionMode: "duckOthers" })
      .catch(() => undefined);
  }
  const { currentTime, duration } = player.currentStatus;
  if (atEnd(currentTime, duration)) await player.seekTo(0);
  player.play();
}

function useNativeAudio({ uri }: { uri: string }): FinaleAudioState {
  const [state, setState] = useState(EMPTY);
  const player = useRef<NativePlayer | null>(null);
  const fail = () => setState((value) => ({ ...value, status: "error", playing: false }));

  useEffect(() => {
    setState(EMPTY);
    let created: NativePlayer;
    try {
      created = new (expoModules()!.ExpoAudio!.AudioPlayer)({ uri }, 100, false, 0);
    } catch {
      fail();
      return;
    }
    player.current = created;
    const update = (next: NativeStatus) => setState({
      status: next.error ? "error" : next.isLoaded ? "ready" : "loading",
      playing: next.playing,
      currentTime: next.currentTime,
      duration: next.duration,
    });
    const subscription = created.addListener("playbackStatusUpdate", (next) => update({ ...created.currentStatus, ...next }));
    update(created.currentStatus);
    return () => {
      player.current = null;
      subscription.remove();
      created.release();
    };
  }, [uri]);

  return {
    ...state,
    toggle: () => {
      const target = player.current;
      if (!target) return;
      if (state.playing) target.pause();
      else playNative(expoModules()!, target).catch(() => { if (player.current === target) fail(); });
    },
    seek: (seconds) => void player.current?.seekTo(Math.max(0, seconds)).catch(() => undefined),
  };
}

// Il tsconfig del plugin non ha i tipi del DOM.
interface WebAudio {
  paused: boolean;
  currentTime: number;
  duration: number;
  error: unknown;
  readyState: number;
  play: () => Promise<void>;
  pause: () => void;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

const WEB_EVENTS = ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "seeked", "error"];

function useWebAudio({ uri }: { uri: string }): FinaleAudioState {
  const [state, setState] = useState(EMPTY);
  const element = useRef<WebAudio | null>(null);

  useEffect(() => {
    const audio = new (globalThis as unknown as { Audio: new (src: string) => WebAudio }).Audio(uri);
    element.current = audio;
    const update = () => setState({
      status: audio.error ? "error" : audio.readyState > 0 ? "ready" : "loading",
      playing: !audio.paused,
      currentTime: audio.currentTime,
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
    });
    update();
    for (const event of WEB_EVENTS) audio.addEventListener(event, update);
    return () => {
      for (const event of WEB_EVENTS) audio.removeEventListener(event, update);
      audio.pause();
      element.current = null;
    };
  }, [uri]);

  return {
    ...state,
    toggle: () => {
      const audio = element.current;
      if (!audio) return;
      // Se il browser rifiuta l'avvio automatico resta il tasto play, e un tocco basta.
      if (audio.paused) audio.play().catch(() => undefined);
      else audio.pause();
    },
    seek: (seconds) => { if (element.current) element.current.currentTime = Math.max(0, seconds); },
  };
}

const webAudio: FinaleAudio = { version: 1, useAudio: useWebAudio };
const nativeAudio: FinaleAudio = { version: 1, useAudio: useNativeAudio };

export function getAudio(): FinaleAudio | null {
  if (Platform.OS === "web") return webAudio;
  return getFinaleAudio() ?? (expoModules()?.ExpoAudio?.AudioPlayer ? nativeAudio : null);
}
