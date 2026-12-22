// Conti dei grafici e delle tabelle, senza React: testati in tests/chart.test.ts.

export type Riga = Record<string, string | number | null | undefined>;

/** Tavolozza verificata per daltonismo e contrasto (skill dataviz): l'ordine è fisso e non si ricicla. */
export const TAVOLOZZA = {
  chiara: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
  scura: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
};

/** Testo chiaro vuol dire fondo scuro. Un colore che non si sa leggere vale come tema scuro. */
export function temaScuro(testo: string): boolean {
  const esteso = /^#[0-9a-f]{3}$/i.test(testo) ? testo.replace(/[0-9a-f]/gi, "$&$&") : testo;
  const esadecimale = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(esteso);
  const canali = esadecimale ? esadecimale.slice(1).map((v) => parseInt(v, 16)) : (testo.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
  if (canali.length < 3) return true;
  return canali[0] * 0.299 + canali[1] * 0.587 + canali[2] * 0.114 > 127;
}

/** Un valore mancante resta mancante: non diventa zero. */
export function numero(valore: unknown): number | null {
  if (typeof valore === "number") return Number.isFinite(valore) ? valore : null;
  if (typeof valore !== "string" || valore.trim() === "") return null;
  const letto = Number(valore.replace(",", "."));
  return Number.isFinite(letto) ? letto : null;
}

export function chiavi(dati: Riga[], x?: string, serie?: string[]): { x: string; serie: string[] } {
  const tutte = [...new Set(dati.flatMap((riga) => Object.keys(riga)))];
  const asse = x ?? tutte.find((chiave) => dati.some((riga) => typeof riga[chiave] === "string")) ?? tutte[0] ?? "x";
  const scelte = serie?.length ? serie : tutte.filter((chiave) => chiave !== asse && dati.some((riga) => typeof riga[chiave] === "number"));
  return { x: asse, serie: scelte };
}

/** Tacche tonde (1, 2, 2,5, 5 per potenze di dieci) che contengono tutti i valori. */
export function tacche(min: number, max: number, quante = 4): number[] {
  if (min === max) {
    if (min === 0) max = 1;
    else if (min > 0) min = 0;
    else max = 0;
  }
  const grezzo = (max - min) / quante;
  const potenza = 10 ** Math.floor(Math.log10(grezzo));
  const passo = ([1, 2, 2.5, 5, 10].find((m) => m * potenza >= grezzo * 0.999) ?? 10) * potenza;
  const primo = Math.floor(min / passo + 1e-9);
  const ultimo = Math.ceil(max / passo - 1e-9);
  return Array.from({ length: ultimo - primo + 1 }, (_, i) => Number(((primo + i) * passo).toPrecision(12)));
}

/** Le barre e le aree partono sempre da zero; una linea può stringere la scala se i valori sono lontani da zero. */
export function dominio(valori: number[], daZero: boolean): [number, number] {
  if (valori.length === 0) return [0, 1];
  const min = Math.min(...valori);
  const max = Math.max(...valori);
  if (daZero || (min >= 0 && min < max * 0.5) || (max <= 0 && max > min * 0.5)) return [Math.min(0, min), Math.max(0, max)];
  return [min, max];
}

/** Etichetta corta per l'asse e sopra le barre (12k, 1,5 mln). */
export function corto(valore: number, formato?: string, valuta = "EUR"): string {
  const assoluto = Math.abs(valore);
  const [diviso, unita] = assoluto >= 1e9 ? [valore / 1e9, " mld"] : assoluto >= 1e6 ? [valore / 1e6, " mln"] : assoluto >= 1e4 ? [valore / 1e3, "k"] : [valore, ""];
  const cifre = Math.abs(diviso) >= 100 ? 0 : Math.abs(diviso) >= 1 ? 1 : 2;
  const [intero, decimali] = String(Number(diviso.toFixed(cifre))).split(".");
  const testo = `${intero.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${decimali ? `,${decimali}` : ""}${unita}`;
  if (formato === "currency") return `${testo} ${valuta === "EUR" ? "€" : valuta === "USD" ? "$" : valuta}`;
  return formato === "percent" ? `${testo}%` : testo;
}

/** Ogni quante etichette dell'asse orizzontale scriverne una perché non si tocchino. */
export function passoEtichette(etichette: string[], larghezzaBanda: number): number {
  const larga = Math.max(0, ...etichette.map((testo) => testo.length)) * 6.6 + 10;
  return Math.max(1, Math.ceil(larga / Math.max(1, larghezzaBanda)));
}

export interface Quota { nome: string; valore: number; quota: number }

/** Parti di un intero, dalla più grande; oltre `massimo` le ultime diventano una voce sola. */
export function quote(voci: { nome: string; valore: number }[], altro: string, massimo = 6): Quota[] {
  const buone = voci.filter((voce) => voce.valore > 0).sort((a, b) => b.valore - a.valore);
  const totale = buone.reduce((somma, voce) => somma + voce.valore, 0);
  const tenute = buone.length > massimo ? buone.slice(0, massimo - 1) : buone;
  const resto = buone.slice(tenute.length).reduce((somma, voce) => somma + voce.valore, 0);
  return [...tenute, ...(resto > 0 ? [{ nome: altro, valore: resto }] : [])].map((voce) => ({ ...voce, quota: voce.valore / totale }));
}

const CIFRA = /^[+\-−~≈<>≤≥]?\s*[€$£]?\s*[+\-−]?\d[\d.,\s]*(\s*(%|‰|€|\$|£|°C?|x|[a-zA-Zµ]{1,3}(\/[a-zA-Z]{1,3})?|mln|mld))?$/;
const VUOTA = /^\s*([-–—]|n\/?d|n\/?a)?\s*$/i;

/** Colonne di soli numeri (con unità): si allineano a destra. La prima resta a sinistra, è il nome della riga. */
export function colonneNumeriche(colonne: number, righe: string[][]): boolean[] {
  return Array.from({ length: colonne }, (_, i) => {
    if (i === 0) return false;
    const piene = righe.map((riga) => riga[i] ?? "").filter((testo) => !VUOTA.test(testo));
    return piene.length > 0 && piene.every((testo) => CIFRA.test(testo.trim()));
  });
}

/** Larghezza relativa di ogni colonna, dal testo più lungo che contiene. */
export function pesiColonne(colonne: string[], righe: string[][]): number[] {
  return colonne.map((nome, i) => Math.min(30, Math.max(6, nome.length, ...righe.map((riga) => (riga[i] ?? "").length))));
}

/** Sul telefono una tabella resta tabella solo se ogni colonna ci sta senza spezzare le parole. */
export function staSulTelefono(pesi: number[]): boolean {
  return pesi.length <= 4 && pesi.reduce((somma, peso) => somma + peso + 1, 0) <= 44;
}
