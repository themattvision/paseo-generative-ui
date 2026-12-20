import { Text, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";
import { PhotoBlock } from "./media.js";

// SCHEDA CONTATTO (20 dicembre 2026, richiesta di Matteo dal telefono: «la scheda contatto è un componente»).
// Rettangolo orizzontale con bordo evidente: foto quadrata a sinistra (larghezza fissa), poi nome, numero, stato e
// dettaglio subito accanto, senza il vuoto che lasciava la griglia a due colonne. Il nome si rimpicciolisce e va a
// capo da solo quando è lungo (fino a tre righe). Su desktop la scheda non supera 460 px. I pulsanti stanno FUORI,
// sotto la scheda (li disegna l'agente con Grid di Button).
const PHOTO_SIZE = 96;
const CARD_MAX_WIDTH = 460;

/** Corpo del nome in base alla lunghezza: i nomi lunghi vanno più piccoli invece di occupare cinque righe. */
export function nameFontSize(name: string): number {
  const length = name.trim().length;
  if (length <= 14) return 24;
  if (length <= 22) return 20;
  if (length <= 34) return 18;
  return 16;
}

const toneColor: Record<string, string> = {
  neutral: "foregroundMuted", info: "accent", success: "statusSuccess", warning: "statusWarning", danger: "statusDanger", purple: "accent", pink: "accent",
};

const ContactCard: Renderer = ({ props }) => {
  const { theme } = useUi();
  const name = String(props.name ?? "").trim();
  const photo = typeof props.photo === "string" && props.photo.trim() ? props.photo.trim() : undefined;
  // Foto cercata su Wikipedia e Commons: SOLO per personaggi pubblici noti (photoSearch = nome e cognome), mai per contatti privati.
  const photoSearch = !photo && typeof props.photoSearch === "string" && props.photoSearch.trim() ? props.photoSearch.trim() : undefined;
  const fontSize = nameFontSize(name);
  const tone = (theme.colors as Record<string, string>)[toneColor[props.statusColor ?? "success"] ?? "statusSuccess"];
  return (
    <View style={{ width: "100%", maxWidth: CARD_MAX_WIDTH }}>
      <Squircle radius={20} style={{ backgroundColor: theme.colors.surface1, borderWidth: 2, borderColor: theme.colors.foregroundMuted }}>
        <View style={{ flexDirection: "row", alignItems: "center", padding: space[8], gap: space[12] }}>
          <View style={{ width: PHOTO_SIZE, flexShrink: 0 }}>
            {photo || photoSearch ? (
              <PhotoBlock src={photo} query={photoSearch ?? name} fallback="portrait" props={{ aspectRatio: 1, radius: 14 }} />
            ) : (
              <Squircle radius={14} style={{ backgroundColor: theme.colors.surface2 }}>
                <View style={{ width: "100%", aspectRatio: 1, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: theme.colors.foreground, fontSize: 36, fontWeight: "600" }}>{name.slice(0, 1).toUpperCase()}</Text>
                </View>
              </Squircle>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: space[4] }}>
            <Text selectable numberOfLines={3} style={{ color: theme.colors.foreground, fontSize, lineHeight: Math.round(fontSize * 1.15), fontWeight: "600", letterSpacing: -fontSize * 0.02 }}>{name}</Text>
            {props.phone ? (
              <Text selectable numberOfLines={1} style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 19, fontWeight: "500", fontVariant: ["tabular-nums"] }}>{String(props.phone)}</Text>
            ) : null}
            {props.status ? (
              <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: space[4], paddingHorizontal: space[8], paddingVertical: space[4], borderRadius: 999, backgroundColor: theme.colors.surface2 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone }} />
                <Text numberOfLines={1} style={{ color: theme.colors.foreground, fontSize: 12, fontWeight: "500" }}>{String(props.status)}</Text>
              </View>
            ) : null}
            {props.detail ? <Text numberOfLines={3}style={{ color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 17 }}>{String(props.detail)}</Text> : null}
          </View>
        </View>
      </Squircle>
    </View>
  );
};

export const contactRenderers: Record<string, Renderer> = { ContactCard };
