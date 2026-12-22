// Riga «voce» (21 dicembre 2026, Matteo dal telefono: «ogni elemento dell'elenco deve avere un rientro fatto bene, il testo
// va a capo di fianco all'icona, come un vero designer»). SINTOMO: in `Row([Icon, Title, Spacer, Badge])` con il Row che va a
// capo (compatto), un titolo lungo non entrava accanto all'icona e finiva sotto, e il badge ancora sotto.
// Funzione pura, senza React Native, così si prova con un test.

export type RowNode = { typeName?: string; props?: Record<string, unknown> } | string | null | undefined;

export type RowItemLayout = {
  /** Icone prima del testo: colonna stretta a sinistra. */
  leading: RowNode[];
  /** Testi (Title, Text, Caption) in colonna flessibile che va a capo con il rientro sospeso. */
  body: RowNode[];
  /** Badge e icone dopo il testo. */
  trailing: RowNode[];
  /** Su telefono, un badge lungo non sta a destra: va sotto il testo. */
  trailingBelow: boolean;
};

// Link conta come testo (21 dicembre 2026, SINTOMO dal telefono: Row([Icon, Title, Badge, Link]) cadeva nella riga generica,
// titolo enorme, badge storto e link a capo a caso): ora resta una voce e il link va sotto il titolo.
const textTypes = ["Title", "Text", "Caption", "Link"];
const sideTypes = ["Icon", "Badge", "Spacer"];
const typeOf = (node: RowNode) => (typeof node === "object" && node !== null ? node.typeName ?? "" : "");

/** Se la riga è una voce (almeno un testo, solo icone, badge e spaziatori attorno) la divide in tre zone, altrimenti null. */
export function rowItemLayout(children: unknown, compact: boolean): RowItemLayout | null {
  if (!Array.isArray(children) || children.length < 2) return null;
  const nodes = children as RowNode[];
  const isText = (node: RowNode) => textTypes.includes(typeOf(node));
  if (!nodes.some(isText)) return null;
  if (!nodes.every((node) => isText(node) || sideTypes.includes(typeOf(node)))) return null;
  const first = nodes.findIndex(isText);
  const last = nodes.length - 1 - [...nodes].reverse().findIndex(isText);
  const notSpacer = (node: RowNode) => typeOf(node) !== "Spacer";
  const isBadge = (node: RowNode) => typeOf(node) === "Badge";
  const leading = nodes.slice(0, first).filter(notSpacer);
  // I badge in qualunque punto restano una voce (SINTOMO 21 dicembre 2026: Row([Icon, Title, Badge, Text]) cadeva nella riga
  // generica con titolo enorme): vanno subito dopo il titolo, i testi restano nel corpo.
  const body = nodes.slice(first, last + 1).filter((node) => notSpacer(node) && !isBadge(node));
  const trailing = [...nodes.slice(first, last + 1).filter(isBadge), ...nodes.slice(last + 1).filter(notSpacer)];
  // Dentro il corpo restano solo i testi: un'icona o un badge in mezzo ai testi non è una voce semplice.
  if (!body.every(isText)) return null;
  const longBadge = trailing.some((node) => typeOf(node) === "Badge" && String((node as { props?: Record<string, unknown> }).props?.text ?? "").length > 14);
  return { leading, body, trailing, trailingBelow: compact && longBadge };
}

// Testo sotto la voce (21 dicembre 2026, Matteo: «i testi sono più vicini a quello sotto che a quello sopra»). SINTOMO: in una Col
// gli agenti scrivono Row([Icon, Title, Badge]) e poi un Text fratello; il gap della Col lo staccava dal suo titolo quanto dalla
// voce dopo. Un Text o Caption subito dopo una voce con il solo titolo entra nella voce: sta vicino al titolo, con il rientro.
export function mergeItemText(children: unknown, compact: boolean): unknown {
  if (!Array.isArray(children)) return children;
  const out: unknown[] = [];
  for (let i = 0; i < children.length; i++) {
    const node = children[i] as { typeName?: string; props?: Record<string, unknown> };
    const next = children[i + 1] as RowNode;
    const layout = typeOf(node as RowNode) === "Row" ? rowItemLayout(node.props?.children, compact) : null;
    if (layout && layout.body.length === 1 && typeOf(layout.body[0]) === "Title" && ["Text", "Caption"].includes(typeOf(next))) {
      out.push({ ...node, props: { ...node.props, children: [...(node.props!.children as unknown[]), next] } });
      i++;
    } else out.push(node);
  }
  return out;
}

// Filetto fra due schede elemento (ItemCard) consecutive, così la lista si legge come elenco. Il nodo del filetto è una copia
// della scheda seguente con un altro nome: il renderer di React lo riconosce come i nodi veri, senza costruirne uno a mano.
export function insertItemDividers(children: unknown): unknown {
  if (!Array.isArray(children)) return children;
  const out: unknown[] = [];
  children.forEach((node, index) => {
    const previous = children[index - 1] as RowNode;
    if (typeOf(previous) === "ItemCard" && typeOf(node as RowNode) === "ItemCard") out.push({ ...(node as object), typeName: "Divider", props: {} });
    out.push(node);
  });
  return out;
}

