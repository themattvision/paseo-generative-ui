import assert from "node:assert/strict";
import { foldOpenButtons, groupLinkTiles, insertItemDividers, mergeItemText, rowItemLayout } from "../client/openui/row-layout.js";

const n = (typeName: string, props: Record<string, unknown> = {}) => ({ typeName, props });

// Voce classica: icona, titolo, spaziatore, badge corto.
const classic = rowItemLayout([n("Icon"), n("Title"), n("Spacer"), n("Badge", { text: "Tolte" })], true);
assert.ok(classic);
assert.equal(classic.leading.length, 1);
assert.equal(classic.body.length, 1);
assert.equal(classic.trailing.length, 1);
assert.equal(classic.trailingBelow, false);

// Badge lungo: sul telefono scende sotto il testo, sul desktop resta a destra.
const long = [n("Icon"), n("Title"), n("Badge", { text: "50 ore al mese e oltre" })];
assert.equal(rowItemLayout(long, true)?.trailingBelow, true);
assert.equal(rowItemLayout(long, false)?.trailingBelow, false);

// Titolo e didascalia stanno nella stessa colonna.
assert.equal(rowItemLayout([n("Icon"), n("Title"), n("Caption")], true)?.body.length, 2);

// Badge fra titolo e testo (ordine Title, Badge, Text): resta una voce, con il badge fra le zone a destra del titolo.
const mixed = rowItemLayout([n("Icon"), n("Title"), n("Badge", { text: "Rifiutato" }), n("Text")], false);
assert.ok(mixed);
assert.equal(mixed.body.length, 2);
assert.equal(mixed.trailing.length, 1);

// Non sono voci: solo badge, pulsanti, testo con un solo figlio, icona in mezzo ai testi.
assert.equal(rowItemLayout([n("Badge"), n("Badge")], true), null);
assert.equal(rowItemLayout([n("Title"), n("Button")], true), null);
assert.equal(rowItemLayout([n("Title")], true), null);
assert.equal(rowItemLayout([n("Title"), n("Icon"), n("Caption")], true), null);
assert.equal(rowItemLayout("testo", true), null);

console.log("row-layout: ok");

// Text fratello dopo una voce con il solo titolo: entra nella voce; dopo una voce che ha già il testo resta fuori.
{
  const row = n("Row", { children: [n("Icon"), n("Title"), n("Badge", { text: "Uno" })] });
  const merged = mergeItemText([row, n("Text"), row, n("Caption"), n("Text")], false) as Array<{ props: { children: unknown[] } }>;
  assert.equal(merged.length, 3);
  assert.equal(merged[0].props.children.length, 4);
  const full = n("Row", { children: [n("Icon"), n("Title"), n("Caption")] });
  assert.equal((mergeItemText([full, n("Text")], false) as unknown[]).length, 2);
}

// Filetto fra schede elemento (ItemCard) consecutive: fra una scheda e un testo non ne mette.
const card = (name: string) => n("ItemCard", { name });
assert.deepEqual((insertItemDividers([card("A"), card("B"), n("Text"), card("C")]) as { typeName?: string }[]).map((node) => node.typeName), ["ItemCard", "Divider", "ItemCard", "Text", "ItemCard"]);
assert.deepEqual(insertItemDividers([card("A"), n("Text"), card("B")]), [card("A"), n("Text"), card("B")]);
assert.equal(insertItemDividers("testo"), "testo");
console.log("row-layout tests passed");

// Voce con link: icona, titolo, badge e link restano una voce, il link sotto il titolo.
{
  const withLink = rowItemLayout([n("Icon"), n("Title"), n("Badge", { text: "Online" }), n("Link")], true);
  assert.ok(withLink);
  assert.equal(withLink.body.length, 2);
  assert.equal(withLink.trailing.length, 1);
}

// Tre voci con link di fila diventano una griglia; una voce con link da sola resta normale.
{
  const tile = n("Row", { children: [n("Icon"), n("Title"), n("Link")] });
  const pieces = groupLinkTiles([n("Title"), tile, tile, tile, n("Text"), tile], false) as Array<{ grid?: unknown[] }>;
  assert.equal(pieces.length, 4);
  assert.equal(pieces[1].grid?.length, 3);
  assert.equal(pieces[3].grid, undefined);
}

// Pulsanti «Apri X» separati: ogni indirizzo entra nella voce giusta, gli altri pulsanti restano.
{
  const row = (text: string) => n("Row", { children: [n("Icon"), n("Title", { text }), n("Caption"), n("Badge", { text: "pubblicato" })] });
  const open = (label: string, url: string) => n("Button", { label, action: { name: "OpenUrl", args: [{ k: "Str", v: url }] } });
  const reply = n("Button", { label: "Apri Facebook", action: { name: "ToAssistant", args: [{ k: "Str", v: "https://no.it" }] } });
  const out = foldOpenButtons([row("Instagram"), row("Instagram Trial"), row("YouTube Shorts"), row("Facebook"),
    open("Apri Instagram", "https://ig.it/1"), open("Apri Instagram Trial", "https://ig.it/2"), n("Grid", { children: [open("Apri YouTube", "https://yt.it"), reply] })], false) as any[];
  const url = (node: any) => node.props.children.find((child: any) => child.typeName === "Link")?.props.url;
  assert.deepEqual(out.slice(0, 4).map(url), ["https://ig.it/1", "https://ig.it/2", "https://yt.it", undefined]);
  assert.equal(out.length, 5);
  assert.deepEqual(out[4].props.children, [reply]);
  const single = [row("Guida"), open("Apri la guida", "https://g.it")];
  assert.equal(foldOpenButtons(single, false), single);
}
