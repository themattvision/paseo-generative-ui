import assert from "node:assert/strict";
import { ringPath, squirclePath } from "../client/ds/squircle-path.js";

// Il bordo è l'anello fra la forma esterna e la stessa forma rientrata di uno spessore su ogni lato
const anello = ringPath(460, 112, 20, 2);
assert.ok(anello.startsWith(squirclePath(460, 112, 20).replace(/\s+/g, " ").trim()));
const interna = anello.slice(anello.indexOf("Z") + 2);
assert.match(interna, /^M 422 2 c/);
assert.match(interna, / L 458 74 c/, "lato destro");
assert.match(interna, / L 38 110 c/, "lato basso");
assert.match(interna, / L 2 38 c .* Z$/, "lato sinistro");
console.log("squircle-path ok");
