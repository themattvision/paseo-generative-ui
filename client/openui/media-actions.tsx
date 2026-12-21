import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import { Icon as PaseoIcon } from "@getpaseo/plugin/client/ui";
import { useRpc } from "@getpaseo/plugin/client";
import { loadMediaChunk, loadMediaInfo, type MediaKind } from "../../shared/video.js";
import { getFinaleVideoV2 } from "../finale-video.js";
import { look, space } from "../ds/tokens.js";
import { useUi } from "./base.js";
import { decodeChunk, formatBytes } from "./video-utils.js";

// PULSANTI SOTTO QUALUNQUE MEDIA (21 dicembre 2026, richiesta di Matteo). In chat c'è solo la copia leggera o l'anteprima;
// «Scarica originale» porta sul telefono il file vero (a pezzi, con avanzamento e Annulla) e poi compare il salvataggio
// giusto per il tipo: «Salva video» o «Salva foto» nella libreria Foto, «Salva zip» e «Salva file» dal foglio di
// condivisione di iOS (Salva su File). Sul web e sul desktop il pulsante scarica il file con il browser.

export type MediaInfo = { size: number; chunkSize: number; chunks: number; name: string; mime: string; kind: MediaKind; key: string };

const infos = new Map<string, MediaInfo>();

/** Peso, nome e tipo del file originale (piccolo, un solo giro). */
export function useMediaInfo(path: string) {
  const rpc = useRpc(loadMediaInfo);
  const [info, setInfo] = useState<MediaInfo | undefined>(() => infos.get(path));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const known = infos.get(path);
    if (known) { setInfo(known); return; }
    let current = true;
    setFailed(false);
    rpc({ path }).then((value) => {
      infos.set(path, value);
      if (current) setInfo(value);
    }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [path, attempt]);
  return { info, failed, retry: () => setAttempt((value) => value + 1) };
}

const saveLabel: Record<MediaKind, string> = { video: "Salva video", photo: "Salva foto", audio: "Salva file", zip: "Salva zip", file: "Salva file" };

type Phase = "idle" | "downloading" | "ready";

const pill = { minHeight: 40, paddingHorizontal: space[16], borderRadius: 20, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: space[8] } as const;

