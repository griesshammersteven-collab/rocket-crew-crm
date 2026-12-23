const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import { dIso, monthKey, weekOf, kw, weeksOf, NOW as nowW, TODAY as todayIso } from './time.js';
import * as C from './calc.js';
import { load, init, save as storeSave, mark, flush, onStatus, lastError } from './store.js';
import { downloadIcs } from './ics.js';
import { memberAdmin, pwAdd, pwBox, clearPw, PWHINT } from './auth.js';
import { DS_HTML } from './datenschutz.js';
// Pilot: Anfragesystem, Kampagnen, Report, Call the Client und alle KI-Knöpfe sind aus
export const PILOT = true;
const LSK='rc-crm'; // localStorage nur für Stil und Design als Rückfall, bevor die Daten geladen sind
const uid=()=>crypto.randomUUID();
if(PILOT)document.querySelectorAll('[data-pilot-off]').forEach(x=>x.remove());
// Einheiten sind fest; alle weiteren Positionen pflegt der Gruppenleiter (S.pos). c:1 = selbst angelegt, entfernbar.
const POS0=[{k:'te',t:'Termine vereinbart'},{k:'et',t:'Ersttermine (AK2)'},{k:'be',t:'Beratungen (AK3)'},{k:'re',t:'Rekrutierungsgespräche'},{k:'em',t:'Empfehlungen'}];
const RC0={sp:'Kfz',ag:'',ab:'',az:12,ng:'',nb:'',nz:12,nn:0,nt:'%',hi:''}; // leere Zeile im Vergleichsrechner
const FF=()=>[['pl','Einheiten geplant'],['ei','Einheiten eingereicht'],['ab','Einheiten abgerechnet'],...S.pos.map(x=>[x.k,x.t])];
const PFF=()=>[['ei','Einheiten'],...S.pos.map(x=>[x.k,x.t])];
const SHORT={pl:'Geplant',ei:'Eingereicht',ab:'Abgerechnet',te:'Termine',et:'AK2',be:'AK3',re:'Rekrut.',em:'Empf.'};

const TOP=[
 {re:/bav|betriebliche alters/i,b:['Geld vom Arbeitgeber für Ihre Rente: nutzen Sie das schon?','Geld vom Chef für deine Rente: nutzt du das schon?'],m:['Wer einen Teil des Gehalts in eine betriebliche Altersvorsorge umwandelt, spart Steuern und Sozialabgaben, und der Arbeitgeber muss in der Regel 15 Prozent dazugeben. Ich rechne Ihnen gern aus, was das in Ihrem Fall bedeutet.','Wer einen Teil des Gehalts in eine betriebliche Altersvorsorge umwandelt, spart Steuern und Sozialabgaben, und der Arbeitgeber muss in der Regel 15 Prozent dazugeben. Ich rechne dir gern aus, was das bei dir bedeutet.']},
 {re:/bkv|krankenvers/i,b:['Ein Benefit, den Ihr Team wirklich spürt','Ein Benefit, den dein Team wirklich spürt'],m:['Mit einer betrieblichen Krankenversicherung bieten Sie Ihrem Team Leistungen wie Zahnersatz, Vorsorge oder Brillen, die jeder im Alltag merkt. Das hilft beim Halten und Gewinnen von Mitarbeitern.','Mit einer betrieblichen Krankenversicherung bietest du deinem Team Leistungen wie Zahnersatz, Vorsorge oder Brillen, die jeder im Alltag merkt. Das hilft beim Halten und Gewinnen von Mitarbeitern.']},
 {re:/rente|vorsorge|riester|ruhestand/i,b:['Reicht Ihre Rente später für Ihren Lebensstandard?','Reicht deine Rente später für deinen Lebensstandard?'],m:['Für die meisten wird die gesetzliche Rente allein nicht reichen, um den gewohnten Lebensstandard zu halten. Je früher man die eigene Lücke kennt, desto kleiner sind die Beiträge, um sie zu schließen.','Für die meisten wird die gesetzliche Rente allein nicht reichen, um den gewohnten Lebensstandard zu halten. Je früher man die eigene Lücke kennt, desto kleiner sind die Beiträge, um sie zu schließen.']},
 {re:/steuer|jahresend/i,b:['Steuern sparen: nur noch bis 31. Dezember','Steuern sparen: nur noch bis 31. Dezember'],m:['Beiträge zur Altersvorsorge lassen sich oft steuerlich geltend machen, aber nur für das Jahr, in dem sie gezahlt werden. Ein kurzer Blick lohnt sich, solange 2026 noch läuft.','Beiträge zur Altersvorsorge lassen sich oft steuerlich geltend machen, aber nur für das Jahr, in dem sie gezahlt werden. Ein kurzer Blick lohnt sich, solange 2026 noch läuft.']},
 {re:/sach|haftpflicht|hausrat|kfz|versicherungs/i,b:['Passen Ihre Versicherungen noch zu Ihrem Leben?','Passen deine Versicherungen noch zu deinem Leben?'],m:['Viele Verträge laufen seit Jahren unverändert, obwohl sich Lebenssituation und Preise geändert haben. Ein kurzer Check zeigt, ob Schutz und Beitrag noch passen.','Viele Verträge laufen seit Jahren unverändert, obwohl sich Lebenssituation und Preise geändert haben. Ein kurzer Check zeigt, ob Schutz und Beitrag noch passen.']},
 {re:/invest|fonds|depot|spar|geldanlage/i,b:['Liegt Ihr Geld noch auf dem Konto?','Liegt dein Geld noch auf dem Konto?'],m:['Auf dem Girokonto verliert Erspartes durch die Inflation jedes Jahr an Wert. Wer regelmäßig und breit gestreut anlegt, hat langfristig bessere Chancen; Schwankungen gehören dabei dazu.','Auf dem Girokonto verliert Erspartes durch die Inflation jedes Jahr an Wert. Wer regelmäßig und breit gestreut anlegt, hat langfristig bessere Chancen; Schwankungen gehören dabei dazu.']}];
const ANL={jahresende:['das Jahr ist fast vorbei, und manches lässt sich nur noch bis zum 31. Dezember für 2026 regeln.','das Jahr ist fast vorbei, und manches lässt sich nur noch bis zum 31. Dezember für 2026 regeln.'],neujahr:['ein neues Jahr ist ein guter Moment, die eigenen Finanzen einmal in Ruhe anzuschauen.','ein neues Jahr ist ein guter Moment, die eigenen Finanzen einmal in Ruhe anzuschauen.'],check:['wir haben schon eine Weile nicht mehr über Ihre Verträge gesprochen, und seitdem hat sich bei Ihnen vielleicht einiges verändert.','wir haben schon eine Weile nicht mehr über deine Verträge gesprochen, und seitdem hat sich bei dir vielleicht einiges verändert.']};
function gen(thema,anlass,du){
  const i=du?1:0,t=TOP.find(x=>x.re.test(thema));
  const betreff=t?t.b[i]:(du?`Kurz zu ${thema}: hast du fünf Minuten?`:`Kurz zum Thema ${thema}: haben Sie fünf Minuten?`);
  const mid=t?t.m[i]:(du?`Beim Thema ${thema} hat sich einiges getan. Ich möchte sichergehen, dass du gut aufgestellt bist und nichts verschenkst.`:`Beim Thema ${thema} hat sich einiges getan. Ich möchte sichergehen, dass Sie gut aufgestellt sind und nichts verschenken.`);
  const cta=du?'Ich nehme mir gern 20 Minuten für dich, persönlich oder per Video. Antworte einfach auf diese Mail, dann finden wir einen Termin.':'Ich nehme mir gern 20 Minuten für Sie, persönlich oder per Video. Antworten Sie einfach auf diese Mail, dann finden wir einen Termin.';
  return {betreff,text:`${du?'Hallo [Vorname],':'Guten Tag [Anrede] [Nachname],'}\n\n${ANL[anlass][i]}\n\n${mid}\n\n${cta}\n\n${du?'Viele Grüße':'Freundliche Grüße'}\n[Name]\n[Telefon]`};
}

// Zeitachse am echten Datum: WEEKS = die letzten 8 Wochen bis heute, FUT = Planwochen danach, MON = 13 Monate ab jetzt
let NOW=nowW(),TODAY=todayIso(),WEEKS=[],LAST=0,FUT=[],MON=[];


const MN=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const monName=m=>`${MN[+m.slice(5)-1]} ${m.slice(0,4)}`;
function clock(){
  NOW=nowW();TODAY=todayIso();WEEKS=Array.from({length:8},(_,i)=>NOW-7+i);LAST=NOW+55;FUT=Array.from({length:LAST-NOW},(_,i)=>NOW+1+i);
  const [y,mo]=monthKey(NOW).split('-').map(Number);MON=Array.from({length:13},(_,i)=>{const k=new Date(Date.UTC(y,mo-1+i,1)).toISOString().slice(0,7);return [k,monName(k)]});
}
clock();

// Termine wie in Outlook: Datum als JJJJ-MM-TT, Zeit in Minuten ab 0 Uhr.
const T0=480,T1=1260;

const isoW=s=>Math.floor((Date.parse(s+'T00:00Z')-Date.UTC(2025,11,29))/6048e5)+1;
const WD=['So','Mo','Di','Mi','Do','Fr','Sa'];
const dLbl=s=>{const d=new Date(s+'T00:00Z');return `${WD[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth()+1}.`};
const hm=m=>`${String(m/60|0).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const mOf=s=>{const[h,m]=String(s).split(':');return (+h||0)*60+(+m||0)};
const TART=['Begleitung Kundentermin','Abschluss begleiten','Coaching-Gespräch','Rekrutierungsgespräch','Teammeeting','Eigener Termin'];
const TORT=['Büro Simmelsdorf','Video','Telefon','Beim Kunden'];
// Kundengewinnung: Phasen bis zum Abschluss. Danach geht der Kunde an die Gesellschaft, hier bleiben nur die Zahlen.
const PO={anfrage:0,vorqualifiziert:1,termin:2,beratung:3,entscheidung:4,gewonnen:5};
const dAdd=(s,n)=>new Date(Date.parse(s+'T00:00Z')+n*864e5).toISOString().slice(0,10);
const dDiff=(a,b)=>Math.round((Date.parse(b+'T00:00Z')-Date.parse(a+'T00:00Z'))/864e5);
// Buchungszeiten je Wochentag (0 = Sonntag), Werbekosten je Quelle und KW, Assistent und Vergleichsrechner
const BW0=()=>[{on:false,von:600,bis:780},...Array.from({length:5},()=>({on:true,von:1020,bis:1200})),{on:true,von:600,bis:780}];

const AZ0=()=>({step:0,zg:'zahn',reg:'Pegnitz und 100 km Umkreis',msg:0,lm:0,bud:15,alt:null,live:null});
let cmode='woche',cm=monthKey(NOW);
let wstep=null,gsp=null;
let S=null,me=null,ready=false,wk=NOW-1,sel=null,wp=null,ww=NOW,draft=null,pmode='woche',wm=MON[1][0];
let tw=NOW,tsel=null,tvo=null;
// Einrichtung: setup läuft, bis der Leader auf Fertig tippt; tid/tname = Team; padd/ask = Formular und Bestätigung auf der Crew-Seite
let setup=null,tid=null,tname='',padd=false,ask=null,stOn=false;
// Speichern geht an die Speicherschicht (entprellt, nur Unterschiede); vor dem Laden passiert nichts
// Lesezugang (Rolle viewer): zeigt die Ansicht der Gruppenleitung. RO ist der geladene Stand als JSON, sonst null.
// Schreiben sperrt die Datenbank (0012). Hier wird nur der alte Stand wieder gezeigt, statt „gespeichert“ zu behaupten.
let RO=null,roBack=false;const ROT='Nur Lesezugang: Es wurde nichts geändert.';
const save=()=>{if(!ready)return;if(RO===null)return storeSave();if(!roBack)queueMicrotask(()=>{if(RO===null)return;S=JSON.parse(RO);roBack=true;try{render()}finally{roBack=false}toast(ROT)})};
let UPL=[]; // Führungskraft-Kette aus members_public: Namen der Upline außerhalb des eigenen Baums
const P=id=>S.p.find(x=>x.id===id);
const PN=id=>P(id)||UPL.find(x=>x.id===id);
// Struktur, Stufen und Team-Einstellungen ändert nur die Wurzel-Leitung: Rolle leader und keine Führungskraft
const isRoot=p=>p?.role==='leader'&&!p.fk;
const isL=()=>isRoot(P(me));
const stufe=id=>C.stufe(S,id);
const zielE=p=>p.zielE??stufe(p.stufe).ziel;
const WPM=C.WPM,EUR=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0}),euro=n=>EUR.format(Math.round(n));
const rate=C.rate;
const difFor=(p,x)=>C.difFor(p,x,S),difList=p=>C.difList(p,S,NOW),difMon=p=>C.difMon(p,S,NOW),verdienst=p=>C.verdienst(p,S,NOW);
const kids=id=>S.p.filter(x=>x.fk===id);
const desc=id=>{const p=P(id);return p?[p,...kids(id).flatMap(k=>desc(k.id))]:[]};
const vis=()=>desc(me).filter(p=>p.aktiv);
const E=(id,w)=>S.e[id]?.[w];
const sum=(ps,w,...f)=>ps.reduce((a,p)=>a+f.reduce((b,k)=>b+(E(p.id,w)?.[k]||0),0),0);
const PL=(id,w)=>S.plan?.[id]?.[w];
const MPL=(id,m)=>S.mplan?.[id]?.[m];
const lastW=id=>Math.max(0,...Object.keys(S.e[id]||{}).map(Number));
const first=n=>n.split(' ')[0];
const opts=(arr,v)=>arr.map(([k,t])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(t)}</option>`).join('');

let tt;
function toast(msg,undo){
  const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${undo?'<button type="button">Rückgängig</button>':''}`;
  if(undo)t.querySelector('button').onclick=()=>{undo();t.classList.remove('show')};
  t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),5000);
}
// Zeitraum im Cockpit: eine Woche oder ein Monat (Monat = alle bisherigen Wochen, deren Donnerstag im Monat liegt)
const cmon=()=>[...new Set(WEEKS.map(w=>monthKey(w)))],mLabel=m=>`${MN[+m.slice(5)-1]} ${m.slice(0,4)}`;
const per=()=>cmode==='woche'?[wk]:WEEKS.filter(w=>monthKey(w)===cm);
const prevPer=()=>{if(cmode==='woche')return WEEKS.includes(wk-1)?[wk-1]:[];const i=cmon().indexOf(cm);return i>0?WEEKS.filter(w=>monthKey(w)===cmon()[i-1]):[]};
const agg=(id,ws)=>{const es=ws.map(w=>E(id,w)).filter(Boolean);if(!es.length)return null;const o={};for(const e of es)for(const k in e)o[k]=(o[k]||0)+e[k];return o};
const sumP=(ps,ws,...f)=>ws.reduce((a,w)=>a+sum(ps,w,...f),0);
const weekSel=()=>`<div class="persel"><div class="seg" role="group" aria-label="Zeitraum"><button type="button" class="chip ${cmode==='woche'?'on':''}" data-cmode="woche" aria-pressed="${cmode==='woche'}">Woche</button><button type="button" class="chip ${cmode==='monat'?'on':''}" data-cmode="monat" aria-pressed="${cmode==='monat'}">Monat</button></div>${cmode==='woche'
  ?`<label class="wsel" for="wk"><span class="sr">Woche</span><select id="wk">${opts(WEEKS.map(w=>[String(w),w===NOW?`${kw(w)} (läuft)`:`${kw(w)}`]),String(wk))}</select></label>`
  :`<label class="wsel" for="cm"><span class="sr">Monat</span><select id="cm">${opts(cmon().map(m=>[m,mLabel(m)+(m===monthKey(NOW)?' (läuft)':'')]),cm)}</select></label>`}</div>`;

const wkOnly=()=>`<label class="wsel" for="wk">Woche <select id="wk">${opts(WEEKS.map(w=>[String(w),w===NOW?`${kw(w)} (läuft)`:`${kw(w)}`]),String(wk))}</select></label>`;
// Leerzustand: ein Satz und ein Knopf für den ersten Schritt
const empty=(t,btn)=>`<section class="panel empty"><p class="note" style="margin:0 0 12px">${t}</p>${btn}</section>`;
function cockpit(){
  if(sty==='jp')return heute();
  const ps=vis(),ws=per(),pv=prevPer(),n=ws.length||1,z=ps.reduce((a,p)=>a+zielE(p),0)*n,ei=sumP(ps,ws,'ei'),pct=z?Math.round(ei/z*100):0;
  const who=isL()?'Die Crew':ps.length>1?'Dein Team':'Du',lbl=cmode==='woche'?`${kw(wk)}`:mLabel(cm),laeuft=ws.includes(NOW);
  // Vergleich: in der Monatsansicht Ø pro Woche gegen den Vormonat, damit halbe Monate fair bleiben
  const dv=(...f)=>{if(!pv.length)return'';const x=Math.round(sumP(ps,ws,...f)/n-sumP(ps,pv,...f)/pv.length);return `<small class="${x<0?'neg':'pos'}">${x>=0?'+':''}${x} ${cmode==='woche'?'zur Vorwoche':'Ø je Woche zum Vormonat'}</small>`};
  const miss=ps.filter(p=>ws.some(w=>!E(p.id,w)));
  const G=p=>(zielE(p)||1)*n;
  const max=Math.max(1.25,...ps.map(p=>{const e=agg(p.id,ws);return Math.max(e?.ei||0,e?.pl||0)/G(p)}));
  const rows=[...ps].sort((a,b)=>(agg(b.id,ws)?.ei||0)/G(b)-(agg(a.id,ws)?.ei||0)/G(a)).map(p=>{
    const e=agg(p.id,ws),zz=G(p),sc=v=>Math.min(100,v/zz/max*100);
    return `<button class="row" data-go="${esc(p.id)}"><span class="nm"><b>${esc(p.name)}</b><small>${esc(stufe(p.stufe).name)}</small></span><span class="track">${e?`<span class="fill" style="width:${esc(sc(e.ei))}%"></span>`:''}${e?.pl?`<span class="plan" style="left:${esc(sc(e.pl))}%"></span>`:''}<span class="goal" style="left:${esc(100/max)}%"></span></span><span class="val">${e?`<b>${e.ei}</b> / ${zielE(p)*n}`:'<em>kein Eintrag</em>'}</span></button>`}).join('');
  return `<div class="head"><div><h1>${lbl}: ${who} bei ${pct}&nbsp;% vom Einheiten-Ziel</h1><p class="sub">${ps.length} ${ps.length===1?'Person':'Personen'}, ${cmode==='woche'?'Wochenziel':`Ziel für ${n} ${n===1?'Woche':'Wochen'}`} zusammen ${z} Einheiten${laeuft?(cmode==='woche'?'; die Woche läuft noch':'; der Monat läuft noch'):''}</p></div>${weekSel()}</div>
  ${ps.some(p=>WEEKS.some(w=>E(p.id,w)))?'':empty('Noch keine Woche erfasst. Trag deine erste Woche ein.','<button type="button" class="btn pri" data-go2="woche">Woche eintragen</button>')}
  <div class="inrow">${tIn()?`<button type="button" class="inbox" data-go2="termine"><b>${tIn()}</b><span>${tIn()===1?'Terminanfrage wartet':'Terminanfragen warten'} auf deine Antwort</span><span class="pill">Ansehen</span></button>`:''}
  ${(()=>{const n=todos(mine()).length+ownT().length;return n?`<button type="button" class="inbox" data-go2="leads"><b>${n}</b><span>Heute zu tun: Erstkontakt, Erinnerungen, Nachfassen</span><span class="pill">Ansehen</span></button>`:''})()}</div>
  <div class="kpis cock">
    <div class="kpi"><div><span>Einheiten eingereicht</span><b>${ei} <i>/ ${z}</i></b>${dv('ei')}</div><div><div class="kbar"><i style="width:${esc(Math.min(100,pct))}%"></i></div><small class="kbl">${pct}&nbsp;% vom Ziel · noch ${Math.max(0,z-ei)} Einheiten</small></div></div>
    <div class="kpi"><span>Einheiten abgerechnet</span><b>${sumP(ps,ws,'ab')}</b>${dv('ab')}</div>
    <div class="kpi"><span>Ersttermine und Beratungen</span><b>${sumP(ps,ws,'et','be')}</b>${dv('et','be')}</div>
    <div class="kpi"><span>Rekrutierung</span><b>${sumP(ps,ws,'re')}</b>${dv('re')}</div>
    ${S.pos.filter(x=>x.c).map(x=>`<div class="kpi"><span>${esc(x.t)}</span><b>${sumP(ps,ws,x.k)}</b>${dv(x.k)}</div>`).join('')}
    <div class="kpi ${miss.length?'alarm':''}"><span>${cmode==='woche'?'Ohne Wocheneintrag':'Mit fehlenden Wochen'}</span><b>${miss.length}</b><small>von ${ps.length}</small></div>
  </div>
  <div class="cols">
    <section class="panel"><h2>Flughöhe je Partner</h2><p class="legend"><span><i class="kf"></i>eingereicht</span><span><i class="kg"></i>${cmode==='woche'?'Wochenziel':'Ziel im Zeitraum'}</span><span><i class="kp"></i>geplant</span></p>${rows}</section>
    <aside>
      <section class="panel nach"><h2>Nachhaken</h2>${miss.length?`<ul class="miss">${miss.map(p=>`<li><span>${esc(p.name)}</span><small>${lastW(p.id)?`letzter Eintrag ${kw(lastW(p.id))}`:'noch nie eingetragen'}</small></li>`).join('')}</ul>`:`<p class="note">${cmode==='woche'?'Alle haben für diese Woche eingetragen.':'Alle haben in diesem Monat jede Woche eingetragen.'}</p>`}</section>
    </aside>
  </div>
  <details class="panel wmore cmore"${OPEN()}><summary>Mehr: Verlauf, Planung der nächsten Wochen, Verdienstziel</summary><div class="cols" style="margin-top:12px"><div><section class="panel"><h2>Eingereichte Einheiten seit ${kw(WEEKS[0])}</h2><div class="fig" id="trend"></div></section></div><aside>${planPanel(ps)}</aside></div>${verdPanel(ps)}</details>`;
}
const SV=p=>`<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${esc(p)}"/></svg>`;
const HIC={ziel:SV('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01'),todo:SV('M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9'),kal:SV('M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'),crew:SV('M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75'),fok:SV('M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5L5.5 21l2-7.5L2 9h7z'),flame:SV('M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z'),bell:SV('M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0'),note:SV('M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5'),go:SV('M9 18l6-6-6-6')};
function wgH(ic,t,pill,go){return `<div class="wgh">${HIC[ic]}<h2>${t}</h2>${pill?`<span class="pill">${pill}</span>`:''}${go?`<button type="button" class="ib" data-go2="${esc(go)}" aria-label="${esc(t)} öffnen">${HIC.go}</button>`:''}</div>`}
// Widgets anpassen: Reihenfolge und Sichtbarkeit, gespeichert in den eigenen Einstellungen
const WG=[['ziel','Einheiten'],['todo','Heute zu tun'],['term','Termine'],['fok','Top Fokus'],['crew','Flughöhe der Crew'],['nach','Nachhaken'],['serie','Serie'],['notiz','Notiz zum Tag'],['nl','Namensliste']];
let wEdit=false;
function wgList(){S.hz||={fok:['','',''],nz:''};S.hz.cw||=[];let l=(S.hz.wl||=WG.map(([k])=>({k,on:!['fok','crew','serie','notiz'].includes(k)})));WG.forEach(([k])=>{if(!l.some(x=>x.k===k))l.push({k,on:true})});
  l=S.hz.wl=l.filter(x=>WG.some(([k])=>k===x.k)||S.hz.cw.some(c=>c.id===x.k));return l}
// Eigene Widgets: Checkliste, Zähler mit Ziel, Notiz
const CWT={list:'Checkliste',num:'Zähler mit Ziel',txt:'Notiz'};
function cwHtml(c){
  if(c.y==='list'){const d=c.it.filter(x=>x.d).length;
    return `<section class="panel wg">${wgH('todo',esc(c.t),`${d} / ${c.it.length}`)}${c.it.length?`<ul class="chk">${c.it.map((x,i)=>`<li class="${x.d?'dn':''}"><button type="button" data-cwi="${esc(c.id)},${esc(i)}" aria-pressed="${esc(!!x.d)}"><i class="o ${x.d?'done':''}" aria-hidden="true"></i><span><b>${esc(x.t)}</b></span></button></li>`).join('')}</ul>`:'<p class="note">Noch keine Punkte. Leg unten los.</p>'}<form class="cwf" data-cwf="${esc(c.id)}"><input id="cwf-${esc(c.id)}" name="t" maxlength="80" placeholder="Neuer Punkt" aria-label="Neuer Punkt für ${esc(c.t)}"><button class="btn">Dazu</button></form></section>`}
  if(c.y==='num')return `<section class="panel wg">${wgH('ziel',esc(c.t),`Ziel ${c.z}`)}<div class="cnt"><span><b>${c.n}</b> <small>/ ${c.z}</small></span><div><button type="button" class="btn" data-cwn="${esc(c.id)},-1" aria-label="Eins weniger">−</button><button type="button" class="btn pri" data-cwn="${esc(c.id)},1" aria-label="Eins mehr">+</button></div></div><span class="track"><span class="fill" style="width:${esc(Math.min(100,c.n/c.z*100))}%"></span></span><p class="note" style="margin:0">${c.n>=c.z?'Ziel erreicht. Stark.':`Noch ${c.z-c.n} bis zum Ziel.`}</p></section>`;
  return `<section class="panel wg">${wgH('note',esc(c.t))}<textarea id="cwt-${esc(c.id)}" data-cwt="${esc(c.id)}" aria-label="${esc(c.t)}" placeholder="Hier schreiben">${esc(c.x||'')}</textarea></section>`;
}
function heute(){
  const h=heuteRaw(),i=h.indexOf('<div class="wgs">'),secs=h.slice(i).match(/<section class="panel wg">[\s\S]*?<\/section>/g)||[],by=Object.fromEntries(WG.map(([k],j)=>[k,secs[j]||'']));
  wgList();S.hz.cw.forEach(c=>by[c.id]=cwHtml(c));
  const L=wgList(),vis=L.filter(x=>wEdit||x.on),off=L.filter(x=>!x.on).length,nm=Object.fromEntries([...WG,...S.hz.cw.map(c=>[c.id,c.t])]);
  const UP='<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 15l-6-6-6 6"/></svg>',DN=UP.replace('M18 15l-6-6-6 6','M6 9l6 6 6-6');
  const items=vis.map((x,j)=>{const ctl=wEdit?`<div class="wgc"><button type="button" class="ib wgrip" data-wdrag aria-label="${esc(nm[x.k])} ziehen zum Verschieben"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></button><span>${x.on?'Sichtbar':'Ausgeblendet'}</span><button type="button" class="ib" data-wmv="${esc(x.k)},-1" aria-label="${esc(nm[x.k])} nach vorn" ${j?'':'disabled'}>${UP}</button><button type="button" class="ib" data-wmv="${esc(x.k)},1" aria-label="${esc(nm[x.k])} nach hinten" ${j<vis.length-1?'':'disabled'}>${DN}</button><button type="button" class="btn" data-wtg="${esc(x.k)}" aria-pressed="${esc(x.on)}">${x.on?'Ausblenden':'Einblenden'}</button>${x.k.startsWith('cw')?`<button type="button" class="btn" data-wdel="${esc(x.k)}">Löschen</button>`:''}</div>`:'';
    return by[x.k].replace('<section class="panel wg">',`<section class="panel wg${wEdit?' ed':''}${x.on?'':' off'}" data-wk="${esc(x.k)}">${ctl}`)}).join('');
  const bar=wEdit?`<div class="wedb"><p><b>Widgets anpassen</b><br>Am Griff ziehen oder mit den Pfeilen verschieben, Widgets aus- und einblenden oder unten ein eigenes hinzufügen.</p><div><button type="button" class="btn" data-wrst>Standard</button><button type="button" class="btn pri" data-wed>Fertig</button></div></div>`:'';
  const head=h.slice(0,i).replace('Tippe auf den Pfeil eines Widgets, um in die Details zu springen.',wEdit?'Du passt gerade deine Startseite an.':`Tippe auf den Pfeil eines Widgets, um in die Details zu springen.${off?` ${off} ${off===1?'Widget ist':'Widgets sind'} ausgeblendet.`:''}`).replace('<button type="button" class="btn" data-act="design">Anpassen</button>',`<button type="button" class="btn${wEdit?' pri':''}" data-wed aria-pressed="${esc(wEdit)}">${wEdit?'Fertig':'Anpassen'}</button>`);
  const add=wEdit?`<section class="panel wg wadd">${wgH('fok','Eigenes Widget')}<form id="wadd"><div class="field"><label for="wa-t">Titel</label><input id="wa-t" name="t" required maxlength="40" placeholder="z. B. Anrufe heute"></div><div class="field"><label for="wa-y">Art</label><select id="wa-y" name="y">${Object.entries(CWT).map(([k,v])=>`<option value="${esc(k)}">${v}</option>`).join('')}</select></div><div class="field"><label for="wa-z">Ziel, nur beim Zähler</label><input id="wa-z" name="z" type="number" min="1" max="9999" inputmode="numeric" value="20"></div><button class="btn pri">Hinzufügen</button></form></section>`:'';
  return head+bar+`<div class="wgs">${items+add||'<p class="note">Alle Widgets sind ausgeblendet. Tippe auf Anpassen, um welche einzublenden.</p>'}</div>`;
}
function heuteRaw(){
  const gm=S.hz?.gm||'ei',GL={ei:'eingereicht',ab:'abgerechnet'};
  const ps=vis(),ws=per(),n=ws.length||1,z=ps.reduce((a,p)=>a+zielE(p),0)*n,ei=sumP(ps,ws,gm),pct=z?Math.round(ei/z*100):0;
  const h=new Date().getHours(),gr=h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend',vn=(P(me)?.name||'').split(' ')[0];
  const dd=new Date(TODAY+'T00:00Z'),dat=dd.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
  const C=2*Math.PI*30,ring=`<svg viewBox="0 0 76 76" role="img" aria-label="${esc(pct)} Prozent vom Ziel"><circle cx="38" cy="38" r="30" fill="none" stroke="var(--soft)" stroke-width="7"/><circle cx="38" cy="38" r="30" fill="none" stroke="var(--acc)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${esc(C*Math.min(1,pct/100))} ${esc(C)}" transform="rotate(-90 38 38)"/><text x="38" y="46" text-anchor="middle">${pct}</text></svg>`;
  // Tacho wie das Schlaf-Widget: 31 Striche, gefüllt bis zum erreichten Anteil
  const NT=31,gauge=`<svg class="gauge" viewBox="0 0 300 175" role="img" aria-label="${esc(ei)} von ${esc(z)} Einheiten">${Array.from({length:NT},(_,i)=>{const a=Math.PI*(1-i/(NT-1)),c=Math.cos(a),si=Math.sin(a),r1=i%5?96:90,r2=118;return `<line x1="${esc(150+c*r1)}" y1="${esc(150-si*r1)}" x2="${esc(150+c*r2)}" y2="${esc(150-si*r2)}" stroke="${i/(NT-1)<=pct/100&&pct?'var(--acc)':'var(--soft2)'}" stroke-width="${esc(i%5?3:4)}" stroke-linecap="round"/>`}).join('')}<text x="22" y="170">0</text><text x="150" y="22" text-anchor="middle">${Math.round(z/2)}</text><text x="278" y="170" text-anchor="end">${z}</text><text class="gv" x="150" y="140" text-anchor="middle">${ei}</text><text class="gz" x="150" y="165" text-anchor="middle">von ${z} ${GL[gm]}</text></svg>`;
  const td=todos(mine());
  const myT=S.t.filter(t=>t.von===me||t.an.includes(me)),wkT=myT.filter(t=>isoW(t.d)===NOW),next=myT.filter(t=>t.d>=TODAY).sort((a,b)=>(a.d+hm(a.s)).localeCompare(b.d+hm(b.s))).slice(0,3);
  const days=[1,2,3,4,5,6,0].map(d=>{const iso=dIso(NOW,(d+6)%7),k=wkT.filter(t=>t.d===iso).length;return `<span><i class="${k?(iso<TODAY?'full':'on'):''}" aria-hidden="true"></i><span class="${iso===TODAY?'':''}">${iso===TODAY?`<b>${WD[d]}</b>`:WD[d]}</span></span>`}).join('');
  const miss=ps.filter(p=>ws.some(w=>!E(p.id,w)));
  const G=p=>(zielE(p)||1)*n;
  const top=[...ps].sort((a,b)=>(agg(b.id,ws)?.ei||0)/G(b)-(agg(a.id,ws)?.ei||0)/G(a)).slice(0,5).map(p=>{const e=agg(p.id,ws)?.ei||0;return `<button type="button" data-go="${esc(p.id)}"><span class="t"><b>${esc(p.name)}</b><small>${e} / ${G(p)}</small></span><span class="track"><span class="fill" style="width:${esc(Math.min(100,e/G(p)*100))}%"></span></span></button>`}).join('');
  const zw=ps.reduce((a,p)=>a+zielE(p),0);let st=0;for(const w of WEEKS.filter(w=>w<NOW).reverse()){if(sum(ps,w,'ei')>=zw*.8)st++;else break}
  const SC=2*Math.PI*34;
  S.hz||={fok:['','',''],nz:''};
  return `<div class="hd"><div><h1>${gr}, ${esc(vn)}</h1><div class="dt">${dat}</div></div><div class="rt"><div class="score">${ring}<span>Ziel-Score</span></div></div></div>
  <div class="hbar"><span>Tippe auf den Pfeil eines Widgets, um in die Details zu springen.</span><span style="display:flex;gap:8px;align-items:center">${weekSel()}<button type="button" class="btn" data-act="design">Anpassen</button></span></div>
  <div class="wgs">
    <section class="panel wg">${wgH('ziel',cmode==='woche'?`Einheiten ${kw(wk)}${wk===NOW?' (läuft)':''}`:`Einheiten ${mLabel(cm)}`,`Ziel ${z}`,'woche')}<div class="seg" role="group" aria-label="Anzeige">${Object.entries(GL).map(([k,v])=>`<button type="button" class="chip ${gm===k?'on':''}" data-gm="${esc(k)}" aria-pressed="${esc(gm===k)}">${v[0].toUpperCase()+v.slice(1)}</button>`).join('')}</div>${gauge}<div class="hmini"><div><b>${sumP(ps,ws,gm==='ei'?'ab':'ei')}</b><small>${GL[gm==='ei'?'ab':'ei']}</small></div><div><b>${sumP(ps,ws,'et','be')}</b><small>Ersttermine und Beratungen</small></div></div></section>
    <section class="panel wg">${wgH('todo','Heute zu tun',td.length+ownT().length?`Noch ${td.length+ownT().length}`:'Alles erledigt','leads')}${ownBlock('h')}${td.length?`<ul class="chk">${td.slice(0,5).map(x=>`<li><button type="button" data-go2="leads"><i class="o ${x.hot?'hot':''}" aria-hidden="true"></i><span><b>${esc(x.k)}: ${esc(x.l.vn+' '+x.l.nn)}</b><small>${esc(x.t)}</small></span></button></li>`).join('')}</ul>`:'<p class="note">'+(ownT().length?'':'Keine offenen Aufgaben. Stark.')+'</p>'}${tIn()?`<button type="button" class="btn" data-go2="termine">${tIn()} ${tIn()===1?'Terminanfrage wartet':'Terminanfragen warten'}</button>`:''}</section>
    <section class="panel wg">${wgH('kal','Termine',`${wkT.length} diese Woche`,'termine')}<div class="dots">${days}</div><ul class="chk">${next.map(t=>`<li><button type="button" data-go2="termine"><i class="o" aria-hidden="true"></i><span><b>${esc(t.titel)}</b><small>${dLbl(t.d)} · ${hm(t.s)} Uhr · ${esc(t.ort)}</small></span></button></li>`).join('')||'<li><p class="note">Keine Termine geplant.</p></li>'}</ul></section>
    <section class="panel wg">${wgH('fok','Top Fokus',`${S.hz.fok.filter(Boolean).length} / 3`)}<div class="fok">${[0,1,2].map(i=>`<label><i class="o" style="width:22px;height:22px;border-radius:50%;border:2px solid var(--soft2);flex:none" aria-hidden="true"></i><input id="fok${esc(i)}" data-fok="${esc(i)}" value="${esc(S.hz.fok[i])}" placeholder="${['Wichtigste Aufgabe der Woche','Aufgabe 2','Aufgabe 3'][i]}" aria-label="Fokus ${esc(i+1)}"></label>`).join('')}</div></section>
    <section class="panel wg">${wgH('crew','Flughöhe der Crew',`${ps.length} Personen`,'struktur')}<div class="fl">${top}</div></section>
    <section class="panel wg">${wgH('bell','Nachhaken',miss.length?`${miss.length} offen`:'Alle drin')}${miss.length?`<ul class="chk">${miss.slice(0,5).map(p=>`<li><button type="button" data-go="${esc(p.id)}"><i class="o hot" aria-hidden="true"></i><span><b>${esc(p.name)}</b><small>${lastW(p.id)?`letzter Eintrag ${kw(lastW(p.id))}`:'noch nie eingetragen'}</small></span></button></li>`).join('')}</ul>`:'<p class="note">Alle haben ihre Woche eingetragen.</p>'}</section>
    <section class="panel wg">${wgH('flame','Serie')}<div class="ring"><svg viewBox="0 0 84 84" role="img" aria-label="${esc(st)} Wochen in Folge"><circle cx="42" cy="42" r="34" fill="none" stroke="var(--soft)" stroke-width="7"/><circle cx="42" cy="42" r="34" fill="none" stroke="var(--acc)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${esc(SC*Math.min(1,st/8))} ${esc(SC)}" transform="rotate(-90 42 42)"/><text x="42" y="51" text-anchor="middle">${st}</text></svg><div><b>${st===1?'1 Woche':`${st} Wochen`} in Folge über 80 % vom Ziel</b><p class="note" style="margin:4px 0 0">${st?'Weiter so, die Serie zählt jede volle Woche.':'Diese Woche ist die Chance für den Neustart.'}</p></div></div></section>
    <section class="panel wg">${wgH('note','Notiz zum Tag')}<textarea id="hnz" data-hnz aria-label="Notiz zum Tag" placeholder="Was lief gut? Was nimmst du mit?">${esc(S.hz.nz)}</textarea></section>
    ${(()=>{const l=(MM()[me]||[]).filter(c=>c.cat!=='ide'),op=l.filter(c=>c.st==='idee'&&!c.pl);return `<section class="panel wg">${wgH('crew','Namensliste',`${op.length} anrufen`,'mindmap')}<div class="hmini"><div><b>${l.length}</b><small>Namen</small></div><div><b>${l.filter(c=>c.pl).length}</b><small>in der Pipeline</small></div></div>${op.length?`<ul class="chk">${op.slice(0,3).map(c=>`<li><button type="button" data-go2="mindmap"><i class="o" aria-hidden="true"></i><span><b>${esc(c.n)}</b><small>${esc(c.tel||'')}${c.nt?' · '+esc(c.nt):''}</small></span></button></li>`).join('')}</ul>`:'<p class="note">Alle angerufen. Wer fällt dir noch ein?</p>'}</section>`})()}
  </div>`;
}
// Namensliste als Mindmap: Partner in der Mitte, Kreise drumherum, Kontakte mit Status, ein Klick macht daraus einen Lead
const MMC=[['fam','Familie'],['fre','Freunde'],['ver','Verein und Hobby'],['arb','Arbeit und früher'],['nach','Nachbarn'],['ide','Ideen']];
const MMS={idee:'Idee',angerufen:'Angerufen',termin:'Termin'};
let mmFor=null,mmSel=null;

const MM=()=>S.mm||={};
let mmEdit=false;
// Fremde Namenslisten nur lesen: nichts anlegen, sonst schreibt der Store eine Zeile, die RLS ablehnt
function mmCats(o){const d=MMC.map(([k,t])=>({k,t}));if(o!==me)return S.mmc?.[o]??d;S.mmc||={};return S.mmc[o]||=d}
function mmLead(c,owner){
  const nm=c.n.trim().split(/\s+/),vn=nm[0]||c.n,nn=nm.slice(1).join(' ')||'',hist=[{st:'anfrage',d:TODAY}],tm=c.st==='termin';
  if(tm)hist.push({st:'termin',d:TODAY});
  const n=new Date(),l={id:uid(),vn,nn,plz:'',anl:'Namensliste: '+(mmCats(owner).find(x=>x.k===c.cat)?.t||''),q:'nl',st:tm?'termin':'anfrage',hist,pt:owner,owner:me,tel:c.tel||'',mail:'',telOk:false,nf:0,nt:'Aus der Namensliste übernommen',
    no:c.nt?[{id:uid(),by:owner,d:TODAY,t:String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0'),x:c.nt}]:[]};
  if(tm){l.td=dAdd(TODAY,2);l.ts=1080}
  return l;
}
function mindmap(){
  const ps=vis();if(!mmFor||!ps.some(p=>p.id===mmFor))mmFor=me;
  const who=P(mmFor),own=mmFor===me,CL=mmCats(mmFor),list=(own?(MM()[mmFor]||=[]):(MM()[mmFor]||[])).filter(c=>CL.some(x=>x.k===c.cat)),ppl=list.filter(c=>c.cat!=='ide');if(!own)mmEdit=false;
  const cnt=k=>ppl.filter(c=>k==='pipe'?c.pl:c.st===k&&!c.pl).length,sel=list.find(c=>c.id===mmSel);
  const chip=c=>c.cat==='ide'?`<button type="button" class="ide${mmSel===c.id?' on':''}" data-mmsel="${esc(c.id)}" aria-pressed="${esc(mmSel===c.id)}">${esc(c.nt||'Idee')}</button>`
    :`<button type="button" class="${mmSel===c.id?'on':''}" data-mmsel="${esc(c.id)}" aria-pressed="${esc(mmSel===c.id)}"><i class="sd ${c.pl?'pipe':c.st}" aria-hidden="true"></i>${esc(c.n)}</button>`;
  const pos=i=>`grid-column:${i%2?3:1};grid-row:${(i>>1)+1}`;
  const cats=CL.map(({k,t},i)=>{const cs=list.filter(c=>c.cat===k);return `<section class="panel mmcat${mmEdit?' ed':''}" style="${esc(pos(i))}" data-mmcat="${esc(k)}"><h2>${mmEdit?`<button type="button" class="ib wgrip" data-mmcdrag="${esc(k)}" aria-label="Kreis ${esc(t)} verschieben, ziehen oder Pfeiltasten"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></button><input id="mmct-${esc(k)}" data-mmct="${esc(k)}" value="${esc(t)}" maxlength="30" aria-label="Name des Kreises"><button type="button" class="ib" data-mmcdel="${esc(k)}" aria-label="Kreis ${esc(t)} löschen"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>`:esc(t)}<span class="pill off">${cs.length}</span></h2><div class="mmch">${cs.map(chip).join('')}</div>${own?`<form class="mmadd" data-mmadd="${esc(k)}"><input id="mma-${esc(k)}" name="n" maxlength="60" placeholder="${k==='ide'?'Idee notieren':'Name eintragen'}" aria-label="${k==='ide'?'Idee':'Name'} für ${esc(t)}"><button class="btn">Dazu</button></form>`:''}</section>`}).join('')+(mmEdit?`<section class="panel mmcat mmnew" style="${esc(pos(CL.length))}"><h2>Neuer Kreis</h2><form class="mmadd" id="mmcadd"><input id="mmc-new" name="t" maxlength="30" placeholder="z. B. Fitnessstudio" aria-label="Name des neuen Kreises" required><button class="btn pri">Anlegen</button></form></section>`:'');
  const det=sel?`<section class="panel mmdet" aria-label="Kontakt bearbeiten"><h2 style="margin:0">${sel.cat==='ide'?'Idee':esc(sel.n)}</h2>
    ${sel.cat==='ide'?`<div class="field"><label for="mmf-nt">Idee</label><textarea id="mmf-nt" data-mmf="nt" ${own?'':'disabled'}>${esc(sel.nt)}</textarea></div>`:`<div class="row3"><div class="field"><label for="mmf-n">Name</label><input id="mmf-n" data-mmf="n" value="${esc(sel.n)}" maxlength="60" ${own?'':'disabled'}></div><div class="field"><label for="mmf-tel">Telefon</label><input id="mmf-tel" data-mmf="tel" type="tel" inputmode="tel" value="${esc(sel.tel||'')}" ${own?'':'disabled'}></div></div>
    <div class="field"><label for="mmf-nt">Notiz</label><textarea id="mmf-nt" data-mmf="nt" placeholder="Was weißt du über die Person? Wann passt ein Anruf?" ${own?'':'disabled'}>${esc(sel.nt||'')}</textarea></div>
    <div class="seg" role="group" aria-label="Status">${Object.entries(MMS).map(([k,v])=>`<button type="button" class="chip ${sel.st===k?'on':''}" data-mmst="${esc(k)}" aria-pressed="${esc(sel.st===k)}" ${own&&!sel.pl?'':'disabled'}>${v}</button>`).join('')}</div>`}
    <div class="acts">${sel.cat!=='ide'?(sel.pl?`<span class="pill won">In der Pipeline</span><button type="button" class="btn" data-mmgo="${esc(sel.pl)}">Zum Lead</button>`:own?`<button type="button" class="btn pri" data-mmpipe="${esc(sel.id)}">In die Pipeline</button>`:''):''}${own?`<button type="button" class="btn" data-mmdel="${esc(sel.id)}">Löschen</button>`:''}<button type="button" class="btn" data-mmsel="${esc(sel.id)}">Schließen</button></div>
    ${sel.cat!=='ide'&&!sel.pl&&own?'<p class="note" style="margin:0">Kurz fragen, ob ein Gespräch okay ist, dann ab in die Pipeline. Die Namensliste sehen du und die Führungskräfte über dir in der Struktur. Trag nur ein, was du brauchst, und lösch alte Einträge.</p>':''}</section>`:'';
  const ov=ps.length>1?`<section class="panel wide"><h2>Namenslisten deiner Crew</h2><div class="scroll"><table><thead><tr><th style="text-align:left">Partner</th><th>Namen</th><th>Noch anrufen</th><th>Angerufen</th><th>Termine</th><th>In der Pipeline</th></tr></thead><tbody>${ps.map(p=>{const l=(MM()[p.id]||[]).filter(c=>c.cat!=='ide'),c=k=>l.filter(x=>k==='pipe'?x.pl:x.st===k&&!x.pl).length;return `<tr><td style="text-align:left"><button type="button" class="lnk" data-mmfor="${esc(p.id)}">${esc(p.name)}</button></td><td>${l.length}</td><td class="${c('idee')?'':'free'}">${c('idee')}</td><td>${c('angerufen')}</td><td>${c('termin')}</td><td>${c('pipe')}</td></tr>`}).join('')}</tbody></table></div></section>`:'';
  return `<div class="head"><div><h1>Namensliste</h1><p class="sub">Wer fällt dir ein? Namen in die Kreise schreiben, anrufen, Status setzen und mit einem Klick als Lead in die Pipeline.</p></div></div>
  <div class="mmtop"><div class="mmleg">${own?`<button type="button" class="btn${mmEdit?' pri':''}" data-mmedit aria-pressed="${esc(mmEdit)}">${mmEdit?'Fertig':'Kreise anpassen'}</button>`:''}<span><i class="sd idee"></i>Idee</span><span><i class="sd angerufen"></i>Angerufen</span><span><i class="sd termin"></i>Termin</span><span><i class="sd pipe"></i>In der Pipeline</span></div>
  ${ps.length>1?`<label class="wsel" for="mmfor"><span class="sr">Namensliste von</span><select id="mmfor">${opts(ps.map(p=>[p.id,p.id===me?'Meine Namensliste':'Von '+p.name]),mmFor)}</select></label>`:''}</div>
  ${det}
  ${own&&!list.length?empty('Noch keine Namen. Schreib den ersten Namen in einen Kreis.','<button type="button" class="btn pri" data-act="mmfirst">Ersten Namen eintragen</button>'):''}
  <div class="mm" id="mm"><svg aria-hidden="true"></svg><div class="mmc" style="grid-column:2;grid-row:1/span ${esc(Math.max(1,Math.ceil((CL.length+(mmEdit?1:0))/2)))}"><b>${esc((who?.name||'').split(' ')[0])}</b><small>${ppl.length} Namen</small><small>${cnt('idee')} noch anrufen</small></div>${cats}</div>
  ${own?'':'<p class="note">Du siehst die Namensliste von '+esc(who?.name||'')+'. Eintragen kann nur die Person selbst.</p>'}
  ${ov}`;
}
function mmLines(){const m=$('#mm');if(!m)return;const sv=m.querySelector('svg'),c=m.querySelector('.mmc');if(getComputedStyle(sv).display==='none')return;
  const R=m.getBoundingClientRect(),cr=c.getBoundingClientRect(),cx=cr.left+cr.width/2-R.left,cy=cr.top+cr.height/2-R.top;
  sv.innerHTML=[...m.querySelectorAll('.mmcat')].map(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2-R.left,y=r.top+r.height/2-R.top,ex=x<cx?r.right-R.left:r.left-R.left,ey=y;
    return `<path d="M${esc(cx)},${esc(cy)} C${esc((cx+ex)/2)},${esc(cy)} ${esc((cx+ex)/2)},${esc(ey)} ${esc(ex)},${esc(ey)}"/>`}).join('')}
addEventListener('resize',()=>mmLines());
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.fun&&isL()){FUN()[t.dataset.fun]=t.value===''?'':+t.value;save();if(t.dataset.fun==='sw'){clearTimeout(window.__swT);window.__swT=setTimeout(()=>{render();$('[data-fun="sw"]')?.focus()},500)}}else if(!(t.id==='f-ei'&&t.closest('#mplan')))return;const p=$('#funp');if(p)p.innerHTML=funTxt($('#mplan #f-ei')?.value)});
document.addEventListener('click',e=>{if(!e.target.closest('[data-funfill]'))return;const c=funCalc($('#mplan #f-ei')?.value),set=(k,v)=>{const i=$('#mplan #f-'+k);if(i){i.value=v;if(!RM)i.animate([{boxShadow:'0 0 0 3px var(--acc)'},{boxShadow:'0 0 0 0 transparent'}],{duration:900,easing:'ease-out'})}};
  set('te',c.T);set('et',c.An);set('be',c.B);toast('Termine, Analysen und Beratungen eingetragen. Mit „Monatsplan speichern“ übernehmen.')});
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset.urlaub)return;const id=gsp||wp,w=+t.dataset.urlaub;((S.urlaub||={})[id]||={})[w]=t.checked;if(!t.checked)delete S.urlaub[id][w];save();render();document.querySelector(`[data-urlaub="${w}"]`)?.focus()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-splitgo]');if(!b)return;const id=gsp||wp,m=b.dataset.splitgo,sp=splitMonth(id,m);if(!sp)return;
  const old=JSON.stringify(S.plan?.[id]||{}),fut=sp.out.filter(o=>o.w>=NOW);(S.plan||={})[id]||={};fut.forEach(o=>{const wer=S.plan[id][o.w]?.wer;S.plan[id][o.w]={...o.v,...(wer&&{wer})};if(E(id,o.w))E(id,o.w).pl=o.v.ei});save();render();
  toast(`${fut.length} ${fut.length===1?'Woche':'Wochen'} von ${first(P(id).name)} geplant${sp.out.length>fut.length?', vergangene Wochen bleiben unverändert':''}`,()=>{S.plan[id]=JSON.parse(old);save();render()})});
