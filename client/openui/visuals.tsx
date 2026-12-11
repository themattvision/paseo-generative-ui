import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { look, space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";

type Step = { label: string; detail?: string };
type Criterion = { label: string; weight: number };
type Option = { label: string; scores: number[] };

const clamp = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? Math.min(10, Math.max(0, value)) : 0;
const labelOf = (value: unknown, fallback: string) => typeof value === "string" && value.trim() ? value : fallback;

function FlowStep({ step, index, last }: { step: Step; index: number; last: boolean }) {
  const { theme } = useUi();
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const [settled, setSettled] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    setSettled(false);
    const animation = Animated.timing(progress, { toValue: open ? 1 : 0, duration: 260, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
    animation.start(({ finished }) => { if (finished && open) setSettled(true); });
    return () => animation.stop();
  }, [open, progress]);
  const detail = typeof step.detail === "string" ? step.detail.trim() : "";
  const title = labelOf(step.label, `Passaggio ${index + 1}`);
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch" }}>
      <View style={{ width: 32, alignItems: "center" }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: look.fill, alignItems: "center", justifyContent: "center" }}><Text style={{ color: look.glyph, fontSize: 12, fontWeight: "700" }}>{index + 1}</Text></View>
        {!last && <View style={{ width: 2, flex: 1, minHeight: 16, backgroundColor: theme.colors.border }} />}
      </View>
      <View style={{ flex: 1, paddingLeft: space[8], paddingBottom: last ? 0 : space[12] }}>
        <Pressable disabled={!detail} accessibilityRole={detail ? "button" : undefined} accessibilityLabel={title} accessibilityState={detail ? { expanded: open } : undefined} onPress={() => setOpen(value => !value)} style={{ minHeight: 32, flexDirection: "row", alignItems: "center", gap: space[8] }}>
          <Text style={{ flex: 1, color: theme.colors.foreground, fontSize: 15, lineHeight: 21, fontWeight: "600" }}>{title}</Text>
          {!!detail && <Animated.Text style={{ color: theme.colors.foregroundMuted, fontSize: 18, transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }) }] }}>⌄</Animated.Text>}
        </Pressable>
        {!!detail && <Animated.View pointerEvents={open ? "auto" : "none"} accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"} style={settled ? undefined : { height: progress.interpolate({ inputRange: [0, 1], outputRange: [0, height] }), opacity: progress, overflow: "hidden" }}>
          <View onLayout={event => setHeight(Math.ceil(event.nativeEvent.layout.height))} style={settled ? undefined : { position: "absolute", top: 0, left: 0, right: 0 }}><Text selectable style={{ paddingTop: space[4], color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{detail}</Text></View>
        </Animated.View>}
      </View>
    </View>
  );
}

export function FlowDiagram({ steps }: { steps: Step[] }) {
  const { theme } = useUi();
  const safe = Array.isArray(steps) ? steps.filter(item => item && typeof item === "object").slice(0, 50) : [];
  if (!safe.length) return <Text style={{ color: theme.colors.foregroundMuted }}>Nessun passaggio disponibile</Text>;
  return <View style={{ width: "100%" }}>{safe.map((step, index) => <FlowStep key={index} step={step} index={index} last={index === safe.length - 1} />)}</View>;
}

export function WeightedComparison({ criteria, options }: { criteria: Criterion[]; options: Option[] }) {
  const { theme } = useUi();
  const safeCriteria = Array.isArray(criteria) ? criteria.filter(item => item && typeof item === "object").slice(0, 30) : [];
  const safeOptions = Array.isArray(options) ? options.filter(item => item && typeof item === "object").slice(0, 30) : [];
  const initial = safeCriteria.map(item => clamp(item.weight));
  const signature = JSON.stringify(safeCriteria.map(item => [item.label, item.weight]));
  const [weights, setWeights] = useState(initial);
  useEffect(() => { setWeights(initial); }, [signature]);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!safeCriteria.length || !safeOptions.length) return <Text style={{ color: theme.colors.foregroundMuted }}>Aggiungi criteri e opzioni per confrontarli</Text>;
  return <View style={{ width: "100%", gap: space[16] }}>
    <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>Modifica i pesi per dare più importanza ai criteri che contano per te</Text>
    <View style={{ gap: space[8] }}>{safeCriteria.map((criterion, index) => {
      const weight = weights[index] ?? clamp(criterion.weight);
      const name = labelOf(criterion.label, `Criterio ${index + 1}`);
      const change = (delta: number) => setWeights(current => safeCriteria.map((item, i) => i === index ? clamp((current[i] ?? clamp(item.weight)) + delta) : (current[i] ?? clamp(item.weight))));
      return <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: space[8] }}>
        <Text style={{ flex: 1, color: theme.colors.foreground, fontSize: 14, lineHeight: 20 }}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Riduci il peso di ${name}`} accessibilityState={{ disabled: weight <= 0 }} disabled={weight <= 0} onPress={() => change(-1)} style={{ width: 44, height: 44, justifyContent: "center", alignItems: "center", opacity: weight <= 0 ? 0.35 : 1 }}><Text style={{ color: theme.colors.foreground, fontSize: 22 }}>−</Text></Pressable>
        <Text accessibilityLabel={`Peso ${weight} su 10`} style={{ minWidth: 24, textAlign: "center", color: theme.colors.foreground, fontSize: 15, fontWeight: "700" }}>{weight}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Aumenta il peso di ${name}`} accessibilityState={{ disabled: weight >= 10 }} disabled={weight >= 10} onPress={() => change(1)} style={{ width: 44, height: 44, justifyContent: "center", alignItems: "center", opacity: weight >= 10 ? 0.35 : 1 }}><Text style={{ color: theme.colors.foreground, fontSize: 22 }}>+</Text></Pressable>
      </View>;
    })}</View>
    <View style={{ gap: space[8] }}>{safeOptions.map((option, index) => {
      const scores = Array.isArray(option.scores) ? option.scores : [];
      const complete = safeCriteria.every((_, i) => (weights[i] ?? 0) === 0 || (typeof scores[i] === "number" && Number.isFinite(scores[i])));
      const average = total > 0 && complete ? safeCriteria.reduce((sum, _, i) => sum + clamp(scores[i]) * (weights[i] ?? 0), 0) / total : null;
      return <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: space[8], borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: space[8] }}><Text style={{ flex: 1, color: theme.colors.foreground, fontSize: 15, lineHeight: 21, fontWeight: "600" }}>{labelOf(option.label, `Opzione ${index + 1}`)}</Text><Text accessibilityLabel={average === null ? "Punteggio non disponibile" : `Punteggio ${average.toFixed(1)} su 10`} style={{ color: theme.colors.foreground, fontSize: 16, fontWeight: "700" }}>{average === null ? "—" : `${average.toFixed(1)} / 10`}</Text></View>;
    })}</View>
    {!total && <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>Aumenta almeno un peso per vedere i punteggi</Text>}
  </View>;
}

export const visualRenderers: Record<string, Renderer> = {
  FlowDiagram: ({ props }) => <FlowDiagram steps={props.steps} />,
  WeightedComparison: ({ props }) => <WeightedComparison criteria={props.criteria} options={props.options} />,
};
