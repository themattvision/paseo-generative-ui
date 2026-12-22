import assert from "node:assert/strict";
import { dataBreve, fineEvento, leggiData, linkCalendario, scriviData } from "../client/openui/dates.js";
import { checkOpenUi } from "../shared/openui-signatures.js";

// Un giorno senza ora resta quel giorno in ogni fuso, e il giro lettura/scrittura non sposta l'ora.
assert.equal(leggiData("2026-12-24")!.getDate(), 24);
assert.equal(scriviData(leggiData("2026-12-24T18:30")!), "2026-12-24T18:30");
assert.equal(leggiData("domani"), null);
assert.equal(leggiData(""), null);
assert.equal(leggiData(undefined), null);

const start = leggiData("2026-12-24T18:30")!;
assert.equal(dataBreve(start), "gio 24 dic, 18:30");
assert.equal(dataBreve(start, leggiData("2026-12-24T20:00")), "gio 24 dic, 18:30 alle 20:00");
assert.equal(dataBreve(start, leggiData("2026-12-25T01:00")), "gio 24 dic, 18:30 fino a ven 25 dic, 01:00");
assert.equal(dataBreve(start, null, true), "gio 24 dic");
assert.equal(scriviData(fineEvento(start, null, false)), "2026-12-24T19:30");
assert.equal(scriviData(fineEvento(start, leggiData("2026-12-24T10:00"), false)), "2026-12-24T19:30", "una fine prima dell'inizio non vale");
assert.match(linkCalendario({ title: "Cena & amici", start, end: fineEvento(start, null, false) }), /text=Cena%20%26%20amici&dates=20261224T183000%2F20261224T193000$/);
assert.match(linkCalendario({ title: "Natale", start: leggiData("2026-12-25")!, end: fineEvento(leggiData("2026-12-25")!, null, true), allDay: true }), /dates=20261225%2F20261226$/);

const esempi = [
  'Map([{title: "Prato della Valle", address: "Prato della Valle, Padova"}, {title: "Stazione", lat: 45.4177, lng: 11.8807}], true)',
  'CalendarEvent("Cena", "2026-12-24T18:30", "2026-12-24T21:00", "Padova", "Portare il vino", false, 60)',
  'Agenda(3)', 'Reminder("Chiamare il commercialista", "2026-12-23T09:00")', 'Timer(300, "Pausa")',
  'MessageDraft("whatsapp", "+39 333 1234567", "Ciao", "", "Anna")', 'ContactActions("+39 333 1234567", "Anna")',
  'Speech("Ciao", "Ascolta", "it-IT")', 'PhoneInput("camera", "Fotografa il documento")', 'Secret("Codice del cancello", "1234")',
  'PrintDocument("Preventivo", "<h1>Preventivo</h1>")', 'Sensor("compass")', 'PhoneStatus()', 'Motion("success")',
  'Hero("Fatto", "Tutto pronto")', 'ShareCard([Text("Ciao")])',
];
for (const esempio of esempi) assert.deepEqual(checkOpenUi(`root = Col([${esempio}])`), { ok: true }, esempio);
assert.deepEqual(checkOpenUi('$quando = "2026-12-24T18:30"\nroot = Col([DatePicker($quando, "Quando")])'), { ok: true });
assert.equal(checkOpenUi('root = Col([PhoneInput("impronta", "Dito")])').ok, false, "un tipo inventato va rifiutato");
console.log("native: ok");