document.addEventListener('submit',e=>{const f=e.target;if(!f.dataset.ownadd)return;e.preventDefault();const t=f.elements.t.value.trim();if(!t)return;const w=f.dataset.ownadd;
  (S.own||=[]).unshift({id:uid(),by:me,t,d:TODAY,done:false});save();render();$('#own-'+w)?.focus();const li=document.querySelector('.own');if(li)pop(li,{from:'translateY(-6px)'})});
document.addEventListener('click',e=>{const b=e.target.closest('[data-owndone]');if(!b)return;const x=(S.own||[]).find(o=>o.id===b.dataset.owndone);if(!x)return;
  x.done=true;save();render();toast(`Erledigt: ${x.t}`,()=>{x.done=false;save();render()});
  if(!ownT().length&&!todos(mine()).length)celebrate($('.todo')||$('[data-wk="todo"]'),'Alles erledigt','Heute ist nichts mehr offen.')});
document.addEventListener('click',e=>{if(!e.target.closest('[data-gspend]'))return;const id=gsp;gsp=null;wp=id;render();scrollTo(0,0);toast('Gespräch beendet');$('#wp')?.focus()});
let menuFrom=null;
function menuOpen(){const m=$('#menu');menuFrom=document.activeElement;m.hidden=false;document.querySelectorAll('#menu .mi').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+cur));
  if(!RM){m.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});m.querySelector('.mbox').animate([{transform:'translateX(100%)'},{transform:'none'}],{duration:280,easing:EO})}
  (m.querySelector('.mi.on')||m.querySelector('.mi'))?.focus()}
