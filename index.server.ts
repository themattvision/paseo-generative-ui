import { randomBytes } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { delimiter, join } from "node:path";
import type { PluginHookContext, PluginServerContext } from "@getpaseo/plugin/server";
import { loadLocalImage, localImagePaths, normalizeImagePath } from "./server/local-images.js";
import { loadImage } from "./shared/images.js";
import { loadAudio } from "./shared/audio.js";
import { loadMediaChunk, loadMediaInfo, loadVideo, loadVideoChunk, loadVideoInfo, loadVideoPoster, localFilePaths, localVideoPaths } from "./shared/video.js";
import { posterDataUri, prepareVideo, previewDataUri } from "./server/video-previews.js";
import { videoChunk, videoInfo } from "./server/video-full.js";
import { mediaChunk, mediaInfo } from "./server/media-files.js";
import { authorizeAudioSources, createAudioLoader } from "./server/audio-previews.js";
import { mcpProgram } from "./server/mcp-program.js";
import {
  embeddedImagePattern,
  generativeUiSchema,
  maxEmbeddedImagesBytes,
  maxGenerativeUiBodyBytes,
  maxGenerativeUiDataBytes,
} from "./shared/generative-ui.js";
import { maxOpenUiChars } from "./shared/openui-signatures.js";
import { withAnswerRule } from "./shared/answer-rule.js";
import { defaultBridgePort, preferences } from "./shared/preferences.js";
import { sanitizeGenerativeUiData } from "./shared/html.js";
import { loadAgentTokens, loadImagePaths, loadOrCreateBridgeToken, saveImagePaths, readRows, removeRows, saveAgentTokens, saveRow } from "./server/persistence.js";
import { missingRows } from "./server/missing-rows.js";

function tryListen(bridge: Server, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const onError = () => {
      bridge.off("listening", onListening);
      resolve(false);
    };
    const onListening = () => {
      bridge.off("error", onError);
      resolve(true);
    };
    bridge.once("error", onError);
    bridge.once("listening", onListening);
    bridge.listen(port, "127.0.0.1");
  });
}

function resolveNodeCommand(): string {
  for (const directory of (process.env.PATH ?? "").split(delimiter)) {
    const candidate = join(directory, "node");
    if (existsSync(candidate)) return candidate;
  }
  return "node";
}

function readJson(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxGenerativeUiBodyBytes) {
        reject(new Error("Request body is too large."));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("Invalid JSON."));
      }
    });
    request.on("error", reject);
  });
}

function reply(response: ServerResponse, status: number, body: Record<string, unknown>) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

