// Firme dei componenti OpenUI Lang del plugin. Nessuna dipendenza da React: questo modulo serve sia al server
// (validazione con lang-core) sia al client (libreria React Native in client/openui/library.tsx).
// Nomi e ordine degli argomenti seguono il system prompt upstream di thesysdev (open-intelligent-ui).
// Ordine delle chiavi di z.object = ordine degli argomenti posizionali: non cambiarlo.
// Le prop $binding usano bindable(): il runtime di react-lang le passa come campo reattivo (value e setValue).
import { z } from "zod";
import { createLibrary, createParser, defineComponent, markReactive } from "@openuidev/lang-core";

const node = z.array(z.any());
const colorName = z.string();

function bindable<T extends z.ZodType>(schema: T): T {
  markReactive(schema);
  return schema;
}

export const openUiComponentDefs: { name: string; description: string; props: z.ZodObject<z.ZodRawShape> }[] = [
  {
    name: "Col",
    description: "Vertical column. Without gap, blocks are spaced like an article.",
    props: z.object({
      children: node,
      gap: z.number().optional(),
      align: z.enum(["start", "center", "end", "stretch"]).optional(),
    }),
  },
  {
    name: "Row",
    description: "Horizontal row; items are vertically centered.",
    props: z.object({
      children: node,
      gap: z.number().optional(),
      align: z.enum(["start", "center", "end", "stretch"]).optional(),
      justify: z.enum(["start", "center", "end", "between"]).optional(),
      wrap: z.boolean().optional(),
    }),
  },
  {
    name: "Card",
    description: "Panel with a border. soft is a filled panel for summaries.",
    props: z.object({
      children: node,
      variant: z.enum(["outline", "soft"]).optional(),
      padding: z.number().optional(),
      gap: z.number().optional(),
    }),
  },
  {
    name: "Title",
    description: "Title. lg for a card title, 2xl for a large number.",
    props: z.object({
      text: z.string(),
      size: z.enum(["sm", "md", "lg", "xl", "2xl", "3xl"]).optional(),
      color: colorName.optional(),
    }),
  },
  {
    name: "Text",
    description: "Paragraph. Supports plain text or a list of strings and inline components.",
    props: z.object({
      text: z.union([z.string(), node]),
      size: z.enum(["xs", "sm", "md", "lg"]).optional(),
      color: colorName.optional(),
      weight: z.enum(["normal", "medium", "semibold"]).optional(),
      italic: z.boolean().optional(),
      lineThrough: z.boolean().optional(),
      tabularNums: z.boolean().optional(),
      maxLines: z.number().optional(),
    }),
  },
  {
    name: "Caption",
    description: "Small secondary text.",
    props: z.object({ text: z.string(), color: colorName.optional() }),
  },
  {
    name: "Badge",
    description: "Short colored label.",
    props: z.object({
      text: z.string(),
      color: z.enum(["neutral", "info", "success", "warning", "danger", "purple", "pink"]).optional(),
    }),
  },
  {
    name: "Button",
    description: "Button. The action can be @ToAssistant, @OpenUrl, @Set or @Reset. To copy text use CopyButton, there is no copy action.",
    props: z.object({
      label: z.string(),
      action: z.any().optional(),
      variant: z.enum(["solid", "outline", "soft", "ghost"]).optional(),
      color: z.enum(["primary", "danger", "success"]).optional(),
      size: z.enum(["sm", "md", "lg"]).optional(),
      icon: z.string().optional(),
      disabled: z.boolean().optional(),
      block: z.boolean().optional(),
    }),
  },
  {
    name: "CopyButton",
    description: "Button that copies text to the clipboard with one tap and sends nothing to the agent. ALWAYS use it for verification codes, 2FA codes, reset codes and any string the user must paste elsewhere, together with the code visible in a Code block. text is the exact string to copy.",
    props: z.object({
      label: z.string(),
      text: z.string(),
      variant: z.enum(["solid", "outline", "soft", "ghost"]).optional(),
      icon: z.string().optional(),
      block: z.boolean().optional(),
    }),
  },
  {
    name: "AgentLink",
    description: "Button that opens the chat of another Paseo agent (agentId returned by create_agent or list_agents). It sends no message to the agent, it only navigates. serverId (srv_...) only when the agent lives on another host.",
    props: z.object({
      label: z.string(),
      agentId: z.string(),
      variant: z.enum(["solid", "outline", "soft", "ghost"]).optional(),
      icon: z.string().optional(),
      serverId: z.string().optional(),
    }),
  },
  {
    name: "Table",
    description: "Table. Each row lists its cells in column order.",
    props: z.object({
      columns: z.array(z.string()),
      rows: z.array(z.array(z.any())),
    }),
  },
  {
    name: "Feedback",
    description: "Editable text and a note for each item. Sends all edits and notes together only when the user presses the send button.",
    props: z.object({ items: z.array(z.string()), title: z.string().optional() }),
  },
  {
    name: "FlowDiagram",
    description: "Vertical flow of steps. Tap a step to reveal its optional details.",
    props: z.object({ steps: z.array(z.object({ label: z.string(), detail: z.string().optional() })) }),
  },
  {
    name: "WeightedComparison",
    description: "Compare options with weights the user can adjust locally. Weights and scores range from 0 to 10. List each option's scores in criteria order.",
    props: z.object({
      criteria: z.array(z.object({ label: z.string(), weight: z.number().min(0).max(10) })),
      options: z.array(z.object({ label: z.string(), scores: z.array(z.number().min(0).max(10)) })),
    }),
  },
  {
    name: "Chart",
    description: "Chart over data rows, with axes, legend and values on touch. x is the label column, series the numeric columns (same unit, up to 8). bar for amounts, line or area for a trend, pie or donut for parts of a whole, scatter for two numbers. stacked only for bar.",
    props: z.object({
      type: z.enum(["bar", "line", "area", "pie", "donut", "scatter"]),
      data: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
      x: z.string().optional(),
      series: z.array(z.string()).optional(),
      format: z.enum(["number", "currency", "percent"]).optional(),
      currency: z.string().optional(),
      stacked: z.boolean().optional(),
      height: z.number().optional(),
    }),
  },
  {
    name: "Divider",
    description: "Thin horizontal dividing line.",
    props: z.object({}),
  },
  {
    name: "Spacer",
    description: "Fills the free space in a Row.",
    props: z.object({}),
  },
  {
    name: "Grid",
    description: "Grid with equal columns (default 2). With minChildWidth the columns stack on narrow screens.",
    props: z.object({
      children: node,
      columns: z.number().optional(),
      minChildWidth: z.number().optional(),
      gap: z.number().optional(),
    }),
  },
  {
    name: "Carousel",
    description: "Horizontal scrolling row of cards with snap. Ideal on phones for places, products or options: one Card per item.",
    props: z.object({
      children: node,
      gap: z.number().optional(),
      itemWidth: z.number().optional(),
    }),
  },
  {
    name: "Audio",
    description: "Inline audio player (play and pause, draggable bar, times) that plays inside the chat everywhere: Paseo phone app, desktop, web and Finale iPhone. Use it for every sound, voice note, song or recording instead of a link, a web page or a Video. Pass an absolute local file path on the daemon (WAV, MP3, M4A, AAC, FLAC, OGG, Opus, or another audio format FFmpeg can read), then an optional label. Playback starts on click. For long recordings the player previews the first two minutes.",
    props: z.object({
      src: z.string().min(1).max(2048),
      label: z.string().max(200).optional(),
    }),
  },
  {
    name: "InstagramPost",
    description: "Instagram-style preview of a post or carousel inside the chat: a Grid and an Instagram tab, header with profile photo, name and verified check, swipeable slides with an n/N counter and dots, icons and caption. Tapping a slide opens it full screen with zoom. images is an array of absolute file paths on the computer running the daemon (for example [\"/Users/.../01.png\", \"/Users/.../02.png\"]), embedded and shrunk by the plugin so they are visible from the phone too, or of image URLs. Use it for every carousel or multi-image preview; for a single picture use Image. avatar is an optional profile photo path. Slides can also be VIDEOS: pass the absolute path of an mp4, mov, m4v or webm file in the same array (mixed with images, in order). Only the slide being viewed plays, in a loop and muted, with a small volume button at the bottom left when the video has audio; the other slides show the first frame. Playback works on Paseo desktop and web; on the phone app a video slide stays a still frame with a play icon. The plugin prepares a light preview copy (up to 60 seconds), the original is untouched.",
    props: z.object({
      images: z.array(z.string()),
      handle: z.string().optional(),
      name: z.string().optional(),
      avatar: z.string().optional(),
      caption: z.string().optional(),
    }),
  },
  {
    name: "Collapsible",
    description: "Single toggle button that opens and closes its content with a smooth fade and height animation. The button reads openLabel while closed and closeLabel while open, with a chevron that turns. Use it for details, explanations and long lists that most readers do not need: no $variable, no Button and no @Set needed.",
    props: z.object({
      openLabel: z.string(),
      closeLabel: z.string(),
      children: node,
      defaultOpen: z.boolean().optional(),
    }),
  },
  {
    name: "List",
    description: "Bulleted or numbered list. With timeline the items are joined by a line. Items are strings or ListItem.",
    props: z.object({
      items: z.array(z.any()),
      marker: z.enum(["bullet", "number", "none"]).optional(),
      timeline: z.boolean().optional(),
    }),
  },
  {
    name: "ListItem",
    description: "List item with a title, optional description and marker (for example a time).",
    props: z.object({
      title: z.string(),
      description: z.string().optional(),
      marker: z.string().optional(),
      children: node.optional(),
    }),
  },
  {
    name: "Image",
    description: "Photo from an http(s) URL or from a file on the Mac (absolute path or file://, embedded by the plugin). aspectRatio is width over height, for example 1.5.",
    props: z.object({
      src: z.string(),
      alt: z.string(),
      aspectRatio: z.number().optional(),
      radius: z.union([z.string(), z.number()]).optional(),
      fit: z.enum(["cover", "contain"]).optional(),
    }),
  },
  {
    name: "Video",
    description: "Video player for an mp4, mov, m4v or webm file on the Mac (absolute path). The chat receives a light streaming copy prepared on the Mac (up to 1280 px, at most 40 MiB), with sound, seek bar and fullscreen; the original stays on the Mac. Under the player the user finds the buttons Scarica originale (brings the real file to the phone) and then Salva video (Photos library). path is the absolute file path, caption an optional line under the player. Use it for videos longer than a few seconds, instead of Image.",
    props: z.object({
      path: z.string(),
      caption: z.string().optional(),
    }),
  },
  {
    name: "File",
    description: "Card for any file that lives on the Mac (zip, photo, audio, pdf, document, any type), absolute path. The chat only shows name, size and type; the buttons Scarica originale (brings the real file to the phone, with progress and cancel) and then the right save button for the type (Salva zip or Salva file through the iOS share sheet, Salva foto in the Photos library) do the rest. Use it whenever you deliver a file that is not a video player or an image preview, and next to any media the user may want to keep. caption is an optional line under the card.",
    props: z.object({
      path: z.string(),
      caption: z.string().optional(),
    }),
  },
  {
    name: "ContactCard",
    description: "Compact horizontal contact card with a bordered rectangle: square photo on the left, then name, phone number, an optional status badge and an optional detail line right next to it. Built to be readable on phone and desktop: the name shrinks and wraps by itself when it is long, the card never grows wider than about 460 px. photo is an absolute file path on the computer running the daemon (embedded by the plugin, for example a WhatsApp profile picture saved by get_profile_picture) or an image URL; leave it out to show the initial. Put the action buttons OUTSIDE the card, below it, for example Grid([Button, Button], 2, 0, 8). This is the base component for ANY person or contact (WhatsApp, phone, email, colleague, customer, author): use it whenever you show, propose or mention a person, above all when you ask which recipient to use. For a WELL-KNOWN public figure with no local photo (an author, a founder, a scientist) pass photoSearch with the full name (the plugin finds the photo on Wikipedia), and put a short description in detail (up to three lines); never use photoSearch for private contacts. Do not put a status badge such as chat already started in it; detail is one short line like \"Ultimo messaggio, 20 dic, tuo\" or \"Ultimo messaggio, 18 dic, suo\".",
    props: z.object({
      name: z.string(),
      phone: z.string().optional(),
      photo: z.string().optional(),
      status: z.string().optional(),
      detail: z.string().optional(),
      statusColor: z.enum(["neutral", "info", "success", "warning", "danger", "purple", "pink"]).optional(),
      photoSearch: z.string().optional(),
    }),
  },
  {
    name: "SearchImage",
    description: "Photo found automatically on Wikipedia and Commons for a search. query: 2-4 precise words, for example the exact name of a place, monument, dish or product. fallback: 1-2 generic words about the kind of thing (for example pastries, tiramisu, cathedral) used when the exact photo does not exist, as often happens for small places. If nothing is found it shows a placeholder.",
    props: z.object({
      query: z.string(),
      fallback: z.string().optional(),
      aspectRatio: z.number().optional(),
      radius: z.union([z.string(), z.number()]).optional(),
      fit: z.enum(["cover", "contain"]).optional(),
    }),
  },
  {
    name: "Icon",
    description: "Bold icon by Lucide name in kebab-case (map-pin, star, clock, coffee, phone, globe, heart, calendar), drawn in a full color. color: blue, green, orange, red, purple, pink, teal, yellow or info, success, warning, danger; omit it for an automatic color per icon. check is always green, x always red, alert always orange. Use it next to a text, in a Row.",
    props: z.object({
      name: z.string(),
      size: z.number().optional(),
      color: z.string().optional(),
    }),
  },
  {
    name: "Link",
    description: "Clickable link that opens an http(s) URL.",
    props: z.object({ text: z.string(), url: z.string() }),
  },
  {
    name: "ItemCard",
    description: "Card of one item (app, product, service, competitor): square image on the left, then name, value, meta, badge and description. url makes the name a link. Consecutive ItemCards are separated by a thin line automatically.",
    props: z.object({
      name: z.string(),
      value: z.string().optional(),
      description: z.string().optional(),
      image: z.string().optional(),
      meta: z.string().optional(),
      badge: z.string().optional(),
      badgeColor: z.enum(["neutral", "info", "success", "warning", "danger", "purple", "pink"]).optional(),
      url: z.string().optional(),
    }),
  },
  {
    name: "Source",
    description: "Small rounded pill with the site favicon and a label (for example App Store), it opens url. Put it INSIDE a Text sentence: Text([\"sentence \", Source(...), \" rest\"]). more adds a +N counter.",
    props: z.object({
      label: z.string(),
      url: z.string(),
      more: z.number().optional(),
    }),
  },
  {
    name: "BarList",
    description: "Ranked list of bars: one row per item with label and value, bars grow to the maximum. highlight marks the winner in green. format number, currency or percent; caption at the bottom.",
    props: z.object({
      items: z.array(z.object({ label: z.string(), value: z.number(), highlight: z.boolean().optional() })),
      format: z.enum(["number", "currency", "percent"]).optional(),
      currency: z.string().optional(),
      caption: z.string().optional(),
    }),
  },
  {
    name: "Highlight",
    description: "Tinted box for the key point (\"In breve\"): title with icon, then children in a list, for example Highlight(\"In breve\", [Text(\"...\")]). Use it AT MOST ONCE per answer, for the single most important point. tone info (default, neutral), success only for good news, warning for a limit or a problem, or purple.",
    props: z.object({
      title: z.string(),
      children: node,
      icon: z.string().optional(),
      tone: z.enum(["success", "info", "warning", "purple"]).optional(),
    }),
  },
  {
    name: "Quote",
    description: "Quote with a side rule. cite gives the source.",
    props: z.object({ text: z.string(), cite: z.string().optional() }),
  },
  {
    name: "Code",
    description: "Monospaced code block, with horizontal scrolling.",
    props: z.object({ code: z.string(), language: z.string().optional() }),
  },
  {
    name: "Label",
    description: "Field or group label.",
    props: z.object({ text: z.string() }),
  },
  {
    name: "Input",
    description: "Text or number field. value is a $ variable that other elements read; a number field stores numbers.",
    props: z.object({
      value: bindable(z.union([z.string(), z.number()])),
      label: z.string().optional(),
      type: z.enum(["text", "number"]).optional(),
      placeholder: z.string().optional(),
    }),
  },
  {
    name: "TextArea",
    description: "Multi-line text area bound to a $ variable.",
    props: z.object({
      value: bindable(z.string()),
      label: z.string().optional(),
      placeholder: z.string().optional(),
      rows: z.number().optional(),
    }),
  },
  {
    name: "Select",
    description: "Dropdown menu for long option lists. Options are strings or {value, label}.",
    props: z.object({
      value: bindable(z.string()),
      options: z.array(z.any()),
      label: z.string().optional(),
      placeholder: z.string().optional(),
    }),
  },
  {
    name: "SegmentedControl",
    description: "Two or four short choices side by side. Options are strings or {value, label}.",
    props: z.object({
      value: bindable(z.string()),
      options: z.array(z.any()),
      block: z.boolean().optional(),
    }),
  },
  {
    name: "Slider",
    description: "Numeric value between min and max, with label and unit (% or $). Dragged on the iPhone, adjusted with the −/+ steps elsewhere.",
    props: z.object({
      value: bindable(z.number()),
      min: z.number(),
      max: z.number(),
      step: z.number().optional(),
      label: z.string().optional(),
      unit: z.string().optional(),
      marks: z.array(z.object({ value: z.number(), label: z.string() })).optional(),
    }),
  },
  {
    name: "Checkbox",
    description: "Checkbox bound to a boolean $ variable. lineThrough strikes through the label when checked.",
    props: z.object({
      checked: bindable(z.boolean()),
      label: z.string(),
      lineThrough: z.boolean().optional(),
    }),
  },
  {
    name: "Simulator",
    description: "Interactive calculator, for example revenue with new prices: one slider per input, a big result that updates as the sliders move, optional secondary outputs. formula uses the input names as variables with + - * / % ^, parentheses and min, max, round, floor, ceil, abs. format number, currency or percent; caption at the bottom.",
    props: z.object({
      title: z.string(),
      inputs: z.array(z.object({
        name: z.string(),
        label: z.string(),
        min: z.number(),
        max: z.number(),
        step: z.number().optional(),
        value: z.number(),
        format: z.enum(["number", "currency", "percent"]).optional(),
      })),
      formula: z.string(),
      resultLabel: z.string(),
      format: z.enum(["number", "currency", "percent"]).optional(),
      currency: z.string().optional(),
      caption: z.string().optional(),
      outputs: z.array(z.object({
        label: z.string(),
        formula: z.string(),
        format: z.enum(["number", "currency", "percent"]).optional(),
      })).optional(),
    }),
  },
  // BLOCCHI NATIVI (22 dicembre 2026): in Paseo Finale li disegna l'iPhone (client/finale-nativi.ts), altrove un ripiego.
  {
    name: "Map",
    description: "Real Apple map with places. Each marker has a title and an address that the phone looks up; lat and lng only when a tool or the user gave them, never from memory. route draws the line through the markers in order. Tapping a place offers directions.",
    props: z.object({
      markers: z.array(z.object({
        title: z.string(),
        address: z.string().optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        detail: z.string().optional(),
        icon: z.string().optional(),
      })),
      route: z.boolean().optional(),
      height: z.number().optional(),
      view: z.enum(["standard", "satellite"]).optional(),
      showUser: z.boolean().optional(),
    }),
  },
  {
    name: "CalendarEvent",
    description: "An appointment the user can add to the calendar with one tap; the system form opens filled in. start and end are local ISO dates (2026-12-24T18:30), alarm is minutes before.",
    props: z.object({
      title: z.string(),
      start: z.string(),
      end: z.string().optional(),
      location: z.string().optional(),
      notes: z.string().optional(),
      allDay: z.boolean().optional(),
      alarm: z.number().optional(),
    }),
  },
  {
    name: "Agenda",
    description: "The user's own calendar for the next days, read on the phone only after a tap. The user decides whether to send it to you.",
    props: z.object({ days: z.number().optional(), label: z.string().optional() }),
  },
  {
    name: "Reminder",
    description: "A to-do for the Reminders app of the iPhone, saved with one tap. due is a local ISO date.",
    props: z.object({ title: z.string(), due: z.string().optional(), notes: z.string().optional() }),
  },
  {
    name: "Timer",
    description: "Countdown the user starts, with a notification at the end. For cooking, breaks, exercises.",
    props: z.object({ seconds: z.number(), label: z.string().optional(), message: z.string().optional() }),
  },
  {
    name: "MessageDraft",
    description: "A message ready to send by mail, sms or whatsapp: the user reads it, taps, and sends it from the real app. Never sent by itself.",
    props: z.object({
      channel: z.enum(["mail", "sms", "whatsapp"]),
      to: z.string(),
      text: z.string(),
      subject: z.string().optional(),
      name: z.string().optional(),
    }),
  },
  {
    name: "ContactActions",
    description: "Call, write, or save to the address book the person of a ContactCard. Goes right below the card.",
    props: z.object({ phone: z.string(), name: z.string().optional(), email: z.string().optional() }),
  },
  {
    name: "Speech",
    description: "Text read aloud by the phone. text is what is read; label is the title shown. language like it-IT.",
    props: z.object({ text: z.string(), label: z.string().optional(), language: z.string().optional() }),
  },
  {
    name: "PhoneInput",
    description: "Asks the user for something only the phone has and sends it to you when they confirm: photo (from the library), camera, livephoto, file, contact, location, qr (any code or barcode).",
    props: z.object({
      kind: z.enum(["photo", "camera", "livephoto", "file", "contact", "location", "qr"]),
      label: z.string(),
      note: z.string().optional(),
    }),
  },
  {
    name: "DatePicker",
    description: "Native date or time picker bound to a $ variable holding a local ISO string (2026-12-24T18:30).",
    props: z.object({
      value: bindable(z.string()),
      label: z.string().optional(),
      mode: z.enum(["date", "time", "datetime"]).optional(),
      min: z.string().optional(),
      max: z.string().optional(),
    }),
  },
  {
    name: "Secret",
    description: "A private value (code, address, number) hidden until Face ID, with a copy button. Never for passwords or keys you should not have read.",
    props: z.object({ label: z.string(), value: z.string() }),
  },
  {
    name: "PrintDocument",
    description: "A document the user can print, save as PDF or share: quote, checklist, letter. html is simple HTML without scripts.",
    props: z.object({ title: z.string(), html: z.string(), note: z.string().optional() }),
  },
  {
    name: "Sensor",
    description: "Live reading from the phone: compass, level (spirit level), steps (today), altitude (pressure and height change), bluetooth (devices nearby).",
    props: z.object({ kind: z.enum(["compass", "level", "steps", "altitude", "bluetooth"]), label: z.string().optional() }),
  },
  {
    name: "PhoneStatus",
    description: "Battery, network, free space and model of the user's phone, plus its brightness.",
    props: z.object({ label: z.string().optional() }),
  },
  {
    name: "Motion",
    description: "Short vector animation. name is success, celebrate or loading; or src with the https address of a Lottie file.",
    props: z.object({ name: z.enum(["success", "celebrate", "loading"]).optional(), src: z.string().optional(), height: z.number().optional() }),
  },
  {
    name: "Hero",
    description: "Opening with a living colour gradient behind title and subtitle. At most one per answer, only for celebrations, covers or presentations.",
    props: z.object({ title: z.string(), subtitle: z.string().optional(), colors: z.array(z.string()).optional(), height: z.number().optional() }),
  },
  {
    name: "ShareCard",
    description: "Wraps content the user may want to send to someone: below it a button turns it into an image to share or save.",
    props: z.object({ children: node, label: z.string().optional() }),
  },
];

