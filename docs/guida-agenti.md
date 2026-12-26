# Guida per gli agenti: strumento show_ui

Ogni agente avviato in Paseo con il plugin attivo ha lo strumento MCP `show_ui` (server `generative-ui`). Inserisce nella chat un blocco di interfaccia al posto di una risposta solo testuale.

## Quando usarlo

SEMPRE, per la risposta finale alla persona (Matteo, 22 dicembre 2026, «deve sempre e solo rispondere con la Intelligence UI, quella è la risposta»). Tutto sta dentro il blocco, poi si chiude con UNA frase breve sull'esito, che serve alle notifiche. Paseo Finale nasconde quella frase e le note intermedie a turno finito (restano aprendo la riga del lavoro), salvo testi oltre 400 caratteri, domande e link che nel blocco non ci sono. La regola sta in `shared/answer-rule.ts`.

Come scegliere la forma:
- confronti e dati: tabella o grafico invece di elenchi lunghi;
- scelte o input dell'utente: form, select, slider, bottoni invece di domande a ruota;
- stati e riepiloghi: stat, progress, list con stati, callout per avvisi;
- diagrammi o infografiche statiche: componente `html` (solo HTML/SVG, niente script).

Solo testo quando la risposta va a un altro agente o a un programma, quando la persona chiede testo o codice grezzo, o quando `show_ui` non c'è.

## Come chiamarlo

PREFERISCI `show_ui({ title?, openui, id? })` (dal 9 novembre 2026): `openui` è testo OpenUI Lang, il linguaggio di thesysdev, con root = Col(...) e i componenti elencati nella descrizione dello strumento (lista completa e sintassi in `openui-prompt.md`, generata dal codice). Il validatore risponde con la riga sbagliata in italiano: correggi e riprova. Il vecchio `show_ui({ title?, spec, id? })` resta valido per i blocchi già esistenti e per l'`html`. `spec` è un solo nodo JSON del catalogo (vedi `catalogo.md`): limiti 8 livelli, 200 nodi, 64 KiB. Con lo stesso `id` aggiorni il blocco invece di crearne uno nuovo (utile per avanzamenti). Dal 6 novembre 2026 il blocco non compare subito: il plugin lo accoda e lo aggiunge a fine turno, dopo la tua risposta finale, così sul telefono non resta nascosto nel gruppo degli strumenti. Quindi la risposta finale deve essere una riga di raccordo ("ecco il riepilogo qui sotto"), non descrivere il contenuto del blocco.

## Mostrare un controllo mentre lavori

Se serve un pulsante prima che il turno finisca, scrivi il blocco dentro un messaggio visibile dell’agente. Chiudi la riga di backtick prima di continuare con gli strumenti.

~~~markdown
Il pulsante è pronto.

```openui
root = Col([Button("Apri l’anteprima", @OpenUrl("https://example.com"))])
```
~~~

Il client rende il blocco appena riceve la chiusura. Per i file locali, i video, l’audio e gli aggiornamenti di una riga tramite `id` usa `show_ui`.

## Nuovi componenti

- `Feedback(["Prima frase", "Seconda frase"], "Rivedi la bozza")` lascia modificare le frasi e aggiungere note. Tutto parte in un solo messaggio quando la persona preme «Invia feedback».
- `FlowDiagram([{label: "Piano", detail: "Scrivi la bozza"}, {label: "Verifica"}])` mostra i passaggi in ordine e apre i dettagli al tocco.
- `WeightedComparison([{label: "Rapidità", weight: 5}], [{label: "Opzione A", scores: [8]}, {label: "Opzione B", scores: [6]}])` ricalcola i punteggi al cambio di un peso. Metti i punteggi nello stesso ordine dei criteri, da 0 a 10.

## Risposte dell'utente

Bottoni e form ti arrivano come messaggio: `[Azione UI] id=<azione> riga=<riga> titolo=<titolo> valori=<JSON>`. Rispondi all'azione senza chiedere di nuovo gli stessi dati. Per default un controllo si può usare una volta (`once: true`); `once: false` per azioni ripetibili.

