// Endpoint pubblico, esclusivamente in lettura. Non usa il database iscrizioni.
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET') {res.setHeader('Allow','GET');return res.status(405).json({ok:false});}
  const url=process.env.SITE_NEWS_URL;
  if(!url) return res.status(503).json({ok:false,message:'Foglio avvisi non ancora collegato'});
  try {
    const upstream=new URL(url);
    if(upstream.protocol!=='https:' || upstream.hostname!=='script.google.com') throw Error('URL non valido');
    const r=await fetch(upstream,{signal:AbortSignal.timeout(5000),redirect:'follow'});
    const data=await r.json();
    if(!r.ok||data.ok!==true||!Array.isArray(data.notices)) throw Error('Dati avvisi non validi');
    const notices=data.notices.filter(n=>n.active===true).map(({id,active,kind,section,title,description,starts,ends})=>({id,active,kind,section,title,description,starts,ends}));
    return res.status(200).json({ok:true,notices});
  } catch {return res.status(502).json({ok:false,message:'Avvisi non disponibili'});}
}
