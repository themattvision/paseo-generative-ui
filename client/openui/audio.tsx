import { useEffect, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, Text, View } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { loadAudio } from "../../shared/audio.js";
import { getFinaleAudio, type FinaleAudio } from "../finale-audio.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { UiText } from "../ds/components.js";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";
import { formatTime, positionFromX } from "./video-utils.js";

type Player =
  | { status: "idle" | "loading" }
  | { status: "ready"; url: string; clipped: boolean }
  | { status: "error"; message: string };

const loadingError = "Non riesco a caricare l’anteprima audio. Puoi riprovare.";

// Carica l'audio con la stessa RPC per il lettore desktop e per quello nativo.
function useLoadedAudio(src: string, signature: string) {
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
      if (!result.ok) {
        setPlayer({ status: "error", message: result.message });
        return;
      }
      setPlayer({ status: "ready", url: `data:${result.mime};base64,${result.base64}`, clipped: result.clipped });
    } catch {
      if (active.current) setPlayer({ status: "error", message: loadingError });
    }
  }

  const fail = () => setPlayer({ status: "error", message: loadingError });
  return { player, start, fail };
}

function DesktopPlayer({ src, signature, label }: { src: string; signature: string; label?: string }) {
  const context = useUi();
  const { player, start, fail } = useLoadedAudio(src, signature);

  return (
    <View style={{ alignItems: "flex-start", gap: space[8], width: "100%" }}>
      {label ? <UiText context={context}>{label}</UiText> : null}
      {player.status === "ready" ? (
        <>
          <audio
            aria-label={label || "Anteprima audio"}
            autoPlay
            controls
            src={player.url}
            onError={fail}
            style={{ display: "block", width: "100%", maxWidth: 360 }}
          />
          {player.clipped ? <UiText context={context} variant="caption">Anteprima dei primi due minuti.</UiText> : null}
        </>
      ) : (
        <Pressable accessibilityRole="button" disabled={player.status === "loading"} onPress={() => void start()}>
          {({ pressed }) => (
            <Squircle radius={16} style={{ backgroundColor: context.theme.colors.foreground, opacity: pressed || player.status === "loading" ? 0.65 : 1 }}>
              <View style={{ justifyContent: "center", minHeight: 44, paddingHorizontal: space[16] }}>
                <Text style={{ color: context.theme.colors.surface0, fontSize: 14, fontWeight: "600" }}>
                  {player.status === "loading" ? "Caricamento audio…" : player.status === "error" ? "Riprova" : "Ascolta"}
                </Text>
              </View>
            </Squircle>
          )}
        </Pressable>
      )}
      {player.status === "error" ? <UiText context={context} variant="caption">{player.message}</UiText> : null}
    </View>
  );
}

function RoundButton({ icon, label, disabled, onPress }: { icon: "Play" | "Pause"; label: string; disabled: boolean; onPress: () => void }) {
  const context = useUi();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: context.theme.colors.foreground, opacity: disabled ? 0.5 : 1 }}
    >
      <PaseoIcon name={icon} size={18} color={context.theme.colors.surface0} />
    </Pressable>
  );
}

// Lettore nativo: il pulsante carica l'audio e lo fa partire, poi compaiono play, barra e tempi.
function NativePlayer({ bridge, src, signature, label }: { bridge: FinaleAudio; src: string; signature: string; label?: string }) {
  const context = useUi();
  const { player, start } = useLoadedAudio(src, signature);
  if (player.status === "ready") return <NativeControls bridge={bridge} uri={player.url} clipped={player.clipped} label={label} />;
  return (
    <View style={{ alignItems: "flex-start", gap: space[8], width: "100%" }}>
      {label ? <UiText context={context}>{label}</UiText> : null}
      <RoundButton icon="Play" label="Ascolta" disabled={player.status === "loading"} onPress={() => void start()} />
      {player.status === "error" ? <UiText context={context} variant="caption">{player.message}</UiText> : null}
    </View>
  );
}

function NativeControls({ bridge, uri, clipped, label }: { bridge: FinaleAudio; uri: string; clipped: boolean; label?: string }) {
  const context = useUi();
  const audio = bridge.useAudio({ uri });
  const durationMs = audio.duration * 1000;
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const barWidth = useRef(0);
  const startX = useRef(0);
  const latest = useRef({ durationMs, seek: audio.seek });
  latest.current = { durationMs, seek: audio.seek };
  const wantPlay = useRef(true);
  useEffect(() => {
    if (!wantPlay.current || audio.status !== "ready") return;
    wantPlay.current = false;
    audio.toggle();
  }, [audio.status, audio.toggle]);

  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      startX.current = event.nativeEvent.locationX;
      setScrubMs(positionFromX(startX.current, barWidth.current, latest.current.durationMs));
    },
    onPanResponderMove: (_event, gesture) => setScrubMs(positionFromX(startX.current + gesture.dx, barWidth.current, latest.current.durationMs)),
    onPanResponderRelease: (_event, gesture) => {
      if (latest.current.durationMs > 0) {
        latest.current.seek(positionFromX(startX.current + gesture.dx, barWidth.current, latest.current.durationMs) / 1000);
      }
      setScrubMs(null);
    },
    onPanResponderTerminate: () => setScrubMs(null),
  }));

  const shownMs = scrubMs ?? audio.currentTime * 1000;
  const fraction = durationMs > 0 ? Math.min(1, shownMs / durationMs) : 0;
  return (
    <View style={{ alignItems: "flex-start", gap: space[8], width: "100%" }}>
      {label ? <UiText context={context}>{label}</UiText> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[12], width: "100%" }}>
        <RoundButton
          icon={audio.playing ? "Pause" : "Play"}
          label={audio.playing ? "Pausa" : "Riproduci"}
          disabled={audio.status !== "ready"}
          onPress={() => audio.toggle()}
        />
        <View
          style={{ flex: 1, height: 44, justifyContent: "center" }}
          onLayout={(event) => { barWidth.current = event.nativeEvent.layout.width; }}
          {...pan.panHandlers}
        >
          <View style={{ height: 4, borderRadius: 2, backgroundColor: context.theme.colors.surface2, overflow: "hidden" }}>
            <View style={{ width: `${fraction * 100}%`, height: 4, backgroundColor: context.theme.colors.foreground }} />
          </View>
        </View>
      </View>
      <UiText context={context} variant="caption">{`${formatTime(shownMs)} / ${formatTime(durationMs)}`}</UiText>
      {audio.status === "loading" ? <UiText context={context} variant="caption">Caricamento audio…</UiText> : null}
      {audio.status === "error" ? <UiText context={context} variant="caption">{loadingError}</UiText> : null}
      {clipped ? <UiText context={context} variant="caption">Anteprima dei primi due minuti.</UiText> : null}
    </View>
  );
}

export const Audio: Renderer = ({ props }) => {
  const context = useUi();
  const src: string = props.src;
  const label: string | undefined = props.label;
  const native = Platform.OS === "web" ? null : getFinaleAudio();
  if (Platform.OS !== "web" && !native) {
    return <UiText context={context} variant="caption">{`Apri la chat su Paseo desktop per ascoltare ${label ? `«${label}»` : "l’audio"}.`}</UiText>;
  }
  const signature = context.audioSources?.[src];
  if (!signature) return <UiText context={context} variant="caption">L’anteprima audio non è disponibile.</UiText>;
  if (native) return <NativePlayer key={signature} bridge={native} src={src} signature={signature} label={label} />;
  return <DesktopPlayer key={signature} src={src} signature={signature} label={label} />;
};