export default function contribute(server: PluginServerContext) {
  const nodeCommand = resolveNodeCommand();
  // Token del ponte e token agente restano gli stessi dopo un reload del plugin, altrimenti le chat già aperte
  // perdono `show_ui` («Non autorizzato») finché non si riapre la sessione.
  const token = loadOrCreateBridgeToken(() => randomBytes(32).toString("hex"));
  let paseo: PluginHookContext["paseo"] | undefined;
  const agentTokens = loadAgentTokens();
  const imagePaths = loadImagePaths();
  // RPC delle immagini: serve solo i file che un blocco show_ui ha dichiarato.
  server.handle(loadImage, ({ path }) => {
    const file = normalizeImagePath(path);
    if (!imagePaths.has(file)) throw new Error("Image not available.");
    return { uri: loadLocalImage(file, 170 * 1024) };
  });
  server.handle(loadAudio, createAudioLoader(token));
  // RPC dei video delle slide: solo file dichiarati da un blocco show_ui, versione leggera in cache (server/video-previews.ts).
  const servedVideo = async (path: string) => {
    const file = normalizeImagePath(path);
    if (!imagePaths.has(file)) throw new Error("Video not available.");
    return prepareVideo(file);
  };
  server.handle(loadVideoPoster, async ({ path }) => {
    try {
      const prepared = await servedVideo(path);
      return { ok: true, poster: posterDataUri(prepared), hasAudio: prepared.hasAudio };
    } catch (error) {
      return { ok: false, hasAudio: false, message: error instanceof Error ? error.message : "Video not available." };
    }
  });
  server.handle(loadVideo, async ({ path }) => {
    try {
      const prepared = await servedVideo(path);
      if (!prepared.previewOk) return { ok: false, hasAudio: prepared.hasAudio, clipped: prepared.clipped, message: "Video too heavy for the preview." };
      return { ok: true, uri: previewDataUri(prepared), hasAudio: prepared.hasAudio, clipped: prepared.clipped };
    } catch (error) {
      return { ok: false, hasAudio: false, clipped: false, message: error instanceof Error ? error.message : "Video not available." };
    }
  });
  // RPC del video completo (server/video-full.ts), stessa regola: solo file già registrati da un blocco show_ui.
  server.handle(loadVideoInfo, async ({ path }) => {
    if (!imagePaths.has(normalizeImagePath(path))) throw new Error("Video not available.");
    return videoInfo(path);
  });
  server.handle(loadVideoChunk, async ({ path, index }) => {
    if (!imagePaths.has(normalizeImagePath(path))) throw new Error("Video not available.");
    return { data: await videoChunk(path, index) };
  });
  // RPC dell'originale di qualunque media (video, foto, audio, zip, altri file), a pezzi, solo per file già registrati.
  server.handle(loadMediaInfo, ({ path }) => {
    if (!imagePaths.has(normalizeImagePath(path))) throw new Error("File not available.");
    return mediaInfo(path);
  });
  server.handle(loadMediaChunk, async ({ path, index }) => {
    if (!imagePaths.has(normalizeImagePath(path))) throw new Error("File not available.");
    return { data: await mediaChunk(path, index) };
  });
  const pendingRows = new Map<string, Map<string, ReturnType<typeof generativeUiSchema.parse>>>();
  async function flushPending(agentId: string) {
    const queue = pendingRows.get(agentId);
    if (!queue || queue.size === 0) return;
    pendingRows.delete(agentId);
    for (const [rowId, data] of queue) await append(agentId, rowId, data, true);
  }
  // Turni lunghi (subagent in background, Matteo 10 dicembre 2026): se dopo show_ui l'agente scrive testo
  // e poi riprende a lavorare, il blocco esce subito dopo quel testo invece che a fine turno. L'app piega solo
  // ciò che sta PRIMA dell'ultima risposta di un tratto, quindi una riga messa dopo il testo resta visibile.
  const watchers = new Map<string, { stop: () => void; sawText: boolean; timer?: ReturnType<typeof setTimeout> }>();
  function stopWatching(agentId: string) {
    const watcher = watchers.get(agentId);
    if (!watcher) return;
    watchers.delete(agentId);
    clearTimeout(watcher.timer);
    watcher.stop();
  }
  // Blocchi usciti prima della fine del turno. Se dopo l'agente scrive ancora, a fine turno l'app piega tutto ciò che
  // sta sopra la risposta finale, blocco compreso (12 dicembre 2026, chat Smanettavvento: blocco dentro «Ran 1 command»).
  // Allora a fine turno la copia di mezzo si nasconde (`spostato`) e il blocco si rimette sotto la risposta finale.
  const earlyRows = new Map<string, { rows: Map<string, ReturnType<typeof generativeUiSchema.parse>>; textAfter: boolean; stop: () => void }>();
  function flushEarly(agentId: string) {
    stopWatching(agentId);
    const queue = new Map(pendingRows.get(agentId) ?? []);
    flushPending(agentId)
      .then(() => {
        const early = earlyRows.get(agentId) ?? { rows: new Map(), textAfter: false, stop: () => {} };
        for (const [rowId, data] of queue) early.rows.set(rowId, data);
        early.textAfter = false; // conta solo il testo scritto DOPO l'ultimo blocco uscito
        if (!earlyRows.has(agentId) && paseo) {
          try {
            early.stop = paseo.agents.ref(agentId).timeline.subscribe((event) => {
              if ("event" in event && event.event.type === "timeline" && event.event.item.type === "assistant_message") early.textAfter = true;
            });
          } catch {
            // senza ascolto si sposta comunque a fine turno: meglio un blocco in fondo che uno piegato
            early.textAfter = true;
          }
        }
        earlyRows.set(agentId, early);
      })
      .catch((error) => console.error("Generative UI: early flush failed:", error));
  }
  async function moveEarlyRows(agentId: string) {
    const early = earlyRows.get(agentId);
    if (!early) return;
    earlyRows.delete(agentId);
    early.stop();
    if (!early.textAfter) return;
    for (const [rowId, data] of early.rows) {
      const finalId = `${rowId}-fine`;
      await append(agentId, rowId, { ...data, spostato: true }, true);
      await append(agentId, finalId, { ...data, rowId: finalId }, true);
    }
  }
  function watchForText(agentId: string) {
    if (watchers.has(agentId)) return;
    if (!paseo) {
      console.error("Generative UI: early display unavailable until the first agent event after a reload.");
      return;
    }
    const watcher: { stop: () => void; sawText: boolean; timer?: ReturnType<typeof setTimeout> } = { stop: () => {}, sawText: false };
    watchers.set(agentId, watcher);
    try {
      const unsubscribe = paseo.agents.ref(agentId).timeline.subscribe((event) => {
        if (!("event" in event) || event.event.type !== "timeline") return;
        const kind = event.event.item.type;
        if (kind === "assistant_message") {
          // Il testo arriva a pezzi: si aspetta un attimo di silenzio prima di mettere il blocco.
          watcher.sawText = true;
          clearTimeout(watcher.timer);
          watcher.timer = setTimeout(() => flushEarly(agentId), 1500);
        } else if (watcher.sawText && (kind === "tool_call" || kind === "reasoning")) {
          flushEarly(agentId);
        }
      });
      watcher.stop = unsubscribe;
      unsubscribe.ready?.catch((error: unknown) => {
        console.error("Generative UI: timeline subscription failed:", error);
        if (watchers.get(agentId) === watcher) watchers.delete(agentId);
      });
    } catch (error) {
      console.error("Generative UI: timeline subscription failed:", error);
      watchers.delete(agentId); // senza ascolto resta il comportamento di prima: blocco a fine turno
    }
  }
  // Chat a cui i blocchi salvati sono già stati rimessi da quando il plugin gira (anche le chat aperte prima di un reload).
  const replayed = new Set<string>();
  function replayLater(agentId: string, attempt: number) {
    setTimeout(async () => {
      try {
        if (!paseo) throw new Error("Generative UI bridge is not initialized yet.");
        const { timeline } = paseo.agents.ref(agentId);
        for (const row of await missingRows(await readRows(agentId), (options) => timeline.refetch(options))) await append(agentId, row.id, row.data, false);
        replayed.add(agentId);
      } catch (error) {
        if (attempt < 20) replayLater(agentId, attempt + 1);
        else console.error(`Generative UI: replay failed for ${agentId}:`, error);
      }
    }, attempt === 0 ? 1000 : 3000);
  }
  async function append(agentId: string, id: string, data: ReturnType<typeof generativeUiSchema.parse>, persist: boolean) {
    if (!paseo) throw new Error("Generative UI bridge is not initialized yet.");
    const jsonData = JSON.parse(JSON.stringify(data));
    await paseo.agents.ref(agentId).timeline.append({ type: "plugin", id, kind: "generative-ui", version: 1, data: jsonData });
    if (persist) await saveRow(agentId, { id, data });
  }
  const bridge = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/append") {
      reply(response, 404, { error: "Resource not found." });
      return;
    }
    if (request.headers.authorization !== `Bearer ${token}`) {
      reply(response, 401, { error: "Non autorizzato." });
      return;
    }
    try {
      const input = await readJson(request);
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid input.");
      const { agentToken, id, ...data } = input as Record<string, unknown>;
      if (typeof agentToken !== "string") throw new Error("Agent token is missing.");
      const agentId = agentTokens.get(agentToken);
      if (!agentId) throw new Error("Agent not available for this token.");
      if (id !== undefined && (typeof id !== "string" || !id)) throw new Error("Invalid id.");
      const rowId = typeof id === "string" ? id : `generative-ui-${randomBytes(8).toString("hex")}`;
      // Errore leggibile per l'agente (es. riga e riferimento OpenUI non risolti), non il JSON grezzo di Zod.
      // Le immagini incorporate (data URI) si tolgono prima dei controlli di testo e si rimettono dopo: i limiti di
      // 20000 caratteri e 64 KiB riguardano il testo, le immagini hanno un tetto a parte.
      // File locali (Image("/percorso"), file:// e gli elenchi di InstagramPost): NON si incorporano più nella riga
      // (il daemon rifiuta righe plugin oltre 64 KiB, sintomo del 25 novembre: carosello da 13 slide che non
      // compariva mai). Si controlla che esistano e si registrano nell'elenco servito dall'RPC images.load.
      if (typeof data.openui === "string") {
        for (const rawPath of [...localImagePaths(data.openui), ...localVideoPaths(data.openui), ...localFilePaths(data.openui)]) {
          const file = normalizeImagePath(rawPath);
          if (!existsSync(file) || !statSync(file).isFile()) {
            throw new Error(`Image not found: ${file}. Pass a file that exists on this computer.`);
          }
          imagePaths.add(file);
        }
        saveImagePaths(imagePaths);
      }
      const embedded: string[] = [];
      if (typeof data.openui === "string") {
        const textOnly: string = data.openui.replace(embeddedImagePattern, (uri) => {
          embedded.push(uri);
          return `data:image/jpeg;base64,STUB${embedded.length - 1}END`;
        });
        data.openui = textOnly;
        if (textOnly.length > maxOpenUiChars) throw new Error(`OpenUI text exceeds the limit of ${maxOpenUiChars} characters.`);
      }
      if (embedded.reduce((total, uri) => total + uri.length, 0) > maxEmbeddedImagesBytes) {
        throw new Error("Embedded images exceed the 2.25 MiB limit: use fewer or smaller photos.");
      }
      const checked = generativeUiSchema.safeParse(data);
      if (!checked.success) throw new Error(checked.error.issues[0]?.message ?? "Invalid interface data.");
      const source = checked.data.openui;
      const audioSources = source ? await authorizeAudioSources(source, token) : undefined;
      const clean = sanitizeGenerativeUiData({ ...checked.data, rowId, audioSources });
      if (Buffer.byteLength(JSON.stringify(clean), "utf8") > maxGenerativeUiDataBytes) {
        throw new Error("Interface data exceeds the 64 KiB limit.");
      }
      const parsed =
        embedded.length > 0 && typeof clean.openui === "string"
          ? { ...clean, openui: clean.openui.replace(/data:image\/jpeg;base64,STUB(\d+)END/g, (_match, index) => embedded[Number(index)] ?? "") }
          : clean;
      // Il blocco NON si aggiunge subito: una riga inserita fra le chiamate agli strumenti finisce nel
      // gruppo di lavoro che il telefono tiene chiuso. Si accoda e si aggiunge a fine turno (agent.turn_ended),
      // cioè dopo la risposta finale. Con lo stesso id l'ultima versione sostituisce la precedente.
      // Eccezione: se l'agente scrive testo e poi continua a lavorare, esce prima (watchForText).
      const queue = pendingRows.get(agentId) ?? new Map<string, ReturnType<typeof generativeUiSchema.parse>>();
      queue.delete(rowId);
      queue.set(rowId, parsed);
      pendingRows.set(agentId, queue);
      watchForText(agentId);
      reply(response, 200, { ok: true });
    } catch (error) {
      reply(response, 400, { error: error instanceof Error ? error.message : "Invalid input." });
    }
  });
  bridge.on("error", (error) => console.error("Generative UI bridge error:", error));
  // The port comes from Settings → Plugins → Generative UI (default 37621). If it is taken, the next free ports are tried.
  const settings = server.registerSettings(preferences);
  let bridgeUrl = "";
  const bridgeReady = (async () => {
    const current = await settings.read();
    const preferred = current.status === "ready" ? current.values.bridgePort : defaultBridgePort;
    for (let port = preferred; port < preferred + 20 && port <= 65535; port++) {
      if (await tryListen(bridge, port)) {
        bridgeUrl = `http://127.0.0.1:${port}/append`;
        if (port !== preferred) console.error(`Generative UI: port ${preferred} is in use, bridge listening on ${port}.`);
        return;
      }
    }
    console.error(`Generative UI: no free port from ${preferred}; show_ui is unavailable. Set another port in Settings → Plugins → Generative UI.`);
  })();
  const removeHook = server.before("agent.create", async ({ request }, context) => {
    paseo = context.paseo;
    await bridgeReady;
    if (!bridgeUrl) return undefined;
    const agentToken = randomBytes(32).toString("hex");
    return {
    ...request,
    env: { ...request.env, GENERATIVE_UI_AGENT_TOKEN: agentToken },
    config: {
      ...withAnswerRule(request.config),
      mcpServers: {
        ...request.config.mcpServers,
        "generative-ui": {
          type: "stdio",
          command: nodeCommand,
          args: ["--input-type=commonjs", "--eval", mcpProgram],
          env: {
            GENERATIVE_UI_BRIDGE_URL: bridgeUrl,
            GENERATIVE_UI_BRIDGE_TOKEN: token,
            GENERATIVE_UI_AGENT_TOKEN: agentToken,
          },
          alwaysLoad: true,
        },
      },
    },
    };
  });
  const removeSessionHook = server.before("agent.session_open", async ({ request }, context) => {
    paseo = context.paseo;
    const agentToken = request.env.GENERATIVE_UI_AGENT_TOKEN;
    if (agentToken && agentTokens.get(agentToken) !== request.agentId) {
      agentTokens.set(agentToken, request.agentId);
      saveAgentTokens(agentTokens);
    }
    // Dopo un riavvio il daemon ricostruisce la timeline dalla cronologia del provider, senza le righe dei
    // plugin: vanno rimesse. Questo hook gira PRIMA che l'agente esista, quindi un append immediato risponde
    // sempre "Unknown agent" (10 dicembre 2026: blocchi spariti da tutte le chat dopo il riavvio delle 11:04).
    // Si rimettono dopo, a sessione aperta, ritentando; mai bloccare l'apertura (fetch_agent_timeline fallirebbe).
    replayLater(request.agentId, 0);
    return request;
  });
  const removeArchiveHook = server.on("agent.archived", ({ agent }) => {
    stopWatching(agent.id);
    earlyRows.get(agent.id)?.stop();
    earlyRows.delete(agent.id);
    pendingRows.delete(agent.id);
    void removeRows(agent.id);
    for (const [agentToken, agentId] of agentTokens) if (agentId === agent.id) agentTokens.delete(agentToken);
    saveAgentTokens(agentTokens);
  });
  const removeTurnEndHook = server.on("agent.turn_ended", async ({ agent }, context) => {
    paseo = context.paseo;
    stopWatching(agent.id);
    await flushPending(agent.id);
    await moveEarlyRows(agent.id);
    if (!replayed.has(agent.id)) replayLater(agent.id, 0);
  });
  // Il client del daemon arriva solo con gli eventi: dopo un reload serve il primo evento di una chat qualsiasi.
  const removeTurnStartHook = server.on("agent.turn_started", ({ agent }, context) => {
    paseo = context.paseo;
    if (!replayed.has(agent.id)) replayLater(agent.id, 0);
  });
  return () => {
    for (const agentId of [...watchers.keys()]) stopWatching(agentId);
    for (const early of earlyRows.values()) early.stop();
    removeTurnStartHook();
    removeTurnEndHook();
    removeHook();
    removeSessionHook();
    removeArchiveHook();
    bridge.close();
  };
}
