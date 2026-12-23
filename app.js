import { CONFIG } from "./config.js";
import * as R from "./reminders.js?v=2026-12-22c";
const FB="https://www.gstatic.com/firebasejs/10.12.2/";
let initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, getFirestore, collection, doc, onSnapshot, setDoc, deleteDoc, writeBatch, getDoc, getDocs, updateDoc;

/* ================= PILLARS, PROGRAMMES, FIELDS ================= */
const SOLAR_ST = ["Site Visit","Pending Proposal","Pending Approval Memo","Approved","Ongoing","Completed"];
const HOUSE_ST = ["Application received","Approved","Vendor appointed","Under construction","Completed","Rejected"];
const GEN_ST = ["Planning","Approved","Ongoing","Completed"];
const CKS_ST = ["Planning","Date confirmed","Completed"];
const VEH_ST = ["Application received","Approved","Completed","Rejected"];
const HOKI_ST = ["Application received","Pending handover","Completed","Rejected"];
const SVAR = {"Site Visit":"--s-visit","Pending Proposal":"--s-proposal","Pending Approval Memo":"--s-memo","Approved":"--s-approved","Ongoing":"--s-ongoing","Completed":"--s-done",
  "Application received":"--s-proposal","Vendor appointed":"--s-vendor","Under construction":"--s-ongoing","Planning":"--s-proposal","Date confirmed":"--s-approved","Pending handover":"--s-approved","Rejected":"--s-rejected"};
const STAGES = [["pipeline","In pipeline","--s-proposal"],["approved","Approved","--s-approved"],["progress","In progress","--s-ongoing"],["done","Completed","--s-done"],["rejected","Rejected","--s-rejected"]];
const STAGE_OF = {"Site Visit":"pipeline","Pending Proposal":"pipeline","Pending Approval Memo":"pipeline","Application received":"pipeline","Planning":"pipeline",
  "Approved":"approved","Vendor appointed":"approved","Date confirmed":"approved","Pending handover":"approved","Ongoing":"progress","Under construction":"progress","Completed":"done","Rejected":"rejected"};
const TYPES = ["Solar Rooftop","Solar Streetlight","Rooftop + Streetlight","Other"];
const STATES = ["Johor","Kedah","Kelantan","Malacca","Negeri Sembilan","Pahang","Perak","Perlis","Penang","Sabah","Sarawak","Selangor","Terengganu","W.P. Kuala Lumpur","W.P. Labuan","W.P. Putrajaya","Nationwide"];
const VEH_TYPES = ["Van Jenazah","Van Penumpang","4x4","Ambulans","Van Serbaguna","Bas Mini","Van Sekolah","Van Perpustakaan","MPV","Kereta (Sedan)","Lori","Bot","Lain-lain"];
const COMPONENTS = ["Komuniti Lestari","Tree for a Tree","Pulau Tenaga Hijau","Biodiversity","Firefly Conservation","Extinction Species"];
const YEARS = [2023,2024,2025,2026,2027,2028,2029,2030];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const PEN=[[1.2,99.6],[6.8,104.6]], ALL=[[0.8,99.6],[7.4,119.3]];

const PILLARS = [["env","Environment"],["eco","Economic Social"],["edu","Education"],["wakalah","Wakalah"],["sports","Sports"]];
const f = (k,label,t="text",o={}) => ({k,label,t,...o});
const STATUS=f("status","Status","status"), STATE=f("state","State","sel",{opts:STATES}), YEAR=f("year","Year","year"), DISTRICT=f("district","District"), REMARKS=f("remarks","Remarks","area",{full:1});
const PDATE=f("programmeDate","Programme / ceremony date","date");
/* reminder fields, added to every programme (see reminders.js) */
const PIC_FIELDS=[f("pic","PIC (person in charge)"),f("picEmail","PIC email","email"),
  f("memoStatus","Memo kelulusan","sel",{opts:R.MEMO_ST,def:"Not started",memo:1,hint:`Needed when the approved amount (or the requested amount, until approved) is RM${R.MEMO_MIN.toLocaleString("en-MY")} or more. Reminders stop once it is Approved.`}),
  f("postUpdated","Dashboard updated after the programme","check",{full:1,hint:"Tick this once status and photos are updated after the programme. It stops the follow-up reminders."})];
const PAYMENT=f("payment","Payment","sel",{opts:["Not Paid","Paid"],def:"Not Paid",flag:"Paid"});
const ENV_TAIL=[f("month","Month","sel",{opts:MONTHS}),f("appDate","Application received","date"),f("completionDate","Completion date","date"),PDATE,
  f("invoice","Invoice","sel",{opts:["Not Received","Received"],def:"Not Received",flag:"Received"}),PAYMENT,f("nposNo","NPOS payment no."),f("nposDate","NPOS payment date","date"),REMARKS];
const SCHOOL_HEAD=nm=>[f("name",nm,"text",{full:1,req:1}),f("school","School","text",{full:1}),STATUS,STATE,DISTRICT,YEAR];
const HOUSE_FIELDS=[f("name","Recipient","text",{full:1,req:1}),STATUS,STATE,DISTRICT,f("postcode","Postcode"),YEAR,f("address","Address","area",{full:1}),
  f("agency","Applying agency"),f("fund","Fund (DANA)","sel",{opts:["Wakalah","CSR"]}),f("appDate","Memo / application date","date"),f("memoRef","Approval reference"),
  f("amountRequested","Amount requested (RM)","money"),f("value","Approved amount (RM)","money"),f("vendor","Vendor"),f("contractValue","Contract value (RM)","money"),
  f("appointedDate","Vendor appointed","date"),f("startDate","Construction start","date"),f("endDate","Construction end","date"),f("progress","Build progress (%)","pct"),
  f("handoverDate","Handover date","date"),PAYMENT,f("paymentDate","Payment date","date"),f("nposNo","NPOS payment no."),
  f("docs","Documents received","checks",{full:1,keys:[["photo","House photo"],["asnafLetter","Asnaf letter"],["eKasih","eKasih"],["landTitle","Land title / grant"]]}),
  f("description","Background","area",{full:1}),REMARKS];

const PROGRAMMES = [
  { id:"solar", pillar:"env", name:"Solar Rooftop & Streetlight", short:"Solar", unit:["project","projects"], statuses:SOLAR_ST, valueLabel:"Project value",
    blurb:"Solar rooftop and streetlight projects across Malaysia.",
    fields:[f("name","Project name","text",{full:1,req:1}),f("type","Project type","sel",{opts:TYPES.slice(0,3),def:"Solar Rooftop"}),f("component","Component","sel",{opts:COMPONENTS,def:"Komuniti Lestari"}),STATUS,STATE,YEAR,
      f("value","Project value (RM)","money"),f("kwp","Capacity (kWp)","num"),f("units","Streetlight units","num"),...ENV_TAIL] },
  { id:"tree", pillar:"env", name:"Tree for a Tree", short:"Tree for a Tree", unit:["project","projects"], statuses:SOLAR_ST, valueLabel:"Project value", fixed:{component:"Tree for a Tree",type:"Other"},
    blurb:"Tree planting projects.",
    fields:[f("name","Project name","text",{full:1,req:1}),STATUS,STATE,DISTRICT,YEAR,f("value","Project value (RM)","money"),f("trees","Trees planted","num"),f("partner","Partner / agency"),...ENV_TAIL] },
  { id:"env-other", pillar:"env", name:"Other environment projects", short:"Other", unit:["project","projects"], statuses:SOLAR_ST, valueLabel:"Project value", fixed:{type:"Other"},
    blurb:"Biodiversity, firefly, Pulau Tenaga Hijau and other environment projects.",
    fields:[f("name","Project name","text",{full:1,req:1}),f("component","Component","sel",{opts:COMPONENTS}),STATUS,STATE,YEAR,f("value","Project value (RM)","money"),...ENV_TAIL] },
  { id:"vehicle", pillar:"eco", name:"Sumbangan Kenderaan Terpakai", short:"Kenderaan Terpakai", unit:["donation","donations"], statuses:VEH_ST, valueLabel:"Repair cost",
    blurb:"Used TNB vehicles (van jenazah, passenger vans, 4x4 and more) repaired and donated to mosques and community organisations.",
    fields:[f("name","Recipient organisation","text",{full:1,req:1}),f("recipient","Recipient details (as written in the application)","text",{full:1}),
      f("category","Category","sel",{opts:["High priority","Pejabat Negeri","Standard"]}),STATUS,STATE,DISTRICT,YEAR,f("address","Address","area",{full:1}),
      f("vehicleType","Vehicle type","sel",{opts:VEH_TYPES}),f("vehicleModel","Vehicle model"),f("plate","Registration no."),f("vehicles","Number of vehicles","num"),
      f("value","Repair cost (RM)","money"),f("appDate","Application received","date"),f("memoRef","Approval memo"),f("memoDate","Memo date","date"),
      f("handoverDate","Handover date","date"),REMARKS] },
  { id:"ceria", pillar:"edu", name:"Ceria Ke Sekolah (CKS)", short:"CKS", unit:["handover","handovers"], statuses:CKS_ST, valueLabel:"Contribution",
    blurb:"RM100 school vouchers for pupils from low-income families, handed over in each YB's area.",
    fields:[f("name","Handover name","text",{full:1,req:1}),f("yb","YB","text",{full:1}),f("position","Position","text",{full:1}),STATUS,STATE,f("district","Area (Parlimen / DUN)"),YEAR,
      f("students","Recipients (pupils)","num"),f("value","Contribution (RM)","money"),f("eventDate","Handover date","date"),f("venue","Handover venue","text",{full:1}),
      f("method","Method","sel",{opts:["Handover event with YB / Minister","Shopping with pupils at a store","Handover at YB / Minister's office"]}),f("vendor","Vendor"),
      f("folder","Photos & recipient list (link)","url",{full:1}),PAYMENT,REMARKS] },
  { id:"jek", pillar:"edu", name:"Sekolah Angkat JEK", short:"Sekolah Angkat JEK", unit:["contribution","contributions"], statuses:GEN_ST, valueLabel:"Contributions",
    blurb:"Schools adopted by members of the TNB Executive Committee (JEK), and the contributions made to them.",
    fields:[f("name","Contribution","text",{full:1,req:1}),f("school","School","text",{full:1}),f("member","JEK member"),f("position","Position"),
      f("category","Category","sel",{opts:["Education (ED)","Economic Social (ES)","Sports (SP)","Environment (ENV)"]}),STATUS,STATE,DISTRICT,YEAR,
      f("value","Contribution (RM)","money"),f("students","Students reached","num"),f("appDate","Request received","date"),f("completionDate","Completion date","date"),PDATE,PAYMENT,REMARKS] },
  { id:"pbj", pillar:"wakalah", name:"Projek Baiti Jannati (PBJ)", short:"PBJ", unit:["house","houses"], statuses:HOUSE_ST, valueLabel:"Approved amount",
    blurb:"Houses built or repaired for asnaf families.", fields:HOUSE_FIELDS },
  { id:"pmr", pillar:"eco", name:"Projek Mesra Rakyat (PMR)", short:"PMR", unit:["house","houses"], statuses:HOUSE_ST, valueLabel:"Approved amount",
    blurb:"Houses repaired or rebuilt for low-income families, with SSA Negeri, DBKL, YDSM and other partners.", fields:HOUSE_FIELDS },
  { id:"hoki", pillar:"sports", name:"Sekolah Hoki Angkat TNB", short:"Sekolah Hoki Angkat", unit:["school","schools"], statuses:HOKI_ST, valueLabel:"Approved amount",
    blurb:"Hockey equipment sets (sticks, goalkeeper kit and more) donated to schools for their hockey teams.",
    fields:[f("name","School","text",{full:1,req:1}),f("request","Request (as written in the application)","area",{full:1}),STATUS,STATE,DISTRICT,YEAR,
      f("appDate","Application date","date"),f("amountRequested","Amount requested (RM)","money"),f("value","Approved amount (RM)","money"),f("approval","Approved by"),
      f("batch","Batch","num"),f("handoverDate","Handover date","date"),f("venue","Handover venue","text",{full:1}),f("teacher","Teacher in charge"),
      f("players","Players","num"),f("coach","Coach"),PAYMENT,REMARKS] },
];
/* every programme gets the PIC and reminder fields, just before Remarks */
PROGRAMMES.forEach(pr=>{ const i=pr.fields.findIndex(x=>x.k==="remarks"); pr.fields=[...pr.fields.slice(0,i<0?pr.fields.length:i),...PIC_FIELDS,...(i<0?[]:pr.fields.slice(i))]; });
const PROG = Object.fromEntries(PROGRAMMES.map(p=>[p.id,p]));
const PILLAR_NAME = Object.fromEntries(PILLARS);
const programmeOf = p => PROG[p.programme] ? p.programme : (p.type && p.type!=="Other" ? "solar" : p.component==="Tree for a Tree" ? "tree" : "env-other");
const progOf = p => PROG[programmeOf(p)];