function menuClose(back=true){const m=$('#menu');if(m.hidden)return;m.hidden=true;if(back)menuFrom?.focus?.()}
document.addEventListener('click',e=>{const t=e.target.closest('[data-act="menu"],[data-act="menu-close"],#menu .mi');if(!t){if(e.target.id==='menu')menuClose();return}
  if(t.dataset.act==='menu'){e.preventDefault();e.stopPropagation();menuOpen()}
  else if(t.dataset.act==='menu-close'){menuClose()}
  else{if(t.getAttribute('href')==='#')e.preventDefault();menuClose(false)}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#menu').hidden)menuClose()});
document.addEventListener('toggle',e=>{if(e.target.open&&e.target.querySelector?.('#trend'))requestAnimationFrame(drawTrend)},true);
function verdPanel(ps){
  const rs=ps.map(p=>[p,verdienst(p)]).filter(([,v])=>v).sort((a,b)=>a[1].pct-b[1].pct);
  if(!rs.length)return '';
  return `<section class="panel wide"><h2>Verdienstziel pro Monat</h2><div class="scroll"><table><thead><tr><th>Partner</th><th>Ziel</th><th>Folgeprov. ist (soll)</th><th>Fehlt</th><th>Einheiten nötig</th><th>Tempo abgerechnet</th><th>Hochrechnung</th></tr></thead><tbody>
  ${rs.map(([p,v])=>`<tr><td><button class="lnk" data-go="${esc(p.id)}">${esc(p.name)}</button></td><td>${euro(p.verd)}</td><td>${euro(p.folgeIst||0)} <span class="${v.folgeLuecke>0?'neg':'pos'}">(${euro(p.folgeSoll||0)})</span></td><td>${euro(v.rest)}</td><td><b>${v.mon??'·'}</b> / Monat<br><small>${v.wo??'·'} pro Woche</small></td><td>${v.tempo} / Monat</td><td class="${v.pct<100?'neg':'pos'}"><b>${v.pct}&nbsp;%</b><br><small>${euro(v.hoch)}</small></td></tr>`).join('')}
  </tbody></table></div><p class="note">Einheiten nötig = (Verdienstziel − Folgeprovision ist) ÷ (Grund- + Erfolgsprovision pro Einheit der Stufe). Tempo = Ø abgerechnete Einheiten der letzten 4 Wochen, auf den Monat hochgerechnet.</p></section>`;
}
function planPanel(ps){
  const rows=FUT.slice(0,4).map(w=>{const pl=ps.filter(p=>PL(p.id,w)),sum=pl.reduce((a,p)=>a+PL(p.id,w).ei,0),z=ps.reduce((a,p)=>a+zielE(p),0),pct=z?Math.min(100,Math.round(sum/z*100)):0;
    return `<li><button type="button" class="lnk" data-pw="${esc(w)}" style="width:100%"><span style="display:flex;justify-content:space-between;gap:10px"><span>${kw(w)}</span><small>${pl.length} von ${ps.length} geplant</small></span><span class="track" style="margin:6px 0 2px"><span class="fill" style="width:${esc(pct)}%"></span></span><small><b class="dot">${sum}</b> von ${z} Einheiten</small></button></li>`}).join('');
  const mrows=MON.slice(0,2).map(([m,n])=>{const pl=ps.filter(p=>MPL(p.id,m)),sum=pl.reduce((a,p)=>a+MPL(p.id,m).ei,0);return `<li><button type="button" class="lnk" data-pm2="${esc(m)}" style="width:100%;display:flex;justify-content:space-between;gap:10px"><span>${n}</span><small>${pl.length} von ${ps.length} · <b class="dot">${sum}</b> Einheiten</small></button></li>`}).join('');
  return `<section class="panel planbox"><h2>Planung nächste Wochen</h2><ul class="miss">${rows}</ul><h2 style="margin-top:16px">Monate</h2><ul class="miss">${mrows}</ul></section>`;
}
function drawTrend(){
  const s=$('#trend');if(!s)return;
  const ps=vis(),ws=WEEKS.filter(w=>w<NOW),v=ws.map(w=>sum(ps,w,'ei')),z=ps.reduce((a,p)=>a+zielE(p),0);
  const W=s.clientWidth,H=s.clientHeight,m={l:40,r:14,t:18,b:28},top=Math.max(z,...v)*1.15||1;
  const x=i=>m.l+i*(W-m.l-m.r)/(ws.length-1),y=n=>H-m.b-n/top*(H-m.t-m.b);
  const line=v.map((n,i)=>`${i?'L':'M'}${x(i)},${y(n)}`).join('');
  const tick=Math.ceil(top/3/50)*50;
  s.innerHTML=`<svg role="img" aria-label="Eingereichte Einheiten pro Woche"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.45"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></linearGradient></defs>
  ${[0,1,2].map(k=>`<line x1="${esc(m.l)}" x2="${esc(W-m.r)}" y1="${esc(y(k*tick))}" y2="${esc(y(k*tick))}" stroke="var(--line)"/><text x="${esc(m.l-6)}" y="${esc(y(k*tick)+4)}" text-anchor="end">${k*tick}</text>`).join('')}
  <path d="${esc(line)}L${esc(x(ws.length-1))},${esc(y(0))}L${esc(x(0))},${esc(y(0))}Z" fill="url(#g)"/><path d="${esc(line)}" fill="none" style="stroke:var(--acc)" stroke-width="3"/>
  <line x1="${esc(m.l)}" x2="${esc(W-m.r)}" y1="${esc(y(z))}" y2="${esc(y(z))}" stroke="var(--ink)" stroke-dasharray="5 4"/><text x="${esc(W-m.r)}" y="${esc(y(z)-6)}" text-anchor="end" style="fill:var(--ink)">Ziel ${z}</text>
  ${v.map((n,i)=>`<circle cx="${esc(x(i))}" cy="${esc(y(n))}" r="4" style="fill:var(--acc)"/>`).join('')}
  ${ws.map((w,i)=>(W<420&&i%2)?'':`<text x="${esc(x(i))}" y="${esc(H-8)}" text-anchor="${i===0?'start':i===ws.length-1?'end':'middle'}">${kw(w)}</text>`).join('')}
  <text x="${esc(x(ws.length-1))}" y="${esc(y(v.at(-1))-10)}" text-anchor="end" style="fill:var(--ink);font-weight:600">${v.at(-1)}</text></svg>`;
}

function detail(p){
  const fk=p.fk?PN(p.fk):null,can=isL();
  const hist=WEEKS.slice().reverse().map(w=>{const e=E(p.id,w);return `<tr><td>${kw(w)}</td>${FF().map(([k])=>`<td>${e?e[k]??'·':'·'}</td>`).join('')}</tr>`}).join('');
  const fkOpts=S.p.filter(x=>!desc(p.id).includes(x)).map(x=>[x.id,x.name]);
  return `<h2>${esc(p.name)}</h2>
  <dl class="facts"><div><dt>Stufe</dt><dd>${esc(stufe(p.stufe).name)}</dd></div><div><dt>Führungskraft</dt><dd>${fk?esc(fk.name):'Gruppenleitung'}</dd></div><div><dt>Dabei seit</dt><dd>${esc(p.seit??'·')}</dd></div><div><dt>Ziel pro Woche</dt><dd>${zielE(p)} Einheiten</dd></div></dl>
  ${(()=>{const w=E(p.id,NOW)?NOW:NOW-1,{pl,ist,pct}=pviOf(p.id,w);return `<div class="pvi"><span class="big ${pct>=100?'pos':''}">${pct==null?'·':pct+'&nbsp;%'}</span><span>Plan gegen Ist in ${kw(w)}<br><small class="mut">${ist?ist.ei||0:'·'} von ${pl?.ei??'·'} geplanten Einheiten</small></span><button type="button" class="btn" data-pvi="${esc(p.id)}" data-pviw="${esc(w)}">Wochenplan ansehen</button>${p.id!==me?`<button type="button" class="btn pri" data-gsp="${esc(p.id)}">Planungsgespräch</button>`:''}</div>`})()}
  ${can&&p.id!==me?mgmt(p):''}
  ${can?`<form id="edit" class="form" data-id="${esc(p.id)}">
    <div class="field"><label for="e-name">Name</label><input id="e-name" name="name" required value="${esc(p.name)}"></div>
    <div class="field"><label for="e-st">Karrierestufe</label><select id="e-st" name="stufe">${opts(S.st.map(s=>[s.id,s.name]),p.stufe)}</select></div>
    ${p.fk?`<div class="field"><label for="e-fk">Führungskraft</label><select id="e-fk" name="fk">${opts(fkOpts,p.fk)}</select></div>`:''}
    <div class="field"><label for="e-z">Eigenes Wochenziel (Einheiten)</label><input id="e-z" name="zielE" type="number" min="0" inputmode="numeric" placeholder="Stufe: ${esc(stufe(p.stufe).ziel)}" value="${esc(p.zielE??'')}"></div>
    <div><button class="btn pri">Speichern</button></div></form><hr>`:''}
  ${verdBox(p)}
  <h2>Letzte Wochen</h2><div class="scroll"><table><thead><tr><th>Woche</th>${FF().map(([k,t])=>`<th>${esc(SHORT[k]||t)}</th>`).join('')}</tr></thead><tbody>${hist}</tbody></table></div>`;
}
// Zugang des Partners über member-admin, jede Aktion erst nach Bestätigung im Panel
const ASK={reset:[p=>`Neues Startpasswort für ${esc(p.name)} erstellen? Das bisherige Passwort gilt dann nicht mehr.`,'Neues Passwort erstellen'],
  deactivate:[p=>`${esc(p.name)} deaktivieren? Die Anmeldung ist dann gesperrt, die Einträge bleiben erhalten.`,'Deaktivieren'],
  activate:[p=>`${esc(p.name)} wieder aktivieren? Die Anmeldung geht dann wieder.`,'Aktivieren']};
function mgmt(p){
  if(ask?.id===p.id)return `<div class="ask" role="group" aria-label="Bestätigen"><p>${ASK[ask.a][0](p)}</p><div class="tact"><button type="button" class="btn pri" data-mok>${ASK[ask.a][1]}</button><button type="button" class="btn" data-mno>Abbrechen</button></div></div>`;
  return `<div class="tact mgmt"><button type="button" class="btn" data-mask="reset" data-id="${esc(p.id)}">Neues Startpasswort</button><button type="button" class="btn ghost" data-mask="${p.aktiv?'deactivate':'activate'}" data-id="${esc(p.id)}">${p.aktiv?'Deaktivieren':'Aktivieren'}</button></div>`;
}
// Partner anlegen: in der Einrichtung (Schritt 3) und auf der Crew-Seite
function pForm(){
  if(!S.st.length)return '<p class="note">Leg zuerst unter Stufen und Provisionen eine Karrierestufe an.</p>';
  return `<form id="padd" class="form">
    <div class="field"><label for="pa-n">Name</label><input id="pa-n" name="name" required maxlength="100" autocomplete="off"></div>
    <div class="field"><label for="pa-m">E-Mail</label><input id="pa-m" name="email" type="email" required autocomplete="off" spellcheck="false"></div>
    <div class="field"><label for="pa-s">Karrierestufe</label><select id="pa-s" name="stufe">${opts(S.st.map(s=>[s.id,s.name]),S.st[0].id)}</select></div>
    <div class="field"><label for="pa-f">Führungskraft</label><select id="pa-f" name="fk">${opts(S.p.filter(x=>x.aktiv).map(x=>[x.id,x.name]),me)}</select></div>
    <p class="note neg span" id="pa-err" role="alert"></p>
    <div><button class="btn pri">Partner anlegen</button></div></form>
  <p class="note">Du bekommst ein Startpasswort, das du persönlich weitergibst. Beim ersten Login legt der Partner sein eigenes fest.</p>`;
}
function verdBox(p){
  const v=verdienst(p),s=stufe(p.stufe),can=isL()||p.id===me;
  const box=v?`<div class="calc"><p>Für ${euro(p.verd)} im Monat fehlen nach ${euro(p.folgeIst||0)} Folgeprovision${v.dif?` und ${euro(v.dif)} Differenzprovision aus dem Team`:''} noch ${euro(v.rest)}.</p>
    <p class="big">${v.mon==null?'Stufe hat keinen €-Wert pro Einheit':`${v.mon} Einheiten im Monat, ${v.wo} pro Woche`}</p>${v.dif?`<details class="difd"><summary>Differenzprovision aufgeschlüsselt: ${euro(v.dif)} im Monat</summary><div class="scroll"><table><thead><tr><th style="text-align:left">Partner</th><th>Stufe</th><th>Differenz €/Einheit</th><th>Einheiten im Monat</th><th>€ im Monat</th></tr></thead><tbody>${difList(p).map(d=>`<tr><td style="text-align:left">${esc(d.x.name)}</td><td>${esc(stufe(d.x.stufe).name)}</td><td>${d.r.toLocaleString('de-DE')}</td><td>${d.u}</td><td>${euro(d.eur)}</td></tr>`).join('')}</tbody></table></div><p class="note">Je Partner: dein Satz minus der höchste Satz zwischen dir und ihm. Einheiten geschätzt aus den abgerechneten Einheiten der letzten 4 Wochen.</p></details>`:''}
    <p>${v.e?`Bei ${euro(v.e)} pro Einheit (${euro(s.eur||0)} Grund- + ${euro(s.erf||0)} Erfolgsprovision, ${esc(s.name)}). `:''}Aktuelles Tempo: ${v.tempo} abgerechnete Einheiten im Monat, das ergibt hochgerechnet <b class="${v.pct<100?'neg':'pos'}">${euro(v.hoch)} (${v.pct}&nbsp;%)</b>.${v.folgeLuecke>0?` Folgeprovision liegt ${euro(v.folgeLuecke)} unter Soll.`:''}</p></div>`:'<p class="note" style="margin:0 0 14px">Noch kein Verdienstziel hinterlegt.</p>';
  return `<h2>Verdienstziel</h2>${box}
  ${can?`<form id="verd" class="form" data-id="${esc(p.id)}">
    <div class="field"><label for="v-z">Verdienstziel pro Monat (€)</label><input id="v-z" name="verd" type="number" min="0" step="50" inputmode="numeric" value="${esc(p.verd||'')}"></div>
    <div class="field"><label for="v-s">Folgeprovision soll pro Monat (€)</label><input id="v-s" name="folgeSoll" type="number" min="0" step="10" inputmode="numeric" value="${esc(p.folgeSoll||'')}"></div>
    <div class="field"><label for="v-i">Folgeprovision ist pro Monat (€)</label><input id="v-i" name="folgeIst" type="number" min="0" step="10" inputmode="numeric" value="${esc(p.folgeIst||'')}"></div>
    <div><button class="btn pri">Verdienst speichern</button></div></form>`:''}<hr>`;
}
function struktur(){
  const all=desc(me);if(!all.some(p=>p.id===sel))sel=me;
  const node=p=>`<li><button class="node ${p.id===sel?'on':''} ${p.aktiv?'':'off'}" data-sel="${esc(p.id)}"><b>${esc(p.name)}</b><span class="num">${E(p.id,wk)?.ei??'·'}</span><small>${esc(stufe(p.stufe).name)}${kids(p.id).length?`, Team ${desc(p.id).length-1}`:''}${p.aktiv?'':', inaktiv'}</small></button>${kids(p.id).length?`<ul>${kids(p.id).map(node).join('')}</ul>`:''}</li>`;
  return `<div class="head"><div><h1>Struktur und Karrierestufen</h1><p class="sub">${all.length} ${all.length===1?'Person':'Personen'}; Zahl rechts: eingereichte Einheiten in ${kw(wk)}</p></div>${wkOnly()}</div>
  ${isL()&&pwBox()?`<section class="panel pwp">${pwBox(true)}</section>`:''}
  <div class="cols2"><section class="panel"><ul class="tree">${node(P(me))}</ul>
  ${isL()?`<hr><h2>Partner anlegen</h2>${all.length<2?'<p class="note">Noch keine Partner in deiner Struktur. Leg deinen ersten Partner an.</p>':''}${padd?pForm():'<p><button type="button" class="btn pri" data-act="padd" aria-expanded="false">Partner anlegen</button></p>'}`:''}
  </section><section class="panel">${detail(P(sel))}</section></div>`;
}
function yearCal(){
  const card=([m,n])=>{const ws=weeksOf(m),mp=MPL(wp,m),cur=pmode==='monat'?m===wm:ws.includes(ww);
    return `<div class="mcard ${cur?'cur':''}"><button type="button" class="mh" data-pm2="${esc(m)}" aria-label="${esc(n)} planen"><span>${n}</span>${mp?`<span class="pill">${mp.ei} E</span>`:'<span class="pill off">offen</span>'}</button>
    <div class="wks">${ws.map(w=>{const past=w<NOW-2,edit=w<=NOW,x=edit?E(wp,w):PL(wp,w);return `<button type="button" class="wk ${x?'on':''} ${pmode==='woche'&&w===ww?'cur':''}" data-pw="${esc(w)}" ${past?'disabled':''} title="${kw(w)}${edit?(x?', erfasst':', erfassen'):(x?`, ${x.ei} Einheiten geplant`:', noch nicht geplant')}" aria-label="${esc(kw(w))}"><small>KW</small>${kw(w).slice(3).split('/')[0]}</button>`}).join('')}</div></div>`};
  return `<section class="panel wide ycal-panel"><details${innerWidth>700?' open':''}><summary><h2 style="display:inline">Kalender: ${MON[0][1]} bis ${MON.at(-1)[1]}</h2></summary><p class="note" style="margin:0 0 12px">Monat antippen für den Monatsplan, Kalenderwoche antippen für den Wochenplan. Gefüllt heißt: schon geplant oder erfasst.</p><div class="ycal">${MON.map(card).join('')}</div></details></section>`;
}
function posPanel(){
  return `<section class="panel wide posbox"><h2>Positionen für Planung und Erfassung</h2>
  <p class="note" style="margin:0 0 10px">Einheiten sind fest. Alle anderen Positionen kannst du umbenennen und sortieren, eigene anlegen und wieder entfernen. Änderungen gelten sofort für alle.</p>
  ${S.pos.map((x,i)=>`<div class="prow"><input aria-label="Name Position ${esc(i+1)}" data-pn="${esc(i)}" value="${esc(x.t)}"><button type="button" class="ico" data-pmv="${esc(i)},-1" aria-label="Nach oben" ${i?'':'disabled'}>↑</button><button type="button" class="ico" data-pmv="${esc(i)},1" aria-label="Nach unten" ${i<S.pos.length-1?'':'disabled'}>↓</button>${x.c?`<button type="button" class="btn ghost" data-prm="${esc(i)}">Entfernen</button>`:'<small>Standard</small>'}</div>`).join('')}
  <form id="addpos" class="inline" style="margin-top:14px"><div class="field" style="width:16em"><label for="np">Neue Position</label><input id="np" name="t" required maxlength="40" placeholder="z. B. Akquise-Gespräche"></div><button class="btn pri">Hinzufügen</button></form></section>`;
}

// Verschobenes zählt nicht als verfehlt: Messlatte = Plan minus verschoben
const VSK=['ei','te','be'],VSG={termin:'Termin verschoben',beratung:'Beratung ausgefallen',kunde:'Kunde unterschreibt später',sonst:'Anderer Grund'};
const effPl=C.effPl;
// Wer zu einer Zahl gehört: nur Verweise auf Leads (l:) und Namensliste (m:), nie der Name selbst
const WER=/^[lm]:[\w-]{1,80}$/;
const werLead=id=>S.l.find(l=>l.id===id&&!l.anon);
const werName=(o,r)=>{const id=r.slice(2),l=werLead(id);if(r[0]==='n')return id;return (r[0]==='l'?l&&lName(l).trim():(S.mm?.[o]||[]).find(c=>c.id===id)?.n)||'Kontakt gelöscht'};
// Alle wählbaren Kontakte von o als [Verweis, Name, Quelle]. „n:Name“ steht nur im Formular für einen neuen Namen und wird beim Speichern zum Verweis.
const werAll=o=>[...S.l.filter(l=>!l.anon&&(l.pt||l.owner)===o).map(l=>['l:'+l.id,lName(l).trim(),'Pipeline']),
  ...(S.mm?.[o]||[]).filter(c=>c.cat!=='ide'&&c.n&&!(c.pl&&werLead(c.pl))).map(c=>['m:'+c.id,c.n,'Namensliste'])].sort((a,b)=>a[1].localeCompare(b[1],'de'));
const werDl=o=>`<datalist id="wndl">${werAll(o).map(([,n,q])=>`<option value="${esc(n)}">${q}</option>`).join('')}</datalist>`;
const werChip=(o,k,r)=>`<button type="button" class="chip" data-wnx="${esc(k)}" aria-label="${esc(werName(o,r))} entfernen">${esc(werName(o,r))}${r[0]==='n'?'<small>neu</small>':''}<span aria-hidden="true">×</span><input type="hidden" name="w_${esc(k)}" value="${esc(r)}"></button>`;
// Namen direkt unter der Zahl. plan: eingeplante Namen, im Rückblick als Vorschlag zum Antippen
const werRow=(o,k,t,wer,plan)=>k==='ei'?'':`<div class="wnr"><div class="wnl" data-wnl="${esc(k)}">${(wer?.[k]||[]).map(r=>werChip(o,k,r)).join('')}</div>${(plan?.[k]||[]).filter(r=>!wer?.[k]?.includes(r)&&werName(o,r)!=='Kontakt gelöscht').map(r=>`<button type="button" class="chip wnp" data-wnp="${esc(k)}" data-r="${esc(r)}" aria-label="${esc(werName(o,r))} war geplant, dazu zählen"><span aria-hidden="true">+</span>${esc(werName(o,r))}</button>`).join('')}<input class="wni" data-wna="${esc(k)}" list="wndl" maxlength="200" placeholder="+ Name" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="Name zu ${esc(t)}"></div>`;
const pviOf=(id,w)=>C.pviOf(id,w,S);

function crewPanel(){const ps=vis();if(ps.length<2)return '';
  const cards=ps.map(p=>{const {pl,ist,pct}=pviOf(p.id,ww),rf=S.refl?.[p.id]?.[ww];
    return `<button type="button" class="${p.id===wp?'on':''}" data-pvi="${esc(p.id)}" aria-pressed="${esc(p.id===wp)}"><span class="t">${esc(p.name)}<span class="dif ${pct==null?'off':pct>=100?'pos':'neg'}">${pct==null?(ist?'ohne Plan':pl?'kein Ist':'offen'):pct+'&nbsp;%'}</span></span><small>${ist?ist.ei||0:'·'} von ${pl?.ei??'·'} Einheiten${rf?' · Rückblick da':''}</small><span class="track"><span class="fill" style="width:${esc(Math.min(100,pct||0))}%"></span></span></button>`}).join('');
  return `<section class="panel"><h2>Stand der Crew in ${kw(ww)}</h2><p class="note" style="margin-top:0">Tippe auf einen Partner, um seinen Plan gegen Ist zu sehen.</p><div class="crw">${cards}</div></section>`}
function vglView(p,pSel){
  const pl=PL(wp,ww)||(E(wp,ww)?.pl!=null?{ei:E(wp,ww).pl}:null),ist=E(wp,ww),nm=esc(first(p.name));
  const wOpts=[...WEEKS].reverse().map(w=>`<option value="${esc(w)}"${w===ww?' selected':''}>${w===NOW?`${kw(w)}, diese Woche`:`${kw(w)}`}</option>`).join('');
  const sel=`<div class="vglsel">${pSel}<div class="field"><label for="ww">Woche</label><select id="ww">${wOpts}</select></div></div>`;
  if(!ist)return sel+crewPanel()+`<section class="panel"><h2>Noch kein Ist-Stand für ${kw(ww)}</h2><p class="note">Trag zuerst ein, was wirklich passiert ist. Dann siehst du hier Plan gegen Ist.</p><button type="button" class="btn pri" data-wstep="ist">Ist eintragen</button></section>`;
  if(!pl)return sel+crewPanel()+`<section class="panel"><h2>Für ${kw(ww)} gab es keinen Plan</h2><p class="note">Ohne Plan kein Vergleich. Plan am besten am Montag machen, dann siehst du am Freitag, was wirklich passiert ist.</p><button type="button" class="btn pri" data-wstep="plan">Woche planen</button></section>`;
  const pct=pl.ei?Math.round((ist.ei||0)/pl.ei*100):null;
  const verdict=pct==null?'':ww===NOW&&pct<100?'Die Woche läuft noch. Stand heute, bis Freitag ist Zeit.':pct>=100?'Mehr geschafft als geplant. Stark.':pct>=85?'Knapp am Plan. Ein Termin mehr und es passt.':'Deutlich unter Plan. Was hat gefehlt?';
  const card=(k,t)=>{const a=pl[k],b=ist[k]??0;if(a==null||a===''&&a!==0)return `<div class="vgl"><div class="t">${esc(t)}<span class="dif off">nicht geplant</span></div><div class="n"><b>${b}</b><small>Ist</small></div></div>`;
    const d=b-a,mx=Math.max(a,b,1);return `<div class="vgl"><div class="t">${esc(t)}<span class="dif ${d>=0?'pos':'neg'}">${d>0?'+':d===0?'±':''}${d}</span></div><div class="n"><b>${b}</b><small>Ist von ${a} geplant</small></div><span class="track"><span class="fill" style="width:${esc(b/mx*100)}%"></span><span class="goal" style="left:${esc(a/mx*100)}%"></span></span></div>`};
  const rows=[...WEEKS].reverse().map(w=>{const x=PL(wp,w)||(E(wp,w)?.pl!=null?{ei:E(wp,w).pl}:null),y=E(wp,w),q=x?.ei&&y?Math.round((y.ei||0)/x.ei*100):null;
    return `<tr><td><button type="button" class="lnk" data-vw="${esc(w)}">${kw(w)}</button></td><td>${x?.ei??'·'}</td><td>${y?.ei??'·'}</td><td class="${q==null?'':q>=100?'pos':'neg'}">${q==null?'·':q+'&nbsp;%'}</td></tr>`}).join('');
  S.refl||={};const rf=S.refl[wp]?.[ww]||'';
  return sel+crewPanel()+`<section class="panel vglh"><div class="big ${pct>=100?'pos':''}">${pct==null?'·':pct+'&nbsp;%'}</div><div><h2 style="margin:0">${kw(ww)}: ${nm} hat ${ist.ei||0} von ${pl.ei} geplanten Einheiten eingereicht</h2><p>${verdict}</p></div></section>
  <section class="panel"><h2>Plan gegen Ist</h2><p class="legend"><span><i class="kf"></i>Ist</span><span><i class="kg"></i>Plan</span></p><div class="vgls">${PFF().map(([k,t])=>card(k,k==='ei'?'Einheiten eingereicht':t)).join('')}</div></section>
  <section class="panel"><h2>Was ist wirklich passiert?</h2><div class="field"><label for="refl">Kurzer Rückblick für dich und deine Führungskraft</label><textarea id="refl" data-refl placeholder="Was lief besser oder schlechter als gedacht? Was machst du nächste Woche anders?">${esc(rf)}</textarea></div></section>
  <section class="panel wide"><h2>Die letzten Wochen von ${nm}</h2><div class="scroll"><table><thead><tr><th>Woche</th><th>Einheiten geplant</th><th>Einheiten Ist</th><th>Erreicht</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
const OPEN=()=>'';
function gspBar(){if(!gsp)return '';const p=P(gsp);return `<div class="gspb" role="region" aria-label="Planungsgespräch"><div><small>Planungsgespräch</small><b>${esc(p.name)}</b></div><div class="acts"><div class="seg" role="group" aria-label="Planen"><button type="button" class="chip ${cur==='woche'?'on':''}" data-go2="woche" aria-pressed="${cur==='woche'}">Wochenplan</button><button type="button" class="chip ${cur==='umsatz'?'on':''}" data-go2="umsatz" aria-pressed="${cur==='umsatz'}">Verdienstziel und Monat</button></div><button type="button" class="btn" data-gspend>Gespräch beenden</button></div></div>`}
function wochenplan(){
  const ps=vis();if(gsp)wp=gsp;if(!ps.some(p=>p.id===wp))wp=me;
  const p=P(wp),lw=ww-1,FL=PFF(),lab=(k,t)=>k==='ei'?'Einheiten':t;
  const arrow=d=>`<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${esc(d)}"/></svg>`;
  const gStart=!gsp&&ps.length>1&&wp!==me?`<button type="button" class="btn pri" data-gsp="${esc(wp)}">Planungsgespräch mit ${esc(first(P(wp).name))}</button>`:'';
  const pSel=!gsp&&ps.length>1?`<label class="wsel" for="wp"><span class="sr">Partner</span><select id="wp">${opts(ps.map(x=>[x.id,x.id===me?'Mein Wochenplan':x.name]),wp)}</select></label>`:'';
  const nav=`<div class="wnav"><button type="button" class="ib" data-wb="-1" aria-label="Eine Woche zurück" ${ww<=WEEKS[1]?'disabled':''}>${arrow('M15 18l-6-6 6-6')}</button><b>${kw(lw)} und ${kw(ww)}</b><button type="button" class="ib" data-wb="1" aria-label="Eine Woche weiter" ${ww>=NOW+8?'disabled':''}>${arrow('M9 18l6-6-6-6')}</button></div>`;
  const pv=pviOf(wp,lw),pl=pv.pl||{},ist=pv.ist,can=lw<=NOW,np=FL.filter(([k])=>pl[k]!=null).length,done=ist?FL.filter(([k])=>pl[k]!=null&&(ist[k]||0)>=effPl(pl,ist,k)).length:0,vs=ist?.vs||{};
  const r1=FL.map(([k,t])=>{const a0=pl[k],a=effPl(pl,ist,k),b=ist?.[k],has=a!=null&&b!=null,ok=has&&b>=a,mv=vs[k]||0;
    return `<div class="wr"><span>${esc(lab(k,t))}</span><span class="pv">${a0??'·'}${mv?`<br><span class="vsn">−${mv} versch.</span>`:''}</span>${can?`<input type="number" min="0" max="99999" inputmode="numeric" name="${esc(k)}" value="${esc(b??'')}" placeholder="0" aria-label="${esc(lab(k,t))} Ist">`:'<span class="pv">·</span>'}<span class="st ${has?(ok?'pos':'neg'):''}" aria-label="${has?(ok?'umgesetzt':'nicht ganz'):''}">${has?(ok?'✓':b-a):''}</span></div>${can?werRow(wp,k,t,ist?.wer,pl.wer):''}`}).join('');
  const c1=`<section class="panel wcard"><div class="wch"><div><small>Rückblick</small><h2>${kw(lw)}${lw===NOW?' (läuft)':''}</h2></div>${pv.pct!=null?`<span class="wpct ${pv.pct>=100?'pos':'neg'}">${pv.pct}&nbsp;%</span>`:''}</div>
    <p class="note" style="margin:0">${!np?`Für ${kw(lw)} gab es keinen Plan. Trag trotzdem ein, was passiert ist.`:ist?`<b>${done} von ${np}</b> Zielen umgesetzt.${pv.vs?` ${pv.vs} Einheiten verschoben (${esc(VSG[vs.gr]||'verschoben')}), die zählen nicht als verfehlt.`:''}`:'Was ist wirklich passiert? Trag das Ist ein.'}</p>
    <form id="wi" class="wform"><div class="wr wh"><span></span><span>Plan</span><span>Ist</span><span></span></div>${r1}${can?`<details class="wvs"${vs.ei||vs.te||vs.be?' open':''}><summary><b>Verschoben, nicht verloren</b></summary><p>Termin verschoben, Beratung ausgefallen oder der Kunde unterschreibt später? Trag es hier ein. Es zählt nicht als verfehlt und wandert in die nächste Woche.</p><div class="vrow">${VSK.filter(k=>FL.some(([x])=>x===k)).map(k=>`<label>${esc(lab(k,FL.find(([x])=>x===k)[1]))}<input type="number" min="0" max="99999" inputmode="numeric" name="vs_${esc(k)}" value="${esc(vs[k]||'')}" placeholder="0"></label>`).join('')}</div><label>Grund<select name="vs_gr">${Object.entries(VSG).map(([k,v])=>`<option value="${esc(k)}"${vs.gr===k?' selected':''}>${v}</option>`).join('')}</select></label></details><button class="btn pri">Ist speichern</button>`:'<p class="note">Die Woche hat noch nicht angefangen.</p>'}</form></section>`;
  const nx=PL(wp,ww)||{},prev=E(wp,lw)||{};
  const r2=FL.map(([k,t])=>`<div class="wr w2"><span>${esc(lab(k,t))}</span><input type="number" min="0" max="99999" inputmode="numeric" name="${esc(k)}" value="${esc(nx[k]??'')}" placeholder="${prev[k]??(k==='ei'?zielE(p):0)}" aria-label="${esc(lab(k,t))} geplant"></div>${werRow(wp,k,t,nx.wer)}`).join('');
  const c2=`<section class="panel wcard"><div class="wch"><div><small>Plan</small><h2>${kw(ww)}${ww===NOW?' (läuft)':''}</h2></div><span class="wpct ${PL(wp,ww)?'pos':'neg'}">${PL(wp,ww)?'geplant':'offen'}</span></div>
    <p class="note" style="margin:0">${p.id===me?'Was nimmst du dir':'Was nimmt sich '+esc(first(p.name))} vor? Grau steht das Ist der Vorwoche.</p>${(()=>{const v=E(wp,lw)?.vs;if(!v||!(v.ei||v.te||v.be))return '';const parts=VSK.filter(k=>v[k]).map(k=>`${v[k]} ${k==='ei'?'Einheiten':k==='te'?(v[k]===1?'Termin':'Termine'):(v[k]===1?'Beratung':'Beratungen')}`);return `<p class="wcarry">Aus ${kw(lw)} verschoben: <b>${parts.join(', ')}</b>. Am besten gleich mit einplanen.</p>`})()}
    <form id="wpn" class="wform"><div class="wr w2 wh"><span></span><span>Plan</span></div>${r2}<button class="btn pri">Plan speichern</button></form></section>`;
  const crew=!gsp&&ps.length>1?`<section class="panel wide wcrew"><h2>Deine Crew</h2><p class="note" style="margin-top:0">${kw(lw)}: geplant und umgesetzt. Rechts, ob ${kw(ww)} schon geplant ist. Tippe auf einen Namen.</p><div class="scroll"><table><thead><tr><th style="text-align:left">Partner</th><th>Einheiten Plan → Ist</th><th>Erreicht</th><th>Ziele umgesetzt</th><th>${kw(ww)} geplant</th></tr></thead><tbody>${ps.map(x=>{const v=pviOf(x.id,lw),L=v.pl||{},n=FL.filter(([k])=>L[k]!=null).length,dn=v.ist?FL.filter(([k])=>L[k]!=null&&(v.ist[k]||0)>=effPl(L,v.ist,k)).length:0,nxt=PL(x.id,ww)?.ei;
    return `<tr class="${x.id===wp?'on':''}"><td style="text-align:left"><button type="button" class="lnk" data-wsel="${esc(x.id)}" aria-current="${esc(x.id===wp)}">${esc(x.name)}</button></td><td>${L.ei??'·'} → ${v.ist?.ei??'·'}</td><td class="${v.pct==null?'':v.pct>=100?'pos':'neg'}">${v.pct==null?'·':v.pct+'&nbsp;%'}${v.vs?`<br><span class="vsn">${v.vs} verschoben</span>`:''}</td><td>${n?dn+' von '+n:'·'}</td><td>${nxt!=null?nxt:'<span class="neg">offen</span>'}</td></tr>`}).join('')}</tbody></table></div></section>`:'';
  return gspBar()+`<div class="head"><div><h1>${gsp?'Wochenplan von '+esc(first(p.name)):'Wochenplan'}</h1><p class="sub">Kurz zurückschauen, dann die neue Woche planen. Unter jede Zahl kannst du Namen tippen${wp===me?', neue landen in deiner Namensliste':isL()?', neue landen in der Namensliste von '+esc(first(p.name)):''}.</p></div><div class="wtop">${pSel}${gStart}${nav}</div></div>
  ${Object.keys(S.plan?.[wp]||{}).length||Object.keys(S.e?.[wp]||{}).length?'':empty('Noch kein Plan. Leg deine erste Woche an.','<button type="button" class="btn pri" data-act="wfirst">Erste Woche planen</button>')}
  <div class="wp3">${c1}${c2}</div>${werDl(wp)}${crew}
  ${gsp?'':`<details class="panel wmore"${OPEN()}><summary>Mehr: Monatsplanung und Kalender${isL()?', Kennzahlen einstellen':''}</summary><p><a class="btn" href="#umsatz">Umsatzplanung öffnen</a></p>${yearCal()}${isL()?posPanel():''}</details>`}`;
}
// Monatsplan auf Wochen herunterbrechen: echte Arbeitstage (Bayern), Termine vorn, Einheiten hinten, aufgerundet



const splitMonth=(id,m)=>C.splitMonth(id,m,S);
function splitPanel(id,m){
  const sp=splitMonth(id,m),FL=PFF(),lab=(k,t)=>k==='ei'?'Einheiten':t;
  if(!sp)return `<section class="panel"><h2>Auf die Wochen verteilt</h2><p class="note">Erst den Monatsplan speichern, dann verteilt das CRM ihn auf die Wochen.</p></section>`;
  return `<section class="panel wide"><h2>Auf die Wochen verteilt</h2><div class="spltk"><span>Nach echten Arbeitstagen, Feiertage in Bayern abgezogen</span><span>Termine eher am Anfang, Einheiten und Beratungen zum Monatsende (Schwerpunkt ±${FUN().sw}&nbsp;%)</span><span>Immer aufgerundet</span></div>
  <div class="scroll"><table class="splt"><thead><tr><th>Woche</th><th>Arbeitstage</th><th>Urlaub</th>${FL.map(([k,t])=>`<th>${esc(lab(k,t))}</th>`).join('')}</tr></thead><tbody>${sp.out.map(o=>`<tr class="${o.d?'':'uw'}"><td>${kw(o.w)}</td><td>${o.d}</td><td><input type="checkbox" data-urlaub="${esc(o.w)}" ${S.urlaub?.[id]?.[o.w]?'checked':''} aria-label="Urlaub in ${esc(kw(o.w))}"></td>${FL.map(([k])=>`<td>${o.v[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="note">${sp.tot} Arbeitstage im Monat. Durch das Aufrunden kann die Summe der Wochen etwas über dem Monatsplan liegen, das ist Absicht.</p>
  <button type="button" class="btn pri" data-splitgo="${esc(m)}">In die Wochenpläne übernehmen</button></section>`;
}
// Trichter: je Stufe Faktor 3 (Termine → Analysen → Beratungen → Abschlüsse), Abschlüsse aus Einheiten
const FUN=()=>C.FUN(S);
const funCalc=ei=>C.funCalc(ei,FUN());
const funTxt=ei=>{const c=funCalc(ei);return `${+ei||0} Einheiten → <span>${c.A}</span> Abschlüsse → <span>${c.B}</span> Beratungen → <span>${c.An}</span> Analysen → <span>${c.T}</span> Termine vereinbaren`};
function funBox(ei){const f=FUN();return `<div class="span funl"><b>Aktivitäten aus den Einheiten rechnen</b><p class="note" style="margin:2px 0 10px">Faustregel: dreimal so viele Termine wie Analysen stattfinden, dreimal so viele Analysen wie Beratungen, dreimal so viele Beratungen wie Abschlüsse.</p>
  <div class="funr"><label>Einheiten pro Abschluss<input type="number" min="1" max="9999" inputmode="numeric" data-fun="epa" value="${esc(f.epa)}"${isL()?'':' disabled'}></label>${[["qb","Beratungen je Abschluss"],["qa","Analysen je Beratung"],["qt","Termine je Analyse"]].map(([k,t])=>`<label>${t}<input type="number" min="1" max="10" step="0.5" inputmode="decimal" data-fun="${esc(k)}" value="${esc(f[k])}"${isL()?'':' disabled'}></label>`).join("")}<label>Schwerpunkt Wochen in %<input type="number" min="0" max="90" step="5" inputmode="numeric" data-fun="sw" value="${esc(f.sw)}"${isL()?'':' disabled'}></label><button type="button" class="btn" data-funfill>In den Plan eintragen</button></div>
  <p class="funp" id="funp">${funTxt(ei)}</p></div>`}
function umsatz(){
  const pm=pmode;pmode='monat';let h=woche();const yc=yearCal(),pp=isL()?posPanel():'';pmode=pm;
  h=h.replace(/<div class="seg" role="group" aria-label="Zeitraum">[\s\S]*?<\/div>/,'').replace('<h1>Monat planen</h1>','<h1>Umsatzplanung</h1>');
  h=h.replace(yc,'');if(pp)h=h.replace(pp,'');
  h=h.replace('<section class="panel wide plantab">',splitPanel(gsp||wp,wm)+'<section class="panel wide plantab">');
  if(gsp)return gspBar()+h.replace('<h1>Umsatzplanung</h1>','<h1>Verdienstziel und Monat von '+esc(first(P(gsp).name))+'</h1>').replace('<section class="panel"><form id="mplan"','<section class="panel verdg">'+verdBox(P(gsp))+'</section><section class="panel"><form id="mplan"');
  return h+verdPanel(vis())+`<details class="panel wmore"${OPEN()}><summary>Mehr: Jahreskalender${pp?', Kennzahlen einstellen':''}</summary>${yc}${pp}</details>`;
}
function woche(){
  if(pmode!=='monat')return wochenplan();
  const ps=vis();if(!ps.some(p=>p.id===wp))wp=me;
  if(gsp)wp=gsp;
  const p=P(wp),pSel=!gsp&&ps.length>1?`<div class="field"><label for="wp">Für</label><select id="wp">${opts(ps.map(x=>[x.id,x.id===me?`${x.name} (ich)`:x.name]),wp)}</select></div>`:'';
  const seg=`<div class="seg" role="group" aria-label="Zeitraum"><button type="button" class="chip ${pmode==='woche'?'on':''}" data-pmode="woche" aria-pressed="${pmode==='woche'}">Woche</button><button type="button" class="chip ${pmode==='monat'?'on':''}" data-pmode="monat" aria-pressed="${pmode==='monat'}">Monat</button></div>`;
  const extra=isL()?posPanel():'';
  const num=(k,t,val)=>`<div class="field"><label for="f-${esc(k)}">${esc(t)}</label><input id="f-${esc(k)}" name="${esc(k)}" type="number" min="0" max="99999" inputmode="numeric" value="${esc(val??'')}" placeholder="0"></div>`;
  if(pmode==='monat'){
    const x=MPL(wp,wm)||{},v=verdienst(p),zm=v?.mon??Math.round(zielE(p)*WPM),zq=v?.mon!=null?`aus dem Verdienstziel von ${euro(p.verd)}`:'Wochenziel mal Wochen';
    const inW=m=>weeksOf(m).reduce((a,w)=>a+(PL(wp,w)?.ei??E(wp,w)?.pl??0),0);
    const rows=MON.map(([m,n])=>{const y=MPL(wp,m);return `<tr><td>${n}</td>${y?`<td><b class="dot">${y.ei}</b> / ${zm}</td>${PFF().slice(1).map(([k])=>`<td>${y[k]??'·'}</td>`).join('')}`:`<td colspan="${esc(PFF().length)}" style="text-align:left"><span class="neg">noch nicht geplant</span></td>`}<td>${weeksOf(m).length?inW(m):'·'}</td><td><button type="button" class="btn ghost" data-pm2="${esc(m)}">${y?'Ändern':'Planen'}</button></td></tr>`}).join('');
    return `<div class="head"><div><h1>Monat planen</h1><p class="sub">${esc(monName(wm))} für ${esc(first(p.name))}: Monatsziel <b class="dot">${zm}</b> Einheiten (${zq}).</p></div>${seg}</div>
    ${Object.keys(S.mplan?.[wp]||{}).length?'':empty('Noch kein Monatsplan. Plan deinen ersten Monat.','<button type="button" class="btn pri" data-act="mfirst">Ersten Monat planen</button>')}
    <section class="panel"><form id="mplan" class="form">${pSel}
      <div class="field"><label for="wm">Monat</label><select id="wm">${MON.map(([m,n])=>`<option value="${esc(m)}"${m===wm?' selected':''}>${n}${MPL(wp,m)?', geplant':''}</option>`).join('')}</select></div>
      ${PFF().map(([k,t])=>num(k,k==='ei'?'Einheiten geplant':t,x[k]??(k==='ei'?zm:''))).join('')}
      ${funBox(x.ei??zm)}<div class="span"><button class="btn pri">Monatsplan speichern</button></div></form>
      <p class="note">Vorgeschlagen ist das Monatsziel. Rechts in der Tabelle siehst du, wie viele Einheiten in den Wochenplänen des Monats schon verteilt sind.</p></section>
    ${yearCal()}
    <section class="panel wide plantab"><h2>Die nächsten Monate von ${esc(first(p.name))}</h2><div class="scroll"><table><thead><tr><th>Monat</th><th>Einheiten / Monatsziel</th>${PFF().slice(1).map(([,t])=>`<th>${esc(t)}</th>`).join('')}<th>In Wochen verteilt</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>${extra}`;
  }
  const st=ww>NOW?'plan':(wstep||'ist'),fut=st==='plan',e=fut?(PL(wp,ww)||{}):(E(wp,ww)||{}),pv=!fut&&!E(wp,ww)?PL(wp,ww):null;
  const stp=[['plan','Planen'],['ist','Ist eintragen'],['vgl','Plan gegen Ist']],done={plan:!!PL(wp,ww),ist:!!E(wp,ww),vgl:false};
  const steps=`<div class="steps" role="group" aria-label="Schritte für ${esc(kw(ww))}">${stp.map(([k,t],i)=>`<button type="button" class="${st===k?'on':done[k]?'done':''}" data-wstep="${esc(k)}" aria-pressed="${esc(st===k)}" ${k!=='plan'&&ww>NOW?'disabled':''}><i>${done[k]&&st!==k?'✓':i+1}</i>${t}</button>`).join('')}</div>`;
  if(st==='vgl')return `<div class="head"><div><h1>Plan gegen Ist</h1><p class="sub">Was war geplant, was ist wirklich passiert?</p></div>${seg}</div>${steps}${vglView(p,pSel)}`;
  const wOpts=`<optgroup label="Erfassen">${[NOW,NOW-1,NOW-2].map(w=>`<option value="${esc(w)}"${w===ww?' selected':''}>${w===NOW?`${kw(w)}, diese Woche`:`${kw(w)}`}</option>`).join('')}</optgroup>${MON.map(([m,n])=>{const ws=weeksOf(m).filter(w=>w>NOW);return ws.length?`<optgroup label="Planen: ${esc(n)}">${ws.map(w=>`<option value="${esc(w)}"${w===ww?' selected':''}>${kw(w)}${PL(wp,w)?', geplant':''}</option>`).join('')}</optgroup>`:''}).join('')}`;
  const fields=fut?PFF().map(([k,t])=>[k,k==='ei'?'Einheiten geplant':t]):FF();
  const tm=monthKey(fut?ww:NOW+1),tw=weeksOf(tm).filter(w=>w>NOW);
  const rows=tw.map(w=>{const x=PL(wp,w),z=zielE(p);return `<tr><td>${kw(w)}</td>${x?`<td><b class="dot">${x.ei}</b> / ${z}</td>${PFF().slice(1).map(([k])=>`<td>${x[k]??'·'}</td>`).join('')}`:`<td colspan="${esc(PFF().length)}" style="text-align:left"><span class="neg">noch nicht geplant</span></td>`}<td><button type="button" class="btn ghost" data-pw="${esc(w)}">${x?'Ändern':'Planen'}</button></td></tr>`}).join('');
  return `<div class="head"><div><h1>${fut?'Woche planen':'Woche erfassen'}</h1><p class="sub">${fut?`Was soll in ${kw(ww)} passieren? Ziel für ${esc(first(p.name))}: ${zielE(p)} Einheiten pro Woche.`:`Dauert eine Minute. Ziel für ${esc(first(p.name))}: ${zielE(p)} Einheiten pro Woche.`}</p></div>${seg}</div>${steps}
  <section class="panel"><form id="${fut?'plan':'week'}" class="form">${pSel}
    <div class="field"><label for="ww">Woche</label><select id="ww">${wOpts}</select></div>
    ${fields.map(([k,t])=>num(k,t,e[k]??(k==='pl'&&pv?pv.ei:''))).join('')}
    <div class="span"><button class="btn pri">${fut?'Plan speichern':'Woche speichern'}</button></div>
  </form>
  <p class="note">${fut?'Der Plan ist die Messlatte: Ist die Woche da, steht der geplante Wert schon im Feld „Einheiten geplant“.':'Einheiten: geplant = was diese Woche reingehen soll, eingereicht = beim Produktpartner eingereicht, abgerechnet = laut Provisionsabrechnung.'}${pv?` Für diese Woche gibt es einen Plan über ${pv.ei} Einheiten.`:''}</p></section>
  ${yearCal()}
  <section class="panel wide plantab"><h2>Wochen im ${esc(monName(tm))} von ${esc(first(p.name))}</h2><div class="scroll"><table><thead><tr><th>Woche</th><th>Einheiten / Ziel</th>${PFF().slice(1).map(([,t])=>`<th>${esc(t)}</th>`).join('')}<th></th></tr></thead><tbody>${rows}</tbody></table></div></section>${extra}`;
}
function kampagnen(){
  const ps=vis();
  const cards=S.k.length?S.k.map(k=>{
    const tot=Object.values(k.n).reduce((a,b)=>a+b,0);
    return `<article class="panel camp"><div class="ch"><h2>${esc(k.titel)}</h2><span class="when">${esc(k.zeit)}</span></div>
    <div class="prog"><span class="track"><span class="fill" style="width:${esc(Math.min(100,tot/(k.ziel||1)*100))}%"></span></span><span><b>${tot}</b> von ${k.ziel} Kunden angeschrieben</span></div>
    <details><summary>Mail-Vorlage ansehen</summary><p class="subj">Betreff: ${esc(k.betreff)}</p><pre class="mail">${esc(k.text)}</pre><button type="button" class="btn" data-copy="${esc(k.id)}">Betreff und Text kopieren</button></details>
    <div class="chips">${ps.map(p=>`<span>${esc(first(p.name))} <b>${k.n[p.id]||0}</b></span>`).join('')}</div>
    <form class="inline" data-log="${esc(k.id)}"><div class="field"><label for="n-${esc(k.id)}">Heute angeschrieben</label><input id="n-${esc(k.id)}" type="number" min="1" max="500" inputmode="numeric" required></div><button class="btn pri">Eintragen</button><span>Du bisher: ${k.n[me]||0}</span></form>
    ${isL()?`<div><button type="button" class="btn ghost" data-del="${esc(k.id)}">Kampagne beenden</button></div>`:''}</article>`}).join(''):'<section class="panel"><p class="note">Gerade läuft keine Kampagne.</p></section>';
  const g=isL()?`<section class="panel"><h2>Neue Kampagne</h2><form id="gen" class="form">
    <div class="field span"><label for="g-t">Thema</label><input id="g-t" name="thema" required placeholder="z. B. bAV für Angestellte" value="${esc(draft?.thema||'')}"></div>
    <div class="field"><label for="g-a">Anlass</label><select id="g-a" name="anlass">${opts([['jahresende','Jahresende'],['neujahr','Neues Jahr'],['check','Bestandskunden-Check']],draft?.anlass)}</select></div>
    <div class="field"><label for="g-d">Anrede</label><select id="g-d" name="du">${opts([['sie','Sie'],['du','Du']],draft?.du?'du':'sie')}</select></div>
    <div class="span"><button class="btn pri">Vorlage erstellen</button></div></form>
    ${draft?`<hr><form id="start" class="form">
      <div class="field span"><label for="s-ti">Titel</label><input id="s-ti" name="titel" required value="${esc(draft.thema)}"></div>
      <div class="field"><label for="s-z">Zeitraum</label><input id="s-z" name="zeit" required value="${esc(draft.zeit||'bis 31. Januar')}"></div>
      <div class="field"><label for="s-n">Ziel: Kunden anschreiben</label><input id="s-n" name="ziel" type="number" min="1" inputmode="numeric" required value="100"></div>
      <div class="field span"><label for="s-b">Betreff</label><input id="s-b" name="betreff" required value="${esc(draft.betreff)}"></div>
      <div class="field span"><label for="s-x">Text</label><textarea id="s-x" name="text" required>${esc(draft.text)}</textarea></div>
      <div class="span"><button class="btn pri">Kampagne starten</button></div></form>`:''}
    <p class="note">Der Text kommt aus festen Bausteinen. Prüfen, anpassen, starten.</p></section>`:'';
  return `<div class="head"><div><h1>Kampagnen</h1><p class="sub">Partner versenden selbst aus ihrem Postfach, nur an Kunden mit Werbe-Einwilligung. Kundendaten bleiben außerhalb des CRM.</p></div></div>
  ${isL()?`<div class="cols"><div>${cards}</div>${g}</div>`:cards}`;
}
const LQ={meta:'Meta-Anzeigen',google:'Google-Anzeigen',web:'Website (Google)',maps:'Google Maps',insta:'Instagram organisch',empf:'Empfehlung',nl:'Namensliste',koop:'Kooperation (QR-Flyer)'};
const PAID=['meta','google'];
const PST=[['anfrage','Anfrage'],['vorqualifiziert','Vorqualifiziert'],['termin','Termin gebucht'],['beratung','Beratung erfolgt'],['entscheidung','In Entscheidung'],['gewonnen','Gewonnen'],['verloren','Verloren'],['nerreicht','Nicht erreicht'],['noshow','Nicht erschienen']];
const PSN=Object.fromEntries(PST),NXT={anfrage:'vorqualifiziert',vorqualifiziert:'termin',termin:'beratung',beratung:'entscheidung',entscheidung:'gewonnen'};
const myLeads=()=>isL()?S.l:S.l.filter(l=>vis().some(p=>p.id===l.pt));
const mine=()=>myLeads().filter(l=>isL()?!l.pt||l.pt===me:l.pt===me);
const slug=p=>first(p.name).toLowerCase().normalize('NFD').replace(/[^a-z]/g,'');
const lName=l=>l.anon?'Übergebener Kunde':`${l.vn} ${l.nn}`;
const lOpen=l=>!l.anon&&!['gewonnen','verloren'].includes(l.st);
// ein = Tag der bestätigten Einwilligung (Double-Opt-in). Ohne ein ist nichts hinterlegt, dann sagt auch telOk nichts aus
const lNoTel=l=>!!l.ein&&!l.telOk;
const reached=(l,st)=>l.hist.some(h=>(PO[h.st]??-1)>=PO[st]);
const dShort=s=>{const d=new Date(s+'T00:00Z');return `${d.getUTCDate()}.${d.getUTCMonth()+1}.`};
const pillC=st=>st==='gewonnen'?'won':['verloren','nerreicht','noshow'].includes(st)?'off':'';
let pf='offen',psel=null,rp='4w',rcView=false,rcName='',azBusy=0,azc={a:[]};

// Heute zu tun: Regeln wie im Konzept. Reaktivierung nach 3, 14, 30 und 90 Tagen.
// Eigene Aufgaben in „Heute zu tun“
const ownT=()=>(S.own||[]).filter(x=>x.by===me&&!x.done);
function ownBlock(w){const o=ownT();return `<form class="ownf" data-ownadd="${esc(w)}"><input id="own-${esc(w)}" name="t" maxlength="100" placeholder="Eigene Aufgabe eintragen" aria-label="Eigene Aufgabe eintragen" autocomplete="off"><button class="btn">Dazu</button></form>${o.length?`<ul class="chk">${o.map(x=>`<li class="own"><button type="button" data-owndone="${esc(x.id)}" aria-label="${esc(x.t)} erledigt"><i class="o" aria-hidden="true"></i><span><b>${esc(x.t)}</b><small>Eigene Aufgabe${x.d!==TODAY?' seit '+dShort(x.d):''}</small></span></button></li>`).join('')}</ul>`:''}`}
function todos(ls){
  const out=[],RE=[3,14,30,90],sig=`\n\nFreundliche Grüße\n${P(me)?.name||''}`;
  for(const l of ls){
    if(l.anon||l.ack===TODAY)continue;
    const c=l.hist.at(-1),ref=l.ack&&l.ack>c.d?l.ack:c.d,ag=dDiff(ref,TODAY),T=(k,t,hot,m)=>out.push({l,k,t,hot,m:m&&`Guten Tag ${l.vn} ${l.nn},\n\n${m}${sig}`});
    const tage=`${ag} ${ag===1?'Tag':'Tagen'}`;
    if(l.st==='anfrage'){if(!l.pt)T('Zuteilen','Neue Anfrage, noch keinem Partner zugeteilt',ag>=1);else if(l.q==='nl'&&!l.ein)T('Erstkontakt','Aus der Namensliste, noch ohne Einwilligung',ag>=1);else T('Erstkontakt',ag?`Seit ${tage} offen, am besten innerhalb von 24 Stunden melden`:'Heute eingegangen, am besten sofort melden',ag>=1,`vielen Dank für Ihre Anfrage zum Thema ${l.anl}. Wann passt Ihnen ein kurzes Telefonat von 10 Minuten? Ich richte mich gern nach Ihnen.`)}
    else if(l.st==='vorqualifiziert'&&ag>=1)T('Termin vereinbaren',`Seit ${tage} vorqualifiziert, noch ohne Termin`,ag>=3,`danke für Ihre Antworten. Ich hätte zwei Zeiten für ein Gespräch: [Zeit 1] oder [Zeit 2]. Was passt Ihnen besser?`);
    else if(l.st==='termin'&&l.td){const dd=dDiff(TODAY,l.td);
      if(dd===0||dd===1)T('Terminerinnerung',`Termin ${dd?'morgen':'heute'}, ${hm(l.ts)} Uhr`,false,`ich freue mich auf unseren Termin ${dd?'morgen':'heute'} um ${hm(l.ts)} Uhr. Falls etwas dazwischenkommt, geben Sie mir einfach kurz Bescheid.`);
      else if(dd<0)T('Ergebnis eintragen',`Termin war am ${dShort(l.td)}: hat er stattgefunden?`,true)}
    else if(l.st==='beratung'&&ag>=2)T('Nachfassen',`Beratung vor ${tage}, Vorschlag besprechen`,ag>=5,`wie gefällt Ihnen der Vorschlag aus unserem Gespräch? Sind noch Fragen offen? Ich nehme mir gern noch einmal Zeit.`);
    else if(l.st==='entscheidung'&&ag>=3)T('Nachfassen',`Seit ${tage} in Entscheidung`,ag>=7,`ich wollte kurz nachhören, ob Sie sich schon entscheiden konnten. Gibt es noch etwas, das ich Ihnen erklären darf?`);
    else if(l.st==='noshow')T('Nicht erschienen','Freundlich nachfragen und neuen Termin anbieten',true,`schade, dass es mit unserem Termin nicht geklappt hat. Kein Problem, so etwas passiert. Wann passt es Ihnen besser?`);
    else if((l.st==='nerreicht'&&(l.nf||0)<4&&ag>=RE[l.nf||0])||(l.st==='verloren'&&ag>=90))T(`Reaktivierung ${Math.min(4,(l.nf||0)+1)} von 4`,`Seit ${tage} ${l.st==='verloren'?'abgeschlossen ohne Abschluss':'nicht erreicht'}`,false,`ich habe Sie leider nicht erreicht. Ist das Thema ${l.anl} für Sie noch aktuell? Ein kurzes Ja oder Nein per Mail reicht mir völlig.`);
  }
  return out.sort((a,b)=>b.hot-a.hot);
}
function pSet(l,st){
  const old={st:l.st,hist:[...l.hist],td:l.td,ts:l.ts,ack:l.ack};
  l.st=st;l.hist.push({st,d:TODAY});l.ack=null;
  if(st==='termin'&&!(l.td>=TODAY)){l.td=dAdd(TODAY,2);l.ts=1080}
  psel=l.id;save();render();
  if(st==='gewonnen'&&old.st!=='gewonnen')celebrate($('.pdet')||$('.dvag'),'Gewonnen',null);
  toast(st==='gewonnen'?`${lName(l)} gewonnen. Jetzt an die DVAG übergeben?`:`${lName(l)}: ${PSN[st]}`,()=>{Object.assign(l,old);save();render()});
}
const HUB=PILOT?{leads:'Pipeline',mindmap:'Namensliste'}:{leads:'Pipeline',mindmap:'Namensliste',anfragen:'Anfragesystem',report:'Report',kampagnen:'Kampagnen'},NAVHUB={mindmap:'leads',anfragen:'leads',report:'leads',kampagnen:'leads'};
const H=f=>()=>`<div class="seg htabs" role="navigation" aria-label="Kundengewinnung">${Object.entries(HUB).map(([k,n])=>`<button type="button" class="chip${cur===k?' on':''}" data-go2="${esc(k)}"${cur===k?' aria-current="page"':''}>${n}</button>`).join('')}</div>`+f();

function leads(){
  const ls=myLeads(),open=ls.filter(lOpen),td=todos(mine()),team=isL()?todos(ls).length-td.length:0;
  const ARC=['verloren','nerreicht','noshow'],cnt=k=>k==='offen'?open.length:k==='alle'?ls.length:k==='archiv'?ls.filter(l=>ARC.includes(l.st)).length:ls.filter(l=>l.st===k).length;
  const list=ls.filter(l=>pf==='offen'?lOpen(l):pf==='archiv'?ARC.includes(l.st):pf==='alle'||l.st===pf).sort((a,b)=>b.hist.at(-1).d.localeCompare(a.hist.at(-1).d));
  const t=ls.filter(l=>reached(l,'termin')).length,q=ls.length?Math.round(t/ls.length*100):0;
  const x=psel&&ls.find(l=>l.id===psel),nx=x&&NXT[x.st];
  const det=x?`<section class="panel pdet"><div class="ch"><h2>${esc(lName(x))}</h2><span class="pill ${esc(pillC(x.st))}">${PSN[x.st]}</span></div>
    <p>${esc(x.anl)} · ${esc(LQ[x.q]||x.q)} · seit ${dShort(x.hist[0].d)}${x.pt?` · ${esc(P(x.pt)?.name||'')}`:''}</p>
    ${x.anon?`<p class="note">${x.anon===true?'Die Kontaktdaten wurden nach Ablauf der Frist automatisch gelöscht':`Am ${dShort(x.anon)} an die DVAG übergeben. Kontaktdaten sind hier gelöscht`}, die Zahlen bleiben für den Report.</p>`
    :`<p>${[lNoTel(x)?'Telefon nicht erlaubt':x.tel?`<a href="tel:${esc(x.tel.replace(/\s/g,''))}">${esc(x.tel)}</a>`:'Keine Telefonnummer',x.mail&&`<a href="mailto:${esc(x.mail)}">${esc(x.mail)}</a>`,x.plz&&'PLZ '+esc(x.plz)].filter(Boolean).join(' · ')}</p>
    <p class="note">${x.ein?`Einwilligung per E-Mail bestätigt am ${dShort(x.ein)} (Double-Opt-in)${x.telOk?', Telefon erlaubt':', nur E-Mail'}.`:'Keine Einwilligung hinterlegt. Hol dir erst das Einverständnis, bevor du per Telefon, Nachricht oder E-Mail wirbst.'}</p>${x.nt?`<p class="note">${esc(x.nt)}</p>`:''}
    ${x.st==='termin'&&x.td?`<p><b>Termin:</b> ${dLbl(x.td)}, ${hm(x.ts)} Uhr</p>`:''}
    <div class="tact">${nx?`<button type="button" class="btn pri" data-pst="${esc(x.id)},${esc(nx)}">Weiter: ${PSN[nx]}</button>`:''}${x.st==='termin'?`<button type="button" class="btn" data-pst="${esc(x.id)},noshow">Nicht erschienen</button>`:''}<label class="sr" for="pss">Phase</label><select id="pss" class="pss" data-pss="${esc(x.id)}">${opts(PST,x.st)}</select></div>
    ${isL()?`<div class="field" style="margin-top:12px;max-width:18em"><label for="plp">Partner</label><select id="plp" data-lp="${esc(x.id)}">${opts([['','nicht zugeteilt'],...S.p.filter(p=>p.aktiv).map(p=>[p.id,p.name])],x.pt||'')}</select></div>`:''}
    ${x.st==='gewonnen'?`<div class="dvag"><b>An die DVAG übergeben?</b><p>Ab jetzt betreut die Gesellschaft den Kunden in ihrem System. Kontaktdaten und Notizen werden hier gelöscht, Quelle, Phasen und Zahlen bleiben für den Report.</p><button type="button" class="btn pri" data-panon="${esc(x.id)}">Übergeben und Daten löschen</button></div>`:''}`}
    ${x.anon?'':`<div class="pnotes"><h3 class="azh" style="margin-top:0">Notizen${x.no?.length?` <small>${x.no.length}</small>`:''}</h3>
      ${(x.no||[]).slice().reverse().map(n=>`<div class="pn"><p>${esc(n.x)}</p><small>${esc(tNm(n.by))} · ${dShort(n.d)}, ${esc(n.t)} Uhr</small>${n.by===me?`<button type="button" class="lnk" data-pndel="${esc(x.id)},${esc(n.id)}">Löschen</button>`:''}</div>`).join('')}
      <form id="pnf" data-id="${esc(x.id)}"><label class="sr" for="pn-x">Neue Notiz</label><textarea id="pn-x" name="x" rows="2" maxlength="500" required placeholder="Was wurde besprochen? Was ist der nächste Schritt?"></textarea><div class="tact"><button class="btn">Notiz speichern</button><small>Strg + Enter speichert</small></div></form>
      <p class="note">Keine Gesundheitsdaten oder Vertragsnummern. Bei der Übergabe an die DVAG werden die Notizen mit gelöscht.</p></div>`}
    <ol class="phist" aria-label="Verlauf">${x.hist.map(h=>`<li>${PSN[h.st]}<small>${dShort(h.d)}</small></li>`).join('')}</ol></section>`:'';
  const row=l=>`<button type="button" class="prow2${psel===l.id?' on':''}" data-psel="${esc(l.id)}" aria-expanded="${esc(psel===l.id)}"><span><b>${esc(lName(l))}</b><small>${esc(l.anl)} · ${esc(LQ[l.q]||l.q)} · ${dShort(l.hist[0].d)}${l.no?.length?` · ${l.no.length} ${l.no.length===1?'Notiz':'Notizen'}`:''}</small></span><span class="pill ${esc(pillC(l.st))}">${PSN[l.st]}</span><small>${l.pt?esc(first(P(l.pt)?.name||'')):'offen'}</small></button>`;
  const tdo=td.map(o=>`<li class="${o.hot?'hot':''}"><span class="k">${o.k}</span><div><b>${esc(o.l.vn+' '+o.l.nn)}</b> <small>${esc(o.l.anl)}</small><br><small>${esc(o.t)}${o.m&&lNoTel(o.l)?' · nur E-Mail erlaubt':''}</small>${o.l.no?.length?`<small class="plast">Notiz: ${esc(o.l.no.at(-1).x)}</small>`:''}</div><div class="tact"><button type="button" class="btn" data-psel="${esc(o.l.id)}">Öffnen</button>${o.m?`<button type="button" class="btn" data-tmsg="${esc(o.l.id)}">Text kopieren</button>`:''}<button type="button" class="btn ghost" data-tdo="${esc(o.l.id)}">Erledigt</button></div></li>`).join('');
  return `<div class="head"><div><h1>${open.length} offene Leads</h1><p class="sub">${td.length+ownT().length} heute zu tun · ${q}&nbsp;% der Leads bekommen einen Termin · ${cnt('gewonnen')} gewonnen</p></div></div>
  ${ls.length?'':empty('Noch keine Leads. Hol dir den ersten aus deiner Namensliste.','<button type="button" class="btn pri" data-go2="mindmap">Zur Namensliste</button>')}
  <div class="cols tpage"><div>${det}<section class="panel ptab${det?' wide':''}"><h2>Pipeline</h2><div class="pbar" role="group" aria-label="Phase filtern">${[['offen','Offen'],...PST.filter(([k])=>!ARC.includes(k)&&(cnt(k)||pf===k)),['archiv','Archiv'],['alle','Alle']].map(([k,n])=>`<button type="button" class="chip${pf===k?' on':''}" data-pf="${esc(k)}" aria-pressed="${esc(pf===k)}">${n}<b>${cnt(k)}</b></button>`).join('')}</div>
    ${list.length?`<div class="plist">${list.map(row).join('')}</div>`:'<p class="note">In dieser Phase gerade niemand.</p>'}
    <p class="note">Wirb nur bei Personen, die eingewilligt haben. Verloren, nicht erreicht und nicht erschienen werden nach 6 Monaten gelöscht, offene nach 6 Monaten ohne neue Phase, Notiz, Termin oder Erledigt-Haken, gewonnene direkt nach der Übergabe.</p></section></div>
  <aside><section class="panel todo"><h2>Heute zu tun</h2>${ownBlock('l')}${td.length?`<ul class="tlist">${tdo}</ul>`:(ownT().length?'':'<p class="note">Alles erledigt. Stark.</p>')}${team>0?`<p class="note">Dazu ${team} Aufgaben bei deinen Partnern. Die sehen sie in ihrer Ansicht.</p>`:''}</section>
  ${PILOT?'':`<details class="panel wmore"><summary>${isL()?'Empfehlungslinks':'Dein Empfehlungslink'}</summary><ul class="links miss">${(isL()?S.p.filter(p=>p.aktiv):[P(me)]).map(p=>`<li><span>${esc(p.name)}<br><code>rocketcrew.de/beratung/?von=${slug(p)}</code></span><button type="button" class="btn" data-link="${esc(slug(p))}">Kopieren</button></li>`).join('')}</ul></details>`}</aside></div>`;
}

// Freitagsreport: Funnel je Quelle, Werbekosten je Anfrage, Termin und Kunde
function report(){
  const P4=[NOW-3,NOW-2,NOW-1,NOW],ws=rp==='kw'?[NOW]:rp==='4w'?P4:null,lbl=rp==='kw'?`${kw(NOW)}`:rp==='4w'?`${kw(NOW-3)} bis ${NOW}`:'Gesamt';
  const ls=myLeads().filter(l=>!ws||ws.includes(isoW(l.hist[0].d)));
  const ad=q=>Object.entries(S.ads[q]||{}).reduce((a,[w,v])=>a+(!ws||ws.includes(+w)?+v||0:0),0);
  const fn=a=>({n:a.length,t:a.filter(l=>reached(l,'termin')).length,b:a.filter(l=>reached(l,'beratung')).length,g:a.filter(l=>l.st==='gewonnen').length});
  const pq=(a,b)=>b?Math.round(a/b*100)+'&nbsp;%':'·',je=(k,n)=>n?euro(k/n):'·',L=isL();
  const src=Object.keys(LQ).map(q=>({q,...fn(ls.filter(l=>l.q===q)),k:PAID.includes(q)?ad(q):null})).filter(r=>r.n||r.k);
  const all=fn(ls),paid=fn(ls.filter(l=>PAID.includes(l.q))),kk=PAID.reduce((a,q)=>a+ad(q),0);
  const tr=r=>`<tr><td style="text-align:left">${esc(LQ[r.q])}</td><td>${r.n}</td><td>${r.t}</td><td>${pq(r.t,r.n)}</td><td>${r.g}</td>${L?(r.k==null?'<td colspan="3" class="free">kostenlos</td>':`<td>${euro(r.k)}</td><td>${je(r.k,r.t)}</td><td>${je(r.k,r.g)}</td>`):''}</tr>`;
  const bar=(n,v)=>`<div><span>${n}</span><i style="width:${esc(all.n?Math.max(2,v/all.n*100):0)}%"></i><b>${v}</b></div>`;
  return `<div class="head"><div><h1>Freitagsreport ${lbl}</h1><p class="sub">Was hat welche Quelle gebracht und was hat es gekostet.</p></div><div class="persel"><div class="seg" role="group" aria-label="Zeitraum">${[['kw','Diese Woche'],['4w','4 Wochen'],['alle','Gesamt']].map(([k,n])=>`<button type="button" class="chip${rp===k?' on':''}" data-rp="${esc(k)}" aria-pressed="${esc(rp===k)}">${n}</button>`).join('')}</div><button type="button" class="btn" data-act="repcopy">Report kopieren</button></div></div>
  <div class="kpis"><div class="kpi"><span>Anfragen</span><b>${all.n}</b></div><div class="kpi"><span>Termine</span><b>${all.t}</b><small>${pq(all.t,all.n)} der Anfragen</small></div><div class="kpi"><span>Abschlüsse</span><b>${all.g}</b></div>${L?`<div class="kpi"><span>Werbung je Kunde</span><b>${je(kk,paid.g)}</b><small>${euro(kk)} für Anzeigen</small></div>`:''}</div>
  <div class="cols"><section class="panel rep"><h2>Je Quelle</h2><div class="scroll"><table><thead><tr><th style="text-align:left">Quelle</th><th>Anfragen</th><th>Termine</th><th>Quote</th><th>Abschlüsse</th>${L?'<th>Werbung</th><th>je Termin</th><th>je Kunde</th>':''}</tr></thead><tbody>${src.map(tr).join('')||'<tr><td colspan="8" style="text-align:left">Keine Anfragen in diesem Zeitraum.</td></tr>'}</tbody></table></div>
    <p class="note">Termin zählt, sobald einer gebucht war, auch wenn der Interessent nicht erschienen ist.${L?'':' Werbekosten sieht die Gruppenleitung.'}</p></section>
  <aside><section class="panel"><h2>Vom Klick zum Kunden</h2><div class="fun">${bar('Anfragen',all.n)}${bar('Termine',all.t)}${bar('Beratungen',all.b)}${bar('Abschlüsse',all.g)}</div><p class="note">${pq(all.g,all.n)} der Anfragen werden Kunden.</p></section>
  ${L?`<section class="panel wide"><h2>Werbekosten eintragen</h2><div class="scroll"><table class="adin"><thead><tr><th style="text-align:left">Kanal</th>${P4.map(w=>`<th>${kw(w)}</th>`).join('')}</tr></thead><tbody>${PAID.map(q=>`<tr><td style="text-align:left">${q==='meta'?'Meta':'Google'}</td>${P4.map(w=>`<td><input type="number" min="0" step="10" inputmode="numeric" aria-label="${esc(LQ[q])} ${esc(kw(w))}" data-ad="${esc(q)},${esc(w)}" value="${esc(S.ads[q]?.[w]??'')}"></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Euro pro Woche, wie im Werbeanzeigenmanager.</p></section>`:''}</aside></div>`;
}
function repText(){
  const t=$('#app'),k=[...t.querySelectorAll('.kpi')].map(x=>`${x.querySelector('span').textContent}: ${x.querySelector('b').textContent}`).join('\n');
  const rows=[...t.querySelectorAll('.rep tbody tr')].map(r=>[...r.children].map(c=>c.textContent.replace(/\u00a0/g,' ')).join(' | ')).join('\n');
  return `${t.querySelector('h1').textContent}\n\n${k}\n\nQuelle | Anfragen | Termine | Quote | Abschlüsse${isL()?' | Werbung | je Termin | je Kunde':''}\n${rows}`;
}

// Anfragesystem in 5 Schritten, angelehnt an die Agentur-Fallstudie: Zielgruppe, Botschaft, Einstieg, Anzeige und Seite, Vorqualifizierung mit Buchung
const ZG={
  zahn:{n:'Zahnarztpraxen',w:'Praxisinhaber mit Team ab 5 Mitarbeitern',prod:'BKV',anl:'BKV',
    msg:['Gute Helferinnen sind schwer zu finden. Eine betriebliche Krankenversicherung hilft, sie zu halten.','Zahnersatz, Brille, Vorsorge: ein Extra, das Ihr Praxisteam jeden Monat merkt.','Wie Praxen in der Region ihr Team ohne Gehaltsrunde binden: 15 Minuten, die sich lohnen.'],
    lm:['Online-Check: Passt eine BKV zu Ihrer Praxis? 3 Fragen, 1 Minute','Checkliste: 7 Extras, die Praxisteams wirklich nutzen','15 Minuten Kurzberatung am Telefon'],
    q:[['Wie viele Mitarbeiter hat Ihre Praxis?',['unter 5','5 bis 15','mehr als 15'],0],['Gibt es schon Extras fürs Team?',['nein','ja (bAV)','ja (anderes)']],['Wann passt ein kurzes Gespräch?',['diese Woche','nächste Woche','im Januar']]]},
  firma:{n:'Firmeninhaber',w:'Betriebe ab 5 Mitarbeitern in der Region',prod:'bAV und BKV',anl:'bAV Arbeitgeber',
    msg:['Fachkräfte halten, ohne an der Gehaltsschraube zu drehen: betriebliche Vorsorge für Ihr Team.','Was Ihre Mitarbeiter über Ihren Betrieb erzählen, entscheidet über Bewerbungen. Extras helfen dabei.','Arbeitgeberpflichten bei der bAV: Sind Sie auf dem aktuellen Stand? Kurzer Check in 15 Minuten.'],
    lm:['Online-Check: Wie attraktiv ist Ihr Betrieb als Arbeitgeber? 3 Fragen','Leitfaden: Pflichten und Chancen der bAV für Arbeitgeber','15 Minuten Kurzberatung im Betrieb oder per Video'],
    q:[['Wie viele Mitarbeiter haben Sie?',['unter 5','5 bis 20','mehr als 20'],0],['Gibt es schon eine betriebliche Vorsorge?',['nein','ja (bAV)','weiß ich nicht']],['Wann passt ein Gespräch?',['diese Woche','nächste Woche','im Januar']]]},
  lehrer:{n:'Lehrer und Beamte',w:'Beamte und Anwärter, vor allem Lehrkräfte',prod:'Dienstunfähigkeit und Beihilfe',anl:'Berufsunfähigkeit',
    msg:['Verbeamtet und trotzdem Lücken? Was bei Dienstunfähigkeit wirklich gezahlt wird.','Beihilfe und Restkosten: Haben Sie den Überblick? Ein kurzer Check schafft Klarheit.','Referendariat geschafft, und jetzt? Drei Fragen, die sich jede neue Lehrkraft stellen sollte.'],
    lm:['Online-Check: Wie gut sind Sie bei Dienstunfähigkeit abgesichert? 3 Fragen','Checkliste: Absicherung für Beamte auf Probe','20 Minuten Gespräch per Video, abends möglich'],
    q:[['Wie ist Ihr Status?',['Anwärter','auf Probe','auf Lebenszeit']],['Haben Sie eine Absicherung bei Dienstunfähigkeit?',['nein','ja','weiß ich nicht']],['Wann passt ein Gespräch?',['unter der Woche abends','am Wochenende','in den Ferien']]]},
  familie:{n:'Junge Familien',w:'Paare mit Kindern oder Nachwuchs unterwegs',prod:'Absicherung und Vorsorge für Kinder',anl:'Familie absichern',
    msg:['Nachwuchs da, Kopf voll? Wir sortieren Absicherung und Vorsorge in einem Gespräch.','Was passiert, wenn einer von Ihnen ausfällt? Eine ehrliche Antwort in 20 Minuten.','Für die Kinder sparen, aber richtig: die häufigsten Fehler und wie Sie sie vermeiden.'],
    lm:['Online-Check: Ist Ihre Familie gut abgesichert? 3 Fragen','Checkliste: Die ersten Finanzschritte mit Kind','Familien-Check zu Hause oder per Video'],
    q:[['Wie viele Kinder haben Sie?',['eins','zwei oder mehr','Nachwuchs unterwegs']],['Gibt es schon eine Risikolebensversicherung?',['nein','ja','weiß ich nicht']],['Wann passt ein Gespräch?',['unter der Woche abends','am Wochenende','egal']]]},
  kfz:{n:'Kfz-Wechsler',w:'Autofahrer nach einer Beitragserhöhung',prod:'Kfz-Versicherung',anl:'Kfz',
    msg:['Neue Beitragsrechnung fürs Auto bekommen? Ein Vergleich dauert 10 Minuten.','Gleiche Leistung, weniger Beitrag? Wir rechnen es Ihnen ehrlich durch.','Beitragserhöhung beim Auto: Sie haben ein Sonderkündigungsrecht. Wir zeigen, wie es geht.'],
    lm:['Beitragsvergleich: Fahrzeugschein und alte Rechnung genügen','Checkliste: Sonderkündigung nach Beitragserhöhung','10 Minuten Rückruf'],
    q:[['Wofür suchen Sie eine Versicherung?',['Auto','Motorrad','mehrere Fahrzeuge']],['Gab es eine Beitragserhöhung?',['ja','nein (nur Vergleich)']],['Wann passt ein Rückruf?',['vormittags','nachmittags','abends']]]},
  start:{n:'Berufsstarter',w:'Azubis, Studierende, erste Stelle',prod:'Berufsunfähigkeit und Vorsorge',anl:'Berufsunfähigkeit',
    msg:['Erstes Gehalt? Diese zwei Fragen sollten Sie jetzt klären.','Vermögenswirksame Leistungen: Geld vom Chef, das viele liegen lassen.','Jung, gesund, berufstätig: ein guter Zeitpunkt, um die Arbeitskraft abzusichern.'],
    lm:['Online-Check: Was brauche ich wirklich? 3 Fragen','Checkliste: Finanzen im ersten Job','20 Minuten Videocall, auch abends'],
    q:[['Was machen Sie gerade?',['Ausbildung','Studium','erster Job']],['Bekommen Sie vermögenswirksame Leistungen?',['ja','nein','weiß ich nicht']],['Wann passt ein Gespräch?',['unter der Woche abends','am Wochenende','egal']]]}
};
// Eigene Kopie der Vorlagen pro Nutzer: alles darin ist bearbeitbar, Vorlagen lassen sich zurückholen
const clone=o=>JSON.parse(JSON.stringify(o));
function azAll(){const a=S.az;if(!a.zgs){a.zgs=clone(ZG);if(a.alt&&a.zgs[a.zg])a.zgs[a.zg].msg.push(...a.alt);delete a.alt}if(!a.zgs[a.zg])a.zg=Object.keys(a.zgs)[0];return a.zgs}
const azG=()=>azAll()[S.az.zg];
const NQ=['Eine kurze Frage','Zwei kurze Fragen','Drei kurze Fragen','Vier kurze Fragen','Fünf kurze Fragen'];
let azqOpen=false,lt=0;
// Neu zeichnen erst nach dem Klick, der das Feld verlassen hat; Fokus bleibt im nächsten Feld
const later=()=>{clearTimeout(lt);lt=setTimeout(()=>{const id=document.activeElement?.id;render();if(id)document.getElementById(id)?.focus()},250)};
const AZS=['Zielgruppe','Botschaft','Einstieg','Anzeige und Seite','Vorqualifizierung'];
const NM=[['Katrin','Sommer'],['Martin','Engel'],['Sophie','Brandl'],['Florian','Hofmann'],['Lisa','Ott'],['Daniel','Graf']];
// Freie Zeiten nur in den Buchungsfenstern, belegte Zeiten (auch aus Outlook) fallen raus
function bwSlots(n,min=30){
  const out=[];let d=dAdd(TODAY,1);
  for(let i=0;i<21&&out.length<n;i++,d=dAdd(d,1)){const w=S.bw[new Date(d+'T00:00Z').getUTCDay()];if(!w?.on)continue;
    for(let m=w.von;m+min<=w.bis;m+=30)if(!tClash([me],d,m,min).length){out.push({d,s:m});break}}
  return out;
}
function azLead(st,slot){
  const g=azG(),[vn,nn]=NM[S.l.length%NM.length],hist=[{st:'anfrage',d:TODAY}];
  if(slot)hist.push({st:'vorqualifiziert',d:TODAY},{st:'termin',d:TODAY});
  const l={id:uid(),vn,nn,plz:'91257',anl:g.anl,q:'meta',st,hist,pt:slot?me:null,tel:'0170 0000099',mail:vn.toLowerCase()+'@beispiel.de',telOk:true,ein:TODAY,nf:0,nt:slot?'Über das Anfragesystem gebucht':'Passt laut Vorqualifizierung nicht, Infomaterial ist raus'};
  if(slot){l.td=slot.d;l.ts=slot.s;S.t.push({id:uid(),von:me,an:[],art:'Eigener Termin',titel:'Erstgespräch '+g.prod,d:slot.d,s:slot.s,min:30,ort:'Telefon',notiz:'Über das Anfragesystem gebucht',r:{[me]:'ja'},vs:{}})}
  S.l.push(l);azc.lid=l.id;save();
}
async function azAI(){
  const a=S.az,g=azG();if(!AI.s||azBusy)return;azBusy=1;render();
  try{const j=await AI.s.json(`Schreibe drei kurze Anzeigentexte für Facebook und Instagram, je höchstens 140 Zeichen, auf Deutsch, Sie-Ansprache. Absender: Vermögensberatung aus der Region ${a.reg}. Zielgruppe: ${g.n} (${g.w}). Thema: ${g.prod}. Regeln: keine Preise, keine Renditen, keine Garantien, keine Superlative, keine Gedankenstriche, keine Emojis, kein Produktname einer Gesellschaft. Antworte nur als JSON: {"v":["...","...","..."]}`,{cache:false,effort:'low'});
    if(Array.isArray(j?.v)&&j.v.length){a.msg=g.msg.length;g.msg.push(...j.v.slice(0,3).map(String));toast('Drei neue Varianten von der KI, alle bearbeitbar')}}
  catch(e){toast(ccErr(e))}
  azBusy=0;save();render();
}
function anfragen(){
  const zgs=azAll(),a=S.az,g=azG(),ms=g.msg,m=ms[a.msg]??ms[0]??'',lmT=g.lm[a.lm]??g.lm[0]??'';
  const card=(on,attr,inner)=>`<button type="button" class="sccard${on?' on':''}" ${attr} aria-pressed="${esc(on)}">${inner}</button>`;
  let body='';
  if(a.step===0)body=`<h2>Wen willst du erreichen?</h2><div class="scg">${Object.entries(zgs).map(([k,z])=>card(k===a.zg,`data-azg="${esc(k)}"`,`<b>${esc(z.n)}</b><small>${esc(z.w)}</small><small class="pos">Thema: ${esc(z.prod)}</small>`)).join('')}<button type="button" class="sccard add" data-act="azadd"><b>+ Eigene Zielgruppe</b><small>Name, Thema, Botschaften und Fragen selbst festlegen</small></button></div>
    <div class="azed"><div class="ch"><h3 class="azh" style="margin:0">„${esc(g.n)}“ anpassen</h3><div class="tact">${ZG[a.zg]?`<button type="button" class="btn ghost" data-act="azrst">Auf Vorlage zurücksetzen</button>`:''}<button type="button" class="btn ghost" data-act="azdel"${Object.keys(zgs).length<2?' disabled':''}>Löschen</button></div></div>
    <div class="form"><div class="field"><label for="azf-n">Name der Zielgruppe</label><input id="azf-n" data-azf="n" maxlength="40" value="${esc(g.n)}"></div><div class="field"><label for="azf-p">Thema der Anzeige</label><input id="azf-p" data-azf="prod" maxlength="50" value="${esc(g.prod)}"></div>
    <div class="field span"><label for="azf-w">Wen genau?</label><input id="azf-w" data-azf="w" maxlength="90" value="${esc(g.w)}"></div><div class="field"><label for="azf-a">Anlass in der Pipeline</label><select id="azf-a" data-azf="anl">${opts([...new Set([g.anl,...LP_THEMEN.map(x=>x[0])])].map(x=>[x,x]),g.anl)}</select></div>
    <div class="field"><label for="az-r">Region</label><input id="az-r" data-azr value="${esc(a.reg)}"></div></div></div>
    <p class="note">Vorlagen sind Startpunkte: Alles lässt sich ändern. Botschaften, Einstiege und Fragen passt du in den nächsten Schritten an.</p>`;
  else if(a.step===1)body=`<h2>Was soll die Anzeige sagen?</h2><div class="scg one">${ms.map((t,i)=>card(i===a.msg,`data-azm="${esc(i)}" id="azk${esc(i)}"`,`<small>Botschaft ${i+1}</small><b>${esc(t)||'<i>leer</i>'}</b>`)).join('')}</div>
    ${ms.length?`<div class="azed"><div class="field"><label for="az-x">Botschaft ${a.msg+1} bearbeiten</label><textarea id="az-x" class="azta" data-azx="msg" maxlength="200" rows="3">${esc(m)}</textarea><small class="cnt" id="az-cnt">${m.length} / 200 Zeichen, ideal unter 140</small></div></div>`:''}
    <div class="tact" style="margin-top:12px"><button type="button" class="btn" data-act="azmadd">Neue Botschaft</button><button type="button" class="btn ghost" data-act="azmdel"${ms.length<2?' disabled':''}>Diese löschen</button>${AI.s?`<button type="button" class="btn" data-act="azai"${azBusy?' disabled':''}>${azBusy?'KI schreibt gerade':'Drei neue Varianten mit KI'}</button>`:''}</div>
    <p class="note">Sauber bleiben: keine Preise, keine Renditen, keine Versprechen.${AI.s?'':' Mit eigenem Claude-Konto schreibt hier die KI neue Varianten.'}</p>`;
  else if(a.step===2){const lo=Math.round(a.bud*30/40),hi=Math.round(a.bud*30/15);
    body=`<h2>Womit steigt der Interessent ein?</h2><div class="scg one">${g.lm.map((t,i)=>card(i===a.lm,`data-azl="${esc(i)}" id="azk${esc(i)}"`,`<b>${esc(t)||'<i>leer</i>'}</b>`)).join('')}</div>
    ${g.lm.length?`<div class="azed"><div class="field"><label for="az-x">Einstieg ${a.lm+1} bearbeiten</label><input id="az-x" data-azx="lm" maxlength="90" value="${esc(lmT)}"></div></div>`:''}
    <div class="tact" style="margin:12px 0 18px"><button type="button" class="btn" data-act="azladd">Neuer Einstieg</button><button type="button" class="btn ghost" data-act="azldel"${g.lm.length<2?' disabled':''}>Diesen löschen</button></div>
    <div class="field" style="max-width:14em"><label for="az-b">Werbebudget pro Tag in €</label><input id="az-b" type="number" min="5" step="5" inputmode="numeric" data-azb value="${esc(a.bud)}"></div>
    <p class="azest">Etwa ${euro(a.bud*30)} im Monat. Bei 15 bis 40 € pro Anfrage wären das grob ${lo} bis ${hi} Anfragen.</p><p class="note">Erfahrungswerte, keine Zusage. Was es bei dir wirklich kostet, zeigt der Freitagsreport nach zwei bis drei Wochen.</p>`}
  else if(a.step===3)body=`<h2>So sieht es aus</h2><div class="azprev"><div><p class="note" style="margin:0 0 8px">Anzeige bei Facebook und Instagram</p><div class="adcard"><header><i>RC</i><div><b>Rocket Crew</b><small>Gesponsert · ${esc(a.reg)}</small></div></header><p>${esc(m)}</p><div class="adimg">${esc(g.prod)}<br><small>für ${esc(g.n)}</small></div><footer><div><small>rocketcrew.de</small><b>${esc(lmT)}</b></div><span>Mehr dazu</span></footer></div></div>
    <div><p class="note" style="margin:0 0 8px">Anfrageseite dahinter</p><div class="lp-page mlp"><small class="lp-eye">${esc(g.n)} · ${esc(a.reg)}</small><h3>${esc(m)}</h3><p>${esc(lmT)}</p>${g.q.map(q=>`<div class="mq"><b>${esc(q[0])}</b><span>${q[1].map(x=>`<i>${esc(x)}</i>`).join('')}</span></div>`).join('')}<div class="mq"><b>Vorname, E-Mail, Telefon (optional)</b></div><p class="mcons">Einwilligung zur Kontaktaufnahme per E-Mail, freiwillig auch per Telefon. Bestätigung per Link (Double-Opt-in).</p><span class="mbtn">Jetzt anfragen</span></div></div></div>`;
  else{const qi=azc.a.length,bad=g.q.some((q,i)=>q[2]!=null&&azc.a[i]===q[2]);
    const b=[`<p class="bub ki"><small>Anfrageseite</small>Danke für Ihr Interesse. ${NQ[g.q.length-1]||'Kurze Fragen'}, dann schlagen wir Ihnen Termine vor.</p>`];
    g.q.forEach((q,i)=>{if(i>qi)return;b.push(`<p class="bub ki">${esc(q[0])}</p>`);if(azc.a[i]!=null)b.push(`<p class="bub me">${esc(q[1][azc.a[i]])}</p>`)});
    let act='';
    if(bad){b.push(`<p class="bub ki">Danke! Dafür ist ein Gespräch meist noch nicht sinnvoll. Wir schicken Ihnen gern Infos per Mail.</p>`,`<p class="bub sys">Landet als Anfrage ohne Termin in der Pipeline</p>`)}
    else if(qi<g.q.length)act=`<div class="tact">${g.q[qi][1].map((x,j)=>`<button type="button" class="chip" data-aza="${esc(j)}">${esc(x)}</button>`).join('')}</div>`;
    else if(!azc.booked){azc.slots=azc.slots||bwSlots(3);b.push(`<p class="bub ki">Passt gut. Wählen Sie einen Termin für ein Telefonat von 30 Minuten:</p>`);
      act=azc.slots.length?`<div class="tact">${azc.slots.map((s,k)=>`<button type="button" class="chip" data-azt="${esc(k)}">${dLbl(s.d)}, ${hm(s.s)} Uhr</button>`).join('')}</div>`:'<p class="note">In den nächsten drei Wochen ist keine Buchungszeit frei. Buchungszeiten stellst du unter Termine ein.</p>'}
    else b.push(`<p class="bub me">${dLbl(azc.booked.d)}, ${hm(azc.booked.s)} Uhr</p>`,`<p class="bub ki">Ihr Termin steht. Sie bekommen gleich eine Bestätigung und am Vortag eine Erinnerung.</p>`,`<p class="bub sys">Termin ist in deinem Kalender, Lead in der Pipeline</p>`);
    if(bad||azc.booked)act=`<div class="tact"><button type="button" class="btn pri" data-act="azview">In der Pipeline ansehen</button><button type="button" class="btn" data-act="azreset">Nochmal testen</button></div>`;
    const qed=g.q.map((q,i)=>`<div class="azqi"><div class="field"><label for="azq${esc(i)}t">Frage ${i+1}</label><input id="azq${esc(i)}t" data-azq="${esc(i)},t" maxlength="90" value="${esc(q[0])}"></div><div class="field"><label for="azq${esc(i)}a">Antworten, mit Komma getrennt</label><input id="azq${esc(i)}a" data-azq="${esc(i)},a" maxlength="140" value="${esc(q[1].join(', '))}"></div><div class="field"><label for="azq${esc(i)}b">Passt nicht bei</label><select id="azq${esc(i)}b" data-azq="${esc(i)},b">${opts([['','passt immer'],...q[1].map((x,j)=>[String(j),x])],q[2]==null?'':String(q[2]))}</select></div><button type="button" class="btn ghost" data-azqdel="${esc(i)}"${g.q.length<2?' disabled':''}>Entfernen</button></div>`).join('');
    body=`<h2>Teste es als Interessent</h2><p class="note" style="margin:0 0 12px">So qualifiziert die Seite vor. Wer passt, bucht direkt in deinen freien Buchungszeiten.</p>
    <details class="azed azq" id="azq"${azqOpen?' open':''}><summary>Fragen anpassen (${g.q.length} von 5)</summary>${qed}<div class="tact" style="margin-top:10px"><button type="button" class="btn" data-act="azqadd"${g.q.length>=5?' disabled':''}>Frage hinzufügen</button></div><p class="note">Bei „passt nicht“ endet das Gespräch freundlich ohne Termin, die Anfrage landet trotzdem in der Pipeline.</p></details>
    <div class="cclog">${b.join('')}</div>${act}`}
  const navb=`<div class="tact azn">${a.step?`<button type="button" class="btn" data-azs="${esc(a.step-1)}">Zurück</button>`:''}${a.step<4?`<button type="button" class="btn pri" data-azs="${esc(a.step+1)}">Weiter: ${AZS[a.step+1]}</button>`:a.live?'':`<button type="button" class="btn pri" data-act="azlive">Anfragesystem starten</button>`}</div>`;
  return `<div class="head"><div><h1>Anfragesystem</h1><p class="sub">In 5 Schritten zu Anfragen von Leuten, die wirklich passen. Wie bei einer Agentur, nur dass du es selbst steuerst und jeden Euro siehst.</p></div>${a.live?`<div class="tact"><span class="pill">Läuft seit ${dShort(a.live)}</span><button type="button" class="btn" data-act="azstop">Pausieren</button></div>`:''}</div>
  <ol class="azs">${AZS.map((s,i)=>`<li><button type="button" class="chip${i===a.step?' on':''}${i<a.step?' done':''}" data-azs="${esc(i)}"${i===a.step?' aria-current="step"':''}><b>${i+1}</b> ${s}</button></li>`).join('')}</ol>
  <div class="cols"><section class="panel azw">${body}${navb}</section>
  <aside><section class="panel"><h2>Deine Auswahl</h2><ul class="ro miss azsel"><li><span>Zielgruppe</span><b>${esc(g.n)}</b></li><li><span>Region</span><b>${esc(a.reg)}</b></li><li><span>Einstieg</span><b>${esc(lmT.split(':')[0])}</b></li><li><span>Budget</span><b>${euro(a.bud)} am Tag</b></li></ul><p class="note">„${esc(m)}“</p></section>
  <section class="panel wide"><h2>So läuft es danach</h2><ol class="azflow"><li>Die Anzeige läuft in deiner Region.</li><li>Interessenten beantworten ${g.q.length===1?'eine Frage':['zwei','drei','vier','fünf'][g.q.length-2]+' Fragen'}.</li><li>Wer passt, bucht selbst einen Termin in deinen Buchungszeiten.</li><li>Die Anfrage landet in der Pipeline, mit Erinnerung und Nachfassen.</li><li>Freitags siehst du, was ein Termin gekostet hat.</li></ol></section></aside></div>`;
}

// Vergleichsrechner: alles aufs Jahr umgerechnet. Neu-Beitrag brutto vor Nachlass, Nachlass in % oder € im Jahr.
const SP=['Kfz','Hausrat','Privathaftpflicht','Wohngebäude','Rechtsschutz','Unfall','Berufsunfähigkeit','Risikoleben','Krankenzusatz','Pflegezusatz','BKV','Tierhalterhaftpflicht'];
const ZW=[['12','monatlich'],['4','vierteljährlich'],['2','halbjährlich'],['1','jährlich']];
const EUR2=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}),eu2=n=>EUR2.format(n);
const rcJ=r=>{const a=(+r.ab||0)*(+r.az||1),n0=(+r.nb||0)*(+r.nz||1),n=r.nt==='%'?n0*(1-Math.min(100,+r.nn||0)/100):Math.max(0,n0-(+r.nn||0));return {a,n,d:a-n}};
const rcTot=()=>S.rc.reduce((o,r)=>{const j=rcJ(r);o.a+=j.a;o.n+=j.n;o.d+=j.d;return o},{a:0,n:0,d:0});
const rcPct=(d,a)=>a?`${d>=0?'':'+'}${Math.abs(Math.round(d/a*100))}&nbsp;%`:'';
const rcOut=r=>{const j=rcJ(r);return `<span>Bisher <b>${eu2(j.a)}</b> im Jahr</span><span>Neu <b>${eu2(j.n)}</b></span><span class="${j.d>=0?'pos':'neg'}">${j.d>=0?'Ersparnis':'Mehrbeitrag'} <b>${eu2(Math.abs(j.d))}</b> im Jahr${j.a?` (${rcPct(j.d,j.a)})`:''}</span>`};
const rcSum=()=>{const t=rcTot(),up=t.d>=0;return `<p class="note" style="margin:0">${up?'Ersparnis':'Mehrbeitrag'} pro Jahr</p><p class="rcbig ${up?'':'neg'}">${eu2(Math.abs(t.d))}</p><dl><dt>Bisher pro Jahr</dt><dd>${eu2(t.a)}</dd><dt>Neu pro Jahr</dt><dd>${eu2(t.n)}</dd><dt>Pro Monat</dt><dd>${eu2(Math.abs(t.d)/12)}</dd><dt>In 5 Jahren</dt><dd>${eu2(Math.abs(t.d)*5)}</dd><dt>In Prozent</dt><dd>${rcPct(t.d,t.a)||'·'}</dd></dl>`};
function rcUpd(){S.rc.forEach((r,i)=>{const o=$('#rco'+i);if(o)o.innerHTML=rcOut(r)});const s=$('#rcs');if(s)s.innerHTML=rcSum()}
function rechner(){
  if(rcView)return rcSheet();
  const f=(i,k,lbl,attr='',cls='')=>`<div class="field ${esc(cls)}"><label for="rc${esc(i)}${esc(k)}">${lbl}</label><input id="rc${esc(i)}${esc(k)}" data-rc="${esc(i)},${esc(k)}" value="${esc(S.rc[i][k]??'')}" ${attr}></div>`;
  const num='type="number" min="0" step="0.01" inputmode="decimal"';
  const rows=S.rc.map((r,i)=>`<div class="rcrow"><h3>Vertrag ${i+1}</h3>
    <div class="field"><label for="rc${esc(i)}sp">Vertrag oder Sparte</label><input id="rc${esc(i)}sp" data-rc="${esc(i)},sp" list="rcsp" value="${esc(r.sp)}" maxlength="60" placeholder="Auswählen oder selbst eintippen" autocomplete="off"></div>${f(i,'ag','Gesellschaft bisher')}
    ${f(i,'ab','Beitrag bisher in €',num)}<div class="field"><label for="rc${esc(i)}az">Zahlweise bisher</label><select id="rc${esc(i)}az" data-rc="${esc(i)},az">${opts(ZW,String(r.az))}</select></div>
    <div class="field"><label for="rc${esc(i)}nn">Nachlass neu</label><div class="nnc"><input id="rc${esc(i)}nn" data-rc="${esc(i)},nn" value="${esc(r.nn??'')}" ${num}><select aria-label="Nachlass in" data-rc="${esc(i)},nt">${opts([['%','%'],['€','€/Jahr']],r.nt)}</select></div></div>${f(i,'ng','Gesellschaft neu')}
    ${f(i,'nb','Beitrag neu in € (brutto)',num)}<div class="field"><label for="rc${esc(i)}nz">Zahlweise neu</label><select id="rc${esc(i)}nz" data-rc="${esc(i)},nz">${opts(ZW,String(r.nz))}</select></div>
    ${f(i,'hi','Hinweis zur Leistung (optional)','maxlength="120" placeholder="z. B. höhere Deckungssumme"','full')}
    <div class="rco"><span id="rco${esc(i)}" class="rcv">${rcOut(r)}</span><button type="button" class="btn ghost" data-rcdel="${esc(i)}">Entfernen</button></div></div>`).join('');
  return `<div class="head"><div><h1>Vergleichsrechner</h1><p class="sub">Bisheriger Beitrag gegen neuen, Vertrag für Vertrag. Statt Excel: alles wird aufs Jahr umgerechnet, mit Zahlweise und Nachlass.</p></div><button type="button" class="btn pri" data-act="rcview">Kundenübersicht</button></div>
  <div class="cols"><section class="panel">${rows}<div class="tact" style="margin-top:14px"><button type="button" class="btn" data-act="rcadd">Vertrag hinzufügen</button><button type="button" class="btn ghost" data-act="rcclr">Alles leeren</button></div>
    <p class="note">Neu-Beitrag brutto vor Nachlass eintragen. Nachlass in Prozent oder als Euro-Betrag im Jahr. Keine Kundendaten nötig, der Name kommt nur in die Übersicht und wird nicht gespeichert.</p></section>
  <aside><section class="panel rcsum"><h2>Zusammen</h2><div id="rcs">${rcSum()}</div><button type="button" class="btn pri" data-act="rcview" style="margin-top:16px;width:100%">Kundenübersicht ansehen</button></section></aside></div>`;
}
function rcSheet(){
  const t=rcTot(),up=t.d>=0,dt=new Date(TODAY+'T00:00Z').toLocaleDateString('de-DE',{timeZone:'UTC'}),hi=S.rc.filter(r=>r.hi);
  return `<div class="tact noprint" style="margin-bottom:16px"><button type="button" class="btn" data-act="rcback">Zurück zum Rechner</button><button type="button" class="btn pri" data-act="rcprint">Drucken</button></div>
  <article class="rcsheet"><header><small>Beitragsvergleich vom ${dt}</small><h1>Ihr Beitragsvergleich</h1><label class="sr" for="rcn">Für wen</label><input id="rcn" class="rcn" value="${esc(rcName)}" placeholder="Für: Name eintragen" autocomplete="off"></header>
  <div class="hl"><div><small>${up?'Sie sparen pro Jahr':'Mehrbeitrag pro Jahr'}</small><b>${eu2(Math.abs(t.d))}</b></div><div><small>pro Monat</small><b>${eu2(Math.abs(t.d)/12)}</b></div><div><small>in 5 Jahren</small><b>${eu2(Math.abs(t.d)*5)}</b></div></div>
  <div class="scroll"><table><thead><tr><th style="text-align:left">Vertrag</th><th>Bisher im Jahr</th><th>Neu im Jahr</th><th>Unterschied</th></tr></thead><tbody>${S.rc.map(r=>{const j=rcJ(r);return `<tr><td style="text-align:left"><b>${esc(r.sp)}</b><br><small>${esc(r.ag||'bisher')} → ${esc(r.ng||'neu')}</small></td><td>${eu2(j.a)}</td><td>${eu2(j.n)}${+r.nn?`<br><small>inkl. ${r.nt==='%'?esc(String(r.nn).replace('.',','))+' % Nachlass':eu2(+r.nn)+' Nachlass'}</small>`:''}</td><td>${j.d>=0?'−':'+'}${eu2(Math.abs(j.d))}</td></tr>`}).join('')}
  <tr class="tot"><td style="text-align:left"><b>Zusammen</b></td><td><b>${eu2(t.a)}</b></td><td><b>${eu2(t.n)}</b></td><td><b>${up?'−':'+'}${eu2(Math.abs(t.d))}</b></td></tr></tbody></table></div>
  ${hi.length?`<h2>Was sich an der Leistung ändert</h2><ul>${hi.map(r=>`<li><b>${esc(r.sp)}:</b> ${esc(r.hi)}</li>`).join('')}</ul>`:''}
  <p class="fine">Unverbindliche Gegenüberstellung der Beiträge, Stand ${dt}. Maßgeblich sind Antrag, Versicherungsschein und Versicherungsbedingungen. Jahresbeiträge aus der jeweiligen Zahlweise umgerechnet, mögliche Ratenzuschläge sind enthalten, wenn sie im Beitrag stehen.</p>
  <p class="fine">Ihr Ansprechpartner: ${esc(P(me)?.name||'')} · Rocket Crew</p></article>`;
}

// Outlook über die DVAG ist im Pilot nicht verbunden: Termine gehen als Kalenderdatei (ICS) raus
const icsOk=t=>t.d&&t.s!=null&&t.min; // ohne Datum, Beginn oder Dauer keine Kalenderdatei
const tNext=()=>S.t.filter(t=>tWho(t).includes(me)&&t.r[me]!=='nein'&&t.d>=TODAY&&icsOk(t));
function olBox(){
  const bw=S.bw,n=tNext().length;
  return `<section class="panel olbox wide"><h2>${PILOT?'Outlook':'Outlook und Buchungszeiten'}</h2>
  <p class="note" style="margin-top:0">Outlook über die DVAG ist noch nicht verbunden. Übernimm Termine mit einem Klick als Kalenderdatei.</p><button type="button" class="btn pri" data-act="icsall"${n?'':' disabled'}>Alle kommenden Termine</button>
  ${PILOT?'':`<h3 class="azh">Wann Interessenten buchen können</h3>${[1,2,3,4,5,6,0].map(i=>`<div class="bwr"><label class="pchip"><input type="checkbox" data-bwo="${esc(i)}"${bw[i].on?' checked':''}>${WD[i]}</label><input type="time" step="1800" aria-label="${esc(WD[i])} von" data-bwv="${esc(i)}" value="${esc(hm(bw[i].von))}"${bw[i].on?'':' disabled'}><input type="time" step="1800" aria-label="${esc(WD[i])} bis" data-bwb="${esc(i)}" value="${esc(hm(bw[i].bis))}"${bw[i].on?'':' disabled'}></div>`).join('')}`}</section>`;
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-tndel],[data-pndel],[data-azqdel],[data-pf],[data-psel],[data-pst],[data-panon],[data-tdo],[data-tmsg],[data-rp],[data-azs],[data-azg],[data-azm],[data-azl],[data-aza],[data-azt],[data-rcdel],[data-act]');if(!b)return;
  const d=b.dataset,L=id=>S.l.find(l=>l.id===id);
  if(d.tndel){const[id,nid]=d.tndel.split(','),t=S.t.find(x=>x.id===id),i=t.no.findIndex(n=>n.id===nid),n=t.no.splice(i,1)[0];save();render();toast('Notiz gelöscht',()=>{t.no.splice(i,0,n);save();render()})}
  else if(d.pndel){const[id,nid]=d.pndel.split(','),l=L(id),i=l.no.findIndex(n=>n.id===nid),n=l.no.splice(i,1)[0];save();render();toast('Notiz gelöscht',()=>{l.no.splice(i,0,n);save();render()})}
  else if(d.pf){pf=d.pf;render()}
  else if(d.psel){const was=psel===d.psel&&cur==='leads';psel=was?null:d.psel;if(cur!=='leads'){pf='alle';go('leads')}else render();if(psel){pop($('.pdet'),{d:200});$('.pdet')?.scrollIntoView({block:'nearest'})}}
  else if(d.pst){const[id,st]=d.pst.split(',');pSet(L(id),st)}
  else if(d.panon){const l=L(d.panon),old={...l};Object.assign(l,{vn:'',nn:'',plz:'',tel:'',mail:'',telOk:false,nt:'',no:[],anon:TODAY});save();render();toast('Übergeben, Kontaktdaten gelöscht',()=>{Object.assign(l,old);delete l.anon;save();render()})}
  else if(d.tdo){const l=L(d.tdo),old={ack:l.ack,nf:l.nf};l.ack=TODAY;if(l.st==='nerreicht'||l.st==='verloren')l.nf=(l.nf||0)+1;save();render();toast('Erledigt',()=>{Object.assign(l,old);save();render()});if(!todos(mine()).length)celebrate($('.todo')||$('#app .panel'),'Alles erledigt','Heute ist nichts mehr offen.')}
  else if(d.tmsg){const o=todos(mine()).find(x=>x.l.id===d.tmsg);navigator.clipboard.writeText(o?.m||'').then(()=>toast('Text kopiert, jetzt im Mailprogramm einfügen'),()=>toast('Kopieren nicht erlaubt'))}
  else if(d.rp){rp=d.rp;render()}
  else if(d.azs!==undefined){S.az.step=+d.azs;if(S.az.step===4)azc={a:[]};save();render();$('.azw')?.scrollIntoView({block:'nearest'})}
  else if(d.azg){if(S.az.zg!==d.azg){Object.assign(S.az,{zg:d.azg,msg:0,lm:0,alt:null});azc={a:[]}}save();render()}
  else if(d.azm!==undefined){S.az.msg=+d.azm;save();render()}
  else if(d.azl!==undefined){S.az.lm=+d.azl;save();render()}
  else if(d.aza!==undefined){const g=azG(),i=azc.a.length;azc.a.push(+d.aza);if(g.q[i][2]===+d.aza)azLead('anfrage');render()}
  else if(d.azt!==undefined){const s=azc.slots[+d.azt];azLead('termin',s);azc.booked=s;render();toast(`Termin gebucht: ${dLbl(s.d)}, ${hm(s.s)} Uhr`)}
  else if(d.rcdel!==undefined){const i=+d.rcdel,r=S.rc.splice(i,1)[0];save();render();toast(`${r.sp} entfernt`,()=>{S.rc.splice(i,0,r);save();render()})}
  else if(d.act==='azai')azAI();
  else if(d.act==='azadd'){const k='z'+Date.now();azAll()[k]={n:'Neue Zielgruppe',w:'Wen genau willst du erreichen?',prod:'Dein Thema',anl:'Finanz-Check',msg:['Deine erste Botschaft: kurz, konkret, ohne Preise und Versprechen.'],lm:['15 Minuten Kurzberatung am Telefon'],q:[['Worum geht es Ihnen?',['Absicherung','Vorsorge','Geld anlegen']],['Wann passt ein Gespräch?',['diese Woche','nächste Woche','später']]]};Object.assign(S.az,{zg:k,msg:0,lm:0});azc={a:[]};save();render();$('#azf-n')?.select()}
  else if(d.act==='azdel'){const z=azAll(),k=S.az.zg,old=z[k],keys=Object.keys(z);if(keys.length<2)return;delete z[k];Object.assign(S.az,{zg:keys.find(x=>x!==k),msg:0,lm:0});azc={a:[]};save();render();toast(`„${old.n}“ gelöscht`,()=>{z[k]=old;S.az.zg=k;save();render()})}
  else if(d.act==='azrst'){const z=azAll(),k=S.az.zg,old=z[k];z[k]=clone(ZG[k]);Object.assign(S.az,{msg:0,lm:0});azc={a:[]};save();render();toast('Auf Vorlage zurückgesetzt',()=>{z[k]=old;save();render()})}
  else if(d.act==='azmadd'){const g=azG();g.msg.push('');S.az.msg=g.msg.length-1;save();render();$('#az-x')?.focus()}
  else if(d.act==='azmdel'){const g=azG(),i=S.az.msg,t=g.msg.splice(i,1)[0];S.az.msg=Math.max(0,i-1);save();render();toast('Botschaft gelöscht',()=>{g.msg.splice(i,0,t);S.az.msg=i;save();render()})}
  else if(d.act==='azladd'){const g=azG();g.lm.push('');S.az.lm=g.lm.length-1;save();render();$('#az-x')?.focus()}
  else if(d.act==='azldel'){const g=azG(),i=S.az.lm,t=g.lm.splice(i,1)[0];S.az.lm=Math.max(0,i-1);save();render();toast('Einstieg gelöscht',()=>{g.lm.splice(i,0,t);S.az.lm=i;save();render()})}
  else if(d.act==='azqadd'){const g=azG();if(g.q.length<5){g.q.push(['Neue Frage',['ja','nein']]);azqOpen=true;azc={a:[]};save();render();$(`#azq${g.q.length-1}t`)?.select()}}
  else if(d.azqdel!==undefined){const g=azG(),i=+d.azqdel,q=g.q.splice(i,1)[0];azc={a:[]};save();render();toast('Frage entfernt',()=>{g.q.splice(i,0,q);save();render()})}
  else if(d.act==='azreset'){azc={a:[]};render()}
  else if(d.act==='azview'){psel=azc.lid;pf='alle';go('leads');scrollTo(0,0)}
  else if(d.act==='azlive'){S.az.live=TODAY;save();render();toast('Anfragesystem läuft. Neue Anfragen landen in der Pipeline.')}
  else if(d.act==='azstop'){S.az.live=null;save();render();toast('Anfragesystem pausiert')}
  else if(d.act==='repcopy'){navigator.clipboard.writeText(repText()).then(()=>toast('Report kopiert, zum Beispiel in die Team-Gruppe'),()=>toast('Kopieren nicht erlaubt'))}
  else if(d.act==='rcadd'){S.rc.push({...RC0});save();render();$(`#rc${S.rc.length-1}ab`)?.focus()}
  else if(d.act==='rcclr'){const old=S.rc;S.rc=[{...RC0}];save();render();toast('Rechner geleert',()=>{S.rc=old;save();render()})}
  else if(d.act==='rcview'){rcView=true;render();scrollTo(0,0)}
  else if(d.act==='rcback'){rcView=false;render();scrollTo(0,0)}
  else if(d.act==='rcprint'){try{print()}catch(e){toast('Drucken geht hier nicht. Nutze die Druckfunktion des Browsers.')}}
  else if(d.act==='icsall'){const l=tNext();if(!l.length)return;downloadIcs(l,'rocket-crew-termine.ics');toast(`${l.length} ${l.length===1?'Termin':'Termine'} als Kalenderdatei gespeichert. Datei öffnen, dann übernimmt Outlook sie.`)}
  else if(d.act==='icsone'){const t=S.t.find(x=>x.id===d.id);if(!t||!icsOk(t))return;downloadIcs([t],'termin-'+t.d+'.ics');toast('Kalenderdatei gespeichert. Datei öffnen, dann übernimmt Outlook den Termin.')}
  else if(d.act==='wfirst'){const i=$('#wpn input');i?.scrollIntoView({block:'center'});i?.focus()}
  else if(d.act==='mfirst'){const i=$('#mplan #f-ei');i?.scrollIntoView({block:'center'});i?.focus()}
  else if(d.act==='mmfirst'){const i=$('.mmadd input');i?.scrollIntoView({block:'center'});i?.focus()}
  else if(d.act==='padd'){padd=true;render();$('#pa-n')?.focus()}
});
document.addEventListener('change',e=>{
  const t=e.target,d=t.dataset;
  if(d.pss){pSet(S.l.find(l=>l.id===d.pss),t.value)}
  else if(d.azf){const g=azG(),v=t.value.trim();if(v)g[d.azf]=v;save();later()}
  else if(d.azx){const g=azG(),k=d.azx==='msg'?'msg':'lm',i=k==='msg'?S.az.msg:S.az.lm;g[k][i]=t.value.trim();save();later()}
  else if(d.azq){const g=azG(),[i,f]=d.azq.split(','),q=g.q[+i];
    if(f==='t'){const v=t.value.trim();if(v)q[0]=v}
    else if(f==='a'){const v=t.value.split(',').map(x=>x.trim()).filter(Boolean);if(v.length<2){toast('Bitte mindestens zwei Antworten, mit Komma getrennt')}else{q[1]=v.slice(0,5);if(q[2]!=null&&q[2]>=q[1].length)q[2]=null}}
    else{if(t.value==='')q.length=2;else q[2]=+t.value}
    azqOpen=true;azc={a:[]};save();later()}
  else if(d.azr!==undefined){S.az.reg=t.value.trim()||S.az.reg;save();render()}
  else if(d.azb!==undefined){S.az.bud=Math.max(5,Math.round(+t.value||15));save();render()}
  else if(d.ad){const[q,w]=d.ad.split(',');(S.ads[q]=S.ads[q]||{})[w]=Math.max(0,Math.round(+t.value||0));save();render();toast('Werbekosten gespeichert')}
  else if(d.bwo){S.bw[+d.bwo].on=t.checked;save();render()}
  else if(d.bwv||d.bwb){const w=S.bw[+(d.bwv||d.bwb)],m=mOf(t.value);if(d.bwv)w.von=Math.min(m,w.bis-30);else w.bis=Math.max(m,w.von+30);save();render();toast('Buchungszeit gespeichert')}
});
document.addEventListener('submit',e=>{
  const f=e.target;if(f.id!=='pnf'&&f.id!=='tnf')return;const l=(f.id==='pnf'?S.l:S.t).find(x=>x.id===f.dataset.id),x=f.elements.x.value.trim();if(!l||!x||(f.id==='tnf'&&l.von!==me))return;
  const n=new Date();(l.no=l.no||[]).push({id:uid(),by:me,d:TODAY,t:String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0'),x});
  save();render();pop($('.pn'),{d:200});$(f.id==='pnf'?'#pn-x':'#tn-x')?.focus();toast('Notiz gespeichert');
});
document.addEventListener('keydown',e=>{if((e.target.id==='pn-x'||e.target.id==='tn-x')&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();e.target.form.requestSubmit()}});
document.addEventListener('toggle',e=>{if(e.target.id==='azq')azqOpen=e.target.open},true);
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.rc){const[i,k]=t.dataset.rc.split(','),r=S.rc[+i];r[k]=['ab','nb','nn','az','nz'].includes(k)?(t.value===''?'':+t.value):t.value;save();rcUpd()}
  else if(t.id==='rcn')rcName=t.value;
  else if(t.dataset.azx){const k=t.dataset.azx,i=k==='msg'?S.az.msg:S.az.lm,b=$('#azk'+i+' b');if(b)b.textContent=t.value||'leer';const c=$('#az-cnt');if(c)c.textContent=`${t.value.length} / 200 Zeichen, ideal unter 140`}
});

function stufen(){
  if(!isL())return `<div class="head"><h1>Karrierestufen</h1></div><section class="panel"><ul class="miss ro">${S.st.map(s=>`<li><span>${esc(s.name)}</span><small style="color:var(--mute)">Ziel ${s.ziel} Einheiten/Woche, ${euro(s.eur||0)} Grund- + ${euro(s.erf||0)} Erfolgsprovision pro Einheit</small></li>`).join('')}</ul><p class="note">${S.st.length?'':'Noch keine Stufen angelegt. '}Stufen und Ziele legt die Gruppenleitung fest.</p></section>`;
  return `<div class="head"><div><h1>Karrierestufen und Wochenziele</h1><p class="sub">Lege die Stufen deiner Struktur an und trag die echten Sätze ein.</p></div></div>${stEd()}`;
}
function stEd(){
  const used=id=>S.p.filter(p=>p.stufe===id).length;
  return `${S.st.length?'':empty('Noch keine Karrierestufen. Leg die erste Stufe an.','<button type="button" class="btn pri" data-act="addst">Erste Stufe anlegen</button>')}
  <section class="panel">${S.st.map((s,i)=>`<div class="srow"><span class="ord">${i+1}</span><input aria-label="Name Stufe ${esc(i+1)}" data-sn="${esc(i)}" value="${esc(s.name)}"><label class="mini">Ziel Einh./Woche<input type="number" min="0" inputmode="numeric" data-sz="${esc(i)}" value="${esc(s.ziel)}"></label><label class="mini">Grundprov. €/Einheit<input type="number" min="0" step="0.5" inputmode="decimal" data-se="${esc(i)}" value="${esc(s.eur??0)}"></label><label class="mini">Erfolgsprov. €/Einheit<input type="number" min="0" step="0.5" inputmode="decimal" data-sf="${esc(i)}" value="${esc(s.erf??0)}"></label><label class="mini">Differenz-Satz €/Einheit<input type="number" min="0" step="0.5" inputmode="decimal" data-sd="${esc(i)}" value="${esc(s.dif??'')}" placeholder="auto ${rate(s).toLocaleString('de-DE')}"></label><button type="button" class="ico" data-mv="${esc(i)},-1" aria-label="Nach oben" ${i?'':'disabled'}>↑</button><button type="button" class="ico" data-mv="${esc(i)},1" aria-label="Nach unten" ${i<S.st.length-1?'':'disabled'}>↓</button><button type="button" class="btn ghost" data-rm="${esc(i)}" ${used(s.id)?'disabled title="Wird noch verwendet"':''}>${used(s.id)?`${used(s.id)} in dieser Stufe`:'Entfernen'}</button></div>`).join('')}
  <p style="margin-top:16px"><button type="button" class="btn" data-act="addst">Stufe hinzufügen</button></p>
  <p class="note"><b>Differenz-Satz €/Einheit:</b> der Satz je Stufe, mit dem die Differenzprovision gerechnet wird. Leer heißt Grund- plus Erfolgsprovision (grau). Die Kette: Jede Führungskraft bekommt auf die Einheiten eines Partners ihren Satz minus den höchsten Satz zwischen ihr und dem Partner. Beispiel: Gruppenleitung 17 €, darunter Führungskraft 11 €, darunter Partner 6 €. Auf die Einheiten des Partners bekommt die Führungskraft 5 € und die Gruppenleitung 6 €. Die Differenz fließt ins Verdienstziel ein, aufgeschlüsselt je Partner.</p>
  <p class="note">€ pro Einheit = Grundprovision plus Erfolgsprovision je Einheit: trag die echten Sätze je Stufe ein, daraus rechnet das Verdienstziel die nötigen Einheiten.</p><p class="note">Das Wochenziel ist der Standard je Stufe. Pro Partner lässt es sich unter Struktur überschreiben. Änderungen speichern sofort.</p></section>`;
}

const tWho=t=>[t.von,...t.an];
const tBusy=(id,d,ex)=>S.t.filter(t=>t.id!==ex&&t.d===d&&tWho(t).includes(id)&&t.r[id]!=='nein');
const tClash=(ids,d,s,min,ex)=>ids.filter(id=>tBusy(id,d,ex).some(t=>s<t.s+t.min&&t.s<s+min));
const RS={offen:'angefragt',ja:'zugesagt',nein:'abgesagt',neu:'andere Zeit vorgeschlagen'};
const tWhen=t=>`${dLbl(t.d)}, ${hm(t.s)} bis ${hm(t.s+t.min)} Uhr`;
const tIn=()=>S.t.filter(t=>(t.an.includes(me)&&t.r[me]==='offen')||(t.von===me&&t.an.some(a=>t.r[a]==='neu'))).length;
const pc=m=>Math.max(0,Math.min(100,(m-T0)/(T1-T0)*100)),pw=(s,min)=>Math.max(1,pc(s+min)-pc(s));
const tNm=id=>first(PN(id)?.name||'?');
function termine(){
  const byT=(a,b)=>a.d.localeCompare(b.d)||a.s-b.s;
  const inb=S.t.filter(t=>t.an.includes(me)&&t.r[me]==='offen').sort(byT);
  const back=S.t.filter(t=>t.von===me&&t.an.some(a=>t.r[a]==='neu')).sort(byT);
  const sent=S.t.filter(t=>t.von===me&&t.an.some(a=>t.r[a]==='offen')).sort(byT);
  const n=inb.length+back.reduce((a,t)=>a+t.an.filter(x=>t.r[x]==='neu').length,0);
  const days=[0,1,2,3,4,5].map(i=>dIso(tw,i));
  const ev=t=>{const st=t.ext?'ext':t.r[me]!=='ja'?'ask':t.an.some(a=>t.r[a]!=='ja')?'wait':'ok',top=(Math.max(T0,t.s)-T0)/60,h=Math.max(.5,(Math.min(T1,t.s+t.min)-Math.max(T0,t.s))/60),mit=tWho(t).filter(x=>x!==me);
    return `<button type="button" class="ev ${esc(st)}${tsel===t.id?' on':''}" data-tsel="${esc(t.id)}" style="--t:${esc(top)};--h:${esc(h)}"><b>${hm(t.s)}</b> ${esc(t.titel)}${mit.length?`<small>mit ${esc(mit.length>2?mit.length+' Personen':mit.map(tNm).join(', '))}</small>`:''}${t.no?.length?`<small>${t.no.length} ${t.no.length===1?'Notiz':'Notizen'}</small>`:''}</button>`};
  const day=d=>`<div class="cday${d===TODAY?' today':''}"><b>${dLbl(d)}</b><div class="cbody">${S.t.filter(t=>t.d===d&&tWho(t).includes(me)&&t.r[me]!=='nein').sort(byT).map(ev).join('')}</div></div>`;
  const x=tsel&&S.t.find(t=>t.id===tsel);
  const det=x?`<section class="panel wide tdet"><div class="ch"><h2>${esc(x.titel)}</h2>${x.art!==x.titel?`<span class="when">${esc(x.art)}</span>`:''}</div><p>${tWhen(x)} · ${esc(x.ort)}</p><ul class="tlist">${tWho(x).map(id=>`<li style="display:flex;justify-content:space-between;gap:12px"><span>${esc(PN(id)?.name||'?')}${id===x.von?' <small>lädt ein</small>':''}</span><small class="${x.r[id]==='nein'?'neg':x.r[id]==='ja'?'pos':''}">${RS[x.r[id]]}${x.r[id]==='neu'&&x.vs[id]?`: ${dLbl(x.vs[id].d)} ${hm(x.vs[id].s)}`:''}</small></li>`).join('')}</ul>${x.notiz?`<p class="note">Notiz: ${esc(x.notiz)}</p>`:''}<p class="tact" style="margin-top:12px">${icsOk(x)?`<button type="button" class="btn pri" data-act="icsone" data-id="${esc(x.id)}">In Outlook übernehmen</button>`:''}${x.ext?'<small>Aus Outlook übernommen, blockiert nur die Zeit.</small>':x.von===me?`<button type="button" class="btn" data-tdel="${esc(x.id)}">Termin absagen</button>`:x.r[me]==='ja'?`<button type="button" class="btn" data-tr="${esc(x.id)},nein">Doch absagen</button>`:''}</p>${x.ext?'':`<div class="pnotes"><h3 class="azh" style="margin-top:0">Notizen${x.no?.length?` <small>${x.no.length}</small>`:''}</h3>${(x.no||[]).slice().reverse().map(n=>`<div class="pn"><p>${esc(n.x)}</p><small>${esc(tNm(n.by))} · ${dShort(n.d)}, ${esc(n.t)} Uhr</small>${n.by===me&&x.von===me?`<button type="button" class="lnk" data-tndel="${esc(x.id)},${esc(n.id)}">Löschen</button>`:''}</div>`).join('')}${x.von!==me?`<p class="note">Notizen schreibt, wer den Termin angelegt hat.</p>`:`<form id="tnf" data-id="${esc(x.id)}"><label class="sr" for="tn-x">Neue Notiz</label><textarea id="tn-x" name="x" rows="2" maxlength="500" required placeholder="Vorbereitung, Ergebnis, nächster Schritt"></textarea><div class="tact"><button class="btn">Notiz speichern</button><small>Strg + Enter speichert</small></div></form>`}<p class="note">Alle Teilnehmer sehen die Notizen. Nur den Anlass notieren, keine Kundennamen oder Gesundheitsdaten.</p></div>`}</section>`:'';
  const req=t=>{const c=tClash([me],t.d,t.s,t.min,t.id).length;return `<li><div><b>${esc(PN(t.von)?.name||'?')}</b> <small>fragt an</small><br>${esc(t.titel)}<br><small>${tWhen(t)} · ${esc(t.ort)}${t.an.length>1?` · mit ${t.an.length} Personen`:''}</small>${c?'<br><small class="neg">Du hast um diese Zeit schon einen Termin.</small>':''}${t.notiz?`<br><small>Notiz: ${esc(t.notiz)}</small>`:''}${t.no?.length?`<br><small class="plast">Letzte Notiz: ${esc(t.no.at(-1).x)}</small>`:''}</div><div class="tact"><button type="button" class="btn pri" data-tr="${esc(t.id)},ja">Zusagen</button><button type="button" class="btn" data-tv="${esc(t.id)}" aria-expanded="${esc(tvo===t.id)}">Andere Zeit</button><button type="button" class="btn ghost" data-tr="${esc(t.id)},nein">Absagen</button></div>${tvo===t.id?`<form class="inline" id="tvs" data-id="${esc(t.id)}"><div class="field"><label for="tv-d">Datum</label><input id="tv-d" name="d" type="date" min="${esc(TODAY)}" value="${esc(t.d)}" required></div><div class="field"><label for="tv-s">Uhrzeit</label><input id="tv-s" name="s" type="time" step="900" value="${esc(hm(t.s))}" required></div><button class="btn pri">Vorschlagen</button></form>`:''}</li>`};
  const cp=t=>t.an.filter(a=>t.r[a]==='neu').map(a=>`<li><div><b>${esc(PN(a)?.name||'?')}</b> <small>schlägt eine andere Zeit vor</small><br>${esc(t.titel)}<br><small>statt ${tWhen(t)}</small><br><b class="pos">${dLbl(t.vs[a].d)}, ${hm(t.vs[a].s)} Uhr</b></div><div class="tact"><button type="button" class="btn pri" data-tacc="${esc(t.id)},${esc(a)}">Übernehmen</button><button type="button" class="btn ghost" data-tdel="${esc(t.id)}">Anfrage zurückziehen</button></div></li>`).join('');
  const fk=P(me)?.fk,cand=[...S.p.filter(p=>p.aktiv&&p.id!==me),...UPL.filter(u=>u.id!==me&&!P(u.id))],d0=tw>NOW?dIso(tw,0):dIso(NOW,4);
  return `<div class="head"><div><h1>${n?`${n} ${n===1?'Anfrage wartet':'Anfragen warten'} auf dich`:'Termine'}</h1><p class="sub">Termine mit Führungskraft und Team anfragen, wie in Outlook. Im CRM steht nur der Anlass, keine Kundendaten.</p></div><button type="button" class="btn pri" data-act="tnew">Termin anfragen</button></div>
  <div class="cols tpage"><div><section class="panel"><div class="ch"><h2>${kw(tw)}: ${dLbl(days[0])} bis ${dLbl(days[5])}</h2><div class="seg"><button type="button" class="ico" data-tw="-1" aria-label="Vorige Woche" ${tw<=NOW-2?'disabled':''}>‹</button><button type="button" class="chip" data-tw="0">Heute</button><button type="button" class="ico" data-tw="1" aria-label="Nächste Woche" ${tw>=LAST?'disabled':''}>›</button></div></div>
    <p class="legend" style="margin-top:8px"><span><i class="kev ok"></i>bestätigt</span><span><i class="kev wait"></i>wartet auf Antwort</span><span><i class="kev ask"></i>Anfrage an dich</span>${S.t.some(t=>t.ext&&t.von===me)?'<span><i class="kev ext"></i>aus Outlook</span>':''}</p>${S.t.some(t=>tWho(t).includes(me))?'':'<div class="empty"><p class="note">Noch keine Termine. Frag deinen ersten Termin an.</p><button type="button" class="btn pri" data-act="tnew">Ersten Termin anfragen</button></div>'}
    <div class="cal"><div class="chrs" aria-hidden="true"><b></b><div>${Array.from({length:13},(_,i)=>`<span style="--t:${esc(i)}">${i+8}</span>`).join('')}</div></div>${days.map(day).join('')}</div></section>${det}
  <section class="panel wide" id="treqp"><h2>Termin anfragen</h2><form id="treq" class="form">
    <fieldset class="span tppl"><legend>Mit wem</legend>${cand.map(p=>`<label class="pchip"><input type="checkbox" name="an" value="${esc(p.id)}"${p.id===fk?' checked':''}>${esc(first(p.name))}</label>`).join('')}</fieldset>
    <div class="field span"><label for="tr-a">Worum geht es</label><select id="tr-a" name="art">${opts(TART.map(a=>[a,a]),fk?'Begleitung Kundentermin':'Coaching-Gespräch')}</select></div>
    <div class="field"><label for="tr-d">Datum</label><input id="tr-d" name="d" type="date" min="${esc(TODAY)}" value="${esc(d0)}" required></div>
    <div class="field"><label for="tr-s">Beginn</label><input id="tr-s" name="s" type="time" step="900" min="08:00" max="20:30" value="10:00" required></div>
    <div class="field"><label for="tr-m">Dauer</label><select id="tr-m" name="min">${opts([['30','30 Minuten'],['45','45 Minuten'],['60','1 Stunde'],['90','1,5 Stunden'],['120','2 Stunden']],'60')}</select></div>
    <div class="field"><label for="tr-o">Ort</label><select id="tr-o" name="ort">${opts(TORT.map(a=>[a,a]),'Beim Kunden')}</select></div>
    <div class="field span"><label for="tr-n">Notiz (optional)</label><input id="tr-n" name="notiz" maxlength="140" placeholder="Nur Anlass, z. B. Erstberatung Altersvorsorge"></div>
    <div class="span" id="fb" aria-live="polite"></div>
    <div class="span"><button class="btn pri">Anfrage senden</button></div></form><p class="note">Keine Kundennamen eintragen: Im CRM steht nur der Anlass. Zugesagte Termine übernimmst du mit „In Outlook übernehmen“ als Kalenderdatei.</p></section></div>
  <aside><section class="panel tin"><h2>Anfragen an dich</h2>${inb.length?`<ul class="tlist">${inb.map(req).join('')}</ul>`:'<p class="note">Keine offenen Anfragen.</p>'}</section>
  ${back.length?`<section class="panel"><h2>Gegenvorschläge</h2><ul class="tlist">${back.map(cp).join('')}</ul></section>`:''}
  ${sent.length?`<section class="panel"><h2>Deine offenen Anfragen</h2><ul class="tlist">${sent.map(t=>`<li><div>${esc(t.titel)}<br><small>${tWhen(t)}</small><br><small>${t.an.map(a=>`${esc(tNm(a))}: ${RS[t.r[a]]}`).join(' · ')}</small></div></li>`).join('')}</ul></section>`:''}
${olBox()}
</aside></div>`;
}
function fbUpd(){
  const f=$('#treq'),box=$('#fb');if(!f||!box)return;
  const g=k=>f.elements[k].value,ids=[me,...[...f.querySelectorAll('[name=an]:checked')].map(x=>x.value)],d=g('d'),s=mOf(g('s')),min=+g('min');
  if(!d){box.innerHTML='';return}
  const cl=tClash(ids,d,s,min),who=id=>id===me?'Du':esc(tNm(id));
  box.innerHTML=`<div class="fb"><div class="fbh"><b>Verfügbarkeit ${dLbl(d)}</b><small>8 bis 21 Uhr</small></div>${ids.map(id=>`<div class="fbr"><span>${who(id)}</span><span class="fbt">${tBusy(id,d).map(t=>`<i style="left:${esc(pc(t.s))}%;width:${esc(pw(t.s,t.min))}%"></i>`).join('')}<em class="${cl.includes(id)?'x':''}" style="left:${esc(pc(s))}%;width:${esc(pw(s,min))}%"></em></span></div>`).join('')}<p class="note">${cl.length?`<span class="neg">Belegt: ${cl.map(id=>id===me?'du':esc(tNm(id))).join(', ')}.</span>`:'Alle sind zu dieser Zeit frei.'}</p>${cl.length?'<button type="button" class="btn" data-act="tfree" style="margin-top:8px">Nächste freie Zeit finden</button>':''}</div>`;
}
function tFree(){
  const f=$('#treq'),g=k=>f.elements[k].value,ids=[me,...[...f.querySelectorAll('[name=an]:checked')].map(x=>x.value)],min=+g('min');
  let d=g('d')||TODAY,s=mOf(g('s'));
  for(let i=0;i<21;i++){
    if(new Date(d+'T00:00Z').getUTCDay())for(let m=Math.max(T0,s);m+min<=T1;m+=15)if(!tClash(ids,d,m,min).length){f.elements.d.value=d;f.elements.s.value=hm(m);fbUpd();toast(`Frei: ${dLbl(d)}, ${hm(m)} Uhr`);return}
    d=new Date(Date.parse(d+'T00:00Z')+864e5).toISOString().slice(0,10);s=T0}
  toast('In den nächsten drei Wochen ist nichts frei');
}
// Call the Client: Gesprächstraining. Die Figur spielt Claude, ob es einen Termin gibt, entscheidet die App
// (Vertrauen, gelöste Einwände, genannter Nutzen). Sprechen und Vorlesen nur, wo die Plattform es anbietet.
const AI={s:undefined,d:null,t:null};
if(!PILOT&&window.claude&&claude.use){
  claude.use('sample').then(x=>{AI.s=x;if(cur==='coach')render()},()=>{AI.s=null;if(cur==='coach')render()});
  claude.use('tts').then(x=>{AI.t=x;if(cur==='coach')render()},()=>{});
  claude.use('dictation').then(x=>{AI.d=x;if(!x)return;
    x.onFinal(({text})=>{cc.draft=(cc.draft+text).replace(/^\s+/,'');const ta=$('#cc-in');if(ta)ta.value=cc.draft;const p=$('#cc-part');if(p)p.textContent=''});
    x.onPartial(({text})=>{const p=$('#cc-part');if(p)p.textContent=text});
    x.onState(({state})=>{const b=$('#cc-mic');if(b){const on=state!=='idle';b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}});
    if(cur==='coach')render()},()=>{});
}else AI.s=null;
const SC={
 empf:{t:'Empfehlung anrufen',name:'Stefan Meier',kurz:'Stefan Meier, 34, Elektriker',ziel:'Ersttermin vereinbaren',voice:'rounded',vt:5,hallo:'Ja, Meier?',
  fig:'Stefan Meier, 34, Elektriker in Pegnitz, verheiratet, eine Tochter (2). Bodenständig, freundlich, aber vorsichtig bei allem, was nach Verkauf klingt. Siezt Fremde.',
  sit:'Sein Arbeitskollege Tobias hat dich empfohlen und ihm kurz Bescheid gesagt. Er ist gerade nach Feierabend zuhause und erwartet den Anruf nicht.',
  ew:{zeit:'Gerade ist bei mir echt viel los.',berater:'Ich hab schon jemanden bei der Sparkasse.',verkauf:'Ihr wollt doch am Ende eh nur was verkaufen.',mail:'Schicken Sie mir doch einfach was per Mail.',frau:'Das muss ich erst mit meiner Frau besprechen.'}},
 gf:{t:'Geschäftsführerin',name:'Claudia Hofmann',kurz:'Claudia Hofmann, Schreinerei, 24 Leute',ziel:'Termin zu bAV oder BKV',voice:'airy',vt:2,hallo:'Schreinerei Hofmann, Hofmann am Apparat.',
  fig:'Claudia Hofmann, 51, Geschäftsführerin einer Schreinerei mit 24 Mitarbeitern in Auerbach. Pragmatisch, wenig Zeit, sucht händeringend Fachkräfte. Siezt.',
  sit:'Kein bisheriger Kontakt. Der Anrufer meldet sich wegen betrieblicher Vorsorge als Vorteil für die Mitarbeiter (Firmenkontakt). Sie steht gerade in der Werkstatt.',
  ew:{zeit:'Ich hab genau zwei Minuten.',kosten:'Und was kostet mich das?',aufwand:'Noch mehr Bürokratie, nein danke.',innung:'Da haben wir schon was über die Innung.',mail:'Schicken Sie mir Unterlagen, ich schau dann.'}},
 hr:{t:'Personaler',name:'Daniel Krämer',kurz:'Daniel Krämer, Personalleiter, 140 Leute',ziel:'Termin mit Personal und Geschäftsführung',voice:'glassy',vt:4,hallo:'Krämer, Personal, grüß Gott.',
  fig:'Daniel Krämer, 38, Personalleiter bei einem Logistikbetrieb mit 140 Mitarbeitern in Bayreuth. Sachlich, offen, aber skeptisch beim Aufwand für seine Abteilung. Siezt.',
  sit:'Er hat auf eine Mail des Anrufers geantwortet: Rufen Sie gern mal an. Ein Thema ist, dass die Firma Fahrer und Lageristen an die Konkurrenz verliert.',
  ew:{aufwand:'Meine Abteilung ist eh schon am Limit.',chef:'Entscheiden tut das am Ende die Geschäftsführung.',anbieter:'Wir haben schon einen bAV-Anbieter, nur macht kaum einer mit.',daten:'Mitarbeiterdaten geben wir nicht raus.',budget:'Fürs nächste Jahr ist das Budget eigentlich verteilt.'}}};
const LV=[{n:'Einsteiger',k:2,thr:5,g:4,off:0},{n:'Profi',k:3,thr:7,g:3,off:-1},{n:'Härtefall',k:4,thr:8,g:2,off:-2}];
const CA=[['einstieg','Einstieg'],['fragen','Fragen statt Vortrag'],['nutzen','Nutzen für die Person'],['einwand','Einwandbehandlung'],['termin','Terminvorschlag'],['ton','Ton und Augenhöhe']];
let cc={sc:'empf',lv:0,phase:'setup',msgs:[],st:null,busy:false,draft:'',fb:null,fbErr:'',err:'',demo:false,spk:true};
const mood=v=>v<=3?'abweisend':v<=5?'skeptisch':v<=7?'offen':'interessiert';
const ccFrei=()=>{const st=cc.st;return st.vt>=LV[cc.lv].thr&&Object.values(st.ew).every(x=>x==='geloest')&&st.nutzen};
const ccLog=n=>cc.msgs.filter(m=>m.r!=='sys').map(m=>`${m.r==='p'?'Anrufer':n}: ${m.t}`).join('\n');
const ccAnteil=()=>{const w=r=>cc.msgs.filter(m=>m.r===r).reduce((a,m)=>a+m.t.split(/\s+/).length,0),p=w('p'),k=w('k');return p+k?Math.round(p/(p+k)*100):0};
const ccErr=e=>{const c=e?.code;if(['not_granted','sampling_disabled','not_declared','capability_disabled','capability_removed'].includes(c)){AI.s=null;return 'Das KI-Gespräch ist in dieser Ansicht nicht verfügbar.'}
  return c==='rate_limited'?'Gerade zu viele Anfragen. Bitte kurz warten und nochmal senden.':c==='refused'?'Darauf antwortet die Figur nicht. Bitte anders formulieren.':'Verbindung unterbrochen. Bitte nochmal senden.'};
function ccSay(t){if(AI.t&&cc.spk)AI.t.speak(t,{voice:SC[cc.sc].voice,language:'de'}).catch(()=>{})}
function ccStart(){
  const s=SC[cc.sc],L=LV[cc.lv],ids=Object.keys(s.ew).sort(()=>Math.random()-.5).slice(0,L.k);
  Object.assign(cc,{phase:'call',demo:false,busy:false,draft:'',fb:null,fbErr:'',err:'',msgs:[{r:'k',t:s.hallo}],st:{vt:Math.max(0,s.vt+L.off),g:L.g,ew:Object.fromEntries(ids.map(i=>[i,'offen'])),nutzen:false,termin:false,auf:false}});
  render();scrollTo(0,0);ccSay(s.hallo);$('#cc-in')?.focus();
}
function ccPrompt(fr){
  const s=SC[cc.sc],L=LV[cc.lv],st=cc.st;
  return `Du spielst in einem Telefontraining für Vermögensberater eine Figur. Bleib immer in der Rolle. Du hilfst dem Anrufer nie, gibst keine Tipps und sprichst nie über das Training.
FIGUR: ${s.fig}
SITUATION: ${s.sit}
SCHWIERIGKEIT: ${L.n}
DEINE VERDECKTEN EINWÄNDE (bring sie nach und nach natürlich ein, nicht alle auf einmal; formuliere sie in eigenen Worten):
${Object.keys(st.ew).map(i=>`- ${i}: ${s.ew[i]}`).join('\n')}
AKTUELLER STAND: Vertrauen ${st.vt} von 10. Einwände: ${Object.entries(st.ew).map(([i,v])=>`${i} = ${v}`).join(', ')}. Geduld: ${st.g}. FREIGABE FÜR TERMIN: ${fr?'ja':'nein'}.
REGELN:
- Sprich wie ein echter Mensch am Telefon: kurz (1 bis 3 Sätze), natürlich, passend zur Figur, gern mit "hm" oder "naja".
- Stimme einem Termin NUR zu, wenn die FREIGABE ja ist UND der Anrufer einen konkreten Tag mit Uhrzeit vorschlägt. Ist die FREIGABE nein, weiche glaubwürdig aus oder bring einen noch nicht gelösten Einwand. Sag dann nicht zu, auch nicht halb.
- Ein Einwand gilt nur als gelöst, wenn der Anrufer wirklich darauf eingeht: Verständnis zeigt und einen passenden Grund oder Nutzen nennt. Übergeht er ihn, bleibt er offen.
- Vertrauen steigt durch gute Fragen zu deiner Lage, Zuhören und ehrlichen Nutzen für dich. Es sinkt durch Druck, Floskeln, Monologe und Fachbegriffe ohne Bezug zu dir.
- Ist die Geduld bei 1 und der Anrufer macht wieder Druck, beende das Gespräch höflich.
- Nenne nie konkrete Produkte, Tarife, Preise oder Renditen.
VERLAUF:
${ccLog('Du')}
Antworte NUR mit JSON in dieser Form:
{"antwort":"deine nächste Aussage","vertrauen":0,"einwand_vorgebracht":null,"einwand_geloest":null,"druck":false,"nutzen":false,"termin_zugesagt":false}
vertrauen: Veränderung durch die letzte Aussage des Anrufers, ganze Zahl von -2 bis 2. einwand_vorgebracht und einwand_geloest: die id eines Einwands oder null. druck: true, wenn die letzte Aussage drängelt. nutzen: true, wenn der Anrufer einen konkreten Nutzen für genau dich genannt hat. termin_zugesagt: true nur, wenn du gerade einem konkreten Termin zugestimmt hast.`;
}
async function ccSend(){
  const txt=(cc.draft||'').trim();if(!txt||cc.busy||cc.phase!=='call'||!AI.s)return;
  if(AI.d?.active())AI.d.stop().catch(()=>{});
  cc.msgs.push({r:'p',t:txt});cc.draft='';cc.err='';cc.busy=true;render();
  const s=SC[cc.sc],st=cc.st,fr=ccFrei();let end=false;
  try{
    const j=await AI.s.json(ccPrompt(fr),{cache:false,effort:'low'});
    st.vt=Math.max(0,Math.min(10,st.vt+Math.max(-2,Math.min(2,Math.round(+j.vertrauen||0)))));
    if(j.einwand_vorgebracht&&st.ew[j.einwand_vorgebracht]==='offen')st.ew[j.einwand_vorgebracht]='vorgebracht';
    if(j.einwand_geloest&&st.ew[j.einwand_geloest]==='vorgebracht')st.ew[j.einwand_geloest]='geloest';
    if(j.nutzen)st.nutzen=true;
    if(j.druck)st.g--;
    const ant=String(j.antwort||'').trim()||'Hm.';
    cc.msgs.push({r:'k',t:ant});ccSay(ant);
    if(j.termin_zugesagt&&fr){st.termin=true;cc.msgs.push({r:'sys',t:'Termin vereinbart'});end=true}
    else if(st.g<=0){st.auf=true;cc.msgs.push({r:'sys',t:`${s.name} hat aufgelegt`});end=true}
  }catch(e){cc.msgs.pop();cc.draft=txt;cc.err=ccErr(e)}
  cc.busy=false;
  if(end)ccEnd();else{render();$('#cc-in')?.focus()}
}
function ccEnd(){
  if(cc.phase!=='call')return;
  if(AI.d?.active())AI.d.stop().catch(()=>{});
  cc.phase='fb';cc.fb=null;cc.fbErr='';
  if(cc.msgs.filter(m=>m.r==='p').length<2){cc.fb={kurz:true};render();return}
  render();scrollTo(0,0);ccEval();
}
async function ccEval(){
  const s=SC[cc.sc],L=LV[cc.lv],st=cc.st;
  const p=`Du bist ein erfahrener Telefon-Coach für Vermögensberater. Du duzt den Anrufer, bist direkt und wertschätzend, ohne Floskeln und ohne Lob ohne Grund. Bewerte das folgende Übungstelefonat.
SZENARIO: ${s.t}. Figur: ${s.fig} Situation: ${s.sit}
ZIEL DES ANRUFERS: ${s.ziel}. SCHWIERIGKEIT: ${L.n}.
ERGEBNIS: ${st.termin?'Termin vereinbart':st.auf?'Die Figur hat aufgelegt':'Kein Termin, der Anrufer hat das Gespräch beendet'}. Redeanteil des Anrufers: ${ccAnteil()} %.
EINWÄNDE DER FIGUR: ${Object.entries(st.ew).map(([i,v])=>`${s.ew[i]} (${v==='geloest'?'gelöst':v==='vorgebracht'?'vorgebracht, nicht gelöst':'nicht vorgebracht'})`).join('; ')}.
BEWERTE SECHS BEREICHE von 1 bis 5 nach diesem Maßstab:
einstieg: 1 = kein Grund des Anrufs; 3 = Name und Grund genannt; 5 = Bezug (Empfehlung oder Anlass) und Erlaubnisfrage in den ersten Sätzen.
fragen: 1 = nur erzählt; 3 = einige Fragen; 5 = offene Fragen, Antworten aufgegriffen, Redeanteil unter 60 %.
nutzen: 1 = Produkte oder Floskeln; 3 = allgemeiner Nutzen; 5 = Nutzen für genau diese Person, mit ihren Worten.
einwand: 1 = übergangen oder gestritten; 3 = eingegangen, aber dünn; 5 = Verständnis, Rückfrage, passende Antwort, zurück zum Ziel.
termin: 1 = kein Vorschlag; 3 = offene Frage wie "wann passt es"; 5 = konkreter Vorschlag mit Alternative und festgemacht.
ton: 1 = Druck; 3 = freundlich, aber unsicher; 5 = Augenhöhe, ruhig, verbindlich.
Zitate nur wörtlich aus Aussagen des Anrufers. Keine Produkte, Tarife oder Renditen.
VERLAUF:
${ccLog(s.name)}
Antworte NUR mit JSON:
{"ergebnis":"ein Satz, warum es einen oder keinen Termin gab","punkte":{"einstieg":3,"fragen":3,"nutzen":3,"einwand":3,"termin":3,"ton":3},"staerke":{"zitat":"wörtlich","warum":"ein bis zwei Sätze"},"hebel":[{"zitat":"wörtlich","besser":"was er stattdessen sagen kann, als konkrete Formulierung"}],"fazit":"ein ehrlicher, motivierender Satz"}
hebel: genau zwei Einträge.`;
  try{cc.fb=await AI.s.json(p,{cache:false,effort:'medium'})}catch(e){cc.fbErr=ccErr(e)}
  if(cur==='coach')render();
}
// Beispiel für Ansichten ohne KI-Zugang (öffentlicher Link): ein fertig ausgewertetes Gespräch
const CC_EX=[['k','Ja, Meier?'],['p','Hallo Herr Meier, hier ist Anna Krüger von der Rocket Crew. Der Tobias hat mir Ihre Nummer gegeben, er meinte, er hat Ihnen schon Bescheid gesagt?'],['k','Ah ja, der Tobias. Hm, hat er mal erwähnt. Worum geht es denn?'],['p','Ich helfe Familien hier in der Region, ihre Finanzen einmal sauber zu sortieren. Wir könnten uns ja mal zusammensetzen, wie wäre es nächste Woche?'],['k','Naja, ehrlich gesagt hab ich da schon jemanden bei der Sparkasse. Und gerade ist eh viel los.'],['p','Verstehe ich. Darf ich fragen, wann Sie mit Ihrem Berater zuletzt alles zusammen angeschaut haben, also Absicherung, Vorsorge und das, was mit Ihrer Tochter dazugekommen ist?'],['k','Puh. Alles zusammen? Eigentlich nie. Da ging es immer nur um einzelne Sachen.'],['p','Genau da setze ich an. Beim Tobias liefen am Ende zwei Verträge doppelt. Das schauen wir uns in einer Stunde in Ruhe an, unverbindlich. Passt Ihnen Dienstag um 18 Uhr oder lieber Donnerstag um 19 Uhr?'],['k','Hm. Das muss ich eigentlich erst mit meiner Frau besprechen.'],['p','Das finde ich gut, es geht ja um Sie beide. Dann planen wir es gleich so, dass Ihre Frau dabei ist. Wäre Donnerstag um 19 Uhr bei Ihnen zuhause machbar?'],['k','Donnerstag um sieben, ja, das könnte gehen. Ich frag sie heute Abend.'],['p','Prima. Ich schicke Ihnen meine Nummer per SMS, und Sie geben mir bis Freitag kurz Bescheid. Passt das?'],['k','Ja, passt. Machen wir so.']];
const CC_EXFB={ergebnis:'Fast-Zusage: Donnerstag 19 Uhr steht, unter Vorbehalt der Frau, mit fester Rückmeldung bis Freitag.',punkte:{einstieg:5,fragen:3,nutzen:4,einwand:4,termin:4,ton:4},
  staerke:{zitat:'Darf ich fragen, wann Sie mit Ihrem Berater zuletzt alles zusammen angeschaut haben',warum:'Du hast den Einwand mit der Sparkasse nicht bekämpft, sondern eine Frage gestellt, die ihm die Lücke selbst zeigt.'},
  hebel:[{zitat:'Wir könnten uns ja mal zusammensetzen, wie wäre es nächste Woche?',besser:'Zu früh und zu vage. Erst eine Frage zu seiner Lage, dann konkret: Passt Ihnen Dienstag um 18 Uhr oder Donnerstag um 19 Uhr?'},{zitat:'Ich helfe Familien hier in der Region, ihre Finanzen einmal sauber zu sortieren.',besser:'Mach es persönlich: Der Tobias meinte, bei Ihnen ist mit der Kleinen einiges dazugekommen. Haben Sie das schon mal alles zusammen anschauen lassen?'}],
  fazit:'Starkes Gespräch auf Profi-Stufe. Plan die Partnerin nächstes Mal gleich mit ein, dann wird aus der Fast-Zusage ein fester Termin.'};
function ccDemo(){Object.assign(cc,{sc:'empf',lv:1,phase:'fb',demo:true,busy:false,err:'',fbErr:'',msgs:CC_EX.map(([r,t])=>({r,t})),st:{termin:false,auf:false},fb:CC_EXFB});render();scrollTo(0,0)}
function ccAct(a){
  if(a==='start'){if(AI.s)ccStart()}
  else if(a==='demo')ccDemo();
  else if(a==='end'){AI.t?.stop().catch(()=>{});ccEnd()}
  else if(a==='again'){if(cc.demo||!AI.s){cc.phase='setup';render();scrollTo(0,0)}else ccStart()}
  else if(a==='new'){cc.phase='setup';render();scrollTo(0,0)}
  else if(a==='spk'){cc.spk=!cc.spk;if(!cc.spk)AI.t?.stop().catch(()=>{});render()}
  else if(a==='mic'){const d=AI.d;if(!d)return;
    if(d.active())d.stop().catch(()=>{});
    else{AI.t?.stop().catch(()=>{});d.start({language:'de'}).catch(e=>{if(['not_granted','unavailable'].includes(e.code)){AI.d=null;render()}if(e.code!=='stopped')toast(e.code==='not_granted'?'Mikrofon nicht erlaubt, bitte tippen':'Diktat gerade nicht möglich, bitte tippen')})}}
}
document.addEventListener('input',e=>{if(e.target.id==='cc-in')cc.draft=e.target.value});
document.addEventListener('keydown',e=>{if(e.target.id==='cc-in'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ccSend()}});
const ICO={mic:'<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',spk:'<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4.5 4.5 0 0 1 0 6"/></svg>'};
function coach(){
  const s=SC[cc.sc],L=LV[cc.lv];
  const head=`<div class="head"><div><h1>Call the Client</h1><p class="sub">Übe Telefonate mit einer KI-Figur. Sie sagt erst zu, wenn Vertrauen da ist und ihre Einwände gelöst sind. Danach wertet dich der Coach aus.</p></div></div>`;
  if(cc.phase==='setup'){
    const av=AI.s===undefined?'KI-Zugang wird geprüft.':AI.s===null?'In dieser Ansicht ist das KI-Gespräch nicht verfügbar, dafür braucht es ein eigenes Claude-Konto. Das Beispielgespräch zeigt, wie Anruf und Auswertung aussehen.':`Läuft über dein Claude-Konto, beim ersten Anruf fragt Claude einmal nach Erlaubnis.${AI.d?' Du kannst sprechen oder tippen.':' Sprechen geht in Chrome und in der Claude-App, sonst tippst du.'}`;
    return `${head}<section class="panel ccset"><h2>Wen rufst du an?</h2><div class="scg">${Object.entries(SC).map(([k,x])=>`<button type="button" class="sccard${k===cc.sc?' on':''}" data-ccsc="${esc(k)}" aria-pressed="${esc(k===cc.sc)}"><b>${x.t}</b><span>${x.kurz}</span><small>Ziel: ${x.ziel}</small></button>`).join('')}</div>
    <h2>Wie schwer?</h2><div class="seg" role="group" aria-label="Schwierigkeit">${LV.map((l,i)=>`<button type="button" class="chip${i===cc.lv?' on':''}" data-cclv="${esc(i)}" aria-pressed="${esc(i===cc.lv)}">${l.n}</button>`).join('')}</div>
    <div class="brief"><p><b>${s.name}</b></p><p>${s.fig}</p><p>${s.sit}</p><p><small>${L.k} verdeckte Einwände · Geduld ${L.g===4?'hoch':L.g===3?'mittel':'niedrig'}</small></p></div>
    <div class="tact"><button type="button" class="btn pri" data-cc="start" ${AI.s?'':'disabled'}>Anruf starten</button><button type="button" class="btn" data-cc="demo">Beispielgespräch ansehen</button></div>
    <p class="note">${av}</p><p class="note">Alle Figuren sind erfunden. Bitte keine echten Kundendaten nennen.</p></section>`;
  }
  const bubs=cc.msgs.map(m=>m.r==='sys'?`<p class="bub sys">${esc(m.t)}</p>`:`<p class="bub ${m.r==='p'?'me':'ki'}"><small>${m.r==='p'?'Du':esc(s.name)}</small>${esc(m.t)}</p>`).join('');
  if(cc.phase==='call'){
    const st=cc.st;
    return `${head}<section class="panel"><div class="ch"><h2>${esc(s.name)} <small>· ${s.t}, ${L.n}</small></h2><div class="tact">${AI.t?`<button type="button" class="ico" data-cc="spk" aria-pressed="${esc(cc.spk)}" aria-label="Vorlesen ${cc.spk?'aus':'an'}" title="Vorlesen">${ICO.spk}</button>`:''}<button type="button" class="btn" data-cc="end">Auflegen und auswerten</button></div></div>
    <p class="note" style="margin:0 0 10px">Stimmung: <b>${mood(st.vt)}</b></p>
    <div class="cclog" aria-live="polite">${bubs}${cc.busy?`<p class="bub sys">${esc(first(s.name))} überlegt</p>`:''}</div>
    ${cc.err?`<p class="note"><span class="neg">${esc(cc.err)}</span></p>`:''}
    <form id="ccf" class="ccf"><label class="sr" for="cc-in">Was sagst du?</label><textarea id="cc-in" rows="2" placeholder="Was sagst du? (Enter sendet)">${esc(cc.draft)}</textarea>${AI.d?`<button type="button" class="ico" id="cc-mic" data-cc="mic" aria-pressed="false" aria-label="Sprechen">${ICO.mic}</button>`:''}<button class="btn pri" ${cc.busy?'disabled':''}>Senden</button></form>
    <p class="note" id="cc-part"></p></section>`;
  }
  const f=cc.fb,st=cc.st;
  const res=`<div class="calc"><p><small>${cc.demo?'Beispielgespräch · ':''}${s.t}, ${L.n}</small></p><p class="big">${st.termin?'Termin vereinbart':st.auf?'Aufgelegt':cc.demo?'Fast-Zusage':'Kein Termin'}</p>${f?.ergebnis?`<p>${esc(f.ergebnis)}</p>`:''}</div>`;
  let body;
  if(f?.kurz)body='<p>Das Gespräch war zu kurz für eine Auswertung. Ruf nochmal an und bleib dran.</p>';
  else if(cc.fbErr)body=`<p class="neg">${esc(cc.fbErr)}</p>`;
  else if(!f)body='<p class="note">Der Coach hört sich das Gespräch an und wertet aus.</p>';
  else{
    const pk=n=>Math.max(1,Math.min(5,Math.round(+n||1))),hb=(Array.isArray(f.hebel)?f.hebel:[]).slice(0,2);
    body=`<h2>Bewertung</h2>${CA.map(([k,t])=>{const v=pk(f.punkte?.[k]);return `<div class="scr"><span>${t}</span><span class="track"><span class="fill" style="width:${esc(v*20)}%"></span></span><b>${v}/5</b></div>`}).join('')}
    ${cc.demo?'':`<p class="note">Dein Redeanteil: ${ccAnteil()} %</p>`}
    ${f.staerke?.zitat?`<h2 style="margin-top:20px">Das war stark</h2><p class="quote">„${esc(f.staerke.zitat)}“</p><p>${esc(f.staerke.warum||'')}</p>`:''}
    ${hb.length?`<h2 style="margin-top:20px">Das bringt dich weiter</h2>${hb.map(h=>`<div class="hebel"><p class="quote">„${esc(h.zitat||'')}“</p><p><b>So geht es besser:</b> ${esc(h.besser||'')}</p></div>`).join('')}`:''}
    ${f.fazit?`<p class="calc" style="margin-top:16px">${esc(f.fazit)}</p>`:''}`;
  }
  return `${head}<div class="cols"><section class="panel">${res}${body}<div class="tact" style="margin-top:16px">${cc.demo?'':`<button type="button" class="btn pri" data-cc="again">Nochmal, gleiche Figur</button>`}<button type="button" class="btn" data-cc="new">${cc.demo?'Zur Auswahl':'Andere Figur'}</button></div></section>
  <aside><section class="panel"><h2>Gesprächsverlauf</h2><div class="cclog">${bubs}</div></section></aside></div>`;
}
// Vorbelegung der Karrierestufen aus der Demo; Sätze trägt der Gruppenleiter selbst ein
const STUFEN0=()=>[['VM03',30],['Vermögensberater Assistent',45],['Agenturleiter',60],['Geschäftsstellenleiter',90],['Regionalgeschäftsstellenleiter',120],['Regionaldirektion 1',150],['Regionaldirektion 2',180],['Direktionsleiter',220]].map(([name,ziel],i)=>({id:'s'+i,name,ziel,eur:Math.round(2+i*12/7),erf:1+i}));
function einrichtung(){
  const n=setup.step,p=P(me),st=S.st.length?S.st:STUFEN0();
  const bar=`<ol class="sust">${['Team','Stufen','Partner'].map((t,i)=>`<li class="${i+1===n?'on':i+1<n?'ok':''}"${i+1===n?' aria-current="step"':''}><span class="num">${i+1}</span>${t}</li>`).join('')}</ol>`;
  const head=`<div class="head"><div><h1>Dein Team einrichten</h1><p class="sub">Schritt ${n} von 3. Alles lässt sich später unter Crew und Stufen ändern.</p></div></div>${bar}`;
  if(n===1)return head+`<section class="panel"><form id="su1" class="form">
    <div class="field"><label for="su-t">Teamname</label><input id="su-t" name="team" required maxlength="80" value="${esc(tname)}"></div>
    <div class="field"><label for="su-n">Dein Name</label><input id="su-n" name="name" required maxlength="100" autocomplete="name" value="${esc(p.name)}"></div>
    <div class="field"><label for="su-s">Deine Karrierestufe</label><select id="su-s" name="stufe">${opts(st.map(s=>[s.id,s.name]),p.stufe)}</select></div>
    <p class="note neg span" id="su-err" role="alert"></p>
    <div><button class="btn pri">Weiter</button></div></form></section>`;
  const nav=(back,next,nt)=>`<div class="tact sunav"><button type="button" class="btn" data-su="${back}">Zurück</button>${n===3&&pwBox()?`<p class="note pwh">${PWHINT}</p>`:''}<button type="button" class="btn pri" data-su="${next}">${nt}</button></div>`;
  if(n===2)return head+`<p class="note" style="margin:0 0 12px">Vorbelegt sind die üblichen Karrierestufen. Trag die echten Sätze ein, auch den Differenz-Satz je Stufe.</p>${stEd()}${nav(1,3,'Weiter')}`;
  return head+`<div class="cols2"><section class="panel"><h2>Partner anlegen</h2>${pForm()}</section><section class="panel">${pwBox()||'<p class="note" style="margin:0">Hier stehen gleich die Startpasswörter der Partner, die du anlegst.</p>'}</section></div>${nav(2,'done','Fertig')}`;
}
// Daten sichern: der kostenlose Tarif macht keine automatischen Sicherungen. Gesichert wird S nach clean(),
// also nur, was dieser Nutzer sehen darf; keine Sitzung, keine Startpasswörter (die liegen nur in auth.js).
const BK=()=>`${LSK}-backup:${me}`,BKH=()=>`${LSK}-backup-aus:${me}`; // pro Mitglied: geteilte Browser
const ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch(e){return null}};
function backup(){
  if(!S)return;if(RO!==null)return toast('Mit dem Lesezugang gibt es keine Sicherung.');clock();const f=`rocket-crew-sicherung-${TODAY}.json`;
  const u=URL.createObjectURL(new Blob([JSON.stringify({app:'Rocket Crew CRM',version:1,erstellt:TODAY,team:tid,mitglied:me,daten:S},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download=f;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000); // sofort freigeben bricht den Download in manchen Browsern ab
  ls(BK(),TODAY);if(cur==='cockpit'){render();focusMain()}toast(`Gesichert als ${f}. Leg die Datei an einem sicheren Ort ab. Bewahre die Datei sicher auf und lösche alte Sicherungen.`);
}
// Montags, wenn die letzte Sicherung fehlt oder älter als 6 Tage ist; Ausblenden gilt für den Tag
function bakHint(){
  if(RO!==null)return '';
  const last=ls(BK());if(new Date(TODAY+'T00:00Z').getUTCDay()!==1||ls(BKH())===TODAY||(last&&dDiff(last,TODAY)<=6))return '';
  return `<section class="panel bak"><p>Montag ist Sicherungstag. Lade dir einmal deine Daten herunter. Bewahre die Datei sicher auf und lösche alte Sicherungen.</p><div class="tact"><button type="button" class="btn pri" data-act="backup">Jetzt sichern</button><button type="button" class="btn ghost" data-act="bakhide">Ausblenden</button></div></section>`;
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-act="backup"],[data-act="bakhide"]');if(!t||!S)return;e.preventDefault();
  if(t.dataset.act==='backup')backup();else{ls(BKH(),TODAY);render();focusMain()}});
// Nach dem Ausblenden ist der fokussierte Knopf weg: Fokus auf die Überschrift oder das erste Panel
function focusMain(){const h=$('#app h1')||$('#app .panel');if(h){h.tabIndex=-1;h.focus()}}
function datenschutz(){return `<div class="head"><h1>Datenschutz</h1></div><section class="panel">${DS_HTML}</section>`}
const R={einrichtung,datenschutz,cockpit:()=>bakHint()+cockpit(),termine,struktur,woche,leads:H(leads),mindmap:H(mindmap),stufen,rechner,umsatz,...(PILOT?{}:{coach,kampagnen:H(kampagnen),anfragen:H(anfragen),report:H(report)})};
const ro=new ResizeObserver(()=>drawTrend());
// Route als Variable statt nur im URL-Hash: im eingebetteten Artifact kommt hashchange verzögert oder gar nicht.
let cur=R[location.hash.slice(1)]?location.hash.slice(1):'cockpit';
export const routes=()=>Object.keys(R),_S=()=>S; // für den Smoke-Test
export function go(r){cur=r;render();try{history.replaceState(null,'','#'+r)}catch(e){}}
let lastR=null,cockSeen=false,bubN=0,bubR=null;const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,EO='cubic-bezier(0.23,1,0.32,1)';
// Einblenden: bei weniger Bewegung nur Deckkraft, sonst 6px Weg
const pop=(el,o={})=>el?.animate([RM?{opacity:0}:{opacity:0,transform:o.from||'translateY(6px)'},{opacity:1,transform:'none'}],{duration:o.d||220,delay:RM?0:(o.delay||0),easing:EO,fill:'backwards'});
const isHub=r=>r==='leads'||NAVHUB[r]==='leads';
function enter(r){
  const an=[],els=[...$('#app').children].filter(el=>!el.classList.contains('htabs'));
  if(lastR&&isHub(r)&&isHub(lastR))els.forEach(el=>an.push(el.animate([{opacity:0},{opacity:1}],{duration:150,easing:EO,fill:'backwards'})));
  else els.slice(0,4).forEach((el,i)=>an.push(pop(el,{delay:i*30})));
  // Erster Cockpit-Besuch: Zahlen zählen hoch, Balken wachsen von links
  if(r==='cockpit'&&!cockSeen){cockSeen=true;
    if(!RM){document.querySelectorAll('#app .row .fill').forEach((el,i)=>an.push(el.animate([{transform:'scaleX(0)'},{transform:'none'}],{duration:600,delay:120+i*40,easing:EO,fill:'backwards'})));
      document.querySelectorAll('#app .kpi b').forEach(b=>{const t=b.firstChild;if(!t||t.nodeType!==3)return;const m=t.nodeValue.match(/^(\s*)(\d+)([\s\S]*)$/);if(!m||+m[2]<3)return;
        const to=+m[2],t0=performance.now(),step=n=>{const k=Math.min(1,(n-t0)/700);t.nodeValue=m[1]+Math.round(to*(1-Math.pow(1-k,3)))+m[3];if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step);setTimeout(()=>{t.nodeValue=m[1]+to+m[3]},1200)})}}
  // Sicherheitsnetz: falls der Browser keine Bilder rendert (Hintergrund-Tab), steht der Inhalt trotzdem da
  setTimeout(()=>an.forEach(x=>{try{x?.finish()}catch(e){}}),1300);
}
function render(){
  if(!S)return; // vor dem Laden gibt es nichts zu zeigen
  if(gsp&&!['woche','umsatz'].includes(cur)){cur='woche';history.replaceState(null,'','#woche')}document.body.classList.toggle('gsp',!!gsp);
  const r=R[cur]&&(cur!=='einrichtung'||(setup&&isL()))?cur:'cockpit';
  if(lastR&&r!==lastR){clearPw();padd=false;ask=null} // Startpasswörter nur, solange die Ansicht offen ist
  ro.disconnect();
  $('#app').innerHTML=(RO===null?'':`<p class="rob"><b>Lesezugang.</b> Du siehst das Team wie ${esc(P(me)?.name||'die Gruppenleitung')}, kannst aber nichts ändern. Termine, Aufgaben und Rechner sind persönlich und hier leer.</p>`)+R[r]();
  if(r!==lastR)enter(r);
  goalCheck(r);
  if(r==='mindmap')requestAnimationFrame(mmLines);
  // Neue Chat-Blasen rutschen einzeln rein
  const lg=$('#app .cclog'),bn=lg?lg.children.length:0;
  if(lg&&r===bubR&&bn>bubN)[...lg.children].slice(bubN).forEach((x,i)=>pop(x,{from:'translateY(8px) scale(.97)',delay:i*70}));
  bubN=bn;bubR=r;
  lastR=r;
  document.querySelectorAll('#nav a:not(.nbrand)').forEach(a=>{const on=a.classList.contains('navm')?!['cockpit','woche','umsatz','struktur'].includes(r):a.getAttribute('href')==='#'+(NAVHUB[r]||r);a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  const t=$('#trend');if(t)ro.observe(t);
  if($('#treq'))fbUpd();
  document.querySelectorAll('.cclog').forEach(l=>l.scrollTop=l.scrollHeight);
}

document.addEventListener('click',e=>{const b=e.target.closest('[data-wed],[data-wmv],[data-wtg],[data-wrst]');if(!b)return;
  const L=wgList();let k=null;
  if('wed' in b.dataset){wEdit=!wEdit;render();if(!wEdit)toast('Startseite gespeichert');return}
  if(b.dataset.wmv){const [kk,d]=b.dataset.wmv.split(','),sh=L.filter(x=>wEdit||x.on),a=sh.findIndex(x=>x.k===kk),o=sh[a+ +d];if(!o)return;const ia=L.indexOf(sh[a]),io=L.indexOf(o);[L[ia],L[io]]=[L[io],L[ia]];k=kk}
  else if(b.dataset.wtg){const x=L.find(x=>x.k===b.dataset.wtg);x.on=!x.on;k=x.k}
  else if('wrst' in b.dataset){const old=JSON.stringify(L);S.hz.wl=null;wgList();save();render();toast('Standard wiederhergestellt',()=>{S.hz.wl=JSON.parse(old);save();render()});return}
  save();render();const el=document.querySelector(`[data-wk="${k}"]`);if(el){pop(el,{from:'scale(.98)'});const f=el.querySelector(b.dataset.wmv?`[data-wmv="${b.dataset.wmv}"]`:'[data-wtg]');(f&&!f.disabled?f:el.querySelector('[data-wtg]'))?.focus()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-mmsel],[data-mmst],[data-mmpipe],[data-mmdel],[data-mmgo],[data-mmfor]');if(!b)return;const d=b.dataset,list=MM()[mmFor]||[],c=list.find(x=>x.id===(d.mmsel||d.mmpipe||d.mmdel||mmSel));
  if(d.mmsel){mmSel=mmSel===d.mmsel?null:d.mmsel;render();if(mmSel){const f=$('#mmf-n')||$('#mmf-nt');f?.focus({preventScroll:true});$('.mmdet')?.scrollIntoView({block:'nearest',behavior:RM?'auto':'smooth'});pop($('.mmdet'),{d:180})}else document.querySelector(`[data-mmsel="${d.mmsel}"]`)?.focus()}
  else if(d.mmst&&c){c.st=d.mmst;save();render();document.querySelector(`[data-mmst="${d.mmst}"]`)?.focus();if(d.mmst==='termin')celebrate(document.querySelector(`[data-mmsel="${c.id}"]`)?.closest('.mmcat'),'Termin',null)}
  else if(d.mmpipe&&c){const l=mmLead(c,mmFor);S.l.push(l);c.pl=l.id;save();render();celebrate($('.mmdet'),'In der Pipeline',null);toast(`${c.n} ist jetzt in der Pipeline`,()=>{S.l=S.l.filter(x=>x!==l);delete c.pl;save();render()})}
  else if(d.mmgo){psel=d.mmgo;pf='alle';go('leads')}
  else if(d.mmfor){mmFor=d.mmfor;mmSel=null;render();scrollTo({top:0,behavior:RM?'auto':'smooth'})}
  else if(d.mmdel&&c){const i=list.indexOf(c);list.splice(i,1);mmSel=null;save();render();toast(`${c.n||'Idee'} gelöscht`,()=>{list.splice(i,0,c);save();render()})}});
document.addEventListener('click',e=>{const g=e.target.closest('[data-gm]');if(!g)return;S.hz||={fok:['','',''],nz:''};S.hz.gm=g.dataset.gm;save();render();document.querySelector(`[data-gm="${g.dataset.gm}"]`)?.focus()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-cwi],[data-cwn],[data-wdel]');if(!b)return;const C=S.hz.cw;
  if(b.dataset.cwi){const [id,i]=b.dataset.cwi.split(','),c=C.find(c=>c.id===id),it=c.it[+i],was=c.it.every(x=>x.d);it.d=!it.d;save();render();document.querySelector(`[data-cwi="${b.dataset.cwi}"]`)?.focus();
    if(!was&&c.it.every(x=>x.d))celebrate(id,'Alles erledigt',`„${c.t}“ ist komplett abgehakt.`)}
  else if(b.dataset.cwn){const [id,d]=b.dataset.cwn.split(','),c=C.find(c=>c.id===id),was=c.n;c.n=Math.max(0,c.n+ +d);save();render();document.querySelector(`[data-cwn="${b.dataset.cwn}"]`)?.focus();
    if(was<c.z&&c.n>=c.z)celebrate(id,'Ziel erreicht',`${c.z} von ${c.z} bei „${c.t}“.`)}
  else{const id=b.dataset.wdel,old=JSON.stringify({cw:S.hz.cw,wl:S.hz.wl}),c=C.find(c=>c.id===id);S.hz.cw=C.filter(x=>x.id!==id);wgList();save();render();toast(`„${c.t}“ gelöscht`,()=>{Object.assign(S.hz,JSON.parse(old));save();render()})}});
// Ziel erreicht: Goldregen aus der Karte, Karte leuchtet kurz auf, Zahl hüpft. Ohne Bewegung nur Leuchten und Hinweis.
// Wochen- bzw. Monatsziel der Einheiten: feiern, sobald es überschritten wird. Bereits erreichte Zeiträume feiern nicht nach.
function goalCheck(r){
  if(r!=='cockpit'||RO!==null)return; // merkt sich den Zielstand bei jedem Zeichnen: beim Lesezugang sonst endlos
  const ps=vis(),ws=per(),n=ws.length||1,z=ps.reduce((a,p)=>a+zielE(p),0)*n;if(!z)return;
  S.hz||={fok:['','',''],nz:''};const C=(S.hz.cel||={});let hit=null;
  for(const [f,lb] of [['ei','eingereicht'],['ab','abgerechnet']]){const v=sumP(ps,ws,f),k=`${me}|${ws.join(',')}${f==='ei'?'':'|ab'}`;
    if(!(k in C))C[k]=v>=z?1:0;else if(C[k]===0&&v>=z){C[k]=1;hit=hit||[v,lb]}else if(C[k]===1&&v<z)C[k]=0}
  save();
  if(hit){const el=$('[data-wk="ziel"]')||$('.kpis.cock .kpi');setTimeout(()=>celebrate(el,cmode==='woche'?'Wochenziel erreicht':'Monatsziel erreicht',`${hit[0]} von ${z} Einheiten ${hit[1]}. Stark, Crew.`),380)}
}
function celebrate(id,title,msg){
  const el=typeof id==='string'?document.querySelector(`[data-wk="${id}"]`):id;if(msg)toast(`${title}: ${msg}`);if(!el)return;
  el.querySelector('.winb')?.remove();const bd=document.createElement('span');bd.className='winb';bd.textContent=title;el.style.position='relative';el.append(bd);
  bd.animate([{opacity:0,transform:'translateY(6px) scale(.9)'},{opacity:1,transform:'none',offset:.15},{opacity:1,offset:.85},{opacity:0}],{duration:4600,easing:EO,fill:'forwards'}).onfinish=()=>bd.remove();
  el.animate([{boxShadow:'0 0 0 0 color-mix(in srgb,var(--acc) 70%,transparent)'},{boxShadow:'0 0 0 10px color-mix(in srgb,var(--acc) 0%,transparent),0 0 60px -6px color-mix(in srgb,var(--acc) 55%,transparent)',offset:.25},{boxShadow:'0 0 0 4px color-mix(in srgb,var(--acc) 30%,transparent),0 0 46px -8px color-mix(in srgb,var(--acc) 45%,transparent)',offset:.6},{boxShadow:'0 0 0 0 transparent'}],{duration:3200,easing:'ease-out'});
  if(RM)return;
  el.animate([{transform:'scale(1)'},{transform:'scale(1.025)',offset:.3},{transform:'scale(1)'}],{duration:500,easing:EO});
  el.querySelector('.cnt b,.pill,.gv,.kpi b,b')?.animate([{transform:'scale(1)'},{transform:'scale(1.35)',offset:.35},{transform:'scale(1)'}],{duration:600,easing:'cubic-bezier(.34,1.56,.64,1)'});
  const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+Math.min(r.height/2,120),cs=getComputedStyle(document.documentElement),acc=cs.getPropertyValue('--acc').trim()||'#C9AA22';
  const cols=[acc,acc,'#fff4c2','#ffffff',`color-mix(in srgb,${acc} 60%,#000)`];
  // Drei Wellen: Explosion aus der Karte, zwei Kanonen aus den unteren Ecken, Nachregen von oben
  const W=innerWidth,H=innerHeight;
  const shot=(x0,y0,ang,spread,vmin,vmax,n,delay)=>{for(let i=0;i<n;i++){const p=document.createElement('i');p.className='cfx'+(i%4===0?' r':i%4===1?' s':'');p.style.background=cols[i%cols.length];document.body.append(p);
    const a=ang+(Math.random()-.5)*spread,v=vmin+Math.random()*(vmax-vmin),dx=Math.cos(a)*v,dy=Math.sin(a)*v,g=H*.55+Math.random()*H*.35,sway=(Math.random()-.5)*160,rot=(Math.random()-.5)*1400,d=2600+Math.random()*1600;
    p.animate([{transform:`translate(${x0}px,${y0}px) rotate(0deg) scale(.6)`,opacity:1},{transform:`translate(${x0+dx*.75}px,${y0+dy*.75}px) rotate(${rot*.35}deg) scale(1)`,opacity:1,offset:.28},{transform:`translate(${x0+dx+sway}px,${y0+dy+g*.5}px) rotate(${rot*.7}deg) scale(1)`,opacity:1,offset:.7},{transform:`translate(${x0+dx-sway}px,${y0+dy+g}px) rotate(${rot}deg) scale(.9)`,opacity:0}],{duration:d,delay:delay+Math.random()*140,easing:'cubic-bezier(.18,.7,.32,1)',fill:'backwards'}).onfinish=()=>p.remove();
    setTimeout(()=>p.remove(),delay+4600)}};
  const big=W>700;
  shot(cx,cy,-Math.PI/2,Math.PI*1.5,220,520,big?90:60,0);
  shot(0,H,-Math.PI/3,.55,H*.7,H*1.1,big?60:35,160);
  shot(W,H,-Math.PI*2/3,.55,H*.7,H*1.1,big?60:35,160);
  setTimeout(()=>{for(let i=0;i<(big?50:30);i++)shot(Math.random()*W,-20,Math.PI/2,.6,40,120,1,Math.random()*500)},650);
}
document.addEventListener('submit',e=>{const f=e.target;if(!f.dataset.mmadd)return;e.preventDefault();const k=f.dataset.mmadd,v=f.elements.n.value.trim();if(!v)return;
  const c=k==='ide'?{id:uid(),cat:k,n:'',tel:null,nt:v,st:'idee'}:{id:uid(),cat:k,n:v,tel:'',nt:'',st:'idee'};(MM()[me]||=[]).push(c);save();render();
  const ch=document.querySelector(`[data-mmsel="${c.id}"]`);if(ch)pop(ch,{from:'scale(.8)'});$('#mma-'+k)?.focus()});
document.addEventListener('submit',e=>{const f=e.target;
  if(f.id==='wadd'){e.preventDefault();const v=Object.fromEntries(new FormData(f)),t=v.t.trim();if(!t)return;const c={id:'cw'+uid(),t,y:v.y,it:[],n:0,z:Math.max(1,+v.z||1),x:''};
    wgList();S.hz.cw.push(c);S.hz.wl.push({k:c.id,on:true});save();render();const el=document.querySelector(`[data-wk="${c.id}"]`);if(el){el.scrollIntoView({block:'center',behavior:RM?'auto':'smooth'});pop(el,{from:'scale(.96)'})}toast(`Widget „${t}“ hinzugefügt`)}
  else if(f.dataset.cwf){e.preventDefault();const id=f.dataset.cwf,t=f.elements.t.value.trim();if(!t)return;S.hz.cw.find(c=>c.id===id).it.push({t,d:false});save();render();$('#cwf-'+id)?.focus()}});
// Ziehen und Ablegen am Griff, mit Maus und Finger. Die anderen Karten gleiten an ihren neuen Platz.
document.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-wdrag]');if(!h||e.button>0)return;
  const card=h.closest('[data-wk]'),grid=card.parentElement;e.preventDefault();const pid=e.pointerId;document.body.classList.add('wdrag');
  const r0=card.getBoundingClientRect(),ox=e.clientX-r0.left,oy=e.clientY-r0.top;let lock=0,px=e.clientX,py=e.clientY,moved=false;card.classList.add('drag');
  const place=()=>{card.style.transform='none';const r=card.getBoundingClientRect();card.style.transform=`translate(${px-ox-r.left}px,${py-oy-r.top}px) scale(1.02)`};
  const mv=ev=>{if(ev.pointerId!==pid)return;px=ev.clientX;py=ev.clientY;moved=true;const now=performance.now();
    if(now>lock){const others=[...grid.querySelectorAll('[data-wk]')].filter(c=>c!==card),over=others.find(c=>{const r=c.getBoundingClientRect();return px>r.left&&px<r.right&&py>r.top&&py<r.bottom});
      if(over){const all=[...grid.querySelectorAll('[data-wk]')],back=all.indexOf(card)>all.indexOf(over),first=new Map(others.map(c=>[c,c.getBoundingClientRect()]));
        grid.insertBefore(card,back?over:over.nextSibling);lock=now+260;
        if(!RM)others.forEach(c=>{const a=first.get(c),b=c.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(dx||dy)c.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:240,easing:EO})})}}
    if(py<70)scrollBy(0,-14);else if(py>innerHeight-70)scrollBy(0,14);
    place()};
  const up=ev=>{if(ev.pointerId!==pid)return;removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);document.body.classList.remove('wdrag');
    const a=card.getBoundingClientRect();card.style.transform='';card.classList.remove('drag');const b=card.getBoundingClientRect();
    if(!RM&&moved)card.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},{transform:'none'}],{duration:200,easing:EO});
    const ord=[...grid.querySelectorAll('[data-wk]')].map(c=>c.dataset.wk),L=wgList();L.sort((x,y)=>ord.indexOf(x.k)-ord.indexOf(y.k));save();
    if(moved)setTimeout(()=>{render();document.querySelector(`[data-wk="${card.dataset.wk}"] [data-wdrag]`)?.focus()},RM?0:210)};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)});
