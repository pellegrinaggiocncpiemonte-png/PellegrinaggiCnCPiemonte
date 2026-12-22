export type SitePage =
  | 'home'
  | 'pellegrinaggio'
  | 'documenti'
  | 'area-riservata'
  | 'app'
  | 'video'
  | 'canti'
  | 'versamenti'
  | 'posti'
  | 'centro-vocazionale'
  | 'centro-vocazionale-admin';

export const PAGE_PATHS: Record<SitePage, string> = {
  home: '/',
  pellegrinaggio: '/pellegrinaggio',
  documenti: '/documenti',
  'area-riservata': '/area-riservata',
  app: '/app',
  video: '/video',
  canti: '/canti',
  versamenti: '/versamenti',
  posti: '/posti',
  'centro-vocazionale': '/centro-vocazionale',
  'centro-vocazionale-admin': '/centro-vocazionale/admin',
};

export const SECTION_PAGE: Record<string, SitePage> = {
  home: 'home',
  'giorni-alla-partenza': 'home',
  'gmg-2027-iscrizione': 'pellegrinaggio',
  'rate-pellegrinaggio': 'versamenti',
  'invito-santo-padre': 'pellegrinaggio',
  'wyd-seul': 'pellegrinaggio',
  'incontro-vocazionale': 'pellegrinaggio',
  'luogo-veglia': 'pellegrinaggio',
  passaporti: 'documenti',
  'visti-passaporti': 'documenti',
  'area-riservata': 'area-riservata',
  'reserved-area-actions': 'area-riservata',
  'reserved-area-entry': 'area-riservata',
  'installa-app': 'app',
  'sezione-video': 'video',
  'canti-in-coreano': 'canti',
  donazioni: 'versamenti',
  'prima-accesso': 'versamenti',
  'home-sezioni': 'home',
  'posti-lista-attesa': 'posti',
  'centro-vocazionale': 'centro-vocazionale',
  'centro-vocazionale-admin': 'centro-vocazionale-admin',
};

export const PAGE_META: Record<Exclude<SitePage, 'home'>, { eyebrow: string; title: string; intro: string }> = {
  'centro-vocazionale': { eyebrow: 'Cammino Neocatecumenale · Piemonte e Svizzera', title: 'Centro Vocazionale Femminile', intro: 'Calendario degli incontri, visite e pellegrinaggi del Centro.' },
  'centro-vocazionale-admin': { eyebrow: 'Centro Vocazionale Femminile', title: 'Amministrazione', intro: 'Gestione riservata del Centro.' },
  pellegrinaggio: {
    eyebrow: 'Korea 2027 · Piemonte e Svizzera',
    title: 'Pellegrinaggio vocazionale',
    intro: 'Iscrizione del gruppo, programma della GMG di Seoul e incontro vocazionale del Cammino Neocatecumenale.',
  },
  documenti: {
    eyebrow: 'Prima della partenza',
    title: 'Passaporti e visti',
    intro: 'Le informazioni da leggere con attenzione per preparare i documenti di viaggio senza arrivare a ridosso della partenza.',
  },
  'area-riservata': {
    eyebrow: 'Accesso personale',
    title: 'Area Riservata',
    intro: 'Profilo, iscrizione al pellegrinaggio, documenti e versamenti: qui trovi il percorso corretto per completare tutto.',
  },
  app: {
    eyebrow: 'Sempre sul cellulare',
    title: 'Installa la web app',
    intro: 'Aggiungi l’Area Riservata alla schermata Home e attiva le notifiche per ricevere le comunicazioni importanti.',
  },
  video: {
    eyebrow: 'Korea 2027',
    title: 'Video',
    intro: 'Inviti, testimonianze e contenuti utili per conoscere e preparare il pellegrinaggio.',
  },
  canti: {
    eyebrow: 'Preparazione',
    title: 'Canti del pellegrinaggio',
    intro: 'Audio, testi, accordi e video karaoke raccolti in un’unica pagina ordinata e facile da consultare.',
  },
  posti: {
    eyebrow: 'Korea 2027 · Piemonte e Svizzera',
    title: 'Posti e lista d’attesa',
    intro: 'Consulta la disponibilità e le modalità per richiedere l’inserimento in lista d’attesa.',
  },
  versamenti: {
    eyebrow: 'Quote e scadenze',
    title: 'Rate',
    intro: 'Consulta i versamenti e il rateizzo del pellegrinaggio: dati bancari, procedura bonifici, scadenze e importi pubblicati.',
  },
};

export function getSitePageFromPath(pathname = window.location.pathname): SitePage {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const entry = (Object.entries(PAGE_PATHS) as Array<[SitePage, string]>).find(([, path]) => path === normalized);
  return entry?.[0] ?? 'home';
}

// Accetta solo ancore appartenenti alla pagina indicata dal percorso.
// La radice del sito non deve mai mostrare sezioni di altre pagine.
export function getSiteRoute() {
  const page = getSitePageFromPath();
  const hash = window.location.hash.slice(1);
  const sectionId = SECTION_PAGE[hash] === page ? hash : '';
  return { page, sectionId };
}

export function navigateToSection(sectionId: string, options?: { replace?: boolean; smooth?: boolean }) {
  const page = SECTION_PAGE[sectionId] ?? 'home';
  const path = PAGE_PATHS[page];
  // Il Centro usa una pagina separata: nessun widget Korea o chat nei moduli CVF.
  if (page === 'centro-vocazionale' || page === 'centro-vocazionale-admin') { window.location.assign(path); return; }
  const url = sectionId === 'home' ? path : `${path}#${sectionId}`;
  if (options?.replace) window.history.replaceState({}, '', url);
  else window.history.pushState({}, '', url);
  // Un solo gestore dello scorrimento (App), dopo il render della pagina.
  window.dispatchEvent(new CustomEvent('site-route-change', { detail: { page, sectionId, smooth: options?.smooth } }));
}
