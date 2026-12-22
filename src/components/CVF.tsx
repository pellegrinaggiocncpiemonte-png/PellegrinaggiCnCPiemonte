import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarDays, MapPin, Clock, Church, Phone, Mail, CheckCircle, Lock, UploadCloud, RefreshCw, X, Users, FileText, Menu, Plus, LogOut, ExternalLink, ChevronDown, Globe, Copy, Contact, QrCode, Download, Trash2 } from 'lucide-react';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import './cvf.css';
import CVFPosterViewer from './CVFPosterViewer';

type Row = Record<string,string>;
type Snapshot = Record<string,Row[]>;
type Event = {id:string;anno_id:string;ciclo_id:string;ordine:string;tipo:string;titolo:string;tema:string;versetto:string;data:string;ora_ritrovo:string;ora_fine:string;luogo:string;maps_url:string;programma:string;agape:string;pranzo_tipo?:string;pranzo_note?:string;ora_eucaristia:string;adesioni_aperte:boolean;locandina?:Row;pellegrinaggio?:Row};
type PublicData = {attivo:boolean;config?:Row;contatti?:Row[];contatto_richieste_attivo?:boolean;nome_contatto_richieste?:string;incontri:Event[];anni?:Row[];cicli?:Row[];comunicazioni?:Row[]};
type Session = {authenticated:boolean;ready:boolean;backend:boolean;antispam:boolean;local?:boolean;demo?:boolean};
const API='/api/cvf';
const ROOT='/centro-vocazionale';
const TYPES:Record<string,string>={ORDINARIO:'Incontro vocazionale',SCRUTATIO:'Scrutatio della Parola',EUCARISTIA:'Eucaristia',PELLEGRINAGGIO:'Pellegrinaggio con Eucaristia',VISITA:'Visita organizzata'};
const LUNCH:Record<string,string>={AL_SACCO:'Pranzo al sacco',PIZZERIA:'Pranzo in pizzeria',OFFERTO:'Pranzo offerto',STRUTTURA_PAGAMENTO:'Pranzo a pagamento presso una struttura di accoglienza',ALTRO:'Altra modalità',NON_PREVISTO:'Pranzo non previsto'};
function LunchInfo({event}:{event:{pranzo_tipo?:string;pranzo_note?:string}}){const kind=event.pranzo_tipo||'';if(!kind||!LUNCH[kind])return null;return <div className="cvf-inset cvf-lunch"><strong>Pranzo</strong><p>{LUNCH[kind]}</p>{event.pranzo_note&&<p className="cvf-pre">{event.pranzo_note}</p>}</div>}
const ERRORS:Record<string,string>={INCONTRO_CON_ADESIONI:'Questo incontro ha adesioni registrate. Elimina prima singolarmente le richieste che non vuoi conservare.',NON_TROVATO:'Elemento non trovato. Aggiorna l’elenco e riprova.',AZIONE_NON_VALIDA:'Funzione non disponibile: verifica che il backend CVF sia aggiornato alla versione 1.8.',CREDENZIALI_NON_VALIDE:'Utente o password non corretti.',CONFIGURAZIONE_MANCANTE:'Il collegamento al Centro non è ancora configurato.',BACKEND_NON_DISPONIBILE:'Il servizio non è raggiungibile. Riprova tra poco.',NON_AUTORIZZATO:'Accesso non autorizzato. Accedi con le credenziali amministrative.',CONTATTO_CHIUSO:'Il modulo di contatto non è al momento disponibile. Usa i recapiti dell’équipe.',ADESIONI_CHIUSE:'Le adesioni a questa iniziativa sono chiuse.',MINORE_CONTATTO:'Per le minorenni, contatta direttamente l’équipe.',DUPLICATO:'Risulta già una richiesta per questa iniziativa. Contatta l’équipe per eventuali correzioni.',DATI_NON_VALIDI:'Controlla i dati inseriti. Usa gg/mm/yyyy per le date e hh:mm per gli orari.',PRIVACY_NON_CONFIGURATA:'Completa e pubblica l’informativa nella sezione Privacy prima di abilitare i moduli.',CONSENSO_RICHIESTO:'Leggi l’informativa e conferma il consenso.',PUBBLICAZIONE_NON_VALIDA:'Inserisci data, luogo e orario prima di pubblicare.',FILE_NON_VALIDO:'File non valido. Usa PDF, JPG, PNG o WebP fino a 3 MiB.',TROPPE_RICHIESTE:'Troppi tentativi. Riprova più tardi.',ANTISPAM_NON_CONFIGURATO:'Il modulo non è ancora attivo.',ANTISPAM_NON_DISPONIBILE:'Protezione del modulo temporaneamente non disponibile.',CONFIG_NON_VALIDA:'Impostazione non valida.',RIPROVA:'Il sistema è occupato. Riprova.',EMAIL_NON_INVIATA:'Email non inviata. Verifica il registro degli invii.'};
const msg=(e:unknown)=>e instanceof Error?(ERRORS[e.message]||'Operazione non riuscita. Riprova o contatta l’équipe.'):'Operazione non riuscita.';
async function call<T>(action:string,data:object={}):Promise<T>{const r=await fetch(API,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,data})});if(!r.headers.get('content-type')?.includes('application/json'))throw new Error('CONFIGURAZIONE_MANCANTE');const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||'BACKEND_NON_DISPONIBILE');return j.data as T;}
const safeLink=(s?:string)=>{try{return new URL(s||'').protocol==='https:'?s:undefined;}catch{return undefined;}};
const posterUrl=(id:string,admin=false,download=false)=>`${API}?mode=poster&id=${encodeURIComponent(id)}${admin?'&admin=1':''}${download?'&download=1':''}`;
// Compare calendar days in the Centre's time zone, not UTC or the device's time zone.
const isPastEvent=(s:string)=>{const iso=/^\d{2}\/\d{2}\/\d{4}$/.test(s)?s.split('/').reverse().join('-'):s;const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return /^\d{4}-\d{2}-\d{2}$/.test(iso)&&iso<today;};
const dateText=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s.split('-').reverse().join('/'):/^\d{2}\/\d{2}\/\d{4}$/.test(s)?s:'Data da definire';
const dateValue=(s:string)=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);if(!m)throw new Error('DATI_NON_VALIDI');const iso=m[3]+'-'+m[2]+'-'+m[1];const d=new Date(iso+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==iso)throw new Error('DATI_NON_VALIDI');return iso;};
const dateTimeText=(s:string)=>{const d=new Date(s);return s&&Number.isFinite(+d)?new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(d):s;};
const displayValue=(k:string,v:string)=>['data','data_inizio','data_fine'].includes(k)?dateText(v):['ricevuta_il','consenso_il','aggiornato_il','caricata_il','data_ora','dal','al','apertura_adesioni','chiusura_adesioni'].includes(k)?dateTimeText(v):v;
const sortEvents=<T extends {data:string;ordine:string}>(xs:T[])=>[...xs].sort((a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||Number(a.ordine)-Number(b.ordine));
// A single native top-layer modal, even while another dialog is open.
let spinnerCount=0, spinnerDialog:HTMLDialogElement|null=null, spinnerFrame=0;
function Spinner({text="Caricamento"}:{text?:string}){
 useEffect(()=>{spinnerCount++;if(!spinnerDialog){
   const el=document.createElement('dialog');el.className='cvf-global-spinner';el.setAttribute('aria-label','Operazione in corso');el.setAttribute('aria-busy','true');el.addEventListener('cancel',e=>e.preventDefault());
   const ring=document.createElement('span');ring.className='cvf-spinner-ring';ring.setAttribute('aria-hidden','true');el.append(ring);document.body.append(el);spinnerDialog=el;
   spinnerFrame=requestAnimationFrame(()=>{if(el.isConnected&&!el.open)el.showModal();});
 }return()=>{spinnerCount--;if(spinnerCount===0&&spinnerDialog){cancelAnimationFrame(spinnerFrame);spinnerDialog.close();spinnerDialog.remove();spinnerDialog=null;}};},[]);
 return <span className="cvf-visually-hidden" role="status">{text}</span>;
}
const expiredEvent=(s:string)=>{const iso=/^\d{2}\/\d{2}\/\d{4}$/.test(s)?s.split('/').reverse().join('-'):s;if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false;const [y,m,d]=iso.split('-').map(Number),last=new Date(Date.UTC(y,m+4,0)).getUTCDate(),expiry=new Date(Date.UTC(y,m+3,Math.min(d,last))).toISOString().slice(0,10);return expiry<=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());};
function PosterThumb({url,image,name}:{url:string;image:boolean;name:string}){
 const canvas=useRef<HTMLCanvasElement>(null),[failed,setFailed]=useState(false),[ready,setReady]=useState(false);
 useEffect(()=>{if(image)return;let stopped=false;let task:ReturnType<typeof import('pdfjs-dist')['getDocument']>|undefined;let render:ReturnType<import('pdfjs-dist').PDFPageProxy['render']>|undefined;
 void(async()=>{try{const [pdf,worker]=await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);if(stopped)return;pdf.GlobalWorkerOptions.workerSrc=worker.default;task=pdf.getDocument({url,isEvalSupported:false,useSystemFonts:true});const doc=await task.promise;const page=await doc.getPage(1);const c=canvas.current;if(stopped||!c)return;const natural=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(360/natural.width,480/natural.height)});c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);const context=c.getContext('2d');if(!context)throw new Error();render=page.render({canvasContext:context,viewport:v});await render.promise;if(!stopped)setReady(true);}catch{if(!stopped)setFailed(true);}})();
 return()=>{stopped=true;render?.cancel();if(task)void task.destroy().catch(()=>{});};},[url,image]);
 return <>{!ready&&<span className="cvf-thumb-placeholder"><span className="cvf-thumb-icon"><FileText size={34}/>{!failed&&<span className="cvf-thumb-spinner" aria-hidden="true"/>}</span><span className={failed?'':'cvf-visually-hidden'} role={failed?'alert':'status'}>{failed?'Anteprima non disponibile':'Caricamento anteprima'}</span></span>}{!failed&&(image?<img className={!ready?'cvf-thumb-hidden':''} src={url} alt={name} onLoad={()=>setReady(true)} onError={()=>setFailed(true)}/>:<canvas className={!ready?'cvf-thumb-hidden':''} ref={canvas} role="img" aria-label={'Prima pagina: '+name}/>)}</>;
}
function Field({label,value,onChange,type='text',options,multiline=false,required=false}:{label:string;value:string;onChange:(v:string)=>void;type?:string;options?:{value:string;label:string}[];multiline?:boolean;required?:boolean}){return <label className="cvf-field"><span>{label}{required?' *':''}</span>{options?<select value={value} onChange={e=>onChange(e.target.value)} required={required}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:multiline?<textarea value={value} onChange={e=>onChange(e.target.value)} rows={3} required={required}/>:<input type={type==='date'||type==='datetime-local'?'text':type} placeholder={type==='date'?'gg/mm/yyyy':type==='datetime-local'?'gg/mm/yyyy hh:mm':undefined} value={value} onChange={e=>onChange(e.target.value)} required={required}/>}</label>}
const yesNo=[{value:'NO',label:'No'},{value:'SI',label:'Sì'}];
const choices=(r:Row[],label='titolo')=>[{value:'',label:'Seleziona…'},...r.map(x=>({value:x.id,label:x[label]||x.id}))];
function Poster({file,admin=false}:{file:Row;admin?:boolean}){
 const url=posterUrl(file.id,admin),image=Boolean(file.mime_type?.startsWith('image/'));
 const [open,setOpen]=useState(false),[downloading,setDownloading]=useState(false),[error,setError]=useState('');
 const download=async()=>{if(downloading)return;setDownloading(true);setError('');try{const r=await fetch(posterUrl(file.id,admin,true));if(!r.ok)throw new Error('NON_TROVATO');const blob=await r.blob();const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=file.nome_file||'locandina';a.click();setTimeout(()=>URL.revokeObjectURL(href),3000);}catch(e){setError(msg(e));}finally{setDownloading(false);}};
 return <div className="cvf-poster">{!admin&&<h4 className="cvf-poster-label">Locandina dell’incontro</h4>}<button type="button" className="cvf-poster-thumb cvf-thumb-compact" onClick={()=>setOpen(true)} aria-label="Ingrandisci locandina"><PosterThumb key={url} url={url} image={image} name={file.nome_file||'Locandina'}/></button><p className="cvf-poster-hint">Premi sulla locandina per ingrandire.</p><div className="cvf-actions cvf-poster-actions">{(admin||file.download==='SI')&&<button type="button" className="cvf-button cvf-secondary" disabled={downloading} onClick={()=>void download()}><Download size={16}/> Scarica</button>}</div>{downloading&&<Spinner/>}{error&&<p role="alert" className="cvf-error">{error}</p>}{open&&<CVFPosterViewer url={url} name={file.nome_file||'Locandina'} image={image} onClose={()=>setOpen(false)}/>}</div>
}
function Dialog({children,onClose,title}:{children:ReactNode;onClose:()=>void;title:string}){const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);return <dialog ref={ref} className="cvf-dialog" onCancel={e=>{e.preventDefault();e.stopPropagation();onClose();}}><div className="cvf-dialog-head"><h2>{title}</h2><button type="button" className="cvf-icon" onClick={onClose} aria-label="Chiudi"><X/></button></div>{children}</dialog>}
type PhoneCountry = CountryCode | 'OTHER';
const countryNames=new Intl.DisplayNames(['it'],{type:'region'});
const countryLabel=(code:CountryCode)=>countryNames.of(code)||code;
const phonePrefix=(code:CountryCode)=>'+'+getCountryCallingCode(code);
const countryFlag=(code:CountryCode)=>String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)));
const phoneCountries=getCountries().sort((a,b)=>countryLabel(a).localeCompare(countryLabel(b),'it'));
const priorityPhoneCountries:CountryCode[]=['IT','CH'];
const remainingPhoneCountries=phoneCountries.filter(c=>!priorityPhoneCountries.includes(c));
const flagAssets=import.meta.glob<string>('../../node_modules/flag-icons/flags/4x3/*.svg',{query:'?url',import:'default'});
const flagAsset=(country:CountryCode)=>flagAssets['../../node_modules/flag-icons/flags/4x3/'+(country==='AC'?'sh-ac':country==='TA'?'sh-ta':country.toLowerCase())+'.svg'];
const primaryByPrefix=new Map<string,CountryCode>();
// Use familiar defaults for shared calling codes if a pasted number is too
// short to identify a specific country yet.
for(const c of ['US','GB','RU','AU','FI','NO','IT','CH',...phoneCountries] as CountryCode[]){
  const code=getCountryCallingCode(c);
  if(!primaryByPrefix.has(code))primaryByPrefix.set(code,c);
}
const knownPrefixes=[...primaryByPrefix.keys()].sort((a,b)=>b.length-a.length);