document.addEventListener('input',e=>{const t=e.target;if(!('refl' in t.dataset))return;((S.refl||={})[wp]||={})[ww]=t.value;save()});
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset.mmf)return;const c=(MM()[mmFor]||[]).find(x=>x.id===mmSel);if(c){c[t.dataset.mmf]=t.value;save()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-mmedit],[data-mmcdel]');if(!b)return;
  if('mmedit' in b.dataset){mmEdit=!mmEdit;render();requestAnimationFrame(mmLines);$('[data-mmedit]')?.focus();if(!mmEdit)toast('Kreise gespeichert');return}
  const CL=mmCats(me),k=b.dataset.mmcdel,i=CL.findIndex(x=>x.k===k),cat=CL[i],L=MM()[me]||[],gone=L.filter(c=>c.cat===k);
  CL.splice(i,1);MM()[me]=L.filter(c=>c.cat!==k);if(gone.some(c=>c.id===mmSel))mmSel=null;save();render();requestAnimationFrame(mmLines);
  toast(`Kreis „${cat.t}“ gelöscht${gone.length?` mit ${gone.length} ${gone.length===1?'Eintrag':'Einträgen'}`:''}`,()=>{CL.splice(i,0,cat);MM()[me].push(...gone);save();render();requestAnimationFrame(mmLines)})});
