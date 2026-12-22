// Blocchi fatti con le funzioni dell'iPhone (22 dicembre 2026, Matteo: «dobbiamo andare a sfruttare tutte le funzionalità
// native già compilate all'interno dell'app»). In Paseo Finale li disegna l'app (client/finale-nativi.ts); nelle altre app
// Paseo resta il contenuto leggibile, con un collegamento quando esiste un equivalente sul web.
import { Component, type ReactNode } from "react";
import { Text, View } from "react-native";
import { usePaseo } from "@getpaseo/plugin/client";
import { actionMessage } from "../../shared/action.js";
import { space } from "../ds/tokens.js";
import { getNativo } from "../finale-nativi.js";
import { openExternal } from "../web.js";
import { useUi, type Props, type Renderer } from "./base.js";
import { Icon as PaseoIcon } from "./bold-icon.js";
import { ButtonView } from "./button.js";
import { TextField, useBound } from "./controls.js";
import { dataBreve, fineEvento, leggiData, linkCalendario } from "./dates.js";
import { iconColor } from "./icon-color.js";

const SOLO_IPHONE = "Si usa da Paseo Finale, sull'iPhone.";

/** Riga dei ripieghi: icona, titolo e una spiegazione breve, senza riquadro. */
function Voce({ icon, title, note, children }: { icon: string; title: string; note?: string; children?: ReactNode }) {
  const { theme } = useUi();
  return (
    <View style={{ width: "100%", flexDirection: "row", gap: space[12] }}>
      <PaseoIcon name={icon} size={22} color={iconColor(icon)} />
      <View style={{ flex: 1, minWidth: 0, gap: space[8] }}>
        <View style={{ gap: space[4] }}>
          <Text selectable style={{ color: theme.colors.foreground, fontSize: 16, lineHeight: 22, fontWeight: "600" }}>{title}</Text>
          {note ? <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{note}</Text> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

const Apri = ({ label, icon, url }: { label: string; icon: string; url: string }) => (
  <ButtonView label={label} variant="soft" icon={icon} onPress={() => { void openExternal(url); }} />
);

type Marker = { title?: string; address?: string; lat?: number; lng?: number; detail?: string; icon?: string };

const luogo = (marker: Marker) =>
  marker.address || (marker.lat != null && marker.lng != null ? `${marker.lat},${marker.lng}` : String(marker.title ?? ""));

function MapFallback({ props }: Props) {
  const markers = (Array.isArray(props.markers) ? props.markers : []) as Marker[];
  return (
    <View style={{ width: "100%", gap: space[16] }}>
      {markers.map((marker, index) => (
        <Voce key={index} icon={marker.icon ?? "map-pin"} title={String(marker.title ?? "")} note={marker.detail ?? marker.address}>
          <Apri label="Apri la mappa" icon="map" url={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(luogo(marker))}`} />
        </Voce>
      ))}
    </View>
  );
}

function CalendarFallback({ props }: Props) {
  const start = leggiData(props.start);
  const title = String(props.title ?? "");
  if (!start) return <Voce icon="calendar" title={title} note={String(props.start ?? "")} />;
  const allDay = props.allDay === true;
  const end = leggiData(props.end);
  const note = [dataBreve(start, end, allDay), props.location].filter(Boolean).join("\n");
  const url = linkCalendario({ title, start, end: fineEvento(start, end, allDay), allDay, location: props.location, notes: props.notes });
  return <Voce icon="calendar" title={title} note={note}><Apri label="Aggiungi al calendario" icon="calendar-plus" url={url} /></Voce>;
}

function MessageFallback({ props }: Props) {
  const to = String(props.to ?? "");
  const text = String(props.text ?? "");
  const digits = to.replace(/\D/g, "");
  const canale = props.channel === "mail" ? { icon: "mail", nome: "email" } : props.channel === "sms" ? { icon: "message-circle", nome: "messaggio" } : { icon: "whatsapp", nome: "WhatsApp" };
  return (
    <Voce icon={canale.icon} title={props.subject ? String(props.subject) : `Bozza ${canale.nome} per ${props.name || to}`} note={text}>
      {props.channel === "whatsapp" && digits ? <Apri label="Apri in WhatsApp" icon="send" url={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`} /> : null}
    </Voce>
  );
}

const etichettaSensore: Record<string, string> = { compass: "Bussola", level: "Livella", steps: "Passi di oggi", altitude: "Quota", bluetooth: "Dispositivi vicini" };

function DateFallback({ props }: Props) {
  // Fuori da Finale si scrive a mano: la stessa stringa che darebbe il selettore dell'iPhone.
  return <TextField props={{ ...props, placeholder: "2026-12-24T18:30", type: "text" }} />;
}

const nota = (icon: string, title: (props: Props["props"]) => string, note?: (props: Props["props"]) => string | undefined) =>
  function Ripiego({ props }: Props) {
    return <Voce icon={icon} title={title(props)} note={[note?.(props), SOLO_IPHONE].filter(Boolean).join("\n")} />;
  };

const fallbacks: Record<string, (props: Props) => ReactNode> = {
  Map: MapFallback,
  CalendarEvent: CalendarFallback,
  Agenda: nota("calendar-days", (props) => props.label ?? "I tuoi prossimi giorni"),
  Reminder: nota("list-todo", (props) => String(props.title ?? ""), (props) => { const due = leggiData(props.due); return [due ? dataBreve(due) : "", props.notes].filter(Boolean).join("\n"); }),
  Timer: nota("timer", (props) => props.label ?? "Timer", (props) => `${Math.floor(Number(props.seconds) / 60)} minuti e ${Number(props.seconds) % 60} secondi`),
  MessageDraft: MessageFallback,
  ContactActions: nota("phone", (props) => String(props.name || props.phone), (props) => [props.name ? props.phone : "", props.email].filter(Boolean).join("\n")),
  Speech: nota("volume-2", (props) => props.label ?? "Ascolta", (props) => String(props.text ?? "")),
  PhoneInput: nota("smartphone", (props) => String(props.label ?? ""), (props) => props.note),
  DatePicker: DateFallback,
  Secret: nota("lock", (props) => String(props.label ?? "")),
  PrintDocument: nota("printer", (props) => String(props.title ?? ""), (props) => props.note),
  Sensor: nota("compass", (props) => props.label ?? etichettaSensore[props.kind] ?? "Sensore"),
  PhoneStatus: nota("smartphone", (props) => props.label ?? "Il tuo iPhone"),
  Motion: () => null,
  Hero: ({ props }) => <HeroFallback props={props} />,
  ShareCard: ({ props, renderNode }) => <View style={{ width: "100%" }}>{renderNode(props.children)}</View>,
};

function HeroFallback({ props }: Pick<Props, "props">) {
  const { theme } = useUi();
  return (
    <View style={{ width: "100%", gap: space[8], paddingVertical: space[16] }}>
      <Text selectable style={{ color: theme.colors.foreground, fontSize: 32, lineHeight: 36, fontWeight: "700", letterSpacing: -0.6 }}>{String(props.title ?? "")}</Text>
      {props.subtitle ? <Text selectable style={{ color: theme.colors.foregroundMuted, fontSize: 16, lineHeight: 23 }}>{String(props.subtitle)}</Text> : null}
    </View>
  );
}

/** Un modulo nativo che si rompe non deve portarsi via il resto della risposta. */
class Riparo extends Component<{ ripiego: ReactNode; children: ReactNode }, { rotto: boolean }> {
  state = { rotto: false };
  static getDerivedStateFromError() { return { rotto: true }; }
  componentDidCatch(error: unknown) { console.warn("[generative-ui] blocco nativo non disegnato", error); }
  render() { return this.state.rotto ? this.props.ripiego : this.props.children; }
}

const native = (name: string): Renderer => function Nativo(all) {
  const { props, renderNode } = all;
  const ui = useUi();
  const paseo = usePaseo();
  const [value, onChange] = useBound<any>(props.value);
  const Fallback = fallbacks[name];
  const ripiego = <Fallback {...all} />;
  const Blocco = getNativo(name);
  if (!Blocco) return ripiego;
  return (
    <Riparo ripiego={ripiego}>
      <Blocco
        props={props} theme={ui.theme} compact={ui.compact} agentId={ui.agentId} value={value} onChange={onChange}
        chiave={`${ui.agentId}:${ui.rowId}:${name}:${props.label ?? props.title ?? props.kind ?? ""}`}
        invia={async ({ etichetta, messaggio, valori, immagini, allegati }) => {
          const testo = actionMessage({ id: "openui", once: false, payload: { messaggio, valori: valori ?? {} } }, ui.rowId, ui.title, etichetta);
          await paseo.agents.ref(ui.agentId).send(testo, { ...(immagini?.length ? { images: immagini } : {}), ...(allegati?.length ? { attachments: allegati } : {}) });
        }}
      >
        {name === "ShareCard" ? renderNode(props.children) : undefined}
      </Blocco>
    </Riparo>
  );
};

export const nativeRenderers: Record<string, Renderer> = Object.fromEntries(Object.keys(fallbacks).map((name) => [name, native(name)]));
