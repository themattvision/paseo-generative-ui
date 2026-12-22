import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { space } from "../ds/tokens.js";
import { useUi, type Renderer } from "./base.js";
import { chiavi, corto, dominio, numero, passoEtichette, quote, tacche, TAVOLOZZA, temaScuro, type Riga } from "./chart-logic.js";
import { formatBarValue } from "./rich-cards.js";

/** Valore per esteso, senza i centesimi quando sono zero. */
const esteso = (valore: number, formato?: string, valuta?: string) => (formato === "currency" && Number.isInteger(valore) ? formatBarValue(valore, formato, valuta).replace(",00", "") : formatBarValue(valore, formato, valuta));

// Grafici disegnati solo con View: nel runtime dei plugin react-native-svg non c'è.
// Un segmento di linea è una View ruotata, un'area è un rettangolo più un triangolo fatto con i bordi.

type Tipo = "bar" | "line" | "area" | "pie" | "donut" | "scatter";
interface Aspetto { formato?: string; valuta?: string }
interface Serie { nome: string; colore: string; valori: (number | null)[] }

const ALTEZZA = 200;
const RIGA_X = 24;
const SOPRA = 20;

function useColori(): string[] {
  const { theme } = useUi();
  return temaScuro(theme.colors.foreground) ? TAVOLOZZA.scura : TAVOLOZZA.chiara;
}

/** La figura cresce dalla linea dello zero, una volta sola all'ingresso. */
function Crescita({ origine, children }: { origine: number; children: ReactNode }) {
  const avanzamento = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(avanzamento, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [avanzamento]);
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: avanzamento, transformOrigin: ["50%", origine, 0], transform: [{ scaleY: avanzamento }] }}>
      {children}
    </Animated.View>
  );
}

function Pallino({ colore }: { colore: string }) {
  return <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colore }} />;
}

/** Legenda e lettura insieme: i nomi delle serie e, per il punto scelto, i valori. */
function Lettura({ titolo, voci }: { titolo?: string; voci: { nome?: string; colore: string; valore?: string }[] }) {
  const { theme } = useUi();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space[16], rowGap: space[4], minHeight: 24 }}>
      {titolo ? <Text style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{titolo}</Text> : null}
      {voci.map((voce, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: space[8] }}>
          {voce.nome ? <Pallino colore={voce.colore} /> : null}
          {voce.nome ? <Text style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{voce.nome}</Text> : null}
          {voce.valore ? <Text style={{ color: theme.colors.foreground, fontSize: 14, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{voce.valore}</Text> : null}
        </View>
      ))}
    </View>
  );
}

interface Punto { x: number; y: number }

function Segmento({ da, a, colore }: { da: Punto; a: Punto; colore: string }) {
  const dx = a.x - da.x;
  const dy = a.y - da.y;
  const lungo = Math.hypot(dx, dy);
  return <View style={{ position: "absolute", left: (da.x + a.x - lungo) / 2, top: (da.y + a.y) / 2 - 1.25, width: lungo, height: 2.5, borderRadius: 1.25, backgroundColor: colore, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }} />;
}

/** Riempimento fra la linea e lo zero, per un tratto con i due estremi dalla stessa parte. */
function Riempimento({ da, a, zero, colore, velo }: { da: Punto; a: Punto; zero: number; colore: string; velo: number }) {
  const largo = a.x - da.x;
  const alto = Math.min(da.y, a.y);
  const basso = Math.max(da.y, a.y);
  const sale = a.y < da.y;
  return (
    <>
      <View style={{ position: "absolute", left: da.x, top: basso, width: largo, height: Math.max(0, zero - basso), backgroundColor: colore, opacity: velo }} />
      {basso - alto > 0.5 ? (
        <View style={{ position: "absolute", left: da.x, top: alto, width: 0, height: 0, opacity: velo, borderBottomWidth: basso - alto, borderBottomColor: colore, ...(sale ? { borderLeftWidth: largo, borderLeftColor: "transparent" } : { borderRightWidth: largo, borderRightColor: "transparent" }) }} />
      ) : null}
    </>
  );
}

function Segnaposto({ punto, colore, fondo, grande }: { punto: Punto; colore: string; fondo: string; grande?: boolean }) {
  const lato = grande ? 14 : 11;
  return <View style={{ position: "absolute", left: punto.x - lato / 2, top: punto.y - lato / 2, width: lato, height: lato, borderRadius: lato / 2, backgroundColor: colore, borderWidth: 2, borderColor: fondo }} />;
}

