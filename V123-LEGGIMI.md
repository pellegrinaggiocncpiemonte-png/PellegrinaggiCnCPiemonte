# V123 — Home, novità, posti e guida unica

Base: V122, con i canti della V121. Nessun aggiornamento dello script gestionale o delle API di iscrizioni, lista d'attesa, rate e bonifici.

- Home: eliminati il riquadro rate e il widget posti sovrapposti al titolo. Conservato il richiamo per scoprire le sezioni. Aggiunte le schede Posti e lista d'attesa e Versamenti e donazioni, con collegamento diretto alle rate e al calendario.
- Novità: popup centrato 3 secondi dopo il caricamento degli avvisi, posticipato se è aperta la finestra Area Riservata/menu mobile. Campanella sopra il contatore visite, anche su mobile. Mostra le tre notizie attive; una nuova notizia non ancora vista attiva l'apertura automatica. La chiusura marca le notizie come lette in quel browser. Ogni pulsante apre la relativa sezione.
- Posti: nuova pagina /posti, raggiungibile da Home, menu Pellegrinaggio, footer e popup. Riutilizza la lettura dinamica dei posti, cache, aggiornamenti periodici, modali lista d'attesa e invio del modulo originale. Non usa numeri fissi.
- Versamenti: una sola guida grafica, raggiungibile da Rate > Versamenti e donazioni e da Accedi / Login (anche col precedente link /versamenti#prima-accesso). Eliminati vecchia sezione e modal guida duplicati. Conservati cinque passaggi, dettagli, tre casi di pagamento, esempio di causale, ricevuta, prima rata, scadenze, donazioni, motivazioni, contanti, dati bancari originali, commissioni Svizzera e accesso alla web app. Rate e calendario restano nella sezione dinamica originale.

## Avvisi
Senza foglio collegato, funziona la configurazione `public/site-news.json` (Canti, Rate e calendario, Posti e lista d'attesa). Con foglio collegato, il foglio remoto è la fonte autorevole. Per una nuova installazione seguire V122-LEGGIMI.md usando lo script aggiornato presente in questa versione: inizializzaAvvisi crea tre avvisi. Se il foglio esiste già, eseguire aggiornaMenuSezioniAvvisi una volta, senza cancellare righe esistenti; aggiungere manualmente le nuove notizie dal JSON locale, usando ID univoci e le sezioni rate-pellegrinaggio e posti-lista-attesa. Non sono necessarie modifiche al foglio delle iscrizioni.

## Collaudo locale
Estrarre lo ZIP in una nuova cartella, aprirla in VS Code; `npm ci`, `npm run dev`, `npm run build`. Non sovrascrivere il sito pubblicato prima di provare Home desktop/mobile, popup, navigazione, dati bancari e lista d'attesa. Il modulo reale invia una richiesta: non inviare richieste di prova al servizio di produzione. Non è stato eseguito alcun deploy. Controlli statici e integrità archivio effettuati; build non eseguita a causa di dipendenze npm mancanti nella cache locale.