function phoneParts(value:string,preferred:PhoneCountry='OTHER'):{country:PhoneCountry;number:string}|null {
  const clean=value.replace(/[\s().-]/g,'');
  const international=clean.startsWith('00')?'+'+clean.slice(2):clean;
  if(!international.startsWith('+'))return null;
  if(!/^\+\d*$/.test(international))return {country:'OTHER',number:international};
  const callingCode=knownPrefixes.find(code=>international.startsWith('+'+code));
  if(!callingCode)return {country:'OTHER',number:international};
  const parsed=parsePhoneNumberFromString(international,{extract:false});
  const detected=parsed?.country
    ||(preferred!=='OTHER'&&getCountryCallingCode(preferred)===callingCode?preferred:primaryByPrefix.get(callingCode));
  if(!detected)return {country:'OTHER',number:international};
  return {country:detected,number:parsed?.nationalNumber??international.slice(1+callingCode.length)};
}

function completePhone(country:PhoneCountry,value:string):string|null {
  const parsed=phoneParts(value,country);
  const c=parsed?.country||country;
  const number=(parsed?.number??value).replace(/[\s().-]/g,'');
  if(c==='OTHER')return /^\+[1-9]\d{5,14}$/.test(number)?number:null;
  if(!/^\d+$/.test(number))return null;
  // National numbering rules preserve important zeros (e.g. Italian landlines)
  // and remove domestic trunk prefixes where appropriate (e.g. CH, FR, GB).
  const normalized=parsePhoneNumberFromString(number,{defaultCountry:c,extract:false});
  if(!normalized||normalized.countryCallingCode!==getCountryCallingCode(c))return null;
  if(normalized.nationalNumber.length<6&&!normalized.isPossible())return null;
  return /^\+[1-9]\d{5,14}$/.test(normalized.number)?normalized.number:null;
}

function PhoneFlag({country}:{country:PhoneCountry}){
  const [asset,setAsset]=useState<{country:PhoneCountry;src:string}|null>(null);
  useEffect(()=>{
    if(country==='OTHER')return;
    let active=true;
    flagAsset(country)?.().then(src=>{if(active)setAsset({country,src});}).catch(()=>{});
    return()=>{active=false;};
  },[country]);
  if(country==='OTHER')return <Globe size={17}/>;
  return asset?.country===country?<img className="cvf-country-flag" src={asset.src} alt="" aria-hidden="true"/>:<span className="cvf-country-emoji" aria-hidden="true">{countryFlag(country)}</span>;
}
function PhoneField({country,number,onCountry,onNumber,invalid,required=true}:{country:PhoneCountry;number:string;onCountry:(c:PhoneCountry)=>void;onNumber:(v:string)=>void;invalid:boolean;required?:boolean}){
  const option=(c:CountryCode)=><option value={c} key={c}>{countryLabel(c)} {countryFlag(c)} ({phonePrefix(c)})</option>;
  return <div className="cvf-field cvf-phone-field">
    <label htmlFor="cvf-phone-number">Telefono{required?" *":" (facoltativo)"}</label>
    <div className="cvf-phone-controls">
      <div className="cvf-phone-prefix">
        <span className="cvf-prefix-display" aria-hidden="true">
          <PhoneFlag country={country}/>
          <span>{country==='OTHER'?'Altro':phonePrefix(country)}</span><ChevronDown size={14}/>
        </span>
        <select aria-label="Paese e prefisso internazionale" value={country} onChange={e=>onCountry(e.target.value as PhoneCountry)}>
          <optgroup label="Italia e Svizzera">{priorityPhoneCountries.map(option)}</optgroup>
          <optgroup label="Altri Paesi e territori">{remainingPhoneCountries.map(option)}</optgroup>
          <option value="OTHER">Altro numero internazionale</option>
        </select>
      </div>
      <input id="cvf-phone-number" type="tel" inputMode="tel" autoComplete={country==='OTHER'?'tel':'tel-national'} aria-invalid={invalid||undefined} required={required} value={number} placeholder={country==='OTHER'?'+33 6 12 34 56 78':country==='CH'?'79 123 45 67':country==='IT'?'333 123 4567':'Numero di telefono'} onChange={e=>onNumber(e.target.value)}/>
    </div>
  </div>;
}

function PrivacyConsent({config,contact=false,checked,onChange}:{config:Row;contact?:boolean;checked:boolean;onChange:(value:boolean)=>void}){
  const [open,setOpen]=useState(false);
  return <div className="cvf-privacy-box cvf-stack">
    <strong>Privacy e trattamento dei dati personali</strong><p>I dati forniti saranno utilizzati per gestire {contact?'la tua richiesta di contatto':'la tua adesione'} e le relative comunicazioni del Centro.</p>
    <button type="button" className="cvf-privacy-link" onClick={()=>setOpen(true)}>Leggi l’informativa completa</button>
    <label className="cvf-check"><input type="checkbox" required checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{contact?config.privacy_contatto_consenso:config.privacy_consenso}</span></label>
    {open&&<Dialog title="Informativa privacy" onClose={()=>setOpen(false)}><div className="cvf-stack"><p className="cvf-pre cvf-privacy-document">{config.privacy_testo}</p><small>Versione: {config.privacy_version}</small><button type="button" className="cvf-button cvf-secondary" onClick={()=>setOpen(false)}>Chiudi informativa</button></div></Dialog>}
  </div>;
}
function Adhesion({event,config,onClose,demo=false}:{event:Event;config:Row;onClose:()=>void;demo?:boolean}){const [f,setF]=useState<Row>({cognome:'',nome:'',eta:'',email:'',telefono:'',citta_cammino:'',website:''});const [country,setCountry]=useState<PhoneCountry>('IT');const [phoneInvalid,setPhoneInvalid]=useState(false);const [acceptedVersion,setAcceptedVersion]=useState('');const consent=!!config.privacy_version&&acceptedVersion===config.privacy_version;const setConsent=(v:boolean)=>setAcceptedVersion(v?config.privacy_version:'');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [result,setResult]=useState<{id:string;email:boolean}|null>(null);const requestId=useRef(crypto.randomUUID());const onNumber=(value:string)=>{const parsed=phoneParts(value,country);if(parsed)setCountry(parsed.country);setF(x=>({...x,telefono:parsed?.number??value}));setPhoneInvalid(false);setError(v=>v==='Controlla il numero di telefono e il prefisso internazionale.'?'':v);};const onCountry=(next:PhoneCountry)=>{setCountry(next);setF(x=>{const parsed=phoneParts(x.telefono,next);return {...x,telefono:parsed&&next!=='OTHER'?(parsed.country===next?parsed.number:''):x.telefono};});setPhoneInvalid(false);setError(v=>v==='Controlla il numero di telefono e il prefisso internazionale.'?'':v);};const send=async(e:FormEvent)=>{e.preventDefault();if(busy)return;const telefono=completePhone(country,f.telefono);if(!telefono){setPhoneInvalid(true);setError('Controlla il numero di telefono e il prefisso internazionale.');document.getElementById('cvf-phone-number')?.focus();return;}setBusy(true);setError('');try{setResult(await call('public.submit',{...f,telefono,incontro_id:event.id,request_id:requestId.current,consenso:consent,privacy_version:config.privacy_version}));}catch(e){setError(msg(e));}finally{setBusy(false);}};return <Dialog title={result?'Adesione ricevuta!':'Richiesta di adesione'} onClose={()=>{if(!busy)onClose();}}>{result?<div className="cvf-success"><CheckCircle size={54}/><h3>La tua richiesta è stata registrata correttamente.</h3><p>{result.email?(demo?'Email di prova generata. Puoi visualizzarla in Amministrazione → Log email. Nessuna email reale è stata spedita.':'Riceverai all’indirizzo indicato un’email con il riepilogo della richiesta. Controlla anche la cartella Spam.'):'La richiesta è registrata, ma l’email di conferma non è stata inviata. L’équipe potrà reinviarla.'}</p><p className="cvf-adhesion-reference">Riferimento: <strong>{result.id}</strong></p><button className="cvf-button" onClick={onClose}>Chiudi</button></div>:<form onSubmit={send} className="cvf-stack"><p><strong>{event.titolo}</strong><br/>{dateText(event.data)} · {event.ora_ritrovo} · {event.luogo}</p><LunchInfo event={event}/><fieldset disabled={busy} className="cvf-stack"><div className="cvf-grid">{[['cognome','Cognome','text'],['nome','Nome','text'],['eta','Età (anni compiuti)','number'],['email','Email','email'],].map(([k,l,t])=><Field key={k} label={l} value={f[k]} type={t} required onChange={v=>setF(x=>({...x,[k]:v}))}/>)}<PhoneField country={country} number={f.telefono} onCountry={onCountry} onNumber={onNumber} invalid={phoneInvalid}/><Field label="Città in cui fai il Cammino" value={f.citta_cammino} required onChange={v=>setF(x=>({...x,citta_cammino:v}))}/></div><div className="cvf-honeypot" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={e=>setF(x=>({...x,website:e.target.value}))}/></label></div>{Number(f.eta)>0&&Number(f.eta)<18&&<p className="cvf-notice">Per le minorenni contattare direttamente l’équipe{config.telefono_contatto?' al '+config.telefono_contatto:''}.</p>}<PrivacyConsent config={config} checked={consent} onChange={setConsent}/><button className="cvf-button" disabled={busy||!consent||(Number(f.eta)>0&&Number(f.eta)<18)}>{busy?<Spinner text="Invio in corso…"/>:'Invia adesione'}</button></fieldset>{error&&<p role="alert" className="cvf-error">{error}</p>}</form>}</Dialog>}