interface Cartesiano extends Aspetto {
  tipo: "bar" | "line" | "area" | "scatter";
  etichette: string[];
  serie: Serie[];
  /** Solo per i punti sparsi: posizione orizzontale vera. */
  ascisse?: (number | null)[];
  impilate: boolean;
  altezza: number;
}

function Piano({ tipo, etichette, serie, ascisse, impilate, altezza, formato, valuta }: Cartesiano) {
  const { theme } = useUi();
  const [larghezza, setLarghezza] = useState(0);
  const [scelto, setScelto] = useState<number | null>(null);
  const conta = etichette.length;
  const barre = tipo === "bar";

  const scala = useMemo(() => {
    const colonne = impilate
      ? etichette.flatMap((_, i) => {
          const valori = serie.map((s) => s.valori[i] ?? 0);
          return [valori.filter((v) => v > 0).reduce((a, b) => a + b, 0), valori.filter((v) => v < 0).reduce((a, b) => a + b, 0)];
        })
      : serie.flatMap((s) => s.valori.filter((v): v is number => v !== null));
    const segni = tacche(...dominio(colonne, barre || tipo === "area"));
    return { segni, min: segni[0], max: segni[segni.length - 1] };
  }, [barre, etichette, impilate, serie, tipo]);

  const orizzontale = useMemo(() => {
    if (!ascisse) return null;
    const segni = tacche(...dominio(ascisse.filter((v): v is number => v !== null), false));
    return { segni, min: segni[0], max: segni[segni.length - 1] };
  }, [ascisse]);

  const testiY = scala.segni.map((v) => corto(v, formato, valuta));
  const assetto = Math.max(...testiY.map((t) => t.length)) * 6.8 + space[12];
  const largo = Math.max(0, larghezza - assetto - (barre ? 0 : space[12]));
  const alto = altezza;
  const y = (v: number) => SOPRA + (1 - (v - scala.min) / (scala.max - scala.min)) * alto;
  const banda = largo / Math.max(1, conta);
  const x = (i: number) => {
    if (orizzontale) return (((ascisse?.[i] ?? 0) - orizzontale.min) / (orizzontale.max - orizzontale.min)) * largo;
    // Pixel interi: fra due aree vicine non resta una fessura chiara.
    return barre || conta === 1 ? (i + 0.5) * banda : Math.round((i / (conta - 1)) * largo);
  };
  const zero = y(Math.min(scala.max, Math.max(scala.min, 0)));

  const leggi = (px: number) => {
    if (conta === 0 || largo <= 0) return;
    let vicino = 0;
    for (let i = 1; i < conta; i++) if (Math.abs(x(i) - px) < Math.abs(x(vicino) - px)) vicino = i;
    setScelto(vicino);
  };
  const tocco = (evento: GestureResponderEvent) => leggi(evento.nativeEvent.locationX);
  // Il passaggio del mouse esiste solo sul web: su iPhone queste proprietà vengono ignorate.
  const mouse = {
    onMouseMove: (evento: { nativeEvent: { offsetX: number } }) => leggi(evento.nativeEvent.offsetX),
    onMouseLeave: () => setScelto(null),
  } as object;

  // Senza tocco le linee dicono l'ultimo valore, che è quello che si cerca di solito.
  const mostrato = scelto ?? (barre || tipo === "scatter" ? null : conta - 1);
  const valore = (s: Serie, i: number) => { const v = s.valori[i]; return v === null || v === undefined ? "n.d." : esteso(v, formato, valuta); };
  const una = serie.length === 1;
  const valoriSopra = barre && una && conta > 0 && banda >= Math.max(...serie[0].valori.map((v) => (v === null ? 0 : corto(v, formato, valuta).length))) * 7.4;
  const conLettura = !una || !valoriSopra;

  const testiX = orizzontale ? orizzontale.segni.map((v) => corto(v)) : etichette;
  const bandaX = orizzontale ? largo / Math.max(1, testiX.length - 1) : barre ? banda : largo / Math.max(1, conta - 1);
  const ogni = passoEtichette(testiX, bandaX);
  const centroX = (i: number) => (orizzontale ? (i / Math.max(1, testiX.length - 1)) * largo : x(i));

  const figura = () => {
    if (barre) return etichette.map((_, i) => <GruppoBarre key={i} indice={i} serie={serie} impilate={impilate} centro={x(i)} banda={banda} y={y} zero={zero} spento={scelto !== null && scelto !== i} />);
    return serie.map((s, n) => {
      const punti = s.valori.map((v, i) => (v === null || (ascisse && ascisse[i] === null) ? null : { x: x(i), y: y(v) }));
      const pieno = tipo === "area" && scala.min >= 0;
      return (
        <View key={n} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          {tipo === "scatter" ? null : punti.map((p, i) => {
            const prima = punti[i - 1];
            if (!p || !prima) return null;
            return (
              <View key={i} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                {pieno ? <Riempimento da={prima} a={p} zero={zero} colore={s.colore} velo={una ? 0.14 : 0.06} /> : null}
                <Segmento da={prima} a={p} colore={s.colore} />
              </View>
            );
          })}
          {tipo === "scatter" || conta <= 12 ? punti.map((p, i) => (p ? <Segnaposto key={i} punto={p} colore={s.colore} fondo={theme.colors.surface0} /> : null)) : null}
        </View>
      );
    });
  };

  return (
    <View style={{ width: "100%", gap: space[8] }}>
      {conLettura ? (
        <Lettura
          titolo={mostrato === null ? undefined : etichette[mostrato]}
          voci={serie.map((s) => ({ nome: una ? undefined : s.nome, colore: s.colore, valore: mostrato === null ? undefined : valore(s, mostrato) })).filter((v) => v.nome || v.valore)}
        />
      ) : null}
      <View onLayout={(evento: LayoutChangeEvent) => setLarghezza(evento.nativeEvent.layout.width)} style={{ width: "100%", height: SOPRA + alto + RIGA_X }}>
        {larghezza > 0 ? (
          <>
            {scala.segni.map((v, i) => (
              <View key={i} pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: y(v) - 8, height: 16, flexDirection: "row", alignItems: "center" }}>
                <Text numberOfLines={1} style={{ width: assetto, paddingRight: space[8], textAlign: "right", color: theme.colors.foregroundMuted, fontSize: 11, lineHeight: 16, fontVariant: ["tabular-nums"] }}>{testiY[i]}</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border, opacity: v === 0 || i === 0 ? 1 : 0.5 }} />
              </View>
            ))}
            <View style={{ position: "absolute", left: assetto, top: 0, width: largo, height: SOPRA + alto }}>
              {scelto !== null && !barre && largo > 0 ? <View style={{ position: "absolute", left: x(scelto) - 0.5, top: SOPRA, width: 1, height: alto, backgroundColor: theme.colors.foregroundMuted }} /> : null}
              <Crescita origine={zero}>{figura()}</Crescita>
              {valoriSopra ? serie[0].valori.map((v, i) => (v === null ? null : (
                <Text key={i} pointerEvents="none" numberOfLines={1} style={{ position: "absolute", left: x(i) - banda / 2, width: banda, top: v >= 0 ? y(v) - 20 : y(v) + 4, textAlign: "center", color: theme.colors.foreground, fontSize: 12, lineHeight: 16, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{corto(v, formato, valuta)}</Text>
              ))) : null}
              {scelto !== null && !barre ? serie.map((s, n) => { const v = s.valori[scelto]; return v === null || v === undefined ? null : <Segnaposto key={n} punto={{ x: x(scelto), y: y(v) }} colore={s.colore} fondo={theme.colors.surface0} grande />; }) : null}
              {/* Superficie di tocco: lascia vincere lo scorrimento della chat. */}
              <View
                {...mouse}
                onStartShouldSetResponder={() => true}
                onResponderGrant={tocco}
                onResponderMove={tocco}
                onResponderTerminationRequest={() => true}
                accessible
                accessibilityRole="image"
                accessibilityLabel={etichette.slice(0, 12).map((e, i) => `${e} ${serie.map((s) => `${una ? "" : `${s.nome} `}${valore(s, i)}`).join(", ")}`).join(". ")}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
              />
            </View>
            {testiX.map((testo, i) => {
              if (i % ogni !== 0) return null;
              // Ai bordi l'etichetta rientra, così non esce dal grafico.
              const spazio = Math.max(24, bandaX * ogni);
              const sinistra = Math.min(larghezza - spazio, Math.max(barre ? 0 : assetto - space[12], assetto + centroX(i) - spazio / 2));
              const lato = barre ? "center" : i === 0 ? "left" : assetto + centroX(i) + spazio / 2 > larghezza ? "right" : "center";
              return <Text key={i} pointerEvents="none" numberOfLines={1} style={{ position: "absolute", top: SOPRA + alto + 6, left: sinistra, width: spazio, textAlign: lato, color: scelto === i && !orizzontale ? theme.colors.foreground : theme.colors.foregroundMuted, fontSize: 11, lineHeight: 16 }}>{testo}</Text>;
            })}
          </>
        ) : null}
      </View>
    </View>
  );
}

