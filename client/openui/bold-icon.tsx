// Icone Hugeicons a contorno con tratto ingrossato, caricate al momento da Iconify (Matteo, 21 dicembre 2026: «icone bold,
// a contorno, non filled», set completo da 6.114 icone e non un elenco ridotto). Il plugin non può importare pacchetti di
// icone (whitelist dell'host), quindi lo SVG arriva dall'API pubblica di Iconify e si disegna inline con l'Icon dell'host.
// Il nome Lucide degli agenti si prova così com'è (Hugeicons usa spesso gli stessi nomi), poi con la ricerca di Iconify.
// shortcut: senza rete o con un nome introvabile si ricade sull'icona Lucide sottile dell'host; un'icona sola alla volta.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Icon as HostIcon } from "@getpaseo/plugin/client/ui";
import { iconKey, lucideName, prepareSvg } from "./icon-name.js";

const API = "https://api.iconify.design";
const PREFIX = "hugeicons";

// Alias per i nomi Lucide che in Hugeicons hanno un altro nome (la ricerca da sola sceglierebbe male).
const ALIASES: Record<string, string> = {
  x: "cancel-01", "x-circle": "cancel-circle", check: "tick-02", "check-circle": "checkmark-circle-02", "alert-triangle": "alert-02",
  "bar-chart": "chart-column", "chevron-down": "arrow-down-01", "chevron-up": "arrow-up-01", "chevron-left": "arrow-left-01",
  "chevron-right": "arrow-right-01", "external-link": "link-square-02", "refresh-cw": "refresh", "message-circle": "bubble-chat",
  sparkles: "sparkles", minus: "minus-sign", plus: "plus-sign", settings: "settings-02", "sliders-horizontal": "slider-horizontal",
  "layout-list": "left-to-right-list-bullet", trash: "delete-02", edit: "pencil-edit-02", copy: "copy-01", bell: "notification-01",
};


const cache = new Map<string, Promise<string | null>>();

async function fetchSvg(name: string): Promise<string | null> {
  const response = await fetch(`${API}/${PREFIX}/${name}.svg`);
  return response.ok ? response.text() : null;
}

function loadIcon(key: string): Promise<string | null> {
  let pending = cache.get(key);
  if (!pending) {
    pending = (async () => {
      const direct = await fetchSvg(ALIASES[key] ?? key);
      if (direct) return direct;
      const search = await fetch(`${API}/search?query=${encodeURIComponent(key.replace(/-/g, " "))}&prefix=${PREFIX}&limit=32`);
      const first = search.ok ? ((await search.json()) as { icons?: string[] }).icons?.[0] : undefined;
      return first ? fetchSvg(first.slice(PREFIX.length + 1)) : null;
    })().catch(() => null);
    cache.set(key, pending);
  }
  return pending;
}

export function Icon({ name, size = 20, color }: { name: string; size?: number; color?: string }) {
  const key = iconKey(name);
  const [svg, setSvg] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    setSvg(undefined);
    void loadIcon(key).then((value) => { if (alive) setSvg(value); });
    return () => { alive = false; };
  }, [key]);
  // Durante il caricamento uno spazio vuoto della stessa misura, così la riga non salta.
  if (svg === undefined) return <View style={{ width: size, height: size }} />;
  if (svg === null) return <HostIcon name={lucideName(name)} size={size} color={color} />;
  return <HostIcon icon={{ svg: prepareSvg(svg, color, size) }} size={size} color={color} />;
}
