# V122 — Home, guida pre-login, novità

Base: V121 Canti 24. Nessuna modifica al database, alle API esistenti, alle regole dei bonifici, ai canti, alla lista d'attesa o al link della web app. Il widget rimane montato durante lo scroll (aggiornamenti, posizione trascinata, modali e form invariati); si nasconde dopo 80 px e ritorna in alto. Il link rate usa la sezione dinamica esistente. Dopo Accedi / Login si apre /versamenti#prima-accesso; tutti i testi originali sono ancora presenti sotto e mediante i pulsanti guida completa e informazioni originali. L'accesso finale utilizza lo stesso URL.

## Avvisi: funzionamento immediato
Il file `public/site-news.json` contiene l'avviso Canti. Il popup appare una sola volta per ID e browser (localStorage); la campanella permette di rileggerlo. Un nuovo ID riapre il popup. Le novità tecniche non vanno inserite. Le date DAL e AL sono facoltative. Se il foglio remoto risponde con un elenco vuoto, non appare nulla. Se il foglio non è collegato o non risponde, si usa il JSON locale: per evitare un avviso locale obsoleto, impostarne la scadenza quando necessario.

## Collegare Google Sheet (una sola volta)
1. Creare un nuovo Google Sheet separato, ad esempio “Avvisi sito pubblico”. Non usare il file con dati personali dei partecipanti.
2. Estensioni > Apps Script. Incollare esclusivamente il file `google-apps-script/avvisi-sito-pubblico/AvvisiSitoPubblico.gs` in questo nuovo progetto, salvare ed eseguire `inizializzaAvvisi`, autorizzando il nuovo progetto. Crea la scheda AVVISI_SITO_PUBBLICO con esempio, caselle e menu sezione.
3. Distribuisci > Nuova distribuzione > App web: esegui come proprietario, accesso Chiunque. Copiare l'URL `/exec`. Il solo endpoint pubblico restituisce gli avvisi attivi, non i dati del gestionale.
4. In Vercel > Settings > Environment Variables inserire `SITE_NEWS_URL` con tale URL (Production e Preview se necessario), poi effettuare un nuovo deploy. Da quel momento modificare solo il foglio. Nuovo ID univoco a ogni nuova comunicazione; deselezionare ATTIVO per rimuoverla. Nessun nuovo deploy per gli aggiornamenti degli avvisi.
5. Verifica: aprire `/api/site-news` sul sito: deve risultare `ok:true`; pubblicare un avviso di prova con un ID diverso, quindi disattivarlo.

## Test locale e pubblicazione
`npm ci`, `npm run dev`, `npm run build`. Caricare i file nel repository corrente solo dopo il collaudo. Non serve cambiare le variabili o lo script del gestionale.

Verifica effettuata in questa sessione: parsing TypeScript/TSX, sintassi endpoint JS, confronto file rispetto a V121, integrità ZIP. Non è stato possibile installare le dipendenze in modalità offline; build completa e chiamate reali al foglio non collaudate. Nessun deploy effettuato.
