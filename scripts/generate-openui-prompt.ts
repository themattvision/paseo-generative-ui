// Generates the plugin's OpenUI Lang system prompt from openUiComponentDefs.
// Writes docs/openui-prompt.md (readable) and shared/openui-prompt.generated.ts (export OPENUI_PROMPT).
// Run with: npm run prompt
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createLibrary, defineComponent, generateSystemPrompt } from "@openuidev/lang-core";
import { openUiComponentDefs } from "../shared/openui-signatures.js";

const root = join(__dirname, "..");

const preamble = [
  "The final answer to the person IS one show_ui block (openui field), always, even when it is short. Close with one short sentence and no other text.",
  "If the user needs a control before the turn ends, write a fenced ```openui block in your visible assistant message. Close the fence before resuming work. Show that block only once. Use show_ui for local files, audio, video, and for blocks you intend to update by id.",
  "The OpenUI text must contain a root = Col([...]) line; every other line defines a component used by root.",
  "Write all visible text in the language the user is writing in. Use full sentences, no bold, no asterisks and no dashes as connectors.",
  "Show a single show_ui block per answer unless the user explicitly asks for more.",
  "In buttons use @ToAssistant(\"text\") to send the user's choice back to the agent.",
  "Do not leave undefined references: every name you use must have a definition line.",
  "The OpenUI text is limited to 20000 characters; the spec field stays available for the classic format.",
].join("\n");

