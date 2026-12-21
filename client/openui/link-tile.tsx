// Voce con link come riquadro toccabile (21 dicembre 2026, Matteo dal telefono sul resoconto «Reel pubblicato ovunque»:
// «fa ancora cagare, vorrei un box per ogni piattaforma»). SINTOMO di prima: icona, titolo, badge e un link sottolineato
// a capo per ogni riga, tutto in fila senza separazione. Ora ogni voce con un Link è un riquadro squircle intero da
// toccare: icona su un fondo tinto del suo colore, titolo e badge, sotto il testo del link, freccia a destra.
// Unica eccezione voluta alla regola «niente box» del 19 novembre: qui il riquadro è il pulsante.
import { createContext, useContext, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { openExternal } from "../web.js";
import { useUi } from "./base.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { iconColor, iconPalette } from "./media.js";

// Luce di stato sul lato destro del riquadro (21 dicembre 2026, Matteo con due schizzi: prima «un gradiente vicino alla
// freccia», poi «si vede che è un cerchio», infine la zona da illuminare disegnata dal bordo alto fino in fondo al bordo
// destro). La luce nasce dall'angolo in alto a destra ed è un'ellisse allungata verso il basso, misurata sul riquadro:
// larga circa metà riquadro, alta più del riquadro, così prende tutto il bordo destro e sfuma verso il centro.
// 32 ellissi concentriche con opacità minima si sommano in un gradiente continuo (nessuna libreria di gradienti).
// TRAPPOLE già viste: cerchio sulla freccia (bordi spenti), pochi cerchi (gradini), blur CSS (svuota i bordi).
// Solo per i badge con un colore di stato: verde online (success), arancio (warning), rosso (danger).
const statusTone: Record<string, string> = { success: iconPalette.green, warning: iconPalette.orange, danger: iconPalette.red };
const STEPS = Array.from({ length: 32 }, (_, index) => (index + 1) / 32);
function StatusGlow({ color }: { color: string }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const rx = size.width * 0.55;
  const stretch = size.width > 0 ? Math.max(1, (size.height * 1.15) / rx) : 1;
  return (
    <View pointerEvents="none" onLayout={(event) => setSize(event.nativeEvent.layout)} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
      {rx > 0 ? STEPS.map((step) => {
        const radius = rx * step;
        return <View key={step} style={{ position: "absolute", right: -radius, top: -radius, width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: color, opacity: 0.016, transform: [{ scaleY: stretch }] }} />;
      }) : null}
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
          {glow ? <StatusGlow color={glow} /> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: `${tone}26` }}>
              <PaseoIcon name={iconName} size={22} color={tone} />
            </View>
            <PaseoIcon name="arrow-up-right" size={18} color={theme.colors.foreground} />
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
          {glow ? <StatusGlow color={glow} /> : null}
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
            <PaseoIcon name="arrow-up-right" size={18} color={theme.colors.foreground} />
          </View>
        </Squircle>
      </Animated.View>
    </Pressable>
  );
}
