import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, PanResponder, Pressable, View } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { loadAudio } from "../../shared/audio.js";
import type { FinaleAudio } from "../finale-audio.js";
import { getAudio } from "../host-audio.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { UiText } from "../ds/components.js";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";
import { atEnd, formatTime, positionFromX } from "./video-utils.js";

// LETTORE AUDIO nei blocchi `Audio(path, label?)`. Un solo aspetto ovunque (telefono, web, desktop, Finale): tasto play,
// titolo, barra trascinabile, tempi. Chi riproduce davvero sta in ../host-audio.ts.

type Player =
  | { status: "idle" | "loading" }
  | { status: "ready"; url: string; clipped: boolean }
  | { status: "error"; message: string };

const loadingError = "Non riesco a caricare l’audio. Puoi riprovare.";
const buttonSize = 48;

// Un suono alla volta: chi parte ferma quello che stava suonando in un altro lettore.
let stopCurrent: (() => void) | null = null;

function PlayButton({ playing, busy, title, onPress }: { playing: boolean; busy: boolean; title: string; onPress: () => void }) {
  const { theme } = useUi();
  const scale = useRef(new Animated.Value(1)).current;
  const press = (toValue: number) => Animated.spring(scale, { toValue, speed: 40, bounciness: 6, useNativeDriver: true }).start();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${playing ? "Pausa" : "Riproduci"} ${title}`}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      onPressIn={() => press(0.92)}
      onPressOut={() => press(1)}
    >
      <Animated.View style={{ width: buttonSize, height: buttonSize, borderRadius: buttonSize / 2, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.foreground, opacity: busy ? 0.5 : 1, transform: [{ scale }] }}>
        <PaseoIcon name={playing ? "Pause" : "Play"} size={22} color={theme.colors.surface0} />
      </Animated.View>
    </Pressable>
  );
}

/** Barra con pallino: un tocco salta lì, il trascinamento cerca. Senza `onSeek` resta ferma a zero. */
function SeekBar({ positionMs, durationMs, playing, onScrub, onSeek }: { positionMs: number; durationMs: number; playing: boolean; onScrub?: (ms: number | null) => void; onSeek?: (ms: number) => void }) {
  const { theme } = useUi();
  const width = useRef(0);
  const startX = useRef(0);
  const dragging = useRef(false);
  const latest = useRef({ durationMs, onScrub, onSeek });
  latest.current = { durationMs, onScrub, onSeek };
  const fraction = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;
  const progress = useRef(new Animated.Value(fraction)).current;
  const previous = useRef(fraction);

  useEffect(() => {
    // Mentre suona scorre fra un aggiornamento e l'altro; un salto o il dito si seguono subito.
    const forward = fraction > previous.current;
    previous.current = fraction;
    if (playing && forward && !dragging.current) Animated.timing(progress, { toValue: fraction, duration: 120, easing: Easing.linear, useNativeDriver: false }).start();
    else progress.setValue(fraction);
  }, [fraction, playing, progress]);

  const [pan] = useState(() => {
    const at = (dx: number) => positionFromX(startX.current + dx, width.current, latest.current.durationMs);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => latest.current.durationMs > 0,
      onMoveShouldSetPanResponder: () => latest.current.durationMs > 0,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => { dragging.current = true; startX.current = event.nativeEvent.locationX; latest.current.onScrub?.(at(0)); },
      onPanResponderMove: (_event, gesture) => latest.current.onScrub?.(at(gesture.dx)),
      onPanResponderRelease: (_event, gesture) => { dragging.current = false; latest.current.onSeek?.(at(gesture.dx)); },
      onPanResponderTerminate: () => { dragging.current = false; latest.current.onScrub?.(null); },
    });
  });

  const position = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel="Posizione"
      accessibilityValue={{ text: `${formatTime(positionMs)} di ${formatTime(durationMs)}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) => {
        const step = event.nativeEvent.actionName === "increment" ? 5000 : -5000;
        onSeek?.(Math.min(durationMs, Math.max(0, positionMs + step)));
      }}
      onLayout={(event) => { width.current = event.nativeEvent.layout.width; }}
      style={{ height: 28, justifyContent: "center", width: "100%" }}
      {...pan.panHandlers}
    >
      {/* I figli non ricevono il tocco: locationX resta misurato sulla barra intera. */}
      <View pointerEvents="none" style={{ height: 5, borderRadius: 3, backgroundColor: theme.colors.surface2 }}>
        <Animated.View style={{ width: position, height: 5, borderRadius: 3, backgroundColor: theme.colors.foreground }} />
        <Animated.View style={{ position: "absolute", left: position, top: -4.5, marginLeft: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: theme.colors.foreground, opacity: durationMs > 0 ? 1 : 0 }} />
      </View>
    </View>
  );
}

