import assert from "node:assert/strict";
import { findSvgIconProblem, PLUGIN_SVG_ICON_MAX_BYTES } from "@getpaseo/plugin";
import { prepareSvg } from "../client/openui/icon-name.js";

// Esempio reale di Hugeicons da Iconify (heart): tratto ingrossato, colore pieno, misura fissa, valido per l'host.
const heart = '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M2 8.694c0 4.34 5.59 9.164 8.41 11.274c.95.71 2.23.71 3.18 0C16.41 17.858 22 13.035 22 8.694C22 5.826 19.895 3.5 17 3.5c-1.5 0-3 .5-5 2.5c-2-2-3.5-2.5-5-2.5c-2.895 0-5 2.326-5 5.194"/></svg>';
const out = prepareSvg(heart, "#EC4899", 20);
assert.ok(out.includes('stroke-width="2.2"') && !out.includes('stroke-width="1.5"'));
assert.ok(out.includes("#EC4899") && !out.includes("currentColor"));
assert.ok(out.includes('width="20" height="20"'));
assert.equal(findSvgIconProblem(out), null);
assert.ok(Buffer.byteLength(out) <= PLUGIN_SVG_ICON_MAX_BYTES);
console.log("bold-icon: ok");