const S = { projects:new Map(), year:String(Math.min(2030,Math.max(2023,new Date().getFullYear()))), pillar:"", prog:"", type:"", f:{}, sort:"default", metric:"value", brk:"", q:"", sel:null, editing:null, confirmDel:false, pick:false, canWrite:false, user:null, loaded:false };
const PH={ for:null, unsub:null, list:[], loading:false, open:null, busy:0 };
try{ const v=JSON.parse(localStorage.getItem("csr-view")||"{}"); if(v.pillar!=null) S.pillar=v.pillar; if(v.prog!=null) S.prog=v.prog; if(v.type!=null) S.type=v.type; const y=localStorage.getItem("csr-year"); if(y!==null) S.year=y; }catch(e){}
if(S.prog && !PROG[S.prog]) S.prog=""; if(S.pillar && !PILLAR_NAME[S.pillar]) S.pillar="";
const saveView=()=>{ try{ localStorage.setItem("csr-view",JSON.stringify({pillar:S.pillar,prog:S.prog,type:S.type})); }catch(e){} };
const hasPay = p => progOf(p).fields.some(x=>x.k==="payment");
const projYear = p => p.year ? +p.year : (p.appDate ? +String(p.appDate).slice(0,4) : null);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rm = v => v==null||v==="" ? "—" : "RM " + Number(v).toLocaleString("en-MY",{maximumFractionDigits:0});
const rmShort = v => { v=+v||0; return v>=1e6 ? "RM "+(v/1e6).toFixed(2)+"M" : v>=1e3 ? "RM "+Math.round(v/1e3)+"k" : "RM "+Math.round(v); };
const fmtDate = d => { if(!d) return "—"; const x=new Date(d+"T00:00:00"); return isNaN(x)?d:x.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}); };
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const sc = s => `var(${SVAR[s]||"--muted"})`;
const scHex = s => css(SVAR[s]||"--muted");
const stageVar = st => (STAGES.find(x=>x[0]===st)||[])[2]||"--muted";
const sum = (rows,k) => rows.reduce((a,p)=>a+(+p[k]||0),0);
const plural = (n,u) => `${n} ${n===1?u[0]:u[1]}`;
function toast(m){ const t=$("toast"); t.textContent=m; t.hidden=false; clearTimeout(toast._t); toast._t=setTimeout(()=>t.hidden=true,3200); }
function gmaps(p){ return p.lat!=null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.address||p.school||p.name,p.district,p.state,"Malaysia"].filter(Boolean).join(", "))}`; }

/* the programmes the current view covers */
function viewProgs(){ if(S.prog) return [PROG[S.prog]]; return PROGRAMMES.filter(p=>!S.pillar||p.pillar===S.pillar); }
const single = () => viewProgs().length===1 ? viewProgs()[0] : null;
function viewUnit(){ const u=[...new Set(viewProgs().map(p=>p.unit[1]))]; return u.length===1 ? viewProgs()[0].unit : ["project","projects"]; }
function typeMatch(p){ if(S.prog!=="solar"||!S.type) return true; if(S.type==="rooftop") return p.type==="Solar Rooftop"||p.type==="Rooftop + Streetlight"; return p.type==="Solar Streetlight"||p.type==="Rooftop + Streetlight"; }
const inYear = p => !S.year || projYear(p)===+S.year;
function baseRows(){
  const q=S.q.trim().toLowerCase(), ids=new Set(viewProgs().map(p=>p.id));
  return [...S.projects.values()].filter(p=>{
    if(!ids.has(programmeOf(p)) || !typeMatch(p) || !inYear(p)) return false;
    if(q && ![p.name,p.remarks,p.state,p.district,p.recipient,p.agency,p.school,p.vendor,p.address,p.component,p.yb,p.member,p.venue,p.vehicleType,p.plate,p.recipient].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
}

/* ================= CROSS-FILTERS (click anything to filter everything else, like Power BI) ================= */
const STAGE_LABEL=Object.fromEntries(STAGES.map(s=>[s[0],s[1]]));
const NR="Not recorded";
const DIMS={
  prog:{label:"Programme",get:p=>programmeOf(p),fmt:v=>PROG[v]?.short||v},
  stage:{label:"Stage",get:p=>STAGE_OF[p.status]||"none",fmt:v=>STAGE_LABEL[v]||"No status"},
  status:{label:"Status",get:p=>p.status||"No status"},
  state:{label:"State",get:p=>p.state||"Unassigned"},
  district:{label:"District",get:p=>p.district||NR,field:"district"},
  agency:{label:"Agency",get:p=>p.agency||NR,field:"agency"},
  fund:{label:"Fund",get:p=>p.fund||NR,field:"fund"},
  vendor:{label:"Vendor",get:p=>p.vendor||NR,field:"vendor"},
  component:{label:"Component",get:p=>p.component||NR,field:"component"},
  type:{label:"Solar type",get:p=>p.type||NR,field:"type"},
  school:{label:"School",get:p=>p.school||NR,field:"school"},
  member:{label:"JEK member",get:p=>p.member||NR,field:"member"},
  yb:{label:"YB",get:p=>p.yb||NR,field:"yb"},
  method:{label:"Method",get:p=>p.method||NR,field:"method"},
  category:{label:"Category",get:p=>p.category||NR,field:"category"},
  vehicleType:{label:"Vehicle type",get:p=>p.vehicleType||NR,field:"vehicleType"},
  venue:{label:"Handover venue",get:p=>p.venue||NR,field:"venue"},
  partner:{label:"Partner",get:p=>p.partner||NR,field:"partner"},
  month:{label:"Month",get:p=>p.month||NR,field:"month"},
  year:{label:"Year",get:p=>String(projYear(p)||NR)},
  payment:{label:"Payment",get:p=>p.payment==="Paid"?"Paid":"Not Paid",field:"payment"},
  invoice:{label:"Invoice",get:p=>p.invoice==="Received"?"Received":"Not Received",field:"invoice"},
  value:{label:"Value",get:p=>p.value?"Has value":"No value yet"},
  pin:{label:"Location",get:p=>p.lat==null?"No pin":p.locVerified?"Exact pin":"Approximate pin"},
};
const fmtV=(d,v)=>DIMS[d].fmt?DIMS[d].fmt(v):v;
function dimRelevant(d){
  const ps=viewProgs(), D=DIMS[d];
  if(d==="prog") return ps.length>1;
  if(d==="year") return !S.year;
  return D.field ? ps.some(p=>p.fields.some(x=>x.k===D.field)) : true;
}
let BASE=[];
function passes(p,except){ for(const d in S.f){ if(d===except) continue; if(!S.f[d].has(DIMS[d].get(p))) return false; } return true; }
const rowsExcept = d => BASE.filter(p=>passes(p,d));
const isOn=(d,v)=>!!S.f[d]?.has(v), dimOn=d=>!!S.f[d];
const dimCls=(d,v)=>dimOn(d)?(isOn(d,v)?" on":" off"):"";
/* plain click = only this value (click again to clear); Ctrl/Cmd/Shift-click = add to the selection */
function pickF(d,v,add){
  const s=S.f[d];
  if(add){ const n=new Set(s||[]); n.has(v)?n.delete(v):n.add(v); n.size?S.f[d]=n:delete S.f[d]; }
  else if(s && s.size===1 && s.has(v)) delete S.f[d];
  else S.f[d]=new Set([v]);
  S.sel=null; render();
}
function setF(d,vals){ const cur=S.f[d]; const same=cur&&cur.size===vals.length&&vals.every(v=>cur.has(v)); if(same) delete S.f[d]; else S.f[d]=new Set(vals); S.sel=null; render(); }
function clearF(d){ if(d) delete S.f[d]; else S.f={}; S.sel=null; render(); }
function sortRows(rows){
  const by={
    default:(a,b)=>PROGRAMMES.indexOf(progOf(a))-PROGRAMMES.indexOf(progOf(b)) || (a.no||9999)-(b.no||9999) || String(a.name).localeCompare(String(b.name)),
    name:(a,b)=>String(a.name).localeCompare(String(b.name)),
    value:(a,b)=>(+b.value||0)-(+a.value||0),
    status:(a,b)=>(STAGES.findIndex(x=>x[0]===STAGE_OF[a.status])-STAGES.findIndex(x=>x[0]===STAGE_OF[b.status]))||String(a.status).localeCompare(String(b.status)),
    state:(a,b)=>String(a.state||"~").localeCompare(String(b.state||"~"))||String(a.district||"").localeCompare(String(b.district||"")),
    updated:(a,b)=>String(b.updatedAt||"").localeCompare(String(a.updatedAt||"")),
    progress:(a,b)=>(+b.progress||0)-(+a.progress||0),
  };
  return rows.slice().sort(by[S.sort]||by.default);
}
function filtered(){ return sortRows(BASE.filter(p=>passes(p))); }
function renderActive(){
  const ds=Object.keys(S.f);
  $("activeFilters").hidden=!ds.length;
  $("activeFilters").innerHTML = ds.length ? `<span class="status-line">Filtered by</span>`+ds.map(d=>`<button type="button" class="fchip" data-clear="${d}" title="Remove this filter"><b>${esc(DIMS[d].label)}:</b> ${[...S.f[d]].map(v=>esc(fmtV(d,v))).join(", ")} <span aria-hidden="true">✕</span></button>`).join("")+`<button type="button" class="btn small" data-clear="*">Clear all</button>` : "";
  $("slicerBtn").innerHTML=`Filters${ds.length?` <span class="badge">${ds.length}</span>`:""}`;
}
const SL={q:{}};
function renderSlicers(){
  const panel=$("slicerPanel"); if(panel.hidden) return;
  const dims=Object.keys(DIMS).filter(d=>dimRelevant(d)||dimOn(d));
  panel.innerHTML=`<div class="slicer-head"><strong>Filters</strong><span class="status-line">Tick as many as you like. Every chart, card, map pin and list updates.</span><button type="button" class="btn small" id="slicerClose">Done</button></div><div class="slicer-grid">`+dims.map(d=>{
    const cnt={}; rowsExcept(d).forEach(p=>{ const v=DIMS[d].get(p); cnt[v]=(cnt[v]||0)+1; });
    BASE.forEach(p=>{ const v=DIMS[d].get(p); if(!(v in cnt)) cnt[v]=0; });
    (S.f[d]||[]).forEach(v=>{ if(!(v in cnt)) cnt[v]=0; });
    let vals=Object.keys(cnt);
    if(vals.length<2 && !dimOn(d)) return "";
    vals.sort((a,b)=>d==="year"?a.localeCompare(b):d==="stage"?STAGES.findIndex(x=>x[0]===a)-STAGES.findIndex(x=>x[0]===b):(cnt[b]-cnt[a])||a.localeCompare(b));
    const q=(SL.q[d]||"").toLowerCase();
    return `<div class="slicer" data-dim="${d}"><div class="slicer-t"><span>${esc(DIMS[d].label)}</span>${dimOn(d)?`<button type="button" class="linkbtn" data-clear="${d}">Clear</button>`:""}</div>
      ${vals.length>10?`<input type="search" class="slicer-q" data-dim="${d}" placeholder="Search ${esc(DIMS[d].label.toLowerCase())}" value="${esc(SL.q[d]||"")}">`:""}
      <div class="slicer-list">${vals.map(v=>`<label class="${cnt[v]?"":"zero"}" ${q&&!fmtV(d,v).toLowerCase().includes(q)?"hidden":""}><input type="checkbox" data-dim="${d}" data-v="${esc(v)}" ${isOn(d,v)?"checked":""}><span>${esc(fmtV(d,v))}</span><span class="num">${cnt[v]}</span></label>`).join("")}</div></div>`;
  }).join("")+`</div>`;
  $("slicerClose").onclick=()=>{ panel.hidden=true; $("slicerBtn").setAttribute("aria-expanded","false"); };
}

/* ================= MAP (Leaflet + OpenStreetMap, or Google Maps if a key is set) ================= */
const SHAPES = {
  rooftop:"M -6,-9 L 10,-9 L 6,3 L 1.2,3 L 1.2,7 L 4.5,7 L 4.5,9 L -4.5,9 L -4.5,7 L -1.2,7 L -1.2,3 L -10,3 Z M -8,-3 L 8,-3 M -0.67,-9 L -4.67,3 M 4.67,-9 L 0.67,3",
  street:"M -8,9.5 L -8,7.3 L -5.5,7.3 L -5.5,-9 L 5,-9 L 8.5,-3 L 0,-3 L 2,-5.5 L -2,-5.5 L -2,7.3 L 0.5,7.3 L 0.5,9.5 Z",
  both:"M -7,0 A 7 7 0 1 1 0,7 L -7,7 z",
  dot:"M -5,0 a 5,5 0 1,0 10,0 a 5,5 0 1,0 -10,0",
  house:"M 0,-8.5 L 8.5,-1 L 6,-1 L 6,7.5 L -6,7.5 L -6,-1 L -8.5,-1 z",
  school:"M -0.8,-9.8 L 6,-9.8 L 6,-5.6 L 0.8,-5.6 L 0.8,-4.4 L 9.5,0.5 L 7.8,0.5 L 7.8,8.8 L 2.2,8.8 L 2.2,3.8 L -2.2,3.8 L -2.2,8.8 L -7.8,8.8 L -7.8,0.5 L -9.5,0.5 L -0.8,-4.4 Z",
  cap:"M 0,-7 L 9.5,-2.5 L 0,2 L -9.5,-2.5 Z M -5.5,0 L 0,2.6 L 5.5,0 L 5.5,5 Q 0,8.5 -5.5,5 Z M 7.8,-1.4 L 9,-2 L 9,4.5 L 7.8,4.5 Z",
  hockey:"M -4.5,-9.5 L -0.8,-9.5 L 2.2,3 Q 2.8,5.2 5,5.2 L 9.5,5.2 L 9.5,9.5 L 3.5,9.5 Q -1.5,9.5 -2,4 Z M -9.3,7 a 2.8,2.8 0 1,0 5.6,0 a 2.8,2.8 0 1,0 -5.6,0 Z",
  tree:"M 0,-9.5 L 5,-3.5 L 3,-3.5 L 7,1.5 L 4.5,1.5 L 8.5,6 L 1.3,6 L 1.3,9.5 L -1.3,9.5 L -1.3,6 L -8.5,6 L -4.5,1.5 L -7,1.5 L -3,-3.5 L -5,-3.5 Z",
  vehicle:"M -9.5,3.5 V -5 Q -9.5,-6.5 -8,-6.5 H 3 L 7.5,-2 Q 9.5,-1.5 9.5,0 V 3.5 Z M 3.4,-4.8 V -2 H 6.4 Z M -7.4,4 a 2.3,2.3 0 1,1 4.6,0 a 2.3,2.3 0 1,1 -4.6,0 Z M 2.8,4 a 2.3,2.3 0 1,1 4.6,0 a 2.3,2.3 0 1,1 -4.6,0 Z",
};
const THIN = { rooftop:.55, street:.7, school:.7, cap:.7, hockey:.7, tree:.7 }; // detailed shapes need a thinner outline so their details stay readable
function shapeOf(p){
  const id=programmeOf(p);
  if(id==="solar") return {"Solar Streetlight":"street","Rooftop + Streetlight":"both"}[p.type]||"rooftop";
  return {tree:"tree","env-other":"dot",vehicle:"vehicle",ceria:"cap",jek:"school",hoki:"hockey",pbj:"house",pmr:"house"}[id]||"dot";
}
function pinSvg(shape,color,approx,sel,size=20){
  const ring = approx ? `<circle r="10.5" fill="none" stroke="${color}" stroke-width="1.4" stroke-dasharray="2.2 2"/>` : "";
  return `<svg class="pin-svg" width="${size}" height="${size}" viewBox="-12 -12 24 24" aria-hidden="true">${ring}<path d="${SHAPES[shape]}" fill="${color}" stroke="${sel?"var(--fg)":"var(--surface)"}" stroke-width="${(sel?3:2)*(THIN[shape]||1)}" stroke-linejoin="round"/></svg>`;
}
const M = { markers:new Map(), pickMarker:null, clickCb:null };
async function initMap(){
  if(CONFIG.googleMapsKey){
    try{ await loadGoogle(CONFIG.googleMapsKey); return initGoogle(); }
    catch(e){ console.warn("Google Maps failed, using OpenStreetMap", e); toast("Google Maps couldn’t load. Showing the free map instead."); }
  }
  if(window.L) initLeaflet();
}
function loadGoogle(key){
  return new Promise((res,rej)=>{
    window.__gmReady=res; window.gm_authFailure=()=>rej(new Error("Maps key rejected"));
    const s=document.createElement("script");
    s.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=__gmReady&v=weekly&loading=async`;
    s.async=true; s.onerror=rej; document.head.appendChild(s);
    setTimeout(()=>rej(new Error("timeout")),15000);
  });
}
function initGoogle(){
  const g=google.maps;
  const map=new g.Map($("map"),{ mapTypeId:"roadmap", mapTypeControl:true, mapTypeControlOptions:{mapTypeIds:["roadmap","hybrid"]}, streetViewControl:true, fullscreenControl:true, clickableIcons:false, gestureHandling:"greedy" });
  const toB=b=>new g.LatLngBounds({lat:b[0][0],lng:b[0][1]},{lat:b[1][0],lng:b[1][1]});
  map.fitBounds(toB(PEN));
  map.addListener("click",e=>M.clickCb&&M.clickCb(e.latLng.lat(),e.latLng.lng()));
  Object.assign(M,{
    kind:"google",
    fit:b=>map.fitBounds(toB(b)),
    flyTo:(lat,lng,z)=>{ map.panTo({lat,lng}); if(map.getZoom()<z) map.setZoom(z); },
    upsert(id,p,sel,onClick){
      const icon={ path:SHAPES[shapeOf(p)], fillColor:scHex(p.status), fillOpacity:p.locVerified?1:.75, strokeColor:sel?"#111":(p.locVerified?"#fff":scHex(p.status)), strokeWeight:(sel?3:2)*(THIN[shapeOf(p)]||1), scale:sel?1.35:1, anchor:new g.Point(0,0) };
      let m=M.markers.get(id);
      if(!m){ m=new g.Marker({map,position:{lat:p.lat,lng:p.lng},icon,title:p.name}); m.addListener("click",()=>m._click()); M.markers.set(id,m); }
      else { m.setPosition({lat:p.lat,lng:p.lng}); m.setIcon(icon); m.setTitle(p.name); }
      m.setZIndex(sel?1000:1); m._click=onClick;
    },
    remove(id){ const m=M.markers.get(id); if(m){ m.setMap(null); M.markers.delete(id);} },
    ids:()=>[...M.markers.keys()],
    setPick(lat,lng){ if(M.pickMarker) M.pickMarker.setMap(null); M.pickMarker = lat==null?null:new g.Marker({map,position:{lat,lng},zIndex:2000}); },
    picking(on){ map.setOptions({draggableCursor:on?"crosshair":null}); }
  });
}
function initLeaflet(){
  const map=L.map("map",{zoomControl:true,minZoom:5,maxZoom:19,zoomSnap:.25});
  const osm=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}).addTo(map);
  const sat=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Imagery © Esri"});
  L.control.layers({"Street map":osm,"Satellite":sat},null,{position:"topleft"}).addTo(map);
  map.fitBounds(PEN);
  map.on("click",e=>M.clickCb&&M.clickCb(e.latlng.lat,e.latlng.lng));
  Object.assign(M,{
    kind:"leaflet",
    fit:b=>map.flyToBounds(b,{duration:.5}),
    flyTo:(lat,lng,z)=>map.flyTo([lat,lng],Math.max(map.getZoom(),z),{duration:.5}),
    upsert(id,p,sel,onClick){
      const key=`${shapeOf(p)}|${p.status}|${p.locVerified?1:0}|${sel?1:0}`;
      let m=M.markers.get(id);
      const icon=()=>L.divIcon({className:"",html:pinSvg(shapeOf(p),sc(p.status),!p.locVerified,sel,sel?26:20),iconSize:sel?[26,26]:[20,20],iconAnchor:sel?[13,13]:[10,10]});
      if(!m){ m=L.marker([p.lat,p.lng],{icon:icon(),title:p.name}).addTo(map); m.on("click",()=>m._click()); M.markers.set(id,m); }
      else { m.setLatLng([p.lat,p.lng]); if(m._key!==key) m.setIcon(icon()); }
      m._key=key; m.setZIndexOffset(sel?1000:0); m._click=onClick;
    },
    remove(id){ const m=M.markers.get(id); if(m){ map.removeLayer(m); M.markers.delete(id);} },
    ids:()=>[...M.markers.keys()],
    setPick(lat,lng){ if(M.pickMarker) map.removeLayer(M.pickMarker); M.pickMarker = lat==null?null:L.circleMarker([lat,lng],{radius:10,color:css("--accent"),weight:3,fillOpacity:.2}).addTo(map); },
    picking(on){ map.getContainer().classList.toggle("picking",on); }
  });
}
M.clickCb=(lat,lng)=>{
  if(!S.pick) return;
  lat=+lat.toFixed(6); lng=+lng.toFixed(6);
  const fm=$("editForm"); if(fm){ fm.elements.lat.value=lat; fm.elements.lng.value=lng; fm.elements.locVerified.checked=true; }
  M.setPick(lat,lng); setPick(false);
};
function setPick(on){ S.pick=on; $("pickBanner").hidden=!on; M.picking&&M.picking(on); const b=$("pickBtn"); if(b) b.textContent=on?"Cancel picking":"Pick on map"; }
function renderMap(rows){
  if(!M.upsert) return;
  const keep=new Set();
  rows.forEach(p=>{ if(p.lat==null||p.lng==null) return; keep.add(p._id); M.upsert(p._id,p,S.sel===p._id,()=>select(p._id)); });
  M.ids().forEach(id=>{ if(!keep.has(id)) M.remove(id); });
}
function renderLegend(rows){
  const seen=[...new Set(rows.map(shapeOf))];
  const names={rooftop:"Solar rooftop",street:"Solar streetlight",both:"Rooftop + streetlight",dot:"Other environment",house:"House",school:"Sekolah Angkat JEK",cap:"Ceria Ke Sekolah (CKS)",hockey:"Sekolah Hoki Angkat",tree:"Tree for a Tree",vehicle:"Vehicle donation"};
  const order=Object.keys(names).filter(k=>seen.includes(k));
  $("mapLegend").innerHTML=order.map(k=>`<div class="row">${pinSvg(k,"var(--muted)",false,false,14)}${names[k]}</div>`).join("")+
    (rows.some(p=>p.lat!=null&&!p.locVerified)?`<div class="row">${pinSvg("rooftop","var(--muted)",true,false,14)}Approximate location</div>`:"");
  $("mapLegend").hidden=!order.length;
}

