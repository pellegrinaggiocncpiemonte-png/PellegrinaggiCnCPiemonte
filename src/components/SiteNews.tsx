import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, ChevronRight, X } from 'lucide-react';
import { navigateToSection, SECTION_PAGE } from '../config/sitePages';

type Notice = { id: string; title: string; description: string; section: string; kind: string; active: boolean; starts?: string; ends?: string; priority?: boolean };
const SEEN = 'cnc-site-news-seen-v1';
const targets = new Set(Object.keys(SECTION_PAGE));
function seenIds(): string[] { try { const data = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(data) ? data.filter(v => typeof v === 'string') : []; } catch { return []; } }
function available(items: unknown): Notice[] {
  if (!Array.isArray(items)) return [];
  const now = new Date().toISOString().slice(0,10);
  return items.filter((v): v is Notice => !!v && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.description === 'string' && typeof v.kind === 'string' && v.active === true && targets.has(v.section) && (!v.starts || v.starts <= now) && (!v.ends || v.ends >= now));
}
export default function SiteNews() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [seen, setSeen] = useState(seenIds);
  const [manual, setManual] = useState(false);
  const [ready, setReady] = useState(false);
  const [delayElapsed, setDelayElapsed] = useState(false);
  const pending = notices.filter(n => !seen.includes(n.id));
  const open = ready && (manual || (delayElapsed && pending.length > 0));
  const displayed = notices;
  const visibleNotices = displayed;
  useEffect(() => {
    let alive = true;
    async function load() {
      let items: Notice[] = [];
      try {
        const local = await fetch('/site-news.json', {cache:'no-store'});
        if(local.ok) items = available(await local.json());
      } catch { /* local optional */ }
      try {
        const remote = await fetch('/api/site-news', {cache:'no-store', signal: AbortSignal.timeout(6000)});
        if(remote.ok) {
          const data = await remote.json();
          if(data.ok && Array.isArray(data.notices)) {
            // Gli avvisi locali prioritari restano visibili fino alla loro scadenza;
            // il foglio remoto continua a gestire gli altri avvisi.
            const priority = items.filter(n=>n.priority === true);
            items = [...priority, ...available(data.notices).filter(n=>!priority.some(p=>p.id === n.id))];
          }
        }
      } catch { /* fallback to local configuration */ }
      if(alive) {setNotices(items); setReady(true);}
    }
    void load(); return () => {alive=false;};
  }, []);
  useEffect(() => {
    if (!ready) return;
    let timer: number;
    const show = () => {
      if (document.body.style.overflow === 'hidden' || document.documentElement.classList.contains('cinematic-intro-active')) { timer = window.setTimeout(show, 800); return; }
      setDelayElapsed(true);
    };
    timer = window.setTimeout(show, 3000);
    return () => window.clearTimeout(timer);
  }, [ready]);
  function dismiss() {
    const next = [...new Set([...seen, ...displayed.map(n => n.id)])];
    setSeen(next); setManual(false); try { localStorage.setItem(SEEN, JSON.stringify(next)); } catch { /* private browsing */ }
  }
  useEffect(() => { if (!open) return; const handler = (e: KeyboardEvent) => {if(e.key==='Escape') dismiss();}; window.addEventListener('keydown',handler); return () => window.removeEventListener('keydown',handler); }, [open, seen, manual, notices]);
  if (!ready || notices.length===0) return null;
  const mobileSlot = document.getElementById('v131-mobile-news-slot');
  const newsButton = (className: string) => <button className={className} type="button" onClick={()=>setManual(true)} aria-label="Rileggi gli ultimi aggiornamenti"><Bell size={19} aria-hidden="true"/> <span>Ultimi aggiornamenti</span></button>;
  return <>
    {newsButton('v122-news-bell v131-news-desktop')}
    {mobileSlot && createPortal(newsButton('v122-news-bell v131-news-mobile'), mobileSlot)}
    {open && <div className="v122-news-layer" onClick={dismiss}>
      <section role="dialog" aria-modal="true" aria-labelledby="v122-news-title" className="v122-news-panel v126-news-compact" onClick={e=>e.stopPropagation()}>
        <header><h2 id="v122-news-title"><Bell size={18} aria-hidden="true"/> Ultimi aggiornamenti</h2><button autoFocus type="button" onClick={dismiss} aria-label="Chiudi aggiornamenti"><X size={21}/></button></header>
        <div className="v126-news-list">
          {visibleNotices.map(n=><button key={n.id} type="button" className={`v126-news-row${n.priority === true ? " v127-news-priority" : ""}`} aria-label={`${n.title}: ${n.description}. Apri la sezione`} onClick={()=>{dismiss();navigateToSection(n.section);}}>
            <span className="v126-news-copy"><small>{n.kind}</small><strong>{n.title}</strong><span className="v126-news-summary">{n.description}</span></span>
            <ChevronRight size={20} aria-hidden="true"/>
          </button>)}
        </div>
        <footer className="v126-news-footer v129-news-footer">
          <button type="button" className="v126-news-dismiss" onClick={dismiss}>Chiudi</button>
        </footer>
      </section>
    </div>}
  </>;
}