## Far ascoltare un file nella chat

Il lettore suona dentro la chat ovunque, anche nell’app Paseo del telefono (dal 26 dicembre 2026): mai una pagina web, un link o un `Video` al suo posto. Usa `root = Col([Audio("/percorso/assoluto/registrazione.wav", "Registrazione originale")])`. Usa un file sul computer che esegue il daemon. Più suoni da confrontare = un `Audio` per riga, ognuno con la sua etichetta: quando ne parte uno l’altro si ferma. Chi legge avvia l’audio con il tasto play.

Il plugin riproduce i piccoli WAV PCM come sono. Con FFmpeg converte gli altri formati leggibili, come MP3, M4A, AAC, FLAC, OGG e Opus. Per registrazioni lunghe riproduce i primi due minuti e lo indica accanto al player. Il file viene letto al momento dell’ascolto. Su Finale iPhone il lettore è nativo (play, barra, tempi). Sull’app Paseo originale del telefono il blocco invita ad aprire la stessa chat su desktop.

## GIF e brevi video con Image

`Image("/percorso/demo.gif")` e `Image("/percorso/demo.mp4")` funzionano su ogni dispositivo, telefono compreso: il plugin le trasforma in una GIF animata leggera (primi 6 secondi, senza audio, sotto 170 KiB). Per dimostrazioni di pochi secondi usa questo; per un video intero con audio usa InstagramPost o un link Scambio.

## Video completo con Video(...)

