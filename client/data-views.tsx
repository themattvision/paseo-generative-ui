import { ScrollView, Text, View } from "react-native";
import type { KnownSpecNode } from "../shared/spec.js";
import { Grafico } from "./openui/chart.js";
import { space } from "./ds/tokens.js";
import { UiText, type UiContext } from "./ds/components.js";

export function DataTable({ node, context }: { node: Extract<KnownSpecNode, { type: "table" }>; context: UiContext }) {
  if (context.compact) return <View style={{ gap: space[8] }}>{node.rows.map((row, rowIndex) => <View key={rowIndex} style={{ padding: space[12], gap: space[4], borderWidth: 1, borderColor: context.theme.colors.border, borderRadius: 16, borderCurve: "continuous" }}>{node.columns.map((column) => <View key={column.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: space[12] }}><UiText variant="caption" context={context}>{column.label}</UiText><Text selectable style={{ color: context.theme.colors.foreground, fontSize: 13, flexShrink: 1, textAlign: "right" }}>{format(row[column.key])}</Text></View>)}</View>)}</View>;
  return <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel="Table scrolling horizontally"><View style={{ minWidth: "100%", borderWidth: 1, borderColor: context.theme.colors.border, borderRadius: 16, overflow: "hidden" }}><View style={{ flexDirection: "row", backgroundColor: context.theme.colors.surface2 }}>{node.columns.map((column) => <Cell key={column.key} value={column.label} align={column.align} context={context} header />)}</View>{node.rows.map((row, rowIndex) => <View key={rowIndex} style={{ flexDirection: "row", borderTopWidth: 1, borderColor: context.theme.colors.border }}>{node.columns.map((column) => <Cell key={column.key} value={format(row[column.key])} align={column.align} context={context} />)}</View>)}</View></ScrollView>;
}

function Cell({ value, align, context, header }: { value: string; align: "start" | "center" | "end"; context: UiContext; header?: boolean }) { return <Text selectable style={{ minWidth: 112, flex: 1, paddingHorizontal: space[12], paddingVertical: space[8], color: header ? context.theme.colors.foreground : context.theme.colors.foregroundMuted, fontSize: 13, fontWeight: header ? "700" : "400", textAlign: align === "start" ? "left" : align === "end" ? "right" : "center" }}>{value}</Text>; }
function format(value: string | number | boolean | null | undefined) { return value === null || value === undefined ? "" : value === true ? "Yes" : value === false ? "No" : String(value); }

// Il formato classico manda solo i valori: l'asse orizzontale è il numero d'ordine.
export function Chart({ node }: { node: Extract<KnownSpecNode, { type: "chart" }> }) {
  const lunga = Math.max(...node.series.map((series) => series.values.length));
  const dati = Array.from({ length: lunga }, (_, i) => Object.fromEntries([["n", String(i + 1)], ...node.series.map((series) => [series.label, series.values[i] ?? null])]));
  return <Grafico tipo={node.kind} dati={dati} x="n" serie={node.series.map((series) => series.label)} />;
}