// Kreise verschieben: am Griff ziehen (Maus und Finger) oder Pfeiltasten
document.addEventListener('keydown',e=>{const h=e.target.closest?.('[data-mmcdrag]');if(!h)return;const d={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key];if(!d)return;e.preventDefault();
  const CL=mmCats(me),a=CL.findIndex(x=>x.k===h.dataset.mmcdrag),b=a+d;if(b<0||b>=CL.length)return;[CL[a],CL[b]]=[CL[b],CL[a]];save();render();requestAnimationFrame(mmLines);document.querySelector(`[data-mmcdrag="${h.dataset.mmcdrag}"]`)?.focus()});
document.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-mmcdrag]');if(!h||e.button>0)return;e.preventDefault();
  const pid=e.pointerId,card=h.closest('.mmcat'),m=$('#mm'),CL=mmCats(me);document.body.classList.add('wdrag');
  const r0=card.getBoundingClientRect(),ox=e.clientX-r0.left,oy=e.clientY-r0.top;let lock=0,px=e.clientX,py=e.clientY,moved=false;card.classList.add('drag');
  const place=()=>{card.style.transform='none';const r=card.getBoundingClientRect();card.style.transform=`translate(${px-ox-r.left}px,${py-oy-r.top}px) scale(1.02)`};
  const mv=ev=>{if(ev.pointerId!==pid)return;px=ev.clientX;py=ev.clientY;moved=true;const now=performance.now();
    if(now>lock){const over=[...m.querySelectorAll('.mmcat[data-mmcat]')].find(c=>{if(c===card)return false;const r=c.getBoundingClientRect();return px>r.left&&px<r.right&&py>r.top&&py<r.bottom});
      if(over){const a=CL.findIndex(x=>x.k===card.dataset.mmcat),b=CL.findIndex(x=>x.k===over.dataset.mmcat);[CL[a],CL[b]]=[CL[b],CL[a]];
        const fr=over.getBoundingClientRect(),gc=card.style.gridColumn,gr=card.style.gridRow;card.style.gridColumn=over.style.gridColumn;card.style.gridRow=over.style.gridRow;over.style.gridColumn=gc;over.style.gridRow=gr;
        if(getComputedStyle(m).gridTemplateColumns.split(' ').length<2){const all=[...m.querySelectorAll('.mmcat[data-mmcat]')];a<b?over.after(card):over.before(card)}
        const to=over.getBoundingClientRect();if(!RM)over.animate([{transform:`translate(${fr.left-to.left}px,${fr.top-to.top}px)`},{transform:'none'}],{duration:240,easing:EO});lock=now+260}}
    if(py<70)scrollBy(0,-14);else if(py>innerHeight-70)scrollBy(0,14);place();mmLines()};
  const up=ev=>{if(ev.pointerId!==pid)return;removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);document.body.classList.remove('wdrag');
    const a=card.getBoundingClientRect();card.style.transform='';card.classList.remove('drag');const b=card.getBoundingClientRect();
    if(!RM&&moved)card.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},{transform:'none'}],{duration:200,easing:EO});
    save();if(moved)setTimeout(()=>{render();requestAnimationFrame(mmLines);document.querySelector(`[data-mmcdrag="${card.dataset.mmcat}"]`)?.focus()},RM?0:210)};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)});
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset.mmct)return;const c=mmCats(me).find(x=>x.k===t.dataset.mmct);if(c){c.t=t.value;save()}});
// Namen an den Zahlen: Enter, Komma oder Vorschlag übernimmt, erst „speichern“ schreibt. Die Zahl steigt mit, eine höhere eigene Zahl bleibt stehen
const werN=(f,k,d)=>{const i=f.elements[k],n=f.querySelector(`[data-wnl="${k}"]`).children.length,v=+i.value||0;if(d>0?v<n:v===n+1)i.value=n};
const werPut=(f,k,r)=>{const l=f.querySelector(`[data-wnl="${k}"]`),nm=werName(wp,r).toLocaleLowerCase('de');
  if([...l.querySelectorAll('input')].some(i=>i.value===r||(r[0]==='n'&&werName(wp,i.value).toLocaleLowerCase('de')===nm)))return;
  f.dataset.d=1;f.querySelector(`[data-wnp="${k}"][data-r="${CSS.escape(r)}"]`)?.remove();l.insertAdjacentHTML('beforeend',werChip(wp,k,r));werN(f,k,1)};
