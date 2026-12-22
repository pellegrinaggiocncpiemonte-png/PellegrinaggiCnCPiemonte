import Navigation from './components/Navigation';
import FooterCredit from './components/FooterCredit';
import SiteNews from './components/SiteNews';
import { AlertCircle, ArrowRight, Bell, CalendarDays, UsersRound, CheckCircle2, ChevronDown, ChevronRight, Clock3, ExternalLink, FileCheck2, FileText, HeartHandshake, KeyRound, Landmark, Loader2, Play, Search, Smartphone, UploadCloud, UserRound, X } from 'lucide-react';
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import FlipCountdown from './components/FlipCountdown';
import { SITE_CONFIG } from './config/siteConfig';
import { RESERVED_AREA_GUIDE_ITEMS, RESERVED_AREA_GUIDE_TITLE } from './config/reservedAreaGuide';
import VisitCounterBadge from './components/VisitCounterBadge';
import FloatingAssistance from './components/FloatingAssistance';
import SiteMotion from './components/SiteMotion';
import PageIntro from './components/PageIntro';
import { getSiteRoute, navigateToSection } from './config/sitePages';

type KoreanSong = {
  id: number;
  titleIt: string;
  titleKr: string;
  note?: string;
  videoSrc?: string;
  sheetSrc?: string;
};

type TutorialViewer = {
  type: 'video' | 'pdf';
  title: string;
  src: string;
};

const getGoogleDrivePreviewUrl = (url: string) => {
  const match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  return match ? `https://drive.google.com/file/d/${match[1]}/preview` : url;
};



type SeoulAvailability = {
  ok?: boolean;
  ratePlan?: SeoulRatesPayload;
  totalePosti?: number;
  postiRimanenti?: number;
  blocco?: boolean;
  avviso?: boolean;
  limiteCategoriaRaggiunto?: boolean;
  messaggio?: string;
  refreshSecondi?: number;
};

const SEOUL_AVAILABILITY_URL = 'https://script.google.com/macros/s/AKfycbz2py2LldK05Lm9jVmnDfQuKUFViwY_pxfiYnCcVyaseKgejBPyqEtf4mBP3xNqo7Rv/exec';
const SEOUL_AVAILABILITY_PROXY_URL = '/api/seoul-availability';
const SEOUL_WAITLIST_REQUEST_URL = '/api/waitlist-request';

type PublicWaitlistRequestResult = {
  ok?: boolean;
  success?: boolean;
  alreadyExists?: boolean;
  codiceRichiesta?: string;
  dataRichiesta?: string;
  emailSent?: boolean;
  emailError?: string;
  message?: string;
};

type PublicWaitlistFormState = {
  cognome: string;
  nome: string;
  email: string;
  tipoRichiesta: 'SINGOLO' | 'COPPIA';
  coniugeCognome: string;
  coniugeNome: string;
  note: string;
  website: string;
};

const EMPTY_PUBLIC_WAITLIST_FORM: PublicWaitlistFormState = {
  cognome: '',
  nome: '',
  email: '',
  tipoRichiesta: 'SINGOLO',
  coniugeCognome: '',
  coniugeNome: '',
  note: '',
  website: '',
};