/* ================= UI ================= */
function renderNav(){
  const yr=[...S.projects.values()].filter(inYear);
  const count=pred=>yr.filter(pred).length;
  $("pillarChips").innerHTML=[["","Overview",yr.length],...PILLARS.map(([id,n])=>[id,n,count(p=>progOf(p).pillar===id)])]
    .map(([v,l,c])=>`<button class="chip" type="button" data-pillar="${v}" aria-pressed="${S.pillar===v}">${esc(l)}<span class="c">${c}</span></button>`).join("");
  if(!S.pillar || PROGRAMMES.filter(p=>p.pillar===S.pillar).length===1){ $("progChips").innerHTML=""; $("progChips").hidden=true; }
  else{
    const ps=PROGRAMMES.filter(p=>p.pillar===S.pillar);
    const opts=ps.length>1?[["","All "+PILLAR_NAME[S.pillar],count(p=>progOf(p).pillar===S.pillar)]]:[];
    ps.forEach(p=>{ if(p.id==="env-other" && !count(x=>programmeOf(x)==="env-other") && S.prog!=="env-other") return; opts.push([p.id,p.name,count(x=>programmeOf(x)===p.id)]); });
    $("progChips").innerHTML=opts.map(([v,l,c])=>`<button class="chip" type="button" data-prog="${v}" aria-pressed="${(S.prog||(ps.length===1?ps[0].id:""))===v}">${esc(l)}<span class="c">${c}</span></button>`).join("");
    $("progChips").hidden=false;
  }
  const solarRows=yr.filter(p=>programmeOf(p)==="solar");
  if(S.prog==="solar"){
    const opts=[["","All solar",solarRows.length],["rooftop","Rooftop",solarRows.filter(p=>p.type==="Solar Rooftop"||p.type==="Rooftop + Streetlight").length],["street","Streetlight",solarRows.filter(p=>p.type==="Solar Streetlight"||p.type==="Rooftop + Streetlight").length]];
    $("typeChips").innerHTML=opts.map(([v,l,c])=>`<button class="chip" type="button" data-v="${v}" aria-pressed="${S.type===v}">${l}<span class="c">${c}</span></button>`).join("");
    $("typeChips").hidden=false;
  } else { $("typeChips").hidden=true; $("typeChips").innerHTML=""; }
}
function setView(pillar,prog){
  S.pillar=pillar; S.prog=prog; delete S.f.prog; if(S.f.status) delete S.f.status; S.sel=null; S.editing=null; setPick(false); M.setPick&&M.setPick(null);
  if(pillar && !prog){ const ps=PROGRAMMES.filter(p=>p.pillar===pillar); if(ps.length===1) S.prog=ps[0].id; }
  if(S.prog!=="solar") S.type="";
  saveView(); render();
}
function renderTitle(){
  const sp=single(), base=(CONFIG.title||"TNB CSR Dashboard").replace(/\s*20\d\d$/,"");
  const heading = sp ? sp.name : S.pillar ? PILLAR_NAME[S.pillar]+" pillar" : base;
  const yr=S.year||"2023–2030";
  $("appTitle").textContent=`${heading} ${yr}`;
  const org=CONFIG.shortName||"TNB CSR";
  $("eyebrow").textContent = sp ? `${org} · ${PILLAR_NAME[sp.pillar]} pillar` : S.pillar ? org : `${org} · All pillars`;
  $("appSub").textContent = sp ? sp.blurb : S.pillar ? PROGRAMMES.filter(p=>p.pillar===S.pillar).map(p=>p.name).join(", ")+"." : "Flagship programmes across the five CSR pillars.";
  document.title=`${heading} ${yr}`;
}
function renderKpis(rows){
  const sp=single(), u=viewUnit(), U=u[1][0].toUpperCase()+u[1].slice(1);
  const rs=rowsExcept("stage"), rp=rowsExcept("payment").filter(hasPay), rv=rowsExcept("value");
  const val=sum(rows,"value"), noval=rv.filter(p=>!p.value).length, pinned=rows.filter(p=>p.lat!=null).length;
  const st=k=>rs.filter(p=>STAGE_OF[p.status]===k).length;
  const done=st("done"), active=st("approved")+st("progress"), pipe=st("pipeline"), rej=st("rejected");
  const paid=rp.filter(p=>p.payment==="Paid").length;
  const isHouse = sp ? sp.statuses===HOUSE_ST : viewProgs().every(p=>p.statuses===HOUSE_ST);
  const on=(d,vals)=>{ const s=S.f[d]; return !!s && s.size===vals.length && vals.every(v=>s.has(v)); };
  const k=[
    {l:U,v:rows.length,h:`${pinned} on the map`,act:Object.keys(S.f).length?"clear":null,tip:"Clear all filters"},
    {l:sp?sp.valueLabel:"Total value",v:rmShort(val),h:noval?`${noval} without a value yet`:"All valued",d:"value",vals:noval?["No value yet"]:null,tip:"Show only records without a value"},
    {l:"Completed",v:done,h:rs.length?Math.round(done/rs.length*100)+"% of "+u[1]:"",d:"stage",vals:["done"]},
    {l:isHouse?"Under way":"Approved or ongoing",v:active,h:isHouse?`${rs.filter(p=>p.status==="Under construction").length} under construction`:"Approved or in progress",d:"stage",vals:["approved","progress"]},
    {l:"In pipeline",v:pipe,h:isHouse?"Application received":"Not yet approved",d:"stage",vals:["pipeline"],extra:rej&&dimRelevant("payment")?{d:"stage",vals:["rejected"],t:`${rej} rejected`}:null},
    dimRelevant("payment") ? {l:"Paid",v:`${paid}/${rp.length}`,h:null,d:"payment",vals:["Paid"],extra:{d:"payment",vals:["Not Paid"],t:`${rp.length-paid} not paid`}}
      : {l:"Rejected",v:rej,h:rs.length?Math.round(rej/rs.length*100)+"% of "+u[1]:"",d:"stage",vals:["rejected"]},
  ];
  renderSolarKpis(rows);
  $("kpis").innerHTML=k.map((c,i)=>{
    const click=c.act||c.vals, pressed=c.vals&&on(c.d,c.vals);
    const ex=c.extra?`<button type="button" class="kpi-sub${on(c.extra.d,c.extra.vals)?" on":""}" data-kd="${c.extra.d}" data-kv="${c.extra.vals.join("|")}" aria-pressed="${on(c.extra.d,c.extra.vals)}">${esc(c.extra.t)}</button>`:"";
    const h=c.h!=null?`<span class="h">${esc(c.h)}</span>`:"";
    return `<div class="kpi${click?" click":""}${pressed?" on":""}${c.vals&&dimOn(c.d)&&!pressed?" off":""}" ${click?`role="button" tabindex="0" aria-pressed="${!!pressed}" title="${esc(c.tip||"Click to filter. Click again to clear.")}" ${c.act?'data-kclear="1"':`data-kd="${c.d}" data-kv="${c.vals.join("|")}"`}`:""}><span class="l">${esc(c.l)}</span><span class="v" title="${esc(c.v)}">${esc(c.v)}</span>${h}${ex}</div>`;
  }).join("");
}
/* Solar totals for management: shown whenever the view includes solar projects (Overview, Environment, Solar) */
function renderSolarKpis(rows){
  const box=$("solarKpis"), sr=rows.filter(p=>programmeOf(p)==="solar");
  if(!viewProgs().some(p=>p.id==="solar") || !sr.length){ box.hidden=true; box.innerHTML=""; return; }
  const rf=sr.filter(p=>p.type==="Solar Rooftop"||p.type==="Rooftop + Streetlight"), sl=sr.filter(p=>p.type==="Solar Streetlight"||p.type==="Rooftop + Streetlight");
  const done=p=>p.status==="Completed", n=v=>(+v||0).toLocaleString("en-MY",{maximumFractionDigits:1});
  const kwp=sum(rf,"kwp"), kwpDone=sum(rf.filter(done),"kwp"), noKwp=rf.filter(p=>!p.kwp).length;
  const units=sum(sl,"units"), unitsDone=sum(sl.filter(done),"units"), noUnits=sl.filter(p=>!p.units).length;
  const cards=[
    {l:"Solar capacity (kWp)",v:n(kwp)+" kWp",h:`${rf.length} rooftop project${rf.length===1?"":"s"}${noKwp?` · ${noKwp} without kWp yet`:""}`},
    {l:"Capacity completed",v:n(kwpDone)+" kWp",h:kwp?Math.round(kwpDone/kwp*100)+"% of total kWp":"—"},
    {l:"Solar streetlight poles",v:n(units)+" units",h:`${sl.length} streetlight project${sl.length===1?"":"s"}${noUnits?` · ${noUnits} without a unit count`:""}`},
    {l:"Poles installed",v:n(unitsDone)+" units",h:units?Math.round(unitsDone/units*100)+"% of total poles":"—"},
  ];
  box.hidden=false;
  box.innerHTML=cards.map(c=>`<div class="kpi"><span class="l">${esc(c.l)}</span><span class="v" title="${esc(c.v)}">${esc(c.v)}</span><span class="h">${esc(c.h)}</span></div>`).join("");
}
function renderPipe(){
  const sp=single(), d=sp?"status":"stage", rows=rowsExcept(d), n=rows.length||1;
  const counts = sp ? sp.statuses.map(s=>[s,s,rows.filter(p=>p.status===s).length,sc(s)]) : STAGES.map(([k,l,v])=>[k,l,rows.filter(p=>STAGE_OF[p.status]===k).length,`var(${v})`]).filter(c=>c[0]!=="rejected"||c[2]);
  const none=rows.filter(p=>!STAGE_OF[p.status]).length;
  $("pipeTitle").textContent = sp ? "Status pipeline" : "Progress across programmes";
  $("pipeBar").innerHTML=counts.filter(c=>c[2]).map(([k,l,c,col])=>`<span class="seg${dimCls(d,k)}" data-fd="${d}" data-fv="${esc(k)}" title="${esc(l)}: ${c}. Click to filter." style="width:${c/n*100}%;background:${col}"></span>`).join("");
  $("pipeLegend").innerHTML=counts.map(([k,l,c,col])=>`<button type="button" class="${dimCls(d,k).trim()}" data-fd="${d}" data-fv="${esc(k)}" aria-pressed="${isOn(d,k)}"><span class="dot" style="background:${col}"></span>${esc(l)} <span class="num">${c}</span></button>`).join("")
    +(none?`<span class="status-line">${none} with no status</span>`:"")+(dimOn(d)?`<button type="button" data-clear="${d}">Clear status filter</button>`:"");
}
/* ================= REMINDERS (rules in reminders.js; emails and Telegram sent by the daily GitHub job) ================= */
const DUE_SHORT={programme:i=>i.days===0?"Programme today":`Programme in ${i.days}d`,update:i=>i.days===-1?"Update dashboard":"Update overdue",memo:i=>i.days<0?"Memo overdue":"Memo due"};
const dueOf = p => R.dueItems(p,R.todayMY());
const dueBadges = p => dueOf(p).map(i=>`<span class="due${i.urgent?" urgent":""}">${esc(DUE_SHORT[i.kind](i))}</span>`).join("");
/* the PIC's Telegram sign-up link carries a random code saved with the project, so nobody can sign up for someone else's reminders by guessing an email */
const tgLink = p => CONFIG.telegramBot && p.picEmail && p.picToken ? `https://t.me/${encodeURIComponent(String(CONFIG.telegramBot).replace(/^@/,""))}?start=${p.picToken}` : "";
const newToken = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,"0")).join("");
function reminderBox(p){
  const items=dueOf(p), date=R.progDate(p);
  if(!date && !items.length && !p.picEmail) return "";
  const who = p.picEmail ? `Reminders go to ${esc(p.pic||p.picEmail)} by email${CONFIG.telegramBot?" and Telegram":""}.` : "No PIC email yet, so reminders go to the dashboard owner. Edit to add the PIC.";
  const tg = tgLink(p);
  return `<div class="rem-box"><strong>Reminders</strong>
    ${items.length?`<ul>${items.map(i=>`<li class="${i.urgent?"urgent":""}">${esc(i.text)}</li>`).join("")}</ul>`:`<span class="status-line">${date?"Nothing due right now.":"Add a programme / ceremony date to get reminders."}</span>`}
    ${S.canWrite?`<span class="status-line">${who}</span>`:""}
    ${S.canWrite&&tg?`<span class="status-line">Phone alerts: send the PIC this Telegram link and ask them to tap Start once. <button type="button" class="linkbtn" data-copy="${esc(tg)}">Copy link</button></span>`:""}
    ${S.canWrite&&CONFIG.telegramBot&&p.picEmail&&!p.picToken?`<span class="status-line">Edit and save this project once to create the PIC's Telegram link.</span>`:""}
  </div>`;
}
/* signed-in users see their own reminders (where they are the PIC) unless they switch to everyone's */
const REM={all:false};
const myEmail = () => (S.user?.email||"").toLowerCase();
const isMine = p => !!myEmail() && String(p.picEmail||"").toLowerCase()===myEmail();
const remAll = () => REM.all || !myEmail();
function allDue(){
  const out=[]; S.projects.forEach(p=>{ if(remAll()||isMine(p)) dueOf(p).forEach(i=>out.push({p,i})); });
  const rank={update:0,memo:1,programme:2};
  return out.sort((a,b)=>(b.i.urgent-a.i.urgent)||(a.i.days-b.i.days)||(rank[a.i.kind]-rank[b.i.kind]));
}
function renderReminders(){
  const items=allDue(), urgent=items.filter(x=>x.i.urgent).length;
  $("remBtn").innerHTML=`Reminders${items.length?` <span class="badge${urgent?" bad":""}">${items.length}</span>`:""}`;
  const panel=$("remPanel"); if(panel.hidden) return;
  const scope = myEmail() ? `<div class="chips" role="group" aria-label="Whose reminders"><button type="button" class="chip${REM.all?"":" on"}" data-remall="0" aria-pressed="${!REM.all}">My projects</button><button type="button" class="chip${REM.all?" on":""}" data-remall="1" aria-pressed="${REM.all}">Everyone's</button></div>` : "";
  panel.innerHTML=`<div class="slicer-head"><strong>Reminders</strong>${scope}<span class="status-line">${remAll()?"All projects":`Projects where you (${esc(myEmail())}) are the PIC`}: programmes in the next 7 days, dashboard updates after a programme, and memo kelulusan due within 30 days.</span><button type="button" class="btn small" id="remClose">Done</button></div>`
    +(items.length?`<div class="rem-list">${items.map(({p,i})=>`<button type="button" class="rem-row${i.urgent?" urgent":""}" data-rid="${esc(p._id)}"><span class="due${i.urgent?" urgent":""}">${esc(DUE_SHORT[i.kind](i))}</span><span class="nm">${esc(p.name)}</span><span class="status-line">${esc(progOf(p).short)} · ${esc(i.text)} · ${esc(fmtDate(R.progDate(p)))}${p.pic||p.picEmail?" · PIC "+esc(p.pic||p.picEmail):" · No PIC yet"}</span></button>`).join("")}</div>`
      :`<div class="empty">${remAll()?"Nothing due. Reminders appear here once projects have a programme date.":"Nothing due for your projects. Click “Everyone's” to see all reminders."}</div>`);
  $("remClose").onclick=()=>{ panel.hidden=true; $("remBtn").setAttribute("aria-expanded","false"); };
  if(S.canWrite) renderBulkPic(panel);
}
/* editors: give every project in a pillar the same PIC in one go */
const BP={pillar:"",name:"",email:"",replace:false};
function bulkTargets(){ return [...S.projects.values()].filter(p=>progOf(p).pillar===BP.pillar && (BP.replace || !p.picEmail)); }
function renderBulkPic(panel){
  if(!BP.pillar) BP.pillar=S.pillar||PILLARS[0][0];
  const box=document.createElement("form"); box.className="bulk-pic"; box.noValidate=true;
  box.innerHTML=`<strong>Set the PIC for a whole pillar</strong>
    <label>Pillar<select name="pillar">${PILLARS.map(([k,l])=>`<option value="${k}" ${k===BP.pillar?"selected":""}>${esc(l)}</option>`).join("")}</select></label>
    <label>PIC name<input name="name" value="${esc(BP.name)}"></label>
    <label>PIC email<input name="email" type="email" value="${esc(BP.email)}" placeholder="name@example.com"></label>
    <label class="inline"><input type="checkbox" name="replace" ${BP.replace?"checked":""}> Also replace PICs already set</label>
    <button class="btn primary small" type="submit" id="bulkGo"></button>`;
  panel.appendChild(box);
  const count=()=>{ const n=bulkTargets().length; $("bulkGo").textContent=n?`Apply to ${plural(n,["project","projects"])}`:"No projects to update"; $("bulkGo").disabled=!n; };
  box.addEventListener("input",()=>{ BP.pillar=box.elements.pillar.value; BP.name=box.elements.name.value; BP.email=box.elements.email.value.trim().toLowerCase(); BP.replace=box.elements.replace.checked; count(); });
  count();
  box.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(BP.email)){ box.elements.email.focus(); toast("Check the PIC email address"); return; }
    const rows=bulkTargets(), now=new Date().toISOString(), by=S.user?.email||"";
    $("bulkGo").disabled=true; $("bulkGo").textContent="Saving…";
    try{
      for(let i=0;i<rows.length;i+=400){ const b=writeBatch(db); rows.slice(i,i+400).forEach(p=>b.update(doc(db,"projects",p._id),{pic:BP.name.trim(),picEmail:BP.email,picToken:p.picEmail===BP.email&&p.picToken?p.picToken:newToken(),updatedAt:now,updatedBy:by})); await b.commit(); }
      toast(`PIC set on ${plural(rows.length,["project","projects"])} in ${PILLAR_NAME[BP.pillar]}`); BP.name=""; BP.email=""; BP.replace=false; renderReminders();
    }catch(err){ toast(permMsg(err)); count(); }
  });
}
function listMeta(p){
  const pr=progOf(p), bits=[];
  if(!single()) bits.push(pr.short);
  if(p.district) bits.push(p.district); else if(p.state) bits.push(p.state);
  if(p.district && p.state) bits.push(p.state);
  if(pr.id==="solar") bits.push(p.type||"");
  if(p.school && p.school!==p.name) bits.push(p.school); if(p.member) bits.push(p.position?p.position.replace(/^.*\(([^()]+)\)\s*$/,"$1"):p.member);
  if((pr.id==="pbj"||pr.id==="pmr") && p.progress!=null && p.status!=="Completed") bits.push(`${p.progress}% built`);
  return bits.filter(Boolean).map(b=>`<span>${esc(b)}</span>`).join("");
}
function renderList(rows){
  $("listCount").textContent=`${rows.length} shown`;
  $("fSort").hidden=!!(S.sel||S.editing);
  $("sideTitle").textContent = S.editing ? (S.editing._id?"Edit "+progOf(S.editing).unit[0]:"New "+progOf(S.editing).unit[0]) : S.sel ? "Details" : viewUnit()[1][0].toUpperCase()+viewUnit()[1].slice(1);
  if(!S.loaded) return;
  if(!rows.length){
    const sp=single();
    $("list").innerHTML = `<div class="empty">${S.projects.size&&!sp?"Nothing matches these filters.":`No ${sp?sp.unit[1]:"projects"}${S.year?" for "+S.year:""} yet.`}${S.canWrite?`<br><br><button class="btn primary" type="button" id="emptyAdd">+ Add ${sp?sp.unit[0]:"project"}</button> <button class="btn" type="button" id="importFile">Import a list</button>`:S.user?"":" Sign in to add one."}</div>`;
    if($("importFile")) $("importFile").onclick=()=>$("importAny").click();
    if($("emptyAdd")) $("emptyAdd").onclick=()=>$("addBtn").click();
    return;
  }
  $("list").innerHTML=rows.map(p=>`<button type="button" class="item ${S.sel===p._id?"sel":""}" data-id="${esc(p._id)}">
    <span class="no">${p.no??""}</span><span class="nm">${esc(p.name)}</span><span class="val">${p.value?rmShort(p.value):"—"}</span>
    <span class="meta"><span class="pill" style="--pc:${sc(p.status)}"><span class="dot"></span>${esc(p.status||"No status")}</span>${listMeta(p)}${dueBadges(p)}${p.lat==null?'<span>No pin</span>':(p.locVerified?'':'<span>Approx. pin</span>')}</span>
  </button>`).join("");
}
function select(id,pan){
  S.sel=id; S.editing=null; S.confirmDel=false; setPick(false); M.setPick&&M.setPick(null);
  const p=S.projects.get(id);
  if(pan && p && p.lat!=null) M.flyTo&&M.flyTo(p.lat,p.lng,12);
  render();
  if(window.innerWidth<960) $("side").scrollIntoView({behavior:"smooth",block:"start"});
}
function closeDetail(){ S.sel=null; S.editing=null; setPick(false); M.setPick&&M.setPick(null); render(); }
function fmtField(fd,p){
  const v=p[fd.k];
  if(fd.t==="check") return v?'<span class="flag ok">✓ Yes</span>':(R.progDate(p)&&R.daysBetween(R.todayMY(),R.progDate(p))<0?'<span class="flag no">Not yet</span>':null);
  if(fd.memo) return R.needsMemo(p) ? `<span class="flag ${R.memoStatus(p)==="Approved"?"ok":"no"}">${esc(R.memoStatus(p))}</span>` : null;
  if(fd.t==="checks"){ const o=v||{}; return fd.keys.map(([k,l])=>`<span class="flag ${o[k]?"ok":"no"}">${o[k]?"✓":"✗"} ${esc(l)}</span>`).join(" "); }
  if(v==null||v===""){ return null; }
  if(fd.t==="money") return `<span class="num">${rm(v)}</span>`;
  if(fd.t==="date") return esc(fmtDate(v));
  if(fd.t==="num") return `<span class="num">${Number(v).toLocaleString()}</span>`;
  if(fd.t==="pct") return `<span class="prog"><span style="width:${Math.max(0,Math.min(100,+v))}%"></span></span> <span class="num">${esc(v)}%</span>`;
  if(fd.flag) return `<span class="flag ${v===fd.flag?"ok":"no"}">${esc(v)}</span>`;
  if(fd.t==="area") return esc(v).replace(/\n/g,"<br>");
  if(fd.t==="email") return `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
  if(fd.t==="url") return /^https?:\/\//i.test(v)?`<a href="${esc(v)}" target="_blank" rel="noopener">Open ↗</a>`:esc(v);
  return esc(v);
}
function renderSide(){
  const p = S.editing || (S.sel && S.projects.get(S.sel));
  $("list").hidden=!!p; $("detail").hidden=!p; $("listCount").hidden=!!p;
  if(!p) return;
  if(S.editing) return renderEdit(S.editing);
  const pr=progOf(p), skip=new Set(["name","status"]);
  const rows=pr.fields.filter(fd=>!skip.has(fd.k)).map(fd=>[fd,fmtField(fd,p)]).filter(([fd,h])=>h!=null && !(fd.k==="remarks"));
  if(pr.id==="solar" && !p.kwp && !p.units) rows.push([{label:"Capacity"},'<span class="status-line">Not recorded</span>']);
  $("detail").innerHTML=`
    <div class="row-actions"><button class="btn small" type="button" id="backBtn">← Back to list</button></div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <span class="pill" style="--pc:${sc(p.status)};align-self:flex-start"><span class="dot"></span>${esc(p.status||"No status")}</span>
      <h3>${esc(p.name)}</h3>
      <div class="status-line">${esc(pr.name)} · ${esc(PILLAR_NAME[pr.pillar])} pillar${p.no!=null?` · No. ${esc(p.no)}`:""}</div>
    </div>
    <dl class="dl">${rows.map(([fd,h])=>`<dt>${esc(fd.label)}</dt><dd>${h}</dd>`).join("")}
      <dt>Remarks</dt><dd>${esc(p.remarks||"—")}</dd></dl>
    ${reminderBox(p)}
    <div class="photos-box">
      <div class="photos-head"><strong>Photos <span class="status-line" id="photoCount"></span></strong>${S.canWrite?`<button class="btn small" type="button" id="addPhotosBtn">+ Add photos</button>`:""}</div>
      <div id="photoGrid" class="photo-grid"></div>
    </div>
    <div class="loc">
      <strong>Location</strong>
      ${p.lat!=null?`<span class="num">${esc(p.lat)}, ${esc(p.lng)}</span><span class="status-line">${p.locVerified?"Exact location confirmed":"Approximate pin (placed from the name or town). Edit to set the exact spot."}</span>`:`<span class="status-line">No pin yet${p.state==="Nationwide"?" (nationwide project)":""}.</span>`}
      <a href="${esc(gmaps(p))}" target="_blank" rel="noopener">Open in Google Maps ↗</a>
    </div>
    ${S.canWrite?`<div class="row-actions"><button class="btn primary" type="button" id="editBtn">Edit</button><button class="btn danger" type="button" id="delBtn">Delete</button></div>`:""}
    ${S.confirmDel?`<div class="confirm"><span>Delete “${esc(p.name)}” for everyone?</span><button class="btn small danger" type="button" id="delYes">Delete</button><button class="btn small" type="button" id="delNo">Keep it</button></div>`:""}
    ${p.updatedAt?`<div class="status-line">Last updated ${new Date(p.updatedAt).toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}${p.updatedBy?" by "+esc(p.updatedBy):""}</div>`:""}`;
  $("backBtn").onclick=closeDetail;
  if($("addPhotosBtn")) $("addPhotosBtn").onclick=()=>$("photoInput").click();
  renderPhotos();
  if($("editBtn")) $("editBtn").onclick=()=>{ S.editing={...p}; render(); };
  if($("delBtn")) $("delBtn").onclick=()=>{ S.confirmDel=true; render(); };
  if($("delYes")) $("delYes").onclick=async()=>{ try{ const ph=await getDocs(collection(db,"projects",p._id,"photos")); for(const d of ph.docs) await deleteDoc(d.ref); await deleteDoc(doc(db,"projects",p._id)); S.sel=null; S.confirmDel=false; toast("Deleted"); render(); }catch(e){ toast(permMsg(e)); } };
  if($("delNo")) $("delNo").onclick=()=>{ S.confirmDel=false; render(); };
}
const permMsg = e => e && e.code==="permission-denied" ? "Your account isn’t on the editor list. Ask the owner to add you." : "Couldn’t save: "+(e.message||e.code||e);
function opt(list,v,blank){ return (blank!=null?`<option value="">${blank}</option>`:"")+list.map(x=>`<option ${String(x)===String(v)?"selected":""}>${esc(x)}</option>`).join(""); }
function fieldInput(fd,p,pr){
  const v=p[fd.k], id=`e-${fd.k}`, cls=fd.full?' class="full"':"";
  let inp;
  switch(fd.t){
    case "status": inp=`<select id="${id}" name="${fd.k}">${opt(pr.statuses,pr.statuses.includes(v)?v:pr.statuses[0])}</select>`; break;
    case "year": inp=`<select id="${id}" name="${fd.k}">${opt(YEARS,projYear(p)||S.year||new Date().getFullYear())}</select>`; break;
    case "sel": inp=`<select id="${id}" name="${fd.k}">${opt(v&&!fd.opts.includes(v)?[...fd.opts,v]:fd.opts,v??fd.def,fd.def?null:"—")}</select>`; break;
    case "money": inp=`<input id="${id}" name="${fd.k}" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(v??"")}">`; break;
    case "num": inp=`<input id="${id}" name="${fd.k}" type="number" step="any" min="0" value="${esc(v??"")}">`; break;
    case "pct": inp=`<input id="${id}" name="${fd.k}" type="number" step="1" min="0" max="100" value="${esc(v??"")}">`; break;
    case "url": inp=`<input id="${id}" name="${fd.k}" type="url" placeholder="https://" value="${esc(v??"")}">`; break;
    case "email": inp=`<input id="${id}" name="${fd.k}" type="email" autocomplete="off" placeholder="name@tnb.com.my" value="${esc(v??"")}">`; break;
    case "check": return `<label class="full checkline"><span><input id="${id}" name="${fd.k}" type="checkbox" ${v?"checked":""}> ${esc(fd.label)}</span>${fd.hint?`<span class="hint">${esc(fd.hint)}</span>`:""}</label>`;
    case "date": inp=`<input id="${id}" name="${fd.k}" type="date" value="${esc(v||"")}">`; break;
    case "area": inp=`<textarea id="${id}" name="${fd.k}">${esc(v||"")}</textarea>`; break;
    case "checks": return `<fieldset class="full checks"><legend>${esc(fd.label)}</legend>${fd.keys.map(([k,l])=>`<label><input type="checkbox" name="${fd.k}.${k}" ${(v||{})[k]?"checked":""}>${esc(l)}</label>`).join("")}</fieldset>`;
    default: inp=`<input id="${id}" name="${fd.k}" ${fd.req?"required":""} value="${esc(v??"")}">`;
  }
  const memoAttr=fd.memo?` data-memo${R.needsMemo(p)?"":" hidden"}`:"";
  return `<label${cls}${memoAttr}>${esc(fd.label)}${inp}${fd.hint?`<span class="hint">${esc(fd.hint)}</span>`:""}</label>`;
}
function readForm(fm,pr){
  const out={};
  for(const fd of pr.fields){
    if(fd.t==="check"){ out[fd.k]=!!fm.elements[fd.k]?.checked; continue; }
    if(fd.t==="checks"){ out[fd.k]=Object.fromEntries(fd.keys.map(([k])=>[k,!!fm.elements[`${fd.k}.${k}`]?.checked])); continue; }
    const el=fm.elements[fd.k]; if(!el) continue;
    const raw=el.value.trim();
    if(["money","num","pct","year"].includes(fd.t)) out[fd.k]= raw===""?null:Number(raw);
    else out[fd.k]= raw===""?(fd.t==="date"||fd.t==="sel"?null:""):raw;
  }
  return out;
}
function renderEdit(p){
  const pr=progOf(p);
  const progSel = !p._id ? `<label class="full">Programme<select id="e-programme" name="programme">${PROGRAMMES.map(x=>`<option value="${x.id}" ${x.id===pr.id?"selected":""}>${esc(PILLAR_NAME[x.pillar])}: ${esc(x.name)}</option>`).join("")}</select></label>` : "";
  $("detail").innerHTML=`
  <form class="edit" id="editForm" novalidate>
    ${progSel}
    ${pr.fields.map(fd=>fieldInput(fd,p,pr)).join("")}
    <div class="full loc">
      <strong>Location</strong>
      <label>Paste a Google Maps link or “lat, lng”<input id="e-paste" name="paste" placeholder="e.g. 3.1390, 101.6869"></label>
      <span class="hint" id="pasteHint">Easiest: click “Pick on map”, switch to satellite and click the exact spot. Or right-click the spot in Google Maps, copy the coordinates and paste them here.</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label>Latitude<input id="e-lat" name="lat" type="number" step="any" value="${esc(p.lat??"")}"></label>
        <label>Longitude<input id="e-lng" name="lng" type="number" step="any" value="${esc(p.lng??"")}"></label>
      </div>
      <label style="flex-direction:row;align-items:center;gap:8px;color:var(--fg)"><input id="e-locVerified" name="locVerified" type="checkbox" style="width:auto" ${p.locVerified?"checked":""}>This is the exact location</label>
      <div class="row-actions"><button class="btn small" type="button" id="pickBtn">Pick on map</button></div>
    </div>
    <div class="full row-actions"><button class="btn primary" type="submit" id="saveBtn">Save</button><button class="btn" type="button" id="cancelBtn">Cancel</button></div>
  </form>`;
  const fm=$("editForm");
  if($("e-programme")) $("e-programme").onchange=e=>{ const keep=readForm(fm,pr); const np=PROG[e.target.value]; S.editing={...S.editing,...keep,programme:np.id,status:np.statuses[0],lat:fm.elements.lat.value===""?null:+fm.elements.lat.value,lng:fm.elements.lng.value===""?null:+fm.elements.lng.value}; renderEdit(S.editing); };
  fm.elements.paste.addEventListener("input",e=>{
    const v=e.target.value.trim(); if(!v) return;
    const ll=parseLatLng(v);
    if(ll){ fm.elements.lat.value=ll[0]; fm.elements.lng.value=ll[1]; fm.elements.locVerified.checked=true; $("pasteHint").textContent=`Location set to ${ll[0]}, ${ll[1]}.`; M.setPick&&M.setPick(ll[0],ll[1]); M.flyTo&&M.flyTo(ll[0],ll[1],16); }
    else $("pasteHint").textContent = /goo\.gl|maps\.app/.test(v) ? "Short links can’t be read. Open the link, right-click the spot to copy its coordinates, and paste them here." : "Couldn’t find coordinates in that text.";
  });
  const memoBox=fm.querySelector("[data-memo]");
  if(memoBox) fm.addEventListener("input",e=>{ if(["value","amountRequested"].includes(e.target.name)){ const v=readForm(fm,pr); memoBox.hidden=!R.needsMemo(v); } });
  $("pickBtn").onclick=()=>setPick(!S.pick);
  $("cancelBtn").onclick=()=>{ const id=S.editing._id; S.editing=null; setPick(false); M.setPick&&M.setPick(null); S.sel=id||null; render(); };
  fm.addEventListener("submit",async e=>{
    e.preventDefault();
    const vals=readForm(fm,pr);
    if(!vals.name){ fm.elements.name.focus(); toast("Add a name"); return; }
    if(vals.picEmail){ vals.picEmail=vals.picEmail.toLowerCase(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.picEmail)){ fm.elements.picEmail.focus(); toast("Check the PIC email address"); return; } }
    const num=n=>{const v=fm.elements[n].value.trim(); return v===""?null:Number(v);};
    const lat=num("lat"), lng=num("lng");
    if((lat==null)!==(lng==null) || (lat!=null && (Math.abs(lat)>90||Math.abs(lng)>180))){ toast("Enter both latitude and longitude, or leave both empty"); return; }
    const base={...S.editing}; delete base._id;
    const data={ ...base, ...vals, ...(pr.fixed||{}), programme:pr.id, lat, lng, locVerified: lat!=null && fm.elements.locVerified.checked, updatedAt:new Date().toISOString(), updatedBy:S.user?.email||"" };
    if(pr.id==="solar" && data.no==null) data.no=nextNo();
    if(data.picEmail && (!data.picToken || data.picEmail!==(S.editing.picEmail||"").toLowerCase())) data.picToken=newToken();
    if(!data.picEmail) delete data.picToken;
    for(const k of Object.keys(data)) if(data[k]===undefined) delete data[k];
    $("saveBtn").disabled=true;
    try{
      const ref = S.editing._id ? doc(db,"projects",S.editing._id) : doc(collection(db,"projects"));
      await setDoc(ref,data);
      S.editing=null; S.sel=ref.id; setPick(false); M.setPick&&M.setPick(null); toast("Saved"); render();
    }catch(err){ $("saveBtn").disabled=false; toast(permMsg(err)); }
  });
  if(p.lat!=null) M.setPick&&M.setPick(p.lat,p.lng);
}
function parseLatLng(s){
  const m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/) || s.match(/^\s*\(?\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{2,3}\.\d+)\s*\)?\s*$/);
  if(!m) return null; const a=+(+m[1]).toFixed(6), b=+(+m[2]).toFixed(6);
  return Math.abs(a)<=90&&Math.abs(b)<=180 ? [a,b] : null;
}
function nextNo(){ return Math.max(0,...[...S.projects.values()].filter(p=>programmeOf(p)==="solar").map(p=>p.no||0))+1; }

