import { z } from "zod";

const markdown = z.object({ kind: z.literal("markdown"), text: z.string() });
const interfaceBlock = z.object({ kind: z.literal("openui"), source: z.string(), fallback: z.string() });
const pending = z.object({ kind: z.literal("pending") });
export const inlineOpenUiSchema = z.object({
  messageId: z.string(),
  parts: z.array(z.discriminatedUnion("kind", [markdown, interfaceBlock, pending])),
});

type InlinePart = z.infer<typeof inlineOpenUiSchema>["parts"][number];

/** Split dedicated OpenUI fences and leave ordinary Markdown fences alone. */
export function splitInlineOpenUi(text: string, streaming: boolean): InlinePart[] | undefined {
  const parts: InlinePart[] = [];
  const lines = text.matchAll(/^ {0,3}(`{3,}|~{3,})([^\r\n]*)\r?$/gm);
  let fence: { marker: string; length: number; inline: boolean; start: number; body: number } | undefined;
  let proseStart = 0;
  const addProse = (end: number) => {
    const prose = text.slice(proseStart, end);
    if (prose.trim()) parts.push({ kind: "markdown", text: prose });
  };

  for (const match of lines) {
    const marker = match[1]!;
    const info = match[2]!.trim();
    const start = match.index;
    const end = start + match[0].length;
    if (!fence) {
      if (marker[0] === "`" && info.includes("`")) continue;
      fence = { marker: marker[0]!, length: marker.length, inline: info === "openui", start, body: end };
      continue;
    }
    if (marker[0] !== fence.marker || marker.length < fence.length || info) continue;
    if (fence.inline) {
      addProse(fence.start);
      parts.push({ kind: "openui", source: text.slice(fence.body, start).trim(), fallback: text.slice(fence.start, end) });
      proseStart = end;
    }
    fence = undefined;
  }
  if (fence?.inline && streaming) {
    addProse(fence.start);
    parts.push({ kind: "pending" });
    return parts;
  }
  if (!parts.length) return undefined;
  addProse(text.length);
  return parts;
}
