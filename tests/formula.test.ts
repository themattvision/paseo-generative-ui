import assert from "node:assert/strict";
import { evaluateFormula } from "../client/openui/formula.js";

// La formula arriva dal modello: ogni caso non previsto deve dare null, mai un'eccezione.
const vars = { utenti: 1000, conversione: 2.5, prezzo: 19, x: 4 };
const cases: [string, number | null][] = [
  ["2 + 3 * 4", 14],
  ["(2 + 3) * 4", 20],
  ["2 ^ 3 ^ 2", 512],
  ["-2 ^ 2", -4],
  ["2 * -3", -6],
  ["10 % 4 + 0.5", 2.5],
  ["7 / 2", 3.5],
  ["  x  ", 4],
  ["max(1, x, 3) + min(9, 2) + abs(-5) + floor(2.7) + ceil(2.1) + round(2.5)", 19],
  ["utenti * conversione / 100 * prezzo * 12", 5700],
  ["utenti + mistero", null],
  ["constructor", null],
  ["process", null],
  ["constructor(1)", null],
  ["__proto__", null],
  ["process.exit(0)", null],
  ["1 / (x - 4)", null],
  ["5 % 0", null],
  ["(-8) ^ 0.5", null],
  ["10 ^ 400", null],
  ["1 + 2; alert(1)", null],
  ["1,5 * 2", null],
  ["1..2", null],
  ["2 * (3", null],
  ["", null],
  ["min()", null],
  ["round(1, 2)", null],
  ["sqrt(4)", null],
  ["x = 3", null],
  ["3 + +2", null],
  ["(".repeat(5000) + "1" + ")".repeat(5000), null],
];
for (const [formula, expected] of cases) {
  assert.equal(evaluateFormula(formula, vars), expected, formula);
}

console.log("formula tests passed");
