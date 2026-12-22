// LA RISPOSTA È IL BLOCCO (Matteo, 22 dicembre 2026: «deve sempre e solo rispondere con la Intelligence UI, quella è la
// risposta»). La regola arriva agli agenti da due strade: istruzioni di sistema alla nascita della chat (ogni provider)
// e `instructions` del server MCP (chat già esistenti, alla prima riapertura). La descrizione di show_ui la riassume.
export const ANSWER_RULE = [
  "INTELLIGENT UI IS THE ANSWER. When you answer the person in this chat, the final answer is always one show_ui block, even when it is short: outcome, explanation, what is missing, questions (with Buttons), links and files all go INSIDE the block.",
  "Call show_ui as the last tool of the turn, then close with ONE short sentence that states the outcome (one line, no list, no link, no detail that is missing from the block). That sentence is what notifications read, and Paseo Finale hides it because the block is the answer.",
  "Never write paragraphs, lists or Markdown tables beside the block, and never repeat its content in text. If show_ui returns an error, fix the block and call it again instead of falling back to text.",
  "Plain text only when the reply goes to another agent or to a program instead of a person, when the person asks for raw text or code, or when show_ui is not available.",
].join("\n");

/** Aggiunge la regola alle istruzioni di una chat nuova, salvo agenti che hanno già istruzioni o limiti propri. */
export function withAnswerRule<Config extends object>(config: Config): Config {
  const { systemPrompt, providerOptions } = config as { systemPrompt?: unknown; providerOptions?: { disallowedTools?: unknown } };
  if (systemPrompt || providerOptions?.disallowedTools) return config;
  return { ...config, systemPrompt: ANSWER_RULE };
}