function Frame({ label, button, bar, left, right, note }: { label?: string; button: ReactNode; bar: ReactNode; left: string; right: string; note?: string }) {
  const context = useUi();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space[12], width: "100%", maxWidth: 480 }}>
      {button}
      <View style={{ flex: 1, minWidth: 0 }}>
        {label ? <UiText context={context}>{label}</UiText> : null}
        {bar}
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <UiText context={context} variant="caption">{left}</UiText>
          <UiText context={context} variant="caption">{right}</UiText>
        </View>
        {note ? <UiText context={context} variant="caption">{note}</UiText> : null}
      </View>
    </View>
  );
}

function AudioPlayer({ audio, src, signature, label }: { audio: FinaleAudio; src: string; signature: string; label?: string }) {
  const load = useRpc(loadAudio);
  const [player, setPlayer] = useState<Player>({ status: "idle" });
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function start() {
    setPlayer({ status: "loading" });
    try {
      const result = await load({ src, signature });
      if (!active.current) return;
      setPlayer(result.ok
        ? { status: "ready", url: `data:${result.mime};base64,${result.base64}`, clipped: result.clipped }
        : { status: "error", message: result.message });
    } catch {
      if (active.current) setPlayer({ status: "error", message: loadingError });
    }
  }

  if (player.status === "ready") {
    return <Controls audio={audio} uri={player.url} clipped={player.clipped} label={label} onRetry={() => void start()} />;
  }
  const busy = player.status === "loading";
  return (
    <Frame
      label={label}
      button={<PlayButton playing={false} busy={busy} title={label || "l’audio"} onPress={() => void start()} />}
      bar={<SeekBar positionMs={0} durationMs={0} playing={false} />}
      left={busy ? "Caricamento…" : "Tocca per ascoltare"}
      right=""
      note={player.status === "error" ? player.message : undefined}
    />
  );
}

function Controls({ audio, uri, clipped, label, onRetry }: { audio: FinaleAudio; uri: string; clipped: boolean; label?: string; onRetry: () => void }) {
  const state = audio.useAudio({ uri });
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const latest = useRef(state);
  latest.current = state;
  // Dopo un salto la barra aspetta la posizione vera del lettore, così non torna indietro per un istante.
  const dragging = useRef(false);
  useEffect(() => { if (!dragging.current) setScrubMs(null); }, [state.currentTime]);
  const scrub = (ms: number | null) => { dragging.current = ms !== null; setScrubMs(ms); };

  // Il primo tocco ha già chiesto di ascoltare: appena l'audio è pronto parte.
  const wantPlay = useRef(true);
  useEffect(() => {
    if (!wantPlay.current || state.status !== "ready") return;
    wantPlay.current = false;
    latest.current.toggle();
  }, [state.status]);

  const [stop] = useState(() => () => { if (latest.current.playing) latest.current.toggle(); });
  useEffect(() => {
    if (!state.playing) return;
    if (stopCurrent !== stop) stopCurrent?.();
    stopCurrent = stop;
  }, [state.playing, stop]);
  useEffect(() => () => { if (stopCurrent === stop) stopCurrent = null; }, [stop]);

  const durationMs = state.duration * 1000;
  const shownMs = scrubMs ?? state.currentTime * 1000;
  const failed = state.status === "error";
  // Arrotondata al secondo: un effetto da 1,7 secondi non deve dire 00:01. A fine corsa i due tempi coincidono.
  const total = formatTime(Math.round(state.duration) * 1000);
  return (
    <Frame
      label={label}
      button={<PlayButton playing={state.playing} busy={state.status === "loading"} title={label || "l’audio"} onPress={() => (failed ? onRetry() : state.toggle())} />}
      bar={<SeekBar positionMs={shownMs} durationMs={durationMs} playing={state.playing} onScrub={scrub} onSeek={(ms) => { scrub(ms); dragging.current = false; state.seek(ms / 1000); }} />}
      left={state.status === "loading" ? "Caricamento…" : atEnd(shownMs / 1000, state.duration) ? total : formatTime(shownMs)}
      right={durationMs > 0 ? total : ""}
      note={failed ? loadingError : clipped ? "Anteprima dei primi due minuti." : undefined}
    />
  );
}

export const Audio: Renderer = ({ props }) => {
  const context = useUi();
  const src: string = props.src;
  const label: string | undefined = props.label;
  const audio = getAudio();
  if (!audio) return <UiText context={context} variant="caption">{`Aggiorna l’app Paseo per ascoltare ${label ? `«${label}»` : "l’audio"} qui.`}</UiText>;
  const signature = context.audioSources?.[src];
  if (!signature) return <UiText context={context} variant="caption">L’anteprima audio non è disponibile.</UiText>;
  return <AudioPlayer key={signature} audio={audio} src={src} signature={signature} label={label} />;
};
