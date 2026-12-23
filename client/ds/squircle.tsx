import type { PropsWithChildren } from "react";
import { useState } from "react";
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { ringPath, squirclePath } from "./squircle-path.js";

type SquircleProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  radius?: number;
  fill?: boolean;
}>;

/**
 * On web a measured wrapper applies Figma's smoothing-1 path. The border is a
 * second layer, filled with the border color and clipped to a ring: a CSS
 * border would be cut at the corners by clipPath.
 */
export function Squircle({ children, style, radius = 20, fill = true }: SquircleProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const path = Platform.OS === "web" && size.width > 0 && size.height > 0
    ? squirclePath(size.width, size.height, radius)
    : undefined;
  const clipStyle = path ? ({ clipPath: `path('${path}')` } as ViewStyle) : undefined;
  const resolved = StyleSheet.flatten(style) ?? {};
  const { borderWidth, borderColor, ...contentStyle } = resolved;
  return (
    // La misura serve solo al ritaglio del web: sul telefono farebbe disegnare due volte ogni riquadro.
    <View onLayout={Platform.OS === "web" ? onLayout : undefined} style={fill ? { width: "100%", alignSelf: "stretch" } : { alignSelf: "flex-start" }}>
      <View
        style={[{
          width: fill ? "100%" : undefined,
          alignSelf: fill ? "stretch" : "flex-start",
          overflow: "hidden",
          borderRadius: radius,
          borderCurve: "continuous",
        }, path ? contentStyle : resolved, clipStyle]}
      >
        {children}
      </View>
      {path && borderWidth ? (
        <View
          pointerEvents="none"
          style={[{ position: "absolute", inset: 0, backgroundColor: borderColor }, { clipPath: `path(evenodd, '${ringPath(size.width, size.height, radius, borderWidth)}')` } as ViewStyle]}
        />
      ) : null}
    </View>
  );
}