function GruppoBarre({ indice, serie, impilate, centro, banda, y, zero, spento }: { indice: number; serie: Serie[]; impilate: boolean; centro: number; banda: number; y: (v: number) => number; zero: number; spento: boolean }) {
  const colonne = impilate ? 1 : serie.length;
  const largo = Math.max(2, Math.min(impilate || colonne === 1 ? 40 : 24, (banda * 0.76) / colonne - 2));
  const inizio = centro - (colonne * (largo + 2) - 2) / 2;
  let sopra = 0;
  let sotto = 0;
  return serie.map((s, n) => {
    const v = s.valori[indice];
    if (v === null || v === undefined || v === 0) return null;
    const base = impilate ? (v > 0 ? sopra : sotto) : 0;
    if (v > 0) sopra += v; else sotto += v;
    const cima = Math.min(y(base + v), y(base));
    const altezza = Math.max(2, Math.abs(y(base + v) - y(base)) - (impilate && base !== 0 ? 2 : 0));
    const raggio = impilate && serie.slice(n + 1).some((altra) => (altra.valori[indice] ?? 0) * v > 0) ? 0 : Math.min(5, largo / 2);
    const tondo = v > 0 ? { borderTopLeftRadius: raggio, borderTopRightRadius: raggio } : { borderBottomLeftRadius: raggio, borderBottomRightRadius: raggio };
    return <View key={n} style={{ position: "absolute", left: inizio + (impilate ? 0 : n * (largo + 2)), top: v > 0 && base === 0 ? zero - altezza : cima, width: largo, height: altezza, backgroundColor: s.colore, opacity: spento ? 0.35 : 1, ...tondo }} />;
  });
}

