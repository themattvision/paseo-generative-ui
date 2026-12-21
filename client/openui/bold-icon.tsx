// Icone Phosphor Bold come SVG inline (richiesta di Matteo del 21 dicembre 2026: icone bold e leggere).
// Il colore lo decide il plugin (currentColor sostituito), non l'host. Un nome fuori mappa ricade su Lucide.
import { Icon as HostIcon } from "@getpaseo/plugin/client/ui";
import { BOLD_ICONS } from "./bold-icons.generated.js";
import { iconKey, lucideName } from "./icon-name.js";

export function Icon({ name, size, color }: { name: string; size?: number; color?: string }) {
  const svg = BOLD_ICONS[iconKey(name)];
  if (!svg) return <HostIcon name={lucideName(name)} size={size} color={color} />;
  const markup = color ? svg.replace(/currentColor/g, color) : svg;
  return <HostIcon icon={{ svg: markup }} size={size} color={color} />;
}