// Übernimmt getippte Namen. false: ein neuer Name, den hier nur der Partner selbst anlegen darf (fremde Namenslisten sind nur lesbar)
function werTake(i,txt=i.value){
  for(const p of txt.split(',')){const n=p.trim().replace(/\s+/g,' ').slice(0,80);if(!n)continue;
    const hit=werAll(wp).find(([,t])=>t.toLocaleLowerCase('de')===n.toLocaleLowerCase('de'));
    if(!hit&&wp!==me&&!isL()){toast(`„${n}“ steht nicht in der Namensliste von ${first(P(wp).name)}. Neue Namen kann nur ${first(P(wp).name)} selbst eintragen.`);return false}
    werPut(i.form,i.dataset.wna,hit?hit[0]:'n:'+n)}
  i.value='';return true}
document.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter'||e.isComposing||!t.dataset?.wna)return;e.preventDefault();werTake(t)});
document.addEventListener('input',e=>{const t=e.target,v=t.value;if(t.form?.id==='wi'||t.form?.id==='wpn')t.form.dataset.d=1;if(!t.dataset.wna)return;
  if(v.includes(',')){const j=v.lastIndexOf(',');if(werTake(t,v.slice(0,j)))t.value=v.slice(j+1).trimStart()}
  else if((!e.inputType||e.inputType==='insertReplacementText')&&werAll(wp).some(([,n])=>n===v))werTake(t)}); // Vorschlag angetippt