// Riquadri con link in griglia (21 dicembre 2026, Matteo: «anziché uno sotto l'altro mettili a griglia»). Due o più voci con
// Link di fila in una Col diventano un gruppo { grid: [...] } che la Col dispone su due colonne; il resto resta com'è.
export function groupLinkTiles(children: unknown, compact: boolean): unknown[] {
  if (!Array.isArray(children)) return [children];
  const isTile = (node: unknown) => {
    const row = node as { typeName?: string; props?: Record<string, unknown> };
    if (row?.typeName !== "Row") return false;
    const layout = rowItemLayout(row.props?.children, compact);
    return !!layout && layout.body.some((child) => typeOf(child) === "Link");
  };
  const out: unknown[] = [];
  let run: unknown[] = [];
  const flush = () => { if (run.length >= 2) out.push({ grid: run }); else out.push(...run); run = []; };
  for (const node of children) {
    if (isTile(node)) run.push(node);
    else { flush(); out.push(node); }
  }
  flush();
  return out;
}

// Pulsanti «Apri Instagram» separati dalle loro voci (22 dicembre 2026, resoconto «Il Reel è fuori»: cinque voci semplici e
// sotto cinque pulsanti a tutta larghezza). Il pulsante che apre un indirizzo e nomina la voce diventa il Link della voce,
// che così si disegna come riquadro. Vale anche per i blocchi già scritti e per gli agenti che non seguono la regola.
type UiNode = { typeName?: string; props?: Record<string, unknown> };
const kids = (node: UiNode) => (Array.isArray(node?.props?.children) ? (node.props!.children as UiNode[]) : []);
const wordsOf = (value: unknown): string[] => String(value ?? "").toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [];

/** Indirizzo aperto dal pulsante, solo se è l'unica cosa che fa. La forma dell'azione cambia fra testo letto e valutato. */
function openUrlOf(node: UiNode): string | null {
  if (node?.typeName !== "Button") return null;
  const action = JSON.stringify(node.props?.action ?? "");
  if (!/OpenUrl|open_url/.test(action) || /ToAssistant|continue_conversation|"Set"|"Reset"/.test(action)) return null;
  const urls = new Set([...action.matchAll(/"(https?:\/\/[^"\\]+)"/g)].map((match) => match[1]));
  return urls.size === 1 ? [...urls][0] : null;
}

export function foldOpenButtons(children: unknown, compact: boolean): unknown {
  if (!Array.isArray(children)) return children;
  const rows = (children as UiNode[]).flatMap((node) => {
    const layout = node?.typeName === "Row" ? rowItemLayout(node.props?.children, compact) : null;
    if (!layout || layout.body.some((child) => typeOf(child) === "Link")) return [];
    const title = layout.body.find((child) => typeOf(child) === "Title") as UiNode | undefined;
    const words = wordsOf(title?.props?.text);
    return words.length > 0 ? [{ node, words }] : [];
  });
  const isButtonGroup = (node: UiNode) => ["Col", "Row", "Grid"].includes(node?.typeName ?? "") && kids(node).length > 0 && kids(node).every((child) => child?.typeName === "Button");
  const buttons = (children as UiNode[]).flatMap((node) => (isButtonGroup(node) ? kids(node) : [node]))
    .filter((node) => openUrlOf(node) && /^(apri|vedi|guarda|vai|open|view|watch)\b/i.test(String(node.props?.label ?? "")))
    // Prima le etichette più precise: «Apri Instagram Trial» sceglie la sua voce prima di «Apri Instagram».
    .sort((a, b) => wordsOf(b.props?.label).length - wordsOf(a.props?.label).length);
  const links = new Map<UiNode, UiNode>();
  const used = new Set<UiNode>();
  for (const button of buttons) {
    const label = wordsOf(button.props?.label);
    const best = rows.filter((row) => !links.has(row.node) && label.includes(row.words[0]))
      .map((row) => ({ row, score: row.words.filter((word) => label.includes(word)).length }))
      .sort((a, b) => b.score - a.score || a.row.words.length - b.row.words.length)[0];
    if (!best) continue;
    links.set(best.row.node, button);
    used.add(button);
  }
  if (links.size < 2) return children;
  return (children as UiNode[]).flatMap((node) => {
    if (used.has(node)) return [];
    if (isButtonGroup(node)) {
      const left = kids(node).filter((child) => !used.has(child));
      return left.length === 0 ? [] : [{ ...node, props: { ...node.props, children: left } }];
    }
    const button = links.get(node);
    if (!button) return [node];
    const link = { ...button, typeName: "Link", props: { text: button.props?.label, url: openUrlOf(button) } };
    return [{ ...node, props: { ...node.props, children: [...kids(node), link] } }];
  });
}