const importantRules = [
  "STYLE: the block is visual, airy and box-free. Do not wrap everything in a Card and do not nest Cards: use one Card per list item, never around the whole block. The rest goes directly in Col with Title, Text, images and icons.",
  "PHOTOS: for places, landmarks, venues, dishes and products always add a SearchImage (a query of 2 to 4 precise words, for example the exact name of the place and the city; as the second argument a fallback of 1 or 2 generic words about the kind of thing, for example SearchImage(\"Pasticceria Biasetto Padova\", \"pastries\"), because small venues have no precise photo and without a fallback an empty box remains) at the top of the card or in a row of three photos with Carousel. A Row of three SearchImage with aspectRatio 1 works well as an opening strip. For PEOPLE never use SearchImage: use ContactCard (with photoSearch for well-known public figures, see PEOPLE AND CONTACTS).",
  "VIDEO PLAYER: Video(\"/absolute/path.mp4\", \"optional caption\") shows a player with a light streaming copy (sound, seek bar, fullscreen) and, under it, the buttons Scarica originale and Salva video; the original never travels in the chat. Prefer it over Image for videos longer than a few seconds. FILES: File(\"/absolute/path.zip\", \"optional caption\") shows a card with name and size and the buttons Scarica originale and the right save button (Salva zip, Salva file, Salva foto); use it to deliver any file, zip included.",
  "LOCAL IMAGES: to show a screenshot or a file that lives on the computer running the daemon, pass Image the absolute path or a file:// address (for example Image(\"/Users/.../screenshot.jpg\", \"Description\")): the plugin shrinks it and embeds it in the block, so it is visible from the phone too. This works on macOS; elsewhere use an image URL. If the file does not exist show_ui answers with an error: fix the path, do not fall back to a placeholder.",
  "ICONS: next to every short data point put a Lucide Icon in a Row (map-pin for the address, star for the rating, clock for opening hours, phone, globe, euro, coffee), and pass icon to Buttons (map, external-link, send, check). No emoji instead of icons.",
  "COLORS CARRY MEANING (Matteo, 22 December 2026: a green x next to \"No\" and an orange check next to \"Yes\" must never happen): green or success = yes, done, works, good news; red or danger = no, failed, not possible; orange or warning = caution, partial, waiting; everything else is neutral or info. In one row the Icon, the Badge and the text say the same thing: check with a success Badge, x with a danger Badge, triangle-alert with a warning Badge. Never success on a limit or a refusal, never danger on something that works. A duration, a number or a manual step is neutral or info, not success.",
  "Lists of venues, places, products, offers or options do NOT go in a Table: use a Carousel (or a Grid) with one Card per item. Inside the card: SearchImage at the top, Title for the name, Badge for category or rating, Icon + Caption rows for address and hours, Text for a short note, a soft Button with icon to open the map or the site (or Link).",
  "OTHER AGENTS' CHATS: when you talk about a Paseo agent you created or that already exists (create_agent, list_agents), put AgentLink(\"Open chat\", \"<agentId>\") next to its name or status, where agentId is the exact id of the agent: it opens its chat without sending anything. Only for Paseo agents that have an id, not for internal subagents (Task) that have no chat. For several agents use one Card per agent with a Text saying what it is doing and an AgentLink.",
  "PEOPLE AND CONTACTS: whenever you show, propose or mention a person (a WhatsApp or phone contact, a recipient to write to, an author, a colleague, an attendee, a customer), start from ContactCard, never from plain text, a Table row or a hand-made Card with Grid and Image: ContactCard(name, phone, photo, status, detail, statusColor) is the single component for it. The photo is the absolute path of the person's picture on the computer (for a WhatsApp contact call the MCP tool get_profile_picture and pass the saved file path; leave photo out when the person has none). For a WELL-KNOWN public figure (author, founder, scientist, artist) with no local photo pass photoSearch with the full name, for example ContactCard(\"Linus Torvalds\", \"\", \"\", \"\", \"Creatore di Linux e Git. Ingegnere finlandese.\", \"neutral\", \"Linus Torvalds\"): the plugin finds the photo on Wikipedia and detail holds a short description of up to three lines; never use photoSearch for private contacts. Do NOT show a status badge such as \"chat already started\": leave status out. detail is one short line with the last message, for example \"Ultimo messaggio, 20 dic, tuo\" when the last message is the user's own or \"Ultimo messaggio, 18 dic, suo\" when it is the other person's (write it in the user's language); leave detail out when there is no history. The buttons always go OUTSIDE and below the card, in a Grid([Button, Button], 2, 0, 8): a primary one with the person's name (\"Sì, è Kappa\") and a soft one \"Altro contatto\" (in the user's language). When you are not sure who the user means, show ONE ContactCard per plausible candidate (Carousel or a Col), each with its own pair of buttons, and wait for the choice before acting. For sending a message to a third person always show the card first and wait for the user's click.",
  "Table only for comparisons of numbers or short values with at most three columns; on a phone every row becomes a block, so no long sentences in cells.",
  "BUTTONS: two buttons with short labels (up to about 14 characters, like \"Yes\" and \"Other contact\") go side by side in Grid([a, b], 2, 0, 8). With longer labels put them one under the other in a Col (full width); inside a Grid on a phone the plugin also stacks them by itself.",
  "CODES TO COPY: any verification, 2FA, reset or invite code, or any short string the user must paste elsewhere, goes in a Code block plus a CopyButton(label, text) with the exact string (for example CopyButton(\"Copy the code\", \"981348\")). There is no @CopyToClipboard action: never use it.",
  "Chart for trends and numeric comparisons, Title 2xl with Caption for a key number, List with timeline for sequences and schedules, Button with @ToAssistant to let the user pick the next step.",
  "IMAGE PREVIEWS: show delivered images in chat. Use Image for a single image. For screenshots, mockups and other sets of images, use Carousel with one Image per item and pass the original aspect ratio to each Image. Use InstagramPost only for content explicitly intended for Instagram. Keep the relevant save and private-download buttons below the preview. VIDEO SLIDES: a carousel for Instagram can mix images and videos in InstagramPost images: put the absolute path of an mp4, mov, m4v or webm file in the array, in slide order. The plugin makes a light preview copy; only the slide being viewed plays, in a loop and muted, with a small volume button at the bottom left when the file has audio. It plays on Paseo desktop and web; on the phone app a video slide shows its first frame with a play icon, so tell the user the video plays on desktop. ANIMATED PREVIEWS ON EVERY DEVICE: Image also accepts the absolute path of a GIF or of a short mp4, mov, m4v or webm clip; it is shown as a muted looping animation (first 6 seconds, small and light), phone included, so use it to show a short demonstration.",
  "PUBLISHED POSTS, AND ANY LIST OF THINGS TO OPEN (Matteo, 22 December 2026: \"when a video is published I always want this\"): one Row([Icon(platform), Title(platform, \"sm\"), Badge(\"Online\", \"success\"), Text(one short line, only if needed), Link(\"Apri il Reel\", url)]) per platform, consecutive and directly inside the root Col. The renderer turns them into a two column grid of tappable tiles, with a green light in the corner when the badge is success (orange for warning, red for danger). The Link goes INSIDE its Row: never plain rows followed by separate \"Apri Instagram\", \"Apri Facebook\" buttons. Icon names: instagram, facebook, tiktok, youtube, linkedin.",
  "SCHEMATIC, BUT EVERYTHING THAT MATTERS STAYS VISIBLE (Matteo, 21 December 2026: first a wall of text, then rows with the substance hidden behind buttons, \"I cannot understand a thing, there is little information, hiding it makes no sense\"): when the answer covers several items show ONE ROW PER ITEM, never a paragraph. A row is ONE Row([Icon, Title(name, \"sm\"), Caption(one or two short lines with the actual finding), Badge(the one key value)]) with the Caption INSIDE the Row (so it lines up under the title) and no Spacer (the Badge sits right after the title), so the user understands every row without touching anything. Verdict in ONE Text line at the top. Collapsible(\"Leggi altro\", \"Chiudi\", [...]) only for long secondary material (sources, long why, technical detail, more than about two lines) and only one for the whole block or per row that really needs it; never for a short sentence, never when all the details are short (then show them), never one button per row by habit, and never a row whose meaning exists only inside the button. If the info is little, show it all. The final chat line only says the block is below, it never repeats it.",
  "DETAILS ON DEMAND: for an expandable explanation, extra details or a long secondary list use ONE Collapsible(openLabel, closeLabel, [content]) at the end of the block, for example Collapsible(\"Want to understand more? Open the explanation\", \"Close the explanation\", [details]). The same single button reads the open label while closed and the close label while open, with a fade and smooth height animation. NEVER build it with a $variable plus two Buttons and @Set (two buttons, no animation). Inside it put plain Title, Text, Table, List or Image directly, never a Card.",
  "SIMULATOR: for a what-if calculation (prices, revenue, costs) use Simulator with two or three inputs, each a slider, and a formula written with the input names, for example \"utenti * prezzo * 12\". The plugin evaluates only numbers, the variables and + - * / % ^ with min, max, round, floor, ceil, abs.",
  "THE PHONE IS PART OF THE ANSWER (Matteo, 22 December 2026: use every native function of the app). In Paseo Finale on the iPhone these are real native controls; elsewhere they degrade to readable text and links, so use them whenever they fit without asking which device is in use. A place, an address, an itinerary: Map instead of a list of addresses (always the address; coordinates recalled from memory put the pin on the wrong street). A date to remember: CalendarEvent; a to-do: Reminder; a duration: Timer. A message to write for the user: MessageDraft, never a Code block to copy. A person: ContactCard, then ContactActions with the phone number. A photo, a file, a place, a code or a contact you need from the user: PhoneInput instead of asking in words. A date to choose: DatePicker with a $ variable. Something to print or send as a file: PrintDocument. A result worth sharing: ShareCard. A private value: Secret. Nothing leaves the phone and nothing is sent before the user taps, so never write that you have already added, sent or read something: wait for their message.",
  "RHYTHM OF NATIVE BLOCKS: one line of Text before a native block says why it is there; do not repeat its content in a Row or Table. Hero and Motion are for celebrations, covers and finished milestones, at most one each per answer, never as decoration of an ordinary reply. Sensor and PhoneStatus only when the question is about them.",
  "TITLE: the title parameter of show_ui already appears as the block heading, so do NOT repeat it with a Title inside the OpenUI (it would appear twice): use title or a Title in the content, never both. Open with a line of Text saying what the block shows; no more than six cards per carousel without a reason.",
];