/* lower cards */
const segDim = () => single() ? "status" : "stage";
const segKey = p => single() ? p.status : STAGE_OF[p.status];
const segList = () => single() ? single().statuses.map(s=>[s,s,sc(s)]) : STAGES.map(([k,l,v])=>[k,l,`var(${v})`]);
const mval = p => S.metric==="count" ? 1 : (+p.value||0);
const mfmt = v => S.metric==="count" ? Number(v).toLocaleString() : rmShort(v);
function groupBy(rows,keyFn){
  const by={};
  rows.forEach(p=>{ const s=keyFn(p); const g=(by[s]=by[s]||{total:0,n:0,seg:{}}); g.total+=mval(p); g.n++; const k=segKey(p); g.seg[k]=(g.seg[k]||0)+mval(p); });
  return by;
}
/* clickable stacked bars: click a row to filter on it, click a coloured segment to filter on the row and that status */
function stackBars(d,emptyMsg,limit){
  const groups=groupBy(rowsExcept(d),p=>DIMS[d].get(p)), sd=segDim();
  let arr=Object.entries(groups).sort((a,b)=>b[1].total-a[1].total||b[1].n-a[1].n);
  const more=limit&&arr.length>limit?arr.length-limit:0; if(more) arr=arr.slice(0,limit);
  const max=Math.max(1,...arr.map(a=>a[1].total)), segs=segList();
  if(!arr.length) return `<div class="empty">${emptyMsg}</div>`;
  return arr.map(([v,g])=>`<div class="bar click${dimCls(d,v)}" data-fd="${d}" data-fv="${esc(v)}" role="button" tabindex="0" aria-pressed="${isOn(d,v)}"><span class="lab">${esc(fmtV(d,v))} <span class="status-line">(${g.n})</span></span><span class="track">${segs.filter(([k])=>g.seg[k]).map(([k,l,col])=>`<span class="seg" data-fd2="${sd}" data-fv2="${esc(k)}" title="${esc(l)}: ${mfmt(g.seg[k])}" style="width:${g.seg[k]/max*100}%;background:${col}"></span>`).join("")}</span><span class="n">${mfmt(g.total)}</span></div>`).join("")
    + (more?`<div class="note">${more} more not shown. Use Filters to pick them.</div>`:"");
}
const ratioRow=(l,a,b,txt,fd,fv,bad)=>`<div class="bar${fd?" click"+dimCls(fd,fv):""}" ${fd?`data-fd="${fd}" data-fv="${esc(fv)}" role="button" tabindex="0" aria-pressed="${isOn(fd,fv)}"`:""}><span class="lab">${l}</span><span class="track"><span style="width:${b?a/b*100:0}%;background:${bad?"color-mix(in srgb,var(--bad) 75%,transparent)":"var(--good)"}"></span><span style="width:${b?(b-a)/b*100:100}%;background:${bad?"var(--surface-2)":"color-mix(in srgb,var(--bad) 55%,transparent)"}"></span></span><span class="n">${txt}</span></div>`;
const plainRow=(l,txt,fd,fv)=>`<div class="bar${fd?" click"+dimCls(fd,fv):""}" ${fd?`data-fd="${fd}" data-fv="${esc(fv)}" role="button" tabindex="0" aria-pressed="${isOn(fd,fv)}"`:""}><span class="lab">${l}</span><span class="track"></span><span class="n">${txt}</span></div>`;
const metricBtns=()=>`<span class="seg-toggle" role="group" aria-label="Measure"><button type="button" data-metric="value" aria-pressed="${S.metric==="value"}">RM</button><button type="button" data-metric="count" aria-pressed="${S.metric==="count"}">Count</button></span>`;
function brkOptions(){ return Object.keys(DIMS).filter(d=>!["state","stage","status","value","pin","payment"].includes(d) && dimRelevant(d) && new Set(BASE.map(p=>DIMS[d].get(p))).size>1); }
function renderLower(rows){
  const sp=single(), n=rows.length;
  $("stateHead").innerHTML=`<h2>${S.metric==="count"?"Count":"Value"} by state</h2>${metricBtns()}`;
  $("stateBars").innerHTML=stackBars("state","Nothing matches these filters.");
  $("stateNote").textContent = `Click a state to filter everything; click a coloured part to filter by state and ${sp?"status":"stage"}. Ctrl/Shift-click to pick several.`;
  const opts=brkOptions();
  if(!opts.includes(S.brk)) S.brk=opts.includes("prog")?"prog":opts.includes("school")?"school":opts.includes("agency")?"agency":opts.includes("district")?"district":opts[0]||"";
  $("brkCard").hidden=!opts.length;
  if(opts.length){
    $("brkHead").innerHTML=`<h2>${S.metric==="count"?"Count":"Value"} by</h2><select id="brkSel" aria-label="Break down by">${opts.map(d=>`<option value="${d}" ${d===S.brk?"selected":""}>${esc(DIMS[d].label)}</option>`).join("")}</select>${metricBtns()}`;
    $("brkBars").innerHTML=stackBars(S.brk,"Nothing matches these filters.",15);
    $("brkSel").onchange=e=>{ S.brk=opts.find(d=>d===e.target.value)||S.brk; render(); };
  }
  let h="";
  if(dimRelevant("payment")){
    const rp=rowsExcept("payment").filter(hasPay), np=rp.length, paid=rp.filter(p=>p.payment==="Paid"), paidVal=sum(paid,"value"), tot=sum(rp,"value");
    h+=`<h2>Payment</h2><div class="bars">`;
    if(viewProgs().some(p=>p.fields.some(x=>x.k==="invoice"))) { const ri=rowsExcept("invoice"), inv=ri.filter(p=>p.invoice==="Received").length; h+=ratioRow("Invoice received",inv,ri.length,`${inv} / ${ri.length}`,"invoice","Received"); }
    h+=ratioRow("Paid",paid.length,np,`${paid.length} / ${np}`,"payment","Paid")+ratioRow("Not paid",np-paid.length,np,`${np-paid.length} / ${np}`,"payment","Not Paid",true)+ratioRow("Value paid",paidVal,tot,rmShort(paidVal))+`</div>`;
  }
  const ids=new Set(rows.map(programmeOf)), hi=[], notes=[];
  if(ids.has("solar")){
    const sr=rows.filter(p=>programmeOf(p)==="solar");
    const sl=sr.filter(p=>p.type==="Solar Streetlight"||p.type==="Rooftop + Streetlight"), rf=sr.filter(p=>p.type==="Solar Rooftop"||p.type==="Rooftop + Streetlight");
    const units=sum(sl,"units"), doneUnits=sum(sl.filter(p=>p.status==="Completed"),"units"), kwp=sum(rf,"kwp");
    hi.push(ratioRow("Streetlights installed",doneUnits,units,`${doneUnits} / ${units} units`), plainRow("Rooftop capacity",kwp?kwp.toLocaleString()+" kWp":"—"));
    const missing=rf.filter(p=>!p.kwp).length; if(missing) notes.push(`${missing} rooftop project${missing>1?"s have":" has"} no kWp recorded yet.`);
  }
  const houses=rows.filter(p=>["pbj","pmr"].includes(programmeOf(p)));
  if(houses.length){
    const rs=rowsExcept("stage").filter(p=>["pbj","pmr"].includes(programmeOf(p)));
    const done=rs.filter(p=>p.status==="Completed").length, uc=houses.filter(p=>p.status==="Under construction");
    hi.push(ratioRow("Houses completed",done,rs.length,`${done} / ${rs.length}`,"stage","done"));
    if(uc.length){ const withP=uc.filter(p=>p.progress!=null); hi.push(plainRow("Under construction",`${uc.length}${withP.length?` · avg ${Math.round(sum(withP,"progress")/withP.length)}%`:""}`,"status","Under construction")); }
    const cv=sum(houses,"contractValue"); if(cv) hi.push(plainRow("Contract value",rmShort(cv)));
    const funds={}; rowsExcept("fund").filter(p=>["pbj","pmr"].includes(programmeOf(p))).forEach(p=>{ const k=p.fund||NR; funds[k]=(funds[k]||0)+(+p.value||0); });
    if(Object.keys(funds).length>1||!funds[NR]) Object.entries(funds).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>hi.push(plainRow(`Fund: ${esc(k)}`,rmShort(v),"fund",k)));
  }
  const reach=(prog,k,label)=>{ const r=rows.filter(p=>prog.includes(programmeOf(p))); if(!r.length) return; const t=sum(r,k), d=sum(r.filter(p=>p.status==="Completed"),k); hi.push(t?ratioRow(label,d,t,`${d.toLocaleString()} / ${t.toLocaleString()}`):plainRow(label,"—")); };
  reach(["ceria","jek"],"students","Students reached"); reach(["hoki"],"players","Hockey players"); reach(["tree"],"trees","Trees planted"); reach(["vehicle"],"vehicles","Vehicles handed over");
  if(hi.length) h+=`<h2>Highlights</h2><div class="bars">${hi.join("")}</div>`;
  if(notes.length) h+=`<div class="note">${esc(notes.join(" "))}</div>`;
  $("card2").innerHTML=h;
}
function render(){
  renderNav();
  BASE=baseRows();
  for(const d in S.f) if(!S.f[d].size) delete S.f[d];
  const rows=filtered();
  renderTitle(); renderActive(); renderKpis(rows); renderPipe(); renderMap(rows); renderLegend(rows); renderLower(rows); renderSlicers(); renderReminders();
  if(!S.editing || !$("editForm")){ renderList(rows); renderSide(); }
  else renderList(rows);
  $("addBtn").hidden=!S.canWrite; $("importBtn").hidden=!S.canWrite;
  const sp=single(); $("addBtn").textContent=`+ Add ${sp?sp.unit[0]:"project"}`;
  syncPhotos();
}