const CONTACT_REASONS:Record<string,string>={PARTECIPARE:'Desidero partecipare al Centro',INFORMAZIONI:'Informazioni sugli incontri',ALTRO:'Altro'};
const contactName=(s?:string)=>s?s.toLocaleLowerCase('it-IT').replace(/(^|\s)\p{L}/gu,m=>m.toLocaleUpperCase('it-IT')):'';
function ContactForm({config,onClose,demo}:{config:Row;onClose:()=>void;demo:boolean}){
  const [f,setF]=useState<Row>({cognome:'',nome:'',email:'',telefono:'',motivo:'PARTECIPARE',messaggio:'',website:''});
  const [country,setCountry]=useState<PhoneCountry>('IT'),[phoneInvalid,setPhoneInvalid]=useState(false),[acceptedVersion,setAcceptedVersion]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<{id:string;email:boolean}|null>(null);
  const consent=!!config.privacy_version&&acceptedVersion===config.privacy_version;const setConsent=(v:boolean)=>setAcceptedVersion(v?config.privacy_version:'');
  const requestId=useRef(crypto.randomUUID());
  const set=(k:string,v:string)=>setF(x=>({...x,[k]:v}));
  const onNumber=(v:string)=>{const parsed=phoneParts(v,country);if(parsed)setCountry(parsed.country);set('telefono',parsed?.number??v);setPhoneInvalid(false);};
  const onCountry=(v:PhoneCountry)=>{setCountry(v);setF(x=>{const parsed=phoneParts(x.telefono,v);return {...x,telefono:parsed&&v!=='OTHER'?(parsed.country===v?parsed.number:''):x.telefono};});setPhoneInvalid(false);};
  const send=async(e:FormEvent)=>{e.preventDefault();if(busy)return;
    const telefono=f.telefono.trim()?completePhone(country,f.telefono):'';
    if(telefono===null){setPhoneInvalid(true);setError('Controlla il numero di telefono e il prefisso internazionale.');document.getElementById('cvf-phone-number')?.focus();return;}
    if(!f.nome.trim()||!f.cognome.trim()||!f.messaggio.trim()){setError('Completa tutti i campi obbligatori.');return;}
    if(!consent)return;setBusy(true);setError('');
    try{setResult(await call('public.contact',{...f,telefono,request_id:requestId.current,consenso:consent,privacy_version:config.privacy_version}));}
    catch(e){setError(msg(e));}finally{setBusy(false);}
  };
  return <Dialog title={result?'Richiesta ricevuta':'Contattaci'} onClose={()=>{if(!busy)onClose();}}>
    {result?<div className="cvf-success"><CheckCircle size={52}/><h3>La tua richiesta è stata registrata.</h3>
      <p>{result.email?(demo?'Email di prova generata. Puoi visualizzarla nell’area amministrativa. Nessuna email reale è stata inviata.':'Il messaggio è stato inviato all’équipe.'):'La richiesta è stata salvata, ma l’email non è stata inviata. L’équipe potrà consultarla e reinviarla.'}</p>
      <p className="cvf-adhesion-reference">Riferimento: <strong>{result.id}</strong></p><button className="cvf-button" onClick={onClose}>Chiudi</button>
    </div>:<form className="cvf-stack cvf-contact-form" onSubmit={send}>
      {demo&&<p className="cvf-notice">Prova locale: usa dati inventati. Nessun invio reale.</p>}
      <fieldset disabled={busy} className="cvf-stack">
        <div className="cvf-grid">
          {([['cognome','Cognome','family-name',80],['nome','Nome','given-name',80],['email','Email','email',254]] as const).map(([k,label,ac,max])=><label key={k} className="cvf-field"><span>{label} *</span><input type={k==='email'?'email':'text'} autoComplete={ac} maxLength={max} required value={f[k]} onChange={e=>set(k,e.target.value)}/></label>)}
          <PhoneField country={country} number={f.telefono} onCountry={onCountry} onNumber={onNumber} invalid={phoneInvalid} required={false}/>
        </div>
        <Field label="Motivo della richiesta" required value={f.motivo} options={Object.entries(CONTACT_REASONS).map(([value,label])=>({value,label}))} onChange={v=>set('motivo',v)}/>
        <label className="cvf-field"><span>Messaggio *</span><textarea rows={5} maxLength={3000} required placeholder="Scrivi il tuo messaggio…" value={f.messaggio} onChange={e=>set('messaggio',e.target.value)}/><small className="cvf-char-count" aria-hidden="true">{f.messaggio.length}/3000</small></label>
        <div className="cvf-honeypot" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={e=>set('website',e.target.value)}/></label></div>
        <PrivacyConsent config={config} contact checked={consent} onChange={setConsent}/>
        <button className="cvf-button" disabled={busy||!consent}>{busy?<Spinner text="Invio in corso…"/>:<><Mail size={18}/> Invia messaggio</>}</button>
      </fieldset>{error&&<p role="alert" className="cvf-error">{error}</p>}
    </form>}
  </Dialog>;
}

// A plain click on a public contact never launches an external protocol handler.
type ContactChoice={kind:'phone'|'email';person:Row};
const contactPhone=(value:string)=>String(value||'').replace(/[^\d+]/g,'');
const mobilePhoneDevice=()=>/Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent)
  ||(/Macintosh|MacIntel/i.test(navigator.userAgent+' '+navigator.platform)&&navigator.maxTouchPoints>1);