document.addEventListener('click',e=>{const b=e.target.closest('[data-wnx],[data-wnp]');if(!b)return;const f=b.form,k=b.dataset.wnx||b.dataset.wnp;
  if(b.dataset.wnp)werPut(f,k,b.dataset.r);else{b.remove();werN(f,k,-1);f.dataset.d=1}(f.querySelector(`[data-wnl="${k}"]`).lastElementChild||f.querySelector(`[data-wna="${k}"]`)).focus()});
// Verweise aus dem Formular lesen; neue Namen landen im Kreis „Aus dem Wochenplan“ der eigenen Namensliste
function werRead(f,old){const wer={...old},neu=new Map();
  const id=n=>{const key=n.toLocaleLowerCase('de'),da=!neu.has(key)&&werAll(wp).find(([,t])=>t.toLocaleLowerCase('de')===key);if(da)return da[0];if(!neu.has(key)){const CL=mmCats(me);if(!CL.some(c=>c.k==='wp'))CL.push({k:'wp',t:'Aus dem Wochenplan'});
    const c={id:uid(),cat:'wp',n,tel:'',nt:'',st:'idee'};(MM()[me]||=[]).push(c);neu.set(key,'m:'+c.id)}return neu.get(key)};
  for(const {k} of S.pos){const a=[...f.querySelectorAll(`[name="w_${k}"]`)].map(i=>i.value[0]==='n'?id(i.value.slice(2)):i.value);if(a.length)wer[k]=a;else delete wer[k]}
  const n=neu.size||+f.dataset.neu||0;
  return {wer:Object.keys(wer).length?wer:undefined,txt:n?`, ${n===1?'ein neuer Name':n+' neue Namen'} in ${wp===me?'deiner Namensliste':'der Namensliste von '+first(P(wp).name)}`:''}}
// Neue Namen beim Partner: der Server fügt sie an (nur Gruppenleitung, nur hinzufügen), danach wird das Formular normal gespeichert
const werNeu=f=>wp===me?[]:[...new Map([...f.querySelectorAll('[name^="w_"]')].filter(i=>i.value[0]==='n').map(i=>i.value.slice(2)).filter(n=>!werAll(wp).some(([,t])=>t.toLocaleLowerCase('de')===n.toLocaleLowerCase('de'))).reverse().map(n=>[n.toLocaleLowerCase('de'),n])).values()].reverse(); // erste Schreibweise zählt
async function werFremd(f,ns){const o=wp,b=f.querySelector('.btn.pri');if(b.disabled)return;b.disabled=true;
  try{const {data,error}=await client.rpc('namensliste_dazu',{p_member:o,p_names:ns});if(error)throw error;
    MM()[o]=mmIn(data.items);(S.mmc||={})[o]=mmcIn(data.cats);mark('mindmaps',o,true);
    if(!f.isConnected||wp!==o)return; // inzwischen woanders: die Namen stehen in der Liste
    if(werNeu(f).some(n=>ns.includes(n)))throw new Error('Name fehlt nach dem Anlegen');
    f.dataset.neu=ns.length;b.disabled=false;f.requestSubmit()}
  catch(x){console.error('namensliste_dazu',x);toast('Die neuen Namen wurden nicht gespeichert. Bitte nochmal.')}
  finally{b.disabled=false}}
