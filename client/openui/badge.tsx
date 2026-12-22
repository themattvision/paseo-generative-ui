import { Text, View } from "react-native";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";
import { iconPalette } from "./icon-color.js";

const badgeTone: Record<string, string> = {
  neutral: "foregroundMuted", success: "statusSuccess", warning: "statusWarning", danger: "statusDanger",
};
// Non l'accento del tema: in Paseo è verde, e un'etichetta informativa sembrava una buona notizia.
const plainTone: Record<string, string> = { info: iconPalette.blue, purple: iconPalette.purple, pink: iconPalette.pink };

export function badgeColor(color: unknown, colors: Record<string, string>): string {
  const key = String(color ?? "neutral");
  return plainTone[key] ?? colors[badgeTone[key] ?? "foregroundMuted"];
}

/** Etichetta colorata a pillola. Sta in un file a sé perché la usano anche le schede ItemCard. */
export function BadgeView({ text, color }: { text: unknown; color?: unknown }) {
  const { theme } = useUi();
  const tone = badgeColor(color, theme.colors as Record<string, string>);
  return (
    <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: space[4], paddingHorizontal: space[8], paddingVertical: space[4], borderRadius: 999, backgroundColor: theme.colors.surface2 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone }} />
      <Text selectable style={{ color: theme.colors.foreground, fontSize: 12, fontWeight: "500" }}>{String(text ?? "")}</Text>
    </View>
  );
}

export const Badge: Renderer = ({ props }) => <BadgeView text={props.text} color={props.color} />;
