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
