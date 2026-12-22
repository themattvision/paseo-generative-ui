import { Fragment, useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { rememberPressedLabel } from "../pressed.js";
import { createLibrary, defineComponent, useTriggerAction } from "./react-lang";
import { openUiComponentDefs } from "../../shared/openui-signatures.js";
import { Squircle } from "../ds/squircle.js";
import { space, look } from "../ds/tokens.js";
import { foldOpenButtons, groupLinkTiles, insertItemDividers, mergeItemText, rowItemLayout } from "./row-layout.js";
import { Badge } from "./badge.js";
import { LinkTile, TileGridContext } from "./link-tile.js";
import { richRenderers } from "./rich-cards.js";
import { OpenUiContext, useUi, type Renderer } from "./base.js";
import { contentRenderers } from "./content.js";
import { collapsibleRenderers } from "./collapsible.js";
import { instagramRenderers } from "./instagram.js";
import { controlRenderers } from "./controls.js";
import { simulatorRenderers } from "./simulator.js";
import { mediaRenderers } from "./media.js";
import { lucideName } from "./icon-name.js";
import { contactRenderers } from "./contact.js";
import { Markdown, copyText, useToast } from "@getpaseo/plugin/client/ui";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { openAgentChat } from "../agent-nav.js";
import { Audio } from "./audio.js";
import { useFinaleGlass } from "../finale-glass.js";
import { LinkedText, Prose } from "./rich-text.js";
import { Feedback } from "./feedback.js";
import { visualRenderers } from "./visuals.js";
import { VideoBlock } from "./video-player.js";
import { FileBlock } from "./file-card.js";

export { OpenUiContext };

const alignMap = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch" } as const;
const gapOf = (value: number | undefined, fallback: number) => (value ?? fallback) as number;

const Col: Renderer = ({ props, renderNode }) => {
  const { compact } = useUi();
  return (
    <View style={{ width: "100%", gap: gapOf(props.gap, compact ? space[8] : space[16]), alignItems: alignMap[props.align as keyof typeof alignMap] ?? "stretch" }}>
      {groupLinkTiles(insertItemDividers(foldOpenButtons(mergeItemText(props.children, compact), compact)), compact).map((piece, index) => {
        const grid = (piece as { grid?: unknown[] })?.grid;
        if (!grid) return <Fragment key={index}>{renderNode(piece)}</Fragment>;
        // Due colonne con righe di pari altezza; un riquadro dispari resta da solo a mezza larghezza.
        const pairs = Array.from({ length: Math.ceil(grid.length / 2) }, (_, row) => grid.slice(row * 2, row * 2 + 2));
        return (
          <TileGridContext.Provider key={index} value={true}>
            <View style={{ width: "100%", gap: space[12] }}>
              {pairs.map((pair, row) => (
                <View key={row} style={{ flexDirection: "row", gap: space[12], alignItems: "stretch" }}>
                  {pair.map((tile, cell) => <View key={cell} style={{ flex: 1 }}>{renderNode(tile)}</View>)}
                  {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
                </View>
              ))}
            </View>
          </TileGridContext.Provider>
        );
      })}
    </View>
  );
};

// Voce con icona, testo e badge: icona a sinistra, testo che va a capo con il rientro sotto il testo (non sotto l'icona),
// badge a destra allineato alla prima riga; un badge lungo sul telefono scende sotto il testo, dentro la stessa colonna.
// Icona allineata al titolo (21 dicembre 2026, Matteo dal telefono: «icone e titoletto non sono allineati»). SINTOMO:
// l'icona stava 2 pt più in alto del testo. La scatola è alta come la riga del titolo (26) e scende di 2 pt, così il
// centro dell'icona cade sul centro ottico delle lettere minuscole e non sul centro geometrico della riga.
const iconBox = { height: 26, paddingTop: 2, justifyContent: "center" } as const;

const ItemRow: Renderer = ({ props, renderNode }) => {
  const { compact } = useUi();
  const { theme } = useUi();
  const layout = rowItemLayout(props.children, compact)!;
  // Il titolo di una voce è testo normale (peso medio, colore del testo, interlinea 1.5), non l'intestazione Markdown dell'app:
  // quella usciva in grassetto e colorata (SINTOMO 21 dicembre 2026, Matteo: «tutto bold, tutto rosso, poca interlinea»).
  const body = (child: unknown) => {
    const node = child as { typeName?: string; props?: Record<string, unknown> };
    if (node?.typeName !== "Title") return renderNode(child);
    const size = node.props?.size === "md" ? 18 : 16;
    return <Text selectable style={{ color: theme.colors.foreground, fontSize: size, lineHeight: 26, fontWeight: "600" }}>{String(node.props?.text ?? "")}</Text>;
  };
  const badges = layout.trailing.filter((child) => (child as { typeName?: string })?.typeName === "Badge").map((child, index) => <View key={index}>{renderNode(child)}</View>);
  // Il badge sta subito dopo il titolo (mai lontano a destra, SINTOMO 21 dicembre 2026: «pillola lontanissima da ciò a cui si riferisce»);
  // le icone dopo il testo restano a destra.
  const icons = layout.trailing.filter((child) => (child as { typeName?: string })?.typeName !== "Badge");
  // Una voce con un Link diventa un riquadro toccabile (vedi link-tile.tsx).
  if (layout.body.some((child) => (child as { typeName?: string })?.typeName === "Link")) return <LinkTile leading={layout.leading} body={layout.body} badges={badges} status={String((layout.trailing.find((child) => (child as { typeName?: string })?.typeName === "Badge") as { props?: Record<string, unknown> } | undefined)?.props?.color ?? "")} />;
  const [head, ...rest] = layout.body;
  return (
    <View style={{ width: "100%", flexDirection: "row", alignItems: "flex-start", gap: gapOf(props.gap, space[12]), paddingVertical: space[8] }}>
      {layout.leading.map((child, index) => <View key={index} style={iconBox}>{renderNode(child)}</View>)}
      <View style={{ flex: 1, minWidth: 0, gap: space[4] }}>
        <View style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space[8], rowGap: space[4] }}>
          {head ? <View style={{ flexShrink: 1 }}>{body(head)}</View> : null}
          {badges}
        </View>
        {rest.map((child, index) => <View key={index} style={{ width: "100%" }}>{body(child)}</View>)}
      </View>
      {icons.map((child, index) => <View key={index} style={iconBox}>{renderNode(child)}</View>)}
    </View>
  );
};

