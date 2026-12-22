import assert from "node:assert/strict";
import { iconColor, iconPalette } from "../client/openui/icon-color.js";

const { green, orange, red, blue } = iconPalette;
for (const name of ["check", "Check", "circle-check", "check-circle-2", "CheckCircle2", "badge-check", "thumbs-up"]) assert.equal(iconColor(name), green, name);
for (const name of ["x", "X", "circle-x", "x-circle", "ban", "thumbs-down"]) assert.equal(iconColor(name), red, name);
for (const name of ["triangle-alert", "alert-circle"]) assert.equal(iconColor(name), orange, name);
// Il colore sbagliato chiesto dall'agente viene corretto, quello di marca resta.
assert.equal(iconColor("x", "success"), red);
assert.equal(iconColor("check", "danger"), green);
assert.equal(iconColor("check", "orange"), green);
assert.equal(iconColor("triangle-alert", "success"), orange);
assert.equal(iconColor("triangle-alert", "danger"), red);
assert.equal(iconColor("badge-check", "blue"), blue);
// Le icone senza significato non prendono mai da sole un colore di stato, ma lo accettano se richiesto.
for (const name of ["phone", "map-pin", "star", "clock", "coffee", "globe", "heart", "calendar", "text", "box", "trash", "download", "instagram", "smartphone", "lock"]) {
  assert.ok(![green, orange, red].includes(iconColor(name)), name);
}
assert.equal(iconColor("phone", "success"), green);
console.log("icon-color: ok");
