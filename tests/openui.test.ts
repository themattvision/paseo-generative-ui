import assert from "node:assert/strict";
import { embeddedImagePattern, generativeUiSchema } from "../shared/generative-ui.js";
import { checkOpenUi, maxOpenUiChars } from "../shared/openui-signatures.js";
import { embedLocalImages, loadLocalImage, localImagePaths } from "../server/local-images.js";
import { isVideoPath, localVideoPaths } from "../shared/video.js";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { splitInlineOpenUi } from "../shared/inline-openui.js";

const uiSource = 'root = Col([Button("Continua", @ToAssistant("Continua"))])';
const uiFence = "```openui\n" + uiSource + "\n```";
assert.deepEqual(splitInlineOpenUi("Ecco il pulsante\n\n```openui\nroot", true)?.map(part => part.kind), ["markdown", "pending"]);
assert.equal(splitInlineOpenUi("```openui\nroot", false), undefined);
assert.deepEqual(splitInlineOpenUi("Ecco il pulsante\n\n" + uiFence, true)?.[1], { kind: "openui", source: uiSource, fallback: uiFence });
assert.deepEqual(splitInlineOpenUi("Intro\n" + uiFence + "\nDopo\n" + uiFence, false)?.map(part => part.kind), ["markdown", "openui", "markdown", "openui"]);
assert.equal(splitInlineOpenUi("````markdown\n" + uiFence + "\n````", false), undefined);
assert.equal(splitInlineOpenUi("    " + uiFence, false), undefined);

const newComponents = [
  'root = Col([Feedback(["Prima frase", "Seconda frase"], "Rivedi la bozza")])',
  'root = Col([FlowDiagram([{label: "Piano", detail: "Leggi la bozza"}, {label: "Verifica"}])])',
  'root = Col([WeightedComparison([{label: "Costo", weight: 5}], [{label: "Opzione A", scores: [8]}])])',
  'root = Col([ItemCard("Notion", "Gratis", "App per appunti", "", "4,8/5 · 48 valutazioni", "Nuovo", "success", "https://www.notion.so"), Source("App Store", "https://apps.apple.com", 2), Highlight("In breve", [Text(["Scegli la ", Source("App Store", "https://apps.apple.com"), " giusta"])], "sparkles", "info"), BarList([{label: "A", value: 8.99, highlight: true}], "currency", "EUR", "Prezzi")])',
  'root = Col([Simulator("Simula i ricavi", [{name: "utenti", label: "Utenti", min: 100, max: 5000, step: 100, value: 1000}, {name: "prezzo", label: "Prezzo", min: 5, max: 50, value: 19, format: "currency"}], "utenti * prezzo * 12", "Ricavi annui", "currency", "EUR", "Stima mensile per 12 mesi", [{label: "Ricavi mensili", formula: "utenti * prezzo", format: "currency"}])])',
];
for (const example of newComponents) assert.deepEqual(checkOpenUi(example), { ok: true }, example);

const legacy = {
  title: "Stato",
  spec: { type: "text", variant: "heading", text: "Pronto" },
};
assert.equal(generativeUiSchema.safeParse(legacy).success, true, "il vecchio formato { title, spec } deve continuare a validarsi");

const validOpenUi = [
  'root = Col([titolo, testo, badges, tabella, azione], 12)',
  'titolo = Title("Piano mensile", "lg")',
  'testo = Text("Il piano è attivo e pronto per la revisione.")',
  'badges = Row([stato, rischio], 8)',
  'stato = Badge("Attivo", "success")',
  'rischio = Badge("Attenzione", "warning")',
  'tabella = Table(["Voce", "Importo"], [["Abbonamento", "12 EUR"], ["Extra", "3 EUR"]])',
  'azione = Button("Conferma", @ToAssistant("Confermo il piano"), "solid", "primary")',
].join("\n");

const openUiPayload = { openui: validOpenUi };
assert.equal(generativeUiSchema.safeParse(openUiPayload).success, true, "un testo OpenUI valido deve passare generativeUiSchema");
assert.deepEqual(checkOpenUi(validOpenUi), { ok: true }, "un testo OpenUI valido deve passare checkOpenUi");