const vcardEscape=(value:string)=>String(value||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function saveContact(person:Row){
  const name=contactName(person.nome)||'Contatto CVF',phone=contactPhone(person.telefono),email=String(person.email||'').trim();
  const lines=['BEGIN:VCARD','VERSION:3.0','FN:'+vcardEscape(name),'N:;'+vcardEscape(name)+';;;'];
  if(/^\+?\d{6,15}$/.test(phone))lines.push('TEL;TYPE=CELL:'+phone);
  if(email)lines.push('EMAIL;TYPE=INTERNET:'+vcardEscape(email));
  lines.push('END:VCARD','');
  const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/vcard;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download=(name.replace(/[^\p{L}\p{N} _-]/gu,'').trim().replace(/ +/g,'-')||'Contatto-CVF')+'.vcf';
  document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function ContactChoiceDialog({choice,onClose}:{choice:ContactChoice;onClose:()=>void}){
  const {kind,person}=choice,phone=contactPhone(person.telefono),email=String(person.email||'').trim(),name=contactName(person.nome);
  const isPhone=kind==='phone',mobile=mobilePhoneDevice(),value=isPhone?phone:email;
  const [copyState,setCopyState]=useState<'idle'|'busy'|'copied'|'failed'>('idle');
  const [saved,setSaved]=useState(false);
  const copy=async()=>{if(copyState==='busy')return;setCopyState('busy');try{await navigator.clipboard.writeText(value);setCopyState('copied');}catch{setCopyState('failed');}};
  return <Dialog title={name||'Contatta l’équipe'} onClose={onClose}><div className="cvf-contact-choice cvf-stack">
    <div className="cvf-contact-choice-recap">{isPhone?<Phone size={26}/>:<Mail size={26}/>}<strong className="cvf-contact-choice-value">{value}</strong></div>
    {isPhone?<><div className="cvf-contact-choice-actions">
      {mobile&&/^\+?\d{6,15}$/.test(phone)&&<a className="cvf-button" href={'tel:'+phone}><Phone size={18}/> Chiama</a>}
      <button type="button" className={'cvf-button'+(mobile?' cvf-secondary':'')} onClick={()=>{saveContact(person);setSaved(true);}}><Contact size={18}/> Salva in rubrica</button>
      <button type="button" className="cvf-button cvf-secondary" disabled={copyState==='busy'} onClick={()=>void copy()}>{copyState==='busy'?<Spinner text="Copia…"/>:<><Copy size={17}/> Copia numero</>}</button>
    </div>{saved&&<p className="cvf-contact-choice-feedback" role="status">Apri il contatto .vcf scaricato per aggiungerlo alla rubrica.</p>}</>:<>
      <p className="cvf-contact-choice-note">Il modulo non è disponibile per questo recapito.</p>
      <div className="cvf-contact-choice-actions">
        <a className="cvf-button" href={'mailto:'+encodeURIComponent(email).replace(/%40/g,'@')}><Mail size={18}/> Apri app email</a>
        <button type="button" className="cvf-button cvf-secondary" disabled={copyState==='busy'} onClick={()=>void copy()}>{copyState==='busy'?<Spinner text="Copia…"/>:<><Copy size={17}/> Copia email</>}</button>
      </div>
    </>}
    {copyState==='copied'&&<p className="cvf-contact-choice-feedback" role="status">{isPhone?'Numero copiato.':'Indirizzo copiato.'}</p>}
    {copyState==='failed'&&<p className="cvf-contact-choice-feedback" role="alert">La copia automatica non è disponibile. Seleziona e copia il recapito.</p>}
  </div></Dialog>;
}

function CompactCalendarHeader({config,active}:{config:Row;active:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false);
 const [top,setTop]=useState(0);
 useLayoutEffect(()=>{
   if(!active)return;
   const nav=document.querySelector<HTMLElement>('[data-site-nav]');
   const heading=document.getElementById('cvf-calendar-title');
   if(!heading)return;
   let frame=0;
   const update=()=>{frame=0;const offset=Math.max(0,Math.round(nav?.getBoundingClientRect().bottom||0));const bottom=heading.getBoundingClientRect().bottom;const next=bottom<=offset;setTop(offset);setVisible(next);};
   const queue=()=>{if(!frame)frame=requestAnimationFrame(update);};
   window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);const ro=new ResizeObserver(queue);if(nav)ro.observe(nav);ro.observe(heading);update();
   return()=>{window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue);ro.disconnect();if(frame)cancelAnimationFrame(frame);};
 },[active]);
 useLayoutEffect(()=>{const el=ref.current;if(!active||!el)return;const set=()=>document.documentElement.style.setProperty('--cvf-anchor-offset',Math.ceil(top+el.offsetHeight+12)+'px');const ro=new ResizeObserver(set);ro.observe(el);set();return()=>{ro.disconnect();document.documentElement.style.removeProperty('--cvf-anchor-offset');};},[active,top]);
 if(!active)return null;
 return <div ref={ref} aria-hidden="true" className={'cvf-compact-header'+(visible?' cvf-compact-visible':'')} style={{top}}><strong>{config.nome||'Centro Vocazionale Femminile'}</strong><span>{config.territorio||'Piemonte e Svizzera'}</span><b>Calendario degli incontri</b></div>;
}
const tripType=(e:Event)=>['PELLEGRINAGGIO','VISITA'].includes(e.tipo);
function expandedEventTitle(e:Event){const prefix=e.ordine+'° incontro',title=(e.titolo||'').trim();const label=e.tipo==='PELLEGRINAGGIO'?'Pellegrinaggio ed Eucaristia':'Visita organizzata';if(!title||title.toLocaleLowerCase('it-IT')===prefix.toLocaleLowerCase('it-IT')||(title.toLocaleLowerCase('it-IT')===label.toLocaleLowerCase('it-IT')||title.toLocaleLowerCase('it-IT')===(TYPES[e.tipo]||'').toLocaleLowerCase('it-IT')))return prefix+' – '+label;return /^\d+\s*[°º]?\s*incontro\b/i.test(title)?title:prefix+' – '+title;}
function expandedEventSubtitle(e:Event,years:Row[],cycles:Row[]){if(e.tema?.trim())return e.tema.trim();const year=years.find(y=>y.id===e.anno_id);const cycle=cycles.find(c=>c.id===e.ciclo_id);if(e.tipo==='PELLEGRINAGGIO'&&Number(e.ordine)===4&&year?.titolo&&cycle&&Number(cycle.ordine)===1)return 'A conclusione dei primi quattro incontri dell’anno pastorale '+year.titolo.replace(/^anno\s+pastorale\s*/i,'').replace(/\s*[–—-]\s*/g,'/');return '';}
function eventMap(e:Event,c:Row){return safeLink(e.maps_url||(['ORDINARIO','SCRUTATIO','EUCARISTIA'].includes(e.tipo)&&e.luogo===c.sede_ordinaria?c.maps_sede:''));}
function MapsButton({url}:{url:string}){return <a className="cvf-maps-button" href={url} target="_blank" rel="noopener noreferrer" aria-label="Google Maps – indicazioni stradali" title="Google Maps"><span className="cvf-maps-pin" aria-hidden="true"/></a>;}
function PastEventsDropdown({events}:{events:Event[]}){
 const [open,setOpen]=useState(false);
 const wrapper=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   if(!open)return;
   const box=wrapper.current,list=panel.current;if(!box||!list)return;
   let timer:number|undefined;
   const reset=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>setOpen(false),15000);};
   const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!box.contains(e.target))setOpen(false);};
   const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus();}};
   const activity=['pointerdown','pointermove','touchstart','touchmove','wheel','keydown','focusin','scroll'];
   activity.forEach(name=>box.addEventListener(name,reset,{passive:true,capture:true}));
   document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape);
   reset();return()=>{window.clearTimeout(timer);activity.forEach(name=>box.removeEventListener(name,reset,true));document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);};
 },[open]);
 if(!events.length)return null;
 return <div ref={wrapper} className={'cvf-past-dropdown'+(open?' cvf-past-open':'')}>
   <button ref={button} type="button" className="cvf-past-toggle" aria-expanded={open} aria-controls="cvf-past-panel" onClick={()=>setOpen(v=>!v)}><span>Incontri trascorsi <span className="cvf-past-count">({events.length})</span></span><ChevronDown size={18}/></button>
   {open&&<div ref={panel} id="cvf-past-panel" className="cvf-past-panel" role="region" aria-label="Incontri trascorsi">
      <div className="cvf-past-list">{events.map(e=><article key={e.id} className="cvf-past-entry"><strong>{e.ordine}° incontro</strong><span><CalendarDays size={15}/>{dateText(e.data)}</span><span><Clock size={15}/>{e.ora_ritrovo?'Ore '+e.ora_ritrovo:'Da definire'}</span><span className="cvf-past-place"><MapPin size={15}/>{e.luogo}</span></article>)}</div>
   </div>}
 </div>;
}
function PublicPage(){const [data,setData]=useState<PublicData|null>(null);const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [selected,setSelected]=useState<Event|null>(null);const [contactOpen,setContactOpen]=useState(false);const [contactChoice,setContactChoice]=useState<ContactChoice|null>(null);const [year,setYear]=useState('');const [demo,setDemo]=useState(false);useEffect(()=>{fetch(API+'?mode=session').then(r=>r.json()).then(s=>setDemo(s.demo===true)).catch(()=>{});},[]);const reload=useCallback(async()=>{setLoading(true);setError('');try{setData(await call<PublicData>('public.calendar'));}catch(e){setError(msg(e));}finally{setLoading(false);}},[]);useEffect(()=>{void reload();},[reload]);const c=data?.config||{};const focus=new URLSearchParams(location.search).get('incontro');const events=sortEvents((data?.incontri||[]).filter(e=>!expiredEvent(e.data)&&(!year||e.anno_id===year)));const pastEvents=events.filter(e=>isPastEvent(e.data));const upcomingEvents=events.filter(e=>!isPastEvent(e.data));useEffect(()=>{if(data?.attivo&&focus&&data.incontri.some(e=>e.id===focus&&!isPastEvent(e.data))){const el=document.getElementById('cvf-'+focus);el?.scrollIntoView({block:'start'});}},[data,focus]);const link=safeLink(c.maps_sede);const mapsSearch=link?new URL(link).searchParams.get('query')||c.sede_ordinaria:c.sede_ordinaria;return <section id="centro-vocazionale" className="cvf-shell">{demo&&<p className="cvf-notice cvf-demo-label">Modalità prova locale · dati dimostrativi, nessun invio reale.</p>}{loading&&<Spinner/>}<CompactCalendarHeader config={c} active={!!data?.attivo&&!error}/>{loading&&!data?null:error?<div className="cvf-card"><p role="alert">{error}</p><button className="cvf-button cvf-secondary" onClick={()=>void reload()}>Riprova</button></div>:!data?.attivo?<p className="cvf-notice">Il calendario del Centro è in preparazione.</p>:<>{(data.comunicazioni||[]).filter(a=>!a.incontro_id).map(a=><div key={a.id} className="cvf-notice"><strong>{a.titolo}</strong><p>{a.testo}</p></div>)}<div className="cvf-section-head cvf-calendar-head"><h2 id="cvf-calendar-title">Calendario degli incontri</h2>{(data.anni||[]).length>1&&<select aria-label="Anno pastorale" value={year} onChange={e=>setYear(e.target.value)}><option value="">Tutti gli anni</option>{data.anni?.map(a=><option key={a.id} value={a.id}>{a.titolo}</option>)}</select>}</div><PastEventsDropdown key={year} events={pastEvents}/>{!upcomingEvents.length&&<p className="cvf-notice">{pastEvents.length?'Nessun prossimo incontro pubblicato al momento.':'Nessun incontro pubblicato al momento.'}</p>}{upcomingEvents.map(e=>{const past=isPastEvent(e.data),expanded=!past&&tripType(e),map=eventMap(e,c),subtitle=expanded?expandedEventSubtitle(e,data.anni||[],data.cicli||[]):'';return <article key={e.id} id={'cvf-'+e.id} className={'cvf-card cvf-event'+(expanded?' cvf-event-expanded':'')+(past?' cvf-event-past':focus===e.id?' cvf-focused':'')}>{expanded&&<div className="cvf-event-heading"><h3>{expandedEventTitle(e)}</h3>{subtitle&&<p>{subtitle}</p>}</div>}<div className="cvf-event-summary">{!expanded&&<h3 className="cvf-event-number">{e.ordine}° incontro{past&&<span className="cvf-past-label">Trascorso</span>}</h3>}<p className="cvf-detail cvf-event-date"><CalendarDays size={16}/><span>{dateText(e.data)}</span></p><p className="cvf-detail cvf-event-time"><Clock size={16}/><span>Ore {e.ora_ritrovo}{e.ora_fine&&' – '+e.ora_fine}</span></p><div className="cvf-event-location"><p className="cvf-detail">{(!map||past)&&<MapPin size={16}/>}<span>{e.luogo}</span></p>{!past&&map&&<MapsButton url={map}/>}</div></div>{expanded&&(e.ora_eucaristia||e.programma||e.pranzo_tipo)&&<div className="cvf-inset">{e.ora_eucaristia&&<p className="cvf-detail"><Church size={18}/>Eucaristia ore {e.ora_eucaristia}</p>}{e.programma&&<p className="cvf-pre">{e.programma}</p>}<LunchInfo event={e}/></div>}{!past&&['PELLEGRINAGGIO','VISITA'].includes(e.tipo)&&e.pellegrinaggio&&<div className="cvf-inset">{e.pellegrinaggio.tappe&&<p className="cvf-pre"><strong>Tappe</strong><br/>{e.pellegrinaggio.tappe}</p>}{e.pellegrinaggio.ritrovo&&<p>Ritrovo: {e.pellegrinaggio.ritrovo}</p>}{safeLink(e.pellegrinaggio.maps_url)&&<a href={safeLink(e.pellegrinaggio.maps_url)} target="_blank" rel="noopener noreferrer">Indicazioni per il ritrovo</a>}{e.pellegrinaggio.note_logistiche&&<p className="cvf-pre">{e.pellegrinaggio.note_logistiche}</p>}{e.pellegrinaggio.ora_eucaristia&&<p>Eucaristia ore {e.pellegrinaggio.ora_eucaristia}</p>}</div>}{!past&&e.locandina&&<Poster file={e.locandina}/>}{!past&&(data.comunicazioni||[]).filter(a=>a.incontro_id===e.id).map(a=><div className="cvf-notice" key={a.id}><strong>{a.titolo}</strong><p>{a.testo}</p></div>)}{!past&&['PELLEGRINAGGIO','VISITA'].includes(e.tipo)&&(e.adesioni_aperte&&c.privacy_testo?<button className="cvf-button" onClick={()=>setSelected(e)}>Invia la tua adesione</button>:<p className="cvf-notice">Adesioni non aperte</p>)}</article>})}<div className="cvf-card cvf-location-card">
  <h3><MapPin size={20}/> Indicazioni luogo dell’incontro</h3>
  <p className="cvf-location-name">{c.sede_ordinaria||'Sala delle comunità dell’Aravecchia – Vercelli'}</p>
  <div className="cvf-location-search">
    <p>Apri il link oppure cerca su Google Maps:</p>
    <strong className="cvf-maps-search">“{mapsSearch||'Vecchia chiesa Aravecchia Vercelli'}”</strong>
  </div>
  <a className="cvf-button cvf-secondary cvf-location-link" href={link||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.sede_ordinaria||'Vecchia chiesa Aravecchia Vercelli')} target="_blank" rel="noopener noreferrer"><MapPin size={17}/> Apri Google Maps <ExternalLink size={14}/></a>
</div><div className="cvf-card cvf-participation-card"><h3><Phone size={20}/> Desideri partecipare?</h3><p>Contatta l’équipe.</p><div className="cvf-equipe"><h4>L’équipe</h4><ul><li>Fabrizio e Maria</li><li>Alessandro e Valeria</li><li>Don Manuel</li></ul></div>{data.contatto_richieste_attivo&&c.privacy_testo&&<button className="cvf-button cvf-contact-primary" onClick={()=>setContactOpen(true)}><Mail size={18}/> Contattaci</button>}{!!data.contatti?.length&&<details className="cvf-contact-disclosure"><summary className="cvf-button cvf-secondary"><span className="cvf-contact-show">Mostra contatti</span><span className="cvf-contact-hide">Nascondi contatti</span><ChevronDown size={16}/></summary><div className="cvf-contact-list">{(data.contatti||[]).map((r,i)=><div className="cvf-contact" key={i}><strong>{r.nome.toLocaleUpperCase('it-IT')==='MARIA'?'Maria':r.nome}</strong><div className="cvf-actions">{r.telefono&&<button type="button" className="cvf-button cvf-secondary" onClick={()=>setContactChoice({kind:'phone',person:r})}><Phone size={16}/> {r.telefono}</button>}{r.email&&<button type="button" className="cvf-button cvf-secondary" onClick={()=>{const target=String(data.nome_contatto_richieste||'').trim().toUpperCase(),matches=(data.contatti||[]).filter(x=>x.nome.trim().toUpperCase()===target&&x.email);if(data.contatto_richieste_attivo&&c.privacy_testo&&target&&matches.length===1&&matches[0]===r)setContactOpen(true);else setContactChoice({kind:'email',person:r});}}><Mail size={16}/> {r.email}</button>}</div></div>)}</div></details>}</div></>}{selected&&!isPastEvent(selected.data)&&<Adhesion event={selected} config={c} demo={demo} onClose={()=>setSelected(null)}/>}{contactOpen&&data&&<ContactForm config={c} demo={demo} onClose={()=>setContactOpen(false)}/>}{contactChoice&&<ContactChoiceDialog choice={contactChoice} onClose={()=>setContactChoice(null)}/>}</section>}

