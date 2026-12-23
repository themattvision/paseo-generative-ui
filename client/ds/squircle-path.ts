import { getSvgPath } from "figma-squircle";

export const squirclePath = (width: number, height: number, cornerRadius: number) =>
  getSvgPath({ width, height, cornerRadius, cornerSmoothing: 1 });

/** Outer shape plus the same shape inset by the border: with evenodd only the ring between them is painted. */
export function ringPath(width: number, height: number, radius: number, border: number): string {
  const inner = squirclePath(width - border * 2, height - border * 2, Math.max(0, radius - border))
    // Only M and L are absolute in figma-squircle paths, the curves are relative.
    .replace(/([ML]) (\S+) (\S+)/g, (_, command, x, y) => `${command} ${Number(x) + border} ${Number(y) + border}`);
  return `${squirclePath(width, height, radius)} ${inner}`.replace(/\s+/g, " ").trim();
}
