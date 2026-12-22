import assert from "node:assert/strict";
import { missingRows, type TimelinePage } from "../server/missing-rows.js";
import type { SavedRow } from "../server/persistence.js";

const rows = ["a", "b", "c"].map((id) => ({ id, data: {} }) as unknown as SavedRow);
// Cronologia finta a pagine da 2, la più recente per ultima.
function history(...ids: string[]) {
  let reads = 0;
  const page = (end: number): TimelinePage => {
    const start = Math.max(0, end - 2);
    return {
      entries: ids.slice(start, end).map((id) => ({ item: id === "-" ? { type: "user_message" } : { type: "plugin", id } })),
      startCursor: { epoch: "e", seq: start },
      hasOlder: start > 0,
    };
  };
  const read = async (options: { direction: string; cursor?: { seq: number } }) => {
    reads++;
    return page(options.direction === "tail" ? ids.length : options.cursor!.seq);
  };
  return { read, reads: () => reads };
}
const ids = (found: SavedRow[]) => found.map((row) => row.id);

async function main() {
  const full = history("a", "-", "b", "-", "c", "-");
  assert.deepEqual(ids(await missingRows(rows, full.read)), [], "chat riaperta: niente da rimettere");
  assert.equal(full.reads(), 1, "basta la prima pagina");
  assert.deepEqual(ids(await missingRows(rows, history("-", "-", "-").read)), ["a", "b", "c"], "cronologia ricostruita: si rimettono tutte");
  assert.deepEqual(ids(await missingRows(rows, history("-", "-", "-", "a", "b").read)), ["c"], "replay interrotto: solo le mancanti");
  assert.deepEqual(ids(await missingRows([], full.read)), []);
  console.log("missing-rows ok");
}
void main();
