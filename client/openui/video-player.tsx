import { createElement, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Image, Modal, PanResponder, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Icon as PaseoIcon } from "@getpaseo/plugin/client/ui";
import { useRpc } from "@getpaseo/plugin/client";
import { loadVideoChunk, loadVideoInfo } from "../../shared/video.js";
import { getFinaleVideoV2, type FinaleVideoStatus, type FinaleVideoV2 } from "../finale-video.js";
import { RefImage } from "./local-image.js";
import { Squircle } from "../ds/squircle.js";
import { look, space } from "../ds/tokens.js";
import { radiusOf, useUi, type Renderer } from "./base.js";
import { decodeChunk, formatTime, positionFromX } from "./video-utils.js";
import { MediaActions, useMediaInfo } from "./media-actions.js";

// LETTORE VIDEO nei blocchi `Video(path, caption?)` (21 dicembre 2026). In chat arriva la COPIA LEGGERA preparata sul Mac
// (mai l'originale), a pezzi con `video.chunk`; poster e durata vengono da `video.info`. Sotto il video i pulsanti di
// media-actions.tsx portano sul telefono l'originale e lo salvano nella libreria Foto.
// Telefono con il ponte v2 di Finale iPhone: prepara il file nella cache dell'app e lo riproduce con audio.
// Telefono senza ponte: solo il poster con la riga che avvisa. Web e desktop: un Blob mp4 e <video controls>.

type Info = { key: string; size: number; chunks: number; chunkSize: number; mime: string; durationMs: number; width: number; height: number; hasAudio: boolean; poster?: string };
type Phase = "idle" | "loading" | "ready" | "error";

const infos = new Map<string, Info>();
// Telefono: il file preparato resta in memoria per chiave, così un secondo tocco (anche in un'altra chat) è immediato.
const preparedUris = new Map<string, string>();
const preparing = new Map<string, Promise<string>>();

// Una richiesta di pezzi alla volta, in tutta l'app del plugin.
let chunkQueue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = chunkQueue.then(job);
  chunkQueue = run.catch(() => undefined);
  return run;
}

type Progress = (done: number, total: number) => void;

function preparePhone(v2: FinaleVideoV2, info: Info, readChunk: (index: number) => Promise<string>, onProgress: Progress): Promise<string> {
  const ready = preparedUris.get(info.key);
  if (ready) return Promise.resolve(ready);
  let pending = preparing.get(info.key);
  if (!pending) {
    pending = v2.prepare({ key: info.key, size: info.size, chunks: info.chunks, readChunk, onProgress })
      .then((uri) => { preparedUris.set(info.key, uri); return uri; })
      .finally(() => { preparing.delete(info.key); });
    preparing.set(info.key, pending);
  }
  return pending;
}

async function prepareWeb(info: Info, readChunk: (index: number) => Promise<string>, onProgress: Progress): Promise<string> {
  const bytes = new Uint8Array(info.size);
  for (let index = 0; index < info.chunks; index += 1) {
    bytes.set(decodeChunk(await readChunk(index)), index * info.chunkSize);
    onProgress(index + 1, info.chunks);
  }
  // Il tsconfig non ha i tipi DOM e il Blob di Node accetta solo testo nel tipo, ma il runtime accetta i byte.
  const options = { type: info.mime, lastModified: Date.now() };
  return URL.createObjectURL(new Blob([bytes as unknown as string], options));
}