const KOREA_RATE_CALENDAR_ID = '3db8f997d6faad49c19e0428127660210a62d012477ec682d99c3d114334f680@group.calendar.google.com';
const KOREA_RATE_CALENDAR_APPLE_URL = 'webcal://calendar.google.com/calendar/ical/3db8f997d6faad49c19e0428127660210a62d012477ec682d99c3d114334f680%40group.calendar.google.com/public/basic.ics';
const KOREA_RATE_CALENDAR_GOOGLE_URL = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(KOREA_RATE_CALENDAR_ID)}`;

type PublicInstallment = {
  numero: number;
  titolo: string;
  descrizione?: string;
  scadenza: string;
  importo: number;
  definita: boolean;
};

type SeoulRatesPayload = {
  ok?: boolean;
  pellegrinaggioId?: string;
  descrizione?: string;
  installments?: PublicInstallment[];
  totalDefined?: number;
  definedCount?: number;
  undefinedCount?: number;
  totalCount?: number;
  ultimoAggiornamento?: string;
  message?: string;
};

const SEOUL_RATES_PROXY_URL = '/api/seoul-rates';
const SEOUL_RATES_CACHE_KEY = 'seoul-rates:last-valid-v1';

const formatEuro = (value: number) => new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(value);

const parseItalianRateDate = (value: string) => {
  const match = String(value || '').trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  date.setHours(0, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
};

const isValidSeoulRates = (payload: SeoulRatesPayload | null | undefined) => Boolean(
  payload?.ok && Array.isArray(payload.installments)
);

const readCachedSeoulRates = (): SeoulRatesPayload | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SEOUL_RATES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeoulRatesPayload;
    return isValidSeoulRates(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const saveCachedSeoulRates = (payload: SeoulRatesPayload) => {
  try {
    window.localStorage.setItem(SEOUL_RATES_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Cache non indispensabile: il sito continua a usare il dato corrente.
  }
};

const SEOUL_AVAILABILITY_CACHE_KEY = 'seoul-availability:last-valid-v1';

const isValidSeoulAvailability = (payload: SeoulAvailability | null | undefined) => Boolean(
  payload?.ok &&
  Number.isFinite(Number(payload.totalePosti)) &&
  Number.isFinite(Number(payload.postiRimanenti))
);

const readCachedSeoulAvailability = (): SeoulAvailability | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SEOUL_AVAILABILITY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeoulAvailability;
    return isValidSeoulAvailability(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const saveCachedSeoulAvailability = (payload: SeoulAvailability) => {
  try {
    window.localStorage.setItem(SEOUL_AVAILABILITY_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Il dato resta comunque disponibile nella sessione corrente.
  }
};

const SEOUL_REGISTRATION_DEADLINE = new Date('2026-10-30T23:59:00+01:00').getTime();

const getSeoulRegistrationRemainingMs = () => Math.max(0, SEOUL_REGISTRATION_DEADLINE - Date.now());

const formatSeoulCountdown = (ms: number, mode: 'compact' | 'full' = 'compact') => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (mode === 'full') {
    const parts = [];
    if (days > 0) parts.push(`${days} ${days === 1 ? 'giorno' : 'giorni'}`);
    parts.push(`${hours} ${hours === 1 ? 'ora' : 'ore'}`);
    parts.push(`${minutes} ${minutes === 1 ? 'minuto' : 'minuti'}`);
    parts.push(`${seconds} ${seconds === 1 ? 'secondo' : 'secondi'}`);
    return parts.join(' ');
  }

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (days > 0) return `${days}g ${hh}h ${mm}m ${ss}s`;
  if (hours > 0) return `${hh}h ${mm}m ${ss}s`;
  return `${mm}m ${ss}s`;
};

function KoreaRatesSection() {
  const cachedRef = useRef<SeoulRatesPayload | null>(readCachedSeoulRates());
  const [data, setData] = useState<SeoulRatesPayload | null>(cachedRef.current);
  const [loading, setLoading] = useState(!cachedRef.current);
  const [failed, setFailed] = useState(false);
  const [firstRateInfoOpen, setFirstRateInfoOpen] = useState(false);

  useEffect(() => {
    if (!firstRateInfoOpen) return;
    const timer = window.setTimeout(() => setFirstRateInfoOpen(false), 15000);
    return () => window.clearTimeout(timer);
  }, [firstRateInfoOpen]);

  useEffect(() => {
    let disposed = false;
    let refreshTimer: number | undefined;
    let activeController: AbortController | null = null;

    const loadRates = async () => {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      try {
        let validPayload: SeoulRatesPayload | null = null;

        // 1) Percorso principale: stesso endpoint già collaudato per i posti Korea.
        try {
          const availabilityResponse = await fetch(`${SEOUL_AVAILABILITY_PROXY_URL}?_=${Date.now()}`, {
            method: 'GET',
            cache: 'no-store',
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (availabilityResponse.ok) {
            const availabilityPayload = await availabilityResponse.json() as SeoulAvailability;
            if (isValidSeoulRates(availabilityPayload?.ratePlan)) validPayload = availabilityPayload.ratePlan ?? null;
          }
        } catch (error) {
          if (controller.signal.aborted) throw error;
        }

        // 2) Compatibilità con la V94: prova anche l'endpoint dedicato.
        if (!validPayload) {
          try {
            const response = await fetch(`${SEOUL_RATES_PROXY_URL}?_=${Date.now()}`, {
              method: 'GET',
              cache: 'no-store',
              signal: controller.signal,
              headers: { Accept: 'application/json' },
            });
            if (response.ok) {
              const payload = await response.json() as SeoulRatesPayload;
              if (isValidSeoulRates(payload)) validPayload = payload;
            }
          } catch (error) {
            if (controller.signal.aborted) throw error;
          }
        }

        // 3) Ultimo fallback: JSONP diretto verso Apps Script, senza dipendere dalla nuova route Vercel.
        if (!validPayload) {
          validPayload = await new Promise<SeoulRatesPayload | null>((resolve) => {
            const callbackName = `__seoulRates_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const win = window as unknown as Record<string, unknown>;
            const script = document.createElement('script');
            let finished = false;
            const cleanup = () => {
              if (finished) return;
              finished = true;
              window.clearTimeout(timeoutId);
              script.remove();
              try { delete win[callbackName]; } catch { win[callbackName] = undefined; }
            };
            win[callbackName] = (payload: SeoulRatesPayload) => {
              const result = isValidSeoulRates(payload) ? payload : null;
              cleanup();
              resolve(result);
            };
            const timeoutId = window.setTimeout(() => { cleanup(); resolve(null); }, 9000);
            script.onerror = () => { cleanup(); resolve(null); };
            script.src = `${SEOUL_AVAILABILITY_URL}?action=seoul-rates&pellegrinaggioId=2&callback=${encodeURIComponent(callbackName)}&_=${Date.now()}`;
            document.head.appendChild(script);
          });
        }

        if (!validPayload) throw new Error('Rate non disponibili');
        if (disposed) return;
        setData(validPayload);
        setFailed(false);
        saveCachedSeoulRates(validPayload);
      } catch (error) {
        if (controller.signal.aborted || disposed) return;
        setFailed(true);
      } finally {
        if (!disposed) setLoading(false);
      }
    };

    void loadRates();
    refreshTimer = window.setInterval(() => { void loadRates(); }, 30000);

    return () => {
      disposed = true;
      activeController?.abort();
      if (refreshTimer) window.clearInterval(refreshTimer);
    };
  }, []);

  const installments = data?.installments ?? [];
  const totalCount = Number(data?.totalCount ?? installments.length);
  const definedCount = Number(data?.definedCount ?? installments.filter((rata) => rata.definita).length);
  const undefinedCount = Number(data?.undefinedCount ?? Math.max(0, totalCount - definedCount));
  const totalDefined = Number(data?.totalDefined ?? installments.reduce((sum, rata) => sum + (rata.definita ? Number(rata.importo || 0) : 0), 0));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentInstallment = installments
    .filter((rata) => rata.definita)
    .map((rata) => ({ rata, date: parseItalianRateDate(rata.scadenza) }))
    .filter((entry) => entry.date && entry.date >= today)
    .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0))[0]?.rata;

  return (
    <>
    <section id="rate-pellegrinaggio" data-page="versamenti" className="page-section content-section py-16 md:py-20 bg-slate-950 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.14),transparent_42%)]" aria-hidden="true" />
      <div className="container relative mx-auto px-4">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-amber-400">Korea 2027 · Piemonte e Svizzera</p>
            <h2 className="mt-2 text-3xl font-serif font-bold tracking-wide text-white md:text-5xl">Rate del pellegrinaggio</h2>
            <div className="mx-auto mt-4 h-1 w-32 bg-amber-500" />
            <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-white/80 md:text-lg">
              Le stesse rate e scadenze sono disponibili anche nella tua <strong className="text-white">Area personale</strong>, nelle sezioni <strong className="text-white">Rateizzo e situazione economica</strong> e <strong className="text-white">Calendario rate</strong>.
            </p>
          </div>

          <div className="mt-8 rounded-3xl border border-sky-400/40 bg-sky-950/60 p-5 shadow-xl sm:p-7">
            <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-sky-300">Calendario ufficiale delle scadenze</p>
                <h3 className="mt-1 text-xl font-extrabold text-white sm:text-2xl">Attiva il calendario delle rate</h3>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-sky-100/85 sm:text-base">
                  Aggiungi il calendario al telefono per avere le scadenze pubblicate e i successivi aggiornamenti direttamente nel tuo calendario personale.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[360px]">
                <a href={KOREA_RATE_CALENDAR_APPLE_URL} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white px-5 py-3.5 font-extrabold text-slate-950 shadow-lg transition hover:bg-slate-100">
                  <span aria-hidden="true"></span> iPhone / iOS
                </a>
                <a href={KOREA_RATE_CALENDAR_GOOGLE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3.5 font-extrabold text-white shadow-lg transition hover:bg-sky-400">
                  <span aria-hidden="true">📅</span> Android / Google
                </a>
              </div>
            </div>
          </div>

          {loading && !data ? (
            <div className="mt-8 flex items-center justify-center gap-3 rounded-3xl border border-white/10 bg-white/5 px-5 py-10 text-white/80">
              <Loader2 className="h-5 w-5 animate-spin" /> Aggiornamento delle rate…
            </div>
          ) : installments.length > 0 ? (
            <>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-center">
                  <p className="text-3xl font-extrabold text-white">{totalCount}</p>
                  <p className="mt-1 text-sm font-bold uppercase tracking-wide text-white/65">Rate previste</p>
                </div>
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-4 text-center">
                  <p className="text-3xl font-extrabold text-emerald-300">{definedCount}</p>
                  <p className="mt-1 text-sm font-bold uppercase tracking-wide text-emerald-100/80">Importi definiti</p>
                </div>
                <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 px-4 py-4 text-center">
                  <p className="text-3xl font-extrabold text-sky-300">{undefinedCount}</p>
                  <p className="mt-1 text-sm font-bold uppercase tracking-wide text-sky-100/80">Rate da definire</p>
                </div>
              </div>

              <div className="v131-rates-list mt-6 overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl">
                <div className="v131-rates-table-head grid grid-cols-[72px_1fr_auto] items-center gap-3 border-b border-slate-200 bg-slate-100 px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-slate-500 sm:grid-cols-[90px_1fr_180px] sm:px-6">
                  <span>Rata</span><span>Scadenza</span><span className="text-right">Importo</span>
                </div>
                <div className="v131-rates-rows divide-y divide-slate-200">
                  {installments.map((rata) => {
                    const dueDate = parseItalianRateDate(rata.scadenza);
                    const expired = Boolean(rata.definita && dueDate && dueDate < today);
                    const current = Boolean(rata.definita && currentInstallment && rata.numero === currentInstallment.numero);
                    const rowStyle = current
                      ? 'border-y-2 border-amber-400 bg-amber-50 shadow-[inset_5px_0_0_#f59e0b]'
                      : expired
                        ? 'bg-red-50 shadow-[inset_5px_0_0_#dc2626]'
                        : rata.definita
                          ? 'bg-white'
                          : 'bg-sky-50';
                    const numberStyle = current
                      ? 'bg-amber-500 text-slate-950'
                      : expired
                        ? 'bg-red-700 text-white'
                        : rata.definita
                          ? 'bg-slate-950 text-white'
                          : 'bg-sky-700 text-white';
                    return (
                      <div key={`${rata.numero}-${rata.scadenza}`} className={`v131-rate-row grid grid-cols-[72px_1fr_auto] items-center gap-3 px-4 py-4 sm:grid-cols-[90px_1fr_180px] sm:px-6 ${rowStyle} ${current ? 'animate-pulse' : ''}`}>
                        <span className={`v131-rate-number inline-flex h-10 w-14 items-center justify-center rounded-xl text-sm font-extrabold ${numberStyle}`}>{rata.numero}</span>
                        <div className="v131-rate-details">
                          <div className="v131-rate-heading flex flex-wrap items-center gap-2">
                            <p className="v131-rate-title font-extrabold text-slate-950">{rata.titolo || `Rata ${rata.numero}`}</p>
                            {current ? <span className="v131-rate-status rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-slate-950">Rata in corso</span> : null}
                            {expired ? <span className="v131-rate-status rounded-full bg-red-700 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white">Scaduta</span> : null}
                          </div>
                          <p className={`v131-rate-date mt-0.5 text-sm ${expired ? 'font-bold text-red-800' : current ? 'font-bold text-amber-900' : 'text-slate-600'}`}>{rata.scadenza}</p>
                          {expired ? <p className="v131-rate-note mt-1 text-xs font-bold text-red-700">Se non ancora saldata, resta dovuta e deve essere versata.</p> : null}
                          {rata.numero === 1 ? (
                            <button
                              type="button"
                              onClick={() => setFirstRateInfoOpen(true)}
                              aria-haspopup="dialog"
                              aria-expanded={firstRateInfoOpen}
                              className="v131-rate-info mt-3 inline-flex cursor-pointer items-center justify-center rounded-lg bg-red-700 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-white shadow-sm transition hover:bg-red-800 sm:text-xs"
                            >
                              INFO
                            </button>
                          ) : rata.descrizione ? <p className="v131-rate-note mt-1 text-xs text-slate-500">{rata.descrizione}</p> : null}
                        </div>
                        <div className="v131-rate-amount text-right">
                          <span className={`inline-flex rounded-full px-3 py-1.5 text-sm font-extrabold ${current ? 'bg-amber-500 text-slate-950' : expired ? 'bg-red-100 text-red-900' : rata.definita ? 'bg-amber-100 text-amber-950' : 'bg-sky-100 text-sky-900'}`}>
                            {rata.definita ? formatEuro(Number(rata.importo || 0)) : 'Da definire'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-amber-400/50 bg-amber-500/10 px-5 py-4 text-amber-50 sm:px-6">
                <p className="font-extrabold">Somma delle rate attualmente definite: {formatEuro(totalDefined)}{undefinedCount > 0 ? ` · ${undefinedCount} ${undefinedCount === 1 ? 'rata ancora da definire' : 'rate ancora da definire'}.` : '.'}</p>
                <p className="mt-1 text-sm font-bold leading-relaxed text-amber-50 sm:text-base">La quota totale di partecipazione non è ancora definita.</p>
              </div>
            </>
          ) : (
            <div className="mt-8 rounded-3xl border border-amber-400/30 bg-amber-500/10 px-5 py-8 text-center text-amber-50">
              <p className="font-extrabold">Le rate non sono ancora disponibili.</p>
              <p className="mt-2 text-sm text-amber-50/75">Riprova tra poco: questa pagina si aggiorna automaticamente quando vengono pubblicate o modificate le rate.</p>
            </div>
          )}

          {failed && data ? (
            <p className="mt-3 text-center text-xs text-white/45">Connessione temporaneamente non disponibile: è mostrato l&apos;ultimo elenco delle rate ricevuto correttamente.</p>
          ) : null}
        </div>
      </div>
    </section>
    {firstRateInfoOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setFirstRateInfoOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="first-rate-info-title"
              className="relative w-full max-w-2xl rounded-3xl border border-red-200 bg-white p-5 text-slate-700 shadow-2xl sm:p-7"
            >
              <button
                type="button"
                onClick={() => setFirstRateInfoOpen(false)}
                aria-label="Chiudi informazioni"
                className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
              <p id="first-rate-info-title" className="pr-12 text-lg font-extrabold text-red-800 sm:text-xl">Informazioni sulla prima rata</p>
              <p className="mt-4 text-sm font-medium leading-relaxed sm:text-base">
                La prima rata è indispensabile per rendere effettiva l’iscrizione del singolo partecipante e per confermare il relativo posto sul volo. L’iscrizione si considera quindi ufficialmente confermata solo al ricevimento della quota richiesta. La scadenza indicata per il versamento è tassativa e inderogabile: entro tale data il pagamento deve risultare effettivamente ricevuto. Questo aspetto è particolarmente importante per la prenotazione dei voli, poiché le richieste di posti sono molto numerose e la disponibilità è limitata. Eventuali ritardi nel pagamento potrebbero comportare la perdita del posto sul volo e l’impossibilità di garantire la tariffa o la sistemazione prevista.
              </p>
            </div>
          </div>,
          document.body
        )
      : null}
    </>
  );
}

function SeoulAvailabilitySection() {
  const cachedAvailabilityRef = useRef<SeoulAvailability | null>(readCachedSeoulAvailability());
  const [data, setData] = useState<SeoulAvailability | null>(cachedAvailabilityRef.current);
  const [loading, setLoading] = useState(!cachedAvailabilityRef.current);
  const [failed, setFailed] = useState(false);
  const [waitlistDetailsOpen, setWaitlistDetailsOpen] = useState(false);
  const [waitlistRequestOpen, setWaitlistRequestOpen] = useState(false);
  const [waitlistRequestForm, setWaitlistRequestForm] = useState<PublicWaitlistFormState>(EMPTY_PUBLIC_WAITLIST_FORM);
  const [waitlistRequestSubmitting, setWaitlistRequestSubmitting] = useState(false);
  const [waitlistRequestError, setWaitlistRequestError] = useState('');
  const [waitlistRequestResult, setWaitlistRequestResult] = useState<PublicWaitlistRequestResult | null>(null);
  const [registrationRemainingMs, setRegistrationRemainingMs] = useState(getSeoulRegistrationRemainingMs());

  useEffect(() => {
    let refreshTimer: number | undefined;
    let jsonpTimeoutTimer: number | undefined;
    let disposed = false;
    let activeScript: HTMLScriptElement | null = null;
    let activeCallback = '';
    let activeController: AbortController | null = null;

    const cleanupJsonp = () => {
      if (jsonpTimeoutTimer) window.clearTimeout(jsonpTimeoutTimer);
      if (activeScript?.parentNode) activeScript.parentNode.removeChild(activeScript);
      if (activeCallback) {
        const target = window as typeof window & Record<string, unknown>;
        try { delete target[activeCallback]; } catch { target[activeCallback] = undefined; }
      }
      activeScript = null;
      activeCallback = '';
      jsonpTimeoutTimer = undefined;
    };

    const scheduleNext = (seconds?: number) => {
      if (disposed) return;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      const delay = Math.max(10, Number(seconds) || 30) * 1000;
      refreshTimer = window.setTimeout(() => { void loadStatus(); }, delay);
    };

    const acceptPayload = (payload: SeoulAvailability) => {
      if (!isValidSeoulAvailability(payload)) throw new Error('Risposta posti non valida');
      if (disposed) return;
      setData(payload);
      cachedAvailabilityRef.current = payload;
      saveCachedSeoulAvailability(payload);
      setFailed(false);
      setLoading(false);
      scheduleNext(payload.refreshSecondi);
    };

    const requestJson = async (requestUrl: string, timeoutMs: number) => {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(requestUrl, {
          method: 'GET',
          redirect: 'follow',
          cache: 'no-store',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return (await response.json()) as SeoulAvailability;
      } finally {
        window.clearTimeout(timeout);
        if (activeController === controller) activeController = null;
      }
    };

    const requestProxy = () => requestJson(`${SEOUL_AVAILABILITY_PROXY_URL}?_=${Date.now()}`, 3500);

    const requestDirect = () => {
      const url = new URL(SEOUL_AVAILABILITY_URL);
      url.searchParams.set('action', 'seoul');
      url.searchParams.set('_', String(Date.now()));
      return requestJson(url.toString(), 4000);
    };

    const requestJsonp = () => new Promise<SeoulAvailability>((resolve, reject) => {
      cleanupJsonp();
      const callbackName = `__seoulAvailability_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
      const script = document.createElement('script');
      const target = window as typeof window & Record<string, unknown>;
      activeCallback = callbackName;
      activeScript = script;

      target[callbackName] = (payload: SeoulAvailability) => {
        cleanupJsonp();
        resolve(payload);
      };

      const params = new URLSearchParams({
        action: 'seoul',
        callback: callbackName,
        _: String(Date.now()),
      });

      jsonpTimeoutTimer = window.setTimeout(() => {
        cleanupJsonp();
        reject(new Error('Timeout disponibilità posti'));
      }, 6500);

      script.async = true;
      script.src = `${SEOUL_AVAILABILITY_URL}?${params.toString()}`;
      script.onerror = () => {
        cleanupJsonp();
        reject(new Error('Errore collegamento disponibilità posti'));
      };
      document.head.appendChild(script);
    });

    const loadStatus = async () => {
      if (disposed) return;
      if (!cachedAvailabilityRef.current) setLoading(true);

      try {
        const payload = await Promise.any([
          requestProxy(),
          requestJsonp(),
        ]);
        cleanupJsonp();
        acceptPayload(payload);
        return;
      } catch {
        // Se proxy e JSONP non rispondono, resta il collegamento diretto come ultima riserva.
      }

      try {
        const payload = await requestDirect();
        acceptPayload(payload);
      } catch {
        if (disposed) return;
        setFailed(true);
        setLoading(false);
        scheduleNext(8);
      }
    };

    const onOnline = () => { void loadStatus(); };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void loadStatus();
    };

    void loadStatus();
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      disposed = true;
      activeController?.abort();
      cleanupJsonp();
      if (refreshTimer) window.clearTimeout(refreshTimer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const updateCountdown = () => setRegistrationRemainingMs(getSeoulRegistrationRemainingMs());
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!waitlistDetailsOpen && !waitlistRequestOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (waitlistRequestOpen && !waitlistRequestSubmitting) {
        setWaitlistRequestOpen(false);
      } else if (waitlistDetailsOpen) {
        setWaitlistDetailsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [waitlistDetailsOpen, waitlistRequestOpen, waitlistRequestSubmitting]);

  const openPublicWaitlistRequest = () => {
    setWaitlistRequestForm(EMPTY_PUBLIC_WAITLIST_FORM);
    setWaitlistRequestError('');
    setWaitlistRequestResult(null);
    setWaitlistDetailsOpen(false);
    setWaitlistRequestOpen(true);
  };

  const closePublicWaitlistRequest = () => {
    if (waitlistRequestSubmitting) return;
    setWaitlistRequestOpen(false);
    setWaitlistRequestError('');
    setWaitlistRequestResult(null);
  };

  const updatePublicWaitlistField = <K extends keyof PublicWaitlistFormState>(field: K, value: PublicWaitlistFormState[K]) => {
    setWaitlistRequestForm((current) => ({ ...current, [field]: value }));
    if (waitlistRequestError) setWaitlistRequestError('');
  };

  const submitPublicWaitlistRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (waitlistRequestSubmitting) return;

    const cognome = waitlistRequestForm.cognome.trim();
    const nome = waitlistRequestForm.nome.trim();
    const email = waitlistRequestForm.email.trim().toLowerCase();
    const couple = waitlistRequestForm.tipoRichiesta === 'COPPIA';
    const coniugeCognome = waitlistRequestForm.coniugeCognome.trim();
    const coniugeNome = waitlistRequestForm.coniugeNome.trim();

    if (!cognome || !nome || !email) {
      setWaitlistRequestError('Compila cognome, nome ed email.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setWaitlistRequestError('Inserisci un indirizzo email valido.');
      return;
    }
    if (couple && (!coniugeCognome || !coniugeNome)) {
      setWaitlistRequestError('Per una coppia sposata indica anche cognome e nome del coniuge.');
      return;
    }

    setWaitlistRequestSubmitting(true);
    setWaitlistRequestError('');
    setWaitlistRequestResult(null);

    try {
      const response = await fetch(SEOUL_WAITLIST_REQUEST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          cognome,
          nome,
          email,
          tipoRichiesta: waitlistRequestForm.tipoRichiesta,
          coniugeCognome: couple ? coniugeCognome : '',
          coniugeNome: couple ? coniugeNome : '',
          note: waitlistRequestForm.note.trim(),
          website: waitlistRequestForm.website,
        }),
      });
      const rawResponse = await response.text();
      let payload: PublicWaitlistRequestResult | null = null;
      if (rawResponse.trim()) {
        try {
          payload = JSON.parse(rawResponse) as PublicWaitlistRequestResult;
        } catch {
          const looksLikeHtml = /^\s*</.test(rawResponse);
          throw new Error(
            looksLikeHtml
              ? 'Il servizio per la lista d\'attesa non è ancora disponibile nella versione pubblicata del sito. Pubblica nuovamente questa versione e riprova.'
              : 'Il servizio per la lista d\'attesa ha restituito una risposta non valida. Riprova tra poco.'
          );
        }
      }
      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || `Non è stato possibile registrare la richiesta (errore ${response.status}).`);
      }
      setWaitlistRequestResult(payload);
    } catch (error) {
      setWaitlistRequestError(error instanceof Error ? error.message : 'Errore durante il salvataggio della richiesta.');
    } finally {
      setWaitlistRequestSubmitting(false);
    }
  };

  const total = data ? Math.max(0, Number(data.totalePosti) || 0) : 0;
  const remaining = data ? Math.max(0, Number(data.postiRimanenti) || 0) : 0;
  const occupied = Math.max(0, total - remaining);
  const percentage = total > 0 ? Math.min(100, Math.max(0, (occupied / total) * 100)) : 0;
  const soldOut = Boolean(data?.blocco || (data && remaining <= 0));
  const registrationsClosed = registrationRemainingMs <= 0;
  const compactCountdown = registrationsClosed ? 'ISCRIZIONI CHIUSE' : `Tempo rimanente: ${formatSeoulCountdown(registrationRemainingMs, 'compact')}`;

  return (
    <>
      <section id="posti-lista-attesa" data-page="posti" className="page-section v123-availability">
        <div className="v123-availability-inner">
          <div className="v123-availability-card">
            <div className="v123-availability-head">
              <img src="/images/widget-jmj-logo-rounded.jpg" alt="Logo JMJ" />
              <div><small>KOREA 2027 · PIEMONTE E SVIZZERA</small><h2>{soldOut ? 'Posti esauriti' : data ? 'Disponibilità posti' : 'Disponibilità in aggiornamento'}</h2></div>
              <span className={`v123-live ${soldOut ? 'is-sold-out' : ''}`}>{loading && !data ? 'Caricamento…' : failed ? 'Dati in aggiornamento' : data ? 'Disponibilità aggiornata' : 'In attesa dei dati'}</span>
            </div>
            {failed && !data && <p role="status" className="v123-availability-note">Disponibilità momentaneamente non leggibile. Il sistema riproverà automaticamente.</p>}
            {failed && data && <p role="status" className="v123-availability-note">Ultimi dati disponibili: il sistema sta riprovando il collegamento.</p>}
            <div className="v123-availability-stats" aria-live="polite">
              <div className={soldOut ? 'v123-stat sold-out' : 'v123-stat'}><strong>{data ? remaining : '—'}</strong><span>Posti rimasti</span></div>
              <div className="v123-stat"><strong>{data ? occupied : '—'}</strong><span>Occupati</span></div>
              <div className="v123-stat"><strong>{data ? total : '—'}</strong><span>Posti totali</span></div>
            </div>
            <div className="v123-availability-progress" aria-hidden="true"><span style={{width: `${percentage}%`}}/></div>
            <div className="v123-deadline"><Clock3 size={22}/><div><small>Chiusura iscrizioni: 30/10/2026 · 23:59</small><strong>{compactCountdown}</strong></div></div>
            {soldOut && <div className="v123-waitlist-cta"><h3>Vuoi partecipare se si libera un posto?</h3><p>Puoi chiedere l’inserimento in lista d’attesa.</p><button type="button" onClick={()=>setWaitlistDetailsOpen(true)} aria-haspopup="dialog">Info e richiesta lista d’attesa <ArrowRight size={20}/></button></div>}
          </div>
          <aside className="v123-availability-card v123-waitlist-summary"><h3>Come funziona la lista d’attesa</h3>
            <article><Clock3 size={24}/><div><strong>Se si libera un posto</strong><p>Il sistema può proporlo secondo l’ordine e la gestione previsti.</p></div></article>
            <article><Landmark size={24}/><div><strong>Quando viene proposto</strong><p>Il posto è temporaneamente riservato. Per accettarlo occorre allinearsi alle quote maturate fino a quel momento, comprese quelle scadute.</p></div></article>
            <article><FileCheck2 size={24}/><div><strong>Se la proposta decade</strong><p>In caso di rifiuto, revoca o scadenza senza conferma, il posto può essere proposto al successivo avente diritto.</p></div></article>
            <p className="v123-availability-note">La lista d’attesa non garantisce un posto e non costituisce iscrizione al pellegrinaggio.</p>
          </aside>
        </div>
      </section>

      {waitlistDetailsOpen ? (
        <div className="seoul-waitlist-details-layer" role="dialog" aria-modal="true" aria-label="Informazioni lista d'attesa Korea 2027">
          <button
            type="button"
            className="seoul-waitlist-details-backdrop"
            onClick={() => setWaitlistDetailsOpen(false)}
            aria-label="Chiudi informazioni lista d'attesa"
          />
          <section className="seoul-waitlist-details-panel">
            <button
              type="button"
              className="seoul-waitlist-details-close"
              onClick={() => setWaitlistDetailsOpen(false)}
              aria-label="Chiudi"
            >
              <X size={22} />
            </button>

            <div className="seoul-waitlist-details-head">
              <img src="/images/widget-jmj-logo-rounded.jpg" alt="" aria-hidden="true" />
              <div>
                <span>PELLEGRINAGGIO KOREA 2027</span>
                <h3>Lista d'attesa</h3>
                <p>Informazioni per chi desidera partecipare nel caso in cui si liberasse un posto.</p>
              </div>
            </div>

            <div className="seoul-waitlist-details-content">
              <p className="seoul-waitlist-details-intro"><strong>I posti sono attualmente tutti occupati.</strong> Se desideri partecipare qualora in futuro si liberasse un posto, puoi chiedere l'inserimento in lista d'attesa indicando i tuoi dati.</p>

              <button type="button" className="seoul-waitlist-details-mail" onClick={openPublicWaitlistRequest}>
                <span className="seoul-waitlist-details-mail-icon" aria-hidden="true">👥</span>
                <span className="seoul-waitlist-details-mail-copy">
                  <strong>Richiedi l'inserimento in lista d'attesa</strong>
                  <b>Compila i dati della richiesta</b>
                </span>
                <span className="seoul-waitlist-details-mail-arrow" aria-hidden="true"><ChevronRight size={18} strokeWidth={3.2} /></span>
              </button>

              <div className="seoul-waitlist-details-warning">
                <strong>Attenzione</strong>
                <p>La lista d'attesa non garantisce che un posto si liberi né che venga proposto.</p>
              </div>

              <div className="seoul-waitlist-details-rules">
                <p><strong>Se si libera un posto:</strong> il sistema può proporlo alle persone in lista d'attesa secondo l'ordine e la gestione previsti.</p>
                <p><strong>Quando viene proposto:</strong> il posto resta temporaneamente riservato alla persona contattata. Per accettarlo occorre allinearsi alle quote del piano di pagamento maturate fino a quel momento, comprese quelle già scadute.</p>
                <p><strong>Se la proposta decade:</strong> in caso di rifiuto, revoca o scadenza senza conferma, il posto può essere proposto al successivo avente diritto.</p>
              </div>
            </div>

            <button type="button" className="seoul-waitlist-details-return" onClick={() => setWaitlistDetailsOpen(false)}>
              Chiudi informazioni
            </button>
          </section>
        </div>
      ) : null}

      {waitlistRequestOpen ? (
        <div className="seoul-waitlist-request-layer" role="dialog" aria-modal="true" aria-labelledby="seoul-waitlist-request-title">
          <button
            type="button"
            className="seoul-waitlist-request-backdrop"
            onClick={closePublicWaitlistRequest}
            aria-label="Chiudi richiesta lista d'attesa"
          />
          <section className="seoul-waitlist-request-panel">
            <button
              type="button"
              className="seoul-waitlist-request-close"
              onClick={closePublicWaitlistRequest}
              disabled={waitlistRequestSubmitting}
              aria-label="Chiudi"
            >
              <X size={22} />
            </button>

            <div className="seoul-waitlist-request-head">
              <img src="/images/widget-jmj-logo-rounded.jpg" alt="" aria-hidden="true" />
              <div>
                <span>PELLEGRINAGGIO KOREA 2027</span>
                <h3 id="seoul-waitlist-request-title">Richiesta lista d'attesa</h3>
              </div>
            </div>

            {waitlistRequestResult ? (
              <div className="seoul-waitlist-request-success" role="status">
                <CheckCircle2 size={54} aria-hidden="true" />
                <h4>{waitlistRequestResult.alreadyExists ? 'Richiesta già presente' : 'Richiesta inviata!'}</h4>
                <p>{waitlistRequestResult.message || 'La richiesta è stata registrata correttamente.'}</p>
                {waitlistRequestResult.codiceRichiesta ? (
                  <div className="seoul-waitlist-request-code">
                    <span>Codice richiesta</span>
                    <strong>{waitlistRequestResult.codiceRichiesta}</strong>
                  </div>
                ) : null}
                {!waitlistRequestResult.alreadyExists ? (
                  waitlistRequestResult.emailSent ? (
                    <div className="seoul-waitlist-request-mail-ok">
                      <strong>Ricevuta inviata via email</strong>
                      <span>Mittente: pellegrinaggio.cnc.piemonte@gmail.com</span>
                    </div>
                  ) : (
                    <div className="seoul-waitlist-request-mail-warning">
                      <AlertCircle size={18} />
                      <span>La richiesta è registrata, ma la ricevuta email non è partita. Conserva il codice mostrato sopra.</span>
                    </div>
                  )
                ) : null}
                <button type="button" className="seoul-waitlist-request-done" onClick={closePublicWaitlistRequest}>Chiudi</button>
              </div>
            ) : (
              <form className="seoul-waitlist-request-form" onSubmit={submitPublicWaitlistRequest}>
                <div className="seoul-waitlist-request-introline">
                  <strong>I posti sono attualmente tutti occupati.</strong> Se desideri partecipare qualora in futuro si liberasse un posto, puoi chiedere l’inserimento in lista d’attesa indicando i tuoi dati.
                </div>

                <div className="seoul-waitlist-request-toprow">
                  <div className="seoul-waitlist-request-banner">
                    <span className="seoul-waitlist-request-banner-icon" aria-hidden="true">👥</span>
                    <div>
                      <span>RICHIEDI L’INSERIMENTO IN</span>
                      <strong>Lista d’attesa</strong>
                      <b>Compila i dati della richiesta</b>
                    </div>
                  </div>
                  <div className="seoul-waitlist-request-warning-card">
                    <AlertCircle size={34} aria-hidden="true" />
                    <div><strong>ATTENZIONE</strong><p>La lista d’attesa non garantisce che un posto si liberi né che venga proposto.</p></div>
                  </div>
                </div>

                <div className="seoul-waitlist-request-rules">
                  <div><Clock3 size={28} aria-hidden="true" /><p><strong>Se si libera un posto:</strong> il sistema può proporlo alle persone in lista d’attesa secondo l’ordine e la gestione previsti.</p></div>
                  <div><Landmark size={28} aria-hidden="true" /><p><strong>Quando viene proposto:</strong> il posto resta temporaneamente riservato alla persona contattata. Per accettarlo occorre allinearsi alle quote maturate fino a quel momento, comprese quelle già scadute.</p></div>
                  <div><FileCheck2 size={28} aria-hidden="true" /><p><strong>Se la proposta decade:</strong> in caso di rifiuto, revoca o scadenza senza conferma, il posto può essere proposto al successivo avente diritto.</p></div>
                </div>

                <section className="seoul-waitlist-request-card">
                  <div className="seoul-waitlist-request-card-head">
                    <FileText size={34} aria-hidden="true" />
                    <div>
                      <h4>Richiesta di inserimento in lista d’attesa</h4>
                      <p>Compila i dati sottostanti. Riceverai una email di conferma con il riepilogo della richiesta.</p>
                    </div>
                  </div>

                  <div className="seoul-waitlist-request-card-body">
                    <div className="seoul-waitlist-request-main-grid">
                      <fieldset className="seoul-waitlist-request-choice" disabled={waitlistRequestSubmitting}>
                        <legend>Tipologia richiesta *</legend>
                        <label className={waitlistRequestForm.tipoRichiesta === 'SINGOLO' ? 'is-selected' : ''}>
                          <input type="radio" name="waitlist-type" value="SINGOLO" checked={waitlistRequestForm.tipoRichiesta === 'SINGOLO'} onChange={() => updatePublicWaitlistField('tipoRichiesta', 'SINGOLO')} />
                          <span>Singolo partecipante</span>
                        </label>
                        <label className={waitlistRequestForm.tipoRichiesta === 'COPPIA' ? 'is-selected' : ''}>
                          <input type="radio" name="waitlist-type" value="COPPIA" checked={waitlistRequestForm.tipoRichiesta === 'COPPIA'} onChange={() => updatePublicWaitlistField('tipoRichiesta', 'COPPIA')} />
                          <span>Coppia sposata</span>
                        </label>
                      </fieldset>

                      <label className="seoul-waitlist-field">
                        <span>Cognome *</span>
                        <div className="seoul-waitlist-input-wrap"><UserRound size={19} aria-hidden="true" /><input type="text" maxLength={120} autoComplete="family-name" placeholder="Inserisci il tuo cognome" value={waitlistRequestForm.cognome} onChange={(event) => updatePublicWaitlistField('cognome', event.target.value)} disabled={waitlistRequestSubmitting} required /></div>
                      </label>

                      <label className="seoul-waitlist-field">
                        <span>Nome *</span>
                        <div className="seoul-waitlist-input-wrap"><UserRound size={19} aria-hidden="true" /><input type="text" maxLength={120} autoComplete="given-name" placeholder="Inserisci il tuo nome" value={waitlistRequestForm.nome} onChange={(event) => updatePublicWaitlistField('nome', event.target.value)} disabled={waitlistRequestSubmitting} required /></div>
                      </label>
                    </div>

                    <div className="seoul-waitlist-request-second-grid">
                      <label className="seoul-waitlist-field">
                        <span>Email *</span>
                        <div className="seoul-waitlist-input-wrap"><span className="seoul-waitlist-mail-symbol" aria-hidden="true">✉</span><input type="email" maxLength={254} autoComplete="email" placeholder="Inserisci la tua email" value={waitlistRequestForm.email} onChange={(event) => updatePublicWaitlistField('email', event.target.value)} disabled={waitlistRequestSubmitting} required /></div>
                      </label>

                      {waitlistRequestForm.tipoRichiesta === 'COPPIA' ? (
                        <div className="seoul-waitlist-spouse-inline">
                          <label className="seoul-waitlist-field"><span>Cognome coniuge *</span><div className="seoul-waitlist-input-wrap"><UserRound size={19} aria-hidden="true" /><input type="text" maxLength={120} placeholder="Cognome del coniuge" value={waitlistRequestForm.coniugeCognome} onChange={(event) => updatePublicWaitlistField('coniugeCognome', event.target.value)} disabled={waitlistRequestSubmitting} required /></div></label>
                          <label className="seoul-waitlist-field"><span>Nome coniuge *</span><div className="seoul-waitlist-input-wrap"><UserRound size={19} aria-hidden="true" /><input type="text" maxLength={120} placeholder="Nome del coniuge" value={waitlistRequestForm.coniugeNome} onChange={(event) => updatePublicWaitlistField('coniugeNome', event.target.value)} disabled={waitlistRequestSubmitting} required /></div></label>
                        </div>
                      ) : (
                        <div className="seoul-waitlist-spouse-placeholder"><span>Dati coniuge</span><small>Compariranno automaticamente selezionando “Coppia sposata”.</small></div>
                      )}
                    </div>

                    <label className="seoul-waitlist-request-notes">
                      <span>Note <em>(facoltativo)</em></span>
                      <textarea maxLength={600} rows={3} placeholder="Indica comunità, cellulare e data di nascita" value={waitlistRequestForm.note} onChange={(event) => updatePublicWaitlistField('note', event.target.value)} disabled={waitlistRequestSubmitting} />
                      <small>{waitlistRequestForm.note.length}/600</small>
                    </label>

                    <div className="seoul-waitlist-request-important"><AlertCircle size={31} aria-hidden="true" /><strong>Importante</strong><span>L’inserimento in lista d’attesa <b>non costituisce iscrizione al pellegrinaggio.</b></span></div>
                  </div>
                </section>

                <label className="seoul-waitlist-request-honeypot" aria-hidden="true">Sito<input type="text" tabIndex={-1} autoComplete="off" value={waitlistRequestForm.website} onChange={(event) => updatePublicWaitlistField('website', event.target.value)} /></label>

                {waitlistRequestError ? <div className="seoul-waitlist-request-error" role="alert"><AlertCircle size={18} /><span>{waitlistRequestError}</span></div> : null}

                <div className="seoul-waitlist-request-actions">
                  <button type="button" onClick={closePublicWaitlistRequest} disabled={waitlistRequestSubmitting}>Chiudi</button>
                  <button type="submit" className="is-primary" disabled={waitlistRequestSubmitting}>
                    {waitlistRequestSubmitting ? <Loader2 className="animate-spin" size={20} /> : <span aria-hidden="true">➤</span>}
                    <span>{waitlistRequestSubmitting ? 'Invio in corso…' : 'Invia richiesta'}</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}


type PublicRegistrationStatus = {
  success?: boolean;
  found?: boolean;
  status?: 'confirmed' | 'verification' | 'action_required' | 'not_found' | 'error';
  message?: string;
  codiceUnivoco?: string;
  cognome?: string;
  nome?: string;
  pellegrinaggio?: string;
  steps?: {
    registrationComplete?: boolean;
    receiptUploaded?: boolean;
    bankVerified?: boolean;
  };
};

const PUBLIC_REGISTRATION_APPS_SCRIPT_URLS = [
  'https://script.google.com/macros/s/AKfycbxoay9uqD-q6EaLwTHJm119BJ2XZbaMcg63l1PH5EJMQfrr-AUOjph2E0Tv9QZIU74b/exec',
  'https://script.google.com/macros/s/AKfycbzOoD7KhBMBl4hXJtajsvvbFAM-8Yrb9MnWfKCspc6AbWjv_J3ev53khHnSXhhpFEm3/exec',
] as const;

export function PublicRegistrationCheck() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicRegistrationStatus | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const normalizeCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

  const fetchViaJsonpEndpoint = (endpoint: string, cleanCode: string) => new Promise<PublicRegistrationStatus>((resolve, reject) => {
    const callbackName = `__registrationStatus_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement('script');
    const target = window as typeof window & Record<string, unknown>;
    let finished = false;
    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      try { delete target[callbackName]; } catch { target[callbackName] = undefined; }
    };
    const timeout = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error('Tempo di risposta scaduto'));
    }, 7000);

    target[callbackName] = (payload: PublicRegistrationStatus) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      cleanup();
      if (!payload || typeof payload !== 'object' || typeof payload.success !== 'boolean') {
        reject(new Error('Risposta Apps Script non valida'));
        return;
      }
      resolve(payload);
    };

    const params = new URLSearchParams({
      registration_status: cleanCode,
      callback: callbackName,
      _: String(Date.now()),
    });
    script.async = true;
    script.src = `${endpoint}?${params.toString()}`;
    script.onerror = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      cleanup();
      reject(new Error('Servizio non raggiungibile'));
    };
    document.head.appendChild(script);
  });

  const fetchViaJsonp = (cleanCode: string) => new Promise<PublicRegistrationStatus>((resolve, reject) => {
    let settled = false;
    let pending = PUBLIC_REGISTRATION_APPS_SCRIPT_URLS.length;
    const errors: unknown[] = [];

    PUBLIC_REGISTRATION_APPS_SCRIPT_URLS.forEach((endpoint) => {
      fetchViaJsonpEndpoint(endpoint, cleanCode)
        .then((payload) => {
          if (settled) return;
          settled = true;
          resolve(payload);
        })
        .catch((error) => {
          errors.push(error);
          pending -= 1;
          if (!settled && pending <= 0) reject(errors[0] || new Error('Nessuna distribuzione Apps Script disponibile'));
        });
    });
  });

  const fetchRegistrationStatus = async (cleanCode: string) => {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      const response = await fetch(`/api/registration-status?code=${encodeURIComponent(cleanCode)}&_=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json() as PublicRegistrationStatus;
      if (!payload || typeof payload !== 'object') throw new Error('Risposta non valida');
      return payload;
    } catch (_proxyError) {
      return fetchViaJsonp(cleanCode);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanCode = normalizeCode(code);
    if (cleanCode.length < 4) {
      setResult({ success: true, found: false, status: 'not_found', message: 'Inserisci un Codice Univoco valido.' });
      setIsOpen(true);
      return;
    }
    setLoading(true);
    try {
      const payload = await fetchRegistrationStatus(cleanCode);
      setResult(payload);
      setIsOpen(true);
    } catch (_error) {
      setResult({ success: false, found: false, status: 'error', message: 'Verifica temporaneamente non disponibile. Riprova tra poco.' });
      setIsOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const closeModal = () => setIsOpen(false);
  const status = result?.found ? result.status : (result?.status || 'not_found');
  const confirmed = status === 'confirmed';
  const verifying = status === 'verification';
  const actionRequired = status === 'action_required';
  const steps = result?.steps || {};

  const stepClass = (done: boolean, pending = false) => done ? 'is-complete' : pending ? 'is-pending' : 'is-missing';

  return (
    <>
      <section id="verifica-iscrizione" data-page="home" className="page-section public-registration-check-section">
        <div className="container mx-auto px-4">
          <div className="public-registration-check-card">
            <div className="public-registration-check-copy">
              <span className="public-registration-check-icon" aria-hidden="true"><Search size={28} /></span>
              <div>
                <p className="public-registration-check-kicker">Controllo rapido</p>
                <h2>Verifica la tua iscrizione</h2>
                <p>Inserisci il tuo Codice Univoco per conoscere lo stato dell’iscrizione, della ricevuta e della verifica C/C.</p>
              </div>
            </div>
            <form className="public-registration-check-form" onSubmit={handleSubmit}>
              <label htmlFor="public-registration-code" className="sr-only">Codice Univoco</label>
              <input
                id="public-registration-code"
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                value={code}
                onChange={(event) => setCode(normalizeCode(event.target.value))}
                placeholder="Codice Univoco · es. A7K9"
                aria-label="Codice Univoco"
              />
              <button type="submit" disabled={loading}>
                {loading ? <Loader2 className="public-registration-spin" size={20} /> : <Search size={20} />}
                <span>{loading ? 'Verifica…' : 'Verifica'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {isOpen && result ? (
        <div className="public-registration-modal-layer" role="dialog" aria-modal="true" aria-label="Esito verifica iscrizione">
          <button type="button" className="public-registration-modal-backdrop" onClick={closeModal} aria-label="Chiudi verifica" />
          <section className={`public-registration-modal ${confirmed ? 'is-confirmed' : verifying ? 'is-verifying' : actionRequired ? 'is-action' : 'is-error'}`}>
            <button type="button" className="public-registration-modal-close" onClick={closeModal} aria-label="Chiudi"><X size={22} /></button>

            {result.found ? (
              <>
                <div className="public-registration-modal-head">
                  <span className="public-registration-user-icon"><UserRound size={32} /></span>
                  <div>
                    <h3>Ciao <strong>{`${result.cognome || ''} ${result.nome || ''}`.trim()}</strong></h3>
                    <p>Codice Univoco: <b>{result.codiceUnivoco || normalizeCode(code)}</b></p>
                  </div>
                </div>
                <p className="public-registration-modal-intro">Ecco lo stato della tua iscrizione al pellegrinaggio Korea 2027.</p>

                <div className="public-registration-steps">
                  <div className={`public-registration-step ${stepClass(!!steps.registrationComplete)}`}>
                    <span className="public-registration-step-state">{steps.registrationComplete ? <CheckCircle2 size={23} /> : <AlertCircle size={23} />}</span>
                    <FileCheck2 size={30} />
                    <strong>Iscrizione completa</strong>
                  </div>
                  <div className={`public-registration-step ${stepClass(!!steps.receiptUploaded)}`}>
                    <span className="public-registration-step-state">{steps.receiptUploaded ? <CheckCircle2 size={23} /> : <AlertCircle size={23} />}</span>
                    <UploadCloud size={30} />
                    <strong>{steps.receiptUploaded ? 'Ricevuta caricata' : 'Ricevuta non caricata'}</strong>
                  </div>
                  <div className={`public-registration-step ${stepClass(!!steps.bankVerified, !!steps.receiptUploaded && !steps.bankVerified)}`}>
                    <span className="public-registration-step-state">{steps.bankVerified ? <CheckCircle2 size={23} /> : steps.receiptUploaded ? <Clock3 size={23} /> : <AlertCircle size={23} />}</span>
                    <Landmark size={30} />
                    <strong>Verifica C/C</strong>
                  </div>
                </div>

                <div className="public-registration-outcome">
                  {confirmed ? <CheckCircle2 size={38} /> : verifying ? <Clock3 size={38} /> : <AlertCircle size={38} />}
                  <div>
                    <h4>{confirmed ? 'ISCRIZIONE CONFERMATA' : verifying ? 'VERIFICA IN CORSO' : 'AZIONE RICHIESTA'}</h4>
                    <p>
                      {confirmed
                        ? 'La tua iscrizione al pellegrinaggio Korea 2027 – Piemonte e Svizzera risulta regolarmente confermata.'
                        : verifying
                          ? 'La ricevuta risulta caricata. La verifica del versamento sul conto corrente è ancora in corso.'
                          : !steps.registrationComplete
                            ? 'L’iscrizione non risulta ancora completa. Verifica i passaggi richiesti nella tua Area Riservata.'
                            : 'La ricevuta non risulta ancora caricata. Accedi alla tua Area Riservata per completare la procedura.'}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="public-registration-not-found">
                <AlertCircle size={46} />
                <h3>{status === 'error' ? 'Verifica non disponibile' : 'Codice non trovato'}</h3>
                <p>{result.message || 'Non risulta alcuna iscrizione associata a questo Codice Univoco.'}</p>
              </div>
            )}

            <button type="button" className="public-registration-modal-button" onClick={closeModal}>Chiudi</button>
          </section>
        </div>
      ) : null}
    </>
  );
}

type PilgrimageSong = {
  id: number;
  title: string;
  subtitle: string;
  duration: string;
  audioSrc: string;
  textPdfSrc: string;
  textImageSrc: string;
  extraTextImageSrc?: string;
  pronunciationLocalSrc?: string;
  officialMaterialTitle: string;
};

type OfficialSongMaterial = {
  title: string;
  audio?: string;
  textPdf?: string;
  pronunciationPdf?: string;
};

const normalizeSongTitle = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const parseOfficialSongMaterialsHtml = (html: string): OfficialSongMaterial[] => {
  if (typeof DOMParser === 'undefined') return [];
  const document = new DOMParser().parseFromString(html, 'text/html');
  const resolveUrl = (value?: string | null) => {
    if (!value) return '';
    try { return new URL(value, 'https://www.joinway.org/canti/').toString(); } catch { return ''; }
  };
  const resourceFromCell = (cell: Element, kind: 'audio' | 'pdf') => {
    const candidates = [
      cell.querySelector('audio[src]')?.getAttribute('src'),
      cell.querySelector('source[src]')?.getAttribute('src'),
      ...Array.from(cell.querySelectorAll('a[href]')).map((link) => link.getAttribute('href')),
    ].map(resolveUrl).filter(Boolean);
    if (kind === 'audio') {
      return candidates.find((url) => /\.mp3(?:$|[?#])/i.test(url)) || candidates.find((url) => /audio|mp3/i.test(url)) || candidates[0] || '';
    }
    return candidates.find((url) => /\.pdf(?:$|[?#])/i.test(url)) || candidates.find((url) => /pdf|download|file/i.test(url)) || candidates[0] || '';
  };

  return Array.from(document.querySelectorAll('tr')).flatMap((row) => {
    const cells = Array.from(row.querySelectorAll('th, td'));
    if (cells.length < 4) return [];
    const title = (cells[0].textContent || '').replace(/\s+/g, ' ').trim();
    if (!title || /titolo\s*canto/i.test(title)) return [];
    const audio = resourceFromCell(cells[1], 'audio');
    const textPdf = resourceFromCell(cells[2], 'pdf');
    const pronunciationPdf = resourceFromCell(cells[3], 'pdf');
    if (!audio && !textPdf && !pronunciationPdf) return [];
    return [{ title, audio, textPdf, pronunciationPdf }];
  });
};

const PILGRIMAGE_SONGS: PilgrimageSong[] = [
  {
    id: 2,
    title: 'Per amore dei miei fratelli',
    subtitle: 'Per amore dei miei fratelli',
    duration: '3:39',
    audioSrc: 'https://wyd2027way.com/canto/2/file/4?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/2/file/5?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/2/file/6?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/per-amore-dei-miei-fratelli.pdf',
    officialMaterialTitle: 'Per amore dei miei fratelli',
  },
  {
    id: 3,
    title: 'Andate e annunciate',
    subtitle: 'Andate e annunciate',
    duration: '3:13',
    audioSrc: 'https://wyd2027way.com/canto/3/file/7?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/3/file/8?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/3/file/9?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/andate-e-annunciate.pdf',
    officialMaterialTitle: 'Andate ad annunciare ai miei fratelli',
  },
  {
    id: 4,
    title: 'Voglio andare a Gerusalemme',
    subtitle: 'Voglio andare a Gerusalemme',
    duration: '4:11',
    audioSrc: 'https://wyd2027way.com/canto/4/file/10?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/4/file/11?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/4/file/12?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/voglio-andare-a-gerusalemme.pdf',
    officialMaterialTitle: 'Voglio andare a Gerusalemme',
  },
  {
    id: 5,
    title: 'Un grande segno',
    subtitle: 'Una gran señal',
    duration: '6:32',
    audioSrc: 'https://wyd2027way.com/canto/5/file/13?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/5/file/14?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/5/file/15?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/una-gran-senal.pdf',
    officialMaterialTitle: 'Una gran senal',
  },
  {
    id: 6,
    title: 'Che belle sono le tue tende',
    subtitle: 'Che belle sono le tue tende',
    duration: '5:55',
    audioSrc: 'https://wyd2027way.com/canto/6/file/16?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/6/file/17?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/6/file/18?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/che-belle-sono-le-tue-tende.pdf',
    officialMaterialTitle: 'Che belle sono le tue tende',
  },
  {
    id: 7,
    title: 'Tu sei più bello',
    subtitle: 'Tu sei più bello',
    duration: '4:43',
    audioSrc: 'https://wyd2027way.com/canto/7/file/19?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/7/file/20?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/7/file/21?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/tu-sei-piu-bello.pdf',
    officialMaterialTitle: 'Tu sei il più bello',
  },
  {
    id: 8,
    title: 'Grazie a Jahwè',
    subtitle: 'Grazie a Jahwè',
    duration: '6:07',
    audioSrc: 'https://wyd2027way.com/canto/8/file/22?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/8/file/23?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/8/file/24?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/grazie-a-jahwe.pdf',
    officialMaterialTitle: 'Grazie a Jahwe',
  },
  {
    id: 9,
    title: 'Gloria, gloria, gloria',
    subtitle: 'Io vengo a riunire',
    duration: '4:18',
    audioSrc: 'https://wyd2027way.com/canto/9/file/25?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/9/file/26?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/9/file/27?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/io-vengo-a-riunire.pdf',
    officialMaterialTitle: 'Io vengo a riunir',
  },
  {
    id: 10,
    title: 'Risuscitò',
    subtitle: 'Risuscitò',
    duration: '5:45',
    audioSrc: 'https://wyd2027way.com/canto/10/file/28?download=true',
    textPdfSrc: 'https://wyd2027way.com/canto/10/file/29?download=true',
    textImageSrc: 'https://wyd2027way.com/canto/10/file/30?download=true',
    pronunciationLocalSrc: '/canti/pronuncia/risuscito.pdf',
    officialMaterialTitle: 'Risuscitò',
  },
  {
    id: 11,
    title: "Santo – Roma 1977",
    subtitle: "",
    duration: "2:05",
    audioSrc: "https://wyd2027way.com/canto/11/file/31?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/11/file/32?download=true",
    officialMaterialTitle: "Santo – Roma 1977",
  },
  {
    id: 12,
    title: "Quanto sono amabili le tue dimore",
    subtitle: "Sal 84",
    duration: "2:54",
    audioSrc: "https://wyd2027way.com/canto/12/file/33?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/12/file/34?download=true",
    officialMaterialTitle: "Quanto sono amabili le tue dimore",
  },
  {
    id: 13,
    title: "Gridate con gioia",
    subtitle: "Is 12",
    duration: "3:36",
    audioSrc: "https://wyd2027way.com/canto/13/file/35?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/13/file/36?download=true",
    officialMaterialTitle: "Gridate con gioia",
  },
  {
    id: 14,
    title: "Dajenu",
    subtitle: "2 pagine",
    duration: "8:58",
    audioSrc: "https://wyd2027way.com/canto/14/file/37?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/14/file/38?download=true",
    extraTextImageSrc: "https://wyd2027way.com/canto/14/file/39?download=true",
    officialMaterialTitle: "Dajenu",
  },
  {
    id: 15,
    title: "Maria, casa di benedizione",
    subtitle: "",
    duration: "2:48",
    audioSrc: "https://wyd2027way.com/canto/15/file/40?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/15/file/41?download=true",
    officialMaterialTitle: "Maria, casa di benedizione",
  },
  {
    id: 16,
    title: "Benedetta sei tu, Maria",
    subtitle: "Lc 1,42-45",
    duration: "3:02",
    audioSrc: "https://wyd2027way.com/canto/16/file/42?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/16/file/43?download=true",
    officialMaterialTitle: "Benedetta sei tu, Maria",
  },
  {
    id: 17,
    title: "Alzo gli occhi verso i monti",
    subtitle: "Sal 121",
    duration: "4:33",
    audioSrc: "https://wyd2027way.com/canto/17/file/44?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/17/file/45?download=true",
    officialMaterialTitle: "Alzo gli occhi verso i monti",
  },
  {
    id: 18,
    title: "Giorno di riposo",
    subtitle: "Gv 8,51.56",
    duration: "1:25",
    audioSrc: "https://wyd2027way.com/canto/18/file/46?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/18/file/47?download=true",
    officialMaterialTitle: "Giorno di riposo",
  },
  {
    id: 19,
    title: "Evenu shalom alejem",
    subtitle: "",
    duration: "2:02",
    audioSrc: "https://wyd2027way.com/canto/19/file/48?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/19/file/49?download=true",
    officialMaterialTitle: "Evenu shalom alejem",
  },
  {
    id: 20,
    title: "Gerusalemme ricostruita",
    subtitle: "Tb 13,11-18",
    duration: "4:59",
    audioSrc: "https://wyd2027way.com/canto/20/file/50?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/20/file/51?download=true",
    officialMaterialTitle: "Gerusalemme ricostruita",
  },
  {
    id: 21,
    title: "Zaccheo",
    subtitle: "",
    duration: "4:47",
    audioSrc: "https://wyd2027way.com/canto/21/file/52?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/21/file/53?download=true",
    officialMaterialTitle: "Zaccheo",
  },
  {
    id: 22,
    title: "Chi è colei",
    subtitle: "Ct 8,5-7",
    duration: "2:20",
    audioSrc: "https://wyd2027way.com/canto/22/file/54?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/22/file/55?download=true",
    officialMaterialTitle: "Chi è colei",
  },
  {
    id: 23,
    title: "Guardate come è bello, gustate quanto è soave",
    subtitle: "Sal 133",
    duration: "4:20",
    audioSrc: "https://wyd2027way.com/canto/23/file/56?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/23/file/57?download=true",
    officialMaterialTitle: "Guardate come è bello, gustate quanto è soave",
  },
  {
    id: 24,
    title: "Lodate Iddio",
    subtitle: "Sal 150",
    duration: "2:52",
    audioSrc: "https://wyd2027way.com/canto/24/file/58?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/24/file/59?download=true",
    officialMaterialTitle: "Lodate Iddio",
  },
  {
    id: 25,
    title: "Lodate il Signore tutti i popoli della terra",
    subtitle: "Sal 117",
    duration: "2:23",
    audioSrc: "https://wyd2027way.com/canto/25/file/60?download=true",
    textPdfSrc: '',
    textImageSrc: "https://wyd2027way.com/canto/25/file/61?download=true",
    officialMaterialTitle: "Lodate il Signore tutti i popoli della terra",
  },
];

const KOREAN_SONGS: KoreanSong[] = [
  {
    id: 1,
    titleIt: 'Benedetta sei tu, Maria',
    titleKr: '복되신 당신, 마리아',
    videoSrc: 'https://drive.google.com/file/d/1mnNx2WRxY14Jiw_jJSi1TDqUlZvCe9xk/view?usp=sharing',
    sheetSrc: '/canti/benedetta-sei-tu-maria-testo-accordi.png',
  },
  {
    id: 2,
    titleIt: 'Una donna vestita di sole',
    titleKr: '태양을 입은 한 여인',
    note: '2 pagine',
    videoSrc: 'https://drive.google.com/file/d/1lPHFLyrJQV5Q8gHFFpKNI99485GPhZJN/view?usp=sharing',
  },
  {
    id: 3,
    titleIt: 'Le onde della morte mi avvolgevano',
    titleKr: '죽음의 물결이 나를 에워쌌네',
    videoSrc: 'https://drive.google.com/file/d/1bdP3iOYPpwH9OElYkkFr3vUFL6Vs9KB7/view?usp=sharing',
    sheetSrc: '/canti/le-onde-della-morte-mi-avvolgevano-testo-accordi.png',
  },
  {
    id: 4,
    titleIt: 'Guardate come è bello',
    titleKr: '보라, 얼마나 아름다운가',
    videoSrc: 'https://drive.google.com/file/d/17Cu2oZWRT_qLxq3j93MRWtbQELjgQxlg/view?usp=sharing',
    sheetSrc: '/canti/guardate-come-e-bello-testo-accordi.png',
  },
  {
    id: 5,
    titleIt: 'Gerusalemme ricostruita',
    titleKr: '재건된 예루살렘',
    videoSrc: 'https://drive.google.com/file/d/1S6a4PqvvlpTc_pMUK7hIiN2r74NLWfK_/view?usp=sharing',
    sheetSrc: '/canti/gerusalemme-ricostruita-testo-accordi.png',
  },
  {
    id: 6,
    titleIt: 'Andate ed annunziate ai miei fratelli',
    titleKr: '가서 내 형제들에게 전하여라',
    sheetSrc: '/canti/andate-ed-annunziate-ai-miei-fratelli-testo-accordi.png',
  },
  {
    id: 7,
    titleIt: 'Salve Regina dei cieli',
    titleKr: '하늘의 모후님',
    videoSrc: 'https://drive.google.com/file/d/1dx3jsOhpjlw-kNExA8q25tgIVHQue3yH/view?usp=sharing',
    sheetSrc: '/canti/salve-regina-dei-cieli-testo-accordi.png',
  },
];

const RESERVED_AREA_READING_STEPS = [
  {
    title: '⏰ IMPORTANTE – Chiusura iscrizioni del pellegrinaggio vocazionale Piemonte e Svizzera',
    text: 'Questo avviso riguarda esclusivamente l’iscrizione al pellegrinaggio vocazionale Korea 2027 organizzato dal Cammino Neocatecumenale per il gruppo Piemonte e Svizzera; non riguarda la chiusura delle iscrizioni internazionali alla GMG di Seoul 2027. Le iscrizioni al nostro pellegrinaggio si chiuderanno definitivamente il 30 ottobre 2026. Per chi si iscrive a partire dal 20/10, la registrazione e il relativo versamento della quota devono essere effettuati tassativamente entro il 30/10, pena la non accettazione della domanda. Per chi si è invece iscritto prima del 20/10, restano valide le scadenze precedentemente comunicate, fermo restando il termine ultimo e improrogabile del 30/10. La chiusura è necessaria per definire il costo finale del pellegrinaggio e rispettare gli accordi contrattuali già assunti; non sarà quindi possibile prorogare i termini.',
  },
  {
    title: 'ATTENZIONE: creare l’account non basta',
    text: 'Registrarsi all’Area Riservata serve solo per creare l’accesso personale. NON significa essere iscritti al pellegrinaggio Korea 2027. Dopo l’accesso devi continuare fino alla sezione “Iscrizione Pellegrinaggi”.',
  },
  {
    title: '1. Scegli e completa il profilo',
    text: 'Premi “Leggi prima di registrarti”, scegli il profilo corretto e completa i dati anagrafici richiesti. Il profilo è importante, ma da solo non costituisce iscrizione al pellegrinaggio.',
  },
  {
    title: '2. Iscriviti al pellegrinaggio',
    text: 'Dopo aver creato o aperto il profilo, vai nella sezione “Iscrizione Pellegrinaggi”. Se Korea 2027 è l’unico pellegrinaggio disponibile, la selezione avviene automaticamente: completa comunque tutti i passaggi dell’iscrizione.',
  },
  {
    title: '3. Documenti',
    text: 'I documenti richiesti vanno inseriti nella sezione Documenti. Se non hai ancora il passaporto in regola, indica subito la tua situazione e le date eventualmente fissate. I dati definitivi del passaporto valido devono essere inseriti entro il 15 aprile 2027, senza eccezioni. Non attendere il rilascio del documento per comunicare lo stato.',
  },
  {
    title: '4. Bonifico: prima la distinta, poi il pagamento',
    text: 'Per quote e rate entra in “Bonifici e versamenti” nell’Area Riservata: Korea 2027 è già selezionato automaticamente. Prima di effettuare il pagamento genera il Codice Bonifico e salva la distinta con le quote. Il partecipante ordinario associa soltanto la propria quota. Eccezione per DUE partecipanti con profili separati: ciascuno salva prima la propria distinta, poi uno dei due può effettuare un solo bonifico indicando ENTRAMBI i codici nella causale; il sistema gestisce automaticamente anche questa modalità. Per una distinta unica con più quote serve invece un profilo abilitato (genitore, accompagnatore, responsabile o coniuge partecipante, nei limiti delle persone associate). Dopo il bonifico torna in “Ho già effettuato bonifico” → “Con codice”, recupera la distinta, indica la data e carica la ricevuta bancaria ufficiale, non uno screenshot. Il codice deve essere identico nella causale. I bonifici senza codice sono riservati soltanto alle donazioni libere. Compilare e caricare quanto richiesto spetta a chi versa: così si evitano controlli manuali dell’amministrazione.',
  },
];


type StatusBadgeType = 'updated' | 'new';

const StatusBadge = ({ type }: { type: StatusBadgeType }) => {
  const updated = type === 'updated';
  return (
    <span className={`site-status-badge ${updated ? 'site-status-badge--updated' : 'site-status-badge--new'}`}>
      <span className="site-status-badge-dot" aria-hidden="true" />
      <span>{updated ? 'AGGIORNATO' : 'NUOVO'}</span>
    </span>
  );
};

// Un solo elenco di istruzioni per la pagina e il pannello di approfondimento.
const KOREA_PAYMENT_STEPS = [
  {
    number: 1,
    Icon: UserRound,
    title: 'Entra nell’Area Riservata',
    short: 'Controlla se puoi pagare solo per te o per più persone.',
    detail: 'Accedi con il tuo profilo. Il partecipante ordinario prepara la distinta solo per sé. Se due persone (fratelli, amici o fidanzati) desiderano un unico bonifico, ciascuna prepara la propria distinta; il bonifico con due codici è una modalità distinta dal pagamento multiplo con profilo abilitato. Un genitore, accompagnatore o responsabile abilitato può includere le persone associate; un coniuge partecipante può includere l’altro coniuge se consentito.',
  },
  {
    number: 2,
    Icon: FileText,
    title: 'Apri “Bonifici e versamenti”',
    short: 'Korea 2027 è già selezionato: non devi sceglierlo.',
    detail: 'Apri “Bonifici e versamenti” e scegli “Devo ancora fare il bonifico”. Poiché è attivo un solo pellegrinaggio, Korea 2027 viene selezionato automaticamente.',
  },
  {
    number: 3,
    Icon: KeyRound,
    title: 'Genera codice e distinta',
    short: 'Prima del bonifico, indica le quote consentite e salva la distinta.',
    detail: 'Se paghi per te, associa la tua quota. Per due partecipanti con profili separati, OGNUNO genera e salva la PROPRIA distinta e ottiene il proprio codice, prima che uno dei due effettui un unico bonifico. Se hai un profilo abilitato ai pagamenti multipli, puoi invece creare UNA distinta, selezionare ogni partecipante autorizzato e indicare l’importo di ciascuno. Un unico codice creato per un singolo non ripartisce somme fra altre persone.',
  },
  {
    number: 4,
    Icon: Landmark,
    title: 'Esegui il bonifico',
    short: 'Solo ora paga: codice esatto nella causale bancaria.',
    detail: 'Solo dopo aver salvato le distinte esegui il bonifico. Normalmente riporta il codice esatto della distinta. Nel caso di DUE persone con due distinte personali, una sola può effettuare il bonifico della somma riportando nella causale TUTTI E DUE i codici, separati da uno spazio: NON basta il codice di chi paga. Il sistema riconosce automaticamente entrambi i codici nella causale. Per quote e rate non usare la procedura senza codice, riservata alle donazioni libere.',
  },
  {
    number: 5,
    Icon: UploadCloud,
    title: 'Carica la ricevuta',
    short: 'Dal tuo profilo recupera la distinta e carica la ricevuta bancaria, non screenshot.',
    detail: 'Dopo il pagamento torna in “Bonifici e versamenti” → “Ho già effettuato bonifico” → “Con codice”. Seleziona la distinta già salvata, indica la data e carica la ricevuta ufficiale rilasciata dalla banca (preferibilmente PDF), non uno screenshot. Se il bonifico riguarda due partecipanti con due codici, ciascuno accede al proprio profilo e carica la stessa ricevuta bancaria, associandola alla propria distinta personale. Non inviare la ricevuta via email o WhatsApp. Quando l’amministrazione importerà l’estratto conto, i codici permetteranno il riscontro delle quote e la segnalazione delle anomalie.',
  },
] as const;

function App() {
  const [route, setRoute] = useState(() => ({ ...getSiteRoute(), smooth: false }));
  const currentPage = route.page;
  const [isReservedGuideOpen, setIsReservedGuideOpen] = useState(false);
  const [isReservedReadingOpen, setIsReservedReadingOpen] = useState(false);
  const [reservedReadingStep, setReservedReadingStep] = useState(0);
  const [isBankDetailsOpen, setIsBankDetailsOpen] = useState(false);
  const [bankDetailsPurpose, setBankDetailsPurpose] = useState<'quote' | 'donazione'>('quote');
  const [openVideoId, setOpenVideoId] = useState<number | null>(1);
  const [expandedSongKey, setExpandedSongKey] = useState<string | null>(null);
  const [songSearch, setSongSearch] = useState('');
  const [audioErrorKey, setAudioErrorKey] = useState<string | null>(null);
  const [songViewer, setSongViewer] = useState<{ type: 'video' | 'sheet'; title: string; src: string } | null>(null);
  const [officialSongMaterials, setOfficialSongMaterials] = useState<Record<string, OfficialSongMaterial>>({});
  const [officialSongMaterialsLoading, setOfficialSongMaterialsLoading] = useState(false);
  const [tutorialViewer, setTutorialViewer] = useState<TutorialViewer | null>(null);
  const [sheetZoom, setSheetZoom] = useState(1);
  const sheetViewportRef = useRef<HTMLDivElement | null>(null);
  const sheetPointersRef = useRef(new Map<number, { x: number; y: number }>());
  const sheetPinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);
  const sheetPanLastRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const syncRoute = (event: Event) => {
      const next = getSiteRoute();
      // Elimina un'ancora estranea alla pagina, ad esempio /#donazioni.
      if (window.location.hash && !next.sectionId) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
      const smooth = event.type === 'site-route-change' && (event as CustomEvent).detail?.smooth !== false;
      setRoute({ ...next, smooth });
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('site-route-change', syncRoute);
    if (window.location.hash && !getSiteRoute().sectionId) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('site-route-change', syncRoute);
    };
  }, []);

  useLayoutEffect(() => {
    const { sectionId, page, smooth } = route;
    const target = sectionId && sectionId !== 'home'
      ? document.getElementById(sectionId === 'prima-accesso' ? 'donazioni' : sectionId)
      : null;
    const top = target && target.getClientRects().length
      ? Math.max(0, target.getBoundingClientRect().top + window.scrollY - 92)
      : 0;
    // La Home senza ancora deve iniziare sempre dal titolo, senza ripristinare lo scroll precedente.
    const animate = smooth && !(page === 'home' && top === 0) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: animate ? 'smooth' : 'instant' });
  }, [route]);

  const startReservedAreaReading = () => {
    navigateToSection('area-riservata');
    setReservedReadingStep(0);
    window.setTimeout(() => setIsReservedReadingOpen(true), 360);
  };

  const completeReservedAreaReading = () => {
    setIsReservedReadingOpen(false);
    window.setTimeout(() => navigateToSection('passaporti'), 120);
  };

  const continueAfterPassportReading = () => {
    navigateToSection('visti-passaporti');
  };

  const continueAfterVisaPassportInfo = () => {
    navigateToSection('area-riservata');
  };

  const openReservedAreaChoice = () => {
    window.dispatchEvent(new CustomEvent('reserved-area-choice:open'));
  };

  const completeReservedProfileGuide = () => {
    setIsReservedGuideOpen(false);
    window.setTimeout(() => navigateToSection('reserved-area-entry'), 120);
  };

  useEffect(() => {
    const handleReservedAreaReading = () => startReservedAreaReading();
    window.addEventListener('reserved-area-reading:start', handleReservedAreaReading);
    return () => window.removeEventListener('reserved-area-reading:start', handleReservedAreaReading);
  }, []);

  useEffect(() => {
    if (!isReservedReadingOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isReservedReadingOpen]);

  useEffect(() => {
    if (!tutorialViewer) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [tutorialViewer]);

  useEffect(() => {
    if (currentPage !== 'canti' || Object.keys(officialSongMaterials).length > 0) return;
    let disposed = false;
    setOfficialSongMaterialsLoading(true);

    const indexMaterials = (songs: OfficialSongMaterial[]) => {
      const indexed: Record<string, OfficialSongMaterial> = {};
      songs.forEach((item) => {
        if (!item?.title) return;
        indexed[normalizeSongTitle(item.title)] = item;
      });
      if (!disposed && Object.keys(indexed).length > 0) setOfficialSongMaterials(indexed);
      return Object.keys(indexed).length > 0;
    };

    const loadMaterials = async () => {
      try {
        const response = await fetch('/api/canti-coreano', { headers: { Accept: 'application/json' } });
        if (response.ok) {
          const payload = await response.json();
          if (payload?.ok && Array.isArray(payload.songs) && indexMaterials(payload.songs)) return;
        }
      } catch {
        // In sviluppo locale l'endpoint Vercel non è disponibile: usa il proxy Vite qui sotto.
      }

      try {
        const response = await fetch('/joinway-canti-source', { headers: { Accept: 'text/html' } });
        if (!response.ok) return;
        const html = await response.text();
        indexMaterials(parseOfficialSongMaterialsHtml(html));
      } catch {
        // I materiali già presenti restano disponibili anche se la fonte esterna non risponde.
      }
    };

    loadMaterials().finally(() => {
      if (!disposed) setOfficialSongMaterialsLoading(false);
    });

    return () => { disposed = true; };
  }, [currentPage]);

  const openSongViewer = (type: 'video' | 'sheet', song: KoreanSong) => {
    const src = type === 'video' ? song.videoSrc : song.sheetSrc;
    if (!src) return;
    setSheetZoom(1);
    sheetPointersRef.current.clear();
    sheetPinchStartRef.current = null;
    sheetPanLastRef.current = null;
    setSongViewer({ type, title: song.titleIt, src });
  };

  useEffect(() => {
    const viewport = sheetViewportRef.current;
    if (!viewport || songViewer?.type !== 'sheet') return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.deltaY < 0 ? 0.1 : -0.1;
      setSheetZoom((value) => Math.min(3, Math.max(0.6, Number((value + step).toFixed(2)))));
    };

    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', handleWheel);
  }, [songViewer]);

  return (
    <div className={`min-h-screen site-shell theme-verso-la-luce site-page site-page-${currentPage}`}>
      <SiteMotion />
      <Navigation />
      <PageIntro page={currentPage} />

      {/* ✅ Pulsante chat custom (Tawk launcher nascosto) */}
     

      


      <section id="home" data-page="home" className="page-section hero-section min-h-screen relative flex items-center justify-center">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: 'url(/images/maria.png)',
          }}
        >
          <div className="absolute inset-0 bg-black/40"></div>
        </div>
        <div className="hero-copy relative z-10 text-center px-4 max-w-[94vw] mx-auto pt-24 sm:pt-16 -translate-y-[202px] sm:-translate-y-[96px] md:-translate-y-[72px]">
          <div className="hero-title-wrap space-y-2 sm:space-y-3">
            {SITE_CONFIG.heroTitleLines.map((line, index) => {
              const isFirst = index === 0;
              const isLast = index === SITE_CONFIG.heroTitleLines.length - 1;
              const titleClass = isFirst
                ? 'text-[clamp(2rem,9.8vw,6.2rem)] sm:text-[clamp(2.7rem,14vw,6.5rem)]'
                : isLast
                  ? 'text-[clamp(2.15rem,10.4vw,6.2rem)] sm:text-[clamp(3rem,16vw,7.5rem)]'
                  : 'text-[clamp(2.45rem,11.6vw,7rem)] sm:text-[clamp(3rem,16vw,7.5rem)]';

              if (isLast && line.includes(' - ')) {
                const [left, right] = line.split(' - ');
                return (
                  <div
                    key={`${line}-${index}`}
                    className={`font-serif text-white font-bold leading-none tracking-tight ${titleClass}`}
                    style={{ textShadow: '4px 4px 8px rgba(0,0,0,0.8)' }}
                  >
                    <span className="hidden min-[560px]:inline">{left} - {right}</span>
                    <span className="inline min-[560px]:hidden">
                      <span className="block">{left}</span>
                      <span className="block">-</span>
                      <span className="block">{right}</span>
                    </span>
                  </div>
                );
              }

              return (
                <h1
                  key={`${line}-${index}`}
                  className={`font-serif text-white font-bold leading-none tracking-tight ${titleClass}`}
                  style={{ textShadow: '4px 4px 8px rgba(0,0,0,0.8)' }}
                >
                  {line}
                </h1>
              );
            })}
            <p
              className="text-white/95 text-[clamp(1rem,4.6vw,1.65rem)] sm:text-[clamp(1.1rem,3.2vw,1.85rem)] font-medium tracking-[0.18em] uppercase pt-3"
              style={{ textShadow: '3px 3px 6px rgba(0,0,0,0.75)' }}
            >
              Cammino Neocatecumenale
            </p>
          </div>
        </div>
        <div className="v131-hero-actions">
          <div id="v131-mobile-news-slot" className="v131-mobile-news-slot" />
        <button type="button" className="hero-scroll-cue v122-scroll-cue" onClick={()=>document.getElementById('giorni-alla-partenza')?.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}>
          <span>Scorri per scoprire tutte le sezioni</span><ChevronDown className="h-6 w-6" aria-hidden="true" />
        </button>
        </div>
      </section>

      <section id="giorni-alla-partenza" data-page="home" className="page-section content-section section-countdown py-20 bg-black">
        <div className="container mx-auto px-4">
          <div className="text-center mb-10">
            <h2 className="text-4xl md:text-5xl font-serif text-white font-bold tracking-wider mb-4">
              Giorni alla GMG internazionale
            </h2>
            <p className="text-white/80 mt-4 text-lg md:text-xl">
              Il conto alla rovescia indica l&apos;inizio della GMG internazionale a Seoul, previsto per il <span className="font-bold text-white">3 agosto 2027</span>. Le date di partenza dei gruppi restano invece in definizione.
            </p>
            <div className="w-32 h-1 bg-amber-600 mx-auto mt-4"></div>
          </div>

          <div className="flex justify-center">
            <FlipCountdown target={new Date('2027-08-03T00:00:00+02:00')} />
          </div>
        </div>
      </section>


      <section id="home-sezioni" data-page="home" className="page-section home-sections-hub">
        <div className="container mx-auto px-4">
          <div className="home-hub-heading">
            <p>Informazioni principali</p>
            <h2>Scegli cosa vuoi consultare</h2>
          </div>
          <div className="home-hub-grid">
            {([
              ['Pellegrinaggio Korea 2027', 'Iscrizione del gruppo, GMG e incontro vocazionale', 'gmg-2027-iscrizione', null],
              ['Passaporti e visti', 'Aggiorna subito lo stato del passaporto. Dati entro il 15 aprile 2027.', 'passaporti', 'updated'],
              ['Area Riservata', 'Profilo, iscrizione, documenti e versamenti personali', 'area-riservata', null],
              ['Installa la web app', 'Icona sul cellulare, tutorial e notifiche push', 'installa-app', null],
              ['Canti 2027', 'Audio, testi, accordi e video karaoke', 'canti-in-coreano', 'new'],
              ['Rate e calendario', 'Importi, scadenze e calendario del pellegrinaggio', 'rate-pellegrinaggio', 'updated'],
              ['Posti e lista d’attesa', 'Disponibilità dei posti e richiesta di inserimento in lista d’attesa', 'posti-lista-attesa', 'new'],
              ['Centro Vocazionale Femminile', 'Piemonte e Svizzera · Incontri, visite e pellegrinaggi', 'centro-vocazionale', 'new'],
              ['Versamenti e donazioni', 'Guida ai bonifici, dati bancari e indicazioni per la Svizzera', 'donazioni', null],
            ] as Array<[string, string, string, StatusBadgeType | null]>).map(([title, description, target, badge], index) => (
              <button
                key={target}
                type="button"
                className="home-hub-card"
                onClick={() => target === 'area-riservata' ? openReservedAreaChoice() : navigateToSection(target)}
              >
                <span className="home-hub-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="home-hub-card-copy">
                  <span className="home-hub-title-row">
                    <strong>{title}</strong>
                    {badge ? <StatusBadge type={badge as StatusBadgeType} /> : null}
                  </span>
                  <small>{description}</small>
                </span>
                <span className="home-hub-arrow" aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="gmg-2027-iscrizione" data-page="pellegrinaggio" className="page-section content-section section-registration py-20 bg-stone-100">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto">
            <div id="invito-santo-padre" className="papal-invitation-card mx-auto mb-12 max-w-4xl overflow-hidden rounded-2xl border-2 border-amber-500 bg-gradient-to-br from-amber-50 via-white to-sky-50 text-left shadow-lg">
              <div className="px-4 py-4 sm:px-6 sm:py-5">
                <div className="mb-2 flex justify-center"><StatusBadge type="new" /></div>
                <p className="papal-invitation-title text-center text-sm font-extrabold uppercase tracking-wide text-amber-800 sm:text-base">
                  Invito del Santo Padre alla GMG Seoul 2027
                </p>
                <p className="papal-invitation-copy mt-3 text-center text-base font-semibold leading-relaxed text-gray-800">
                  Il <strong>22 ottobre 2026</strong> si aprono ufficialmente le iscrizioni internazionali alla GMG di Seoul 2027.
                </p>
              </div>
              <div className="aspect-video w-full bg-black">
                <iframe
                  src="https://www.youtube-nocookie.com/embed/yr_PK5uBjMM?autoplay=0&rel=0&playsinline=1"
                  title="Invito del Santo Padre ai giovani per la GMG Seoul 2027"
                  className="h-full w-full"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            </div>

            <div className="text-center mb-12">
              <div className="flex items-center justify-center">
                <h2 className="text-4xl md:text-5xl font-serif font-bold tracking-wider">
                  ISCRIZIONI AL PELLEGRINAGGIO VOCAZIONALE KOREA 2027
                </h2>
              </div>
              <div className="w-32 h-1 bg-amber-600 mx-auto mt-4"></div>
            </div>

            <div className="bg-white rounded-3xl shadow-xl border border-gray-200 p-6 sm:p-8 md:p-12 space-y-6 text-center">
              <p className="text-2xl font-bold leading-snug text-gray-700 md:text-3xl">
                Gruppo Piemonte e Svizzera<br />
                Cammino Neocatecumenale
              </p>

              <div className="mx-auto max-w-3xl rounded-2xl border border-sky-300 bg-sky-50 px-4 py-4 text-left shadow-sm sm:px-6 sm:py-5">
                <p className="text-center text-sm font-extrabold uppercase tracking-wide text-sky-800 sm:text-base">
                  Iscrizione al nostro pellegrinaggio
                </p>
                <div className="mt-3 space-y-3 text-base leading-relaxed text-sky-950 sm:text-lg">
                  <p>
                    Questa sezione riguarda <strong>esclusivamente l&apos;iscrizione al pellegrinaggio vocazionale Korea 2027 organizzato per il gruppo Piemonte e Svizzera del Cammino Neocatecumenale</strong>. È distinta dall&apos;iscrizione internazionale alla GMG di Seoul 2027, che si apre ufficialmente il <strong>22 ottobre 2026</strong>.
                  </p>
                  <p>
                    Il nostro pellegrinaggio si svolge nello stesso periodo della GMG e comprende un cammino di preparazione, la partecipazione alla <strong>Veglia con il Santo Padre del 7 agosto</strong>, alla <strong>Santa Messa dell&apos;8 agosto</strong> e all&apos;<strong>Incontro Vocazionale del 9 agosto 2027</strong> con gli iniziatori e l&apos;Équipe Internazionale del Cammino Neocatecumenale.
                  </p>
                </div>
              </div>


              <div className="mx-auto max-w-3xl rounded-2xl border-2 border-red-600 bg-red-50 px-4 py-4 text-left shadow-md sm:px-6 sm:py-5">
                <p className="text-center text-sm font-extrabold uppercase tracking-wide text-red-700 sm:text-base">
                  ⏰ Importante – Chiusura iscrizioni del pellegrinaggio vocazionale Piemonte e Svizzera
                </p>
                <div className="mt-3 space-y-3 text-base font-semibold leading-relaxed text-red-950 sm:text-lg">
                  <p>
                    Si ricorda che le iscrizioni al <strong>pellegrinaggio vocazionale Korea 2027 del gruppo Piemonte e Svizzera</strong> si chiuderanno definitivamente il <strong>30 ottobre 2026</strong>. Questa scadenza riguarda il nostro pellegrinaggio organizzato dal Cammino Neocatecumenale e <strong>non la registrazione internazionale alla GMG</strong>.
                  </p>
                  <p>
                    Per chi si iscrive a partire dal <strong>20/10</strong>, la registrazione e il relativo versamento della quota devono essere effettuati tassativamente entro il <strong>30/10</strong>, pena la non accettazione della domanda. Per chi si è invece iscritto prima del <strong>20/10</strong>, restano valide le scadenze precedentemente comunicate, fermo restando il termine ultimo e improrogabile del <strong>30/10</strong>.
                  </p>
                  <p>
                    La chiusura è necessaria per definire il costo finale del pellegrinaggio e rispettare gli accordi contrattuali già assunti. Il mancato rispetto delle scadenze comporterebbe un aumento dei costi per tutti i partecipanti; per questo motivo, <strong>non sarà possibile in alcun modo prorogare i termini</strong>.
                  </p>
                </div>
              </div>

                <div className="mx-auto max-w-3xl rounded-xl border-2 border-red-500 bg-red-50 px-3 py-3 text-left shadow-sm sm:px-4 sm:py-4">
                <p className="whitespace-nowrap text-center text-sm font-extrabold uppercase leading-tight tracking-wide text-red-800 sm:text-base md:text-lg">
                  Informazioni
                </p>
                <div className="mt-3 space-y-2 text-sm leading-relaxed text-gray-900 sm:text-base">
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
                    <span className="font-extrabold text-amber-900">Partecipanti di 13 e 14 anni:</span>{' '}
                    il pellegrinaggio è aperto anche ai ragazzi di 13 e 14 anni, a condizione che siano già inseriti in una comunità del Cammino Neocatecumenale. Per situazioni diverse o particolari, inviare una email all&apos;organizzazione all&apos;indirizzo:
                    <span
                      className="mt-1 block whitespace-nowrap font-bold"
                      style={{ fontSize: 'clamp(9.5px, 2.8vw, 16px)', letterSpacing: '-0.02em' }}
                    >
                      {SITE_CONFIG.email}
                    </span>
                  </p>
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
                    <span className="font-extrabold text-amber-900">Partecipanti minorenni:</span>{' '}
                    poiché in Corea la maggiore età si raggiunge a 19 anni, anche i partecipanti di 18 anni dovranno presentare il modello firmato dai genitori.
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <details className="group mx-auto max-w-3xl overflow-hidden rounded-xl border-2 border-amber-600 bg-white text-left shadow-sm">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-bold text-amber-900 transition-colors hover:bg-amber-50 [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex items-center gap-2">
                      <FileText size={19} />
                      Info viaggio
                    </span>
                    <ChevronDown className="h-5 w-5 shrink-0 transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <div className="space-y-4 border-t border-amber-200 bg-amber-50/40 p-4 sm:p-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-gray-200 bg-white px-4 py-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Periodo indicativo del pellegrinaggio</p>
                        <p className="mt-1 text-lg font-extrabold text-gray-900">Fine luglio – 10/12 agosto 2027</p>
                        <p className="mt-1 text-sm leading-relaxed text-gray-600">
                          Le partenze potranno essere scaglionate in più gruppi, indicativamente tra il <span className="font-bold">30 e il 31 luglio</span>, in base ai voli che verranno confermati. I rientri potranno avvenire indicativamente il <span className="font-bold">10, 11 o 12 agosto</span>. Sono date ancora in fase di definizione.
                        </p>
                      </div>
                      <div className="rounded-xl border-2 border-red-400 bg-red-50 px-4 py-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-red-800">Prima rata</p>
                        <p className="mt-1 text-base font-extrabold leading-relaxed text-red-950">Condizione necessaria per confermare il posto</p>
                        <p className="mt-1 text-sm font-semibold leading-relaxed text-red-900">Importo e scadenza aggiornati sono indicati in Rate → Rateizzo.</p>
                      </div>
                    </div>
                    <div className="rounded-xl border-2 border-sky-400 bg-sky-50 px-4 py-4 text-sky-950 shadow-sm">
                      <p className="text-base font-extrabold sm:text-lg">GMG internazionale e incontro vocazionale</p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-3">
                        <div className="rounded-lg bg-white px-3 py-3 ring-1 ring-sky-200">
                          <p className="text-xs font-bold uppercase tracking-wide text-sky-700">3–8 agosto 2027</p>
                          <p className="mt-1 text-sm font-semibold">Giornata Mondiale della Gioventù a Seoul</p>
                        </div>
                        <div className="rounded-lg bg-white px-3 py-3 ring-1 ring-sky-200">
                          <p className="text-xs font-bold uppercase tracking-wide text-sky-700">7–8 agosto</p>
                          <p className="mt-1 text-sm font-semibold">Veglia il 7 e Santa Messa con il Santo Padre l&apos;8</p>
                        </div>
                        <div className="rounded-lg bg-white px-3 py-3 ring-1 ring-sky-200">
                          <p className="text-xs font-bold uppercase tracking-wide text-sky-700">9 agosto</p>
                          <p className="mt-1 text-sm font-semibold">Incontro vocazionale del Cammino Neocatecumenale</p>
                        </div>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed sm:text-base">
                        Come Cammino Neocatecumenale parteciperemo alla <span className="font-bold">Veglia</span> e alla <span className="font-bold">Santa Messa con il Santo Padre</span>; il giorno successivo parteciperemo all&apos;<span className="font-bold">incontro vocazionale</span>.
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 text-amber-950">
                      <p className="font-extrabold">Programma e costo complessivo ancora in definizione</p>
                      <p className="mt-2 text-sm leading-relaxed sm:text-base">
                        Il programma completo del pellegrinaggio sarà pubblicato prossimamente. La cifra totale non è ancora definita perché la quotazione dei voli non è stata ancora confermata.
                      </p>
                      <p className="mt-2 text-sm font-semibold leading-relaxed sm:text-base">
                        Le richieste sono moltissime e le disponibilità sono limitate, soprattutto per i gruppi: per questo le partenze e i rientri potranno essere distribuiti su voli e giorni diversi.
                      </p>
                    </div>

                    <div className="rounded-xl border-2 border-red-500 bg-red-50 px-4 py-4 text-red-950 shadow-sm">
                      <p className="text-base font-extrabold sm:text-lg">Prima rata: condizione necessaria per confermare il posto</p>
                      <p className="mt-2 text-sm font-semibold leading-relaxed sm:text-base">
                        Chi non ha versato la prima rata non ha il posto garantito. Il versamento della prima rata è una condizione necessaria e non negoziabile per confermare il posto.
                      </p>
                      <p className="mt-2 text-sm leading-relaxed sm:text-base">
                        Per importi e scadenze aggiornati consulta <span className="font-extrabold">Rate → Rateizzo</span>. Le rate già scadute, se non ancora saldate, restano dovute.
                      </p>
                      <p className="mt-2 text-sm font-bold leading-relaxed sm:text-base">La quota totale di partecipazione non è ancora definita.</p>
                    </div>
                  </div>
                </details>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => navigateToSection('area-riservata')}
                    className="inline-flex items-center justify-center bg-amber-600 text-white px-8 py-4 rounded-lg font-semibold transition-colors hover:bg-amber-700"
                  >
                    Iscriviti dall&apos;area riservata
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="passaporti" data-page="documenti" className="page-section content-section passport-alerts py-16 md:py-20 bg-slate-950 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.16),transparent_45%)]" aria-hidden="true" />
        <div className="container relative mx-auto px-4">
          <div className="mx-auto max-w-5xl">
            <div className="text-center">
              <span className="passport-important-badge inline-flex items-center rounded-full bg-red-600 px-3 py-1 text-xs font-extrabold tracking-wider text-white shadow-lg">
                AVVISO IMPORTANTE
              </span>
              <h2 className="mt-4 text-3xl md:text-5xl font-serif font-bold tracking-wide text-white">
                🛂 PASSAPORTO — KOREA 2027
              </h2>
              <div className="mt-4 h-1 w-32 bg-amber-500 mx-auto" />
              <p className="mt-5 text-base md:text-lg leading-relaxed text-white/85">
                Aggiornamento importante: indica subito la situazione del tuo passaporto nell&apos;Area Riservata, anche se non lo hai ancora ricevuto.
              </p>
            </div>

            <div className="mt-9 grid gap-6 lg:grid-cols-2">
              <article className="passport-alert-card rounded-3xl border-2 border-amber-400/70 bg-white px-5 py-6 shadow-2xl sm:px-7 sm:py-8">
                <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-slate-950">
                  🛂 IMPORTANTE – Validità del passaporto per Korea 2027
                </h3>
                <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-slate-800">
                  <p>
                    Per entrare in Corea del Sud, <strong>non è sufficiente che il passaporto sia valido durante il viaggio</strong>.
                  </p>
                  <p>
                    Secondo le attuali indicazioni della Farnesina, per i cittadini italiani che viaggiano senza visto è richiesta una <strong>validità residua del passaporto di almeno 3 mesi</strong>.
                  </p>
                  <p>
                    Per maggiore sicurezza, considerando eventuali scali internazionali, richieste delle compagnie aeree o imprevisti, <strong>si raccomanda una validità residua di almeno 6 mesi dalla data di rientro</strong>.
                  </p>
                  <p>
                    Per il pellegrinaggio <strong>Korea 2027</strong>, considerando il rientro entro il 12 agosto 2027:
                  </p>
                  <ul className="list-disc space-y-2 pl-5">
                    <li><strong>Scadenza minima consigliata:</strong> 12 febbraio 2028 (6 mesi).</li>
                    <li>Chi ha un passaporto con scadenza precedente è invitato a verificarne i requisiti ed eventualmente provvedere al rinnovo.</li>
                  </ul>
                  <p>
                    <strong>Attenzione:</strong> per i partecipanti con cittadinanza diversa da quella italiana potrebbero essere previste condizioni differenti.
                  </p>
                  <p>Le disposizioni saranno soggette a verifica prima della partenza.</p>
                  <p className="pt-1 font-semibold">
                    Fonte ufficiale:{' '}
                    <a
                      href="https://www.viaggiaresicuri.it/find-country/country/KOR"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="passport-source-link text-blue-700 underline decoration-2 underline-offset-2 hover:text-blue-900"
                    >
                      Farnesina – Viaggiare Sicuri, Corea del Sud
                    </a>
                  </p>
                </div>
              </article>

              <article className="passport-alert-card rounded-3xl border-2 border-red-400/70 bg-white px-5 py-6 shadow-2xl sm:px-7 sm:py-8">
                <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-slate-950">
                  🛂 AGGIORNAMENTO – Situazione del passaporto
                </h3>
                <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-slate-800">
                  <div className="rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-4 text-red-950">
                    <p className="text-sm font-extrabold uppercase tracking-wide text-red-800">Scadenza inderogabile</p>
                    <p className="mt-1 text-2xl font-extrabold sm:text-3xl">15 aprile 2027</p>
                    <p className="mt-2 font-semibold">Entro questa data devono essere inseriti tutti i dati del passaporto in regola per il viaggio.</p>
                  </div>
                  <p><strong>Oltre il 50% dei partecipanti non ha ancora inserito alcuna informazione sulla situazione del proprio passaporto.</strong> Il sistema verifica periodicamente le informazioni disponibili nella sezione Documenti, ma per molti partecipanti non risulta ancora alcuna indicazione.</p>
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-4 text-slate-950">
                    <p className="font-extrabold">Cosa devi fare adesso</p>
                    <p className="mt-1 text-sm font-bold text-amber-900">Area Riservata → Profilo personale → Documenti</p>
                    <ul className="mt-3 list-disc space-y-2 pl-5">
                      <li><strong>Hai già un passaporto in regola?</strong> Inserisci o verifica tutti i dati richiesti.</li>
                      <li><strong>Devi richiederlo o rinnovarlo?</strong> Indica subito la situazione, anche se non hai ancora fissato un appuntamento.</li>
                      <li><strong>Hai prenotato un appuntamento?</strong> Indica la data fissata, se già disponibile.</li>
                      <li><strong>Hai già presentato la domanda?</strong> Indica lo stato della pratica e la data di ritiro, se comunicata.</li>
                    </ul>
                    <p className="mt-3 font-semibold">Aggiorna le informazioni ogni volta che la situazione cambia. Non aspettare di avere il passaporto in mano.</p>
                  </div>
                  <p>L’organizzazione deve avere fin da ora un quadro completo della situazione di tutti i partecipanti, per individuare per tempo eventuali difficoltà e non arrivare al 15 aprile scoprendo che qualcuno deve ancora richiedere il passaporto.</p>
                  <p className="font-bold text-slate-950">Indicare lo stato adesso non sostituisce la consegna dei dati definitivi entro il 15 aprile 2027.</p>
                </div>
                <a href={SITE_CONFIG.reservedAreaUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-extrabold text-white sm:text-base">
                  <ExternalLink size={19} aria-hidden="true" /> Accedi e aggiorna i Documenti
                </a>
                <button
                  type="button"
                  onClick={continueAfterPassportReading}
                  className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-amber-400 px-5 py-3 text-center text-sm sm:text-base font-extrabold text-black shadow-lg transition-transform hover:scale-[1.02] hover:bg-amber-300 active:scale-[.98]"
                >
                  HO LETTO GLI AVVISI — CONTINUA
                </button>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section id="visti-passaporti" data-page="documenti" className="page-section content-section passport-alerts py-16 md:py-20 bg-slate-100 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top_right,rgba(14,165,233,0.12),transparent_42%)]" aria-hidden="true" />
        <div className="container relative mx-auto px-4">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <span className="passport-important-badge inline-flex items-center rounded-full bg-sky-700 px-3 py-1 text-xs font-extrabold tracking-wider text-white shadow-lg">
                NUOVA SEZIONE · INFORMAZIONI IMPORTANTI
              </span>
              <h2 className="mt-4 text-3xl md:text-5xl font-serif font-bold tracking-wide text-slate-950">
                🛂 VISTI E PASSAPORTI — KOREA 2027
              </h2>
              <div className="mt-4 h-1 w-32 bg-sky-600 mx-auto" />
              <p className="mx-auto mt-5 max-w-4xl text-base md:text-lg leading-relaxed text-slate-700">
                Informazioni operative per chi parte dall&apos;Italia o dalla Svizzera e per chi deve richiedere o rinnovare il passaporto. Le regole di ingresso possono cambiare: prima della partenza verranno ricontrollate sulle fonti ufficiali.
              </p>
            </div>

            <div className="mt-9 grid gap-6 lg:grid-cols-2">
              <article className="passport-alert-card rounded-3xl border-2 border-sky-300 bg-white px-5 py-6 shadow-xl sm:px-7 sm:py-8">
                <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-slate-950">
                  🌏 Visto per entrare in Corea del Sud
                </h3>
                <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-slate-800">
                  <p>
                    <strong>Conta la cittadinanza indicata dal passaporto con cui si viaggia.</strong> Vivere o partire dall&apos;Italia o dalla Svizzera non elimina da solo un eventuale obbligo di visto.
                  </p>
                  <p>
                    Per i normali soggiorni brevi, i passaporti italiani e svizzeri rientrano normalmente tra quelli esenti dal visto sudcoreano. Per altre cittadinanze le condizioni possono essere diverse e, in alcuni casi, è necessario un visto consolare.
                  </p>
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950">
                    <p className="font-extrabold">Visto e K-ETA non sono la stessa cosa.</p>
                    <p className="mt-1">
                      Il K-ETA può riguardare soltanto chi ha già diritto all&apos;ingresso senza visto. L&apos;esenzione temporanea K-ETA per varie cittadinanze, tra cui Italia e Svizzera, risulta attualmente valida fino al <strong>31 dicembre 2026</strong>; per agosto 2027 la situazione dovrà essere verificata nuovamente.
                    </p>
                  </div>
                  <p>
                    Quando prevista, la <strong>e-Arrival Card</strong> è distinta dal K-ETA. Chi vive in Italia o Svizzera con un passaporto straniero deve inoltre controllare il proprio titolo di soggiorno, il diritto di rientro e le regole degli eventuali Paesi di transito.
                  </p>
                  <p className="font-semibold text-slate-950">
                    Per passaporti non italiani o svizzeri, non basarti soltanto sul Paese di residenza: verifica sempre la cittadinanza effettiva e le regole applicabili al passaporto utilizzato.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTutorialViewer({ type: 'pdf', title: 'Guida visti e passaporti esteri — Korea 2027', src: '/documenti/Guida_Visti_Passaporti_Esteri_Korea_2027.pdf' })}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 font-extrabold text-white shadow-md transition hover:bg-sky-800"
                >
                  <FileText size={19} /> APRI LA GUIDA COMPLETA PDF
                </button>
              </article>

              <article className="passport-alert-card rounded-3xl border-2 border-emerald-300 bg-white px-5 py-6 shadow-xl sm:px-7 sm:py-8">
                <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-slate-950">
                  📮 Richiesta del passaporto presso gli uffici postali
                </h3>
                <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-slate-800">
                  <p>
                    Il passaporto elettronico può essere richiesto anche presso gli <strong>uffici postali abilitati di Poste Italiane</strong>, oltre che tramite i canali della Polizia di Stato. È una possibilità utile per cercare un appuntamento alternativo, ma non garantisce automaticamente tempi di rilascio più brevi.
                  </p>
                  <p>
                    Chi è residente o domiciliato in un Comune abilitato può presentare la domanda in un ufficio postale abilitato del proprio Comune o della propria provincia. <strong>Prima di spostarsi bisogna verificare che il Comune e l&apos;ufficio scelto siano effettivamente abilitati.</strong>
                  </p>
                  <ul className="list-disc space-y-2 pl-5">
                    <li>Il servizio è rivolto ai maggiorenni e ai genitori che presentano la domanda per un minorenne.</li>
                    <li>Non è disponibile in alcuni casi particolari, tra cui iscritti AIRE, doppio passaporto o passaporto temporaneo.</li>
                    <li>Per i minorenni sono richiesti documenti e consensi aggiuntivi; in alcune situazioni occorre rivolgersi direttamente alla Polizia di Stato.</li>
                  </ul>
                  <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950">
                    <p className="font-extrabold">Muoviti con largo anticipo.</p>
                    <p className="mt-1">
                      La guida consiglia di non attendere gli ultimi mesi: per Korea 2027 è opportuno attivarsi il prima possibile e, una volta ottenuto il passaporto, inserire tempestivamente i dati nell&apos;Area Riservata.
                    </p>
                  </div>
                  <p>
                    Per la domanda servono normalmente documento d&apos;identità e copia, codice fiscale, fototessera recente, contrassegno telematico, pagamento del contributo previsto e il vecchio passaporto se posseduto. Costi e modalità possono essere aggiornati dagli enti competenti.
                  </p>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setTutorialViewer({ type: 'pdf', title: 'Guida passaporto presso uffici postali — Piemonte', src: '/documenti/Guida_Passaporto_Piemonte_Korea_2027.pdf' })}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 font-extrabold text-white shadow-md transition hover:bg-emerald-800"
                  >
                    <FileText size={19} /> APRI GUIDA PDF
                  </button>
                  <a
                    href="https://www.poste.it/polis-passaporto-elettronico"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center rounded-xl border-2 border-emerald-700 px-4 py-3 text-center font-extrabold text-emerald-800 transition hover:bg-emerald-50"
                  >
                    VERIFICA SU POSTE ITALIANE
                  </a>
                </div>
              </article>
            </div>

            <div className="mx-auto mt-8 max-w-4xl rounded-2xl border-2 border-amber-400 bg-amber-50 px-5 py-5 text-center text-slate-950 shadow-lg">
              <p className="font-extrabold">⚠️ Informazioni soggette ad aggiornamento</p>
              <p className="mt-2 text-sm leading-relaxed sm:text-base">
                Le guide riportano le regole verificate a ottobre 2026. Per il viaggio di luglio/agosto 2027 sarà indispensabile una nuova verifica ufficiale di visto, K-ETA, e-Arrival Card, transiti e modalità di rilascio dei passaporti.
              </p>
              <button
                type="button"
                onClick={continueAfterVisaPassportInfo}
                className="mt-4 inline-flex w-full max-w-xl items-center justify-center rounded-full bg-amber-400 px-5 py-3 text-sm font-extrabold text-black shadow-lg transition-transform hover:scale-[1.01] hover:bg-amber-300 active:scale-[.98] sm:text-base"
              >
                HO LETTO — CONTINUA ALL&apos;AREA RISERVATA
              </button>
            </div>
          </div>
        </div>
      </section>

      <section id="area-riservata" data-page="area-riservata" className="page-section content-section section-private py-20 bg-black relative">
        <div className="container mx-auto px-4">
          <div className="text-center space-y-8">
            <h2 className="text-4xl md:text-5xl font-serif text-white font-bold tracking-wider">
              AREA RISERVATA
            </h2>
            <div className="w-32 h-1 bg-amber-600 mx-auto"></div>
            <div className="mx-auto max-w-4xl space-y-5 text-center">
              <p className="text-2xl md:text-3xl font-serif font-bold text-white">
                Accedi o Registrati
              </p>
              <p className="text-lg md:text-xl text-white/90 font-light tracking-wide leading-relaxed">
                Crea un account inserendo un&apos;e-mail valida e una password a tua scelta, oppure accedi per gestire il tuo profilo e le tue iscrizioni.
              </p>

              <div className="rounded-2xl border-2 border-red-400 bg-red-500/15 px-4 py-4 text-left shadow-lg sm:px-5 sm:py-5">
                <p className="text-center text-sm font-extrabold uppercase tracking-wide text-red-200 sm:text-base">
                  ⏰ Importante – Chiusura iscrizioni del pellegrinaggio vocazionale Piemonte e Svizzera
                </p>
                <div className="mt-3 space-y-3 text-base font-semibold leading-relaxed text-white sm:text-lg">
                  <p>
                    Questo avviso riguarda le iscrizioni al <strong className="text-red-100">pellegrinaggio vocazionale Korea 2027 del gruppo Piemonte e Svizzera</strong>, non la registrazione internazionale alla GMG. Le iscrizioni al nostro pellegrinaggio si chiuderanno definitivamente il <strong className="text-red-100">30 ottobre 2026</strong>.
                  </p>
                  <p>
                    Per chi si iscrive a partire dal <strong className="text-red-100">20/10</strong>, la registrazione e il relativo versamento della quota devono essere effettuati tassativamente entro il <strong className="text-red-100">30/10</strong>, pena la non accettazione della domanda. Per chi si è invece iscritto prima del <strong className="text-red-100">20/10</strong>, restano valide le scadenze precedentemente comunicate, fermo restando il termine ultimo e improrogabile del <strong className="text-red-100">30/10</strong>.
                  </p>
                  <p>
                    La chiusura è necessaria per definire il costo finale del pellegrinaggio e rispettare gli accordi contrattuali già assunti; per questo motivo, <strong className="text-red-100">non sarà possibile prorogare i termini</strong>.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-300/60 bg-amber-300/10 px-5 py-5 text-base md:text-lg leading-relaxed text-white">
                <p className="font-bold text-amber-200">Se devi iscriverti, parti da qui</p>
                <p className="mt-2 text-white/90">
                  Leggi i passaggi qui sotto prima di aprire l&apos;Area Riservata: spiegano come creare il profilo, completare l&apos;iscrizione al pellegrinaggio, gestire i documenti e utilizzare la nuova procedura dei bonifici.
                </p>
                <p className="mt-2 text-sm text-white/75 sm:text-base">
                  Se preferisci, puoi anche usare il percorso guidato con le informazioni su passaporti e visti. <span className="font-bold text-white">Non è obbligatorio.</span>
                </p>
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={startReservedAreaReading}
                    className="inline-flex items-center justify-center rounded-xl border border-amber-300 bg-amber-300/10 px-5 py-3 font-extrabold text-amber-100 transition hover:bg-amber-300/20"
                  >
                    Avvia percorso guidato (facoltativo)
                  </button>
                </div>
              </div>

              <div className="rounded-3xl border border-amber-300/50 bg-white/10 px-4 py-5 sm:px-6 sm:py-6">
                <p className="text-xl md:text-2xl font-serif font-bold text-white">
                  ⚠️ Come procedere dentro l&apos;Area Riservata
                </p>

                <div className="mt-5 grid gap-4 text-center">
                  <article className="rounded-2xl border border-white/15 bg-black/20 px-4 py-4">
                    <p className="text-lg font-semibold text-white">1. Crea l&apos;accesso e completa il profilo</p>
                    <p className="mt-2 text-white/85 leading-relaxed">
                      Registrati con e-mail e password, scegli il profilo corretto e completa i dati anagrafici. <span className="font-bold text-amber-200">Questo passaggio da solo NON ti iscrive al pellegrinaggio.</span>
                    </p>
                  </article>

                  <article className="rounded-2xl border-2 border-amber-400 bg-amber-400/10 px-4 py-5 shadow-lg">
                    <p className="text-xl font-extrabold text-amber-200">2. ISCRIVITI AL PELLEGRINAGGIO</p>
                    <p className="mt-2 text-white leading-relaxed">
                      Questa è l&apos;operazione fondamentale. Nell&apos;Area Riservata apri <span className="font-extrabold">“Iscrizione Pellegrinaggi”</span>: quando è presente solo Korea 2027, il pellegrinaggio è già selezionato. Completa tutti i passaggi della procedura.
                    </p>
                    <p className="mt-2 font-bold text-red-200">Se non fai questo passaggio, non risulti iscritto al pellegrinaggio.</p>
                  </article>

                  <article className="rounded-2xl border border-white/15 bg-black/20 px-4 py-4">
                    <p className="text-lg font-semibold text-white">3. Documenti</p>
                    <p className="mt-2 text-white/85 leading-relaxed">
                      I documenti richiesti sono necessari. Se li hai, caricali subito; se non sono ancora disponibili, potrai aggiungerli successivamente. <span className="font-semibold text-white">Non rimandare per questo l&apos;iscrizione al pellegrinaggio.</span>
                    </p>
                  </article>

                  <article className="rounded-2xl border-2 border-amber-400 bg-amber-400/10 px-4 py-5">
                    <p className="text-lg font-extrabold text-amber-200">4. Genera il codice bonifico prima di pagare</p>
                    <p className="mt-2 text-white/90 leading-relaxed">
                      Prima del bonifico apri <span className="font-extrabold text-white">“Bonifici e versamenti”</span>: Korea 2027 viene selezionato automaticamente. Premi <span className="font-extrabold text-white">“Devo ancora fare il bonifico”</span> e <strong>salva la distinta con le quote autorizzate</strong> dal tuo profilo. Riporta il codice esatto nella causale. <strong>I bonifici senza codice sono riservati alle donazioni libere.</strong>
                    </p>
                    <p className="mt-2 font-bold leading-relaxed text-amber-200">
                      Il partecipante ordinario associa solo la propria quota. Due partecipanti con profili separati possono preparare ciascuno la propria distinta; uno dei due può versare la somma in un solo bonifico con entrambi i codici nella causale. Dopo il pagamento, ciascuno carica la ricevuta dal proprio profilo. Genitori, accompagnatori, responsabili e coniugi partecipanti possono invece creare una distinta multipla nei limiti dei propri permessi. Dopo il bonifico, in <span className="font-extrabold text-white">“Bonifici e versamenti” → “Ho già effettuato bonifico” → “Con codice”</span>, seleziona la distinta già salvata, indica la data e carica la <strong>ricevuta bancaria ufficiale, non uno screenshot</strong>. <span className="font-extrabold text-white">Non inviarla via email o WhatsApp.</span> Il grosso della procedura spetta a chi versa, per evitare controlli manuali all&apos;amministrazione.
                    </p>
                  </article>
                </div>
              </div>
            </div>

            <div id="reserved-area-actions" className="pt-4 md:pt-6 flex flex-col items-center gap-4">
              <div className="relative inline-flex items-center justify-center group">
                <button
                  type="button"
                  onClick={() => setIsReservedGuideOpen(true)}
                  className="registration-guide-cta inline-flex items-center justify-center gap-2 rounded-full bg-amber-400 px-4 py-2.5 text-sm font-extrabold tracking-wide text-black shadow-xl hover:scale-[1.03] hover:bg-amber-300 active:scale-95 transition-all duration-200 sm:px-5 sm:text-base"
                  aria-label="Scegli il profilo corretto"
                  title="Scegli il profilo corretto"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-sm font-black leading-none text-white">i</span>
                  <span>LEGGI PRIMA DI REGISTRARTI</span>
                </button>

                <div className="pointer-events-none absolute left-1/2 top-full z-10 mt-3 w-max max-w-[88vw] -translate-x-1/2 rounded-lg border border-amber-300/60 bg-black/95 px-3 py-2 text-center text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 translate-y-1">
                  Scegli il profilo corretto.
                </div>
              </div>

              <div className="w-full max-w-2xl rounded-2xl border border-emerald-400/60 bg-emerald-500/10 px-4 py-4 text-center text-white sm:px-5">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <img src="/images/ios.jpg" alt="iOS" className="h-10 w-10 rounded-xl bg-white object-contain p-1 shadow-sm" />
                  <img src="/images/android.jpg" alt="Android" className="h-10 w-10 rounded-xl bg-white object-contain p-1 shadow-sm" />
                  <p className="font-extrabold text-emerald-200">Puoi installare l&apos;Area Riservata sul cellulare</p>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-white/90 sm:text-base">
                  Se sei già iscritto, ti consigliamo di aprire l&apos;Area Riservata direttamente dall&apos;icona installata sul cellulare: in questo modo puoi utilizzare correttamente anche le notifiche push. Dal sito puoi comunque accedere con il browser, ma le funzioni delle notifiche non sono complete come nella web app installata.
                </p>
                <button
                  type="button"
                  onClick={() => document.getElementById('installa-app')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700 sm:text-base"
                >
                  <Smartphone size={18} /> Vedi istruzioni iOS e Android
                </button>
              </div>

              <div className="w-full max-w-2xl rounded-xl border border-red-400/70 bg-red-500/15 px-3 py-2 text-center shadow-sm">
                <p className="text-sm font-extrabold leading-snug text-red-100 sm:text-base">
                  ⚠️ Per il <strong>pellegrinaggio vocazionale Korea 2027 del gruppo Piemonte e Svizzera</strong>, le iscrizioni si chiuderanno definitivamente il <span className="whitespace-nowrap">30 ottobre 2026</span>. Questa scadenza non riguarda la registrazione internazionale alla GMG.
                </p>
              </div>

              <div id="reserved-area-entry" className="w-full max-w-md">
                <p className="reserved-area-entry-title text-center font-serif font-bold tracking-wider text-white">
                  Entra nell&apos;area riservata
                </p>
                <div className="reserved-area-entry-visual relative mt-4">
                  <a
                    href={SITE_CONFIG.reservedAreaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="reserved-area-image-link group relative block"
                    title="Clicca sull'immagine per entrare nell'area riservata"
                    aria-label="Entra nell'area riservata"
                  >
                    <img
                      src="/images/area-riservata-animata-v2.gif"
                      alt="Area Riservata"
                      className="w-full h-auto rounded-lg shadow-2xl transition-transform duration-150 group-hover:scale-[1.01]"
                      draggable={false}
                    />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="installa-app" data-page="app" className="page-section content-section section-app-install py-20 bg-stone-100">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-6xl">
            <div className="text-center mb-10">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
                <Smartphone size={30} />
              </div>
              <h2 className="mx-auto max-w-4xl font-serif text-3xl font-bold uppercase leading-tight text-black sm:text-4xl md:text-5xl">
                Installa l&apos;Area Riservata sul cellulare
              </h2>
              <span className="mt-4 inline-flex animate-pulse rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold tracking-wider text-white shadow-lg">
                APP + NOTIFICHE PUSH
              </span>
              <div className="w-32 h-1 bg-amber-600 mx-auto mt-4"></div>
              <p className="mx-auto mt-6 max-w-4xl text-lg leading-relaxed text-gray-700 md:text-xl">
                L&apos;Area Riservata è una web app: puoi continuare a utilizzarla normalmente anche dal browser senza installarla. Installandola, però, avrai l&apos;icona direttamente sul cellulare e, dopo l&apos;accesso, potrai attivare le notifiche push come in una normale app.
              </p>
              <p className="mx-auto mt-3 max-w-4xl text-base font-semibold leading-relaxed text-gray-800 md:text-lg">
                Questo sistema è stato introdotto per avere un canale diretto e affidabile per la consegna delle comunicazioni importanti dell&apos;organizzazione.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <article className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xl sm:p-8">
                <div className="flex items-center gap-4">
                  <img src="/images/ios.jpg" alt="Logo iOS" className="h-16 w-16 shrink-0 rounded-2xl bg-white object-contain p-1 shadow-sm sm:h-20 sm:w-20" />
                  <div>
                    <p className="text-2xl font-serif font-bold text-black">iPhone / iPad</p>
                    <p className="text-sm font-semibold text-gray-500">Installa da Safari</p>
                  </div>
                </div>
                <ol className="mt-6 space-y-3 text-left text-base leading-relaxed text-gray-700">
                  <li><span className="font-bold text-black">1.</span> Apri l&apos;Area Riservata con <span className="font-bold">Safari</span>.</li>
                  <li><span className="font-bold text-black">2.</span> Tocca <span className="font-bold">Condividi</span> e scegli <span className="font-bold">“Aggiungi alla schermata Home”</span>.</li>
                  <li><span className="font-bold text-black">3.</span> Lascia attivo <span className="font-bold">“Apri come app web”</span> e conferma con <span className="font-bold">“Aggiungi”</span>.</li>
                  <li><span className="font-bold text-black">4.</span> Apri l&apos;icona dalla Home, accedi e <span className="font-bold">attiva le notifiche</span> quando richiesto.</li>
                </ol>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setTutorialViewer({ type: 'video', title: 'Video tutorial iOS', src: SITE_CONFIG.iosTutorialUrl })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-black px-5 py-4 font-bold text-white transition-colors hover:bg-gray-800"
                  >
                    <Play size={19} /> Guarda video
                  </button>
                  <button
                    type="button"
                    onClick={() => setTutorialViewer({ type: 'pdf', title: 'Guida iOS passo passo', src: SITE_CONFIG.iosGuideUrl })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-white px-5 py-4 font-bold text-black transition-colors hover:bg-gray-100"
                  >
                    <FileText size={19} /> Apri guida PDF
                  </button>
                </div>
              </article>

              <article className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xl sm:p-8">
                <div className="flex items-center gap-4">
                  <img src="/images/android.jpg" alt="Logo Android" className="h-16 w-16 shrink-0 rounded-2xl bg-white object-contain p-1 shadow-sm sm:h-20 sm:w-20" />
                  <div>
                    <p className="text-2xl font-serif font-bold text-black">Android</p>
                    <p className="text-sm font-semibold text-gray-500">Installa da Chrome</p>
                  </div>
                </div>
                <ol className="mt-6 space-y-3 text-left text-base leading-relaxed text-gray-700">
                  <li><span className="font-bold text-black">1.</span> Apri l&apos;Area Riservata con <span className="font-bold">Chrome</span>.</li>
                  <li><span className="font-bold text-black">2.</span> Tocca il menu <span className="font-bold">⋮</span> e scegli <span className="font-bold">“Installa app”</span> oppure <span className="font-bold">“Aggiungi a schermata Home”</span>.</li>
                  <li><span className="font-bold text-black">3.</span> Conferma l&apos;installazione e apri la nuova icona dalla schermata Home.</li>
                  <li><span className="font-bold text-black">4.</span> Accedi con le tue credenziali e <span className="font-bold">attiva le notifiche</span> quando richiesto.</li>
                </ol>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setTutorialViewer({ type: 'video', title: 'Video tutorial Android', src: SITE_CONFIG.androidTutorialUrl })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-4 font-bold text-white transition-colors hover:bg-emerald-700"
                  >
                    <Play size={19} /> Guarda video
                  </button>
                  <button
                    type="button"
                    onClick={() => setTutorialViewer({ type: 'pdf', title: 'Guida Android passo passo', src: SITE_CONFIG.androidGuideUrl })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-600 bg-white px-5 py-4 font-bold text-emerald-800 transition-colors hover:bg-emerald-50"
                  >
                    <FileText size={19} /> Apri guida PDF
                  </button>
                </div>
              </article>
            </div>

            <div className="mt-6 rounded-3xl border-2 border-amber-400 bg-amber-50 p-5 text-amber-950 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-6 w-6 shrink-0" />
                <div className="text-left">
                  <p className="font-extrabold">Importante per le notifiche</p>
                  <p className="mt-1 leading-relaxed">
                    L&apos;attivazione delle notifiche avviene <span className="font-bold">dopo l&apos;accesso</span> alla web app. Se scegli di non installarla, puoi comunque continuare a utilizzare l&apos;Area Riservata dal link del sito.
                  </p>
                </div>
              </div>
            </div>

            <article className="mt-8 rounded-3xl border-2 border-emerald-500 bg-white p-6 shadow-xl sm:p-8">
              <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
                <img src="/images/whatsapp.jpg" alt="Logo WhatsApp" className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-sm" />
                <div className="flex-1">
                  <h3 className="text-2xl font-serif font-bold text-black">Gruppo WhatsApp partecipanti</h3>
                  <p className="mt-2 text-base leading-relaxed text-gray-700">
                    Il gruppo WhatsApp è <span className="font-bold">separato dalle notifiche della web app</span>. L&apos;amministrazione lo utilizzerà per inviare comunicazioni a tutti i partecipanti che hanno scelto di aggiungersi al gruppo.
                  </p>
                </div>
                <a
                  href={SITE_CONFIG.whatsappGroupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-[#25D366] px-5 py-4 text-center text-sm font-extrabold text-white shadow-lg transition-transform hover:scale-[1.02] sm:w-auto sm:px-6 sm:text-base"
                >
                  <img src="/images/whatsapp.jpg" alt="" aria-hidden="true" className="h-7 w-7 rounded-md object-cover" />
                  Unisciti al gruppo WhatsApp
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="wyd-seul" data-page="pellegrinaggio" className="page-section content-section section-wyd py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
            <div className="space-y-6">
              <h2 className="text-4xl md:text-5xl font-serif font-bold">WYD Seoul 2027</h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                La Giornata Mondiale della Gioventù 2027 si svolgerà a Seoul, in Corea del Sud,
                dal <span className="font-bold">3 all&apos;8 agosto 2027</span>. Per il nostro gruppo del Cammino Neocatecumenale, i momenti centrali saranno la <span className="font-bold">Veglia con il Santo Padre il 7 agosto</span>, la <span className="font-bold">Santa Messa l&apos;8 agosto</span> e, il giorno successivo, l&apos;<span className="font-bold">incontro vocazionale del 9 agosto</span>.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed">
                Unisciti a noi in questo straordinario pellegrinaggio che cambierà la tua vita.
                Scopri la bellezza della cultura coreana mentre approfondisci la tua fede.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed font-bold text-black">
                "Abbiate coraggio: io ho vinto il mondo."
              </p>
              <p className="text-lg text-gray-700 leading-relaxed">
                I giovani, “lieti nella speranza” (tema della 38ª Giornata Mondiale della Gioventù), “camminano senza stancarsi” (tema della 39ª Giornata Mondiale della Gioventù), ‘testimoniando’ Cristo che hanno già incontrato (tema della 40ª Giornata Mondiale della Gioventù) e con “coraggio” (tema della 41ª Giornata Mondiale della Gioventù) si mettono in cammino verso Seoul.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed">
                Papa Francesco ha scelto il versetto 33 del capitolo 16 del Vangelo secondo Giovanni come tema della GMG 2027 a Seoul. Queste parole, rivolte ai discepoli durante l'Ultima Cena, ci ricordano la profonda verità che Gesù, anche di fronte alla sofferenza e alla morte imminente, aveva già superato la paura e alla fine aveva vinto la morte. La certezza della resurrezione contenuta in queste parole non è semplice ottimismo, ma significa “speranza e coraggio” profondamente radicati nel Cristo vivente.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed">
                I giovani di tutto il mondo, che oggi affrontano diverse sfide quali conflitti, precarietà lavorativa e difficoltà economiche, sperimenteranno la gioia di essere “luce e sale del mondo” durante la GMG che si terrà a Seoul nel 2027. Incontrandosi e sperimentando l'amore incondizionato, saranno inviati nel mondo come “pellegrini di speranza” e “missionari pieni di coraggio”, mettendo in pratica con coraggio nella loro vita la gioia del Vangelo che hanno compreso.
              </p>
              <a
                href="https://wydseoul.org/it"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-black text-white px-8 py-4 rounded-lg font-semibold hover:bg-gray-800 transition-colors"
              >
                VAI AL SITO
              </a>
            </div>
            <div className="flex justify-center">
              <div className="transform rotate-3 hover:rotate-0 transition-transform duration-300">
                <div className="bg-white p-4 shadow-2xl rounded-lg">
                  <img
                    src="/images/logo.png"
                    alt="WYD Seoul 2027"
                    className="w-full h-auto rounded"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="incontro-vocazionale" data-page="pellegrinaggio" className="page-section content-section py-20 bg-amber-50">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-5xl">
            <div className="mb-10 text-center">
              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <h2 className="text-4xl md:text-5xl font-serif font-bold tracking-wider text-slate-950">
                  INCONTRO VOCAZIONALE
                </h2>
                <StatusBadge type="new" />
              </div>
              <div className="w-32 h-1 bg-amber-600 mx-auto mt-4"></div>
              <p className="mt-4 text-xl font-extrabold text-amber-800 md:text-2xl">9 AGOSTO 2027 · SEOUL</p>
            </div>

            <div className="rounded-3xl border border-amber-200 bg-white p-5 shadow-xl sm:p-8 md:p-10">
              <p className="text-lg leading-relaxed text-slate-700 sm:text-xl">
                L&apos;<strong>Incontro Vocazionale del Cammino Neocatecumenale</strong> con{' '}
                <a
                  href="https://www.google.com/search?kgmid=%2Fm%2F098yzs&q=Kiko+Arg%C3%BCello"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-amber-800 underline decoration-amber-500 underline-offset-4 hover:text-amber-950"
                >
                  Kiko Argüello
                </a>{' '}
                e l&apos;<strong>Équipe Internazionale</strong> si terrà a Seoul il <strong>9 agosto 2027</strong> presso il centro espositivo <strong>KINTEX</strong>.
              </p>

              <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-2xl">
                <div className="aspect-video w-full">
                  <iframe
                    className="h-full w-full"
                    src="https://www.youtube.com/embed/8Oe72bPA1OA?autoplay=0&rel=0"
                    title="Incontro Vocazionale del Cammino Neocatecumenale"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
              </div>
              <p className="mt-3 text-center text-sm text-slate-500">Il video resta in pausa finché non premi Play.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Luogo della Veglia GMG Seoul 2027: posizione, significato e mappa. Nessun video o immagine della struttura. */}
      <section id="luogo-veglia" data-page="pellegrinaggio" className="page-section content-section bg-slate-950 py-16 text-white md:py-20">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-10">
              <p className="mb-3 text-sm font-extrabold uppercase tracking-[0.18em] text-amber-300">
                GMG Seoul 2027 · 7 e 8 agosto
              </p>
              <h2 className="text-3xl font-serif font-bold leading-tight sm:text-4xl md:text-5xl">
                Il luogo della Veglia con il Papa
              </h2>
              <div className="mx-auto mt-5 h-1 w-28 rounded-full bg-amber-500" />
              <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed text-slate-200 sm:text-lg">
                La <strong className="text-white">Veglia con Papa Leone XIV</strong> del <strong className="text-white">7 agosto 2027</strong> e
                la <strong className="text-white">Messa conclusiva</strong> dell&apos;<strong className="text-white">8 agosto</strong> si terranno
                nell&apos;area del <strong className="text-white">Seoul Airport, a Seongnam</strong>, a sud-est del centro di Seoul.
              </p>
            </div>

            <div className="mb-7 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-5 sm:p-6">
                <h3 className="mb-3 text-xl font-bold text-amber-300">Dove si trova?</h3>
                <p className="text-base leading-relaxed text-slate-200">
                  Il luogo scelto è a <strong className="text-white">Seongnam</strong>, nell&apos;area metropolitana di Seoul.
                  Si trova a <strong className="text-white">sud-est del centro città</strong>, mentre
                  l&apos;<strong className="text-white">aeroporto internazionale di Incheon (ICN)</strong> si trova molto più a ovest.
                  Sono due luoghi diversi.
                </p>
              </div>
              <div className="rounded-2xl border border-amber-500/40 bg-amber-950/25 p-5 sm:p-6">
                <h3 className="mb-3 text-xl font-bold text-amber-300">Perché è stato scelto?</h3>
                <p className="text-base leading-relaxed text-slate-200">
                  Per <strong className="text-white">accogliere in sicurezza un grandissimo numero di pellegrini</strong>
                  durante la Veglia e la Messa, organizzando meglio gli spazi e gli spostamenti
                  e cercando di <strong className="text-white">limitare i disagi alla vita e al traffico della città</strong>.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-600 bg-white shadow-2xl">
              <div className="bg-slate-50 px-4 py-4 text-slate-900 sm:px-6">
                <h3 className="text-lg font-extrabold">Cartina della zona della Veglia</h3>
              </div>
              <iframe
                src="https://maps.google.com/maps?hl=it&q=37.44583%2C127.11417&z=11&output=embed"
                title="Google Maps: luogo della Veglia con il Papa a Seongnam, vicino a Seoul"
                className="block h-[400px] w-full border-0 bg-slate-100 sm:h-[480px] md:h-[540px]"
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

          </div>
        </div>
      </section>

      <section id="sezione-video" data-page="video" className="page-section content-section section-videos py-20 bg-black">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-serif text-white font-bold tracking-wider mb-4">
              SEZIONE VIDEO
            </h2>
            <div className="w-32 h-1 bg-amber-600 mx-auto"></div>
          </div>

          {[
            {
              id: 1,
              title: 'WYD Seoul 2027 - World Youth Day South Korea',
              youtubeId: 'BMbkoZwqRtI',
              buttonLabel: 'Guarda video 1',
            },
            {
              id: 2,
              title: 'WYD Seoul 2027 - Official Promo Video',
              youtubeId: 'DgtBKDW8iq0',
              buttonLabel: 'Guarda video 2',
            },
            {
              id: 3,
              title: 'Esperienza Seminarista in Corea',
              youtubeId: '3EBJaZTvQ8w',
              buttonLabel: 'Guarda video 3',
            },
            {
              id: 4,
              title: 'Invito del Vescovo di Seoul',
              youtubeId: 'PXKnjtHtVFw',
              buttonLabel: 'Guarda video 4',
            },
          ].map((video) => {
            const isOpen = openVideoId === video.id;
            return (
              <div key={video.id} className="text-center space-y-4 mb-16 last:mb-0">
                <h3 className="text-3xl md:text-4xl font-serif text-white font-bold tracking-wider">
                  {video.title}
                </h3>
                <div className="w-24 h-1 bg-amber-600 mx-auto"></div>
                <div className="max-w-4xl mx-auto">
                  <div className="relative aspect-video rounded-lg overflow-hidden shadow-2xl mb-8 bg-black">
                    {isOpen ? (
                      <iframe
                        className="w-full h-full"
                        src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&mute=${video.id === 1 ? 1 : 0}&rel=0`}
                        title={video.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    ) : (
                      <>
                        <img
                          src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                          alt={`Anteprima ${video.title}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent"></div>
                      </>
                    )}
                  </div>
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setOpenVideoId(video.id)}
                      className="inline-flex items-center gap-2 bg-transparent text-white border-2 border-white px-8 py-4 rounded-lg font-semibold hover:bg-white hover:text-black transition-all shadow-lg"
                    >
                      <Play size={20} />
                      {video.buttonLabel}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="canti-in-coreano" data-page="canti" className="page-section content-section section-songs py-20 bg-stone-100">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:items-center">
              <h2 className="text-4xl md:text-5xl font-serif font-bold tracking-wider text-black">
                CANTI PELLEGRINAGGIO 2027
              </h2>
              <StatusBadge type="new" />
            </div>
            <div className="w-32 h-1 bg-amber-600 mx-auto"></div>
            <p className="mx-auto mt-6 max-w-3xl text-lg text-gray-700 leading-relaxed">
              Raccolta dei canti per il pellegrinaggio: ascolta gli audio, consulta i testi con accordi in coreano e i materiali di pronuncia e karaoke disponibili.
            </p>
          </div>

          <div className="mx-auto max-w-5xl space-y-10">
            <div>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-700">Raccolta canti</p>
                  <h3 className="mt-1 font-serif text-2xl font-bold text-gray-900 sm:text-3xl">Audio, testi e pronuncia coreana</h3>
                </div>
                <p className="max-w-xl text-sm leading-relaxed text-gray-600 sm:text-base">
                  Premi sul titolo del canto: si apre il lettore audio e puoi consultare testo, accordi e pronuncia coreana quando disponibili.
                </p>
              </div>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-700 sm:max-w-md">
                  <Search size={20} className="shrink-0" />
                  <input type="search" value={songSearch} onChange={(event) => { setSongSearch(event.target.value); setExpandedSongKey(null); }} placeholder="Cerca un canto…" aria-label="Cerca nella raccolta canti" className="min-w-0 flex-1 bg-transparent outline-none" />
                </label>
                <span className="text-sm font-semibold text-slate-600">{PILGRIMAGE_SONGS.filter((song) => normalizeSongTitle(`${song.title} ${song.subtitle}`).includes(normalizeSongTitle(songSearch))).length} di {PILGRIMAGE_SONGS.length} canti</span>
              </div>
              <div className="space-y-3">
                {PILGRIMAGE_SONGS.filter((song) => normalizeSongTitle(`${song.title} ${song.subtitle}`).includes(normalizeSongTitle(songSearch))).map((song) => {
                  const songKey = `raccolta-${song.id}`;
                  const expanded = expandedSongKey === songKey;
                  const officialMaterial = officialSongMaterials[normalizeSongTitle(song.officialMaterialTitle)];
                  const audioSrc = song.audioSrc;
                  const textPdfSrc = song.textPdfSrc;
                  const pronunciationPdfSrc = song.pronunciationLocalSrc || officialMaterial?.pronunciationPdf;
                  const sheets = [song.textImageSrc, ...(song.extraTextImageSrc ? [song.extraTextImageSrc] : [])];
                  return (
                    <article
                      key={songKey}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-[0_10px_30px_rgba(34,55,73,0.08)]"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedSongKey(expanded ? null : songKey)}
                        className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50 sm:gap-4 sm:px-5"
                        aria-expanded={expanded}
                      >
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-700 to-blue-600 text-white shadow-md">
                          <Play size={18} fill="currentColor" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold leading-snug text-slate-900 sm:text-lg">{song.title}</span>
                          <span className="mt-1 block text-xs leading-snug text-slate-500 sm:text-sm">{song.subtitle}</span>
                        </span>
                        {pronunciationPdfSrc ? (
                          <span className="hidden shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700 sm:inline-flex">
                            Pronuncia
                          </span>
                        ) : null}
                        <span className="shrink-0 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-extrabold text-orange-700">
                          {song.duration}
                        </span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </button>

                      {expanded ? (
                        <div className="border-t border-slate-200 px-4 pb-5 pt-4 sm:px-5">
                          <audio
                            id={`pilgrimage-audio-${song.id}`}
                            src={audioSrc}
                            controls
                            preload="none"
                            onError={() => setAudioErrorKey(songKey)}
                            onPlaying={() => setAudioErrorKey(null)}
                            className="h-12 w-full"
                            aria-label={`Audio ${song.title}`}
                          >
                            Il browser non supporta il lettore audio.
                          </audio>

                          {audioErrorKey === songKey && <p role="status" className="mt-2 text-sm text-slate-600">Audio non riproducibile al momento. Usa il collegamento al file originale.</p>}
                          <div className="mt-4 flex flex-wrap gap-2">
                            <button type="button" onClick={() => { const player = document.getElementById(`pilgrimage-audio-${song.id}`) as HTMLAudioElement | null; if (player) { player.pause(); player.currentTime = 0; } }} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"><span aria-hidden="true">■</span> Stop</button>
                            <a href={audioSrc} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-800 hover:bg-blue-100">Scarica audio <ExternalLink size={14} /></a>
                            {textPdfSrc && <a href={textPdfSrc} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"><FileText size={16} /> Scarica PDF</a>}
                            <button
                              type="button"
                              onClick={() => pronunciationPdfSrc && setTutorialViewer({ type: 'pdf', title: `Pronuncia coreana – ${song.title}`, src: pronunciationPdfSrc })}
                              disabled={!pronunciationPdfSrc}
                              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold shadow-sm transition-colors ${pronunciationPdfSrc ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'}`}
                            >
                              <FileText size={16} /> {pronunciationPdfSrc ? 'Pronuncia' : (officialSongMaterialsLoading ? 'Pronuncia — caricamento' : 'Pronuncia — in arrivo')}
                            </button>
                          </div>

                          <div className="mt-4 space-y-3">
                            {sheets.map((sheet, page) => (
                              <div key={sheet} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 sm:p-3">
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-sm font-semibold text-slate-700">
                                  <span>Testo e accordi{ sheets.length > 1 ? ` · Pagina ${page + 1} di ${sheets.length}` : ''}</span>
                                  <a href={sheet} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">Scarica spartito <ExternalLink size={13} className="inline" /></a>
                                </div>
                                <button type="button" onClick={() => { setSheetZoom(1); sheetPointersRef.current.clear(); sheetPinchStartRef.current = null; sheetPanLastRef.current = null; setSongViewer({ type: 'sheet', title: `${song.title}${sheets.length > 1 ? ` – pagina ${page + 1}` : ''}`, src: sheet }); }} className="block w-full cursor-zoom-in" aria-label={`Ingrandisci spartito ${song.title}, pagina ${page + 1}`}>
                                  <img src={sheet} alt={`Testo e accordi del canto ${song.title}, pagina ${page + 1}`} loading="lazy" className="mx-auto block h-auto w-full rounded-lg bg-white object-contain" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-amber-700">Coreano</p>
                  <h3 className="mt-1 font-serif text-2xl font-bold text-gray-900 sm:text-3xl">Video karaoke e testi</h3>
                </div>
                <p className="max-w-xl text-sm leading-relaxed text-gray-600 sm:text-base">
                  I canti già presenti sono ora organizzati nello stesso stile. Dove il materiale non è ancora disponibile resta indicato “in arrivo”.
                </p>
              </div>

              <div className="space-y-3">
                {KOREAN_SONGS.map((song) => {
                  const songKey = `coreano-${song.id}`;
                  const expanded = expandedSongKey === songKey;
                  return (
                    <article
                      key={songKey}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-[0_10px_30px_rgba(34,55,73,0.08)]"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedSongKey(expanded ? null : songKey)}
                        className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50 sm:gap-4 sm:px-5"
                        aria-expanded={expanded}
                      >
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-700 to-blue-600 text-white shadow-md">
                          <Play size={18} fill="currentColor" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold leading-snug text-slate-900 sm:text-lg">{song.titleIt}</span>
                          <span className="mt-1 block text-xs leading-snug text-slate-500 sm:text-sm">
                            {song.titleKr}{song.note ? ` — ${song.note}` : ''}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-800 sm:text-xs">
                          Karaoke
                        </span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </button>

                      {expanded ? (
                        <div className="border-t border-slate-200 px-4 pb-5 pt-4 sm:px-5">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => openSongViewer('video', song)}
                              disabled={!song.videoSrc}
                              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white transition-colors ${song.videoSrc ? 'bg-slate-900 hover:bg-slate-700' : 'cursor-not-allowed bg-slate-400'}`}
                            >
                              <Play size={16} /> {song.videoSrc ? 'Apri video karaoke' : 'VIDEO — IN ARRIVO'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openSongViewer('sheet', song)}
                              disabled={!song.sheetSrc}
                              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white transition-colors ${song.sheetSrc ? 'bg-amber-600 hover:bg-amber-700' : 'cursor-not-allowed bg-slate-400'}`}
                            >
                              <FileText size={16} /> {song.sheetSrc ? 'Apri testo a tutto schermo' : 'TESTO — IN ARRIVO'}
                            </button>
                          </div>

                          {song.sheetSrc ? (
                            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 sm:p-3">
                              <img
                                src={song.sheetSrc}
                                alt={`Testo e accordi del canto ${song.titleIt}`}
                                loading="lazy"
                                className="mx-auto block h-auto w-full rounded-lg bg-white object-contain"
                              />
                            </div>
                          ) : (
                            <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm font-semibold text-slate-500">
                              Testo e accordi in arrivo.
                            </div>
                          )}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {tutorialViewer ? (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={tutorialViewer.title}
          onClick={() => setTutorialViewer(null)}
        >
          <div
            className="flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:h-[92vh]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="truncate font-serif text-base font-bold text-black sm:text-xl">{tutorialViewer.title}</p>
                <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                  {tutorialViewer.type === 'video' ? 'Riproduzione dentro il sito' : 'Istruzioni PDF dentro il sito'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTutorialViewer(null)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-black transition-colors hover:bg-gray-200"
                aria-label="Chiudi tutorial"
                title="Chiudi"
              >
                <X size={22} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden bg-neutral-900">
              {tutorialViewer.type === 'video' ? (
                <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
                  <video
                    key={tutorialViewer.src}
                    src={tutorialViewer.src}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    className="max-h-full w-full rounded-lg bg-black object-contain"
                  >
                    Il tuo browser non supporta la riproduzione video.
                  </video>
                </div>
              ) : (
                <iframe
                  key={tutorialViewer.src}
                  src={tutorialViewer.src}
                  title={tutorialViewer.title}
                  className="h-full w-full bg-white"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}

      {songViewer ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-2 sm:p-5">
          <button
            type="button"
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setSongViewer(null)}
            aria-label="Chiudi visualizzatore canto"
          />

          <div
            className={`relative z-10 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${
              songViewer.type === 'sheet'
                ? 'h-[86dvh] w-[94vw] max-w-3xl sm:w-[78vw]'
                : 'h-[94dvh] w-full max-w-6xl'
            }`}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="truncate font-serif text-base font-bold text-black sm:text-xl">{songViewer.title}</p>
                <p className="text-xs text-gray-500 sm:text-sm">
                  {songViewer.type === 'video' ? 'Video (voce e testi)' : 'Testo e accordi'}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSongViewer(null)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black text-white transition-colors hover:bg-gray-800"
                  aria-label="Chiudi"
                  title="Chiudi"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden bg-neutral-950">
              {songViewer.type === 'video' ? (
                <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
                  <iframe
                    key={songViewer.src}
                    src={getGoogleDrivePreviewUrl(songViewer.src)}
                    title={`Video di ${songViewer.title}`}
                    className="h-full w-full rounded-lg bg-black shadow-2xl"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div
                  ref={sheetViewportRef}
                  className="h-full w-full cursor-grab overflow-auto bg-stone-200 p-2 active:cursor-grabbing sm:p-4"
                  style={{ touchAction: 'none' }}
                  onPointerDown={(event) => {
                    const viewport = sheetViewportRef.current;
                    if (!viewport) return;
                    viewport.setPointerCapture?.(event.pointerId);
                    const point = { x: event.clientX, y: event.clientY };
                    sheetPointersRef.current.set(event.pointerId, point);

                    if (sheetPointersRef.current.size === 1) {
                      sheetPanLastRef.current = point;
                    } else if (sheetPointersRef.current.size === 2) {
                      const [first, second] = Array.from(sheetPointersRef.current.values());
                      sheetPinchStartRef.current = {
                        distance: Math.hypot(second.x - first.x, second.y - first.y),
                        zoom: sheetZoom,
                      };
                      sheetPanLastRef.current = null;
                    }
                  }}
                  onPointerMove={(event) => {
                    const viewport = sheetViewportRef.current;
                    const previous = sheetPointersRef.current.get(event.pointerId);
                    if (!viewport || !previous) return;

                    const current = { x: event.clientX, y: event.clientY };
                    sheetPointersRef.current.set(event.pointerId, current);

                    if (sheetPointersRef.current.size >= 2 && sheetPinchStartRef.current) {
                      const [first, second] = Array.from(sheetPointersRef.current.values());
                      const distance = Math.hypot(second.x - first.x, second.y - first.y);
                      const ratio = distance / Math.max(1, sheetPinchStartRef.current.distance);
                      setSheetZoom(
                        Math.min(3, Math.max(0.6, Number((sheetPinchStartRef.current.zoom * ratio).toFixed(2))))
                      );
                      return;
                    }

                    if (sheetPointersRef.current.size === 1 && sheetPanLastRef.current) {
                      viewport.scrollLeft -= current.x - sheetPanLastRef.current.x;
                      viewport.scrollTop -= current.y - sheetPanLastRef.current.y;
                      sheetPanLastRef.current = current;
                    }
                  }}
                  onPointerUp={(event) => {
                    sheetPointersRef.current.delete(event.pointerId);
                    sheetPinchStartRef.current = null;
                    const remaining = Array.from(sheetPointersRef.current.values());
                    sheetPanLastRef.current = remaining.length === 1 ? remaining[0] : null;
                  }}
                  onPointerCancel={(event) => {
                    sheetPointersRef.current.delete(event.pointerId);
                    sheetPinchStartRef.current = null;
                    sheetPanLastRef.current = null;
                  }}
                >
                  <img
                    src={songViewer.src}
                    alt={`Testo e accordi di ${songViewer.title}`}
                    className="mx-auto h-auto select-none rounded-lg bg-white shadow-xl"
                    style={{ width: `${sheetZoom * 100}%`, maxWidth: 'none' }}
                    draggable={false}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {isReservedGuideOpen ? (
        <div className="reserved-modal-layer fixed inset-0 flex items-center justify-center px-2 py-2 sm:px-4 sm:py-6">
          <button
            type="button"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setIsReservedGuideOpen(false)}
            aria-label="Chiudi informazioni registrazione"
          />

          <div className="relative z-10 flex h-[calc(100dvh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/20 bg-white text-black shadow-2xl sm:h-auto sm:max-h-[86vh]">
            <div className="shrink-0 flex items-start justify-between gap-2 border-b border-gray-200 bg-white px-3 py-3 sm:px-5 sm:py-4 md:px-6">
              <div className="min-w-0 pr-1">
                <h3 className="text-base font-serif font-bold leading-tight sm:text-2xl md:text-[1.75rem]">
                  <span className="sm:hidden">Leggi con attenzione prima di creare un profilo</span>
                  <span className="hidden sm:inline">{RESERVED_AREA_GUIDE_TITLE}</span>
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setIsReservedGuideOpen(false)}
                className="shrink-0 rounded-full border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 active:scale-95 transition-all duration-200 sm:text-sm"
              >
                Chiudi
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5 md:p-6">
              <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
                {RESERVED_AREA_GUIDE_ITEMS.map((item) => (
                  <article key={item.id} className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4 md:p-5">
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <div className="text-2xl sm:text-[1.7rem] leading-none" aria-hidden="true">{item.icon}</div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-lg sm:text-[1.15rem] font-serif font-bold text-black leading-snug">{item.title}</h4>
                        <p className="text-sm sm:text-[0.95rem] text-gray-700 leading-relaxed mt-1.5">{item.description}</p>

                        {item.bullets?.length ? (
                          <ul className="mt-3 space-y-1.5 text-sm sm:text-[0.95rem] text-gray-700">
                            {item.bullets.map((bullet) => (
                              <li key={bullet} className="flex items-start gap-2">
                                <span className="mt-1 text-amber-700">•</span>
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        {item.note ? (
                          <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs sm:text-sm text-amber-900 leading-relaxed">
                            <span className="font-semibold">Nota:</span> {item.note}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="shrink-0 border-t border-gray-200 bg-white px-3 py-3 sm:px-5 sm:py-4">
              <button
                type="button"
                onClick={completeReservedProfileGuide}
                className="w-full rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-extrabold uppercase tracking-wide text-black shadow-lg transition hover:bg-amber-300 active:scale-[0.99] sm:text-base"
              >
                HO LETTO — VAI ALL&apos;ACCESSO
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {currentPage === 'versamenti' && (
      <section id="donazioni" data-page="versamenti" className="page-section v122-login-guide">
        <div id="prima-accesso" className="v123-anchor" aria-hidden="true"/>
        <div className="v122-guide-inner">
          <p className="v122-eyebrow">Korea 2027 · Versamenti e donazioni</p>
          <h2>Prima la distinta, poi il bonifico</h2>
          <p className="v122-intro">Leggi tutte le indicazioni prima di accedere: sono indispensabili per attribuire correttamente quote, rate e ricevute.</p>
          <div className="v122-guide-alert"><AlertCircle size={27}/><div><strong>Il Codice Bonifico è obbligatorio per quote e rate.</strong><p>Nome e cognome non bastano. Senza codice e distinta si fanno soltanto donazioni libere.</p></div></div>
          <div className="v122-guide-actions"><button onClick={()=>{setBankDetailsPurpose('quote');setIsBankDetailsOpen(true);}}><Landmark size={19}/> Vedi dati bancari per le quote</button><button onClick={()=>document.getElementById('bonifici-svizzera')?.scrollIntoView({behavior: 'smooth',block: 'center'})}><Landmark size={19}/> Indicazioni per chi paga dalla Svizzera</button></div>
          <h3>1 · Qual è la tua situazione?</h3>
          <div className="v122-scenarios">
            <article><UserRound/><h4>Pago per me</h4><div className="v122-flow">1 distinta → 1 codice → 1 bonifico → 1 ricevuta</div><p>Il partecipante ordinario paga solo la propria quota. Non usare il tuo codice per quote altrui.</p></article>
            <article><UsersRound/><h4>Siamo in due</h4><div className="v122-flow">2 distinte → 2 codici → 1 bonifico → 2 caricamenti</div><p>Massimo due partecipanti (fratelli, amici, fidanzati). Ciascuno crea e salva la propria distinta; uno paga la somma con entrambi i codici separati da uno spazio. Ciascuno carica la stessa ricevuta dal proprio profilo. La modalità è già attiva e riconosce automaticamente entrambi i codici.</p></article>
            <article><HeartHandshake/><h4>Pago per più persone</h4><div className="v122-flow">1 distinta multipla → 1 codice → 1 bonifico</div><p>Solo profili abilitati: genitore, accompagnatore, responsabile o coniuge autorizzato per l'altro coniuge. Prima di salvare seleziona ogni persona collegata e assegna il suo importo.</p></article>
          </div>
          <h3>2 · Segui tutti e cinque i passaggi</h3>
          <ol className="v122-guide-steps">{KOREA_PAYMENT_STEPS.map(({number,Icon,title,short,detail})=><li key={number}><span>{number}</span><Icon size={24}/><div><h4>{title}</h4><p>{short}</p><details><summary>Dettagli del passaggio</summary><p>{detail}</p></details></div></li>)}</ol>
          <div className="v122-guide-grid">
            <article><KeyRound/><h4>Causale corretta</h4><p>Solo un esempio: non usare questo codice per pagare.</p><code>GMG2027-PHX7ZD3G ROSSI MARIO</code><p>Usa il codice esatto generato dal tuo profilo; in caso di due distinte, entrambi i codici nella stessa causale.</p></article>
            <article className="v122-red"><UploadCloud/><h4>Ricevuta ufficiale</h4><p>Bonifici e versamenti → Ho già effettuato bonifico → Con codice. Seleziona la distinta, indica la data e carica il documento bancario (preferibilmente PDF).</p><strong>NO email · NO WhatsApp · NO screenshot</strong></article>
            <article className="v122-red"><CalendarDays/><h4>Prima rata e scadenze</h4><p>Chi non ha versato la prima rata non ha il posto garantito. È una condizione non negoziabile. Le rate scadute e non saldate restano dovute. La quota totale non è ancora definita.</p><button onClick={()=>navigateToSection('rate-pellegrinaggio')}>Consulta le rate →</button></article>
            <article id="bonifici-svizzera"><Landmark/><h4>Bonifici dalla Svizzera</h4><dl><div><dt>Commissioni per operazione</dt><dd>8,50 €</dd></div><div><dt>Se conversione CHF/EUR</dt><dd>+ 5,00 €</dd></div><div><dt>Totale se conversione</dt><dd>13,50 €</dd></div></dl><p>Verifica i costi con la banca: l’importo netto accreditato deve essere esattamente la quota richiesta. Stessa procedura con codice, distinta e ricevuta anche dalla Svizzera. Per problemi tecnici o contanti contatta l’organizzazione.</p></article>
            <article className="v122-green"><HeartHandshake/><h4>Donazioni libere al Comitato</h4><p>Per sostenere chi ha difficoltà economiche, senza indicare il beneficiario: nessuna distinta né codice, causale DONAZIONE LIBERA. Per quote di persone specifiche usa la procedura ordinaria.</p><button onClick={()=>{setBankDetailsPurpose('donazione');setIsBankDetailsOpen(true);}}>Dati bancari donazione →</button></article>
            <article><FileCheck2/><h4>Perché questa procedura?</h4><p>Come per la GMG internazionale, il codice identifica a chi appartiene il pagamento e le quote, collega distinta, ricevuta e accredito e permette la riconciliazione automatica o la segnalazione delle anomalie. La compilazione di codice, distinta, quote e ricevuta spetta a chi paga. Il codice attribuisce il versamento anche quando paga un genitore o un’altra persona e permette di ripartire gli importi tra i partecipanti e le rispettive rate. Un codice assente o un solo codice personale per due quote non consente la corretta ripartizione. L’amministrazione ha già molte altre attività da seguire: la vostra collaborazione evita verifiche manuali ed è molto gradita.</p></article>
          </div>
          <div className="v127-passport-reminder">
            <AlertCircle size={23} aria-hidden="true" />
            <div><strong>Passaporto: aggiorna subito lo stato nei Documenti.</strong><p>Dati definitivi entro il 15 aprile 2027. Nessuna eccezione.</p></div>
            <button type="button" onClick={()=>navigateToSection('passaporti')}>Leggi l’aggiornamento <ChevronRight size={17} aria-hidden="true" /></button>
          </div>
          <a className="v122-login-button" href={SITE_CONFIG.reservedAreaUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={20}/> HO LETTO — ACCEDI ALL’AREA RISERVATA <ArrowRight size={20}/></a>
        </div>
      </section>
      )}

      {isReservedReadingOpen ? (
        <div className="reserved-modal-layer fixed inset-0 flex items-center justify-center overflow-hidden px-2 py-2 sm:px-4">
          <div className="absolute inset-0 bg-black/85 backdrop-blur-sm" aria-hidden="true"></div>
          <div className="reserved-reading-modal relative z-10 flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-amber-400 bg-slate-950 text-white shadow-2xl sm:rounded-3xl">
            <div className="reserved-reading-header shrink-0 border-b border-white/15 px-4 py-3 sm:px-7 sm:py-4">
              <p className="reserved-reading-eyebrow text-xs font-extrabold uppercase tracking-[0.18em] text-amber-300">Guida</p>
              <h3 className="reserved-reading-title mt-1 font-serif text-2xl font-bold leading-tight sm:text-3xl">Leggi con attenzione prima di accedere</h3>
              <div className="reserved-reading-progress mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${((reservedReadingStep + 1) / RESERVED_AREA_READING_STEPS.length) * 100}%` }}
                ></div>
              </div>
              <p className="reserved-reading-counter mt-2 text-sm text-white/65">Passaggio {reservedReadingStep + 1} di {RESERVED_AREA_READING_STEPS.length}</p>
            </div>

            <div className="reserved-reading-body min-h-0 flex-1 px-5 py-7 sm:px-7 sm:py-8">
              <div className="reserved-reading-card rounded-2xl border border-white/15 bg-white/5 px-5 py-6 text-left">
                <p className="reserved-reading-step-title text-xl font-extrabold leading-snug text-amber-200 sm:text-2xl">
                  {RESERVED_AREA_READING_STEPS[reservedReadingStep].title}
                </p>
                <p className="reserved-reading-step-text mt-4 text-base leading-relaxed text-white/90 sm:text-lg">
                  {RESERVED_AREA_READING_STEPS[reservedReadingStep].text}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (reservedReadingStep < RESERVED_AREA_READING_STEPS.length - 1) {
                    setReservedReadingStep((step) => step + 1);
                  } else {
                    completeReservedAreaReading();
                  }
                }}
                className="reserved-reading-button mt-6 w-full rounded-xl bg-amber-400 px-5 py-4 text-base font-extrabold uppercase tracking-wide text-black shadow-lg transition hover:bg-amber-300 active:scale-[0.99]"
              >
                {reservedReadingStep < RESERVED_AREA_READING_STEPS.length - 1 ? 'HO LETTO — CONTINUA' : 'HO LETTO E CAPITO'}
              </button>
              <p className="reserved-reading-footer mt-3 text-center text-xs leading-relaxed text-white/50">
                Al termine verrai portato agli avvisi importanti sul passaporto e, subito dopo, alle informazioni su visti e richiesta del passaporto presso gli uffici postali. Dopo averle lette tornerai all&apos;inizio della sezione Area Riservata per proseguire fino a “LEGGI PRIMA DI REGISTRARTI” e all&apos;accesso.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {isBankDetailsOpen ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-3 py-4 sm:px-4 sm:py-6">
          <button
            type="button"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setIsBankDetailsOpen(false)}
            aria-label="Chiudi dati bancari"
          />
          <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl bg-white text-black shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-4 sm:px-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">JMJ Seoul 2027</p>
                <h3 className="text-xl font-serif font-bold sm:text-2xl">{bankDetailsPurpose === 'donazione' ? 'Dati bancari per donazioni' : 'Dati bancari per le quote'}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsBankDetailsOpen(false)}
                className="rounded-full border border-gray-300 p-2 text-gray-700 hover:bg-gray-100"
                aria-label="Chiudi"
              >
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto p-4 sm:p-5">
              {bankDetailsPurpose === 'donazione' ? (
                <div className="mb-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-emerald-950 sm:text-base">
                  <p className="font-extrabold">DONAZIONE LIBERA — NESSUN CODICE BONIFICO NECESSARIO</p>
                  <p className="mt-1">Le donazioni libere servono ad <strong>aiutare chi è in difficoltà economica a partecipare ai pellegrinaggi</strong>. Puoi donare direttamente con le coordinate qui sotto, <strong>senza generare codice o distinta nell&apos;Area Riservata</strong> e senza indicare il nome di chi riceverà l&apos;aiuto.</p>
                  <p className="mt-3">Causale: <strong className="font-mono">DONAZIONE LIBERA</strong></p>
                  <p className="mt-2 font-semibold">Se invece stai pagando la quota di iscrizione o una rata per uno specifico partecipante, devi seguire la procedura ordinaria con Codice Bonifico e distinta.</p>
                </div>
              ) : (
                <div className="mb-4 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950 sm:text-base">
                  <p className="font-extrabold text-red-900">ATTENZIONE — PER LE QUOTE IL CODICE È OBBLIGATORIO</p>
                  <p className="mt-1">Per le quote usa queste coordinate <strong>solo dopo</strong> aver salvato la distinta in <strong>Area Riservata → Bonifici e versamenti</strong>. Korea 2027 è selezionato automaticamente. Indica solo le quote consentite dal tuo profilo e riporta <strong>il codice esatto nella causale</strong>. Dopo il bonifico seleziona la distinta in <strong>“Ho già effettuato bonifico” → “Con codice”</strong> e allega la <strong>ricevuta bancaria ufficiale (preferibilmente PDF), non uno screenshot</strong>. <strong>Non inviarla via email o WhatsApp.</strong></p>
                  <p className="mt-2 font-semibold">Per le donazioni libere destinate ad aiutare chi è in difficoltà, il codice non è necessario.</p>
                </div>
              )}
              <img src="/images/banca-sella-coordinate.png" alt="Banca Sella" className="mx-auto mb-4 hidden w-full rounded border border-gray-200 sm:block" />
              <div className="space-y-3 text-sm sm:text-base">
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Intestazione conto</p>
                  <p className="mt-1 font-semibold">COMITATO PELLEGRINAGGI CNC PIEMONTE</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Indirizzo Comitato</p>
                  <p className="mt-1 font-semibold">VIA PO, 16 - 10123 TORINO (TO)</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">IBAN</p>
                  <p className="mt-1 break-all font-mono font-semibold">IT97M0326830940052574350520</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">BIC / Codice Swift</p>
                  <p className="mt-1 font-mono font-semibold">SELBIT2BXXX</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {currentPage === 'versamenti' && <KoreaRatesSection />}
      {currentPage === 'posti' && <SeoulAvailabilitySection />}

      <footer className="site-footer bg-gray-900 text-white py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap justify-center gap-6 mb-8">
            <a href="/" onClick={e=>{e.preventDefault();navigateToSection('home');}} className="hover:text-amber-500 transition-colors">Home Page</a>
            <a href="/pellegrinaggio#wyd-seul" onClick={e=>{e.preventDefault();navigateToSection('wyd-seul');}} className="hover:text-amber-500 transition-colors">WYD Seoul 2027</a>
            <a href="/pellegrinaggio#gmg-2027-iscrizione" onClick={e=>{e.preventDefault();navigateToSection('gmg-2027-iscrizione');}} className="hover:text-amber-500 transition-colors">Iscrizione pellegrinaggio vocazionale</a>
            <a href="/app#installa-app" onClick={e=>{e.preventDefault();navigateToSection('installa-app');}} className="hover:text-amber-500 transition-colors">App sul cellulare</a>
            <a href="/versamenti#donazioni" onClick={e=>{e.preventDefault();navigateToSection('donazioni');}} className="hover:text-amber-500 transition-colors">Versamenti e donazioni</a>
            <a href="/centro-vocazionale" onClick={e=>{e.preventDefault();navigateToSection('centro-vocazionale');}} className="hover:text-amber-500 transition-colors">Centro Vocazionale Femminile</a>
            <a href="/posti#posti-lista-attesa" onClick={e=>{e.preventDefault();navigateToSection('posti-lista-attesa');}} className="hover:text-amber-500 transition-colors">Posti e lista d’attesa</a>
            <a href="/versamenti#rate-pellegrinaggio" onClick={e=>{e.preventDefault();navigateToSection('rate-pellegrinaggio');}} className="hover:text-amber-500 transition-colors">Rate e calendario</a>
          </div>

          <div className="text-center text-sm text-gray-400 space-y-2">
            <p>© 2026 Pellegrinaggi CnC Piemonte. Tutti i diritti riservati.</p>
<FooterCredit />
          </div>
        </div>
      </footer>
      {currentPage === 'home' && <SiteNews />}
      <FloatingAssistance />
      <VisitCounterBadge />
    </div>
  );
}

export default App;
