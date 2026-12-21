import assert from "node:assert/strict";
import { findSvgIconProblem, PLUGIN_SVG_ICON_MAX_BYTES } from "@getpaseo/plugin";
import { BOLD_ICONS } from "../client/openui/bold-icons.generated.js";
import { iconKey } from "../client/openui/icon-name.js";

// Le icone usate dal plugin (anche con i nomi Lucide degli agenti) devono avere un disegno.
for (const name of ["check", "x", "sparkles", "minus", "plus", "bar-chart", "BadgeCheck", "ChevronDown"]) {
  assert.ok(BOLD_ICONS[iconKey(name)], `icona mancante: ${name}`);
}

// Ogni SVG deve passare il controllo dell'host: documento SVG, nessuno script, sotto il limite di byte.
for (const [name, svg] of Object.entries(BOLD_ICONS)) {
  assert.equal(findSvgIconProblem(svg), null, `SVG non valido: ${name}`);
  assert.ok(svg.startsWith("<svg") && svg.includes('viewBox="0 0 256 256"'), `viewBox assente: ${name}`);
  assert.ok(Buffer.byteLength(svg) <= PLUGIN_SVG_ICON_MAX_BYTES, `SVG troppo grande: ${name}`);
}

assert.equal(iconKey("BadgeCheck"), "badge-check");
assert.equal(iconKey("volume-2"), "volume-2");
assert.equal(iconKey("Volume2"), "volume-2");

console.log(`bold-icons: ${Object.keys(BOLD_ICONS).length} icone ok`);