const CONFIG_LABELS:Record<string,string>={nome:'Nome del Centro',territorio:'Territorio',organizzazione:'Organizzazione',sede_ordinaria:'Luogo ordinario dell’incontro',maps_sede:'Google Maps della sede',orario_ordinario:'Orario ordinario',agape:'Indicazioni agape',scrutatio:'Indicazioni Scrutatio',periodo:'Periodo',minorenni_info:'Indicazioni per minorenni',pubblicazione_attiva:'Pubblicazione sito',adesioni_attive:'Adesioni: interruttore generale',contatti_richieste_attive:'Modulo richieste di contatto',email_richieste_contatto:'Email destinatario richieste di contatto'};
const TAB_LABELS:Record<string,string>={INCONTRI:'Incontri',ANNI_PASTORALI:'Anni pastorali',CICLI:'Cicli',PELLEGRINAGGI:'Tappe e visite',ADESIONI:'Adesioni',RICHIESTE_CONTATTO:'Richieste di contatto',LOCANDINE:'Locandine',COMUNICAZIONI:'Comunicazioni',TEMPLATE_EMAIL:'Email',CONTATTI:'Contatti équipe',CONFIGURAZIONE:'Impostazioni',PRIVACY:'Privacy',EMAIL_LOG:'Log email',LOG_ADMIN:'Registro modifiche'};
const ADMIN_MENU_GROUPS=[
  {label:'Calendario', tabs:['INCONTRI','ANNI_PASTORALI','CICLI','PELLEGRINAGGI']},
  {label:'Partecipazione',tabs:['ADESIONI','RICHIESTE_CONTATTO','LOCANDINE','COMUNICAZIONI','CONTATTI']},
  {label:'Gestione',tabs:['TEMPLATE_EMAIL','CONFIGURAZIONE','PRIVACY','EMAIL_LOG','LOG_ADMIN']},
];
const CREATE_TABS=['INCONTRI','ANNI_PASTORALI','CICLI','PELLEGRINAGGI','COMUNICAZIONI','CONTATTI'];
const CREATE_LABELS:Record<string,string>={INCONTRI:'Nuovo incontro',ANNI_PASTORALI:'Nuovo anno pastorale',CICLI:'Nuovo ciclo',PELLEGRINAGGI:'Nuova tappa o visita',COMUNICAZIONI:'Nuova comunicazione',CONTATTI:'Nuovo contatto'};

function AdminMenu({tab,disabled,onChange}:{tab:string;disabled:boolean;onChange:(t:string)=>void}){
  const [open,setOpen]=useState(false);
  const [placement,setPlacement]=useState({above:false,maxHeight:440});
  const root=useRef<HTMLDivElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  const panel=useRef<HTMLElement>(null);

  useLayoutEffect(()=>{
    if(!open)return;
    const position=()=>{
      const rect=toggle.current?.getBoundingClientRect();
      if(!rect)return;
      const below=Math.max(0,window.innerHeight-rect.bottom-16);
      const above=Math.max(0,rect.top-88);
      const opensAbove=below<180&&above>below;
      setPlacement({above:opensAbove,maxHeight:Math.max(80,opensAbove?above:below)});
    };
    position();
    window.addEventListener('resize',position);
    window.addEventListener('scroll',position,{passive:true});
    return()=>{window.removeEventListener('resize',position);window.removeEventListener('scroll',position);};
  },[open]);

  useEffect(()=>{
    if(!open)return;
    const close=()=>{
      const restoreFocus=panel.current?.contains(document.activeElement);
      setOpen(false);
      if(restoreFocus)toggle.current?.focus({preventScroll:true});
    };
    const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);toggle.current?.focus({preventScroll:true});}};
    const timer=window.setTimeout(close,15000);
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return()=>{window.clearTimeout(timer);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
  return <div ref={root} className="cvf-admin-menu">
    <button ref={toggle} className="cvf-button cvf-secondary cvf-menu-toggle" type="button" disabled={disabled} aria-label="Menu amministrazione" aria-expanded={open} aria-controls="cvf-admin-sections" onClick={()=>setOpen(v=>!v)}>
      <Menu size={25} aria-hidden="true"/>
    </button>
    <nav ref={panel} id="cvf-admin-sections" className="cvf-menu-panel" hidden={!open} data-placement={placement.above?'above':'below'} style={{maxHeight:placement.maxHeight}} aria-label="Sezioni amministrative">
      {ADMIN_MENU_GROUPS.map(group=><div className="cvf-menu-group" key={group.label}>
        <h4>{group.label}</h4>
        {group.tabs.map(k=><button key={k} type="button" aria-current={tab===k?'page':undefined} className={tab===k?'active':''} onClick={()=>{if(k!==tab)onChange(k);setOpen(false);toggle.current?.focus({preventScroll:true});}}>{TAB_LABELS[k]}{tab===k&&<CheckCircle size={16}/>}</button>)}
      </div>)}
    </nav>
  </div>;
}