export function MediaActions({ path, info }: { path: string; info: MediaInfo }) {
  const { theme } = useUi();
  const chunkRpc = useRpc(loadMediaChunk);
  const web = Platform.OS === "web";
  const candidate = web ? null : getFinaleVideoV2();
  // Finale vecchio senza i comandi di salvataggio (prima del 21 dicembre) non mostra i pulsanti: scriverebbe il file con il nome sbagliato.
  const v2 = candidate && typeof candidate.saveToPhotos === "function" ? candidate : null;
  const [localUri, setLocalUri] = useState<string | undefined>(() => preparedOriginals.get(info.key));
  const [phase, setPhase] = useState<Phase>(localUri ? "ready" : "idle");
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState<string | undefined>();
  const cancel = useRef(false);
  const fade = useRef(new Animated.Value(1)).current;
  const bar = useRef(new Animated.Value(0)).current;

  // Dissolvenza con accelerazione e decelerazione a ogni cambio di fase o di messaggio.
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 240, easing: Easing.bezier(0.42, 0, 0.58, 1), useNativeDriver: true }).start();
  }, [phase, note]);
  useEffect(() => {
    Animated.timing(bar, { toValue: progress, duration: 180, easing: Easing.bezier(0.42, 0, 0.58, 1), useNativeDriver: false }).start();
  }, [progress]);

  const readChunk = async (index: number) => (await chunkRpc({ path, index })).data;

  const download = async () => {
    if (!web && !v2) return;
    cancel.current = false;
    setNote(undefined);
    setProgress(0);
    setPhase("downloading");
    const onProgress = (done: number, total: number) => setProgress(total > 0 ? Math.round((done / total) * 100) : 0);
    try {
      if (v2) {
        const uri = await v2.prepare({ key: info.key, size: info.size, chunks: info.chunks, readChunk, onProgress, fileName: info.name, cancelled: () => cancel.current });
        preparedOriginals.set(info.key, uri);
        setLocalUri(uri);
        setPhase("ready");
      } else {
        await downloadOnWeb(info, readChunk, onProgress, () => cancel.current);
        setPhase("idle");
      }
    } catch {
      setPhase("idle");
      if (!cancel.current) setNote("Non sono riuscito a scaricare l'originale. Il collegamento con il computer si è interrotto. Controlla che il computer sia acceso e riprova.");
    }
  };

  const save = async () => {
    if (!v2 || !localUri) return;
    setNote(undefined);
    try {
      if (info.kind === "video" || info.kind === "photo") {
        const result = await v2.saveToPhotos(localUri);
        setNote(result === "saved" ? (info.kind === "video" ? "Video salvato nella libreria Foto." : "Foto salvata nella libreria Foto.") : "Non posso salvare perché manca il permesso per le Foto. Apri Impostazioni, scegli Finale e consenti l'accesso alle Foto.");
      } else {
        await v2.shareFile(localUri, info.mime);
      }
    } catch {
      setNote("Non sono riuscito a salvare il file. Riprova tra poco.");
    }
  };

  if (!web && !v2) return null;
  const textColor = { color: theme.colors.foreground, fontSize: 13, fontWeight: "600" } as const;
  const soft = { backgroundColor: "rgba(128,128,128,0.18)" } as const;
  let body: ReactNode;
  if (phase === "downloading") {
    body = (
      <View style={{ gap: space[8] }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[12] }}>
          <Text style={{ color: theme.colors.foreground, fontSize: 13 }}>{`Scarico l'originale, ${progress}%`}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Annulla lo scaricamento" hitSlop={8} onPress={() => { cancel.current = true; }} style={[pill, soft]}>
            <Text style={textColor}>Annulla</Text>
          </Pressable>
        </View>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: "rgba(128,128,128,0.3)", overflow: "hidden" }}>
          <Animated.View style={{ height: 4, backgroundColor: look.accent, width: bar.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }) }} />
        </View>
      </View>
    );
  } else if (phase === "ready") {
    body = (
      <Pressable accessibilityRole="button" accessibilityLabel={saveLabel[info.kind]} onPress={save} style={[pill, { backgroundColor: look.accent, alignSelf: "flex-start" }]}>
        <PaseoIcon name={info.kind === "video" || info.kind === "photo" ? "Download" : "Share"} size={16} color={look.onAccent} />
        <Text style={{ color: look.onAccent, fontSize: 13, fontWeight: "600" }}>{saveLabel[info.kind]}</Text>
      </Pressable>
    );
  } else {
    body = (
      <Pressable accessibilityRole="button" accessibilityLabel="Scarica originale" onPress={download} style={[pill, soft, { alignSelf: "flex-start" }]}>
        <PaseoIcon name="Download" size={16} color={theme.colors.foreground} />
        <Text style={textColor}>{`Scarica originale (${formatBytes(info.size)})`}</Text>
      </Pressable>
    );
  }
  return (
    <Animated.View style={{ gap: space[8], opacity: fade }}>
      {body}
      {note ? <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 17 }}>{note}</Text> : null}
    </Animated.View>
  );
}

// Il file scaricato resta in cache per chiave, così un secondo tocco su «Salva» non lo riscarica.
const preparedOriginals = new Map<string, string>();

async function downloadOnWeb(info: MediaInfo, readChunk: (index: number) => Promise<string>, onProgress: (done: number, total: number) => void, cancelled: () => boolean) {
  const bytes = new Uint8Array(info.size);
  for (let index = 0; index < info.chunks; index += 1) {
    if (cancelled()) throw new Error("cancelled");
    bytes.set(decodeChunk(await readChunk(index)), index * info.chunkSize);
    onProgress(index + 1, info.chunks);
  }
  // Il tsconfig non ha i tipi DOM, il runtime sì.
  const dom = globalThis as unknown as { document: { body: { appendChild(node: unknown): void; removeChild(node: unknown): void } } };
  const url = URL.createObjectURL(new Blob([bytes as unknown as string], { type: info.mime, lastModified: Date.now() }));
  const anchor = (dom.document as unknown as { createElement(tag: string): { href: string; download: string; click(): void } }).createElement("a");
  anchor.href = url;
  anchor.download = info.name;
  dom.document.body.appendChild(anchor);
  anchor.click();
  dom.document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
