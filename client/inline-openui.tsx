import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { Markdown } from "@getpaseo/plugin/client/ui";
import type { z } from "zod";
import type { inlineOpenUiSchema } from "../shared/inline-openui.js";
import { checkOpenUi } from "../shared/openui-signatures.js";
import { space } from "./ds/tokens.js";
import { EmbeddedGenerativeUi } from "./generative-ui.js";

type Props = PluginTimelineItemProps<z.infer<typeof inlineOpenUiSchema>>;

function InlineBlock({ source, fallback, rowId, layout, agentId, theme }: {
  source: string;
  fallback: string;
  rowId: string;
} & Pick<Props, "layout" | "agentId" | "theme">) {
  const valid = useMemo(() => checkOpenUi(source).ok, [source]);
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const reveal = Animated.timing(opacity, { toValue: 1, duration: 180, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    reveal.start();
    return () => reveal.stop();
  }, [opacity]);

  if (!valid) return <Markdown>{fallback}</Markdown>;
  return (
    <Animated.View style={{ opacity }}>
      <EmbeddedGenerativeUi data={{ openui: source, rowId }} theme={theme} layout={layout} agentId={agentId} />
    </Animated.View>
  );
}

export function InlineOpenUiItem({ item, layout, agentId, theme }: Props) {
  const { messageId, parts } = item.data;
  return (
    <View style={{ width: "100%", gap: space[8] }}>
      {parts.map((part, index) => {
        if (part.kind === "pending") return null;
        if (part.kind === "markdown") return <Markdown key={index}>{part.text}</Markdown>;
        return <InlineBlock key={index} source={part.source} fallback={part.fallback} rowId={`inline-${messageId}-${index}`} theme={theme} layout={layout} agentId={agentId} />;
      })}
    </View>
  );
}
