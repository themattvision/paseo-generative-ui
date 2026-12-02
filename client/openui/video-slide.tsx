import { createElement, useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, Text, View } from "react-native";
import { Icon as PaseoIcon } from "@getpaseo/plugin/client/ui";
import { useRpc } from "@getpaseo/plugin/client";
import { loadVideo, loadVideoPoster } from "../../shared/video.js";
import { space } from "../ds/tokens.js";
import { getFinaleVideo } from "../finale-video.js";
import { isLocalImagePath } from "./local-image.js";

// VIDEO NELLE SLIDE DI InstagramPost (29 novembre 2026, richiesta di Matteo: «supporti anche i video, in loop solo
// quello che sto guardando, con il pulsante volume piccolo in basso a sinistra come Instagram»). Il fotogramma
// iniziale arriva sempre (RPC video.poster, piccolo); il video vero (RPC video.load, versione leggera preparata
// dal plugin con ffmpeg) si chiede solo per la slide attiva e le sue vicine, e si riproduce in loop e muto SOLO
// sulla slide attiva: le altre tornano al fermo immagine. Il riproduttore è l'elemento <video> del browser, quindi
// funziona su Paseo desktop e web; l'app nativa del telefono non offre ai plugin un riproduttore video, e lì la slide
// resta un fermo immagine con l'icona play (vedi CLAUDE.md, sezione video).

type PosterInfo = { poster?: string; hasAudio: boolean };
type VideoInfo = { uri?: string; hasAudio: boolean };

const posters = new Map<string, PosterInfo>();
const videos = new Map<string, VideoInfo>();
const inFlight = new Map<string, Promise<unknown>>();
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(key: string, job: () => Promise<T>): Promise<T> {
  let pending = inFlight.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = queue.then(job);
    queue = pending.catch(() => undefined);
    inFlight.set(key, pending);
    void pending.finally(() => inFlight.delete(key)).catch(() => undefined);
  }
  return pending;
}

/** Fotogramma iniziale e presenza dell'audio di un video locale del Mac. */
export function useVideoPoster(path: string): PosterInfo | undefined {
  const load = useRpc(loadVideoPoster);
  const loadRef = useRef(load);
  loadRef.current = load;
  const [info, setInfo] = useState<PosterInfo | undefined>(() => posters.get(path));
  useEffect(() => {
    if (!isLocalImagePath(path)) { setInfo({ hasAudio: false }); return; }
    const ready = posters.get(path);
    if (ready) { setInfo(ready); return; }
    let current = true;
    void enqueue(`poster:${path}`, async () => {
      try {
        const result = await loadRef.current({ path });
        const value: PosterInfo = { poster: result.poster, hasAudio: result.hasAudio };
        posters.set(path, value);
        return value;
      } catch {
        return { hasAudio: false } as PosterInfo;
      }
    }).then((value) => { if (current) setInfo(value); });
    return () => { current = false; };
  }, [path]);
  return info;
}

/** Video leggero pronto da riprodurre; parte solo quando `enabled` è vero (slide attiva o vicina). */
export function useVideoSource(path: string, enabled: boolean): VideoInfo | undefined {
  const load = useRpc(loadVideo);
  const loadRef = useRef(load);
  loadRef.current = load;
  const [info, setInfo] = useState<VideoInfo | undefined>(() => videos.get(path) ?? (isLocalImagePath(path) ? undefined : { uri: path, hasAudio: false }));
  useEffect(() => {
    if (!enabled) return;
    if (!isLocalImagePath(path)) { setInfo({ uri: path, hasAudio: false }); return; }
    const ready = videos.get(path);
    if (ready) { setInfo(ready); return; }
    let current = true;
    void enqueue(`video:${path}`, async () => {
      try {
        const result = await loadRef.current({ path });
        const value: VideoInfo = { uri: result.ok ? result.uri : undefined, hasAudio: result.hasAudio };
        videos.set(path, value);
        return value;
      } catch {
        return { hasAudio: false } as VideoInfo;
      }
    }).then((value) => { if (current) setInfo(value); });
    return () => { current = false; };
  }, [path, enabled]);
  return info;
}

