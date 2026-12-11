import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Squircle } from "../ds/squircle.js";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";

type Draft = { edited: string; note: string };

// Le bozze sono legate al testo originale e alla sua occorrenza, così un aggiornamento
// del blocco che aggiunge o riordina righe non cancella quelle già compilate.
export const Feedback: Renderer = ({ props }) => {
  const context = useUi();
  const { theme } = context;
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [status, setStatus] = useState<"ready" | "sending" | "sent" | "error">("ready");
  const sending = useRef(false);
  const occurrences = new Map<string, number>();
  const items = (Array.isArray(props.items) ? props.items : [])
    .filter((item: unknown): item is string => typeof item === "string")
    .map((text: string) => {
      const occurrence = occurrences.get(text) ?? 0;
      occurrences.set(text, occurrence + 1);
      return { text, key: JSON.stringify([text, occurrence]) };
    });
  const changes = items.flatMap(({ text, key }: { text: string; key: string }) => {
    const draft = drafts[key];
    if (!draft || (draft.edited === text && !draft.note.trim())) return [];
    return [{ originale: text, modifica: draft.edited, nota: draft.note.trim() }];
  });

  function update(key: string, text: string, field: keyof Draft, value: string) {
    setDrafts((previous) => ({
      ...previous,
      [key]: { ...(previous[key] ?? { edited: text, note: "" }), [field]: value },
    }));
    setStatus("ready");
  }

  async function send() {
    if (sending.current || changes.length === 0) return;
    sending.current = true;
    setStatus("sending");
    const lines = changes.map((change: { originale: string; modifica: string; nota: string }, index: number) => [
      `${index + 1}. Testo originale\n${change.originale}`,
      change.modifica !== change.originale ? `Testo modificato\n${change.modifica}` : "",
      change.nota ? `Nota\n${change.nota}` : "",
    ].filter(Boolean).join("\n"));
    const message = [props.title ? String(props.title) : "Feedback", ...lines].join("\n\n");
    try {
      await context.onAction({ id: "openui", once: false, agentId: context.agentId, payload: { messaggio: message, valori: { modifiche: changes } } });
      setStatus("sent");
    } catch {
      setStatus("error");
    } finally {
      sending.current = false;
    }
  }

  return (
    <View style={{ width: "100%", gap: space[12] }}>
      {props.title ? <Text selectable style={{ color: theme.colors.foreground, fontSize: 18, fontWeight: "700" }}>{String(props.title)}</Text> : null}
      {items.map(({ text, key }: { text: string; key: string }, index: number) => {
        const draft = drafts[key] ?? { edited: text, note: "" };
        return (
          <View key={key} style={{ gap: space[8], paddingTop: index ? space[12] : 0, borderTopWidth: index ? 1 : 0, borderColor: theme.colors.border }}>
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, fontWeight: "600" }}>Testo {index + 1}</Text>
            <Squircle radius={16} style={{ backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1 }}>
              <TextInput accessibilityLabel={`Modifica testo ${index + 1}`} multiline value={draft.edited} onChangeText={(value) => update(key, text, "edited", value)} editable={status !== "sending"} style={{ minHeight: 44, padding: space[12], color: theme.colors.foreground, fontSize: 16, lineHeight: 22 }} />
            </Squircle>
            <Squircle radius={16} style={{ backgroundColor: theme.colors.surface1, borderColor: theme.colors.border, borderWidth: 1 }}>
              <TextInput accessibilityLabel={`Nota per il testo ${index + 1}`} multiline value={draft.note} onChangeText={(value) => update(key, text, "note", value)} editable={status !== "sending"} placeholder="Aggiungi una nota" placeholderTextColor={theme.colors.foregroundMuted} style={{ minHeight: 44, padding: space[12], color: theme.colors.foreground, fontSize: 16, lineHeight: 22 }} />
            </Squircle>
          </View>
        );
      })}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: changes.length === 0 || status === "sending" || status === "sent" }} disabled={changes.length === 0 || status === "sending" || status === "sent"} onPress={() => void send()} style={({ pressed }) => ({ alignSelf: "flex-start", opacity: changes.length === 0 || status === "sending" || status === "sent" ? 0.5 : pressed ? 0.75 : 1 })}>
        <Squircle radius={18} style={{ backgroundColor: theme.colors.foreground, minHeight: 44, justifyContent: "center", paddingHorizontal: space[16] }}>
          <Text style={{ color: theme.colors.surface0, fontSize: 15, fontWeight: "700" }}>{status === "sending" ? "Invio in corso…" : status === "sent" ? "Feedback inviato" : status === "error" ? "Riprova a inviare" : "Invia feedback"}</Text>
        </Squircle>
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18, minHeight: 18 }}>{status === "error" ? "Invio non riuscito, le modifiche sono ancora qui" : status === "sent" ? "Le modifiche sono state inviate" : "Controlla le modifiche prima di inviarle"}</Text>
    </View>
  );
};
