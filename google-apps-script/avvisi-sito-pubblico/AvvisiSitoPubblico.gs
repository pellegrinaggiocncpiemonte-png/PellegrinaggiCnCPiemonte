// Incollare in un progetto Apps Script SEPARATO, collegato a un foglio dedicato.
function inizializzaAvvisi() {
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Aprire Apps Script dal foglio dedicato.');
  PropertiesService.getScriptProperties().setProperty('NEWS_SHEET_ID',ss.getId());
  let sh=ss.getSheetByName('AVVISI_SITO_PUBBLICO');
  if(!sh) sh=ss.insertSheet('AVVISI_SITO_PUBBLICO');
  if(sh.getLastRow()) { aggiornaMenuSezioniAvvisi(); return; }
  sh.getRange(1,1,1,8).setValues([['ID','ATTIVO','TIPO','SEZIONE','TITOLO','DESCRIZIONE','DAL','AL']]);
  sh.getRange(2,2,200,1).insertCheckboxes();
  sh.getRange(2,1,3,8).setValues([["canti-v121-20261217", true, "Sezione aggiornata", "canti-in-coreano", "Canti Korea 2027", "La raccolta è stata ampliata: 24 canti, di cui 15 nuovi. Ascolta gli audio e consulta gli spartiti e i materiali per prepararti al pellegrinaggio.", "", ""], ["rate-calendario-v123", true, "Sezione aggiornata", "rate-pellegrinaggio", "Rate e calendario", "Consulta gli importi e le scadenze del piano rate del pellegrinaggio e il calendario aggiornato.", "", ""], ["posti-lista-attesa-v123", true, "Nuova sezione", "posti-lista-attesa", "Posti e lista d’attesa", "La disponibilità dei posti e le informazioni per richiedere l’inserimento in lista d’attesa sono ora in una sezione dedicata.", "", ""]]);
  aggiornaMenuSezioniAvvisi();
  sh.getRange(2,7,200,2).setNumberFormat('yyyy-mm-dd');
  sh.setFrozenRows(1); sh.getRange(1,1,1,8).setFontWeight('bold'); sh.setColumnWidth(6,420); sh.getRange(2,5,200,2).setWrap(true);
}
// Aggiorna solo la convalida del menu, preservando tutti gli avvisi già inseriti.
function aggiornaMenuSezioniAvvisi() {
  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('AVVISI_SITO_PUBBLICO');
  if(!sh) throw new Error('Creare prima la scheda AVVISI_SITO_PUBBLICO.');
  sh.getRange(2,4,Math.min(200,sh.getMaxRows()-1),1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['canti-in-coreano','rate-pellegrinaggio','donazioni','posti-lista-attesa','passaporti','visti-passaporti','gmg-2027-iscrizione','incontro-vocazionale','sezione-video','area-riservata','installa-app','luogo-veglia'],true).setAllowInvalid(false).build());
}
function doGet() {
  try {
    const id=PropertiesService.getScriptProperties().getProperty('NEWS_SHEET_ID');
    const sh=SpreadsheetApp.openById(id).getSheetByName('AVVISI_SITO_PUBBLICO');
    const rows=sh.getDataRange().getValues().slice(1);
    const date=v=>v instanceof Date?Utilities.formatDate(v,'Europe/Rome','yyyy-MM-dd'):String(v||'').trim();
    const notices=rows.filter(r=>r[0]&&r[1]===true&&r[4]).map(r=>({id:String(r[0]),active:true,kind:String(r[2]),section:String(r[3]),title:String(r[4]),description:String(r[5]),starts:date(r[6]),ends:date(r[7])}));
    return ContentService.createTextOutput(JSON.stringify({ok:true,notices})).setMimeType(ContentService.MimeType.JSON);
  } catch(e) {return ContentService.createTextOutput(JSON.stringify({ok:false})).setMimeType(ContentService.MimeType.JSON);}
}
