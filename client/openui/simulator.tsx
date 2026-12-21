import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View, type TextStyle } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";
import { evaluateFormula } from "./formula.js";
import { formatBarValue } from "./rich-cards.js";

// Simulatore «ricavi con i nuovi prezzi»: slider per ogni input, risultato grande che si aggiorna dal vivo.

type SimInput = { name: string; label?: string; min?: number; max?: number; step?: number; value?: number; format?: string };
type SimOutput = { label?: string; formula?: string; format?: string };

function bounds(input: SimInput) {
  const min = Number(input.min ?? 0);
  const max = Math.max(min + 1, Number(input.max ?? 100));
  const step = Number(input.step) > 0 ? Number(input.step) : 1;
  return { min, max, step };
}

// Il numero animato: si muove dal valore precedente in circa 250 ms con curva che rallenta. Con formula non valida mostra «—».
function SmoothNumber({ value, format, currency, style }: { value: number | null; format?: string; currency: string; style: TextStyle }) {
  const progress = useRef(new Animated.Value(value ?? 0)).current;
  const [shown, setShown] = useState(value ?? 0);
  useEffect(() => {
    if (value === null) return;
    const id = progress.addListener(({ value: next }) => setShown(next));
    Animated.timing(progress, { toValue: value, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => progress.removeListener(id);
  }, [progress, value]);
  return <Text selectable style={style}>{value === null ? "—" : formatBarValue(shown, format, currency)}</Text>;
}

// Stile dello Slider di controls.tsx: traccia da 4 px e passi −/+ da 44 px.
function SimulatorSlider({ input, value, currency, onChange }: { input: SimInput; value: number; currency: string; onChange: (next: number) => void }) {
  const { theme } = useUi();
  const { min, max, step } = bounds(input);
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const fraction = (value - min) / (max - min);
  const stepButton = (sign: 1 | -1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={sign < 0 ? "Diminuisci" : "Aumenta"} onPress={() => onChange(clamp(Number((value + sign * step).toFixed(6))))} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: theme.colors.foreground, fontSize: 20, fontWeight: "600" }}>{sign < 0 ? "−" : "+"}</Text>
    </Pressable>
  );
  return (
    <View style={{ width: "100%", gap: space[4] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18, fontWeight: "500" }}>{input.label ?? input.name}</Text>
        <Text style={{ color: theme.colors.foreground, fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{formatBarValue(value, input.format, currency)}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {stepButton(-1)}
        <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: theme.colors.border, overflow: "hidden" }}>
          <View style={{ width: `${Math.round(fraction * 100)}%`, height: 4, backgroundColor: theme.colors.foreground }} />
        </View>
        {stepButton(1)}
      </View>
    </View>
  );
}

const Simulator: Renderer = ({ props }) => {
  const { theme } = useUi();
  const inputs = Array.isArray(props.inputs) ? (props.inputs as SimInput[]) : [];
  const outputs = Array.isArray(props.outputs) ? (props.outputs as SimOutput[]) : [];
  const currency = String(props.currency ?? "EUR");
  // Solo i valori toccati dall'utente: gli altri seguono il valore iniziale, così un blocco in streaming non resta indietro.
  const [edits, setEdits] = useState<Record<number, number>>({});
  const values = inputs.map((input, index) => {
    const { min, max } = bounds(input);
    return Math.min(max, Math.max(min, Number(edits[index] ?? input.value) || 0));
  });
  const vars: Record<string, number> = {};
  inputs.forEach((input, index) => {
    vars[String(input.name)] = values[index];
  });
  const result = evaluateFormula(String(props.formula ?? ""), vars);
  const caption = props.caption ? String(props.caption) : "";
  return (
    <Squircle radius={20} style={{ backgroundColor: theme.colors.surface2 }}>
      <View style={{ width: "100%", padding: space[16], gap: space[16] }}>
        {props.title ? <Text selectable style={{ color: theme.colors.foreground, fontSize: 16, lineHeight: 22, fontWeight: "600" }}>{String(props.title)}</Text> : null}
        {inputs.map((input, index) => (
          <SimulatorSlider key={`${input.name}-${index}`} input={input} value={values[index]} currency={currency} onChange={(next) => setEdits((prev) => ({ ...prev, [index]: next }))} />
        ))}
        <View style={{ gap: space[4] }}>
          <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18, fontWeight: "500" }}>{String(props.resultLabel ?? "")}</Text>
          <SmoothNumber value={result} format={props.format as string | undefined} currency={currency} style={{ color: theme.colors.foreground, fontSize: 28, lineHeight: 34, fontWeight: "700", fontVariant: ["tabular-nums"] }} />
        </View>
        {outputs.map((output, index) => (
          <View key={`${output.label ?? ""}-${index}`} style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space[8] }}>
            <Text selectable style={{ flex: 1, color: theme.colors.foregroundMuted, fontSize: 15, lineHeight: 20 }}>{String(output.label ?? "")}</Text>
            <SmoothNumber value={evaluateFormula(String(output.formula ?? ""), vars)} format={output.format} currency={currency} style={{ color: theme.colors.foreground, fontSize: 15, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"] }} />
          </View>
        ))}
        {caption ? <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{caption}</Text> : null}
      </View>
    </Squircle>
  );
};

export const simulatorRenderers: Record<string, Renderer> = { Simulator };