`Video("/percorso/demo.mp4", "didascalia")` mostra il video con audio, barra di avanzamento e schermo intero, di qualunque durata. In chat arriva una copia leggera preparata sul Mac (non l'originale); sotto il video ci sono i pulsanti «Scarica originale» e poi «Salva video» nella libreria Foto. Usalo per registrazioni lunghe o quando serve il sonoro. Per consegnare uno zip o un altro file usa `File("/percorso/file.zip", "didascalia")`, che mostra nome e peso e gli stessi pulsanti («Salva zip» o «Salva file»). Il poster compare subito nel rapporto reale; il video arriva al primo tocco su play (su desktop e web il browser lo riproduce, sul telefono lo prepara l'app Finale con l'ultima versione). Se il telefono ha una versione vecchia di Finale, o l'app Paseo normale, resta il poster con la scritta che serve l'ultima versione di Finale.

Per dimostrazioni brevi senza attese va bene `Image` con un mp4: diventa una GIF animata leggera, senza audio, che parte da sola. Scegli `Image` per uno o due secondi di gesto e `Video` per tutto il resto.

## Video nelle slide di un carosello Instagram

`InstagramPost` accetta anche video nello stesso elenco `images`: `InstagramPost(["/percorso/01.png", "/percorso/02.mp4", "/percorso/03.mp4", "/percorso/07.png"], "themattvision")`. Il percorso è assoluto, sul computer che esegue il daemon, con estensione mp4, mov, m4v o webm (un URL https a un video vale solo su desktop e web). Si mescolano liberamente con le immagini, nell'ordine delle slide.

Come si comporta (come su Instagram):
- parte e va in loop solo la slide che si sta guardando, muta; le altre mostrano il primo fotogramma e il cambio è immediato quando si scorre;
- in basso a sinistra c'è un pulsante volume piccolo (tondo, 28 punti), mostrato solo se il video ha una traccia audio: un tocco accende il suono e resta acceso passando da un video all'altro; un tocco sul video lo mette in pausa;
- nella scheda Grid i video hanno il primo fotogramma con una piccola icona play.

Limiti e trasporto:
- il plugin non manda l'originale: con ffmpeg (encoder hardware del Mac) prepara una copia leggera, 540 px di larghezza, circa 0,8 Mbit/s, massimo 60 secondi, e la tiene in cache in `~/.paseo/plugin-data/generative-ui/video-cache/`; l'originale resta com'è. Un mp4 da 28 MB diventa di pochi MB. Se anche alla qualità minima supera 6 MiB la slide resta un fermo immagine con l'icona play;
- la prima apertura di un video nuovo richiede qualche secondo di codifica (poi è in cache);
- riproduzione solo su Paseo desktop e web (elemento video del browser). L'app nativa del telefono non offre ai plugin un riproduttore video: lì la slide è il primo fotogramma con l'icona play e la scritta «Video: plays on desktop». Se Matteo guarda dal telefono avvisalo e, se serve, dagli il file con Scambio AI;
- la riga della chat porta solo i percorsi, quindi i file devono restare dov'erano (meglio in `Da conservare/`).

## Aprire un'anteprima a schermo intero (Finale iPhone)

Un'anteprima si mostra con un bottone, mai da sola: `Button("Apri l'anteprima", @OpenUrl("paseo-preview:///percorso/assoluto/pagina.html"), "solid")`. Su Finale iPhone si apre la WebView nativa dell'app a tutto schermo (pulsante di chiusura in alto a destra); un URL `https` nello stesso bottone apre la stessa WebView invece di Safari. Regole per il file:
- la pagina è HTML autonomo (stili e script inline, niente rete, font o immagini remoti: la sandbox li blocca);
- sta DENTRO la cartella del progetto della chat (l'iPhone legge il file dal daemon): per i file di prova usa `.dev/esempi/` nella radice del progetto;
- il percorso è quello assoluto sul Mac, dopo `paseo-preview://` (quindi tre barre in tutto).
Dal computer lo stesso bottone non apre ancora nulla (resta da fare): se non sei sicuro del client, cita anche il percorso del file nel testo.

## Codici da copiare con un tap

Ogni codice di verifica, 2FA, reset o invito, e ogni stringa che l'utente deve incollare altrove, si mostra con un blocco `Code` più `CopyButton(etichetta, testo, variante?, icona?, block?)`, per esempio `CopyButton("Copia il codice", "981348", "solid", "copy", true)`. Non esiste nessuna azione `@CopyToClipboard`: la libreria risponde «Unknown function».

## Persone e contatti, sempre con la scheda contatto

Quando mostri, proponi o nomini una persona (contatto WhatsApp o rubrica, destinatario di un messaggio, autore, collega, cliente) parti SEMPRE da `ContactCard`, mai da testo semplice, da una riga di tabella o da una Card costruita a mano (decisione di Matteo del 20 dicembre 2026):
- `ContactCard(name, phone, photo, status, detail, statusColor)`: rettangolo orizzontale con bordo, foto quadrata a sinistra, testi subito accanto, nome che si rimpicciolisce da solo se è lungo.
- `photo` è il percorso di un file immagine sul computer: per un contatto WhatsApp chiama il tool MCP `get_profile_picture(jid)` e passa il percorso salvato (se la persona non ha foto, ometti `photo` e compare l'iniziale).
- Per un personaggio pubblico noto senza foto locale (autore, fondatore, scienziato) passa `photoSearch` con nome e cognome: il plugin cerca la foto su Wikipedia, e `detail` può essere una breve descrizione fino a tre righe. Mai `photoSearch` per i contatti privati. Per le persone non usare `SearchImage` da solo.
- NON mostrare etichette di stato come «Chat già avviata» (Matteo: come informazione non serve): lascia `status` vuoto. `detail` è una riga sola, `Ultimo messaggio, 20 dic, tuo` (l'ultimo messaggio l'ha scritto Matteo) oppure `Ultimo messaggio, 18 dic, suo` (l'ha scritto l'altra persona); se non c'è storico, ometti `detail`.
- I pulsanti stanno FUORI e sotto la scheda: `Grid([Button, Button], 2, 0, 8)` con «Sì, è <nome>» (solid) e «Altro contatto» (soft).
- Se non sei sicuro di chi sia la persona, una scheda per ogni candidato con la sua coppia di pulsanti, e aspetta la scelta prima di agire. Prima di scrivere a una terza persona mostra sempre la scheda e aspetta il clic.

## Più voci = schema, ma tutto ciò che conta si vede (regole di Matteo del 21 dicembre 2026)

SINTOMO 1: alla domanda «quanto regala ogni servizio?» la risposta era un blocco di sei frasi lunghe; Matteo: «devi essere schematico e semplice, non pappardelle di testo».
SINTOMO 2 (stesso giorno, schermata «Uscite di oggi»): righe con solo titolo e badge e sotto un «Leggi altro» per ognuna, con la sostanza nascosta dentro; Matteo: «non si capisce niente, devo toccare per guardare le informazioni, ma sono poche, non ha senso nasconderle, guarda come fa GPT». Modello di riferimento, le schede di ChatGPT: titolo, valore chiave e una riga che spiega, tutto già visibile; i dettagli lunghi stanno altrove.

Come si costruisce:
- in cima UNA riga di `Text` con il verdetto (al massimo 12 parole);
- una riga per voce, UN solo `Row([Icon("check"), Title("AssemblyAI", "sm"), Caption("Crediti una tantum, non si rinnovano."), Badge("185 ore", "success")])`: la `Caption` sta DENTRO la Row (così si allinea sotto il titolo, non sotto l'icona), è VISIBILE, di una o due righe corte, e dice il fatto (cosa è successo, cosa resta, cosa fare); niente `Spacer`, il badge compare subito dopo il titolo (mai lontano a destra: SINTOMO 21 dicembre 2026, «pillola lontanissima da ciò a cui si riferisce»);
- il plugin dispone da solo la riga: icona a sinistra, testo che va a capo con il rientro sotto il testo, badge a destra; niente Card né box per ogni voce;
- se le informazioni sono poche, si mostrano TUTTE: niente `Collapsible`;
- `Collapsible("Leggi altro", "Chiudi", [...])` solo per materiale secondario e lungo (fonti, il perché esteso, dettagli tecnici, oltre circa due righe), uno solo per tutto il blocco oppure sotto la voce che ne ha davvero bisogno; mai per una frase corta, mai un pulsante per ogni riga per abitudine, mai una riga il cui significato esiste solo dentro il pulsante;
- fuori da un `Collapsible` nessun `Text` oltre circa 120 caratteri o due righe corte: se stai per scriverne di più, fai righe;
- la riga finale in chat dice solo che il blocco è sotto, non lo ripete.

Esempio (limiti di tre servizi):

~~~markdown
root = Col([verdetto, r1, r2, r3])
verdetto = Text("Speechmatics è cambiato, gli altri confermati.")
r1 = Row([Icon("clock", 18), Title("Speechmatics", "sm"), Caption("Il piano gratis si rinnova ogni mese. Altre fonti dicono 40 o 8 ore."), Badge("50 ore al mese", "warning")])
r2 = Row([Icon("clock", 18), Title("Groq", "sm"), Caption("Massimo 2 ore all'ora, 25 MB per file, 20 richieste al minuto."), Badge("8 ore al giorno", "success")])
r3 = Row([Icon("clock", 18), Title("AssemblyAI", "sm"), Caption("Crediti una tantum, non si rinnovano."), Badge("185 ore", "success")])
~~~

## Regole di aspetto

Il plugin applica da solo squircle, colori e spaziature di Matteo. Tu limiti il contenuto:
- testi in italiano, brevi, senza trattini come connettori e senza grassetto o asterischi;
- un solo accento per blocco, niente decorazioni inutili;
- pensa al mobile: poche colonne di tabella, etichette corte, un campo per riga nei form;
- i colori dicono il vero: verde = sì, fatto, funziona; rosso = no, non si può, errore; arancio = attenzione o in parte; il resto `neutral` o `info`. Icona, Badge e testo della stessa riga devono concordare (spunta con `success`, X con `danger`). Durate, numeri e passi a mano sono neutri;
- nell'`html` non servono stili di colore: usa i token che il plugin inietta.
