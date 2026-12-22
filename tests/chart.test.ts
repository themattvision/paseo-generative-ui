import assert from "node:assert/strict";
import { chiavi, colonneNumeriche, corto, dominio, numero, passoEtichette, quote, staSulTelefono, pesiColonne, tacche, temaScuro } from "../client/openui/chart-logic.js";

assert.deepEqual(tacche(0, 100), [0, 20, 40, 60, 80, 100]);
assert.deepEqual(tacche(0, 0.3), [0, 0.1, 0.2, 0.3]);
assert.deepEqual(tacche(-30, 60), [-40, -20, 0, 20, 40, 60]);
assert.deepEqual(tacche(0, 0), [0, 0.2, 0.4, 0.6, 0.8, 1]);
assert.ok(tacche(5, 5)[0] === 0);
for (const [a, b] of [[3, 17], [1200, 98000], [0.001, 0.0042], [-5, -1]]) {
  const t = tacche(a, b);
  assert.ok(t[0] <= a && t[t.length - 1] >= b && t.length <= 7, `${a} ${b} ${t}`);
}
assert.deepEqual(dominio([90, 100], false), [90, 100]);
assert.deepEqual(dominio([90, 100], true), [0, 100]);
assert.deepEqual(dominio([10, 100], false), [0, 100]);
assert.deepEqual(dominio([], false), [0, 1]);

assert.equal(numero("12,5"), 12.5);
assert.equal(numero(""), null);
assert.equal(numero(null), null);
assert.deepEqual(chiavi([{ anno: 2024, a: 1 }, { anno: 2025, a: 2, b: 3 }]), { x: "anno", serie: ["a", "b"] });
assert.deepEqual(chiavi([{ v: 1, mese: "gen" }]), { x: "mese", serie: ["v"] });

assert.equal(corto(1500), "1.500");
assert.equal(corto(12500, "currency"), "12,5k €");
assert.equal(corto(-2400000), "-2,4 mln");
assert.equal(corto(0.25, "percent"), "0,25%");
assert.equal(passoEtichette(["gen", "feb"], 100), 1);
assert.ok(passoEtichette(["settembre 2026"], 20) > 1);

const parti = quote([1, 2, 3, 4, 5, 6, 7, 0].map((valore) => ({ nome: String(valore), valore })), "Altro");
assert.equal(parti.length, 6);
assert.deepEqual([parti[0].nome, parti[5].nome, parti[5].valore], ["7", "Altro", 3]);
assert.ok(Math.abs(parti.reduce((s, p) => s + p.quota, 0) - 1) < 1e-9);

assert.deepEqual(colonneNumeriche(4, [["2024", "1.299 €", "6,3\"", "120 Hz"], ["2025", "-", "ok", "60 Hz"]]), [false, true, false, true]);
assert.deepEqual(colonneNumeriche(3, [["a", "", "10 giugno"]]), [false, false, false]);
assert.equal(staSulTelefono(pesiColonne(["Mese", "Ore", "Costo"], [["Gennaio", "12", "340 €"]])), true);
assert.equal(staSulTelefono(pesiColonne(["Modello", "Pregio", "Difetto"], [["iPhone 17", "Fotocamera eccellente di notte", "Prezzo alto"]])), false);

assert.equal(temaScuro("#fff"), true);
assert.equal(temaScuro("#14141a"), false);
assert.equal(temaScuro("rgb(20, 20, 26)"), false);
console.log("chart: ok");