const overlayButton = { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(20,20,26,0.72)", alignItems: "center", justifyContent: "center" } as const;
const timeText = { color: "#ffffff", fontSize: 12 } as const;

type TransportProps = {
  player: FinaleVideoV2["Player"];
  uri: string;
  startMs: number;
  startPlaying: boolean;
  muted: boolean;
  onMuted: (value: boolean) => void;
  onPosition: (ms: number, playing: boolean) => void;
  onFullscreen?: () => void;
  onExit?: () => void;
  /** Aree di sicurezza di iOS: a schermo intero i comandi stanno dentro questi margini. Inline sono zero. */
  insets?: { top: number; right: number; bottom: number; left: number };
};

const noInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Riproduttore nativo con comandi sovrapposti: spariscono dopo 3 secondi e tornano con un tocco. */
function Transport({ player: Player, uri, startMs, startPlaying, muted, onMuted, onPosition, onFullscreen, onExit, insets = noInsets }: TransportProps) {
  const [req, setReq] = useState({ playing: startPlaying, seekMs: startMs, nonce: 1 });
  const [status, setStatus] = useState<FinaleVideoStatus>({ positionMs: startMs, durationMs: 0, playing: false, ended: false, hasAudio: false, loading: true });
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const [visible, setVisible] = useState(true);
  const fade = useRef(new Animated.Value(1)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const barWidth = useRef(0);
  const durationRef = useRef(0);
  const startX = useRef(0);
  const playing = req.playing && !status.ended;
  durationRef.current = status.durationMs;

  // Dissolvenza con accelerazione e decelerazione; una nuova animazione interrompe quella in corso.
  const fadeTo = (value: boolean) => {
    setVisible(value);
    Animated.timing(fade, { toValue: value ? 1 : 0, duration: 240, easing: Easing.bezier(0.42, 0, 0.58, 1), useNativeDriver: true }).start();
  };
  const wake = () => {
    fadeTo(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fadeTo(false), 3000);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const seek = (ms: number) => {
    setStatus((s) => ({ ...s, ended: false }));
    setReq((r) => ({ playing: r.playing, seekMs: ms, nonce: r.nonce + 1 }));
  };
  const toggle = () => {
    wake();
    if (status.ended) {
      setStatus((s) => ({ ...s, ended: false }));
      setReq((r) => ({ playing: true, seekMs: 0, nonce: r.nonce + 1 }));
      return;
    }
    setReq((r) => ({ ...r, playing: !r.playing }));
  };

  // Tocco = salta lì, trascinamento = scrub, rilascio = seek. Un tocco senza movimento è un salto.
  const scrubTo = (x: number) => setScrubMs(positionFromX(x, barWidth.current, durationRef.current));
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => { wake(); startX.current = event.nativeEvent.locationX; scrubTo(startX.current); },
    onPanResponderMove: (_event, gesture) => scrubTo(startX.current + gesture.dx),
    onPanResponderRelease: (_event, gesture) => {
      const ms = positionFromX(startX.current + gesture.dx, barWidth.current, durationRef.current);
      setScrubMs(null);
      seek(ms);
      wake();
    },
    onPanResponderTerminate: () => setScrubMs(null),
  }));

  const onStatus = (next: FinaleVideoStatus) => {
    setStatus(next);
    onPosition(next.positionMs, next.playing);
  };

  const shown = scrubMs ?? status.positionMs;
  const fraction = status.durationMs > 0 ? Math.min(1, shown / status.durationMs) : 0;
  const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 } as const;

  return (
    <View style={[fill, { backgroundColor: "#000" }]}>
      <Player
        uri={uri}
        playing={playing}
        muted={muted}
        contentFit="contain"
        seekToMs={req.seekMs}
        seekNonce={req.nonce}
        onStatus={onStatus}
        style={fill}
      />
      <Pressable accessibilityRole="button" accessibilityLabel="Mostra i comandi" onPress={wake} style={fill} />
      {status.loading ? <ActivityIndicator color="#ffffff" style={{ position: "absolute", top: "50%", left: "50%", marginLeft: -12, marginTop: -12 }} /> : null}
      {!playing ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.ended ? "Riavvia il video" : "Riproduci il video"}
          onPress={toggle}
          style={{ position: "absolute", top: "50%", left: "50%", marginTop: -28, marginLeft: -28, width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(20,20,26,0.6)", alignItems: "center", justifyContent: "center" }}
        >
          <PaseoIcon name={status.ended ? "RotateCcw" : "Play"} size={26} color="#ffffff" />
        </Pressable>
      ) : null}
      <Animated.View pointerEvents={visible ? "box-none" : "none"} style={[fill, { opacity: fade }]}>
        {onExit ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Chiudi" hitSlop={8} onPress={onExit} style={[overlayButton, { position: "absolute", top: insets.top + space[12], left: insets.left + space[12] }]}>
            <PaseoIcon name="X" size={18} color="#ffffff" />
          </Pressable>
        ) : null}
        <View style={{ position: "absolute", left: insets.left + space[8], right: insets.right + space[8], bottom: insets.bottom + space[8], flexDirection: "row", alignItems: "center", gap: space[8], paddingHorizontal: space[8], paddingVertical: space[4], borderRadius: 999, backgroundColor: "rgba(20,20,26,0.72)" }}>
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? "Pausa" : "Riproduci"} hitSlop={8} onPress={toggle}>
            <PaseoIcon name={playing ? "Pause" : "Play"} size={18} color="#ffffff" />
          </Pressable>
          <Text style={timeText}>{formatTime(shown)}</Text>
          <View
            onLayout={(event) => { barWidth.current = event.nativeEvent.layout.width; }}
            {...pan.panHandlers}
            style={{ flex: 1, height: 28, justifyContent: "center" }}
          >
            <View style={{ height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)" }}>
              <View style={{ width: `${fraction * 100}%`, height: 3, borderRadius: 2, backgroundColor: "#ffffff" }} />
            </View>
            <View style={{ position: "absolute", left: `${fraction * 100}%`, marginLeft: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: "#ffffff" }} />
          </View>
          <Text style={timeText}>{formatTime(status.durationMs)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={muted ? "Attiva l'audio" : "Disattiva l'audio"} hitSlop={8} onPress={() => { wake(); onMuted(!muted); }}>
            <PaseoIcon name={muted ? "VolumeX" : "Volume2"} size={18} color="#ffffff" />
          </Pressable>
          {onFullscreen ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Schermo intero" hitSlop={8} onPress={onFullscreen}>
              <PaseoIcon name="Maximize" size={18} color="#ffffff" />
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

export function VideoPlayer({ path, caption, props }: { path: string; caption?: string; props: Record<string, any> }) {
  const { theme } = useUi();
  const { height: windowHeight } = useWindowDimensions();
  const infoRpc = useRpc(loadVideoInfo);
  const chunkRpc = useRpc(loadVideoChunk);
  const [info, setInfo] = useState<Info | undefined>(() => infos.get(path));
  const [infoError, setInfoError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [source, setSource] = useState<string | undefined>(undefined);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const resume = useRef({ ms: 0, playing: true });
  const original = useMediaInfo(path);
  const web = Platform.OS === "web";
  const v2 = web ? null : getFinaleVideoV2();

  useEffect(() => {
    const known = infos.get(path);
    if (known) { setInfo(known); return; }
    let current = true;
    setInfoError(false);
    infoRpc({ path }).then((value) => {
      infos.set(path, value);
      if (current) setInfo(value);
    }, () => { if (current) setInfoError(true); });
    return () => { current = false; };
  }, [path, attempt]);

  // Web: l'URL del Blob si revoca quando il blocco si smonta o il file cambia.
  useEffect(() => {
    if (!web || !source) return;
    return () => URL.revokeObjectURL(source);
  }, [source]);

  const readChunk = (index: number) => serial(async () => (await chunkRpc({ path, index })).data);

  const start = () => {
    if (!info || phase === "loading" || (!web && !v2)) return;
    setPhase("loading");
    setProgress(0);
    const onProgress: Progress = (done, total) => setProgress(total > 0 ? Math.round((done / total) * 100) : 0);
    const job = web ? prepareWeb(info, readChunk, onProgress) : preparePhone(v2!, info, readChunk, onProgress);
    job.then((uri) => { setSource(uri); setPhase("ready"); }, () => setPhase("error"));
  };

  const ratio = info && info.width > 0 && info.height > 0 ? info.width / info.height : 16 / 9;
  // Il video non supera il 60 per cento dell'altezza dello schermo: la larghezza massima ne deriva dal rapporto reale.
  const frameMax = Math.round(windowHeight * 0.6 * ratio);
  const playing = phase === "ready" && Boolean(source);
  const showInline = playing && !full;
  const poster = info?.poster;
  const noBridge = !web && !v2;

  const frame = (
    <Squircle radius={radiusOf(props.radius, 16)} style={{ backgroundColor: "#000" }}>
      <View style={{ width: "100%", aspectRatio: ratio, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {noBridge && !showInline ? <RefImage src={path} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%" }} /> : null}
        {poster && !showInline && !noBridge ? <Image source={{ uri: poster }} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%" }} /> : null}
        {showInline && web ? createElement("video", {
          src: source,
          controls: true,
          playsInline: true,
          preload: "auto",
          style: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "contain", display: "block", backgroundColor: "#000" },
        }) : null}
        {showInline && v2 ? (
          <Transport
            key="inline"
            player={v2.Player}
            uri={source!}
            startMs={resume.current.ms}
            startPlaying={resume.current.playing}
            muted={muted}
            onMuted={setMuted}
            onPosition={(ms, now) => { resume.current = { ms, playing: now }; }}
            onFullscreen={() => setFull(true)}
          />
        ) : null}
        {!showInline ? (
          <View style={{ alignItems: "center", gap: space[12], paddingHorizontal: space[16] }}>
            {!info && infoError ? (
              <>
                <Text style={{ color: "#ffffff", fontSize: 13, textAlign: "center" }}>Non riesco a leggere questo video.</Text>
                <RetryButton onPress={() => setAttempt((value) => value + 1)} />
              </>
            ) : null}
            {info && phase === "idle" && !noBridge ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Riproduci il video" onPress={start} style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(20,20,26,0.6)", alignItems: "center", justifyContent: "center" }}>
                <PaseoIcon name="Play" size={28} color="#ffffff" />
              </Pressable>
            ) : null}
            {info && phase === "idle" && noBridge ? (
              <View style={{ paddingHorizontal: space[12], paddingVertical: space[8], borderRadius: 999, backgroundColor: "rgba(20,20,26,0.72)" }}>
                <Text style={{ color: "#ffffff", fontSize: 12, textAlign: "center" }}>Anteprima in loop. Il video intero si guarda sul computer o in Finale</Text>
              </View>
            ) : null}
            {phase === "loading" ? (
              <Text style={{ color: "#ffffff", fontSize: 13 }}>{`Caricamento ${progress}%`}</Text>
            ) : null}
            {phase === "error" ? (
              <>
                <Text style={{ color: "#ffffff", fontSize: 13, textAlign: "center" }}>Non è stato possibile caricare il video.</Text>
                <RetryButton onPress={start} />
              </>
            ) : null}
          </View>
        ) : null}
        {phase === "loading" ? (
          <View style={{ position: "absolute", left: space[12], right: space[12], bottom: space[12], height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)", overflow: "hidden" }}>
            <View style={{ width: `${progress}%`, height: 4, backgroundColor: "#ffffff" }} />
          </View>
        ) : null}
      </View>
    </Squircle>
  );

  return (
    <View style={{ width: "100%", gap: space[8] }}>
      <View style={{ width: "100%", maxWidth: frameMax, alignSelf: "center" }}>{frame}</View>
      {caption ? <Text style={{ color: theme.colors.foreground, fontSize: 13, lineHeight: 18 }}>{caption}</Text> : null}
      {original.info ? <MediaActions path={path} info={original.info} /> : null}
      {full && v2 && source ? (
        <Modal visible animationType="fade" statusBarTranslucent supportedOrientations={["portrait", "landscape"]} onRequestClose={() => setFull(false)}>
          <FullscreenTransport
            v2={v2}
            uri={source}
            startMs={resume.current.ms}
            startPlaying={resume.current.playing}
            muted={muted}
            onMuted={setMuted}
            onPosition={(ms, now) => { resume.current = { ms, playing: now }; }}
            onExit={() => setFull(false)}
          />
        </Modal>
      ) : null}
    </View>
  );
}

// Margini presi dalle aree di sicurezza vere del telefono (notch, barra di stato, home indicator, lati in orizzontale).
function FullscreenTransport({ v2, ...rest }: Omit<TransportProps, "player" | "insets"> & { v2: FinaleVideoV2 }) {
  // Con un Finale vecchio il ponte non ha useInsets: margini zero, come prima. Il ramo è costante per tutta la vita dell'app.
  const insets = v2.useInsets ? v2.useInsets() : noInsets;
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <Transport key="full" player={v2.Player} insets={insets} {...rest} />
    </View>
  );
}

function RetryButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Riprova" onPress={onPress} style={{ minHeight: 36, paddingHorizontal: space[16], borderRadius: 18, backgroundColor: look.accent, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: look.onAccent, fontSize: 13, fontWeight: "600" }}>Riprova</Text>
    </Pressable>
  );
}

export const VideoBlock: Renderer = ({ props }) => (
  <VideoPlayer path={String(props.path ?? "")} caption={typeof props.caption === "string" ? props.caption : undefined} props={props} />
);
