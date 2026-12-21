// Voce con link come riquadro toccabile (21 dicembre 2026, Matteo dal telefono sul resoconto «Reel pubblicato ovunque»:
// «fa ancora cagare, vorrei un box per ogni piattaforma»). SINTOMO di prima: icona, titolo, badge e un link sottolineato
// a capo per ogni riga, tutto in fila senza separazione. Ora ogni voce con un Link è un riquadro squircle intero da
// toccare: icona su un fondo tinto del suo colore, titolo e badge, sotto il testo del link, freccia a destra.
// Unica eccezione voluta alla regola «niente box» del 19 novembre: qui il riquadro è il pulsante.
import { useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { openExternal } from "../web.js";
import { useUi } from "./base.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { iconColor } from "./media.js";

type Node = { typeName?: string; props?: Record<string, unknown> };

export function LinkTile({ leading, body, badges }: { leading: unknown[]; body: unknown[]; badges: React.ReactNode[] }) {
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
  return (
    <Pressable accessibilityRole="link" onPressIn={() => springTo(0.97)} onPressOut={() => springTo(1)} onPress={() => { if (/^https?:\/\//i.test(url)) void openExternal(url); }} style={{ width: "100%" }}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Squircle radius={20} style={{ backgroundColor: theme.colors.surface1, padding: space[16] }}>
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
