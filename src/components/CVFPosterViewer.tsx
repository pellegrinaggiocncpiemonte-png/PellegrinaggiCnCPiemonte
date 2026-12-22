import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, Maximize, ChevronLeft, ChevronRight } from 'lucide-react';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

const MIN_ZOOM = 100;
const MAX_ZOOM = 400;
const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

/** Full viewport viewer. Fit refers to the entire page, not its width. */
export default function CVFPosterViewer({url, name, image, onClose}: {
  url: string; name: string; image: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{x:number;y:number;left:number;top:number}|null>(null);
  const [available,setAvailable] = useState({width:0,height:0});
  const [natural,setNatural] = useState({width:0,height:0});
  const [zoom,setZoom] = useState(100);
  const [document,setDocument] = useState<PDFDocumentProxy|null>(null);
  const [page,setPage] = useState<PDFPageProxy|null>(null);
  const [pageNumber,setPageNumber] = useState(1);
  const [ready,setReady] = useState(false);
  const [error,setError] = useState(false);
  const [dragging,setDragging] = useState(false);
  const fit = natural.width && natural.height && available.width && available.height
    ? Math.min(available.width / natural.width, available.height / natural.height) : 0;
  const width = Math.max(0, Math.floor(natural.width * fit * zoom / 100));
  const height = Math.max(0, Math.floor(natural.height * fit * zoom / 100));

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    const viewport = stage.current;
    if (!viewport) return () => modal?.close();
    const measure = () => setAvailable({width:Math.max(1,viewport.clientWidth-24),height:Math.max(1,viewport.clientHeight-24)});
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    measure();
    return () => { observer.disconnect(); modal?.close(); };
  }, []);

  useEffect(() => {
    if (image) return;
    let stopped = false;
    let task: ReturnType<typeof import('pdfjs-dist')['getDocument']> | undefined;
    void (async () => {
      try {
        const [pdf,worker] = await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
        if (stopped) return;
        pdf.GlobalWorkerOptions.workerSrc = worker.default;
        task = pdf.getDocument({url,isEvalSupported:false,useSystemFonts:true});
        const doc = await task.promise;
        if (!stopped) setDocument(doc);
      } catch { if (!stopped) setError(true); }
    })();
    return () => { stopped=true; if(task) void task.destroy().catch(()=>{}); };
  }, [url,image]);

  useEffect(() => {
    if (!document) return;
    let stopped=false;
    setReady(false); setPage(null); setNatural({width:0,height:0});
    void document.getPage(pageNumber).then(p=>{
      if(stopped)return;
      const viewport=p.getViewport({scale:1});
      setNatural({width:viewport.width,height:viewport.height}); setPage(p);
    }).catch(()=>{if(!stopped)setError(true);});
    return()=>{stopped=true;};
  },[document,pageNumber]);

  useEffect(()=>{
    if(!page||!fit||!width||!height)return;
    let stopped=false;
    // Render with device-pixel precision, bounded for phones with limited canvas memory.
    const ratio=Math.min(window.devicePixelRatio||1,2,4096/width,4096/height,Math.sqrt(10000000/(width*height)));
    const viewport=page.getViewport({scale:fit*zoom/100*ratio});
    const buffer=window.document.createElement('canvas');
    buffer.width=Math.max(1,Math.floor(viewport.width)); buffer.height=Math.max(1,Math.floor(viewport.height));
    const context=buffer.getContext('2d');
    if(!context){setError(true);return;}
    const task=page.render({canvasContext:context,viewport});
    void task.promise.then(()=>{
      const target=canvas.current;
      if(stopped||!target)return;
      target.width=buffer.width;target.height=buffer.height;
      target.getContext('2d')?.drawImage(buffer,0,0);
      setReady(true);
    }).catch(()=>{if(!stopped)setError(true);});
    return()=>{stopped=true;task.cancel();};
  },[page,fit,zoom,width,height]);

  // Recenter each newly fitted page; all four edges remain reachable at higher zoom.
  useLayoutEffect(()=>{
    const el=stage.current;if(!el)return;
    if(zoom===100){el.scrollLeft=0;el.scrollTop=0;}
    else{el.scrollLeft=Math.max(0,(el.scrollWidth-el.clientWidth)/2);el.scrollTop=Math.max(0,(el.scrollHeight-el.clientHeight)/2);}
  },[width,height,zoom,pageNumber]);
  const changePage=(step:number)=>{setZoom(100);setPageNumber(p=>Math.max(1,Math.min(document?.numPages||1,p+step)));};
  const controlsDisabled=!ready||error;
  return <dialog ref={dialog} className="cvf-poster-modal cvf-poster-viewer" aria-label="Locandina a schermo intero" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="cvf-poster-toolbar">
      <div className="cvf-poster-zoom" role="group" aria-label="Ingrandimento locandina">
        <button type="button" className="cvf-button cvf-secondary" aria-label="Riduci zoom" disabled={controlsDisabled||zoom<=MIN_ZOOM} onClick={()=>setZoom(z=>clampZoom(z-25))}><ZoomOut size={18}/></button>
        <input aria-label="Zoom in percentuale" type="range" min={MIN_ZOOM} max={MAX_ZOOM} step={5} value={zoom} disabled={controlsDisabled} onChange={e=>setZoom(Number(e.target.value))}/>
        <output aria-live="polite">{zoom}%</output>
        <button type="button" className="cvf-button cvf-secondary" aria-label="Aumenta zoom" disabled={controlsDisabled||zoom>=MAX_ZOOM} onClick={()=>setZoom(z=>clampZoom(z+25))}><ZoomIn size={18}/></button>
      </div>
      <div className="cvf-poster-controls">
        <button type="button" className="cvf-button cvf-secondary" disabled={controlsDisabled} onClick={()=>setZoom(100)}><Maximize size={16}/> Pagina intera</button>
        {document&&document.numPages>1&&<div className="cvf-poster-pagination"><button type="button" className="cvf-button cvf-secondary" aria-label="Pagina precedente" disabled={pageNumber<=1} onClick={()=>changePage(-1)}><ChevronLeft size={18}/></button><span>{pageNumber} / {document.numPages}</span><button type="button" className="cvf-button cvf-secondary" aria-label="Pagina successiva" disabled={pageNumber>=document.numPages} onClick={()=>changePage(1)}><ChevronRight size={18}/></button></div>}
        <button type="button" className="cvf-button cvf-secondary" onClick={onClose}><X size={18}/> Chiudi</button>
      </div>
    </div>
    <div ref={stage} className={'cvf-poster-scroll'+(zoom>100?' cvf-poster-zoomed':'')+(dragging?' cvf-poster-dragging':'')}
      onPointerDown={e=>{if(zoom<=100||e.pointerType!=='mouse'||e.button!==0||error)return;const el=e.currentTarget;drag.current={x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop};el.setPointerCapture(e.pointerId);setDragging(true);e.preventDefault();}}
      onPointerMove={e=>{if(!drag.current)return;const d=drag.current;e.currentTarget.scrollLeft=d.left+d.x-e.clientX;e.currentTarget.scrollTop=d.top+d.y-e.clientY;}}
      onPointerUp={()=>{drag.current=null;setDragging(false);}} onPointerCancel={()=>{drag.current=null;setDragging(false);}} onLostPointerCapture={()=>{drag.current=null;setDragging(false);}}>
      <div className="cvf-poster-sheet">
        {image?<img className={'cvf-poster-document'+(!ready?' cvf-poster-loading':'')} src={url} alt={name} draggable={false} style={{width,height}} onLoad={e=>{setNatural({width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight});setReady(true);}} onError={()=>setError(true)} onDoubleClick={()=>setZoom(z=>z===100?200:100)}/>:<canvas ref={canvas} className={'cvf-poster-document'+(!ready?' cvf-poster-loading':'')} aria-label={`${name}, pagina ${pageNumber}`} role="img" style={{width,height}} onDoubleClick={()=>setZoom(z=>z===100?200:100)}/>}
      </div>
    </div>
    {!ready&&!error&&<div className="cvf-poster-status" role="status" aria-label="Caricamento locandina"><span className="cvf-spinner-ring" aria-hidden="true"/></div>}
    {error&&<div className="cvf-poster-status" role="alert"><p>Impossibile visualizzare la locandina nel lettore.</p><a href={url} target="_blank" rel="noopener noreferrer">Apri il documento originale</a></div>}
  </dialog>;
}
