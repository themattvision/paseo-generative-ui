import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Platform, Pressable, Text, View, type ViewStyle } from "react-native";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { iconPalette, meaningColor } from "./icon-color.js";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { openExternal } from "../web.js";
import { useUi, type Renderer } from "./base.js";
import { BadgeView } from "./badge.js";
import { RefImage, isImageRef } from "./local-image.js";
import { lucideName } from "./icon-name.js";

// Componenti «ricchi» ispirati alle risposte di ChatGPT: scheda elemento, fonte in linea, grafico a barre, riquadro «In breve».

const isHttpUrl = (value: unknown): value is string => typeof value === "string" && /^https?:\/\//i.test(value);

// Scheda elemento: quadrato 64 con angoli squircle; senza immagine resta l'iniziale su riquadro tenue.
const ItemCard: Renderer = ({ props }) => {
  const { theme } = useUi();
  const name = String(props.name ?? "");
  const image = isImageRef(props.image) ? props.image : undefined;
  const url = isHttpUrl(props.url) ? props.url : undefined;
  const title = (
    <Text selectable style={{ color: theme.colors.foreground, fontSize: 16, lineHeight: 22, fontWeight: "600", textDecorationLine: url ? "underline" : "none" }}>{name}</Text>
  );
  return (
    <View style={{ width: "100%", flexDirection: "row", alignItems: "flex-start", gap: space[16] }}>
      <View style={{ width: 64, height: 64, flexShrink: 0 }}>
        <Squircle radius={14} style={{ backgroundColor: theme.colors.surface2 }}>
          <View style={{ width: "100%", height: 64, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: theme.colors.foreground, fontSize: 24, fontWeight: "600" }}>{name.slice(0, 1).toUpperCase()}</Text>
          </View>
          {image ? <RefImage src={image} label={name} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} /> : null}
        </Squircle>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: space[4] }}>
        {url ? <Pressable accessibilityRole="link" onPress={() => void openExternal(url)} style={{ alignSelf: "flex-start" }}>{title}</Pressable> : title}
        {props.badge ? <View style={{ paddingVertical: space[4] }}><BadgeView text={props.badge} color={props.badgeColor} /></View> : null}
        {props.value ? <Text selectable style={{ color: theme.colors.foreground, fontSize: 18, lineHeight: 24, fontWeight: "600" }}>{String(props.value)}</Text> : null}
        {props.meta ? <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{String(props.meta)}</Text> : null}
        {props.description ? <Text selectable style={{ color: theme.colors.foreground, fontSize: 15, lineHeight: 22 }}>{String(props.description)}</Text> : null}
      </View>
    </View>
  );
};

// Fonte a pillola dentro una frase: sul telefono la View sta in linea nel Text nativo; sul web serve inline-flex.
const inlineOnWeb = (Platform.OS === "web" ? { display: "inline-flex", verticalAlign: "middle" } : {}) as unknown as ViewStyle;