function SoundButton({ muted, onPress }: { muted: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={muted ? "Turn sound on" : "Turn sound off"}
      hitSlop={8}
      onPress={onPress}
      style={{ position: "absolute", left: space[12], bottom: space[12], width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(20,20,26,0.72)", alignItems: "center", justifyContent: "center" }}
    >
      <PaseoIcon name={muted ? "VolumeX" : "Volume2"} size={16} color="#ffffff" />
    </Pressable>
  );
}

function PlayBadge() {
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: "50%", left: "50%", marginTop: -22, marginLeft: -22, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(20,20,26,0.6)", alignItems: "center", justifyContent: "center" }}>
      <PaseoIcon name="Play" size={22} color="#ffffff" />
    </View>
  );
}

/** Elemento <video> in loop, muto o con audio, che parte solo se `playing`. Solo web e desktop. */
function WebVideo({ uri, playing, muted }: { uri: string; playing: boolean; muted: boolean }) {
  // Il tsconfig non include i tipi DOM: si descrive solo la parte dell'elemento che serve.
  const ref = useRef<{ muted: boolean; play: () => Promise<void> | undefined; pause: () => void } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.muted = muted;
    if (playing) {
      const attempt = element.play();
      // Un'autorizzazione negata dal browser (audio senza gesto) rimette il video muto invece di fermarlo.
      if (attempt && typeof attempt.catch === "function") attempt.catch(() => { element.muted = true; void element.play()?.catch(() => undefined); });
    } else {
      element.pause();
    }
  }, [playing, muted, uri]);
  return createElement("video", {
    ref,
    src: uri,
    loop: true,
    muted: true,
    playsInline: true,
    preload: "auto",
    style: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover", display: "block", backgroundColor: "#000" },
  });
}

/** Miniatura di un video nella scheda Grid: fotogramma iniziale con una piccola icona play. */
export function VideoThumb({ src }: { src: string }) {
  const poster = useVideoPoster(src);
  return (
    <View style={{ width: "100%", height: "100%", backgroundColor: "#000" }}>
      {poster?.poster ? <Image source={{ uri: poster.poster }} resizeMode="cover" style={{ width: "100%", height: "100%" }} /> : null}
      <View pointerEvents="none" style={{ position: "absolute", top: space[8], right: space[8] }}>
        <PaseoIcon name="Play" size={16} color="#ffffff" />
      </View>
    </View>
  );
}

export type VideoSlideProps = {
  src: string;
  /** Slide che si sta guardando: l'unica che riproduce. */
  active: boolean;
  /** Slide vicina: il video si precarica ma non parte. */
  near: boolean;
  muted: boolean;
  onToggleMuted: () => void;
};

export function VideoSlide({ src, active, near, muted, onToggleMuted }: VideoSlideProps) {
  const poster = useVideoPoster(src);
  // Desktop e web: elemento <video>. Telefono: solo se Finale iPhone pubblica il suo lettore nativo (finale-video.ts).
  const nativeVideo = Platform.OS === "web" ? null : getFinaleVideo();
  const supported = Platform.OS === "web" || nativeVideo !== null;
  const source = useVideoSource(src, supported && (active || near));
  const [paused, setPaused] = useState(false);
  useEffect(() => { if (!active) setPaused(false); }, [active]);
  const hasAudio = poster?.hasAudio || source?.hasAudio || false;
  const playable = supported && Boolean(source?.uri);
  const playing = active && !paused;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={paused ? "Play video" : "Pause video"} onPress={() => setPaused((value) => !value)} style={{ width: "100%", height: "100%", backgroundColor: "#000" }}>
      {poster?.poster ? <Image source={{ uri: poster.poster }} resizeMode="cover" style={{ width: "100%", height: "100%" }} /> : null}
      {playable && source?.uri && (active || near) ? (
        nativeVideo ? <nativeVideo.Video uri={source.uri} playing={playing} muted={muted} /> : <WebVideo uri={source.uri} playing={playing} muted={muted} />
      ) : null}
      {!playable || paused ? <PlayBadge /> : null}
      {playable && hasAudio && active ? <SoundButton muted={muted} onPress={onToggleMuted} /> : null}
      {!supported && active ? (
        <View pointerEvents="none" style={{ position: "absolute", left: space[12], bottom: space[12], paddingHorizontal: space[8], paddingVertical: space[4], borderRadius: 999, backgroundColor: "rgba(20,20,26,0.72)" }}>
          <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "600" }}>Video: plays on desktop</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
