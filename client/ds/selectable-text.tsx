import type { ReactNode } from "react";
import { Platform, Text, TextInput, type AccessibilityRole, type StyleProp, type TextStyle } from "react-native";

/**
 * Testo selezionabile davvero, con maniglie e selezione parziale, per tutto ciò che non passa dal Markdown dell'app.
 * SINTOMO (3 dicembre 2026, dal telefono): pressione lunga su un paragrafo in corsivo, una didascalia o una cella =
 * bolla «Copy» che copia tutto senza evidenziare niente. Su iOS il `Text selectable` di React Native fa solo quello;
 * un `TextInput` non modificabile è una UITextView, che seleziona come il testo normale e rende toccabili gli indirizzi
 * (`dataDetectorTypes`). Su web e Android `Text selectable` seleziona già a parti.
 * shortcut: su iOS i link `[testo](url)` restano colorati ma non toccabili (gli indirizzi nudi sì); con `numberOfLines`
 * resta `Text` perché il TextInput non tronca.
 */
export function SelectableText({ style, numberOfLines, accessibilityRole, children }: { style: StyleProp<TextStyle>; numberOfLines?: number; accessibilityRole?: AccessibilityRole; children: ReactNode }) {
  if (Platform.OS === "ios" && !numberOfLines) {
    return (
      <TextInput accessibilityRole={accessibilityRole} editable={false} multiline scrollEnabled={false} dataDetectorTypes="link" style={[style, { padding: 0, paddingTop: 0, paddingBottom: 0 }]}>
        {children}
      </TextInput>
    );
  }
  return <Text selectable accessibilityRole={accessibilityRole} numberOfLines={numberOfLines} style={style}>{children}</Text>;
}
