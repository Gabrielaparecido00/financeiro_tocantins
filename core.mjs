export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const date = s => new Date(s+'T12:00:00Z');
export const iso = d => d.toISOString().slice(0,10);
export function adjusted(s){const d=date(s),w=d.getUTCDay(); if(w===6)d.setUTCDate(d.getUTCDate()+2);if(w===0)d.setUTCDate(d.getUTCDate()+1);return iso(d);}
export function monthAdd(m,n){const [y,k]=m.split('-').map(Number);return iso(new Date(Date.UTC(y,k-1+n,1,12))).slice(0,7);}
export function monthDate(m,day){const [y,k]=m.split('-').map(Number);const last=new Date(Date.UTC(y,k,0)).getUTCDate();return m+'-'+String(Math.min(day,last)).padStart(2,'0');}
export function monthEnd(m){return monthDate(m,31);}
export function cents(v){if(String(v).trim()==='')return null;const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||Math.abs(n)>1000000000)throw Error('Valor inválido.');return Math.round(n*100);}
export const brl = n => n===null||n===undefined?'A definir':(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const fmt = s => s?s.split('-').reverse().join('/'):'—';
export function occurrences(series,entries,through){const out=[...entries];const existing=new Set(entries.map(x=>x.id));for(const s of series){let m=s.start.slice(0,7);const end=s.end?s.end.slice(0,7):through;while(m<=through&&m<=end){const original=monthDate(m,s.day);const id=s.id+'_'+m;if(original>=s.start&&(!s.end||original<=s.end)&&!existing.has(id)){out.push({id,seriesId:s.id,description:s.description,direction:s.direction,category:s.category,original,due:adjusted(original),amount:s.amount??null,estimated:s.variable&&s.amount!=null,mode:s.variable?'variável':'fixa',status:'open',virtual:true});}if(m===through||m===end)break;m=monthAdd(m,1);}}return out;}
export function balances(entries,days,settings,d){if(!settings.baseDate||d<settings.baseDate)return null;let incoming=0,outgoing=0,fees=0,yields=0;for(const e of entries){if(e.status!=='paid'||e.paidDate<settings.baseDate||e.paidDate>d)continue;if(e.direction==='in')incoming+=e.paidAmount;else outgoing+=e.paidAmount;}for(const x of days)if(x.id>=settings.baseDate&&x.id<=d){fees+=x.feeTotal||0;yields+=x.yieldTotal||0;}return {incoming,outgoing,fees,yields,total:settings.opening+incoming-outgoing-fees+yields};}
export const prevDay=s=>iso(new Date(date(s).getTime()-86400000));
export const nextDay=s=>iso(new Date(date(s).getTime()+86400000));
export function reconciliationTarget(settings,gate,t){if(!settings.baseDate)return null;const last=gate?.lastDay;return last? (last<prevDay(t)?nextDay(last):null):prevDay(settings.baseDate);}
export function openingCalc(entries,days,settings,target,feeTotal,yieldTotal=0){if(target===prevDay(settings.baseDate))return settings.opening;const b=balances(entries,days.filter(x=>x.id!==target),settings,target);return b?b.total-feeTotal+yieldTotal:null;}
export const reportCandidates=(entries,reference)=>entries.filter(e=>e.direction==='out'&&e.status==='open'&&e.due<=reference);

// Last actual scheduled due date, including weekend adjustment.
export function lastPlannedDate(entries,series,currentMonth,direction='out'){
 let horizon=monthEnd(currentMonth);
 const extend=d=>{if(d&&d>horizon)horizon=d;};
 for(const e of entries)if(e.direction===direction&&e.status==='open')extend(e.due);
 for(const s of series){if(s.direction!==direction)continue;
  let m=(s.end||s.start).slice(0,7),d=monthDate(m,s.day);
  if(s.end){if(d>s.end)d=monthDate(monthAdd(m,-1),s.day);if(d<s.start)continue;}
  else if(d<s.start)d=monthDate(monthAdd(m,1),s.day);
  extend(adjusted(d));
 }
 return horizon;
}
export const needsValue=e=>e.amount==null||e.estimated===true;
export function totalDebt(entries,series,currentMonth){
 const horizon=lastPlannedDate(entries,series,currentMonth,'out');
 const rows=occurrences(series.filter(s=>s.direction==='out'),entries,horizon.slice(0,7)).filter(e=>e.direction==='out'&&e.status==='open'&&(!e.virtual||e.due<=horizon));
 const ongoing=series.filter(s=>s.direction==='out'&&!s.end);
 return {total:rows.reduce((n,e)=>n+(e.amount??0),0),unknown:rows.filter(e=>e.amount==null).length,estimated:rows.filter(e=>e.estimated===true).length,horizon,indefinite:ongoing.length,monthly:ongoing.reduce((n,s)=>n+(s.amount??0),0),monthlyUnknown:ongoing.filter(s=>s.amount==null).length,monthlyEstimated:ongoing.some(s=>s.variable&&s.amount!=null)};
}
