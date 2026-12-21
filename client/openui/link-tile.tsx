// Voce con link come riquadro toccabile (21 dicembre 2026, Matteo dal telefono sul resoconto «Reel pubblicato ovunque»:
// «fa ancora cagare, vorrei un box per ogni piattaforma»). SINTOMO di prima: icona, titolo, badge e un link sottolineato
// a capo per ogni riga, tutto in fila senza separazione. Ora ogni voce con un Link è un riquadro squircle intero da
// toccare: icona su un fondo tinto del suo colore, titolo e badge, sotto il testo del link, freccia a destra.
// Unica eccezione voluta alla regola «niente box» del 19 novembre: qui il riquadro è il pulsante.
import { createContext, useContext, useRef } from "react";
import { Animated, Platform, Pressable, Text, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { openExternal } from "../web.js";
import { useUi } from "./base.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { iconColor, iconPalette } from "./media.js";

// Alone di stato dietro la freccia (21 dicembre 2026, Matteo: «un gradiente vicino alla freccia che mi fa capire che è
// online», poi «i cerchi non sono sfocati»). Niente librerie di gradienti nel bundle: 20 cerchi concentrici (raggio fino a circa 50) con opacità
// minima si sommano in un gradiente radiale continuo, senza gradini visibili; sul web in più una sfocatura CSS.
// Solo per i badge con un colore di stato: verde online (success), arancio (warning), rosso (danger).
const statusTone: Record<string, string> = { success: iconPalette.green, warning: iconPalette.orange, danger: iconPalette.red };
const RINGS = Array.from({ length: 20 }, (_, index) => 4 + index * 2.5);
function StatusGlow({ color, middle }: { color: string; middle: boolean }) {
  const blur = Platform.OS === "web" ? ({ filter: "blur(10px)" } as object) : null;
  return (
    <View pointerEvents="none" style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, blur]}>
      {RINGS.map((radius) => (
        <View
          key={radius}
          style={{ position: "absolute", right: 25 - radius, ...(middle ? { top: "50%", marginTop: -radius } : { top: 25 - radius }), width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: color, opacity: 0.025 }}
        />
      ))}
    </View>
  );
}

// Dentro una griglia il riquadro si dispone in verticale (icona e freccia in alto, testi sotto) e riempie l'altezza della riga.
export const TileGridContext = createContext(false);

type Node = { typeName?: string; props?: Record<string, unknown> };

export function LinkTile({ leading, body, badges, status }: { leading: unknown[]; body: unknown[]; badges: React.ReactNode[]; status?: string }) {
  const glow = statusTone[String(status ?? "")];
  const { theme } = useUi();
  const nodes = body as Node[];
  const link = nodes.find((node) => node?.typeName === "Link");
  const title = nodes.find((node) => node?.typeName === "Title") ?? nodes.find((node) => node?.typeName !== "Link");
  const notes = nodes.filter((node) => node !== link && node !== title);
  const icon = (leading as Node[]).find((node) => node?.typeName === "Icon");
  const url = String(link?.props?.url ?? "");
  const iconName = String(icon?.props?.name ?? "link");
  const tone = iconColor(iconName, icon?.props?.color);
  const scale = useRef(new Animated.Value(1)).current;
  const springTo = (value: number) => Animated.spring(scale, { toValue: value, useNativeDriver: true, speed: 60, bounciness: value < 1 ? 0 : 8 }).start();
  const inGrid = useContext(TileGridContext);
  const onPress = () => { if (/^https?:\/\//i.test(url)) void openExternal(url); };
  if (inGrid) {
    // Angoli continui (squircle nativo su iOS) con una View semplice: lo Squircle a clip non si allunga in altezza.
    return (
      <Pressable accessibilityRole="link" onPressIn={() => springTo(0.97)} onPressOut={() => springTo(1)} onPress={onPress} style={{ flex: 1 }}>
        <Animated.View style={{ flex: 1, transform: [{ scale }], backgroundColor: theme.colors.surface1, borderRadius: 20, borderCurve: "continuous", overflow: "hidden", padding: space[16], gap: space[12] }}>
          {glow ? <StatusGlow color={glow} middle={false} /> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: `${tone}26` }}>
              <PaseoIcon name={iconName} size={22} color={tone} />
            </View>
            <PaseoIcon name="arrow-up-right" size={18} color={theme.colors.foregroundMuted} />
          </View>
          <View style={{ gap: space[4] }}>
            <Text style={{ color: theme.colors.foreground, fontSize: 16, lineHeight: 22, fontWeight: "600" }}>{String(title?.props?.text ?? "")}</Text>
            {notes.map((node, index) => <Text key={index} style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{String(node.props?.text ?? "")}</Text>)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[8], marginTop: "auto" }}>
            {badges}
            {link ? <Text style={{ color: tone, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>{String(link.props?.text ?? "Apri")}</Text> : null}
          </View>
        </Animated.View>
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="link" onPressIn={() => springTo(0.97)} onPressOut={() => springTo(1)} onPress={onPress} style={{ width: "100%" }}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Squircle radius={20} style={{ backgroundColor: theme.colors.surface1, padding: space[16] }}>
          {glow ? <StatusGlow color={glow} middle={true} /> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[12] }}>
            {icon ? (
              <Squircle radius={12} fill={false} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", backgroundColor: `${tone}26` }}>
                <PaseoIcon name={iconName} size={22} color={tone} />
              </Squircle>
            ) : null}
            <View style={{ flex: 1, minWidth: 0, gap: space[4] }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space[8], rowGap: space[4] }}>
                <Text style={{ color: theme.colors.foreground, fontSize: 16, lineHeight: 22, fontWeight: "600", flexShrink: 1 }}>{String(title?.props?.text ?? "")}</Text>
                {badges}
              </View>
              {notes.map((node, index) => <Text key={index} style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{String(node.props?.text ?? "")}</Text>)}
              {link ? <Text style={{ color: tone, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>{String(link.props?.text ?? "Apri")}</Text> : null}
            </View>
            <PaseoIcon name="arrow-up-right" size={18} color={theme.colors.foregroundMuted} />
          </View>
        </Squircle>
      </Animated.View>
    </Pressable>
  );
}
