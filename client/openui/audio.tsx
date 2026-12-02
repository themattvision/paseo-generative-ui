import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { loadAudio } from "../../shared/audio.js";
import { UiText } from "../ds/components.js";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";

type Player =
  | { status: "idle" | "loading" }
  | { status: "ready"; url: string; clipped: boolean }
  | { status: "error"; message: string };

const loadingError = "Non riesco a caricare l’anteprima audio. Puoi riprovare.";

function DesktopPlayer({ src, signature, label }: { src: string; signature: string; label?: string }) {
  const context = useUi();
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
            onError={() => setPlayer({ status: "error", message: loadingError })}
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

export const Audio: Renderer = ({ props }) => {
  const context = useUi();
  const src: string = props.src;
  const label: string | undefined = props.label;
  if (Platform.OS !== "web") {
    return <UiText context={context} variant="caption">{`Apri la chat su Paseo desktop per ascoltare ${label ? `«${label}»` : "l’audio"}.`}</UiText>;
  }
  const signature = context.audioSources?.[src];
  if (!signature) return <UiText context={context} variant="caption">L’anteprima audio non è disponibile.</UiText>;
  return <DesktopPlayer key={signature} src={src} signature={signature} label={label} />;
};