document.addEventListener('submit',e=>{const f=e.target;if(f.id!=='wi'&&f.id!=='wpn')return;e.preventDefault();
  for(const i of f.querySelectorAll('[data-wna]'))if(!werTake(i)){i.focus();return} // noch nicht mit Enter bestätigte Namen mitnehmen
  const ns=werNeu(f);if(ns.length){if(RO!==null)return toast(ROT);return void werFremd(f,ns)}
  const nb=$(f.id==='wi'?'#wpn':'#wi'),back=()=>{if(nb?.dataset.d)$('#'+nb.id)?.replaceWith(nb)}; // Getipptes im Nachbarformular überlebt das Neuzeichnen
  const o={};for(const[k]of PFF())o[k]=Math.max(0,Math.round(+f.elements[k]?.value||0));const nm=first(P(wp).name);
  if(f.id==='wpn'){const w=werRead(f,PL(wp,ww)?.wer);if(w.wer)o.wer=w.wer;((S.plan||={})[wp]||={})[ww]=o;if(E(wp,ww))E(wp,ww).pl=o.ei;save();render();back();toast(`Plan für ${kw(ww)} gespeichert${w.txt}`);return}
  const lw=ww-1,old=E(wp,lw)||{},pl=pviOf(wp,lw).pl,vs={};for(const k of VSK){const x=Math.max(0,Math.round(+f.elements['vs_'+k]?.value||0));if(x)vs[k]=x}if(Object.keys(vs).length)vs.gr=f.elements.vs_gr?.value||'sonst';
  const w=werRead(f,old.wer);
  (S.e[wp]||={})[lw]={...old,...o,wer:w.wer,pl:pl?.ei??old.pl,vs:Object.keys(vs).length?vs:undefined};const ez=effPl(pl,{vs},'ei');save();render();back();toast(`Ist für ${kw(lw)} gespeichert${w.txt}`);
  if(ez&&o.ei>=ez&&(o.ei>(old.ei||0)||(vs.ei||0)>(old.vs?.ei||0)))celebrate($('.wcard'),'Plan erreicht',`${nm}: ${o.ei} von ${ez} Einheiten in ${kw(lw)}${vs.ei?`, ${vs.ei} verschoben`:''}.`)});
document.addEventListener('submit',e=>{const f=e.target;if(f.id!=='mmcadd')return;e.preventDefault();const t=f.elements.t.value.trim();if(!t)return;const c={k:'c'+Date.now().toString(36),t};mmCats(me).push(c);save();render();requestAnimationFrame(mmLines);
  const el=document.querySelector(`[data-mmcat="${c.k}"]`);if(el)pop(el,{from:'scale(.95)'});$('#mmc-new')?.focus();toast(`Kreis „${t}“ angelegt`)});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.mmct){const c=mmCats(me).find(x=>x.k===t.dataset.mmct);if(c&&!c.t.trim()){c.t='Ohne Namen';save();render();requestAnimationFrame(mmLines)}return}if(t.dataset.mmf==='n'){render()}else if(t.id==='mmfor'){mmFor=t.value;mmSel=null;render()}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.cwt){S.hz.cw.find(c=>c.id===t.dataset.cwt).x=t.value;save();return}if(t.dataset.fok){S.hz.fok[+t.dataset.fok]=t.value;save()}else if('hnz' in t.dataset){S.hz.nz=t.value;save()}});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.closest('#treq')){fbUpd();return}
  if(t.id==='wk'){wk=+t.value;render()}
  else if(t.id==='cm'){cm=t.value;render()}
  else if(t.id==='wp'){wp=t.value;render()}
  else if(t.id==='ww'){ww=+t.value;render()}
  else if(t.id==='wm'){wm=t.value;render()}
  else if(t.dataset.pn){const x=S.pos[+t.dataset.pn];x.t=t.value.trim()||x.t;save();render();toast('Position gespeichert')}
  else if(t.dataset.sn){S.st[+t.dataset.sn].name=t.value.trim()||S.st[+t.dataset.sn].name;save();toast('Stufe gespeichert')}
  else if(t.dataset.sz){S.st[+t.dataset.sz].ziel=Math.max(0,+t.value||0);save();toast('Wochenziel gespeichert')}
  else if(t.dataset.se){S.st[+t.dataset.se].eur=Math.max(0,+t.value||0);save();toast('Grundprovision gespeichert')}
  else if(t.dataset.ls){const l=S.l.find(x=>x.id===t.dataset.ls);l.st=t.value;save();render();toast(`${l.vn} ${l.nn}: ${LS.find(x=>x[0]===l.st)[1]}`)}
  else if(t.dataset.lp!==undefined){const l=S.l.find(x=>x.id===t.dataset.lp);l.pt=t.value||null;if(l.pt&&l.st==='neu')l.st='kontakt';save();render();toast(l.pt?`An ${first(P(l.pt).name)} zugeteilt`:'Zuteilung entfernt')}
  else if(t.dataset.sf){S.st[+t.dataset.sf].erf=Math.max(0,+t.value||0);save();toast('Erfolgsprovision gespeichert')}
  else if(t.dataset.sd){S.st[+t.dataset.sd].dif=t.value===''?null:Math.max(0,+t.value||0);save();toast(t.value===''?'Differenz wieder automatisch':'Differenzprovision gespeichert')}
});
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');if(a){e.preventDefault();go(a.getAttribute('href').slice(1));scrollTo(0,0);return}
  const b=e.target.closest('[data-cc],[data-ccsc],[data-cclv],[data-tw],[data-tsel],[data-tr],[data-tv],[data-tacc],[data-tdel],[data-cmode],[data-pmode],[data-wstep],[data-gsp],[data-wb],[data-wsel],[data-pvi],[data-vw],[data-pm2],[data-pmv],[data-prm],[data-pw],[data-go2],[data-link],[data-go],[data-sel],[data-copy],[data-del],[data-mv],[data-rm],[data-act]');if(!b)return;
  const d=b.dataset;
  if(d.cc)ccAct(d.cc);
  else if(d.ccsc){cc.sc=d.ccsc;render()}
  else if(d.cclv!==undefined){cc.lv=+d.cclv;render()}
  else if(d.tw!==undefined){tw=d.tw==='0'?NOW:Math.max(NOW-2,Math.min(LAST,tw+ +d.tw));tsel=null;render()}
  else if(d.tsel){tsel=tsel===d.tsel?null:d.tsel;render();if(tsel)$('.tdet')?.scrollIntoView({block:'nearest'})}
  else if(d.tr){const[id,a]=d.tr.split(','),t=S.t.find(x=>x.id===id),old=t.r[me];t.r[me]=a;tAnswer(id,a);tvo=null;if(a==='nein')tsel=null;render();toast(a==='ja'?`Zugesagt: ${t.titel}`:`Abgesagt: ${t.titel}`,()=>{t.r[me]=old;tAnswer(id,old||'offen');render()})}
  else if(d.tv){tvo=tvo===d.tv?null:d.tv;render();$('#tv-d')?.focus()}
  // Neue Zeit: Ersteller schreibt d und s in seine Zeile, danach setzt termin_neue_zeit alle Antworten der anderen auf offen (R28)
  else if(d.tacc){const[id,a]=d.tacc.split(','),t=S.t.find(x=>x.id===id);if(!t?.vs?.[a])return;t.d=t.vs[a].d;t.s=t.vs[a].s;tNeu(t);tw=isoW(t.d);tsel=t.id;save();afterSaved(t.id,()=>rpc('termin_neue_zeit',{id:t.id}));render();toast(`Neue Zeit übernommen: ${tWhen(t)}`)}
  else if(d.tdel){const i=S.t.findIndex(x=>x.id===d.tdel),t=S.t.splice(i,1)[0];tsel=null;save();render();toast(`„${t.titel}“ abgesagt`,()=>{S.t.splice(i,0,t);save();afterSaved(t.id,()=>tAnswer(t.id,'ja'));render()})}
  else if(d.act==='tnew'){$('#treqp')?.scrollIntoView({block:'start'});$('#treq input')?.focus()}
  else if(d.act==='tfree')tFree();
  else if(d.cmode){cmode=d.cmode;render()}
  else if(d.pmode){pmode=d.pmode;render()}
  else if(d.wb){ww=Math.min(NOW+8,Math.max(WEEKS[1],ww+ +d.wb));render();$(`[data-wb="${d.wb}"]`)?.focus()}
  else if(d.gsp){gsp=d.gsp;wp=d.gsp;pmode='woche';ww=NOW;if(cur==='woche')render();else go('woche');scrollTo(0,0);toast(`Planungsgespräch mit ${first(P(gsp).name)}. Andere Partner sind ausgeblendet.`)}
  else if(d.wsel){wp=d.wsel;render();scrollTo({top:0,behavior:RM?'auto':'smooth'})}
  else if(d.vw){ww=+d.vw;render();$('#ww')?.focus()}
  else if(d.wstep){wstep=d.wstep;if(ww>NOW&&wstep!=='plan')ww=NOW;render();$(`[data-wstep="${wstep}"]`)?.focus()}
  else if(d.pm2){wm=d.pm2;if(cur==='umsatz')render();else go('umsatz');scrollTo(0,0)}
  else if(d.pmv){const[i,st]=d.pmv.split(',').map(Number);[S.pos[i],S.pos[i+st]]=[S.pos[i+st],S.pos[i]];save();render()}
  else if(d.prm){const i=+d.prm,x=S.pos.splice(i,1)[0];save();render();toast(`„${x.t}“ entfernt`,()=>{S.pos.splice(i,0,x);save();render()})}
  else if(d.pw){pmode='woche';ww=Math.max(NOW-2,+d.pw);if(cur==='woche')render();else go('woche');scrollTo(0,0)}
  else if(d.go2){go(d.go2);scrollTo(0,0)}
  else if(d.link){navigator.clipboard.writeText('https://rocketcrew.de/beratung/?von='+d.link).then(()=>toast('Link kopiert'),()=>toast('Kopieren nicht erlaubt'))}
  else if(d.go){sel=d.go;go('struktur')}
  else if(d.pvi){wp=d.pvi;if(d.pviw)ww=+d.pviw+1;pmode='woche';if(cur==='woche'){render();$(`[data-pvi="${d.pvi}"]`)?.focus()}else{go('woche');scrollTo(0,0)}}
  else if(d.sel){sel=d.sel;render()}
  else if(d.copy){const k=S.k.find(x=>x.id===d.copy);navigator.clipboard.writeText(`${k.betreff}\n\n${k.text}`).then(()=>toast('Kopiert, jetzt im Mailprogramm einfügen'),()=>toast('Kopieren nicht erlaubt, bitte Text markieren'))}
  else if(d.del){const i=S.k.findIndex(x=>x.id===d.del),k=S.k.splice(i,1)[0];save();render();toast(`„${k.titel}“ beendet`,()=>{S.k.splice(i,0,k);save();render()})}
  else if(d.mv){const[i,s]=d.mv.split(',').map(Number);[S.st[i],S.st[i+s]]=[S.st[i+s],S.st[i]];save();render()}
  else if(d.rm){const i=+d.rm,s=S.st.splice(i,1)[0];save();render();toast(`„${s.name}“ entfernt`,()=>{S.st.splice(i,0,s);save();render()})}
  else if(d.act==='addst'){S.st.push({id:uid(),name:'Neue Stufe',ziel:0,eur:0,erf:0});save();render()}

});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const f=e.target,v=Object.fromEntries(new FormData(f));
  if(f.id==='ccf')ccSend();
  else if(f.id==='treq'){const an=new FormData(f).getAll('an');if(!an.length&&v.art!=='Eigener Termin'){toast('Bitte mindestens eine Person wählen');return}
    const t={id:uid(),von:me,an,art:v.art,titel:v.art,d:v.d,s:mOf(v.s),min:+v.min,ort:v.ort,notiz:v.notiz.trim(),r:{[me]:'ja',...Object.fromEntries(an.map(a=>[a,'offen']))},vs:{}};
    S.t.push(t);tw=isoW(t.d);tsel=t.id;save();afterSaved(t.id,()=>tAnswer(t.id,'ja'));render();toast(an.length?`Anfrage an ${an.map(tNm).join(', ')} gesendet`:'Termin eingetragen',()=>{S.t=S.t.filter(x=>x!==t);tsel=null;save();render()})}
  else if(f.id==='tvs'){const t=S.t.find(x=>x.id===f.dataset.id);t.r[me]='neu';t.vs[me]={d:v.d,s:mOf(v.s)};rpc('termin_gegenvorschlag',{id:t.id,d:v.d,s:mOf(v.s)}).then(ok=>ok&&tAnswer(t.id,'neu'));tvo=null;render();toast(`Vorschlag an ${tNm(t.von)} gesendet`)}
  else if(f.id==='su1'||f.id==='padd')return; // eigener Handler, wartet auf den Server
  else if(f.id==='edit'&&isL()){const p=P(f.dataset.id);p.name=v.name.trim()||p.name;p.stufe=v.stufe;if(p.fk)p.fk=v.fk;p.zielE=v.zielE===''?null:Math.max(0,+v.zielE);save();render();toast(`${p.name} gespeichert`)}
  else if(f.id==='verd'){const p=P(f.dataset.id),n=k=>Math.max(0,Math.round(+v[k]||0));p.verd=n('verd');p.folgeSoll=n('folgeSoll');p.folgeIst=n('folgeIst');save();render();toast(`Verdienstziel für ${first(p.name)} gespeichert`)}

  else if(f.id==='mplan'){const o={};for(const[k]of PFF())o[k]=Math.max(0,Math.round(+v[k]||0));((S.mplan=S.mplan||{})[wp]=S.mplan[wp]||{})[wm]=o;save();render();toast(`Monatsplan ${monName(wm)} gespeichert`)}
  else if(f.id==='addpos'){const t=v.t.trim();if(t){S.pos.push({k:'x'+Date.now(),t,c:1});save();render();toast(`„${t}“ hinzugefügt`)}}
  else if(f.id==='plan'){const o={};for(const[k]of PFF())o[k]=Math.max(0,Math.round(+v[k]||0));if(PL(wp,ww)?.wer)o.wer=PL(wp,ww).wer;((S.plan=S.plan||{})[wp]=S.plan[wp]||{})[ww]=o;if(E(wp,ww))E(wp,ww).pl=o.ei;save();render();toast(ww>NOW?`Plan für ${kw(ww)} gespeichert`:`Plan für ${kw(ww)} gespeichert. Nach der Woche trägst du den Ist-Stand ein.`)}
  else if(f.id==='week'){const o={};for(const[k]of FF())o[k]=Math.max(0,Math.round(+v[k]||0));const old=E(wp,ww)||{},zz=zielE(P(wp)),ps=vis(),zc=ps.reduce((a,p)=>a+zielE(p),0),bef={ei:sum(ps,ww,'ei'),ab:sum(ps,ww,'ab')};
    (S.e[wp]=S.e[wp]||{})[ww]=o;if(WEEKS.includes(ww)){wk=ww;cmode='woche'}if(PL(wp,ww)||o.pl)wstep='vgl';save();render();toast(`${kw(ww)} für ${first(P(wp).name)} gespeichert`);
    const FL={ei:'eingereicht',ab:'abgerechnet'},el=$('.vglh')||$('#week')?.closest('.panel')||$('#app .panel'),C=((S.hz||={fok:['','',''],nz:''}).cel||={});
    const crew=['ei','ab'].find(f=>ps.length>1&&zc&&sum(ps,ww,f)>=zc&&sum(ps,ww,f)>bef[f]),pers=['ei','ab'].find(f=>zz&&o[f]>=zz&&o[f]>(old[f]||0));
    if(crew){C[`${me}|${ww}${crew==='ei'?'':'|ab'}`]=1;save();celebrate(el,'Crew-Wochenziel erreicht',`${sum(ps,ww,crew)} von ${zc} Einheiten ${FL[crew]} in ${kw(ww)}.`)}
    else if(PL(wp,ww)?.ei&&o.ei>=PL(wp,ww).ei&&o.ei>(old.ei||0))celebrate(el,'Plan erreicht',`${first(P(wp).name)}: ${o.ei} von ${PL(wp,ww).ei} geplanten Einheiten in ${kw(ww)}.`);
    else if(pers)celebrate(el,'Wochenziel erreicht',`${first(P(wp).name)}: ${o[pers]} von ${zz} Einheiten ${FL[pers]} in ${kw(ww)}.`)}
  else if(f.id==='gen'){draft={thema:v.thema.trim(),anlass:v.anlass,du:v.du==='du',...gen(v.thema.trim(),v.anlass,v.du==='du')};render();$('#s-b')?.focus()}
  else if(f.id==='start'){S.k.unshift({id:'k'+Date.now(),titel:v.titel.trim(),zeit:v.zeit.trim(),ziel:Math.max(1,+v.ziel),betreff:v.betreff,text:v.text,n:{}});draft=null;save();render();toast('Kampagne gestartet, die Partner sehen sie jetzt')}
  else if(f.dataset.log){const k=S.k.find(x=>x.id===f.dataset.log),n=Math.max(0,Math.round(+f.querySelector('input').value||0));k.n[me]=(k.n[me]||0)+n;save();render();toast(`${n} Kunden eingetragen`)}
});
// 8 Designs wie im Jahresplaner, Wahl bleibt pro Browser gespeichert
const DESIGNS={gold:{n:'Gold-Nacht',acc:'#C9AA22',bg:'#0b0a08',g2:'#7a4f12'},aurora:{n:'Aurora',acc:'#b39bff',bg:'#0d0a18',g2:'#ff6fb5'},ozean:{n:'Ozean',acc:'#41c3c9',bg:'#06141a',g2:'#2a5bff'},rose:{n:'Rosé',acc:'#ff7aa8',bg:'#170b11',g2:'#ffb36b'},glut:{n:'Glut',acc:'#ff7a3d',bg:'#140a06',g2:'#ffcc33'},wald:{n:'Wald',acc:'#5fd6a0',bg:'#08130e',g2:'#c9e86b'},graphit:{n:'Graphit',acc:'#dfe4ea',bg:'#0f1114',g2:'#5b6b80'},hell:{n:'Hell und clean',acc:'#9c7a0c',bg:'#f1eee7',g2:'#e9c9ff',light:1}};
const rgba=(h,al)=>{const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${al})`};
let dsg='gold';try{dsg=localStorage.getItem(LSK+'-design')||'gold'}catch(e){}
function applyDesign(k){const d=DESIGNS[k]||DESIGNS.gold,r=document.documentElement;dsg=DESIGNS[k]?k:'gold';
  r.classList.toggle('light',!!d.light);r.style.setProperty('--acc',d.acc);r.style.setProperty('--bg',d.bg);
  r.style.setProperty('--glow1',rgba(d.acc,d.light?.22:.3));r.style.setProperty('--glow2',rgba(d.g2,d.light?.35:.25));
  $('meta[name=theme-color]').content=d.bg;try{localStorage.setItem(LSK+'-design',dsg)}catch(e){}if(S&&RO===null&&S.dsg!==dsg){S.dsg=dsg;save()}
  const g=$('#dsg-g');if(g)g.innerHTML=Object.entries(DESIGNS).map(([key,v])=>`<button type="button" class="dtile ${key===dsg?'on':''}" data-dsg="${esc(key)}" aria-pressed="${esc(key===dsg)}"><i style="background:radial-gradient(80% 90% at 20% 10%,${esc(rgba(v.acc,.55))},transparent 70%),radial-gradient(70% 80% at 100% 60%,${esc(rgba(v.g2,.5))},transparent 70%),${esc(v.bg)}"></i>${v.n}</button>`).join('');}
applyDesign(dsg);
// Zwei Stile zum Vergleichen: Agentur (ruhige Flächen) und Jahresplaner (Glas)
const STY={ag:['Agentur','ruhige Flächen, Körnung'],jp:['Jahresplaner','Glas-Optik, leuchtend']};
let sty='ag';try{sty=localStorage.getItem(LSK+'-stil')||'ag'}catch(e){}
function applyStyle(k){sty=STY[k]?k:'ag';document.getElementById('agstyle').disabled=sty==='jp';document.documentElement.classList.toggle('jp',sty==='jp');
  try{localStorage.setItem(LSK+'-stil',sty)}catch(e){}if(S&&RO===null&&S.sty!==sty){S.sty=sty;save()}
  const g=$('#sty-g');if(g)g.innerHTML=Object.entries(STY).map(([key,v])=>`<button type="button" class="dtile ${key===sty?'on':''}" data-sty="${esc(key)}" aria-pressed="${esc(key===sty)}">${v[0]}<small>${v[1]}</small></button>`).join('');}
applyStyle(new URLSearchParams(location.search).get('stil')==='jahresplaner'?'jp':sty);
document.addEventListener('click',e=>{const t=e.target.closest('[data-sty]');if(t){applyStyle(t.dataset.sty);render()}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-dsg],[data-act="design"],[data-act="dsg-close"]');if(!t)return;
  if(t.dataset.dsg){applyDesign(t.dataset.dsg);drawTrend()}
  else if(t.dataset.act==='design'){applyDesign(dsg);$('#dsg').hidden=false;$('#dsg .dtile.on')?.focus()}
  else{$('#dsg').hidden=true;$('[data-act="design"]').focus()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#dsg').hidden){$('#dsg').hidden=true;$('[data-act="design"]').focus()}});
$('#dsg').addEventListener('click',e=>{if(e.target.id==='dsg'){$('#dsg').hidden=true;$('[data-act="design"]').focus()}});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(R[h]&&h!==cur){cur=h;render()}});

// ---------- Eingangsprüfung: was andere geschrieben haben, kommt hier typgerecht an ----------
// IDs, Schlüssel, Daten und Uhrzeiten nur im erwarteten Format, Zahlen als Zahl. Abweichende Datensätze fallen raus,
// damit nichts davon als HTML im Browser eines anderen landet (zusätzlich zu esc() beim Zeichnen).
const ID=/^[\w-]{1,80}$/,DAY=/^\d{4}-\d{2}-\d{2}$/,HHMM=/^\d{1,2}:\d{2}$/,MONK=/^\d{4}-\d{2}$/;
const okId=v=>typeof v==='string'&&ID.test(v),okDay=v=>typeof v==='string'&&DAY.test(v);
const num=v=>Number.isFinite(+v)?+v:0,numN=v=>v==null||v===''?null:num(v),str=v=>v==null?'':String(v);
const idOr=v=>okId(v)?v:null,dayOr=v=>okDay(v)?v:undefined,realDay=v=>{const t=okDay(v)?Date.parse(v+'T00:00Z'):NaN;return !isNaN(t)&&new Date(t).toISOString().startsWith(v)?v:undefined}; // 31.02. ist kein Tag
function numData(o){const r={};if(!o||typeof o!=='object')return r;
  for(const k in o){if(!ID.test(k))continue;
    if(k==='vs'){const v=o.vs||{},x={};for(const q of VSK)if(v[q]!=null)x[q]=num(v[q]);if(Object.keys(x).length)x.gr=VSG[v.gr]?v.gr:'sonst';r.vs=x}
    else if(k==='wer'){const x={};for(const q in Object(o.wer)){const a=Array.isArray(o.wer[q])&&ID.test(q)?[...new Set(o.wer[q].filter(v=>typeof v==='string'&&WER.test(v)))]:[];if(a.length)x[q]=a}if(Object.keys(x).length)r.wer=x}
    else r[k]=num(o[k])}
  return r}
const keep=o=>Object.fromEntries(Object.entries(o||{}).filter(([m])=>okId(m))); // nur gültige Mitglieds-Schlüssel
const byMember=(o,f)=>{const r={};for(const m in o||{})if(okId(m)){r[m]={};for(const k in o[m])r[m][k]=f(o[m][k],k)}return r};
function notes(a){return (Array.isArray(a)?a:[]).filter(n=>okId(n?.id)&&okDay(n.d)).map(n=>({id:n.id,by:idOr(n.by),d:n.d,t:HHMM.test(str(n.t))?n.t:'',x:str(n.x)}))}
const mmcIn=a=>(Array.isArray(a)?a:[]).filter(c=>okId(c?.k)).map(c=>({k:c.k,t:str(c.t)}));
const mmIn=a=>(Array.isArray(a)?a:[]).filter(c=>okId(c?.id)&&okId(c.cat)).map(c=>({id:c.id,cat:c.cat,n:str(c.n),tel:c.tel==null?null:str(c.tel),nt:str(c.nt),st:MMS[c.st]?c.st:'idee',...(okId(c.pl)?{pl:c.pl}:{})}));
function clean(S){
  const drop=(n,a,b)=>{if(a!==b)console.warn(`${a-b} ${n} mit ungültigen Feldern ausgeblendet`)};
  let n=S.p.length;S.p=S.p.filter(p=>okId(p.id)&&(p.fk==null||okId(p.fk))).map(p=>({...p,name:str(p.name),mail:p.mail==null?null:str(p.mail),stufe:idOr(p.stufe),role:p.role==='leader'?'leader':'partner',aktiv:p.aktiv!==false,seit:numN(p.seit),verd:num(p.verd),folgeSoll:num(p.folgeSoll),folgeIst:num(p.folgeIst),...(p.zielE!=null?{zielE:num(p.zielE)}:{})}));drop('Mitglieder',n,S.p.length);
  S.st=S.st.filter(s=>okId(s.id)).map(s=>({id:s.id,name:str(s.name),ziel:num(s.ziel),eur:num(s.eur),erf:num(s.erf),...(s.dif!=null&&s.dif!==''?{dif:num(s.dif)}:{})}));
  if(S.pos)S.pos=(Array.isArray(S.pos)?S.pos:[]).filter(x=>okId(x?.k)).map(x=>({k:x.k,t:str(x.t),...(x.c?{c:1}:{})}));
  if(S.fun)for(const k of ['epa','q','qb','qa','qt','sw'])if(S.fun[k]!=null&&S.fun[k]!=='')S.fun[k]=num(S.fun[k]);
  S.e=byMember(S.e,numData);S.plan=byMember(S.plan,numData);
  S.mplan=byMember(S.mplan,numData);for(const m in S.mplan)for(const k in S.mplan[m])if(!MONK.test(k))delete S.mplan[m][k];
  S.refl=byMember(S.refl,str);S.urlaub=byMember(S.urlaub,()=>true);
  const PSK=new Set(PST.map(x=>x[0]));
  n=S.l.length;S.l=S.l.filter(l=>okId(l.id)).map(l=>{
    const hist=(Array.isArray(l.hist)?l.hist:[]).filter(h=>PSK.has(h?.st)&&okDay(h.d)).map(h=>({st:h.st,d:h.d}));
    const st=PSK.has(l.st)?l.st:'anfrage';if(!hist.length)hist.push({st,d:TODAY});
    return {...l,vn:str(l.vn),nn:str(l.nn),plz:str(l.plz),anl:str(l.anl),q:str(l.q),tel:str(l.tel),mail:str(l.mail),nt:str(l.nt),st,hist,
      pt:idOr(l.pt),owner:idOr(l.owner),td:dayOr(l.td),ts:num(l.ts),nf:num(l.nf),ack:dayOr(l.ack),anon:l.anon===true?true:dayOr(l.anon),telOk:!!l.telOk,ein:realDay(l.ein),no:notes(l.no)}});drop('Leads',n,S.l.length);
  S.own=S.own.filter(o=>okId(o.id)&&okId(o.by)&&okDay(o.d)).map(o=>({id:o.id,by:o.by,t:str(o.t),d:o.d,done:!!o.done}));
  n=S.t.length;S.t=S.t.filter(t=>okId(t.id)&&okId(t.von)&&okDay(t.d)).map(t=>{
    const r={},vs={};for(const k in t.r||{})if(okId(k)&&RS[t.r[k]])r[k]=t.r[k];
    for(const k in t.vs||{})if(okId(k)&&okDay(t.vs[k]?.d))vs[k]={d:t.vs[k].d,s:num(t.vs[k].s)};
    return {...t,an:(Array.isArray(t.an)?t.an:[]).filter(okId),art:str(t.art),titel:str(t.titel),ort:str(t.ort),notiz:str(t.notiz),s:num(t.s),min:num(t.min)||60,r,vs,no:notes(t.no)}});drop('Termine',n,S.t.length);
  S.mmc=keep(S.mmc);for(const m in S.mmc)S.mmc[m]=mmcIn(S.mmc[m]);
  S.mm=keep(S.mm);for(const m in S.mm)S.mm[m]=mmIn(S.mm[m]);
}

// ---------- Start: echte Daten statt Demo ----------
let client=null;
// Antworten und Gegenvorschläge gehören dem Server: lokal anzeigen, per RPC schreiben. true = angekommen
// ponytail: bei Offline nur gemeldet, nicht nachgeholt; eigene Warteschlange, falls das im Pilot stört
async function rpc(fn,args){
  try{const {error}=await client.rpc(fn,args);if(!error)return true;console.error(fn,error);
    toast(error.code==='PGRST202'||/could not find the function/i.test(error.message||'')?'Diese Funktion ist auf dem Server noch nicht da. Bitte später nochmal.':`Nicht gespeichert: ${error.message}`)}
  catch(e){console.error(fn,e);toast('Offline: Antwort nicht gesendet. Bitte gleich nochmal.')}
  return false;
}
const tAnswer=(id,antwort)=>rpc('termin_antwort',{id,antwort});
// Lokal wie termin_neue_zeit auf dem Server: alle außer dem Ersteller wieder angefragt, Gegenvorschläge weg
const tNeu=t=>{for(const x of t.an)t.r[x]='offen';t.r[t.von]='ja';t.vs={}};
// RPCs auf einen Termin erst, wenn seine Zeile wirklich in der DB steht. Offline: nachholen, sobald wieder gespeichert ist.
let sStat='saved';const waiting=[];
async function afterSaved(id,fn){
  if(RO!==null)return;
  await flush();
  if(sStat==='offline'){waiting.push([id,fn]);return}
  const {data,error}=await client.from('termine').select('id').eq('id',id);
  if(!error&&data?.length)return fn();
  toast(`Termin nicht gespeichert${lastError()?.message?': '+lastError().message:''}. Die Anfrage ist nicht rausgegangen.`);
}
onStatus(s=>{sStat=s;if(s==='saved')waiting.splice(0).forEach(([id,fn])=>afterSaved(id,fn))});
// Fehlende Antworten: Ersteller hat zugesagt, Eingeladene sind angefragt
function tNorm(t){
  t.an||=[];t.r||={};t.vs||={};t.r[t.von]??='ja';for(const a of t.an)t.r[a]??='offen';
}
const ST={saved:'Gespeichert',saving:'Speichert …',offline:'Offline, wird nachgeholt'};
function showStatus(s){const el=$('#sst');if(!el)return;if(RO!==null){el.textContent='Nur lesen';el.classList.remove('neg');return}el.textContent=s==='error'?`Nicht gespeichert: ${lastError()?.message||'unbekannter Fehler'}`:ST[s]||'';el.classList.toggle('neg',s==='error')}
addEventListener('online',()=>{if(ready)flush()});
addEventListener('beforeunload',()=>{if(ready)flush()});
document.addEventListener('visibilitychange',()=>{if(!ready)return;if(document.visibilityState==='hidden')return flush();const d=TODAY;clock();if(d!==TODAY)render()});

// Partner-Verwaltung und Einrichtung: Server zuerst (member-admin), danach S neu laden, damit neue Zeilen sicher drin sind
async function reload(){const s=sel;await flush();await start({client});if(s&&P(s)){sel=s;render()}}
document.addEventListener('submit',async e=>{const f=e.target;if((f.id!=='su1'&&f.id!=='padd')||!S||!isL())return;e.preventDefault();
  const v=Object.fromEntries(new FormData(f)),b=f.querySelector('.pri'),err=t=>{const x=f.querySelector('[role="alert"]');if(x)x.textContent=t};
  b.disabled=true;err('');
  try{
    if(f.id==='su1'){const team=v.team.trim(),name=v.name.trim();if(!team||!name)throw new Error('Bitte Teamname und deinen Namen eintragen.');
      const {error}=await client.from('teams').update({name:team}).match({id:tid}); // den Teamnamen schreibt die Speicherschicht nie
      if(error)throw new Error('Teamname konnte nicht gespeichert werden. Bitte nochmal.');
      tname=team;if(!S.st.length)S.st=STUFEN0();const p=P(me);p.name=name;p.stufe=v.stufe;save();setup.step=2;render();scrollTo(0,0)}
    else{await flush(); // Stufen aus Schritt 2 müssen in der DB stehen, bevor member-admin sie prüft
      const name=v.name.trim(),r=await memberAdmin(client,{action:'create',name,email:v.email.trim(),stufe:v.stufe,fk:v.fk});
      pwAdd(name,r.start_password);await reload();toast(`${name} angelegt`);$('#pa-n')?.focus()}
  }catch(x){err(x.message||'Hat nicht geklappt. Bitte nochmal.');b.disabled=false}
});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-mask],[data-mok],[data-mno],[data-su]');if(!b||!S||!isL())return;
  if(b.dataset.su){const v=b.dataset.su;clearPw();if(v==='done'){setup=null;go('struktur')}else{setup.step=+v;render()}scrollTo(0,0);return}
  if(b.dataset.mask){ask={a:b.dataset.mask,id:b.dataset.id};render();$('[data-mok]')?.focus();return}
  if('mno' in b.dataset){const id=ask?.id;ask=null;render();$(`[data-mask][data-id="${id}"]`)?.focus();return}
  if(!ask)return;const {a,id}=ask,p=P(id);b.disabled=true;
  try{await flush();const r=await memberAdmin(client,{action:a,member_id:id});ask=null;
    if(a==='reset'){pwAdd(p.name,r.start_password);render();toast(`Neues Startpasswort für ${first(p.name)}`)}
    else{await reload();toast(a==='deactivate'?`${p.name} deaktiviert`:`${p.name} wieder aktiv`)}}
  catch(x){ask=null;render();toast(x.message)}
});

// Vertrag mit auth.js: Login liefert client und session, hier wird geladen und gezeichnet. Ohne aktives Mitglied: Fehler mit code 'inaktiv'.
export async function start({client:c,session}){
  client=c;
  const {data,error}=await c.rpc('me');if(error)throw error;
  const row=Array.isArray(data)?data[0]:data;
  if(!row?.id)throw Object.assign(new Error('Für dieses Konto gibt es kein aktives Mitglied.'),{code:'inaktiv'});
  const loaded=await load(c,{team_id:row.team_id,me:row.id});
  const up=await c.from('members_public').select('id,name'); // Namen der Führungskraft-Kette für Termine
  const viewer=loaded.p.find(p=>p.id===row.id)?.role==='viewer';
  loaded.p=loaded.p.filter(p=>p.role!=='viewer'); // steht nicht in der Struktur
  const ich=viewer?loaded.p.find(p=>isRoot(p)&&p.aktiv)?.id:row.id;
  if(viewer&&!ich)throw new Error('Das Team hat keine aktive Gruppenleitung.');
  if(ich!==me||viewer!==(RO!==null)){setup=null;clearPw()} // anderer Nutzer: nichts vom vorigen übernehmen
  const vl=!viewer&&Array.isArray(loaded.mm?.[ich])&&loaded.mm[ich].some(c=>c?.vl); // neue Namen von der Gruppenleitung
  RO=null;S=loaded;clean(S);me=ich;tid=row.team_id;UPL=(up.data||[]).filter(u=>okId(u.id)).map(u=>({id:u.id,name:str(u.name)}));
  const mrow=P(me);if(!mrow)throw new Error('Eigene Mitgliederzeile fehlt.');
  // Standardwerte vor dem Schnappschuss: werden erst geschrieben, wenn jemand sie ändert
  S.pos||=POS0.map(x=>({...x}));S.rc||=[{...RC0}];S.t.forEach(tNorm);FUN();wgList();
  // ponytail: Kampagnen, Werbekosten, Buchungszeiten und Anfragesystem haben noch keine Tabelle, nur im Speicher
  S.k=[];S.ads={};S.bw=BW0();S.az=AZ0();
  applyDesign(S.dsg||dsg);applyStyle(S.sty||sty);
  clock();wk=NOW-1;ww=NOW;tw=NOW;cm=monthKey(NOW);wm=MON[1][0];sel=wp=mmFor=psel=tsel=tvo=gsp=null;
  init({client:c,team_id:row.team_id,me,role:isRoot(mrow)&&!viewer?'leader':'partner',getS:()=>S}); // leader nur Wurzel-Leitung
  if(viewer)RO=JSON.stringify(S);
  ready=true;
  if(vl){mark('mindmaps',me);save()} // als geladen zurückschreiben, ab jetzt kann man sie löschen (0013)
  // Wurzel-Leader allein im Team: Einrichtung. Bleibt offen, auch wenn in Schritt 3 Partner dazukommen.
  if(!viewer&&isRoot(mrow)&&S.p.length===1&&!setup){setup={step:1};cur='einrichtung';try{history.replaceState(null,'','#einrichtung')}catch(e){}
    try{const t=await c.from('teams').select('name').eq('id',tid);tname=str(t.data?.[0]?.name)}catch(e){tname=''}}
  if(!stOn){stOn=true;onStatus(showStatus)}showStatus('saved');
  render();
}