/* events */
$("pillarChips").addEventListener("click",e=>{const b=e.target.closest("button"); if(b) setView(b.dataset.pillar,"");});
$("progChips").addEventListener("click",e=>{const b=e.target.closest("button"); if(b) setView(S.pillar,b.dataset.prog);});
$("typeChips").addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return; S.type=b.dataset.v; saveView(); render();});
$("fYear").innerHTML=`<option value="">All years (${YEARS[0]}–${YEARS.at(-1)})</option>`+YEARS.map(y=>`<option ${String(y)===S.year?"selected":""}>${y}</option>`).join("");
$("fYear").onchange=e=>{S.year=e.target.value; try{localStorage.setItem("csr-year",S.year)}catch(e){} S.sel=null; render();};
$("importBtn").onclick=()=>$("importAny").click();
$("importAny").onchange=e=>{ const fl=e.target.files[0]; e.target.value=""; if(fl) importFile(fl); };
/* one click handler for every filterable element */
document.addEventListener("click",e=>{
  const add=e.ctrlKey||e.metaKey||e.shiftKey;
  const cl=e.target.closest("[data-clear]"); if(cl){ clearF(cl.dataset.clear==="*"?null:cl.dataset.clear); return; }
  const mt=e.target.closest("[data-metric]"); if(mt){ S.metric=mt.dataset.metric; render(); return; }
  const kc=e.target.closest("[data-kclear]"); if(kc){ clearF(null); return; }
  const kd=e.target.closest("[data-kd]"); if(kd){ setF(kd.dataset.kd,kd.dataset.kv.split("|")); return; }
  const seg=e.target.closest("[data-fd2]"), row=e.target.closest("[data-fd]");
  if(seg && row){ S.f[row.dataset.fd]=new Set([row.dataset.fv]); const d2=seg.dataset.fd2, v2=seg.dataset.fv2; if(isOn(d2,v2)&&S.f[d2].size===1) delete S.f[d2]; else S.f[d2]=new Set([v2]); S.sel=null; render(); return; }
  if(row){ pickF(row.dataset.fd,row.dataset.fv,add); }
});
document.addEventListener("keydown",e=>{ if((e.key==="Enter"||e.key===" ") && e.target.matches("[role=button][data-fd],[role=button][data-kd],[role=button][data-kclear]")){ e.preventDefault(); e.target.click(); } });
$("slicerBtn").onclick=()=>{ const p=$("slicerPanel"); p.hidden=!p.hidden; $("slicerBtn").setAttribute("aria-expanded",String(!p.hidden)); renderSlicers(); };
$("remBtn").onclick=()=>{ const p=$("remPanel"); p.hidden=!p.hidden; $("remBtn").setAttribute("aria-expanded",String(!p.hidden)); renderReminders(); };
$("remPanel").addEventListener("click",e=>{ const a=e.target.closest("[data-remall]"); if(a){ REM.all=a.dataset.remall==="1"; renderReminders(); return; } const b=e.target.closest("[data-rid]"); if(b) select(b.dataset.rid,true); });
document.addEventListener("click",async e=>{ const b=e.target.closest("[data-copy]"); if(!b) return; try{ await navigator.clipboard.writeText(b.dataset.copy); toast("Link copied"); }catch(err){ prompt("Copy this link:",b.dataset.copy); } });
$("slicerPanel").addEventListener("change",e=>{ const c=e.target.closest("input[type=checkbox][data-dim]"); if(c) pickF(c.dataset.dim,c.dataset.v,true); });
$("slicerPanel").addEventListener("input",e=>{ const q=e.target.closest(".slicer-q"); if(!q) return; SL.q[q.dataset.dim]=q.value; const t=q.value.toLowerCase(); q.closest(".slicer").querySelectorAll(".slicer-list label").forEach(l=>l.hidden=!!t&&!l.textContent.toLowerCase().includes(t)); });
$("fSort").onchange=e=>{ S.sort=e.target.value; render(); };
$("fSearch").oninput=e=>{S.q=e.target.value;render();};
$("list").addEventListener("click",e=>{const b=e.target.closest(".item"); if(b) select(b.dataset.id,true);});
$("viewPen").onclick=()=>M.fit&&M.fit(PEN);
$("viewAll").onclick=()=>M.fit&&M.fit(ALL);
$("addBtn").onclick=()=>{
  const pr=single()||viewProgs()[0]||PROG.solar;
  const ed={ _id:null, programme:pr.id, year:+(S.year||new Date().getFullYear()), status:pr.statuses[0], ...(pr.fixed||{}) };
  pr.fields.forEach(fd=>{ if(fd.def!=null && ed[fd.k]==null) ed[fd.k]=fd.def; });
  if(pr.id==="solar" && S.type) ed.type=S.type==="street"?"Solar Streetlight":"Solar Rooftop";
  S.sel=null; S.editing=ed; render(); if(window.innerWidth<960) $("side").scrollIntoView({behavior:"smooth"});
};
function exportRows(p){
  const pr=progOf(p), o={"Programme":pr.name,"Pillar":PILLAR_NAME[pr.pillar]};
  if(p.no!=null) o["No."]=p.no;
  for(const fd of pr.fields){
    if(fd.t==="checks"){ fd.keys.forEach(([k,l])=>o[l]=(p[fd.k]||{})[k]?"Yes":"No"); continue; }
    o[fd.label] = fd.t==="year" ? projYear(p) : fd.t==="check" ? (p[fd.k]?"Yes":"No") : (p[fd.k] ?? "");
  }
  Object.assign(o,{"Latitude":p.lat??"","Longitude":p.lng??"","Exact Location":p.locVerified?"Yes":"No","Google Maps":p.lat!=null?gmaps(p):""});
  return o;
}
$("exportBtn").onclick=()=>{
  if(!window.XLSX){ toast("Export isn’t available right now"); return; }
  const rows=filtered(); if(!rows.length){ toast("Nothing to export in this view"); return; }
  const wb=XLSX.utils.book_new();
  for(const pr of PROGRAMMES){
    const r=rows.filter(p=>programmeOf(p)===pr.id); if(!r.length) continue;
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(r.map(exportRows)),pr.short.replace(/[\\/?*[\]:]/g,"").slice(0,31));
  }
  const sp=single(), label=sp?sp.short:S.pillar?PILLAR_NAME[S.pillar]:(CONFIG.shortName||"TNB CSR");
  XLSX.writeFile(wb,`${label} ${S.year||"all years"} ${new Date().toISOString().slice(0,10)}.xlsx`);
};

