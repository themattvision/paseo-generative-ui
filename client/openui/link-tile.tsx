// Voce con link come riquadro toccabile (21 dicembre 2026, Matteo dal telefono sul resoconto «Reel pubblicato ovunque»:
// «fa ancora cagare, vorrei un box per ogni piattaforma»). SINTOMO di prima: icona, titolo, badge e un link sottolineato
// a capo per ogni riga, tutto in fila senza separazione. Ora ogni voce con un Link è un riquadro squircle intero da
// toccare: icona su un fondo tinto del suo colore, titolo e badge, sotto il testo del link, freccia a destra.
// Unica eccezione voluta alla regola «niente box» del 19 novembre: qui il riquadro è il pulsante.
import { createContext, useContext, useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { openExternal } from "../web.js";
import { useUi } from "./base.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { iconColor, iconPalette } from "./icon-color.js";

// Luce di stato nell'angolo in alto a destra, «cerchio al contrario» (22 dicembre 2026, schizzo di Matteo). Il bordo della luce
// è CONCAVO: piena nell'angolo, si assottiglia lungo il bordo alto e quello destro. Il centro del gradiente sta quindi
// all'interno del riquadro, nel vertice opposto di un quadrato GLOW, e si colora solo ciò che è FUORI dal cerchio.
// Senza librerie di gradienti: anelli con il buco trasparente e bordo spesso, sempre più larghi, che si sommano.
// Solo per i badge con un colore di stato: verde online (success), arancio (warning), rosso (danger).
const statusTone: Record<string, string> = { success: iconPalette.green, warning: iconPalette.orange, danger: iconPalette.red };
const GLOW = 132;
const HOLES = Array.from({ length: 40 }, (_, index) => GLOW + GLOW * (Math.SQRT2 - 1) * (index / 40) ** 0.9);
function StatusGlow({ color }: { color: string }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, width: GLOW, height: GLOW, overflow: "hidden" }}>
      {HOLES.map((hole) => {
        const outer = hole + GLOW;
        return <View key={hole} style={{ position: "absolute", left: -outer, top: GLOW - outer, width: outer * 2, height: outer * 2, borderRadius: outer, borderWidth: GLOW, borderColor: color, opacity: 0.024 }} />;
      })}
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
