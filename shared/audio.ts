import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const loadAudio = defineRpc({
  name: "audio.load",
  input: z.object({
    src: z.string().min(1).max(2048),
    signature: z.string().regex(/^[0-9a-f]{64}$/),
  }),
  output: z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), base64: z.string(), mime: z.enum(["audio/wav", "audio/mpeg"]), clipped: z.boolean() }),
    z.object({ ok: z.literal(false), message: z.string() }),
  ]),
});