const Source: Renderer = ({ props }) => {
  const { theme } = useUi();
  const url = String(props.url ?? "");
  const label = String(props.label ?? "");
  const host = /^https?:\/\/([^/?#]+)/i.exec(url)?.[1];
  if (!host) return <Text style={{ color: theme.colors.foreground }}>{label}</Text>;
  const more = Number(props.more) > 0 ? ` +${Number(props.more)}` : "";
  return (
    <Pressable accessibilityRole="link" onPress={() => void openExternal(url)} style={[{ marginHorizontal: space[4] }, inlineOnWeb]}>
      <View style={{ flexDirection: "row", alignItems: "center", height: 20, paddingHorizontal: space[8], gap: space[4], borderRadius: 999, backgroundColor: theme.colors.surface2 }}>
        <Image source={{ uri: `https://www.google.com/s2/favicons?domain=${host}&sz=32` }} style={{ width: 14, height: 14, borderRadius: 7 }} />
        <Text style={{ color: theme.colors.foreground, fontSize: 12, lineHeight: 16, fontWeight: "500" }}>{`${label}${more}`}</Text>
      </View>
    </Pressable>
  );
};

// Valore con il formato italiano (virgola decimale, punto nelle migliaia). Scritto a mano: Intl su alcuni motori non ha it-IT.
// shortcut: basta questo formato per le etichette del plugin, da passare a Intl quando servono altre lingue o valute con regole proprie.
export function formatBarValue(value: number, format?: string, currency = "EUR"): string {
  const decimals = format === "currency" ? 2 : Number.isInteger(value) ? 0 : 1;
  const [whole = "0", fraction] = Math.abs(value).toFixed(decimals).split(".");
  const text = `${value < 0 ? "-" : ""}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${fraction ? `,${fraction}` : ""}`;
  if (format === "currency") return `${text} ${currency === "EUR" ? "€" : currency}`;
  if (format === "percent") return `${text}%`;
  return text;
}

// Una voce della lista: la barra cresce all'ingresso con una curva che rallenta (mai lineare).
function BarRow({ label, value, max, format, currency, highlight }: { label: string; value: number; max: number; format?: string; currency?: string; highlight: boolean }) {
  const { theme } = useUi();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [progress]);
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const fill = highlight ? theme.colors.statusSuccess : theme.colors.foregroundMuted;
  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space[8] }}>
        <Text selectable style={{ flex: 1, color: theme.colors.foreground, fontSize: 15, lineHeight: 20 }}>{label}</Text>
        <Text selectable style={{ color: theme.colors.foreground, fontSize: 15, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{formatBarValue(value, format, currency)}</Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: theme.colors.surface1 }}>
        <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: fill, width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", `${percent}%`] }) }} />
      </View>
    </View>
  );
}

const BarList: Renderer = ({ props }) => {
  const { theme } = useUi();
  const items: { label: string; value: number; highlight?: boolean }[] = props.items ?? [];
  const max = Math.max(0, ...items.map((item) => Number(item.value) || 0));
  return (
    <Squircle radius={20} style={{ backgroundColor: theme.colors.surface2 }}>
      <View style={{ padding: space[16], gap: space[16] }}>
        {items.map((item, index) => (
          <BarRow key={index} label={String(item.label ?? "")} value={Number(item.value) || 0} max={max} format={props.format} currency={props.currency} highlight={item.highlight === true} />
        ))}
        {props.caption ? <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{String(props.caption)}</Text> : null}
      </View>
    </Squircle>
  );
};

// Senza tono il riquadro è blu, neutro: il verde vale solo per una buona notizia (22 dicembre 2026, Matteo).
const highlightColor: Record<string, (colors: Record<string, string>) => string> = {
  success: (colors) => colors.statusSuccess,
  info: () => iconPalette.blue,
  warning: (colors) => colors.statusWarning,
  purple: () => "#8b5cf6",
};

// Sfondo tenue: il colore del tono con poca opacità (solo colori esadecimali, altrimenti resta il riempimento del tema).
const tint = (color: string): string => {
  const match = /^#([0-9a-fA-F]{6})$/.exec(color);
  if (!match) return color;
  const value = match[1] ?? "";
  return `rgba(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)}, 0.12)`;
};

const Highlight: Renderer = ({ props, renderNode }) => {
  const { theme } = useUi();
  const color = (highlightColor[props.tone ?? "info"] ?? highlightColor.info)(theme.colors as Record<string, string>);
  const meaning = meaningColor(String(props.icon ?? ""));
  return (
    <Squircle radius={16} style={{ backgroundColor: tint(color) }}>
      <View style={{ padding: space[16], gap: space[8] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[8] }}>
          <PaseoIcon name={lucideName(String(props.icon ?? "sparkles"))} size={18} color={meaning ? iconPalette[meaning] : color} />
          <Text selectable style={{ color, fontSize: 16, lineHeight: 22, fontWeight: "600" }}>{String(props.title ?? "")}</Text>
        </View>
        {renderNode(props.children)}
      </View>
    </Squircle>
  );
};

export const richRenderers: Record<string, Renderer> = { ItemCard, Source, BarList, Highlight };
