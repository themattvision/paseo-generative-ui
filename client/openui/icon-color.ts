import { iconKey } from "./icon-name.js";

// Colori pieni delle icone (21 dicembre 2026, Matteo: «non grigette, un colore pieno»). SINTOMO di prima: tutte grigio muted.
// Il giallo di Matteo resta fuori dal giro automatico: è un accento da un punto solo, si usa solo con color "yellow".
export const iconPalette: Record<string, string> = {
  blue: "#3B82F6", green: "#22C55E", orange: "#F97316", red: "#EF4444", purple: "#A855F7", pink: "#EC4899", teal: "#14B8A6", yellow: "#FFFB00",
};
// Verde, arancio e rosso dicono «bene», «attenzione», «male»: mai assegnati a caso (22 dicembre 2026, Matteo). SINTOMO di
// prima: X verde accanto a «No» e spunta arancio accanto a «Sì», perché il colore usciva dalle lettere del nome.
const autoColors = ["blue", "purple", "pink", "teal"];
const toneAlias: Record<string, string> = { info: "blue", success: "green", warning: "orange", danger: "red" };
const statusColors = ["green", "orange", "red"];

/** Colore obbligato dal significato dell'icona: spunta verde, X rossa, avviso arancio. */
export function meaningColor(name: string): "green" | "orange" | "red" | undefined {
  const key = iconKey(name);
  if (/(^|-)(x|cancel|ban|thumbs-down|circle-slash)(-|$)/.test(key)) return "red";
  if (/(^|-)(alert|warning)(-|$)/.test(key)) return "orange";
  if (/(^|-)(check|checks|checkmark|tick|thumbs-up)(-|$)/.test(key)) return "green";
  return undefined;
}

/** Senza color l'icona prende un colore fisso dal suo nome, così la stessa icona ha sempre lo stesso colore. */
export function iconColor(name: string, color?: unknown): string {
  const wanted = String(color ?? "").trim();
  const meaning = meaningColor(name);
  if (/^#[0-9a-f]{6}$/i.test(wanted)) return wanted;
  const key = toneAlias[wanted] ?? wanted;
  // Un avviso può essere rosso se è grave; ogni altro colore di stato che contraddice l'icona viene corretto.
  const contradicts = meaning && statusColors.includes(key) && !(meaning === "orange" && key === "red");
  if (iconPalette[key] && !contradicts) return iconPalette[key];
  if (meaning) return iconPalette[meaning];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return iconPalette[autoColors[hash % autoColors.length]];
}