/* ================= FIREBASE ================= */
// A copy made from the template still carries the original site's Firebase settings until its owner replaces them.
// If this page runs on a different site than CONFIG.siteHost, don't connect to the original database.
const LOCAL_HOSTS = ["", "localhost", "127.0.0.1"];
const foreignCopy = !!CONFIG.siteHost && !LOCAL_HOSTS.includes(location.hostname) && location.hostname !== CONFIG.siteHost;
const configured = CONFIG.firebase && CONFIG.firebase.projectId && !/^PASTE/i.test(CONFIG.firebase.projectId) && !foreignCopy;
let db=null, auth=null;
render();
initMap().then(render);

if(!configured){
  $("signInBtn").hidden=true; S.loaded=true;
  $("syncNote").textContent = foreignCopy
    ? "Setup needed: this copy still has the original dashboard’s settings. Put your own Firebase settings and siteHost in config.js (see TEMPLATE.md)."
    : "Setup needed: add the Firebase settings to config.js (see TEMPLATE.md).";
  render();
} else {
  startFirebase().catch(e=>{ console.error(e); $("syncNote").textContent="Couldn’t connect to the database: "+(e.message||e); });
}
const userEmail = u => (u && (u.email || (u.providerData||[]).map(x=>x.email).find(Boolean)) || "").toLowerCase();
function signInError(e){
  if(e.code==="auth/popup-closed-by-user"||e.code==="auth/cancelled-popup-request") return;
  toast("Sign-in didn’t finish: "+e.code);
}
async function startFirebase(){
  const [a,b,c]=await Promise.all([import(FB+"firebase-app.js"),import(FB+"firebase-auth.js"),import(FB+"firebase-firestore.js")]);
  ({initializeApp}=a); ({getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged}=b); ({getFirestore, collection, doc, onSnapshot, setDoc, deleteDoc, writeBatch, getDoc, getDocs, updateDoc}=c);
  const app=initializeApp(CONFIG.firebase); db=getFirestore(app); auth=getAuth(app);
  $("signInBtn").onclick=()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(signInError);
  $("signOutBtn").onclick=()=>signOut(auth);
  let unsub=null;
  onAuthStateChanged(auth, async user=>{
    S.user=user?{email:userEmail(user)}:null; S.canWrite=false;
    $("signInBtn").hidden=!!user; $("signOutBtn").hidden=!user; $("who").textContent=user?S.user.email:"";
    if(unsub){ unsub(); unsub=null; }
    S.projects=new Map(); S.loaded=false; render();
    if(user){
      try{ const ac=await getDoc(doc(db,"config","access")); const ed=(ac.exists()&&ac.data().editors)||[]; S.canWrite=ed.map(x=>String(x).toLowerCase()).includes(S.user.email); }catch(e){ S.canWrite=false; }
    }
    $("syncNote").textContent="Loading…";
    unsub=onSnapshot(collection(db,"projects"), snap=>{
      S.projects=new Map(snap.docs.map(d=>[d.id,{...d.data(),_id:d.id}])); S.loaded=true;
      $("syncNote").textContent = S.canWrite ? "Live. You can edit; changes save for everyone." : user ? "Live. View only (ask the owner for edit access)." : "Live. Sign in to edit.";
      if(S.sel && !S.projects.has(S.sel)) S.sel=null;
      render();
    }, err=>{
      S.loaded=true;
      if(err.code==="permission-denied"){ $("syncNote").textContent = user ? "Your account doesn’t have access yet. Ask the owner to add your email." : "Sign in to see the projects."; $("list").innerHTML=`<div class="empty">${esc($("syncNote").textContent)}</div>`; }
      else $("syncNote").textContent="Couldn’t load the projects: "+err.code;
    });
  });
}

