// Genera client/openui/bold-icons.generated.ts dagli SVG Phosphor Bold (npm run icons).
// Per aggiungere un'icona: una riga in ICONS, "nome-lucide" oppure "nome-lucide:nome-phosphor", poi npm run icons.
// Un nome Phosphor inesistente viene saltato e segnalato, non inventato.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ICONS = [
  // Usate oggi nel plugin (anche i default dei componenti e i nomi PascalCase degli elenchi sopra)
  "check", "x", "plus", "minus", "sparkles:sparkle", "copy", "chevron-down:caret-down", "chevron-left:caret-left", "chevron-right:caret-right",
  "chevron-up:caret-up", "badge-check:seal-check", "heart", "message-circle:chat-circle", "send:paper-plane-tilt",
  "bookmark:bookmark-simple", "image", "volume-x:speaker-x", "volume-2:speaker-high", "play", "pause",
  "rotate-ccw:arrow-counter-clockwise", "maximize:arrows-out-simple", "download:download-simple",
  "share:share-network", "circle", "film:film-strip", "music:music-notes", "file", "file-archive:file-zip", "file-text",
  "file-code", "file-image", "file-video", "file-audio", "file-pdf", "map-pin", "sliders-horizontal",
  "layout-list:list-dashes", "list", "grid:squares-four", "layout-grid:squares-four",
  // Frecce e azioni
  "arrow-left", "arrow-right", "arrow-up", "arrow-down", "arrow-up-right", "rotate-cw:arrow-clockwise",
  "refresh-cw:arrows-clockwise", "external-link:arrow-square-out", "upload:upload-simple", "trash",
  "edit:pencil-simple", "pencil:pencil-simple", "search:magnifying-glass", "settings:gear", "filter:funnel",
  "more-horizontal:dots-three", "more-vertical:dots-three-vertical", "menu:list", "clipboard", "undo:arrow-u-up-left",
  "redo:arrow-u-up-right", "save:floppy-disk", "zoom-in:magnifying-glass-plus", "zoom-out:magnifying-glass-minus",
  "plus-circle:plus-circle", "minus-circle:minus-circle", "check-circle:check-circle", "check-square:check-square",
  "x-circle:x-circle", "history:clock-counter-clockwise",
  // Media e file
  "skip-forward", "skip-back", "repeat", "shuffle", "play-circle:play-circle", "pause-circle:pause-circle",
  "mic:microphone", "mic-off:microphone-slash", "camera", "camera-off:camera-slash", "video:video-camera",
  "video-off:video-camera-slash", "headphones", "radio", "folder", "folder-open", "folder-plus", "archive",
  "inbox:tray", "file-plus", "file-minus", "file-spreadsheet:file-xls", "table", "columns",
  "clipboard-list:clipboard-text", "list-ordered:list-numbers", "list-checks",
  // Stati e feedback
  "alert-triangle:warning", "alert-circle:warning-circle", "info", "help-circle:question", "bell", "star",
  "thumbs-up", "thumbs-down", "smile:smiley", "frown:smiley-sad", "meh:smiley-meh", "trophy", "medal",
  "shield", "shield-check", "lock", "unlock:lock-open", "key", "eye", "eye-off:eye-slash", "flag", "target",
  "zap:lightning", "flame", "rocket", "lightbulb", "hourglass", "timer", "activity:pulse", "hand", "party-popper:confetti",
  // Tempo, denaro, commercio
  "clock", "calendar:calendar-blank", "calendar-check", "calendar-plus", "alarm-clock:alarm", "tag", "hash",
  "at-sign:at", "percent", "dollar-sign:currency-dollar", "euro:currency-eur", "pound-sterling:currency-gbp",
  "credit-card", "wallet", "receipt", "banknote:money", "piggy-bank", "shopping-cart", "shopping-bag", "gift",
  "package", "truck", "store:storefront", "ticket", "bar-chart:chart-bar", "pie-chart:chart-pie",
  "line-chart:chart-line", "trending-up:trend-up", "trending-down:trend-down",
  // Comunicazione, rete, tecnologia
  "mail:envelope-simple", "phone", "rss", "globe", "wifi:wifi-high", "monitor", "laptop",
  "smartphone:device-mobile", "tablet:device-tablet", "cpu", "server:hard-drives", "hard-drive", "database",
  "cloud", "cloud-rain", "terminal:terminal-window", "code", "bug", "git-branch", "git-commit", "git-merge",
  "git-pull-request", "github:github-logo", "battery:battery-full", "battery-charging", "plug", "power",
  "printer", "keyboard", "mouse", "wrench", "hammer", "puzzle:puzzle-piece", "gamepad-2:game-controller",
  "link", "paperclip", "scissors", "ruler", "calculator", "pin:push-pin", "layers:stack", "infinity",
  // Persone, luoghi, cose
  "user", "users", "user-plus", "user-check", "home:house", "building:buildings", "briefcase",
  "graduation-cap", "book:book-open", "newspaper", "notebook", "coffee", "cake", "pizza", "wine",
  "apple:apple-logo", "utensils:fork-knife", "cookie", "map:map-trifold", "navigation:navigation-arrow", "compass",
  "plane:airplane", "car", "bike:bicycle", "umbrella", "landmark:bank", "scale:scales", "gavel",
  "stethoscope", "pill", "paw-print", "crown", "gem:diamond", "sun", "moon", "sunrise:sun-horizon", "leaf",
  "tree", "droplet:drop", "thermometer", "palette", "brush:paint-brush", "pen-tool:pen-nib", "type:text-aa",
  "bold:text-b", "italic:text-italic", "underline:text-underline", "align-left:text-align-left",
  "align-center:text-align-center", "align-right:text-align-right", "quote:quotes", "square",
];

const ROOT = join(__dirname, "..");
const SRC = join(ROOT, "node_modules", "@phosphor-icons", "core", "assets", "bold");
const OUT = join(ROOT, "client", "openui", "bold-icons.generated.ts");

// Compatta l'SVG: via commenti, spazi tra i tag e spazi prima di > o />.
const compact = (svg: string): string =>
  svg
    .replace(/<\?xml[^>]*>|<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/\s*(\/?)>/g, "$1>")
    .trim();

const icons = new Map<string, string>();
const skipped: string[] = [];
for (const entry of ICONS) {
  const [lucide, phosphor = lucide] = entry.split(":");
  if (icons.has(lucide)) throw new Error(`Icona duplicata: ${lucide}`);
  const file = join(SRC, `${phosphor}-bold.svg`);
  if (!existsSync(file)) {
    skipped.push(entry);
    continue;
  }
  icons.set(lucide, compact(readFileSync(file, "utf8")));
}

const version = JSON.parse(readFileSync(join(ROOT, "node_modules", "@phosphor-icons", "core", "package.json"), "utf8")).version;
const body = [...icons].map(([name, svg]) => `  ${JSON.stringify(name)}: ${JSON.stringify(svg)},`).join("\n");
const source =
  `// Generato da scripts/generate-bold-icons.ts (npm run icons): non modificare a mano.\n` +
  `// Phosphor Icons ${version}, peso Bold, licenza MIT.\n` +
  `export const BOLD_ICONS: Record<string, string> = {\n${body}\n};\n`;
writeFileSync(OUT, source);

console.log(`${icons.size} icone scritte in ${OUT}, ${(Buffer.byteLength(source) / 1024).toFixed(1)} KB`);
if (skipped.length) console.warn(`Saltate (nome Phosphor non trovato): ${skipped.join(", ")}`);