const FIELDS:Record<string,[string,string,string?][]>={CONTATTI:[['nome','Nome'],['telefono','Numero di telefono','tel'],['email','Email','email'],['pubblicato','Mostra sul sito'],['ordine','Ordine di visualizzazione','number']],ANNI_PASTORALI:[['titolo','Titolo'],['data_inizio','Data inizio','date'],['data_fine','Data fine','date'],['stato','Stato']],CICLI:[['anno_id','Anno pastorale'],['ordine','Numero ciclo','number'],['titolo','Titolo'],['tema','Tema','area'],['stato','Stato']],INCONTRI:[['anno_id','Anno pastorale'],['ciclo_id','Ciclo'],['ordine','Numero incontro','number'],['tipo','Tipologia'],['titolo','Titolo'],['tema','Tema'],['versetto','Versetto'],['data','Data','date'],['ora_ritrovo','Ora ritrovo','time'],['ora_fine','Ora conclusione','time'],['luogo','Luogo'],['maps_url','URL Google Maps','url'],['programma','Programma','area'],['agape','Agape'],['pranzo_tipo','Modalità del pranzo'],['pranzo_note','Dettagli pranzo (luogo, costo, indicazioni)','area'],['ora_eucaristia','Ora Eucaristia','time'],['pubblicato','Pubblicato'],['adesioni_aperte','Adesioni aperte'],['apertura_adesioni','Apertura programmata','datetime-local'],['chiusura_adesioni','Chiusura programmata','datetime-local'],['locandina_id','Locandina associata']],PELLEGRINAGGI:[['incontro_id','Incontro'],['tappe','Tappe','area'],['note_logistiche','Note logistiche','area'],['ora_eucaristia','Ora Eucaristia','time'],['ritrovo','Ritrovo'],['maps_url','URL Google Maps','url']],COMUNICAZIONI:[['incontro_id','Incontro (facoltativo)'],['titolo','Titolo'],['testo','Testo','area'],['pubblicato','Pubblicato'],['dal','Visibile dal','datetime-local'],['al','Visibile fino al','datetime-local']],TEMPLATE_EMAIL:[['oggetto','Oggetto'],['introduzione','Introduzione','area'],['firma','Firma','area'],['attivo','Attivo']],LOCANDINE:[['pubblicata','Pubblicata'],['download','Pulsante scarica'],['stato','Stato']],ADESIONI:[['stato','Stato']]};
const defaults=(tab:string,s:Snapshot):Row=>{const config=Object.fromEntries((s.CONFIGURAZIONE||[]).map(r=>[r.chiave,r.valore]));if(tab==='INCONTRI'){const a=s.ANNI_PASTORALI?.[0]?.id||'';return {anno_id:a,ciclo_id:s.CICLI?.find(r=>r.anno_id===a)?.id||'',ordine:'1',tipo:'ORDINARIO',ora_ritrovo:config.orario_ordinario||'16:00',luogo:config.sede_ordinaria||'',maps_url:config.maps_sede||'',agape:'SI',pubblicato:'NO',adesioni_aperte:'NO'};}if(tab==='CONTATTI')return {nome:'',telefono:'',email:'',pubblicato:'NO',ordine:String(Math.max(0,...(s.CONTATTI||[]).map(r=>Number(r.ordine)||0))+1)};if(tab==='CICLI')return {anno_id:s.ANNI_PASTORALI?.[0]?.id||'',ordine:'1',stato:'BOZZA'};return {stato:'BOZZA',pubblicato:'NO'};};
function toLocal(s:string){if(!s)return '';const d=new Date(s);if(isNaN(+d))return '';const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}
function fromRome(s:string){if(!s)return '';const guess=Date.parse(s+':00Z');if(!Number.isFinite(guess))throw new Error('DATI_NON_VALIDI');for(const off of [1,2]){const d=new Date(guess-off*3600000);if(toLocal(d.toISOString())===s)return d.toISOString();}throw new Error('DATI_NON_VALIDI');}
function downloadCsv(rows:Row[]){const keys=['id','incontro_id','ricevuta_il','cognome','nome','eta','email','telefono','citta_cammino','stato','email_partecipante','email_admin'];const cell=(v:string)=>'"'+(/^[=+\-@\t\r]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"';const blob=new Blob(['\ufeff'+[keys.join(';'),...rows.map(r=>keys.map(k=>cell(displayValue(k,r[k]||''))).join(';'))].join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='CVF-adesioni.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const CENTER_PUBLIC_URL='https://pellegrinaggicncpiemonte.vercel.app/centro-vocazionale';
function CenterQrDialog({onClose}:{onClose:()=>void}){
  const [loading,setLoading]=useState(true),[previewError,setPreviewError]=useState(false),[busy,setBusy]=useState<'png'|'pdf'|null>(null),[error,setError]=useState('');
  const download=async(format:'png'|'pdf')=>{if(busy)return;setBusy(format);setError('');try{
    const r=await fetch(API+'?mode=qr&format='+format,{credentials:'same-origin'});if(!r.ok||!r.headers.get('content-type')?.includes(format==='png'?'image/png':'application/pdf'))throw new Error('DOWNLOAD_NON_RIUSCITO');
    const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='QR-Centro-Vocazionale-Femminile.'+format;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch{setError('Download non riuscito. Riprova.');}finally{setBusy(null);}};
  return <Dialog title="QR Code del Centro" onClose={()=>{if(!busy)onClose();}}><div className="cvf-stack cvf-center-qr">
    {loading&&<Spinner text="Caricamento QR…"/>}{previewError?<p role="alert" className="cvf-error">Anteprima non disponibile.</p>:<img src={API+'?mode=qr&format=png&inline=1'} alt="QR Code per il sito pubblico del Centro Vocazionale Femminile" onLoad={()=>setLoading(false)} onError={()=>{setLoading(false);setPreviewError(true);}}/>}
    <p>Indirizzo pubblico per la locandina:</p><a className="cvf-qr-url" href={CENTER_PUBLIC_URL} target="_blank" rel="noopener noreferrer">{CENTER_PUBLIC_URL}</a>
    <div className="cvf-actions">{(['png','pdf'] as const).map(format=><button type="button" className="cvf-button" disabled={!!busy} key={format} onClick={()=>void download(format)}>{busy===format?<Spinner text="Scaricamento…"/>:<><Download size={17}/> Scarica {format.toUpperCase()}</>}</button>)}</div>
    {error&&<p role="alert" className="cvf-error">{error}</p>}
  </div></Dialog>;
}
type PrivacyDraft={titolare:string;email:string;testo:string;consenso_adesioni:string;consenso_contatti:string};
const emptyPrivacy:PrivacyDraft={titolare:'',email:'',testo:'',consenso_adesioni:'',consenso_contatti:''};
function PrivacySettings({cfg,busy,save}:{cfg:Row;busy:boolean;save:(data:object,message:string)=>Promise<void>}){
  const raw=cfg.privacy_documento_bozza;
  const [draft,setDraft]=useState<PrivacyDraft>(emptyPrivacy),[confirmed,setConfirmed]=useState(false),[suspend,setSuspend]=useState(false);
  useEffect(()=>{try{setDraft({...emptyPrivacy,...JSON.parse(raw||'{}')});}catch{setDraft(emptyPrivacy);}setConfirmed(false);},[raw,cfg.privacy_documento_corrente]);
  if(raw===undefined)return <p className="cvf-notice">Aggiorna il backend alla versione 1.7 ed esegui aggiornaPrivacyCVF per configurare l’informativa.</p>;
  const version=cfg.privacy_documento_corrente||'',set=(k:keyof PrivacyDraft,v:string)=>{setDraft(d=>({...d,[k]:v}));setConfirmed(false);};
  const complete=Object.values(draft).every(v=>v.trim()&&!/\[DA COMPLETARE/i.test(v))&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email);
  return <div className="cvf-stack">
    <div className="cvf-notice"><strong>{version?'Informativa pubblicata':'Informativa non pubblicata'}</strong><p>{version?'Versione attiva: '+version:'I moduli di contatto e adesione rimangono chiusi finché non pubblichi un’informativa. Il calendario resta consultabile.'}</p></div>
    <div className="cvf-card cvf-privacy-settings"><h3>Bozza dell’informativa</h3>
      <p>Completa i dati del titolare e verifica il testo e la base giuridica prima di pubblicare. La bozza non modifica l’informativa già attiva.</p>
      <Field label="Titolare del trattamento" value={draft.titolare} onChange={v=>set('titolare',v)}/>
      <Field label="Email per l’esercizio dei diritti" type="email" value={draft.email} onChange={v=>set('email',v)}/>
      <label className="cvf-field"><span>Testo completo dell’informativa</span><textarea rows={14} maxLength={12000} value={draft.testo} onChange={e=>set('testo',e.target.value)}/></label>
      <Field label="Testo della spunta – adesioni" value={draft.consenso_adesioni} multiline onChange={v=>set('consenso_adesioni',v)}/>
      <Field label="Testo della spunta – contatti" value={draft.consenso_contatti} multiline onChange={v=>set('consenso_contatti',v)}/>
      <label className="cvf-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Ho verificato la completezza dell’informativa, la base giuridica e le modalità di trattamento dei dati.</label>
      <div className="cvf-actions"><button className="cvf-button cvf-secondary" disabled={busy} onClick={()=>void save({mode:'draft',...draft},'Bozza salvata.')}>Salva bozza</button><button className="cvf-button" disabled={busy||!complete||!confirmed} onClick={()=>void save({mode:'publish',...draft,conferma:true},'Informativa pubblicata. Versione precedente conservata.')}>Pubblica informativa</button></div>
      {version&&<button className="cvf-button cvf-secondary" disabled={busy} onClick={()=>setSuspend(true)}>Sospendi informativa</button>}
    </div>
    {suspend&&<Dialog title="Sospendere l’informativa?" onClose={()=>setSuspend(false)}><div className="cvf-stack"><p>Le nuove richieste e adesioni saranno sospese. Le informazioni pubbliche, i dati già raccolti e le versioni precedenti rimarranno disponibili.</p><div className="cvf-actions"><button className="cvf-button cvf-secondary" onClick={()=>setSuspend(false)}>Annulla</button><button className="cvf-button" disabled={busy} onClick={async()=>{await save({mode:'suspend'},'Informativa sospesa.');setSuspend(false);}}>Sospendi</button></div></div></Dialog>}
  </div>;
}
function AdminPage(){const [session,setSession]=useState<Session|null>(null);const [sessionLoading,setSessionLoading]=useState(true);const [username,setUsername]=useState('admin');const [password,setPassword]=useState('');const [loginBusy,setLoginBusy]=useState(false);const [snapshot,setSnapshot]=useState<Snapshot|null>(null);const [tab,setTab]=useState('INCONTRI');const [edit,setEdit]=useState<Row|null>(null);const [busy,setBusy]=useState(false);const [confirmReset,setConfirmReset]=useState(false);const [qrOpen,setQrOpen]=useState(false);const [logoutBusy,setLogoutBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [filter,setFilter]=useState('');const [eventFilter,setEventFilter]=useState('');const [uploadEvent,setUploadEvent]=useState('');const [file,setFile]=useState<File|null>(null);const [uploadName,setUploadName]=useState('');const [fileKey,setFileKey]=useState(0);const [deleteTarget,setDeleteTarget]=useState<{sheet:string;row:Row}|null>(null);const refresh=useCallback(async()=>{setSnapshot(await call<Snapshot>('admin.snapshot'));},[]);useEffect(()=>{let active=true;fetch(API+'?mode=session',{credentials:'same-origin'}).then(r=>{if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw new Error('CONFIGURAZIONE_MANCANTE');return r.json();}).then(async(s:Session)=>{if(!active)return;setSession(s);if(s.authenticated)await refresh();}).catch(e=>{if(active)setError(msg(e));}).finally(()=>{if(active)setSessionLoading(false);});return()=>{active=false;};},[refresh]);const action=async(fn:()=>Promise<unknown>,text:string)=>{if(busy)return;setBusy(true);setError('');setNotice('');try{await fn();setNotice(text);try{await refresh();}catch(e){setError('Modifica eseguita, ma aggiornamento elenco non riuscito: '+msg(e));}}catch(e){setError(msg(e));}finally{setBusy(false);}};const changeTab=(t:string)=>{setTab(t);setEdit(null);setFilter('');setEventFilter('');setError('');setNotice('');};
const login=async(e:FormEvent)=>{e.preventDefault();if(loginBusy)return;setLoginBusy(true);setError('');try{await call('login',{username,password});setPassword('');location.reload();}catch(e){setError(msg(e));}finally{setLoginBusy(false);}};
if(!session?.authenticated)return <section className="cvf-shell" id="centro-vocazionale-admin"><div className="cvf-card cvf-login"><Lock size={42}/><h2>Area amministrativa riservata</h2>{session?.demo&&<p className="cvf-notice">Modalità prova locale – accedi con le credenziali amministrative.</p>}{sessionLoading?<Spinner text="Verifica accesso…"/>:session?.ready?<form className="cvf-stack cvf-login-form" onSubmit={login}><label className="cvf-field">Utente<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required/></label><label className="cvf-field">Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="cvf-button" disabled={loginBusy}>{loginBusy?<Spinner text="Accesso in corso…"/>:'Accedi'}</button></form>:<><p className="cvf-notice">Collegamento o password amministrativa non ancora configurati.</p><button className="cvf-button cvf-secondary" onClick={()=>location.reload()}>Riprova</button></>}{error&&<p className="cvf-error" role="alert">{error}</p>}<a href={ROOT}>Torna alla pagina pubblica</a></div></section>;
if(!snapshot)return <section className="cvf-shell"><div className="cvf-card">{error?<><p role="alert" className="cvf-error">{error}</p><button className="cvf-button" onClick={()=>location.reload()}>Riprova</button></>:<Spinner text="Caricamento del database…"/>}</div></section>;
const s=snapshot||{};const cfg=Object.fromEntries((s.CONFIGURAZIONE||[]).map(x=>[x.chiave,x.valore]));const count=(s.ADESIONI||[]).filter(r=>r.stato==='RICEVUTA').length;
const rows=(s[tab]||[]).filter(r=>(!filter||Object.values(r).some(v=>String(v).toLowerCase().includes(filter.toLowerCase())))&&(!eventFilter||r.incontro_id===eventFilter));
const set=(key:string,v:string)=>setEdit(r=>{const next={...r,[key]:v};if(key==='anno_id'&&tab==='INCONTRI')next.ciclo_id='';if(key==='tipo'&&!['VISITA','PELLEGRINAGGIO'].includes(v)){next.adesioni_aperte='NO';next.pranzo_tipo='';next.pranzo_note='';}if(key==='pranzo_tipo'&&!v)next.pranzo_note='';return next;});
const save=async(e:FormEvent)=>{e.preventDefault();if(!edit)return;const values={...edit};try{for(const [k,,t] of FIELDS[tab]||[])if(t==='datetime-local'){const v=values[k];if(v){const parts=v.trim().split(/\s+/);if(parts.length!==2||!/^([01]\d|2[0-3]):[0-5]\d$/.test(parts[1]))throw new Error('DATI_NON_VALIDI');values[k]=fromRome(dateValue(parts[0])+'T'+parts[1]);}else values[k]='';}else if(t==='date')values[k]=values[k]?dateValue(values[k]):'';}catch(e){setError(msg(e));return;}await action(async()=>{await call('admin.save',{sheet:tab,values});setEdit(null);},'Modifica salvata.');};
function begin(row:Row){const r={...row};for(const [k,,t] of FIELDS[tab]||[])if(t==='datetime-local'){const v=toLocal(r[k]);r[k]=v?dateText(v.slice(0,10))+' '+v.slice(11):'';}else if(t==='date')r[k]=r[k]?dateText(r[k]):'';setEdit(r);setError('');}
const options=(k:string):{value:string;label:string}[]|undefined=>{if(['agape','pubblicato','adesioni_aperte','pubblicata','download','attivo'].includes(k))return yesNo;if(k==='pranzo_tipo')return [{value:'',label:'Da definire / non pubblicare'},...Object.entries(LUNCH).map(([value,label])=>({value,label}))];if(k==='tipo')return Object.entries(TYPES).map(([value,label])=>({value,label}));if(k==='anno_id')return choices(s.ANNI_PASTORALI||[]);if(k==='ciclo_id')return choices((s.CICLI||[]).filter(r=>r.anno_id===edit?.anno_id));if(k==='incontro_id')return choices(s.INCONTRI||[]);if(k==='locandina_id')return choices((s.LOCANDINE||[]).filter(r=>r.incontro_id===edit?.id&&r.stato==='ATTIVA'),'nome_file');if(k==='stato'&&tab==='ADESIONI')return [{value:'RICEVUTA',label:'Ricevuta'},{value:'ANNULLATA',label:'Annullata'}];if(k==='stato'&&tab==='LOCANDINE')return [{value:'ATTIVA',label:'Attiva'},{value:'ARCHIVIATA',label:'Archiviata'}];if(k==='stato')return ['BOZZA','ATTIVO','ARCHIVIATO'].map(value=>({value,label:value}));return undefined;};
const posterFilename=(name:string,file:File)=>{const ext:Record<string,string>={'application/pdf':'.pdf','image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'};const ending=ext[file.type];const base=name.trim().replace(/\.(pdf|jpe?g|png|webp)$/i,'').trim();if(!base||!ending||base.length>150||/[\/\\\r\n]/.test(base))throw new Error('FILE_NON_VALIDO');return base+ending;};
const upload=async()=>{if(!file||!uploadEvent||!uploadName.trim())return;await action(async()=>{if(file.size>3*1024*1024)throw new Error('FILE_NON_VALIDO');const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});await call('admin.upload',{incontro_id:uploadEvent,nome_file:posterFilename(uploadName,file),mime_type:file.type,base64});setFile(null);setUploadName('');setFileKey(k=>k+1);},'Locandina caricata come bozza. Pubblicala e associala all’incontro.');};
return <section id="centro-vocazionale-admin" className="cvf-shell cvf-admin">
  <header className="cvf-admin-heading">
  <AdminMenu tab={tab} disabled={busy||logoutBusy} onChange={changeTab}/>
    <h2>Gestionale del Centro</h2>
    <div className="cvf-actions cvf-admin-utilities">
      <a className="cvf-button cvf-secondary" href={ROOT} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> Pagina pubblica</a>
      <button className="cvf-button cvf-secondary" disabled={busy||logoutBusy} onClick={()=>setQrOpen(true)}><QrCode size={16}/> QR Code del Centro</button>
      {session.demo&&<button className="cvf-button cvf-secondary" disabled={busy||logoutBusy} onClick={()=>{setError('');setConfirmReset(true);}}>Ripristina prova</button>}
      <button className="cvf-button cvf-secondary" disabled={busy||logoutBusy} onClick={async()=>{if(logoutBusy||busy)return;setLogoutBusy(true);setError('');try{await call('logout');location.href=ROOT;}catch(e){setError(msg(e));setLogoutBusy(false);}}}>{logoutBusy?<Spinner text="Uscita…"/>:<><LogOut size={16}/> Esci</>}</button>
    </div>
  </header>
  <div className="cvf-metrics cvf-admin-metrics"><div><CalendarDays/><strong>{s.INCONTRI?.length||0}</strong><span>Incontri</span></div><div><Users/><strong>{count}</strong><span>Adesioni attive</span></div><div><Mail/><strong>{(s.ADESIONI||[]).filter(r=>r.email_partecipante==='ERRORE'||r.email_admin==='ERRORE').length+(s.RICHIESTE_CONTATTO||[]).filter(r=>r.email_esito==='ERRORE').length}</strong><span>Errori email</span></div></div>
  <div className="cvf-admin-status">
    <div className="cvf-admin-status-items">
      {session.demo?<span className="cvf-admin-mode">Prova locale</span>:session.local&&<span className="cvf-admin-mode">Test locale · database reale</span>}
      <span>Pubblicazione <strong className={cfg.pubblicazione_attiva==='SI'?'cvf-state-on':'cvf-state-off'}>{cfg.pubblicazione_attiva==='SI'?'Attiva':'Non attiva'}</strong></span>
      <span>Contatti <strong className={cfg.contatti_richieste_attive==='SI'?'cvf-state-on':'cvf-state-off'}>{cfg.contatti_richieste_attive==='SI'?'Abilitati':'Disabilitati'}</strong></span><span>Adesioni <strong className={cfg.adesioni_attive==='SI'?'cvf-state-on':'cvf-state-off'}>{cfg.adesioni_attive==='SI'?'Abilitate':'Disabilitate'}</strong></span>
    </div>
    {session.demo?<p>Dati persistenti sul Mac, email simulate. Nessuna modifica a Google.</p>:session.local&&<p>Le modifiche e gli invii email sono effettivi.</p>}
    {!session.antispam&&<p className="cvf-admin-warning">Protezione antispam da configurare</p>}
  </div>
  <div className="cvf-admin-section">
    <h3>{TAB_LABELS[tab]}</h3>
    <div className="cvf-actions cvf-admin-section-actions">
      <button className="cvf-button cvf-secondary" disabled={busy||logoutBusy} onClick={()=>void action(refresh,'Dati aggiornati.')}><RefreshCw size={17}/> Aggiorna</button>
      {CREATE_TABS.includes(tab)&&<button className="cvf-button" disabled={busy||logoutBusy} onClick={()=>begin(defaults(tab,s))}><Plus size={17}/> {CREATE_LABELS[tab]}</button>}
    </div>
  </div>
  {error&&<p className="cvf-error" role="alert">{error}</p>}{notice&&<p className="cvf-notice" role="status">{notice}</p>}{busy&&<Spinner/>}{!snapshot?<p>Caricamento del database…</p>:<>{tab==='PRIVACY'?<PrivacySettings cfg={cfg} busy={busy} save={(d,t)=>action(()=>call('admin.privacy.save',d),t)}/>:tab==='CONFIGURAZIONE'?<div className="cvf-stack">{Object.entries(CONFIG_LABELS).filter(([k])=>!['contatti_richieste_attive','email_richieste_contatto','privacy_contatto_consenso'].includes(k)||!!s.RICHIESTE_CONTATTO).map(([k,l])=><ConfigRow key={k} k={k} label={l} value={cfg[k]||''} disabled={busy} save={v=>action(()=>call('admin.save',{sheet:'CONFIGURAZIONE',values:{chiave:k,valore:v}}),'Impostazione salvata.')}/>)}<p className="cvf-notice">Le adesioni si possono aprire solo dopo aver configurato almeno un contatto telefonico pubblico, privacy, consenso e protezione antispam.</p></div>:<>{tab==='CONTATTI'&&<p className="cvf-notice">Solo i contatti pubblicati sono visibili sul sito. Puoi aggiungere, modificare o nascondere ogni recapito senza cambiare l’email delle notifiche amministrative.</p>}{tab==='LOCANDINE'&&<div className="cvf-card"><h3><UploadCloud size={20}/> Carica locandina</h3><Field label="Incontro" value={uploadEvent} onChange={setUploadEvent} options={choices(s.INCONTRI||[])}/><label className="cvf-field"><span>PDF, JPEG, PNG, WebP – massimo 3 MiB</span><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" key={fileKey} onChange={e=>{const f=e.target.files?.[0]||null;setFile(f);setUploadName(f?.name.replace(/\.[^.]+$/,'')||'');}}/></label><Field label="Nome della locandina (senza estensione)" value={uploadName} onChange={setUploadName} required/><button className="cvf-button" disabled={busy||!file||!uploadEvent||!uploadName.trim()} onClick={()=>void upload()}>{busy?<Spinner text="Caricamento…"/>:"Carica"}</button></div>}<div className="cvf-grid cvf-tools cvf-admin-filters"><Field label="Cerca" value={filter} onChange={setFilter}/>{['ADESIONI','LOCANDINE','PELLEGRINAGGI'].includes(tab)&&<Field label="Filtra per incontro" value={eventFilter} onChange={setEventFilter} options={[{value:'',label:'Tutti'},...(s.INCONTRI||[]).map(r=>({value:r.id,label:r.titolo}))]}/>}</div>{tab==='ADESIONI'&&<div className="cvf-actions"><strong>{rows.length} richieste</strong><button className="cvf-button cvf-secondary" onClick={()=>downloadCsv(rows)}>Esporta CSV (Excel)</button><button className="cvf-button cvf-secondary" onClick={()=>window.print()}>Stampa / PDF</button></div>}{tab==='RICHIESTE_CONTATTO'&&<p className="cvf-notice">{s.RICHIESTE_CONTATTO?rows.length+' richieste · '+rows.filter(r=>r.stato==='RICEVUTA').length+' da gestire':'Per attivare il modulo contatti nel sito reale, aggiorna il backend CVF.'}</p>}{rows.length===0&&<p className="cvf-notice">Nessun elemento.</p>}<div className={"cvf-stack"+(tab==='INCONTRI'?' cvf-admin-events':'')}>{(tab==='INCONTRI'?sortEvents(rows as (Row & {data:string;ordine:string})[]):tab==='RICHIESTE_CONTATTO'?[...rows].sort((a,b)=>b.ricevuta_il.localeCompare(a.ricevuta_il)):rows).map((r,i)=><div className={"cvf-card cvf-row"+(tab==='INCONTRI'?' cvf-admin-event'+(isPastEvent(r.data)?' cvf-admin-event-past':''):'')} key={r.id||r.chiave||i}>{tab==='CONTATTI'?<><h3>{r.nome}</h3><p>{r.pubblicato==='SI'?'Visibile sul sito':'Solo amministrazione'} · Ordine: {r.ordine}</p>{r.telefono&&<p>{r.telefono}</p>}{r.email&&<p>{r.email}</p>}<button disabled={busy} className="cvf-button cvf-secondary" onClick={()=>void action(()=>call('admin.save',{sheet:'CONTATTI',values:{id:r.id,pubblicato:r.pubblicato==='SI'?'NO':'SI'}}),'Visibilità aggiornata.')}>{r.pubblicato==='SI'?'Nascondi':'Pubblica'}</button></>:tab==='INCONTRI'?<><div className="cvf-admin-event-summary"><div className="cvf-admin-event-title"><span className="cvf-kicker">{r.ordine}° incontro · {TYPES[r.tipo]}</span><h3>{r.titolo}</h3>{isPastEvent(r.data)&&<span className="cvf-admin-past">{expiredEvent(r.data)?'Trascorso · nascosto sul sito':'Trascorso'}</span>}</div><p className="cvf-detail cvf-admin-event-date"><CalendarDays size={16}/><span>{dateText(r.data)}</span></p><p className="cvf-detail cvf-admin-event-time"><Clock size={16}/><span>{r.ora_ritrovo||'Da definire'}{r.ora_fine&&' – '+r.ora_fine}</span></p><p className="cvf-detail cvf-admin-event-location"><MapPin size={16}/><span>{r.luogo||'Luogo da definire'}</span></p></div><div className="cvf-admin-event-meta"><span>Pubblicato: <strong>{r.pubblicato}</strong></span><span>Adesioni: <strong>{['VISITA','PELLEGRINAGGIO'].includes(r.tipo)?r.adesioni_aperte:'Non previste'}</strong></span><span><strong>{(s.ADESIONI||[]).filter(a=>a.incontro_id===r.id&&a.stato==='RICEVUTA').length}</strong> adesioni attive</span></div>{['VISITA','PELLEGRINAGGIO'].includes(r.tipo)&&r.pranzo_tipo&&<div className="cvf-admin-meal"><strong>Pranzo: </strong>{LUNCH[r.pranzo_tipo]||r.pranzo_tipo}{r.pranzo_note&&<span className="cvf-pre"> · {r.pranzo_note}</span>}</div>}<div className="cvf-actions cvf-admin-event-actions">{['VISITA','PELLEGRINAGGIO'].includes(r.tipo)&&<button disabled={busy} className="cvf-button cvf-secondary" onClick={()=>void action(()=>call('admin.save',{sheet:tab,values:{id:r.id,adesioni_aperte:r.adesioni_aperte==='SI'?'NO':'SI'}}),'Stato adesioni aggiornato.')}>{r.adesioni_aperte==='SI'?'Chiudi adesioni':'Apri adesioni'}</button>}<a href={ROOT+'?incontro='+encodeURIComponent(r.id)} target="_blank" rel="noopener noreferrer">Link pubblico</a><button disabled={busy} className="cvf-button cvf-secondary" onClick={()=>begin(r)}>Modifica</button></div></>:tab==='RICHIESTE_CONTATTO'?<><div className="cvf-contact-row-top"><h3>{r.cognome} {r.nome}</h3><span className={r.stato==='GESTITA'?'cvf-contact-status cvf-state-on':'cvf-contact-status'}>{r.stato==='GESTITA'?'Gestita':'Da gestire'}</span></div><p className="cvf-contact-row-meta">{dateTimeText(r.ricevuta_il)} · {r.id}</p><p><strong>{CONTACT_REASONS[r.motivo]||r.motivo}</strong></p><div className="cvf-contact-row-links"><a href={'mailto:'+r.email}><Mail size={16}/> {r.email}</a>{r.telefono&&<a href={'tel:'+r.telefono}><Phone size={16}/> {r.telefono}</a>}</div><div className="cvf-inset cvf-pre">{r.messaggio}</div><p className="cvf-contact-row-meta">Email a {r.destinatario} · {r.email_esito}{r.email_errore&&' · '+r.email_errore}</p><div className="cvf-actions cvf-contact-row-actions"><button className="cvf-button cvf-secondary" disabled={busy} onClick={()=>void action(()=>call('admin.save',{sheet:tab,values:{id:r.id,stato:r.stato==='GESTITA'?'RICEVUTA':'GESTITA'}}),'Stato richiesta aggiornato.')}>{r.stato==='GESTITA'?'Riapri':'Segna come gestita'}</button>{r.email_esito!=='INVIATA'&&<button className="cvf-button cvf-secondary" disabled={busy} onClick={()=>void action(async()=>{const v=await call<{inviata:boolean}>('admin.contact.resend',{id:r.id});if(!v.inviata){await refresh();throw new Error('EMAIL_NON_INVIATA');}},'Email affidata al servizio di invio.')}>Reinvia email</button>}{session.demo&&r.email_esito==='INVIATA'&&<a href={API+'?mode=contact-email&id='+encodeURIComponent(r.id)} target="_blank" rel="noopener noreferrer">Visualizza email di prova</a>}</div></>:tab==='ADESIONI'?<><h3>{r.cognome} {r.nome}</h3><p>{s.INCONTRI?.find(e=>e.id===r.incontro_id)?.titolo||r.incontro_id}</p><p>{r.eta} anni · {r.citta_cammino}</p><p>{r.email} · {r.telefono}</p><p>Riferimento: {r.id} · {r.stato}</p><p>Ricevuta: {dateTimeText(r.ricevuta_il)}</p><p>Email partecipante: {r.email_partecipante} · Admin: {r.email_admin}</p><div className="cvf-actions">{['PARTECIPANTE','ADMIN'].map(tipo=><button className="cvf-button cvf-secondary" key={tipo} disabled={busy} onClick={()=>void action(async()=>{const v=await call<{inviata:boolean}>('admin.resend',{id:r.id,tipo});if(!v.inviata)throw new Error('EMAIL_NON_INVIATA');},'Email affidata al servizio di invio.')}>Reinvia {tipo==='ADMIN'?'admin':'conferma'}</button>)}</div></>:tab==='LOCANDINE'?<><h3>{r.nome_file}</h3><p>{s.INCONTRI?.find(e=>e.id===r.incontro_id)?.titolo} · Pubblicata: {r.pubblicata} · {r.stato}</p><Poster file={r} admin/><button className="cvf-button cvf-secondary" disabled={busy||r.stato!=='ATTIVA'} onClick={()=>void action(async()=>{await call('admin.save',{sheet:'INCONTRI',values:{id:r.incontro_id,locandina_id:r.id}});},'Locandina associata. Verifica la visibilità.')}>Associa all’incontro</button><button className="cvf-button" disabled={busy||r.stato!=='ATTIVA'} onClick={()=>void action(async()=>{await call('admin.save',{sheet:'INCONTRI',values:{id:r.incontro_id,locandina_id:r.id}});await call('admin.save',{sheet:'LOCANDINE',values:{id:r.id,pubblicata:'SI'}});},'Locandina associata e pubblicata (se l’incontro è pubblico).')}>Pubblica e associa</button><button className="cvf-button cvf-secondary" disabled={busy||r.pubblicata!=='SI'} onClick={()=>void action(()=>call('admin.save',{sheet:'LOCANDINE',values:{id:r.id,pubblicata:'NO'}}),'Locandina rimossa dal sito, conservata su Drive.')}>Nascondi</button></>:<><h3>{r.titolo||r.chiave||r.tipo||r.azione||r.id}</h3><dl className="cvf-dl">{Object.entries(r).filter(([k,v])=>v&&k!=='id'&&k!=='titolo').map(([k,v])=><div key={k}><dt>{k.replace(/_/g,' ')}</dt><dd>{displayValue(k,v)}</dd></div>)}</dl></>}{session.demo&&tab==='EMAIL_LOG'&&r.esito==='INVIATA'&&<a href={API+'?mode=email&id='+encodeURIComponent(r.id)} target="_blank" rel="noopener noreferrer">Visualizza email di prova</a>}{['INCONTRI','LOCANDINE','ADESIONI','RICHIESTE_CONTATTO'].includes(tab)&&<button disabled={busy} className="cvf-button cvf-danger" onClick={()=>{setError('');setDeleteTarget({sheet:tab,row:r});}}><Trash2 size={16}/> Elimina</button>}{tab!=='INCONTRI'&&FIELDS[tab]&&<button disabled={busy} className="cvf-button cvf-secondary" onClick={()=>begin(r)}>Modifica</button>}</div>)}</div></>}</>}{deleteTarget&&<Dialog title="Confermi la cancellazione?" onClose={()=>{if(!busy)setDeleteTarget(null);}}><div className="cvf-stack"><p><strong>{deleteTarget.row.nome_file||deleteTarget.row.titolo||[deleteTarget.row.cognome,deleteTarget.row.nome].filter(Boolean).join(' ')||deleteTarget.row.id}</strong></p><p>{deleteTarget.sheet==='INCONTRI'?'L’incontro, le relative locandine, tappe e comunicazioni saranno rimossi. Se contiene adesioni, la cancellazione verrà bloccata.':deleteTarget.sheet==='LOCANDINE'?'La locandina sarà scollegata dall’incontro, rimossa dal gestionale e spostata nel cestino di Google Drive.':'La richiesta e i relativi log email saranno eliminati dal database. Le email già spedite non possono essere ritirate.'}</p>{error&&<p role="alert" className="cvf-error">{error}</p>}<div className="cvf-actions"><button disabled={busy} className="cvf-button cvf-secondary" onClick={()=>setDeleteTarget(null)}>Annulla</button><button disabled={busy} className="cvf-button cvf-danger" onClick={()=>void action(async()=>{await call('admin.delete',{sheet:deleteTarget.sheet,id:deleteTarget.row.id,confirm:true});setDeleteTarget(null);},'Elemento eliminato.')}>Elimina</button></div></div></Dialog>}{qrOpen&&<CenterQrDialog onClose={()=>setQrOpen(false)}/>}{confirmReset&&<Dialog title="Ripristinare la prova locale?" onClose={()=>{if(!busy)setConfirmReset(false);}}>
    <div className="cvf-stack"><p>Verranno sostituiti tutti i dati dimostrativi con quelli iniziali. I dati Google non verranno modificati.</p>
    {error&&<p className="cvf-error" role="alert">{error}</p>}
    <div className="cvf-actions"><button className="cvf-button cvf-secondary" disabled={busy} onClick={()=>setConfirmReset(false)}>Annulla</button><button className="cvf-button" disabled={busy} onClick={()=>void action(async()=>{await call('demo.reset');setConfirmReset(false);},'Dati di prova ripristinati.')}>{busy?<Spinner text="Ripristino…"/>:'Ripristina'}</button></div></div>
  </Dialog>}{edit&&<Dialog title={'Modifica '+TAB_LABELS[tab].toLowerCase()} onClose={()=>{if(!busy)setEdit(null);}}><form onSubmit={save} className="cvf-stack"><fieldset disabled={busy} className="cvf-stack">{(FIELDS[tab]||[]).filter(([k])=>{if(tab!=='INCONTRI')return true;const trip=['VISITA','PELLEGRINAGGIO'].includes(edit.tipo);if(k==='agape')return !trip;if(['adesioni_aperte','apertura_adesioni','chiusura_adesioni','pranzo_tipo','pranzo_note'].includes(k)&&!trip)return false;if(k==='pranzo_note'&&!edit.pranzo_tipo)return false;return true;}).map(([k,l,t])=><Field key={k} label={(tab==='INCONTRI'&&k==='tema'&&['PELLEGRINAGGIO','VISITA'].includes(edit.tipo)?'Sottotitolo (facoltativo)':l)+(t==='datetime-local'?' (ora italiana)':'')} value={edit[k]||''} onChange={v=>set(k,v)} type={t==='area'?'text':t} multiline={t==='area'} required={(k==='pranzo_note'&&edit.pranzo_tipo==='ALTRO')||(tab==='CONTATTI'&&['nome','ordine'].includes(k))} options={options(k)}/>)}<button className="cvf-button" disabled={busy}>{busy?<Spinner text="Salvataggio…"/>:'Salva modifiche'}</button></fieldset>{error&&<p role="alert" className="cvf-error">{error}</p>}</form></Dialog>}</section>}
function ConfigRow({k,label,value,disabled,save}:{k:string;label:string;value:string;disabled:boolean;save:(v:string)=>Promise<void>}){const [v,setV]=useState(value);useEffect(()=>setV(value),[value]);return <div className="cvf-card cvf-config"><Field label={label} value={v} onChange={setV} options={['pubblicazione_attiva','adesioni_attive','contatti_richieste_attive'].includes(k)?yesNo:undefined} type={k==='orario_ordinario'?'time':k==='email_richieste_contatto'?'email':'text'} multiline={['agape','scrutatio','privacy_consenso','privacy_contatto_consenso','minorenni_info'].includes(k)}/><button className="cvf-button cvf-secondary" disabled={disabled||v===value} onClick={()=>void save(v)}>Salva</button></div>}
export default function CVF({admin}:{admin:boolean}){return admin?<AdminPage/>:<PublicPage/>;}
