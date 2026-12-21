# Catalogo Generative UI

Nota (OpenUI): `InstagramPost(images, handle?, name?, avatar?, caption?)` accetta in `images` percorsi di immagini e di video (mp4, mov, m4v, webm). Solo la slide visibile parte, in loop e muta; in basso a sinistra un pulsante volume tondo da 28 punti compare solo se il video ha audio (stato condiviso fra le slide, muto di default); le altre slide mostrano il primo fotogramma. Il plugin serve una copia leggera preparata con ffmpeg (RPC `video.poster` e `video.load`, cache in `plugin-data/generative-ui/video-cache/`, tetto 6 MiB e 60 secondi). Riproduzione su desktop e web; sul telefono fermo immagine con icona play. Dettagli in `guida-agenti.md`, sezione «Video nelle slide».

Nota (Video): `Video(path, caption?)` mostra un video con audio, barra di avanzamento e schermo intero, a qualunque durata, in copia leggera (l'originale resta sul Mac e si scarica col pulsante «Scarica originale», poi «Salva video»). `File(path, caption?)` è la scheda per qualunque file (zip, foto, audio, pdf) con gli stessi pulsanti. Il poster compare subito nel rapporto reale; al primo play il video arriva a pezzi dal plugin (`video.info` e `video.chunk`). Sul telefono serve l'ultima versione di Finale, altrimenti resta il poster con una riga che lo dice. Dettagli in `guida-agenti.md`, sezione «Video completo con Video(...)».

La spec è un solo nodo JSON. I contenitori usano `children`. Il limite è 8 livelli e 200 nodi. Il renderer mostra un messaggio discreto per i tipi futuri non ancora supportati.

## stack

Dispone i figli in verticale o orizzontale. `gap` usa soltanto 4, 8, 12, 16, 24, 32, 48, 64 o 96. `align` è `start`, `center`, `end` o `stretch`.

```json
{"type":"stack","direction":"vertical","gap":12,"children":[{"type":"text","text":"Ciao"}]}
```

## text

Testo con `variant`: `title`, `heading`, `body`, `caption` o `mono`.

```json
{"type":"text","variant":"heading","text":"Il piano è pronto"}
```

## card

Raggruppa contenuto con `title` facoltativo e `tone` `default` o `accent`.

```json
{"type":"card","title":"Riepilogo","tone":"accent","children":[{"type":"text","text":"Tre attività"}]}
```

## stat

Valore sintetico. `delta` e `trend` (`up`, `down`, `flat`) sono facoltativi.

```json
{"type":"stat","label":"Completati","value":"24","delta":"+12%","trend":"up"}
```

## callout

Avviso con `tone` `info`, `success`, `warning` o `danger`, sempre con `title` e `text`.

```json
{"type":"callout","tone":"warning","title":"Controlla prima","text":"Rivedi i dati."}
```

## list

Elenco di `items`, ciascuno con `title`, `description` facoltativa, `icon` facoltativa e `status` `complete`, `pending` o `attention`. Il segno di stato è nero con glifo giallo.

```json
{"type":"list","items":[{"title":"Spec validata","status":"complete"}]}
```

## badge

Piccola pill con `label`. È sempre in inchiostro scuro, mai gialla piena.

```json
{"type":"badge","label":"In corso"}
```

## button

Bottone con `label`, `variant` `primary`, `secondary` o `ghost`, `action` e `disabled`. `action.id` è obbligatorio, `payload` è un oggetto facoltativo. In questa fase l'azione viene solo registrata localmente.

```json
{"type":"button","label":"Continua","variant":"primary","action":{"id":"continue","payload":{"step":2}},"disabled":false}
```

## divider

Separatore visivo senza proprietà.

```json
{"type":"divider"}
```

## progress

Avanzamento da 0 a 100, con `label` facoltativa.

```json
{"type":"progress","label":"Avanzamento","value":68}
```

## table

Tabella con massimo 50 righe e 12 colonne. In compatto ogni riga diventa una card con etichetta e valore, quindi non nasconde mai lo scorrimento orizzontale.

```json
{"type":"table","columns":[{"key":"nome","label":"Nome"},{"key":"stato","label":"Stato","align":"end"}],"rows":[{"nome":"Spec","stato":"Pronta"}]}
```

## chart

Grafico `bar` o `line`, con una o quattro serie e fino a 100 valori per serie. È disegnato con primitive View per funzionare senza SVG. Il primo tratto è in inchiostro con un micro accento giallo, gli altri sono neutri. Il donut non fa parte del catalogo perché senza SVG non resta pulito e coerente su tutte le piattaforme.

```json
{"type":"chart","kind":"bar","series":[{"label":"Uso","values":[12,18,9]}]}
```

## form e campi

Un form contiene campi e un submit. I tipi disponibili sono `input` (`text`, `number`, `multiline`), `select`, `multiselect`, `switch`, `slider` e `radio`. I select e radio sono card selezionabili, non menu di sistema; i campi obbligatori mostrano il messaggio italiano sotto il campo. Il submit registra l'azione con `payload.values` e l'`agentId` della timeline.

```json
{"type":"form","id":"nuovo-task","children":[{"type":"input","name":"titolo","label":"Titolo","required":true},{"type":"select","name":"priorita","label":"Priorità","options":[{"label":"Normale","value":"normal"},{"label":"Alta","value":"high"}]},{"type":"slider","name":"durata","label":"Durata","min":5,"max":60,"step":5,"initialValue":30}],"submit":{"label":"Invia","action":{"id":"create-task"}}}
```

## icon

Nota (Icon): `Icon(name, size?)` disegna l'icona con il nome Lucide (kebab, es. `check`, `map-pin`). Le icone sono Phosphor peso Bold, SVG inline in `client/openui/bold-icons.generated.ts`; un nome senza equivalente ricade sulla Lucide dell'host. Il colore è quello del tema del plugin. Per aggiungerne una: `npm run icons` dopo aver aggiunto la riga in `scripts/generate-bold-icons.ts`.

## Note di rendering

Il catalogo usa i token semantici del tema Paseo. Su iOS i contenitori usano `borderCurve: "continuous"`; sul web `figma-squircle` calcola dopo il layout un percorso con smoothing 1 e lo applica con `clipPath: path(...)`. Il bordo è un layer separato e clippato, per evitare che venga tagliato dal clip.
# Azioni e HTML

Ogni `button` e il submit di un `form` inviano all'agente un messaggio compatto: `[Azione UI] id=<azione> riga=<riga> titolo=<titolo> valori=<JSON>`. L'azione usa `once: true` per impostazione predefinita: dopo l'invio il controllo mostra `Inviato` e resta disabilitato. Con `once: false` può essere inviato di nuovo. Un aggiornamento della stessa riga dal bridge ricrea il controllo.

`html` visualizza HTML o SVG statico isolato. Accetta `{ type: "html", html: "...", height?: 320 }`, con HTML fino a 48 KiB e altezza da 1 a 640, predefinita 320. Script, handler `on*`, URL `javascript:` e risorse remote vengono eliminati. Nel client web il contenuto è un `blob:` in `DocumentFrame`; nel client mobile viene mostrato un avviso, perché questo runtime non espone una scrittura locale sicura per ottenere il richiesto URL `file:`.

Nota (ItemCard): `ItemCard(name, value?, description?, image?, meta?, badge?, badgeColor?, url?)` è la scheda di un elemento (app, prodotto, servizio, concorrente): immagine quadrata 64 con angoli squircle (senza immagine, l'iniziale su un riquadro tenue), nome 16 px semibold (con `url` è un link), valore 18 px, meta 13 px, badge e descrizione 15 px. Le schede consecutive in una `Col` sono separate da un filetto (`insertItemDividers` in `client/openui/row-layout.ts`).

Nota (Source): `Source(label, url, more?)` è una pillola piccola con la favicon del dominio (14 px) e l'etichetta; `more` aggiunge «+N». Sta dentro una frase: `Text(["testo ", Source(...), " altro"])`. Tocco apre il link.

Nota (BarList): `BarList(items, format?, currency?, caption?)`, con `items` = `{label, value, highlight?}`: una barra per voce proporzionale al massimo, che cresce all'ingresso in circa 500 ms con curva che rallenta. La voce `highlight` è verde, le altre grigie. `format` è number, currency (EUR di default, formato italiano) o percent.

Nota (Highlight): `Highlight(title, [children], icon?, tone?)` è il riquadro «In breve» con sfondo tenue del tono (success, info, warning, purple). Va usato al massimo una volta per risposta, per il punto chiave.

Nota (Simulator): `Simulator(title, inputs, formula, resultLabel, format?, currency?, caption?, outputs?)`, con `inputs` = `{name, label, min, max, step?, value, format?}`: uno slider per input, nello stile dello Slider (passi −/+, etichetta a sinistra, valore a destra). `formula` usa i `name` come variabili e accetta solo numeri, `+ - * / % ^`, parentesi, meno unario e min, max, round, floor, ceil, abs; qualunque altra cosa (variabile sconosciuta, divisione per zero) mostra «—». Il valutatore è in `client/openui/formula.ts`, senza eval. Il risultato grande (28 px, peso 700) scorre in circa 250 ms quando si muove uno slider. `outputs` sono righe secondarie `{label, formula, format?}`.
