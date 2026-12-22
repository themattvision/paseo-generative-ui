import type { SavedRow } from "./persistence.js";

type Cursor = { epoch: string; seq: number };
export type TimelinePage = { entries: { item: { type: string; id?: unknown } }[]; startCursor: Cursor | null; hasOlder: boolean };
type ReadPage = (options: { direction: "tail" | "before"; cursor?: Cursor; limit: number }) => Promise<TimelinePage>;

// Righe salvate che la cronologia del daemon non ha più, le uniche da rimettere. Rimettere anche quelle presenti
// le rispedisce all'app come novità, e l'app mette in fondo quelle che non ha ancora caricato.
// Il replay va in ordine e si salva solo dopo l'append, quindi se c'è l'ultima riga salvata ci sono anche le altre:
// di solito basta leggere la prima pagina.
export async function missingRows(rows: SavedRow[], readPage: ReadPage): Promise<SavedRow[]> {
  const last = rows.at(-1);
  if (!last) return [];
  const present = new Set<unknown>();
  let page = await readPage({ direction: "tail", limit: 100 });
  for (;;) {
    for (const { item } of page.entries) if (item.type === "plugin") present.add(item.id);
    if (present.has(last.id)) return [];
    if (!page.hasOlder || !page.startCursor) return rows.filter((row) => !present.has(row.id));
    const cursor = page.startCursor;
    page = await readPage({ direction: "before", cursor, limit: 100 });
    if (page.startCursor && page.startCursor.seq >= cursor.seq) throw new Error("Timeline paging did not advance.");
  }
}
