import { Text, View } from "react-native";
import { Icon as PaseoIcon } from "@getpaseo/plugin/client/ui";
import type { MediaKind } from "../../shared/video.js";
import { space } from "../ds/tokens.js";
import { Squircle } from "../ds/squircle.js";
import { useUi, type Renderer } from "./base.js";
import { MediaActions, useMediaInfo } from "./media-actions.js";
import { formatBytes } from "./video-utils.js";

// BLOCCO File(path, caption?) (21 dicembre 2026): scheda per un file che sta sul Mac (zip, foto, audio, pdf, qualunque
// cosa), con «Scarica originale» e il salvataggio giusto per il tipo. Nella chat non viaggia il contenuto del file.

const icons: Record<MediaKind, string> = { video: "Film", photo: "Image", audio: "Music", zip: "FileArchive", file: "File" };

const FileCard = ({ path, caption }: { path: string; caption?: string }) => {
  const { theme } = useUi();
  const { info, failed, retry } = useMediaInfo(path);
  return (
    <View style={{ width: "100%", gap: space[12] }}>
      <Squircle radius={16} style={{ backgroundColor: "rgba(128,128,128,0.12)" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[12], padding: space[12] }}>
          <PaseoIcon name={icons[info?.kind ?? "file"]} size={28} color={theme.colors.foreground} />
          <View style={{ flex: 1, gap: space[4] }}>
            <Text numberOfLines={2} style={{ color: theme.colors.foreground, fontSize: 14, fontWeight: "600" }}>{info?.name ?? (failed ? "File non disponibile" : "Carico le informazioni")}</Text>
            {info ? <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>{formatBytes(info.size)}</Text> : null}
            {failed ? (
              <Text accessibilityRole="button" onPress={retry} style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>Non riesco a leggere questo file. Tocca per riprovare.</Text>
            ) : null}
          </View>
        </View>
      </Squircle>
      {caption ? <Text style={{ color: theme.colors.foreground, fontSize: 13, lineHeight: 18 }}>{caption}</Text> : null}
      {info ? <MediaActions path={path} info={info} /> : null}
    </View>
  );
};

export const FileBlock: Renderer = ({ props }) => <FileCard path={String(props.path ?? "")} caption={typeof props.caption === "string" ? props.caption : undefined} />;
