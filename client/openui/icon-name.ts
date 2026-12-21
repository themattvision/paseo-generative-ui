// Nomi delle icone: separati da media.tsx e bold-icon.tsx per evitare un import circolare.

// Nome Lucide (kebab o PascalCase) nel nome del componente Lucide dell'host: "volume-2" -> "Volume2".
export const lucideName = (name: string): string =>
  name.trim().split(/[-_\s]+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("") || "Circle";

// Chiave kebab per il set Phosphor: "BadgeCheck" -> "badge-check", "Volume2" -> "volume-2".
export const iconKey = (name: string): string =>
  name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([a-z])(\d)/g, "$1-$2")
    .replace(/[_\s]+/g, "-")
    .toLowerCase();

const BOLD_STROKE = "2.2";

/** Rende lo SVG di Iconify pronto per l'host: dimensione, colore pieno e tratto bold. Funzione pura, provata nei test. */
export function prepareSvg(svg: string, color: string | undefined, size: number): string {
  let out = svg.replace(/width="1em" height="1em"/, `width="${size}" height="${size}"`).replace(/stroke-width="1\.5"/g, `stroke-width="${BOLD_STROKE}"`);
  if (color) out = out.replace(/currentColor/g, color);
  return out;
}