const Row: Renderer = (renderProps) => {
  const { props, renderNode } = renderProps;
  const { compact } = useUi();
  if (rowItemLayout(props.children, compact)) return <ItemRow {...renderProps} />;
  const justify = props.justify === "between" ? "space-between" : props.justify === "end" ? "flex-end" : props.justify === "center" ? "center" : "flex-start";
  return (
    <View style={{ width: "100%", flexDirection: "row", flexWrap: props.wrap || compact ? "wrap" : "nowrap", gap: gapOf(props.gap, space[8]), alignItems: alignMap[props.align as keyof typeof alignMap] ?? "center", justifyContent: justify }}>
      {renderNode(props.children)}
    </View>
  );
};

const Card: Renderer = ({ props, renderNode }) => {
  const context = useUi();
  const soft = props.variant === "soft";
  return (
    // Nessun bordo di default: la card è un riempimento morbido (soft più marcato), come nel riferimento open-intelligent-ui.
    // Solo `variant: "outline"` disegna un bordo sottile (richiesta di Matteo del 20 dicembre 2026, scheda contatto); lo Squircle
    // lo disegna come strato fratello, mai dentro il ritaglio, quindi non viene tagliato agli angoli.
    <Squircle
      radius={20}
      style={{
        backgroundColor: soft ? context.theme.colors.surface2 : context.theme.colors.surface1,
        ...(props.variant === "outline" ? { borderWidth: 2, borderColor: context.theme.colors.foregroundMuted } : null),
      }}
    >
      <View style={{ padding: gapOf(props.padding, context.compact ? space[12] : space[16]), gap: gapOf(props.gap, space[8]) }}>
        {renderNode(props.children)}
      </View>
    </Squircle>
  );
};

