import type { PluginTheme } from "@getpaseo/plugin";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { useSettings } from "@getpaseo/plugin/client";
import { preferences } from "../shared/preferences.js";
import type { UiContext } from "./ds/components.js";
import { applyLook } from "./ds/tokens.js";
import { EmbeddedGenerativeUi } from "./generative-ui.js";
import { ButtonView, OpenUiContext } from "./openui/library.js";
import { Icon } from "./openui/bold-icon.js";
import { BadgeView } from "./openui/badge.js";
import { Squircle } from "./ds/squircle.js";

/**
 * Ingresso del disegnatore dentro l'app Paseo Finale (22 dicembre 2026, punto 217 di
 * docs/finale-lavori-in-corso.md). `scripts/costruisci-per-finale.mjs` lo impacchetta in
 * packages/app/src/finale/intelligent-ui/motore.generated.js: la sorgente resta una sola, questa.
 * Cambiare un nome esportato richiede di aggiornare motore.generated.d.ts nell'app.
 */

/** Tema, look e contesto dei componenti per i pezzi che disegna l'app (domande, piani, avvisi). */
export function CorniceUi({ theme, compact, agentId, children }: {
  theme: PluginTheme; compact: boolean; agentId: string; children: ReactNode;
}) {
  const prefs = useSettings(preferences);
  applyLook(prefs.status === "ready" ? prefs.values : undefined, theme);
  const context = useMemo<UiContext>(
    () => ({ theme, compact, agentId, rowId: "app", onAction: async () => {} }),
    [theme, compact, agentId],
  );
  return <OpenUiContext.Provider value={context}>{children}</OpenUiContext.Provider>;
}

export { EmbeddedGenerativeUi as Blocco, ButtonView as Pulsante, Icon as Icona, BadgeView as Etichetta, Squircle };
// L'app dice come si apre una chat: qui non c'è `client.openScreen` del plugin.
export { installAgentNav as installaAperturaChat } from "./agent-nav.js";
export { dataBreve, fineEvento, leggiData, scriviData } from "./openui/dates.js";
export { iconColor as coloreIcona } from "./openui/icon-color.js";
