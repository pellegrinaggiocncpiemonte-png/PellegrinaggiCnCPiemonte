import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import CVF from './components/CVF';
import Navigation from './components/Navigation';
import FooterCredit from './components/FooterCredit';
import './index.css';

// La SPA controlla lo scroll per ciascuna pagina, anche dopo un ricaricamento.
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

const path = window.location.pathname.replace(/\/+$/, '');
const cvf = path === '/centro-vocazionale' || path === '/centro-vocazionale/admin';
const cvfAdmin = path.endsWith('/admin');
if (cvf) window.addEventListener('site-route-change', () => window.location.reload());
if (cvf) document.title = (cvfAdmin ? 'Amministrazione · ' : '') + 'Centro Vocazionale Femminile';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {cvf ? <div className={`cvf-page site-shell site-page site-page-${cvfAdmin ? 'centro-vocazionale-admin' : 'centro-vocazionale'}`}><Navigation/><header className="cvf-header"><div><span>CAMMINO NEOCATECUMENALE</span><h1>Centro Vocazionale Femminile</h1><p>Piemonte e Svizzera</p></div></header><CVF admin={cvfAdmin}/><footer className="site-footer bg-gray-900 text-white py-12 cvf-footer"><div className="container mx-auto px-4"><div className="flex flex-wrap justify-center gap-6 mb-8"><a href="/">Home Page</a><a href="/pellegrinaggio#wyd-seul">WYD Seoul 2027</a><a href="/posti#posti-lista-attesa">Posti e lista d’attesa</a><a href="/versamenti#rate-pellegrinaggio">Rate e calendario</a><a href="/centro-vocazionale">Centro Vocazionale Femminile</a></div><div className="text-center text-sm text-gray-400 space-y-2"><p>© 2026 Pellegrinaggi CnC Piemonte. Tutti i diritti riservati.</p><FooterCredit enabled={!cvfAdmin}/></div></div></footer></div> : <App />}
  </StrictMode>
);