const titleSize = { sm: 16, md: 20, lg: 24, xl: 30, "2xl": 40, "3xl": 52 } as const;

// Titolo come intestazione Markdown dell'app: selezione vera con maniglie (come il testo della chat) invece del
// menu «Copia» che copia tutto e non evidenzia nulla (SINTOMO 29 novembre 2026: il codice di accesso grande non si selezionava).
const titleHeading = { sm: "###", md: "###", lg: "##", xl: "#", "2xl": "#", "3xl": "#" } as const;
const markdownSpecials = /([\\`*_{}\[\]<>#|~])/g;

const Title: Renderer = ({ props }) => {
  const context = useUi();
  const size = titleSize[props.size as keyof typeof titleSize] ?? 24;
  const text = String(props.text ?? "");
  if (text.trim() && !text.includes("\n")) {
    const heading = titleHeading[props.size as keyof typeof titleHeading] ?? "##";
    return <Markdown>{`${heading} ${text.replace(markdownSpecials, "\\$1")}`}</Markdown>;
  }
  return <Text selectable accessibilityRole="header" style={{ color: context.theme.colors.foreground, fontSize: size, lineHeight: Math.round(size * 1.1), fontWeight: "600", letterSpacing: -size * 0.02 }}>{props.text}</Text>;
};

const Text_: Renderer = ({ props, renderNode }) => {
  const context = useUi();
  const size = props.size === "xs" ? 12 : props.size === "sm" ? 14 : props.size === "lg" ? 18 : 16;
  // Paragrafo di sola stringa: Markdown dell'app (selezione parziale e link come nel testo normale della chat).
  if (typeof props.text === "string") {
    return <Prose text={props.text} size={size} italic={props.italic} lineThrough={props.lineThrough} maxLines={props.maxLines} weight={props.weight} color={context.theme.colors.foreground} />;
  }
  const content = renderNode(props.text);
  return <Text selectable numberOfLines={props.maxLines} style={{ color: context.theme.colors.foreground, fontSize: size, lineHeight: Math.round(size * 1.45), fontWeight: props.weight === "semibold" ? "600" : props.weight === "medium" ? "500" : "400", fontStyle: props.italic ? "italic" : "normal", textDecorationLine: props.lineThrough ? "line-through" : "none" }}>{content}</Text>;
};

const Caption: Renderer = ({ props }) => {
  const context = useUi();
  return <Text selectable style={{ color: context.theme.colors.foreground, fontSize: 16, lineHeight: 26 }}><LinkedText>{String(props.text ?? "")}</LinkedText></Text>;
};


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

const Button: Renderer = ({ props }) => {
  const trigger = useTriggerAction();
  return (
    <ButtonView
      label={props.label} variant={props.variant} color={props.color} icon={props.icon} disabled={props.disabled} block={props.block}
      onPress={() => { rememberPressedLabel(String(props.label)); trigger(props.label, undefined, props.action); }}
    />
  );
};

// Apre la chat di un altro agente (nessun messaggio all'agente: solo navigazione, vedi client/agent-nav.ts).
const AgentLink: Renderer = ({ props }) => {
  const toast = useToast();
  return (
    <ButtonView
      label={props.label} variant={props.variant ?? "soft"} icon={props.icon ?? "message-square"}
      onPress={() => { if (!openAgentChat(String(props.agentId), props.serverId ? String(props.serverId) : undefined)) toast.show("Cannot open the chat", { variant: "error" }); }}
    />
  );
};

// Copia il testo negli appunti del dispositivo (SDK Paseo `copyText`), senza messaggi all'agente. Nessuna azione @ nella libreria OpenUI lo fa.
const CopyButton: Renderer = ({ props }) => {
  const toast = useToast();
  return (
    <ButtonView
      label={props.label} variant={props.variant ?? "solid"} icon={props.icon ?? "copy"} block={props.block}
      onPress={() => { copyText(String(props.text ?? "")).then(() => toast.show("Copied", { variant: "success" })).catch(() => toast.show("Could not copy", { variant: "error" })); }}
    />
  );
};

const Table: Renderer = ({ props }) => {
  const context = useUi();
  const columns: string[] = props.columns ?? [];
  const rows: unknown[][] = props.rows ?? [];
  const cell = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");
  // Su telefono le colonne strette spezzano il testo: ogni riga diventa un blocco con il primo valore come titolo.
  if (context.compact && columns.length > 2) {
    return (
      <View style={{ width: "100%" }}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={{ paddingVertical: space[12], gap: space[4], borderTopWidth: rowIndex === 0 ? 0 : 1, borderColor: context.theme.colors.border }}>
            <Text selectable style={{ color: context.theme.colors.foreground, fontSize: 16, lineHeight: 23, fontWeight: "600" }}>{cell(row[0])}</Text>
            {columns.slice(1).map((column, offset) => (
              <Text key={offset} selectable style={{ color: context.theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>
                {column}: <Text style={{ color: context.theme.colors.foreground }}><LinkedText>{cell(row[offset + 1])}</LinkedText></Text>
              </Text>
            ))}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ width: "100%" }}>
      <View style={{ flexDirection: "row" }}>
        {columns.map((column, index) => (
          <Text key={index} selectable style={{ flex: 1, paddingVertical: space[8], paddingRight: space[8], color: context.theme.colors.foregroundMuted, fontSize: 12, fontWeight: "600" }}>{column}</Text>
        ))}
      </View>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={{ flexDirection: "row", borderTopWidth: 1, borderColor: context.theme.colors.border }}>
          {columns.map((_, cellIndex) => (
            <Text key={cellIndex} selectable style={{ flex: 1, paddingVertical: space[12], paddingRight: space[8], color: context.theme.colors.foreground, fontSize: 14 }}><LinkedText>{cell(row[cellIndex])}</LinkedText></Text>
          ))}
        </View>
      ))}
    </View>
  );
};

// Grafico a barre e a linee solo con View (niente react-native-svg nel runtime plugin).
const Chart: Renderer = ({ props }) => {
  const context = useUi();
  const data: Record<string, string | number>[] = props.data ?? [];
  const series: string[] = props.series ?? Object.keys(data[0] ?? {}).filter((key) => key !== props.x && typeof data[0]?.[key] === "number");
  const max = Math.max(1, ...data.flatMap((row) => series.map((key) => Number(row[key]) || 0)));
  const height = props.height ?? 160;
  if (props.type !== "bar" && props.type !== "line") {
    return <Text style={{ color: context.theme.colors.foregroundMuted, fontSize: 12 }}>Chart {props.type} is not available in the plugin yet.</Text>;
  }
  return (
    <View style={{ width: "100%", height, flexDirection: "row", alignItems: "flex-end", gap: space[8] }}>
      {data.map((row, index) => (
        <View key={index} style={{ flex: 1, height: "100%", justifyContent: "flex-end", gap: space[4] }}>
          <View style={{ height: `${Math.round(((Number(row[series[0]]) || 0) / max) * 100)}%`, borderRadius: 8, backgroundColor: context.theme.colors.accent, minHeight: 2 }} />
          <Text numberOfLines={1} style={{ color: context.theme.colors.foregroundMuted, fontSize: 11 }}>{String(row[props.x ?? "x"] ?? "")}</Text>
        </View>
      ))}
    </View>
  );
};

const renderers: Record<string, Renderer> = {
  Col, Row, Card, Title, Text: Text_, Caption, Badge, Button, CopyButton, AgentLink, Table, Chart, Audio, Feedback, ...visualRenderers, ...contentRenderers, ...collapsibleRenderers, ...instagramRenderers, ...controlRenderers, ...mediaRenderers, Video: VideoBlock, File: FileBlock, ...contactRenderers, ...richRenderers, ...simulatorRenderers,
};

export const openUiLibrary = createLibrary({
  components: openUiComponentDefs.map((def) =>
    defineComponent({ name: def.name, description: def.description, props: def.props, component: renderers[def.name] }),
  ),
});