export type OpenUiComponentName = string;

/** Libreria lang-core senza renderer: usata solo per validare il testo sul server. */
const validationLibrary = createLibrary({
  components: openUiComponentDefs.map((def) => defineComponent({ ...def, component: () => null })),
});

export function parseOpenUi(source: string) {
  return createParser(validationLibrary.toJSONSchema()).parse(source);
}

export const maxOpenUiChars = 20000;

export type OpenUiCheck = { ok: true } | { ok: false; message: string };

/** Valida un testo OpenUI Lang: root presente, nessun riferimento non risolto, nessun argomento non valido. */
export function checkOpenUi(source: string): OpenUiCheck {
  if (source.trim() === "") return { ok: false, message: "The openui field is empty." };
  if (source.length > maxOpenUiChars) return { ok: false, message: `The openui field exceeds ${maxOpenUiChars} characters.` };
  const result = parseOpenUi(source);
  const lines = source.split("\n");
  if (result.meta.unresolved.length > 0) {
    const name = result.meta.unresolved[0];
    const index = lines.findIndex((line) => new RegExp(`\\b${name}\\b`).test(line));
    const where = index >= 0 ? ` at line ${index + 1}: ${lines[index].trim()}` : "";
    return { ok: false, message: `Unresolved reference "${name}"${where}. Define ${name} as a separate line or remove it.` };
  }
  if (result.meta.errors.length > 0) {
    const error = result.meta.errors[0];
    return { ok: false, message: `Invalid arguments for ${error.component}${error.path ? ` (${error.path})` : ""}: ${error.message}` };
  }
  if (!result.root) return { ok: false, message: 'The root line is missing. Write "root = Col([...])" first.' };
  if (result.meta.incomplete) return { ok: false, message: "The OpenUI text looks incomplete: check the closing brackets." };
  return { ok: true };
}
