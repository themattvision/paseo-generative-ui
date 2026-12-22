import { useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { look, space } from "../ds/tokens.js";
import { useFinaleGlass } from "../finale-glass.js";
import { useUi } from "./base.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { lucideName } from "./icon-name.js";

/** Porta un colore #rrggbb ad alpha dato (il vetro tinto vuole un colore con trasparenza). */
function withAlpha(color: string, alpha: number): string {
  const match = /^#([0-9a-fA-F]{6})$/.exec(color);
  if (!match) return color;
  const value = match[1] ?? "";
  return `rgba(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)}, ${alpha})`;
}

// Aspetto condiviso da Button e AgentLink.
export function ButtonView({ label, variant: requested, color, icon: requestedIcon, disabled, block, onPress }: {
  label: string; variant?: string; color?: string; icon?: string; disabled?: boolean; block?: boolean; onPress: () => void;
}) {
  const context = useUi();
  // La scelta già fatta resta segnata sul pulsante (Finale la ricava dai messaggi della chat).
  const chosen = context.scelte?.includes(label) === true;
  const variant = chosen ? "solid" : requested;
  const icon = chosen ? "check" : requestedIcon;
  const solid = variant === "solid" || variant === undefined;
  const tinted = variant === "soft" || variant === "outline";
  const labelColor = solid ? context.theme.colors.surface0 : context.theme.colors.foreground;
  // Feedback di pressione: il bottone si schiaccia con una molla e torna su al rilascio.
  const scale = useRef(new Animated.Value(1)).current;
  const springTo = (value: number) => Animated.spring(scale, { toValue: value, useNativeDriver: true, speed: 60, bounciness: value < 1 ? 0 : 10 }).start();
  // Liquid Glass reattivo (iOS 26, ponte di Finale): la reazione al tocco la dà il vetro nativo, quindi niente
  // scala a molla e niente opacity sugli antenati (spegnerebbe il vetro): il disabilitato attenua solo il contenuto.
  const glass = useFinaleGlass();
  if (glass && variant !== "ghost") {
    const Glass = glass.GlassSurface;
    // Gerarchia: solid = vetro COLORATO (azione principale: giallo di Matteo, oppure rosso o verde con color
    // danger o success, etichetta chiara), soft = vetro neutro, outline = vetro chiaro (clear). Il giallo sta
    // solo sul pulsante principale: gli altri restano neutri così la gerarchia si legge a colpo d'occhio.
    const palette = context.theme.colors as Record<string, string>;
    const tone = color === "danger" ? { tint: palette.statusDanger, label: "#ffffff" } : color === "success" ? { tint: palette.statusSuccess, label: "#ffffff" } : { tint: look.accent, label: look.onAccent };
    const tint = solid && tone.tint ? withAlpha(tone.tint, 0.85) : undefined;
    const glassLabel = solid ? tone.label : context.theme.colors.foreground;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled === true, selected: chosen }}
        disabled={disabled}
        onPress={onPress}
        style={{ minHeight: 44, alignSelf: block ? "stretch" : "flex-start" }}
      >
        <Glass radius={22} isInteractive={disabled !== true} effectStyle={variant === "outline" ? "clear" : "regular"} {...(tint ? { tintColor: tint } : {})} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: space[16] }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[8], opacity: disabled ? 0.4 : 1 }}>
            {icon ? <PaseoIcon name={lucideName(String(icon))} size={18} color={glassLabel} /> : null}
            <Text style={{ textAlign: "center", color: glassLabel, fontSize: 15, fontWeight: "600" }}>{label}</Text>
          </View>
        </Glass>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true, selected: chosen }}
      disabled={disabled}
      onPressIn={() => springTo(0.94)}
      onPressOut={() => springTo(1)}
      onPress={onPress}
      style={{ minHeight: 44, alignSelf: block ? "stretch" : "flex-start", opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
      <Squircle radius={22} fill={block === true} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: space[16], backgroundColor: solid ? context.theme.colors.foreground : tinted ? context.theme.colors.surface2 : "transparent" }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[8] }}>
          {icon ? <PaseoIcon name={lucideName(String(icon))} size={18} color={labelColor} /> : null}
          <Text style={{ textAlign: "center", color: labelColor, fontSize: 15, fontWeight: "600" }}>{label}</Text>
        </View>
      </Squircle>
      </Animated.View>
    </Pressable>
  );
}
