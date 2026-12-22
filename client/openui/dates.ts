// Date dei blocchi: gli agenti scrivono ISO locali («2026-12-24T18:30» o «2026-12-24»).

/** Una data senza ora vale la mezzanotte locale, non quella di Londra (`new Date` la leggerebbe in UTC). */
export function leggiData(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00` : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

const due = (value: number) => String(value).padStart(2, "0");

/** L'inverso di `leggiData`: ISO locale senza fuso, come lo scrivono gli agenti. */
export function scriviData(date: Date): string {
  return `${date.getFullYear()}-${due(date.getMonth() + 1)}-${due(date.getDate())}T${due(date.getHours())}:${due(date.getMinutes())}`;
}

const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const ora = (date: Date) => `${due(date.getHours())}:${due(date.getMinutes())}`;
const giorno = (date: Date) => `${GIORNI[date.getDay()]} ${date.getDate()} ${MESI[date.getMonth()]}`;

/** «gio 24 dic, 18:30», oppure «gio 24 dic, 18:30 alle 20:00» se finisce lo stesso giorno. */
export function dataBreve(start: Date, end?: Date | null, allDay = false): string {
  const stesso = end != null && giorno(start) === giorno(end) && start.getFullYear() === end.getFullYear();
  if (allDay) return end && !stesso ? `${giorno(start)}, fino a ${giorno(end)}` : giorno(start);
  if (!end) return `${giorno(start)}, ${ora(start)}`;
  return stesso ? `${giorno(start)}, ${ora(start)} alle ${ora(end)}` : `${giorno(start)}, ${ora(start)} fino a ${giorno(end)}, ${ora(end)}`;
}

/** Indirizzo che apre Google Calendar con l'evento già compilato, per chi non è su Finale. */
export function linkCalendario(evento: { title: string; start: Date; end: Date; allDay?: boolean; location?: string; notes?: string }): string {
  const compatta = (date: Date) => scriviData(date).replace(/[-:]/g, "") + "00";
  const date = evento.allDay ? [evento.start, evento.end].map((d) => compatta(d).slice(0, 8)) : [compatta(evento.start), compatta(evento.end)];
  const campi = [["text", evento.title], ["dates", date.join("/")], ["location", evento.location], ["details", evento.notes]];
  const query = campi.filter(([, value]) => value).map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join("&");
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&${query}`;
}

/** Fine dell'evento: quella scritta, altrimenti un'ora dopo (il giorno dopo se dura tutto il giorno). */
export function fineEvento(start: Date, end: Date | null, allDay: boolean): Date {
  if (end && end > start) return end;
  return new Date(start.getTime() + (allDay ? 24 : 1) * 3_600_000);
}