const collapsibleOpenUi = [
  'root = Col([intro, dettagli])',
  'intro = Text("Fatto.")',
  'dettagli = Collapsible("Apri la spiegazione", "Chiudi la spiegazione", [perche])',
  'perche = Text("Il perché sta qui dentro.")',
].join("\n");
assert.deepEqual(checkOpenUi(collapsibleOpenUi), { ok: true }, "Collapsible con etichette e figli deve passare checkOpenUi");
assert.deepEqual(checkOpenUi(collapsibleOpenUi.replace("[perche])", "[perche], true)")), { ok: true }, "Collapsible accetta defaultOpen");

const instagramOpenUi = [
  'root = Col([post], 12)',
  'post = InstagramPost(["/tmp/a.png", "/tmp/b.png"], "themattvision", "Il tuo smanettone di Fiducia", "/tmp/avatar.jpg", "Didascalia")',
].join("\n");
assert.deepEqual(checkOpenUi(instagramOpenUi), { ok: true }, "InstagramPost con immagini, handle, nome, avatar e didascalia deve passare checkOpenUi");
assert.deepEqual(localImagePaths(instagramOpenUi).sort(), ["/tmp/a.png", "/tmp/avatar.jpg", "/tmp/b.png"], "i percorsi dentro gli elenchi di InstagramPost vanno incorporati");
assert.deepEqual(localImagePaths('x = Image("/tmp/c.png", "alt")'), ["/tmp/c.png"], "Image con percorso locale resta riconosciuta");
// Video nelle slide (29 novembre 2026): l'estensione decide cosa è un video, e i percorsi video si registrano a parte.
const videoOpenUi = 'root = Col([post])\npost = InstagramPost(["/tmp/a.png", "/tmp/b.mp4", "/tmp/c.MOV", "https://x.test/d.webm"], "h")';
assert.deepEqual(checkOpenUi(videoOpenUi), { ok: true }, "InstagramPost con slide video deve passare checkOpenUi");
assert.deepEqual(localVideoPaths(videoOpenUi).sort(), ["/tmp/b.mp4", "/tmp/c.MOV"], "solo i percorsi locali di video vengono registrati");
assert.deepEqual(localImagePaths(videoOpenUi), ["/tmp/a.png"], "un video non è registrato come immagine");
assert.equal(isVideoPath("/tmp/x.m4v"), true);
assert.equal(isVideoPath("https://x.test/d.webm?x=1"), true);
assert.equal(isVideoPath("/tmp/x.png"), false);
const videoComponentOpenUi = 'root = Col([clip])\nclip = Video("/tmp/clip.mp4", "Didascalia")';
assert.deepEqual(checkOpenUi(videoComponentOpenUi), { ok: true }, "Video con percorso e didascalia deve passare checkOpenUi");
assert.deepEqual(localVideoPaths(videoComponentOpenUi), ["/tmp/clip.mp4"], "Video(percorso) registra il file locale");
assert.equal(checkOpenUi('root = Col([clip])\nclip = Video(42)').ok, false, "Video con un percorso non testo deve essere rifiutato");

const unresolved = 'root = Col([titolo, mancante])\ntitolo = Title("Ciao")';
const unresolvedCheck = checkOpenUi(unresolved);
assert.equal(unresolvedCheck.ok, false, "un riferimento non risolto deve essere rifiutato");
assert.ok(!unresolvedCheck.ok && unresolvedCheck.message.includes("Unresolved reference"), "the message must be in English");
assert.ok(!unresolvedCheck.ok && unresolvedCheck.message.includes('"mancante"'), "il messaggio deve citare il riferimento mancante");
assert.ok(!unresolvedCheck.ok && unresolvedCheck.message.includes("line 1"), "il messaggio deve citare la riga");
assert.equal(generativeUiSchema.safeParse({ openui: unresolved }).success, false, "generativeUiSchema rifiuta il riferimento non risolto");

const noRoot = 'titolo = Title("Ciao")';
const noRootCheck = checkOpenUi(noRoot);
assert.equal(noRootCheck.ok, false, "un testo senza root deve essere rifiutato");
assert.ok(!noRootCheck.ok && noRootCheck.message.includes("root"), "il messaggio di root mancante deve citare root");

const tooLong = "x".repeat(maxOpenUiChars + 1);
assert.equal(generativeUiSchema.safeParse({ openui: tooLong }).success, false, "un testo oltre 20000 caratteri deve fallire generativeUiSchema");
assert.equal(checkOpenUi(tooLong).ok, false, "un testo oltre 20000 caratteri deve fallire checkOpenUi");