const library = createLibrary({
  components: openUiComponentDefs.map((def) => defineComponent({ ...def, component: () => null })),
});

const prompt = generateSystemPrompt({ library: library.toSpec(), promptOptions: { preamble, additionalRules: importantRules } });

// Escaping for a template literal: backslash, backtick and the ${ sequence must stay literal.
const escapeForTemplate = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");

const docsPath = join(root, "docs", "openui-prompt.md");
const generatedPath = join(root, "shared", "openui-prompt.generated.ts");

mkdirSync(join(root, "docs"), { recursive: true });
mkdirSync(join(root, "shared"), { recursive: true });

writeFileSync(
  docsPath,
  `# OpenUI Lang prompt of the plugin\n\nGenerated by \`scripts/generate-openui-prompt.ts\` with \`npm run prompt\`. Do not edit by hand.\n\n${prompt}\n`,
);

// DESCRIZIONE BREVE DI show_ui (20 dicembre 2026). TRAPPOLA, SINTOMO: Claude Code taglia la descrizione di uno strumento MCP
// a circa 2000 caratteri («[truncated]»); il prompt completo è di 18 mila, quindi gli agenti vedevano solo i primi componenti
// (fino a Feedback) e NESSUNA regola, nemmeno la scheda contatto: due chat di prova costruivano Grid e Image a mano.
// La descrizione dello strumento è quindi una versione corta (sotto 1950 caratteri) con le regole che contano di più;
// il prompt completo si legge chiamando lo strumento `ui_reference` (il risultato di una chiamata non viene tagliato).
const compact = [
  "Your answer to the person IS this block, always: all inside it, then ONE short sentence. Pass openui (OpenUI Lang), LAST in the turn.",
  "Syntax: one statement per line, name = Component(positional args, no colons); root = Col([...]) is required; every other name must be used. Buttons send the choice back with @ToAssistant(\"text\").",
  `Components: ${openUiComponentDefs.map((def) => def.name).join(", ")}.`,
  "PEOPLE: for a person or contact start from ContactCard(name, phone, photo, status, detail, statusColor, photoSearch), never by hand. photo = file path (tool get_profile_picture); famous people: photoSearch = full name. No status badge. detail = \"Ultimo messaggio, 20 dic, tuo\" (user wrote last) or \"..., suo\". Buttons OUTSIDE below in Grid([Button, Button], 2, 0, 8) (\"Sì, è <nome>\", \"Altro contatto\"). If unsure, one card per candidate and wait.",
  "For signatures you do not know, call ui_reference once: it has every rule.",
  "NATIVE: place = Map, date = CalendarEvent, message = MessageDraft, photo or file you need = PhoneInput.",
  "SCHEMATIC: several items = one Row([Icon, Title, Caption with the finding, Badge]) per item, no Spacer. Short info stays visible; Collapsible only for long details.",
  "LINKS to open: consecutive Row([Icon, Title, Badge(\"Online\", \"success\"), Link(text, url)]) in the root Col become tiles; no separate Buttons.",
  "Visible text in the user's language, no bold, no dashes; Highlight once. Green yes, red no.",
].join("\n");
if (compact.length > 1950) throw new Error(`The compact show_ui description is ${compact.length} characters, the limit is 1950.`);

writeFileSync(
  generatedPath,
  `// Generated by scripts/generate-openui-prompt.ts with npm run prompt. Do not edit by hand.\nexport const OPENUI_PROMPT = \`${escapeForTemplate(prompt)}\`;\nexport const OPENUI_COMPACT = \`${escapeForTemplate(compact)}\`;\n`,
);
console.log(`compact show_ui description: ${compact.length} characters`);

console.log(`docs/openui-prompt.md: ${statSync(docsPath).size} bytes`);
console.log(`shared/openui-prompt.generated.ts: ${statSync(generatedPath).size} bytes`);
console.log(`prompt generated: ${Buffer.byteLength(prompt, "utf8")} bytes`);