/* ================= IMPORT ================= */
const COLS={no:["no."],component:["component"],name:["project name"],state:["state"],month:["month"],appDate:["application received date"],value:["project value (rm)"],status:["project status"],completionDate:["project completion date"],invoice:["invoice status"],payment:["payment status"],nposNo:["npos payment no."],nposDate:["npos payment date"],remarks:["remarks"],year:["year","tahun"],type:["type"],kwp:["capacity (kwp)","kwp"],units:["streetlight units"],lat:["latitude"],lng:["longitude"],programme:["programme"],exact:["exact location"]};
const norm=h=>String(h??"").toLowerCase().replace(/\s+/g," ").trim();
const isoDate=v=>{ if(v==null||v==="") return null; if(typeof v==="number"&&v>20000&&v<80000){ const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5); return d.toISOString().slice(0,10); } if(v instanceof Date&&!isNaN(v)) return `${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,"0")}-${String(v.getDate()).padStart(2,"0")}`; const s=String(v).trim(); let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return m[0]; m=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/); if(m) return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`; m=s.match(/^(\d{2})(\d{2})(\d{4})$/); if(m) return `${m[3]}-${m[2]}-${m[1]}`; return null; };
const numv=v=>{ if(v==null||v==="") return null; const n=Number(String(v).replace(/[^0-9.\-]/g,"")); return String(v).trim()===""||isNaN(n)?null:n; };
function guessType(n){ n=n.toLowerCase(); const r=n.includes("rooftop")||n.includes("solar di "); const st=n.includes("streetlight")||n.includes("lampu jalan"); return r&&st?"Rooftop + Streetlight":r?"Solar Rooftop":st?"Solar Streetlight":"Other"; }
/* One sheet → records. Accepts the original Masterlist layout, or a sheet exported from this dashboard. */
function sheetRows(grid,sheetName,fallbackProg){
  const progByName=Object.fromEntries(PROGRAMMES.flatMap(p=>[[norm(p.name),p.id],[norm(p.short),p.id],[p.id,p.id]]));
  const sheetProg=progByName[norm(sheetName)]||fallbackProg;
  const pr=PROG[sheetProg]||PROG.solar;
  const nameLabels=[...new Set(PROGRAMMES.map(p=>norm(p.fields[0].label)))];
  const hi=grid.findIndex(r=>r.some(c=>norm(c)==="project name"||nameLabels.includes(norm(c))));
  if(hi<0) return null;
  const head=grid[hi].map(norm), col={};
  for(const [k,names] of Object.entries(COLS)){ const i=head.findIndex(h=>names.includes(h)); if(i>=0) col[k]=i; }
  for(const fd of pr.fields){ if(fd.t==="checks"){ fd.keys.forEach(([k,l])=>{ const i=head.indexOf(norm(l)); if(i>=0) col[`${fd.k}.${k}`]=i; }); continue; } const i=head.indexOf(norm(fd.label)); if(i>=0 && col[fd.k]==null) col[fd.k]=i; }
  const fallbackYear=+(S.year||new Date().getFullYear());
  return grid.slice(hi+1).filter(r=>col.name!=null&&r[col.name]&&String(r[col.name]).trim()).map(r=>{
    const g=k=>col[k]==null?null:r[col[k]];
    const progId=progByName[norm(g("programme"))]||pr.id, P=PROG[progId];
    const nm=String(g("name")).replace(/\s+/g," ").trim();
    const o={ programme:progId, name:nm };
    for(const fd of P.fields){
      if(fd.k==="name"||fd.k==="year") continue;
      if(fd.t==="checks"){ const c={}; let any=false; fd.keys.forEach(([k])=>{ const v=g(`${fd.k}.${k}`); if(v!=null){ any=true; c[k]=/^(y|yes|ya|true|1|✓|ada)$/i.test(String(v).trim()); } }); if(any) o[fd.k]=c; continue; }
      const v=g(fd.k); if(v==null||v==="") continue;
      if(["money","num","pct"].includes(fd.t)) o[fd.k]=numv(v);
      else if(fd.t==="date") o[fd.k]=isoDate(v);
      else if(fd.t==="status") o[fd.k]=P.statuses.includes(v)?v:P.statuses[0];
      else o[fd.k]=String(v).trim();
    }
    if(!o.status) o.status=P.statuses[0];
    if(o.payment!=="Paid") o.payment="Not Paid";
    if(P.fields.some(fd=>fd.k==="invoice") && o.invoice!=="Received") o.invoice="Not Received";
    if(progId==="solar"){ o.type=TYPES.includes(g("type"))?g("type"):guessType(nm); if(o.type==="Other") o.programme=(o.component==="Tree for a Tree"||/tree for a tree/i.test(nm))?"tree":"env-other"; const um=nm.match(/(\d+)\s*unit/i); if(o.units==null&&um) o.units=+um[1]; }
    const no=numv(g("no")); if(no!=null) o.no=no;
    const lat=numv(g("lat")), lng=numv(g("lng")), both=lat!=null&&lng!=null;
    o.year=numv(g("year")) || (o.appDate?+o.appDate.slice(0,4):fallbackYear);
    Object.assign(o,{lat:both?lat:null,lng:both?lng:null,locVerified:both&&/^y/i.test(String(g("exact")||""))});
    if(PROG[o.programme].fixed) Object.assign(o,PROG[o.programme].fixed);
    return o;
  });
}
async function readRows(fl){
  if(/\.json$/i.test(fl.name)){
    const rows=JSON.parse(await fl.text());
    if(!Array.isArray(rows)||!rows.every(r=>r&&r.data&&r.data.name)) throw new Error("This isn’t a projects file.");
    return rows.map(r=>({...r.data,_seedId:r.id}));
  }
  if(!window.XLSX) throw new Error("Excel import isn’t available right now. Reload the page and try again.");
  const wb=XLSX.read(await fl.arrayBuffer());
  const fallback=single()?.id||"solar";
  const ml=wb.SheetNames.find(n=>norm(n)==="masterlist");
  const names=ml?[ml]:wb.SheetNames;
  const out=[];
  for(const n of names){ const r=sheetRows(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null}),n,fallback); if(r) out.push(...r); }
  if(!out.length) throw new Error("Couldn’t find a name column. Use the Masterlist columns, or a sheet exported from this dashboard.");
  return out;
}
async function importFile(fl){
  if(!db){ toast("Finish setup before importing."); return; }
  try{
    const rows=await readRows(fl);
    const key=p=>`${projYear(p)}|${programmeOf(p)}|${String(p.name).toLowerCase().replace(/\s+/g," ").trim()}|${String(p.school||"").toLowerCase().trim()}`;
    const have=new Set([...S.projects.values()].map(key));
    const seen=new Set(), fresh=rows.filter(r=>{ const k=r._seedId?"id:"+r._seedId:key(r); if(seen.has(k)||(r._seedId?S.projects.has(r._seedId):have.has(k))) return false; seen.add(k); return true; });
    const skipped=rows.length-fresh.length;
    if(!fresh.length){ toast(rows.length?`Nothing new: all ${rows.length} records are already in the dashboard.`:"No records found in that file."); return; }
    const now=new Date().toISOString(), by=S.user?.email||"";
    for(let i=0;i<fresh.length;i+=400){ const b=writeBatch(db); fresh.slice(i,i+400).forEach(r=>{ const {_seedId,...d}=r; b.set(_seedId&&/^[\w-]{1,100}$/.test(_seedId)?doc(db,"projects",_seedId):doc(collection(db,"projects")),{...d,updatedAt:now,updatedBy:by}); }); await b.commit(); }
    const progs=[...new Set(fresh.map(p=>progOf(p).short))].join(", "), yrs=[...new Set(fresh.map(projYear))].sort().join(", ");
    toast(`Imported ${fresh.length} (${progs}) for ${yrs}${skipped?`. Skipped ${skipped} already in the dashboard.`:"."}`);
  }catch(e){ toast(e.code?permMsg(e):(e.message||"Import failed")); }
}

/* ================= PHOTOS =================
   Stored in Firestore (no billing needed): projects/{id}/photos/{photoId}
   Each photo is shrunk in the browser to fit well under Firestore's 1 MB document limit.
   At most MAX_PHOTOS per project. New photos use the slot ids "1" and "2", which firestore.rules also enforces. */
const MAX_PHOTOS=2, PHOTO_SLOTS=["1","2"];
const freeSlots=()=>PHOTO_SLOTS.filter(id=>!PH.list.some(x=>x._id===id)).slice(0,Math.max(0,MAX_PHOTOS-PH.list.length));
function syncPhotos(){
  const want = db && S.sel && !S.editing ? S.sel : null;
  if(want===PH.for) return;
  if(PH.unsub){ PH.unsub(); PH.unsub=null; }
  PH.for=want; PH.list=[]; PH.loading=!!want;
  if(!want) return;
  PH.unsub=onSnapshot(collection(db,"projects",want,"photos"), snap=>{
    PH.loading=false;
    PH.list=snap.docs.map(d=>({...d.data(),_id:d.id})).sort((a,b)=>String(a.takenAt||a.uploadedAt).localeCompare(String(b.takenAt||b.uploadedAt)));
    renderPhotos(); if(PH.open) renderLightbox();
  }, err=>{ PH.loading=false; renderPhotos(err.code==="permission-denied"?"Photos need the updated access rules (see SETUP.md).":"Couldn’t load photos."); });
}
function renderPhotos(msg){
  const g=$("photoGrid"); if(!g) return;
  const full=PH.list.length+(PH.busy||0)>=MAX_PHOTOS, btn=$("addPhotosBtn");
  if(btn){ btn.disabled=!db||PH.loading||full; btn.title=full?`Each project can have ${MAX_PHOTOS} photos. Delete one to add another.`:""; btn.textContent=MAX_PHOTOS-PH.list.length===1?"+ Add photo":"+ Add photos"; }
  if($("photoCount")) $("photoCount").textContent=db&&!PH.loading?`${PH.list.length} / ${MAX_PHOTOS}`:"";
  if(msg){ g.innerHTML=`<span class="status-line">${esc(msg)}</span>`; return; }
  if(!db){ g.innerHTML=`<span class="status-line">Photos are available once setup is finished.</span>`; return; }
  const busy = PH.busy?`<div class="ph-tile ph-busy">Uploading ${PH.busy}…</div>`:"";
  if(PH.loading){ g.innerHTML=`<span class="status-line">Loading photos…</span>`; return; }
  if(!PH.list.length && !PH.busy){ g.innerHTML=`<span class="status-line">No photos yet.${S.canWrite?` Add up to ${MAX_PHOTOS}, such as before and after.`:""}</span>`; return; }
  g.innerHTML=PH.list.map((ph,i)=>`<button type="button" class="ph-tile" data-i="${i}" title="${esc(ph.caption||"")}"><img src="${esc(ph.thumb||ph.data)}" alt="${esc(ph.caption||"Project photo")}" loading="lazy"></button>`).join("")+busy;
  g.querySelectorAll(".ph-tile[data-i]").forEach(b=>b.onclick=()=>{ PH.open=PH.list[+b.dataset.i]._id; renderLightbox(); });
}
function loadImage(file){
  return new Promise((res,rej)=>{ const url=URL.createObjectURL(file), img=new Image(); img.onload=()=>{ URL.revokeObjectURL(url); res(img); }; img.onerror=()=>{ URL.revokeObjectURL(url); rej(new Error("unreadable")); }; img.src=url; });
}
const PHOTO_TARGET=410000;
function shrink(img,maxSide,quality){
  const r=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
  const c=document.createElement("canvas"); c.width=Math.round(img.naturalWidth*r); c.height=Math.round(img.naturalHeight*r);
  const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
  return { url:c.toDataURL("image/jpeg",quality), w:c.width, h:c.height };
}
async function addPhotos(files){
  const pid=S.sel; if(!pid||!files.length||PH.busy) return;
  const slots=freeSlots();
  if(!slots.length){ toast(`Each project can have ${MAX_PHOTOS} photos. Delete one to add another.`); return; }
  const skippedN=Math.max(0,files.length-slots.length); files=files.slice(0,slots.length);
  let ok=0; const bad=[];
  PH.busy=files.length; renderPhotos();
  for(const fl of files){
    try{
      if(!/^image\//.test(fl.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(fl.name)) throw new Error("not an image");
      const img=await loadImage(fl);
      // Target about 300 KB per photo (a JPEG data URL is ~1.37x the file size): lower quality first, then size.
      let side=1600, q=.8, full=shrink(img,side,q);
      while(full.url.length>PHOTO_TARGET && (q>.6 || side>1000)){ if(q>.6) q=Math.max(.6,q-.06); else side=Math.max(1000,Math.round(side*.85)); full=shrink(img,side,q); }
      while(full.url.length>850000 && side>600){ side=Math.round(side*.8); full=shrink(img,side,q); }
      const thumb=shrink(img,360,.7);
      const taken=fl.lastModified?new Date(fl.lastModified).toISOString():new Date().toISOString();
      await setDoc(doc(db,"projects",pid,"photos",slots[ok]),{ data:full.url, thumb:thumb.url, w:full.w, h:full.h, caption:"", fileName:fl.name, takenAt:taken, uploadedAt:new Date().toISOString(), uploadedBy:S.user?.email||"" });
      ok++;
    }catch(e){ bad.push(fl.name); if(e.code==="permission-denied"){ toast(permMsg(e)); break; } }
    PH.busy--; renderPhotos();
  }
  PH.busy=0; renderPhotos();
  const extra=skippedN?` Only ${MAX_PHOTOS} photos are allowed per project, so ${skippedN} ${skippedN>1?"were":"was"} not added.`:"";
  if(bad.length) toast(`${ok} added. Couldn’t read ${bad.length} file${bad.length>1?"s":""} (${bad.slice(0,2).join(", ")}${bad.length>2?"…":""}). iPhone HEIC photos may need to be saved as JPEG first.${extra}`);
  else if(ok) toast(`${ok} photo${ok>1?"s":""} added.${extra}`);
}
function renderLightbox(){
  const lb=$("lightbox"), i=PH.list.findIndex(x=>x._id===PH.open);
  if(i<0){ PH.open=null; lb.hidden=true; return; }
  const ph=PH.list[i], when=ph.takenAt?new Date(ph.takenAt).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"";
  lb.hidden=false;
  lb.innerHTML=`<div class="lb-inner" role="dialog" aria-label="Photo ${i+1} of ${PH.list.length}">
    <div class="lb-top"><span class="status-line">${i+1} / ${PH.list.length}${when?" · "+when:""}${ph.uploadedBy?" · added by "+esc(ph.uploadedBy):""}</span><button class="btn small" type="button" id="lbClose">Close ✕</button></div>
    <div class="lb-img"><button class="lb-nav" type="button" id="lbPrev" aria-label="Previous" ${i===0?"disabled":""}>‹</button><img src="${ph.data}" alt="${esc(ph.caption||"Project photo")}"><button class="lb-nav" type="button" id="lbNext" aria-label="Next" ${i===PH.list.length-1?"disabled":""}>›</button></div>
    ${S.canWrite?`<div class="lb-edit"><input id="lbCaption" placeholder="Add a caption, e.g. Roof completed" value="${esc(ph.caption||"")}"><button class="btn small primary" type="button" id="lbSave">Save caption</button><button class="btn small danger" type="button" id="lbDel">Delete photo</button></div><div id="lbConfirm"></div>`:(ph.caption?`<div class="lb-cap">${esc(ph.caption)}</div>`:"")}
  </div>`;
  const go=d=>{ const n=PH.list[i+d]; if(n){ PH.open=n._id; renderLightbox(); } };
  $("lbClose").onclick=closeLightbox; $("lbPrev").onclick=()=>go(-1); $("lbNext").onclick=()=>go(1);
  if($("lbSave")) $("lbSave").onclick=async()=>{ try{ await updateDoc(doc(db,"projects",PH.for,"photos",ph._id),{caption:$("lbCaption").value.trim()}); toast("Caption saved"); }catch(e){ toast(permMsg(e)); } };
  if($("lbDel")) $("lbDel").onclick=()=>{ $("lbConfirm").innerHTML=`<div class="confirm"><span>Delete this photo for everyone?</span><button class="btn small danger" type="button" id="lbDelYes">Delete</button><button class="btn small" type="button" id="lbDelNo">Keep it</button></div>`;
    $("lbDelNo").onclick=()=>$("lbConfirm").innerHTML="";
    $("lbDelYes").onclick=async()=>{ try{ const next=PH.list[i+1]||PH.list[i-1]; await deleteDoc(doc(db,"projects",PH.for,"photos",ph._id)); PH.open=next?next._id:null; toast("Photo deleted"); if(!PH.open) closeLightbox(); }catch(e){ toast(permMsg(e)); } }; };
}
function closeLightbox(){ PH.open=null; $("lightbox").hidden=true; $("lightbox").innerHTML=""; }
$("photoInput").onchange=e=>{ const fs=[...e.target.files]; e.target.value=""; addPhotos(fs); };
$("lightbox").addEventListener("click",e=>{ if(e.target.id==="lightbox") closeLightbox(); });
document.addEventListener("keydown",e=>{ if(!PH.open||e.target.tagName==="INPUT") return; if(e.key==="Escape") closeLightbox(); if(e.key==="ArrowLeft") $("lbPrev")?.click(); if(e.key==="ArrowRight") $("lbNext")?.click(); });