// Stessa logica di index.server.ts: i data URI si tolgono prima dei controlli di testo e si rimettono dopo.
function checkWithEmbeddedImages(openui: string) {
  const embedded: string[] = [];
  const textOnly = openui.replace(embeddedImagePattern, (uri) => {
    embedded.push(uri);
    return `data:image/jpeg;base64,STUB${embedded.length - 1}END`;
  });
  if (textOnly.length > maxOpenUiChars) return { ok: false as const };
  const checked = generativeUiSchema.safeParse({ openui: textOnly });
  if (!checked.success || typeof checked.data.openui !== "string") return { ok: false as const };
  const restored = checked.data.openui.replace(/data:image\/jpeg;base64,STUB(\d+)END/g, (_match, index) => embedded[Number(index)] ?? "");
  return { ok: true as const, openui: restored };
}

const photoUri = `data:image/jpeg;base64,${Buffer.alloc(110 * 1024, 7).toString("base64")}`;
const withPhoto = `root = Col([img], 12)\nimg = Image("${photoUri}", "Home Switch")`;
const withPhotoResult = checkWithEmbeddedImages(withPhoto);
assert.equal(withPhotoResult.ok, true, "un openui con foto incorporata da circa 150 KiB deve passare");
assert.equal(withPhotoResult.ok && withPhotoResult.openui, withPhoto, "il testo restituito deve contenere il data URI intero");
assert.equal(checkWithEmbeddedImages("x".repeat(maxOpenUiChars + 1)).ok, false, "un testo oltre 20000 caratteri senza immagini deve essere rifiutato");
assert.equal(checkWithEmbeddedImages(`${photoUri}${"x".repeat(maxOpenUiChars + 1)}`).ok, false, "il limite di 20000 caratteri vale per il testo anche con una foto");

// Immagini locali: il bridge le trasforma in data URI (server/local-images.ts). Il PNG di prova è temporaneo e si cancella.
const tinyPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const localDir = mkdtempSync(join(tmpdir(), "genui-test-"));
try {
  const localFile = join(localDir, "prova.png");
  writeFileSync(localFile, tinyPng);
  const embeddedLocal = embedLocalImages(`img = Image("file://${localFile}", "Prova")`);
  assert.match(embeddedLocal, /Image\("data:image\/png;base64,[A-Za-z0-9+/=]+", "Prova"\)/, "un file locale deve diventare un data URI");
  assert.throws(
    () => embedLocalImages('img = Image("file:///tmp/non-esiste-genui.png", "x")'),
    (error: unknown) => error instanceof Error && error.message.startsWith("Image not found"),
    "un file inesistente deve dare Image not found",
  );
} finally {
  rmSync(localDir, { recursive: true, force: true });
}

// GIF e video come immagini animate (21 dicembre 2026): una GIF pesante resta GIF, un mp4 diventa una GIF sotto il tetto.
const ffmpegForTest = ["/opt/homebrew/bin/ffmpeg", join(homedir(), "homebrew/bin/ffmpeg")].find((candidate) => existsSync(candidate)) ?? "ffmpeg";
const animDir = mkdtempSync(join(tmpdir(), "genui-anim-"));
try {
  const clip = join(animDir, "clip.mp4");
  const big = join(animDir, "big.gif");
  execFileSync(ffmpegForTest, ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=640x480:rate=15:duration=3", "-pix_fmt", "yuv420p", clip]);
  execFileSync(ffmpegForTest, ["-y", "-v", "error", "-i", clip, big]);
  const limitBytes = 170 * 1024;
  for (const file of [clip, big]) {
    const uri = loadLocalImage(file, limitBytes);
    assert.match(uri, /^data:image\/gif;base64,/, `${file} deve restare animata (GIF)`);
    assert.ok(uri.length * 0.75 <= limitBytes * 1.01, `${file} deve stare sotto il tetto`);
  }
} finally {
  rmSync(animDir, { recursive: true, force: true });
}

console.log("openui tests passed");

import { ANSWER_RULE, withAnswerRule } from "../shared/answer-rule.js";
assert.deepEqual(withAnswerRule({ cwd: "/a" }), { cwd: "/a", systemPrompt: ANSWER_RULE });
assert.deepEqual(withAnswerRule({ systemPrompt: "mie" }), { systemPrompt: "mie" });
const limited = { providerOptions: { disallowedTools: ["Bash"] } };
assert.equal(withAnswerRule(limited), limited);