/** Barre stese: quando i nomi sono troppo lunghi per stare sotto le colonne. */
function BarreStese({ etichette, serie, formato, valuta }: Aspetto & { etichette: string[]; serie: Serie[] }) {
  const { theme } = useUi();
  const max = Math.max(1e-9, ...serie.flatMap((s) => s.valori.map((v) => v ?? 0)));
  const una = serie.length === 1;
  return (
    <View style={{ width: "100%", gap: space[16] }}>
      {una ? null : <Lettura voci={serie.map((s) => ({ nome: s.nome, colore: s.colore }))} />}
      {etichette.map((testo, i) => (
        <View key={i} style={{ gap: space[4] }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: space[12] }}>
            <Text selectable style={{ flex: 1, color: theme.colors.foreground, fontSize: 15, lineHeight: 20 }}>{testo}</Text>
            {una ? <Valore testo={serie[0].valori[i] === null ? "n.d." : esteso(serie[0].valori[i] ?? 0, formato, valuta)} /> : null}
          </View>
          {serie.map((s, n) => (
            <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: space[8] }}>
              <View style={{ flex: 1 }}><Stesa quota={(s.valori[i] ?? 0) / max} colore={s.colore} /></View>
              {una ? null : <View style={{ minWidth: 64, alignItems: "flex-end" }}><Valore testo={s.valori[i] === null ? "n.d." : corto(s.valori[i] ?? 0, formato, valuta)} /></View>}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function Valore({ testo }: { testo: string }) {
  const { theme } = useUi();
  return <Text selectable style={{ color: theme.colors.foreground, fontSize: 14, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{testo}</Text>;
}

function Stesa({ quota, colore }: { quota: number; colore: string }) {
  const avanzamento = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(avanzamento, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [avanzamento]);
  return <Animated.View style={{ width: `${Math.max(0.5, Math.min(100, quota * 100))}%`, height: 10, borderTopRightRadius: 5, borderBottomRightRadius: 5, backgroundColor: colore, transformOrigin: "left", transform: [{ scaleX: avanzamento }] }} />;
}

/** Torta e ciambella: una barra divisa in parti, con nomi e percentuali sotto (si confronta meglio degli spicchi). */
function Parti({ etichette, valori, formato, valuta }: Aspetto & { etichette: string[]; valori: (number | null)[] }) {
  const { theme } = useUi();
  const colori = useColori();
  const parti = quote(etichette.map((nome, i) => ({ nome, valore: valori[i] ?? 0 })), "Altro");
  return (
    <View style={{ width: "100%", gap: space[12] }}>
      <View style={{ flexDirection: "row", height: 28, gap: 2, borderRadius: 8, overflow: "hidden" }}>
        {parti.map((parte, i) => <View key={i} style={{ flexGrow: parte.quota, flexBasis: 0, minWidth: 2, backgroundColor: colori[i] }} />)}
      </View>
      <View>
        {parti.map((parte, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: space[12], paddingVertical: space[8], borderTopWidth: i === 0 ? 0 : 1, borderColor: theme.colors.border }}>
            <Pallino colore={colori[i]} />
            <Text selectable style={{ flex: 1, color: theme.colors.foreground, fontSize: 15, lineHeight: 20 }}>{parte.nome}</Text>
            {formato === "percent" ? null : <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20, fontVariant: ["tabular-nums"] }}>{esteso(parte.valore, formato, valuta)}</Text>}
            <View style={{ minWidth: 48, alignItems: "flex-end" }}><Valore testo={`${corto(Number((parte.quota * 100).toFixed(1)))}%`} /></View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Grafico({ tipo, dati, x, serie, formato, valuta, impilate, altezza }: Aspetto & { tipo: Tipo; dati: Riga[]; x?: string; serie?: string[]; impilate?: boolean; altezza?: number }) {
  const { theme, compact } = useUi();
  const colori = useColori();
  const pronti = useMemo(() => {
    const nomi = chiavi(dati, x, serie);
    return {
      nomi,
      etichette: dati.map((riga) => String(riga[nomi.x] ?? "")),
      ascisse: dati.map((riga) => numero(riga[nomi.x])),
      serie: nomi.serie.slice(0, colori.length).map((nome, i) => ({ nome, colore: colori[i], valori: dati.map((riga) => numero(riga[nome])) })),
    };
  }, [colori, dati, serie, x]);
  if (dati.length === 0 || pronti.serie.length === 0) return <Text style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>Nessun dato da mostrare.</Text>;
  const comune = { etichette: pronti.etichette, formato, valuta };
  if (tipo === "pie" || tipo === "donut") return <Parti {...comune} valori={pronti.serie[0].valori} />;
  const positivi = pronti.serie.every((s) => s.valori.every((v) => (v ?? 0) >= 0));
  const lunghe = Math.max(...pronti.etichette.map((e) => e.length)) * 6.6 * pronti.etichette.length > (compact ? 300 : 620);
  if (tipo === "bar" && !impilate && positivi && lunghe && pronti.etichette.length <= 12) return <BarreStese {...comune} serie={pronti.serie} />;
  // Punti sparsi con nomi al posto dei numeri: si dispongono in fila.
  const sparsi = tipo === "scatter" && pronti.ascisse.some((v) => v !== null);
  return (
    <View style={{ width: "100%", gap: space[4] }}>
      <Piano {...comune} tipo={tipo} serie={pronti.serie} ascisse={sparsi ? pronti.ascisse : undefined} impilate={impilate === true && tipo === "bar"} altezza={Math.max(120, altezza ?? ALTEZZA)} />
      {pronti.nomi.serie.length > colori.length ? <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{`Mostrate le prime ${colori.length} serie su ${pronti.nomi.serie.length}.`}</Text> : null}
    </View>
  );
}

const Chart: Renderer = ({ props }) => (
  <Grafico tipo={props.type ?? "bar"} dati={props.data ?? []} x={props.x} serie={props.series} formato={props.format} valuta={props.currency} impilate={props.stacked} altezza={props.height} />
);

export const chartRenderers: Record<string, Renderer> = { Chart };
