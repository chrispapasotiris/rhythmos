'use strict';
window.__rhBooting=true;
const STORE_KEY='rhythmos_time_app_v4';
const DAY_SHORT=['Δε','Τρ','Τε','Πε','Πα','Σα','Κυ'];
const DAY_FULL=['Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο','Κυριακή'];
const MONTH_GEN=['Ιανουαρίου','Φεβρουαρίου','Μαρτίου','Απριλίου','Μαΐου','Ιουνίου','Ιουλίου','Αυγούστου','Σεπτεμβρίου','Οκτωβρίου','Νοεμβρίου','Δεκεμβρίου'];

const RELAX_WEEK=0;
let state=loadState();
let FIXED_DEFS=state.fixedDefs;
let MONTHLY_DEFS=state.monthlyDefs;
let currentTab='day';
let modalOpen=false;
let alertQueue=[];
let toastTimer=null;
let audioCtx=null;
let lastReminderCheck=Date.now();
let focusMode=false;
let pomoSel={type:null,id:null};
let foLastPhase='';

function $(s){return document.querySelector(s);}
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function pad(n){return String(n).padStart(2,'0');}
function esc(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}

function monthKey(ts){const d=new Date(ts||Date.now());return d.getFullYear()+'-'+(d.getMonth()+1);}
function startOfDay(ts){const d=new Date(ts||Date.now());d.setHours(0,0,0,0);return d.getTime();}
function startOfNextDay(ts){const d=new Date(startOfDay(ts));d.setDate(d.getDate()+1);return d.getTime();}
function startOfWeek(ts){const d=new Date(ts||Date.now());d.setHours(0,0,0,0);d.setDate(d.getDate()-mondayIndex(d.getTime()));return d.getTime();}
function startOfNextWeek(ts){const d=new Date(startOfWeek(ts));d.setDate(d.getDate()+7);return d.getTime();}
function mondayIndex(ts){const d=new Date(ts||Date.now());return (d.getDay()+6)%7;}
function daysInMonth(ts){const d=new Date(ts||Date.now());return new Date(d.getFullYear(),d.getMonth()+1,0).getDate();}

function defaultState(){
  return {version:5,active:null,logs:[],
fixedDefs:[],
monthlyDefs:[],
    courses:[],
    reminders:[],monthly:{key:monthKey(),items:{}},
    settings:{sleepHours:8,relaxOvers:2,notifications:false,sound:true,uiScale:'normal',theme:'light',pomodoro:{focusMin:25,breakMin:5,longBreakMin:20}},
    semesterStart:Date.now(),dailyPlans:{},weeklyReviews:[],lastReviewCheck:null,onboardingComplete:false,
    pomodoro:{phase:null,activityType:null,activityId:null,cycleCount:0,phaseEndsAt:0,lastActivity:null}};
}
function mergeCourses(saved){return Array.isArray(saved)?saved.map(function(c){return Object.assign({hours:0,totalHours:0,off:[],type:'core',active:false,color:'#6366f1',color2:'#8b5cf6'},c,{off:[]});}):[];}function loadState(){
  try{const raw=localStorage.getItem(STORE_KEY);if(!raw)return defaultState();const saved=JSON.parse(raw);const def=defaultState();
    if(saved.settings&&(saved.settings.theme==='world3d'||saved.settings.theme==='blackhole'))saved.settings.theme='light';
    return {...def,...saved,
      active:saved.active&&saved.active.start?{...saved.active,shownAlerts:Array.isArray(saved.active.shownAlerts)?saved.active.shownAlerts:[]}:null,
      logs:Array.isArray(saved.logs)?saved.logs:[],reminders:Array.isArray(saved.reminders)?saved.reminders:[],
fixedDefs:Array.isArray(saved.fixedDefs)?saved.fixedDefs.map(d=>({...d,timeRange:Array.isArray(d.timeRange)?d.timeRange:[0,24]})):[],
monthlyDefs:Array.isArray(saved.monthlyDefs)?saved.monthlyDefs:[],
      courses:mergeCourses(saved.courses),settings:{...def.settings,...(saved.settings||{}),pomodoro:{...def.settings.pomodoro,...((saved.settings||{}).pomodoro||{})}},
      monthly:(saved.monthly&&saved.monthly.key===monthKey())?{key:saved.monthly.key,items:saved.monthly.items||{}}:def.monthly,
      dailyPlans:saved.dailyPlans||{},weeklyReviews:saved.weeklyReviews||[],lastReviewCheck:saved.lastReviewCheck||null,onboardingComplete:!!saved.onboardingComplete,
      pomodoro:{...def.pomodoro,...(saved.pomodoro||{})}};
  }catch(e){return defaultState();}
}
function saveState(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){}
  if(window.__TAURI__&&window.__TAURI__.core){try{window.__TAURI__.core.invoke('save_state',{json:JSON.stringify(state)}).catch(function(e){console.warn('durable mirror failed:',e);});}catch(e){}}}
function ensureMonth(){const k=monthKey();if(!state.monthly||state.monthly.key!==k){state.monthly={key:k,items:{}};saveState();}}
function P(){return state.pomodoro;}
function PM(){return state.settings.pomodoro;}

function applyUi(){const s=state.settings||{};const root=document.documentElement;root.classList.remove('blue','dark');if(s.theme==='blue')root.classList.add('blue');else if(s.theme==='dark')root.classList.add('dark');root.classList.toggle('compact',s.uiScale==='small');}
function openAppearance(){const scale=state.settings.uiScale||'normal';const theme=state.settings.theme||'light';
  const body=`<div class="appearance-label">Μέγεθος εφαρμογής</div>
    <div class="appearance-grid" style="grid-template-columns:1fr 1fr">
      <button type="button" class="appearance-choice ${scale==='normal'?'on':''}" data-scale-choice="normal" onclick="setUiScale('normal')"><strong>Κανονικό</strong><small>Το τρέχον</small></button>
      <button type="button" class="appearance-choice ${scale==='small'?'on':''}" data-scale-choice="small" onclick="setUiScale('small')"><strong>Μικρό</strong><small>Συμπαγές</small></button>
    </div>
    <div class="appearance-label">Θέμα</div>
    <div class="appearance-grid">
      <button type="button" class="appearance-choice ${theme==='light'?'on':''}" data-theme-choice="light" onclick="setTheme('light')"><strong>Φωτεινό</strong><small>Ανοιχτό</small></button>
      <button type="button" class="appearance-choice ${theme==='blue'?'on':''}" data-theme-choice="blue" onclick="setTheme('blue')"><strong>Νυχτερινό</strong><small>Μπλε</small></button>
      <button type="button" class="appearance-choice ${theme==='dark'?'on':''}" data-theme-choice="dark" onclick="setTheme('dark')"><strong>Σκοτεινό</strong><small>Γκρι</small></button>
    </div>`;
  openModal({title:'Εμφάνιση',body,buttons:[{text:'Κλείσιμο',class:'btn-primary'}]});}
function setUiScale(v){state.settings.uiScale=v==='small'?'small':'normal';saveState();applyUi();document.querySelectorAll('[data-scale-choice]').forEach(el=>el.classList.toggle('on',el.dataset.scaleChoice===state.settings.uiScale));}
function setTheme(v){state.settings.theme=v==='dark'?'dark':v==='blue'?'blue':'light';saveState();applyUi();document.querySelectorAll('[data-theme-choice]').forEach(el=>el.classList.toggle('on',el.dataset.themeChoice===state.settings.theme));}

function overlap(aS,aE,bS,bE){return Math.max(0,Math.min(aE,bE)-Math.max(aS,bS));}
function pruneLogs(){const cutoff=Date.now()-400*86400000;state.logs=state.logs.filter(l=>l.end>=cutoff);}
function addLogSplit(type,id,start,end){let cur=start;while(cur<end){const next=startOfNextDay(cur);const segEnd=Math.min(end,next);state.logs.push({type,id,start:cur,end:segEnd,dur:(segEnd-cur)/60000,updatedAt:Date.now()});cur=segEnd;}pruneLogs();}
function totalMin(type,id,from,to){let s=state.logs.reduce((acc,l)=>{if(l.type===type&&l.id===id)return acc+overlap(l.start,l.end,from,to)/60000;return acc;},0);const a=state.active;if(a&&a.type===type&&a.id===id)s+=overlap(a.start,Date.now(),from,to)/60000;return s;}
function allTotalMin(from,to){let s=state.logs.reduce((acc,l)=>acc+overlap(l.start,l.end,from,to)/60000,0);const a=state.active;if(a)s+=overlap(a.start,Date.now(),from,to)/60000;return s;}
function occurrences(type,id,from,to){const days=new Set();state.logs.forEach(l=>{if(l.type===type&&l.id===id&&l.dur>0.01&&overlap(l.start,l.end,from,to)>0)days.add(startOfDay(l.start));});const a=state.active;if(a&&a.type===type&&a.id===id){const s=Math.max(a.start,from),e=Math.min(Date.now(),to);if(e>s)days.add(startOfDay(a.start));}return days.size;}

function fmtHM(min){if(!isFinite(min))return '—';const neg=min<-0.5;const m=Math.abs(Math.round(min));const h=Math.floor(m/60),mm=m%60;let out;if(h===0)out=mm+'λ';else if(mm===0)out=h+'ω';else out=h+'ω '+mm+'λ';return (neg?'−':'')+out;}
function fmtPrecise(min){const abs=Math.abs(min);const h=Math.floor(abs/60),m=Math.floor(abs%60),s=Math.round((abs*60)%60);if(h>0)return s?`${h}ω ${m}λ ${s}δ`:`${h}ω ${m}λ`;if(s>0)return `${m}λ ${s}δ`;return `${Math.round(abs)}λ`;}
function fmtClock(ms){const total=Math.max(0,Math.floor(ms/1000));const h=Math.floor(total/3600),m=Math.floor(total%3600/60),s=total%60;return h>0?`${h}:${pad(m)}:${pad(s)}`:`${m}:${pad(s)}`;}
function timeSinceMinutes(min){if(min<1)return 'λιγότερο από 1 λεπτό';if(min<60)return `${Math.floor(min)} λεπτά`;const h=Math.floor(min/60),m=Math.floor(min%60);if(h<24)return m?`${h} ώρες ${m} λεπτά`:`${h} ώρες`;const d=Math.floor(h/24),rh=h%24;return rh?`${d} μέρες ${rh} ώρες`:`${d} μέρες`;}
function countdownText(min){if(min<=0)return `Εκπρόθεσμη κατά ${timeSinceMinutes(-min)}`;return timeSinceMinutes(min);}
function formatDate(ts){const d=new Date(ts);return `${DAY_FULL[mondayIndex(ts)]}, ${d.getDate()} ${MONTH_GEN[d.getMonth()]}`;}
function shortDate(ts){const d=new Date(ts);return `${d.getDate()}/${d.getMonth()+1}`;}
function weekRangeText(){const s=startOfWeek();const d=new Date(s);d.setDate(d.getDate()+6);return `${shortDate(s)} – ${shortDate(d.getTime())}`;}
function greeting(){const h=new Date().getHours();if(h<5)return 'Καλή ξεκούραση';if(h<12)return 'Καλημέρα';if(h<17)return 'Καλό απόγευμα';if(h<22)return 'Καλό βράδυ';return 'Καλή ξεκούραση';}

function relaxBaseDaily(){const d=FIXED_DEFS.find(x=>x.id==='relax');return d?d.weekly/7:RELAX_WEEK/7;}
function relaxDouble(){return relaxBaseDaily()*2;}
function relaxOversUsed(includeToday){const base=relaxBaseDaily();const ws=startOfWeek();const today=startOfDay();let count=0;for(let i=0;i<7;i++){const d=new Date(ws);d.setDate(d.getDate()+i);const ds=d.getTime();if(ds>today)continue;if(includeToday===false&&ds>=today)continue;const m=totalMin('fixed','relax',ds,startOfNextDay(ds));if(m>base+0.5)count++;}return count;}
function fixedInfo(id){const def=FIXED_DEFS.find(d=>d.id===id);if(!def)return null;const dayMin=totalMin('fixed',id,startOfDay(),startOfNextDay());const weekMin=totalMin('fixed',id,startOfWeek(),startOfNextWeek());const occ=occurrences('fixed',id,startOfWeek(),startOfNextWeek());let dailyCap=def.daily,weeklyCap=def.weekly,hardLimit=Infinity,extra={};if(id==='relax'){const base=relaxBaseDaily();const allowed=state.settings.relaxOvers;const oversBefore=relaxOversUsed(false);const oversDisplay=relaxOversUsed(true);const canOver=oversBefore<allowed;dailyCap=base;weeklyCap=def.weekly;hardLimit=canOver?base*2:base;extra={base,double:base*2,overs:oversDisplay,oversBefore,allowed,canOver,weeklyMax:def.weekly+allowed*base};}else if(def.hard){hardLimit=dailyCap;}return {def,dayMin,weekMin,occ,dailyCap,weeklyCap,hardLimit,dayRemaining:dailyCap-dayMin,dayOver:Math.max(0,dayMin-dailyCap),weekRemaining:weeklyCap-weekMin,weekOver:Math.max(0,weekMin-weeklyCap),target:def.target,...extra};}
function courseInfo(c){const dayMin=totalMin('course',c.id,startOfDay(),startOfNextDay());const weekMin=totalMin('course',c.id,startOfWeek(),startOfNextWeek());const targetMin=(c.hours||0)*60;const placed=(typeof schedulePlacedDays==='function')?schedulePlacedDays(c.id):null;const off=(placed&&placed.length>0)?[0,1,2,3,4,5,6].filter(d=>!placed.includes(d)):(Array.isArray(c.off)?c.off:[]);const activeDays=Math.max(1,7-off.length);const dailyTarget=targetMin/activeDays;const today=mondayIndex();const isOff=off.includes(today);let remActive=0;for(let i=today;i<7;i++)if(!off.includes(i))remActive++;const remaining=Math.max(0,targetMin-weekMin);const todayTarget=(!isOff&&remActive>0&&remaining>0)?Math.min(dailyTarget,remaining/remActive):0;return {course:c,dayMin,weekMin,targetMin,remaining,dailyTarget,todayTarget,isOff,off,activeDays,remActive,placed:placed?placed.length:0};}
function budgetSnapshot(courses,fixedDefs,sleepHours){const sleepW=sleepHours*7*60;const fixedW=fixedDefs.reduce((s,d)=>s+d.weekly,0);const courseW=courses.filter(c=>c.active&&c.hours>0).reduce((s,c)=>s+c.hours*60,0);const weekRem=10080-sleepW-fixedW-courseW;const fixedDay=fixedW/7;const loads=[0,0,0,0,0,0,0];courses.forEach(c=>{if(!c.active||!c.hours)return;const off=Array.isArray(c.off)?c.off:[];const activeDays=Math.max(1,7-off.length);const per=c.hours*60/activeDays;for(let d=0;d<7;d++)if(!off.includes(d))loads[d]+=per;});const days=loads.map(l=>1440-sleepHours*60-fixedDay-l);return {weekRem,days};}
function budgetPanelHTML(snap){const cls=v=>v>0.5?'text-success':(v<-0.5?'text-danger':'');const cells=snap.days.map((v,i)=>`<span class="day-chip" style="${v<-0.5?'background:linear-gradient(135deg,#ef4444,#f97316);color:#fff;border-color:transparent':''}">${DAY_SHORT[i]} <b class="${cls(v)}">${fmtHM(v)}</b></span>`).join('');return `<p class="note" style="margin:0 0 8px">Προγραμματισμένο υπόλοιπο 24ώρων ανά ημέρα και εβδομάδα. Πράσινο περισσεύει, γκρι ακριβώς, κόκκινο ξεπερνάς.</p><div class="day-chips">${cells}</div><div class="plan-row"><span>Εβδομάδα</span><strong class="${cls(snap.weekRem)}">${fmtHM(snap.weekRem)}</strong></div>`;}
function budgetBad(snap){return snap.weekRem<-0.5||snap.days.some(v=>v<-0.5);}
function plannedWeeklyMin(){const fixed=FIXED_DEFS.reduce((s,d)=>s+d.weekly,0);const courses=state.courses.filter(c=>c.active&&c.hours>0).reduce((s,c)=>s+c.hours*60,0);return fixed+courses;}
function dailyFreeMin(){var snap=(typeof budgetSnapshotExact==='function'?budgetSnapshotExact:budgetSnapshot)(state.courses,FIXED_DEFS,state.settings.sleepHours);return snap.days.reduce(function(a,b){return a+b;},0)/7;}
function selectedMonthlyMin(){ensureMonth();return MONTHLY_DEFS.reduce((s,it)=>s+(state.monthly.items[it.id]?it.hours*60:0),0);}
function monthlyFreeMin(){return daysInMonth()*dailyFreeMin()-selectedMonthlyMin();}
function activeElapsedMs(){if(!state.active)return 0;const a=state.active;const ref=a.pausedAt||Date.now();return Math.max(0,ref-a.start);}
function focusUI(){return focusMode||P().phase==='focus';}

function getDayLoad(dayIndex){const ws=startOfWeek();const d=new Date(ws);d.setDate(d.getDate()+dayIndex);const ds=d.getTime();const de=startOfNextDay(ds);let load=0;FIXED_DEFS.forEach(def=>{load+=totalMin('fixed',def.id,ds,de);});state.courses.forEach(c=>{if(c.active&&c.hours>0&&!c.off.includes(dayIndex))load+=totalMin('course',c.id,ds,de);});return load;}
function todayAwakeMin(){var s=(typeof sleepTodayMin==='function')?(sleepTodayMin()||0):0;return 1440-(s||(state.settings.sleepHours*60));}
function getHeavyDayWarning(){const today=mondayIndex();const load=getDayLoad(today);const awakeMin=todayAwakeMin();const threshold=awakeMin*(state.settings.heavyDayPct||85)/100;if(load>=threshold){return {heavy:true,load,remaining:awakeMin-load,threshold};}return {heavy:false,load,remaining:awakeMin-load,threshold};}
function plannedLoadForDay(idx){var snap=(typeof budgetSnapshotExact==='function'?budgetSnapshotExact:budgetSnapshot)(state.courses,FIXED_DEFS,state.settings.sleepHours);var sleepD=(idx===mondayIndex())?(1440-todayAwakeMin()):(state.settings.sleepHours*60);return Math.max(0,1440-sleepD-(snap.days[idx]||0));}
function getUpcomingHeavyDays(){var today=mondayIndex();var awakeMin=1440-state.settings.sleepHours*60;var threshold=awakeMin*(state.settings.heavyDayPct||85)/100;var heavy=[];for(var i=today+1;i<7;i++){var load=plannedLoadForDay(i);if(load>=threshold)heavy.push({day:i,load:load,remaining:awakeMin-load});}return heavy;}
function getQuickActions(){const quickIds=['gym','food','reading','relax'].filter(id=>FIXED_DEFS.some(d=>d.id===id));FIXED_DEFS.forEach(d=>{if(quickIds.length<4&&!quickIds.includes(d.id))quickIds.push(d.id);});return quickIds.map(id=>{const def=FIXED_DEFS.find(d=>d.id===id);if(!def)return null;const info=fixedInfo(id);const isActive=state.active&&state.active.type==='fixed'&&state.active.id===id;const otherActive=state.active&&!isActive;return {def,info,isActive,otherActive,canStart:!otherActive&&(!info.def.hard||info.dayMin<info.hardLimit-0.05)};}).filter(Boolean);}
function getTodayTimeline(){const ds=startOfDay();const de=startOfNextDay(ds);const items=[];state.logs.forEach(l=>{if(l.end<=ds||l.start>=de)return;const s=Math.max(l.start,ds),e=Math.min(l.end,de);let name='';let color='#6366f1';if(l.type==='fixed'){const def=FIXED_DEFS.find(d=>d.id===l.id);if(def){name=def.name;color=def.color;}}else if(l.type==='course'){const c=state.courses.find(x=>x.id===l.id);if(c){name=c.name;color=c.color;}}items.push({start:s,end:e,dur:(e-s)/60000,name,color,type:l.type});});const a=state.active;if(a&&a.start<de&&a.start>=ds){let name='';let color='#6366f1';if(a.type==='fixed'){const def=FIXED_DEFS.find(d=>d.id===a.id);if(def){name=def.name;color=def.color;}}else if(a.type==='course'){const c=state.courses.find(x=>x.id===a.id);if(c){name=c.name;color=c.color;}}items.push({start:a.start,end:Date.now(),dur:(Date.now()-a.start)/60000,name,color,type:a.type,active:true});}state.courses.forEach(c=>{if(!c.active||!c.hours||c.off.includes(mondayIndex()))return;const dayMin=totalMin('course',c.id,ds,de);const info=courseInfo(c);if(info.todayTarget>dayMin+0.5){items.push({start:null,end:null,dur:info.todayTarget-dayMin,name:c.name,color:c.color,type:'course',planned:true});}});items.sort((a,b)=>((a.start===null)?Infinity:a.start)-((b.start===null)?Infinity:b.start));return items;}
function getWeeklyFixedData(){const ws=startOfWeek();const data=[];for(let i=0;i<7;i++){const d=new Date(ws);d.setDate(d.getDate()+i);const ds=d.getTime();const de=startOfNextDay(ds);const day={day:DAY_SHORT[i],total:0,items:[]};FIXED_DEFS.forEach(def=>{const m=totalMin('fixed',def.id,ds,de);if(m>0.5){day.items.push({name:def.name,min:m,color:def.color});day.total+=m;}});state.courses.forEach(c=>{if(!c.active||!c.hours)return;const m=totalMin('course',c.id,ds,de);if(m>0.5){day.items.push({name:c.name,min:m,color:c.color});day.total+=m;}});data.push(day);}return data;}
function getStats4Weeks(){const now=Date.now();const fourWeeks=28*86400000;const from=now-fourWeeks;const stats={};FIXED_DEFS.forEach(def=>{const total=totalMin('fixed',def.id,from,now);const days=new Set();state.logs.forEach(l=>{if(l.type==='fixed'&&l.id===def.id&&l.dur>0.01&&l.start>=from){days.add(Math.floor((l.start-from)/86400000));}});const avg=days.size>0?total/days.size:0;const prev=totalMin('fixed',def.id,from-fourWeeks,from);const trend=prev>0?((total-prev)/prev*100):0;const dayTotals={};state.logs.forEach(l=>{if(l.type==='fixed'&&l.id===def.id&&l.start>=from){const k=startOfDay(l.start);dayTotals[k]=(dayTotals[k]||0)+l.dur;}});const overCount=Object.keys(dayTotals).filter(k=>dayTotals[k]>def.daily+0.5).length;stats[def.id]={total,avg,days:days.size,trend,overCount};});return stats;}
function getDailyPlanKey(ts){const d=new Date(ts||Date.now());return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;}
function timeToMinutes(t){if(!t)return 0;const [h,m]=t.split(':').map(Number);return h*60+m;}
function getSmartSuggestions(){const suggestions=[];const today=mondayIndex();const ds=startOfDay();const de=startOfNextDay(ds);const awakeMin=todayAwakeMin();const logged=allTotalMin(ds,de);const freeTime=awakeMin-logged;const currentHour=new Date().getHours();if(freeTime<30)return suggestions;state.courses.forEach(c=>{if(!c.active||!c.hours||c.off.includes(today))return;const info=courseInfo(c);if(info.remaining>60){const priority=info.remaining>180?'high':info.remaining>120?'medium':'low';suggestions.push({type:'course',id:c.id,name:c.name,duration:Math.min(info.remaining,freeTime),priority,reason:`Χρειάζεσαι ${fmtHM(info.remaining)} ακόμα`,timeOk:true});}});FIXED_DEFS.forEach(def=>{const info=fixedInfo(def.id);const [sH,eH]=def.timeRange||[0,24];const timeOk=currentHour>=sH&&currentHour<eH;if(def.target&&info.occ<def.target&&timeOk){suggestions.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(def.daily,freeTime),priority:'medium',reason:`${info.occ}/${def.target} φορές`,timeOk});}if(def.id==='walk'&&info.dayRemaining>60&&timeOk&&!(def.target&&info.occ<def.target)){suggestions.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(120,freeTime),priority:'low',reason:'Δικαίωμα βόλτας',timeOk});}if(def.id==='relax'&&info.dayRemaining>30&&timeOk){suggestions.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(info.dayRemaining,freeTime),priority:'low',reason:'Χαλάρωση',timeOk});}});suggestions.sort((a,b)=>{if(a.timeOk!==b.timeOk)return b.timeOk-a.timeOk;const p={high:3,medium:2,low:1};return p[b.priority]-p[a.priority];});return suggestions.slice(0,state.settings.suggestionLimit||3);}
function generateWeeklyReview(){const ws=startOfWeek();const we=startOfNextWeek();const now=Date.now();if(now<we-2*3600000)return null;const weekKey=`${shortDate(ws)}-${shortDate(we-86400000)}`;if(state.weeklyReviews.find(r=>r.key===weekKey))return null;const totalStudy=state.courses.filter(c=>c.active&&c.hours>0).reduce((s,c)=>s+totalMin('course',c.id,ws,we),0);const targetStudy=state.courses.filter(c=>c.active&&c.hours>0).reduce((s,c)=>s+c.hours*60,0);let complianceDays=0,totalDays=0;for(let i=0;i<7;i++){const d=new Date(ws);d.setDate(d.getDate()+i);const ds=d.getTime();const de=startOfNextDay(ds);let ok=true;FIXED_DEFS.forEach(def=>{if(totalMin('fixed',def.id,ds,de)>def.daily+0.5)ok=false;});totalDays++;if(ok)complianceDays++;}const relaxTotal=totalMin('fixed','relax',ws,we);const relaxOvers=relaxOversUsed(true);const gymTotal=totalMin('fixed','gym',ws,we);const gymOcc=occurrences('fixed','gym',ws,we);const review={key:weekKey,date:now,stats:{study:{total:totalStudy,target:targetStudy,pct:targetStudy>0?totalStudy/targetStudy*100:0},compliance:{days:complianceDays,total:totalDays,rate:totalDays>0?complianceDays/totalDays*100:0},relax:{total:relaxTotal,overs:relaxOvers},gym:{total:gymTotal,occurrences:gymOcc},suggestions:[]}};if(review.stats.study.pct<90)review.stats.suggestions.push(`Αύξησε τη μελέτη κατά ${fmtHM(targetStudy-totalStudy)}`);if(review.stats.compliance.rate<80)review.stats.suggestions.push('Μείνε εντός ορίων περισσότερο');if(relaxOvers>0)review.stats.suggestions.push(`Μείωσε υπερβάσεις χαλάρωσης (${relaxOvers})`);if(gymOcc<4)review.stats.suggestions.push(`Γυμναστήριο ${4-gymOcc} φορές ακόμα`);state.weeklyReviews.push(review);state.lastReviewCheck=now;saveState();return review;}

/* ===== POMODORO ===== */
function pomoActivityName(){const p=P();if(!p.activityType)return 'Ελεύθερο focus';if(p.activityType==='course'){const c=state.courses.find(x=>x.id===p.activityId);return c?c.name:'Μάθημα';}const def=FIXED_DEFS.find(d=>d.id===p.activityId);return def?def.name:'Δραστηριότητα';}
function pomoPhaseRemaining(){const p=P();const hb=state.healthBreak;const ref=(hb&&hb.pomo)?hb.start:Date.now();return Math.max(0,p.phaseEndsAt-ref);}
function eligibleCoursesToday(){
  const today=mondayIndex();
  return state.courses.filter(c=>c.active&&c.hours>0&&!c.off.includes(today));
}
function openPomodoroSetup(){
  const p=P();const pm=PM();
  if(p.phase){openModal({title:'Τρέχει ήδη pomodoro',message:'Υπάρχει κύκλος σε φάση «'+(p.phase==='focus'?'Focus':p.phase==='break'?'Διάλειμμα':p.phase==='longbreak'?'Μεγάλο διάλειμμα':'Αναμονή νέου κύκλου')+'». Διάλεξε τι θες να κάνεις.',buttons:[{text:'Άνοιγμα κύκλου',class:'btn-primary',onClick:function(){openFocusOverlay();}},{text:'Τερματισμός & νέος',class:'btn-stop',onClick:function(){abortPomodoro(true);openPomodoroSetup();}},{text:'Άκυρο',class:'btn-ghost'}]});return;}
  const eligible=eligibleCoursesToday();
  const opts=[];
  /* Τελευταία επιλογή μόνο αν είναι μάθημα και παραμένει επιλέξιμο σήμερα */
  let lastOpt=null;
  if(p.lastActivity&&p.lastActivity.type==='course'){
    const c=eligible.find(x=>x.id===p.lastActivity.id);
    if(c)lastOpt={type:'course',id:c.id,name:c.name,meta:`Τελευταία επιλογή · Υπόλοιπο ${fmtHM(courseInfo(c).remaining)}`,color:c.color,color2:c.color2,short:c.name.charAt(0),last:true};
  }
  if(lastOpt)opts.push(lastOpt);
  eligible.filter(c=>!lastOpt||lastOpt.id!==c.id)
    .sort((a,b)=>courseInfo(b).remaining-courseInfo(a).remaining)
    .forEach(c=>{const info=courseInfo(c);opts.push({type:'course',id:c.id,name:c.name,meta:`Υπόλοιπο ${fmtHM(info.remaining)}`,color:c.color,color2:c.color2,short:c.name.charAt(0)});});
  /* Ελεύθερο focus στο τέλος */
  opts.push({type:null,id:null,name:'Ελεύθερο focus',meta:'Χωρίς καταγραφή χρόνου',color:'#64748b',color2:'#475569',short:'—'});
  /* Επικύρωση επιλογής: αγνόηση παλιών fixed επιλογών και μη επιλέξιμων */
  if(pomoSel.type==='fixed')pomoSel={type:null,id:null};
  const inList=opts.some(o=>o.type===pomoSel.type&&o.id===pomoSel.id);
  if(!inList){
    if(lastOpt)pomoSel={type:lastOpt.type,id:lastOpt.id};
    else if(eligible.length)pomoSel={type:'course',id:eligible.sort((a,b)=>courseInfo(b).remaining-courseInfo(a).remaining)[0].id};
    else pomoSel={type:null,id:null};
  }
  const body=`
    <p class="muted" style="margin-bottom:12px">${state.active?`Τρέχει ήδη «${state.active.type==='course'?(state.courses.find(x=>x.id===state.active.id)||{name:''}).name:(FIXED_DEFS.find(d=>d.id===state.active.id)||{name:''}).name}». Θα σταματήσει και θα καταγραφεί.`:'Διάλεξε μάθημα. Ο χρόνος θα καταγραφεί εκεί.'}</p>
    <div id="pomoOpts">${opts.map((o,i)=>`<button type="button" class="pomo-option ${((pomoSel.type===o.type)&&(pomoSel.id===o.id))?'on':''}" data-pi="${i}" style="--accent:${o.color};--accent2:${o.color2}" onclick="pomoPick(${i},${o.type===null?'null':`'${o.type}'`},${o.id===null||o.id===undefined?'null':`'${o.id}'`})">
      <span class="picon">${o.short}</span>
      <span class="pmid"><span class="pname">${esc(o.name)}${o.last?' <span class="badge">Τελευταίο</span>':''}</span>${o.meta?`<span class="pmeta">${o.meta}</span>`:''}</span>
    </button>`).join('')}</div>
    <p class="note" style="margin:4px 0 14px">Τα σημερινά ρεπό μαθημάτων δεν εμφανίζονται.</p>
    <div class="field"><label>Διάρκεια focus</label>
      <div class="stepper-row"><button type="button" class="step-btn" onclick="pomoAdjust('focus',-5)">−5</button><input id="pomoFocus" type="number" min="5" max="120" step="1" value="${pm.focusMin}" onchange="pomoSet('focus',this.value)"><button type="button" class="step-btn" onclick="pomoAdjust('focus',5)">+5</button><span class="unit">λεπτά</span></div>
      <div class="preset-row" style="margin-top:8px"><button type="button" class="preset" onclick="pomoPreset(25,5)">25/5</button><button type="button" class="preset" onclick="pomoPreset(50,10)">50/10</button><button type="button" class="preset" onclick="pomoPreset(15,3)">15/3</button><button type="button" class="preset" onclick="pomoPreset(90,20)">90/20</button></div>
    </div>
    <div class="field"><label>Διάλειμμα</label>
      <div class="stepper-row"><button type="button" class="step-btn" onclick="pomoAdjust('break',-5)">−5</button><input id="pomoBreak" type="number" min="1" max="30" step="1" value="${pm.breakMin}" onchange="pomoSet('break',this.value)"><button type="button" class="step-btn" onclick="pomoAdjust('break',5)">+5</button><span class="unit">λεπτά</span></div>
    </div>
    <div class="field"><label>Μεγάλο διάλειμμα (κάθε 4 κύκλους)</label>
      <div class="stepper-row"><button type="button" class="step-btn" onclick="pomoAdjust('long',-5)">−5</button><input id="pomoLong" type="number" min="5" max="60" step="1" value="${pm.longBreakMin}" onchange="pomoSet('long',this.value)"><button type="button" class="step-btn" onclick="pomoAdjust('long',5)">+5</button><span class="unit">λεπτά</span></div>
    </div>`;
  openModal({title:'Νέος κύκλος Pomodoro',body,buttons:[{text:'Ακύρωση',class:'btn-ghost'},{text:'Έναρξη',class:'btn-primary',close:false,onClick:()=>{startPomodoro();}}]});
}
function pomoPick(i,type,id){pomoSel={type:type||null,id:id||null};document.querySelectorAll('.pomo-option').forEach(el=>el.classList.toggle('on',el.dataset.pi===String(i)));}
function pomoSet(kind,val){const pm=PM();if(kind==='focus')pm.focusMin=clamp(parseInt(val)||25,5,120);if(kind==='break')pm.breakMin=clamp(parseInt(val)||5,1,30);if(kind==='long')pm.longBreakMin=clamp(parseInt(val)||20,5,60);saveState();const el=kind==='focus'?$('#pomoFocus'):kind==='break'?$('#pomoBreak'):$('#pomoLong');if(el)el.value=kind==='focus'?pm.focusMin:kind==='break'?pm.breakMin:pm.longBreakMin;}
function pomoAdjust(kind,delta){const pm=PM();if(kind==='focus')pomoSet('focus',pm.focusMin+delta);if(kind==='break')pomoSet('break',pm.breakMin+delta);if(kind==='long')pomoSet('long',pm.longBreakMin+delta);}
function pomoPreset(f,b){pomoSet('focus',f);pomoSet('break',b);}
function startPomodoro(){
  const pm=PM();const p=P();
  if(state.active)endSession(true);
  p.phase='focus';p.activityType=pomoSel.type;p.activityId=pomoSel.id;p.cycleCount=0;p.phaseEndsAt=Date.now()+pm.focusMin*60000;
  p.lastActivity=pomoSel.type?{type:pomoSel.type,id:pomoSel.id}:null;
  saveState();closeModal();
  if(pomoSel.type)doStart(pomoSel.type,pomoSel.id);else render();
  openFocusOverlay();
}
function endSession(silent){
  if(!state.active)return;
  const a=state.active;
  const end=a.pausedAt||Date.now();
  if(end>a.start+500)addLogSplit(a.type,a.id,a.start,end);
  state.active=null;
  if(typeof healthClear==='function') healthClear();
  saveState();
  if(!silent)render();
}
function completeFocus(){
  const p=P();endSession(true);p.cycleCount++;
  const long=p.cycleCount%4===0;const dur=long?PM().longBreakMin:PM().breakMin;
  p.phase=long?'longbreak':'break';p.phaseEndsAt=Date.now()+dur*60000;saveState();
  beep();
  pushAlert({title:long?'🎉 Μεγάλο διάλειμμα':'☕ Διάλειμμα',message:`Ολοκλήρωσες ${p.cycleCount} κύκλο(ους) στο ${pomoActivityName()}. Ξεκίνησε διάλειμμα ${dur}λ.`,buttons:[{text:'Παράλειψη',class:'btn-ghost',onClick:()=>skipToProposal()},{text:'Εντάξει'}]});
  render();updateFocusOverlay(true);
}
function skipToProposal(){const p=P();p.phase='proposal';p.phaseEndsAt=0;saveState();render();updateFocusOverlay(true);}
function completeBreak(){const p=P();p.phase='proposal';p.phaseEndsAt=0;saveState();beep();
  pushAlert({title:'⏰ Τέλος διαλείμματος',message:`Νέος κύκλος στο ${pomoActivityName()};`,buttons:[{text:'Νέος κύκλος',class:'btn-primary',onClick:()=>startNextCycle()},{text:'Αλλαγή',class:'btn-ghost',onClick:()=>openPomodoroSetup()},{text:'Τέλος',class:'btn-ghost',onClick:()=>abortPomodoro()}]});
  render();updateFocusOverlay(true);}
function startNextCycle(){const p=P();const la=p.lastActivity;p.phase='focus';p.phaseEndsAt=Date.now()+PM().focusMin*60000;saveState();if(la&&la.type){endSession(true);doStart(la.type,la.id);}closeModal();render();openFocusOverlay();}
function abortPomodoro(silent){const p=P();if(p.phase==='focus')endSession(true);p.phase=null;p.phaseEndsAt=0;saveState();closeFocusOverlay();if(!silent){showToast('Το pomodoro τερματίστηκε.');}render();}
function finishFocusEarly(){completeFocus();}
function openFocusOverlay(){const p=P();if(!p.phase){openPomodoroSetup();return;}$('#focusOverlay').classList.remove('hidden');updateFocusOverlay(true);}
function closeFocusOverlay(){$('#focusOverlay').classList.add('hidden');}
function updateFocusOverlay(force){
  const p=P();const ov=$('#focusOverlay');if(!ov)return;
  if(!p.phase){ov.classList.add('hidden');foLastPhase='';return;}
  if(!ov.classList.contains('hidden')||force){
    const label=$('#foLabel'),act=$('#foActivity'),timer=$('#foTimer'),dots=$('#foDots'),acts=$('#foActions');
    if(p.phase==='focus'){label.textContent='Focus';act.textContent=pomoActivityName();}
    else if(p.phase==='break'){label.textContent='Διάλειμμα';act.textContent=pomoActivityName();}
    else if(p.phase==='longbreak'){label.textContent='Μεγάλο διάλειμμα';act.textContent=pomoActivityName();}
    else{label.textContent='Έτοιμος για νέο κύκλο';act.textContent=pomoActivityName();}
    timer.textContent=p.phase==='proposal'?'—':fmtClock(pomoPhaseRemaining());
    let filled=p.cycleCount%4;if(filled===0&&p.cycleCount>0&&p.phase!=='focus')filled=4;
    dots.innerHTML=[0,1,2,3].map(i=>`<div class="pomo-dot ${i<filled?'filled':''}"></div>`).join('');
    const ch=$('#foChoices');
    if(ch){
      if(p.phase==='focus'){ch.innerHTML='';ch.classList.add('hidden');ch.dataset.built='';}
      else{
        ch.classList.remove('hidden');
        if(!ch.dataset.built){
          ch.dataset.built='1';
          ch.innerHTML='<button type="button" class="fo-chip" onclick="rhWikiOpen()"><span class="wk-logo">'+(typeof rhWikiLogo==='function'?rhWikiLogo(16):'')+'</span>Βικιπαίδεια</button>'
            +'<button type="button" class="fo-chip" onclick="rhBrainOpen()">Brainstorming</button>';
        }
      }
    }
    if(foLastPhase!==p.phase){
      foLastPhase=p.phase;
      if(p.phase==='focus')acts.innerHTML=`<button class="btn btn-success" onclick="finishFocusEarly()">Ολοκλήρωση κύκλου</button><button class="btn btn-stop" onclick="abortPomodoro()">Τερματισμός</button>`;
      else if(p.phase==='break'||p.phase==='longbreak')acts.innerHTML=`<button class="btn btn-primary" onclick="skipToProposal()">Παράλειψη</button><button class="btn btn-stop" onclick="abortPomodoro()">Τερματισμός</button>`;
      else acts.innerHTML=`<button class="btn btn-primary" onclick="startNextCycle()">Νέος κύκλος</button><button class="btn btn-ghost" onclick="openPomodoroSetup()">Αλλαγή</button><button class="btn btn-stop" onclick="abortPomodoro()">Τέλος</button>`;
    }
  }
}
function updateFocusBadge(){
const b=$('#focusBadge');if(!b)return;const p=P();
if(p.phase){
b.textContent=(p.phase==='focus'?'🎯 ':(p.phase==='break'||p.phase==='longbreak')?'☕ ':' ')+(p.phase==='proposal'?'νέος κύκλος;':fmtClock(pomoPhaseRemaining()));
b.classList.remove('hidden');
}else b.classList.add('hidden');
}

/* ===== RENDER ===== */
var rhRenderDepth=0;
function render(){
  if(window.__rhBooting||rhRenderDepth>2)return;
  rhRenderDepth++;
  try{
    ensureMonth();renderHeader();renderNav();renderView();renderRunningDock();updateFocusBadge();
    if(!state.onboardingComplete)showOnboarding();
    if(typeof rhPostRender==='function')rhPostRender();
  }finally{rhRenderDepth--;}
}
function renderHeader(){$('#headerDate').textContent=formatDate(Date.now());}
function renderNav(){document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.tab===currentTab));}
function setTab(tab){currentTab=tab;render();window.scrollTo({top:0,behavior:'smooth'});}
function renderView(){if(window.rhShellIsOn&&window.rhShellIsOn()&&typeof window.rhRenderAllPanels==='function'){window.rhRenderAllPanels();return;}const view=$('#view');if(currentTab==='day')view.innerHTML=renderDay();else if(currentTab==='activities')view.innerHTML=renderActivities();else if(currentTab==='schedule')view.innerHTML=renderSchedule();else if(currentTab==='analysis')view.innerHTML=renderAnalysis();else view.innerHTML=renderSettings();if(typeof rhActApplyView==='function')rhActApplyView();}

function renderDay(){
  const sleepMin=state.settings.sleepHours*60;const awake=todayAwakeMin();
  const logged=allTotalMin(startOfDay(),startOfNextDay());const remain=awake-logged;
  const pct=clamp(logged/awake*100,0,100);const circ=2*Math.PI*58;const off=circ*(1-pct/100);
  const planned=plannedWeeklyMin();const sleepWeek=sleepMin*7;const freeWeek=10080-sleepWeek-planned;
  const monthFree=monthlyFreeMin();const selMonth=selectedMonthlyMin();const today=mondayIndex();
  const activeToday=state.courses.filter(c=>c.active&&c.hours>0&&!c.off.includes(today));
  const offToday=state.courses.filter(c=>c.active&&c.hours>0&&c.off.includes(today));
  const dueReminders=state.reminders.filter(r=>Date.now()>=r.lastDone+r.intervalMin*60000);
  const heavy=getHeavyDayWarning();const upcomingHeavy=getUpcomingHeavyDays();
  const quickActions=getQuickActions();const suggestions=getSmartSuggestions();
  const clean=focusUI();
  let html=`<div class="card"><div class="hero-top"><div><h2>${greeting()}</h2><p class="muted" style="margin-top:6px">Εβδομάδα: ${weekRangeText()}</p></div>
    <div class="ring-wrap"><svg viewBox="0 0 140 140"><defs><linearGradient id="homeGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#10b981"/></linearGradient></defs><circle class="ring-bg" cx="70" cy="70" r="58"/><circle id="homeRingFg" class="ring-fg" cx="70" cy="70" r="58" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/></svg><div class="ring-center"><strong id="homeRemain" class="${remain<0?'text-danger':'text-success'}">${fmtHM(remain)}</strong><span>ελεύθερα τώρα</span></div></div></div>
    <div class="hero-stats"><div class="stat-box"><span>Καταγραφή σήμερα</span><strong id="homeLogged">${fmtHM(logged)}</strong></div><div class="stat-box"><span>Ξύπνιος χρόνος</span><strong>${fmtHM(awake)}</strong></div></div></div>`;
  if(heavy.heavy){html+=`<div class="card" style="--accent:#ef4444;--accent2:#f97316"><div class="heavy-warning"><strong>⚠ Βαρειά μέρα</strong><p>${fmtHM(heavy.load)} από ${fmtHM(awake)} ώρες. Σου μένουν ${fmtHM(heavy.remaining)}.</p></div>${upcomingHeavy.length?`<p class="note">Επίσης βαριές: ${upcomingHeavy.map(h=>DAY_FULL[h.day]).join(', ')}</p>`:''}</div>`;}
  html+=`<div class="card"><div class="row"><div><h3>🍅 Pomodoro</h3><p class="muted">${PM().focusMin}λ focus / ${PM().breakMin}λ διάλειμμα</p></div><button class="btn btn-primary" onclick="openPomodoroSetup()">Έναρξη κύκλου</button></div></div>`;
  const todaySlots=(typeof scheduleGetDay==='function')?scheduleGetDay(today):[];
  if(todaySlots.length>0){html+=`<div class="card"><h3>📋 Πλάνο σήμερα</h3><div class="stack" style="margin-top:12px">${todaySlots.map(function(s){var eff=(typeof slotEff==='function')?slotEff(s):{start:s.start,end:s.end,status:'pending',overtime:false};var st=(typeof slotStatusGet==='function')?slotStatusGet(s.id):null;var status=eff.status||(st&&st.status)||'pending';var pill='';if(status==='done')pill='<span class="pill success">Ολοκληρώθηκε</span>';else if(status==='skipped')pill='<span class="pill danger">Παράλειψη</span>';else if(status==='accepted'||status==='late')pill=eff.overtime?'<span class="pill danger">Υπέρβαση</span>':'<span class="pill info">Τρέχει</span>';else pill='<span class="pill warn">Προγραμματισμένη</span>';var dur=timeToMinutes(eff.end)-timeToMinutes(eff.start);return `<div class="list-row"><div class="list-left"><strong>${esc(scheduleActivityName(s.activityId))}</strong><span class="muted" style="font-size:.72rem">${eff.start} – ${eff.end}</span></div><div style="text-align:right">${pill}<div class="list-value">${fmtHM(dur)}</div></div></div>`;}).join('')}</div><div class="actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="scheduleOpen(${today})">Επεξεργασία προγράμματος</button></div></div>`;}
  if(!clean){html+=`<div class="card"><h3>⚡ Γρήγορη έναρξη</h3><div class="quick-grid">${quickActions.map(q=>`<button class="quick-btn" style="--accent:${q.def.color};--accent2:${q.def.color2}" onclick="${q.canStart?`startFixed('${q.def.id}')`:'showToast(\'Τρέχει άλλο\')'}"><div class="qicon">${esc(q.def.short)}</div><span>${esc(q.def.name.split(' ')[0])}</span></button>`).join('')}</div></div>`;}
  if(suggestions.length&&!clean){html+=`<div class="card"><h3>💡 Προτάσεις (${fmtHM(remain)} ελεύθερα)</h3>${suggestions.map(s=>`<div class="suggestion-card"><strong>${esc(s.name)}${!s.timeOk?' ⏰ Εκτός ώρας':''}</strong><p>${s.reason}</p><button class="btn btn-primary" onclick="${s.type==='course'?`startCourse('${s.id}')`:`startFixed('${s.id}')`}">Ξεκίνα (${fmtHM(s.duration)})</button></div>`).join('')}</div>`;}
  html+=`<div class="card"><h3>Εβδομαδιαίο πλάνο</h3><div class="stack-bar"><div style="width:${sleepWeek/10080*100}%;background:#c7d2fe"></div><div style="width:${planned/10080*100}%;background:linear-gradient(90deg,#6366f1,#8b5cf6)"></div><div style="width:${Math.max(0,freeWeek)/10080*100}%;background:linear-gradient(90deg,#34d399,#10b981)"></div></div>
    <div class="plan-row"><span><span class="dot" style="background:#c7d2fe"></span>Ύπνος</span><strong>${fmtHM(sleepWeek)}</strong></div>
    <div class="plan-row"><span><span class="dot" style="background:#6366f1"></span>Δραστηριότητες</span><strong>${fmtHM(planned)}</strong></div>
    <div class="plan-row"><span><span class="dot" style="background:#10b981"></span>Ελεύθερος</span><strong class="${freeWeek<0?'text-danger':'text-success'}">${fmtHM(freeWeek)}</strong></div></div>
  <div class="card"><h3>Μηνιαίες επιλογές</h3><div class="summary-grid"><div class="stat-box"><span>Επιλεγμένες</span><strong>${fmtHM(selMonth)}</strong></div><div class="stat-box"><span>Διαθέσιμο</span><strong class="${monthFree<0?'text-danger':'text-success'}">${fmtHM(monthFree)}</strong></div></div>
    <div class="choice-grid">${MONTHLY_DEFS.map(item=>{const checked=!!state.monthly.items[item.id];return `<button class="choice ${checked?'on':''}" onclick="toggleMonthly('${item.id}')"><span><strong>${esc(item.name)}</strong><small>${fmtHM(item.hours*60)}</small></span><span class="switch ${checked?'on':''}" style="pointer-events:none"></span></button>`;}).join('')}</div></div>
  <div class="card"><h3>Μαθήματα σήμερα</h3>${activeToday.length?`<div class="stack" style="margin-top:12px">${activeToday.map(c=>{const info=courseInfo(c);const p2=info.todayTarget>0?clamp(info.dayMin/info.todayTarget*100,0,100):0;return `<div class="list-row"><div class="list-left"><strong>${esc(c.name)}</strong><div class="progress" style="--accent:${c.color};--accent2:${c.color2}"><span style="width:${p2}%"></span></div></div><div class="list-value">${fmtHM(Math.max(0,info.todayTarget-info.dayMin))} / ${fmtHM(info.todayTarget)}</div></div>`;}).join('')}</div>`:`<p class="muted" style="margin-top:10px">Κανένα μάθημα σήμερα.</p>`}${offToday.length?`<p class="note">Ρεπό: ${offToday.map(c=>esc(c.name)).join(', ')}</p>`:''}</div>
  <div class="card"><h3>Υπόλοιπα σταθερών</h3><div class="stack" style="margin-top:12px">${FIXED_DEFS.map(def=>{const info=fixedInfo(def.id);const p3=info.dailyCap?clamp(info.dayMin/info.dailyCap*100,0,100):0;const over=info.dayRemaining<0;const txt=over?`+${fmtHM(info.dayOver)}`:fmtHM(info.dayRemaining);return `<div class="list-row"><div class="list-left"><strong>${def.name}</strong><div class="progress ${over?'over':''}" style="--accent:${def.color};--accent2:${def.color2}"><span style="width:${p3}%"></span></div></div><div class="list-value ${over?'text-danger':''}">${txt}</div></div>`;}).join('')}</div></div>`;
  if(dueReminders.length){html+=`<div class="card overdue"><h3 class="text-danger">Εκπρόθεσμες υπενθυμίσεις</h3><div class="stack" style="margin-top:12px">${dueReminders.map(r=>{const dueMin=(r.intervalMin*60000-(Date.now()-r.lastDone))/60000;return `<div class="list-row"><div class="list-left"><strong>${esc(r.name)}</strong><span class="muted">${countdownText(dueMin)}</span></div><button class="btn btn-success" onclick="markReminderDone('${r.id}')">Έγινε</button></div>`;}).join('')}</div></div>`;}
  return html;
}

function renderSchedule(){
  const timeline=getTodayTimeline();const weeklyFixed=getWeeklyFixedData();const today=mondayIndex();const awakeCap=1440-state.settings.sleepHours*60;const thr=awakeCap*(state.settings.heavyDayPct||85)/100;const maxDay=Math.max(...weeklyFixed.map(d=>d.total),thr*1.08,60);
  const heavy=getHeavyDayWarning();const upcomingHeavy=getUpcomingHeavyDays();
  let html=`<div class="card"><h3>Πρόγραμμα σήμερα</h3><p class="muted">Καταγεγραμμένες δραστηριότητες.</p>${timeline.length?`<div class="timeline">${timeline.map(item=>{let tt='Προγραμματισμένο';if(item.start){const sd=new Date(item.start);tt=`${pad(sd.getHours())}:${pad(sd.getMinutes())}`;if(item.active)tt+=' – τώρα';else{const ed=new Date(item.end);tt+=` – ${pad(ed.getHours())}:${pad(ed.getMinutes())}`;}}const cls=item.active?'':item.type==='course'&&!item.planned?'done':item.type==='course'&&item.planned?'rest':'';return `<div class="timeline-item ${cls}" style="--accent:${item.color};--accent2:${item.color}"><div class="timeline-time">${tt}</div><div class="timeline-title">${esc(item.name)}${item.active?' <span class="badge">Τρέχει</span>':''}${item.planned?' <span class="badge warn">Προγρ.</span>':''}</div><div class="timeline-dur">${fmtHM(item.dur)}</div></div>`;}).join('')}</div>`:`<div class="empty" style="padding:20px"><p class="muted">Δεν υπάρχουν καταγραφές.</p></div>`}</div>`;
  if(upcomingHeavy.length||heavy.heavy){html+=`<div class="card" style="--accent:#ef4444;--accent2:#f97316"><h3 class="text-danger">Βαριές μέρες</h3><p class="muted">Σήμερα: καταγεγραμμένο. Επόμενες μέρες: προγραμματισμένο. Κατώφλι ${state.settings.heavyDayPct||85}% του ξύπνιου χρόνου.</p><div class="stack" style="margin-top:12px">${heavy.heavy?`<div class="list-row"><div class="list-left"><strong>${DAY_FULL[today]} (σήμερα)</strong><span class="muted">${fmtHM(heavy.load)}</span></div><div class="list-value text-danger">${fmtHM(heavy.remaining)}</div></div>`:''}${upcomingHeavy.map(h=>`<div class="list-row"><div class="list-left"><strong>${DAY_FULL[h.day]}</strong><span class="muted">${fmtHM(h.load)}</span></div><div class="list-value text-danger">${fmtHM(h.remaining)}</div></div>`).join('')}</div></div>`;}
  html+=`<div class="card"><h3>Φορτίο εβδομάδας</h3><p class="muted">Καταγεγραμμένο φορτίο ανά ημέρα. Η διακεκομμένη γραμμή είναι το κατώφλι.</p><div class="chart"><div class="threshold" style="bottom:${clamp(thr/maxDay*100,0,100)}%"></div>${weeklyFixed.map((d,i)=>{const h=clamp(d.total/maxDay*100,2,100);const danger=d.total>thr;return `<div class="bar-col"><div class="bar ${danger?'danger':''} ${i===today?'today':''}" style="height:${h}%"></div></div>`;}).join('')}</div><div class="chart-labels">${DAY_SHORT.map((d,i)=>`<span class="${i===today?'today':''}">${d}</span>`).join('')}</div>
    <div class="stack" style="margin-top:14px">${weeklyFixed.map((d,i)=>d.total>0?`<div class="list-row"><div class="list-left"><strong>${d.day} ${i===today?'(σήμερα)':''}</strong><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">${d.items.map(it=>`<span style="font-size:.68rem;padding:2px 6px;border-radius:8px;background:${it.color}22;color:${it.color};font-weight:700">${esc(it.name)} ${fmtHM(it.min)}</span>`).join('')}</div></div><div class="list-value">${fmtHM(d.total)}</div></div>`:'').join('')}</div></div>`;
  return html;
}

function renderAnalysis(){
  const stats=getStats4Weeks();const now=Date.now();const fourWeeks=28*86400000;const from=now-fourWeeks;
  const totalLogged=allTotalMin(from,now);const avgDaily=totalLogged/28;const awakeMin=todayAwakeMin();
  let cd=0,td=0;for(let i=0;i<28;i++){const a=(typeof dayAudit==='function')?dayAudit(Date.now()-i*86400000):{empty:true,ok:false};if(a.empty)continue;td++;if(a.ok)cd++;}
  const cr=td>0?cd/td*100:0;const sorted=FIXED_DEFS.map(def=>({def,total:stats[def.id].total})).sort((a,b)=>b.total-a.total);
  const wsA=startOfWeek(),elA=Date.now()-wsA;const thisWeek=allTotalMin(wsA,Date.now());const lastWeek=allTotalMin(wsA-7*86400000,wsA-7*86400000+elA);
  const wt=lastWeek>0?((thisWeek-lastWeek)/lastWeek*100):0;
  let html=`<div class="card"><h3>Στατιστικά 4 εβδομάδων</h3><div class="stats-grid"><div class="stat-card"><div class="stat-label">Σύνολο</div><div class="stat-value">${fmtHM(totalLogged)}</div><div class="stat-sub">28 μέρες</div></div><div class="stat-card"><div class="stat-label">Μέσος / μέρα</div><div class="stat-value">${fmtHM(avgDaily)}</div><div class="stat-sub">από ${fmtHM(awakeMin)}</div></div><div class="stat-card"><div class="stat-label">Τήρηση</div><div class="stat-value ${cr>=80?'text-success':cr>=60?'text-warn':'text-danger'}">${Math.round(cr)}%</div><div class="stat-sub">πλήρης τήρηση</div></div><div class="stat-card"><div class="stat-label">Τάση</div><div class="stat-value ${wt>5?'trend-up':wt<-5?'trend-down':'trend-flat'}">${wt>0?'+':''}${wt.toFixed(0)}%</div><div class="stat-sub">vs προηγ.</div></div></div></div>`;
  html+=(typeof dayAuditCardHTML==='function'?dayAuditCardHTML():'');html+=`<div class="card"><h3>Ανά δραστηριότητα</h3><div class="stack" style="margin-top:12px">${sorted.map(({def,total})=>{const s=stats[def.id];const tc=s.trend>10?'trend-up':s.trend<-10?'trend-down':'trend-flat';const tt=s.trend>0?`+${s.trend.toFixed(0)}%`:s.trend.toFixed(0)+'%';return `<div class="list-row"><div class="list-left"><strong style="color:${def.color}">${def.name}</strong><span class="muted" style="font-size:.72rem">Μέσος ${fmtHM(s.avg)} · ${s.days} μ. · ${s.overCount} υπ.</span></div><div style="text-align:right"><div class="list-value">${fmtHM(total)}</div><div class="${tc}" style="font-size:.68rem;font-weight:700">${tt}</div></div></div>`;}).join('')}</div></div>`;
  html+=rhSemesterCardHTML();
  const lr=state.weeklyReviews[state.weeklyReviews.length-1];
  if(lr){html+=`<div class="card"><h3>Τελευταία εβδομαδιαία ανασκόπηση</h3><p class="muted" style="margin-bottom:12px">${shortDate(lr.date)}</p>
    <div class="review-section"><h4>Μελέτη</h4><div class="review-stat"><span>Στόχος</span><span>${fmtHM(lr.stats.study.target)}</span></div><div class="review-stat"><span>Πραγματικό</span><span>${fmtHM(lr.stats.study.total)}</span></div><div class="review-stat"><span>Ποσοστό</span><span>${lr.stats.study.pct.toFixed(0)}%</span></div></div>
    <div class="review-section"><h4>Τήρηση</h4><div class="review-stat"><span>Εντός</span><span>${lr.stats.compliance.days}/${lr.stats.compliance.total}</span></div><div class="review-stat"><span>Ρυθμός</span><span>${lr.stats.compliance.rate.toFixed(0)}%</span></div></div>
    <div class="review-section"><h4>Χαλάρωση</h4><div class="review-stat"><span>Σύνολο</span><span>${fmtHM(lr.stats.relax.total)}</span></div><div class="review-stat"><span>Υπερβάσεις</span><span>${lr.stats.relax.overs}</span></div></div>
    <div class="review-section"><h4>Γυμναστήριο</h4><div class="review-stat"><span>Σύνολο</span><span>${fmtHM(lr.stats.gym.total)}</span></div><div class="review-stat"><span>Φορές</span><span>${lr.stats.gym.occurrences}/4</span></div></div>
    ${lr.stats.suggestions.length?`<div class="review-section"><h4>Προτάσεις</h4><ul style="margin:0;padding-left:20px;color:var(--muted);font-size:.84rem">${lr.stats.suggestions.map(s=>`<li>${s}</li>`).join('')}</ul></div>`:''}</div>`;}
  return html;
}

function renderSettings(){
  const snap=(typeof budgetSnapshotExact==='function'?budgetSnapshotExact:budgetSnapshot)(state.courses,FIXED_DEFS,state.settings.sleepHours);
  const sleepWeek=snap.sleepW||state.settings.sleepHours*7*60;const planned=snap.plannedW||plannedWeeklyMin();const freeWeek=snap.weekRem;
  const base=relaxBaseDaily();const double=relaxDouble();const weeklyMax=RELAX_WEEK+state.settings.relaxOvers*base;const monthFree=monthlyFreeMin();const pm=PM();
  return `<div class="section-title">Εμφάνιση</div>
  <div class="card"><div class="setting-row"><div><strong>Μέγεθος & θέμα</strong><span class="muted">Κανονικό/μικρό, φωτεινό/νυχτερινό/σκοτεινό.</span></div><button class="btn btn-ghost" onclick="openQuickSettings()">Επιλογές</button></div></div>
  <div class="section-title">Focus & Pomodoro</div>
  <div class="card">
    <div class="setting-row"><div><strong>Καθαρό UI στη μελέτη</strong><span class="muted">Κρύβει quick actions & προτάσεις. Ενεργοποιείται αυτόματα κατά το focus.</span></div><button class="switch ${focusMode?'on':''}" onclick="toggleFocusMode()"></button></div>
    <div class="setting-row"><div><strong>Ρυθμίσεις Pomodoro</strong><span class="muted">Focus ${pm.focusMin}λ · Διάλειμμα ${pm.breakMin}λ · Μεγάλο ${pm.longBreakMin}λ</span></div>${P().phase?`<button class="btn btn-stop" onclick="abortPomodoro()">Τερματισμός</button>`:''}<button class="btn btn-primary" onclick="openPomodoroSetup()">Νέος κύκλος</button></div>
    <p class="note">Ο κύκλος καταγράφει τον χρόνο αυτόματα στο μάθημα που θα επιλέξεις. Μετά από 4 κύκλους προτείνεται μεγάλο διάλειμμα.</p>
  </div>
  ${rhWellnessCardHTML()}
  <div class="section-title">Προτάσεις & γνώση</div>
  <div class="card"><div class="setting-row"><div><strong>Προτάσεις στο τέλος κύκλου/συνεδρίας</strong><span class="muted">Βικιπαίδεια in-app ή brainstorming μετά από κάθε κύκλο.</span></div><button class="switch ${state.settings.endSheet===false?'':'on'}" onclick="rhToggleEndSheet()"></button></div><div class="actions" style="margin-top:10px"><button class="btn btn-ghost" onclick="rhWikiOpen()">Βικιπαίδεια</button><button class="btn btn-ghost" onclick="rhBrainOpen()">Brainstorming</button></div></div>
  <div class="section-title">Onboarding</div>
  <div class="card"><div class="setting-row"><div><strong>Εισαγωγικά screens</strong><span class="muted">Δείξε τα ξανά.</span></div><button class="btn btn-ghost" onclick="resetOnboarding()">Εμφάνιση</button></div></div>
  <div class="section-title">Μηνιαίες επιλογές</div>
  <div class="card">${MONTHLY_DEFS.map(item=>{const checked=!!state.monthly.items[item.id];return `<div class="setting-row"><div><strong>${esc(item.name)}</strong><span class="muted">${fmtHM(item.hours*60)}</span></div><button class="switch ${checked?'on':''}" onclick="toggleMonthly('${item.id}')"></button></div>`;}).join('')}
    <div class="summary-grid"><div class="stat-box"><span>Επιλεγμένα</span><strong>${fmtHM(selectedMonthlyMin())}</strong></div><div class="stat-box"><span>Διαθέσιμο</span><strong class="${monthFree<0?'text-danger':'text-success'}">${fmtHM(monthFree)}</strong></div></div></div>
  <div class="section-title">Δραστηριότητες & όρια</div>
<div class="card"><div class="stack">${FIXED_DEFS.map(d=>`<div class="list-row"><div class="list-left"><strong>${esc(d.name)}</strong><span class="muted">${fmtHM(d.daily)} / ημέρα · ${fmtHM(d.weekly)} / εβδομάδα${d.target?` · στόχος ${d.target}`:''}${d.hard?' · σκληρό':''}</span></div><button class="btn btn-ghost" onclick="openFixedEditor('${d.id}')">✎</button><button class="btn btn-ghost-danger" onclick="deleteFixed('${d.id}')">✕</button></div>`).join('')}</div>
<div class="actions" style="margin-top:12px"><button class="btn btn-primary" onclick="openFixedEditor(null)">+ Νέα δραστηριότητα</button></div>
<div class="stack" style="margin-top:14px">${MONTHLY_DEFS.map(m=>`<div class="list-row"><div class="list-left"><strong>${esc(m.name)}</strong><span class="muted">${fmtHM(m.hours*60)}</span></div><button class="btn btn-ghost" onclick="openMonthlyEditor('${m.id}')">✎</button><button class="btn btn-ghost-danger" onclick="deleteMonthly('${m.id}')">✕</button></div>`).join('')}</div>
<div class="actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="openMonthlyEditor(null)">+ Νέα μηνιαία επιλογή</button></div></div>
<div class="section-title">Παράμετροι</div>
  <div class="card">
    <div class="field"><label>Παράθυρο ύπνου (πρότυπο)</label><div style="display:flex;gap:8px"><div style="flex:1"><label>Έναρξη</label><input type="time" value="${state.sleepPattern.start}" onchange="updateSleepPattern(this.value,state.sleepPattern.end)"></div><div style="flex:1"><label>Λήξη</label><input type="time" value="${state.sleepPattern.end}" onchange="updateSleepPattern(state.sleepPattern.start,this.value)"></div></div><small class="muted">Διάρκεια πρότυπου: ${fmtHM(patternSleepMin())} — ο πραγματικός ύπνος σήμερα υπερισχύει στον προϋπολογισμό.</small></div>
    ${typeof relaxSettingsHTML==='function'?relaxSettingsHTML():''}</div>
   <div class="section-title">Κατώφλια</div>
<div class="card">
<div class="field"><label>Βαριά μέρα (% ξύπνιου χρόνου)</label><input type="number" min="50" max="100" step="5" value="${state.settings.heavyDayPct||85}" onchange="updateSetting('heavyDayPct',parseInt(this.value||85,10))"></div>
<div class="field"><label>Προειδοποίηση ορίων (%)</label><input type="number" min="50" max="100" step="5" value="${state.settings.alertPct||80}" onchange="updateSetting('alertPct',parseInt(this.value||80,10))"></div>
<div class="field"><label>Όριο προτάσεων</label><input type="number" min="1" max="10" step="1" value="${state.settings.suggestionLimit||3}" onchange="updateSetting('suggestionLimit',parseInt(this.value||3,10))"></div>
</div>
  <div class="section-title">Ειδοποιήσεις</div>
  <div class="card"><div class="setting-row"><div><strong>Ειδοποιήσεις</strong><span class="muted">Pop-up όταν ανοιχτή.</span></div><button class="switch ${state.settings.notifications?'on':''}" onclick="toggleNotifications()"></button></div>
    <div class="setting-row"><div><strong>Ήχος</strong><span class="muted">Στις προειδοποιήσεις.</span></div><button class="switch ${state.settings.sound?'on':''}" onclick="toggleSetting('sound')"></button></div></div>
  <div class="section-title">Εβδομάδα</div>
<div class="card"><h3>Πλάνο 24 ωρών</h3>${budgetPanelHTML((typeof budgetSnapshotExact==='function'?budgetSnapshotExact:budgetSnapshot)(state.courses,FIXED_DEFS,state.settings.sleepHours))}</div>
  <div class="card"><div class="plan-row"><span>Σύνολο</span><strong>168ω</strong></div><div class="plan-row"><span>Ύπνος</span><strong>${fmtHM(sleepWeek)}</strong></div><div class="plan-row"><span>Δραστηριότητες</span><strong>${fmtHM(planned)}</strong></div><div class="plan-row"><span>Ελεύθερος</span><strong class="${freeWeek<0?'text-danger':'text-success'}">${fmtHM(freeWeek)}</strong></div></div>
  <div class="section-title">Ασφάλεια</div>
<div class="card"><div class="setting-row"><div><strong>Σταθερότητα &amp; αντίγραφα</strong><span class="muted">Έλεγχος ενημερώσεων, εξαγωγή και εισαγωγή αντιγράφου δεδομένων.</span></div><button class="btn btn-ghost" onclick="safeSettings()">Άνοιγμα</button></div></div>
<div class="section-title">Δεδομένα</div>
  <div class="card"><div class="actions"><button class="btn btn-ghost" onclick="resetSemester()">Νέο εξάμηνο</button><button class="btn btn-warn" onclick="clearWeekLogs()">Μηδενισμός εβδομάδας</button><button class="btn btn-ghost-danger" onclick="clearAllData()">Επαναφορά</button></div></div>`;
}

function renderRunningDock(){const dock=$('#runningDock');if(!state.active){dock.innerHTML='';return;}const a=state.active;const name=a.type==='fixed'?(fixedInfo(a.id)||{def:{name:'Δραστηριότητα'}}).def.name:(state.courses.find(c=>c.id===a.id)||{name:'Μάθημα'}).name;const paused=!!a.pausedAt;dock.innerHTML=`<div class="dock-card" style="${paused?'opacity:.78;border-color:var(--warn)':''}"><div class="dock-info"><span>${esc(name)}${paused?' · Παύση':''}</span><strong id="dockTime">${fmtClock(activeElapsedMs())}</strong><small id="dockSub">${activeSubText()}</small><div class="dock-progress"><span id="dockProgress" style="width:${activeProgressPct()}%"></span></div></div><button class="btn btn-ghost" style="flex:0 0 auto" onclick="togglePause()">${paused?'Συνέχεια':'Παύση'}</button><button class="btn btn-stop dock-stop" onclick="stopActive()">Διακοπή</button></div>`;}
function activeSubText(){if(!state.active)return '';if(state.active.pausedAt)return 'Σε παύση';if(state.active.type==='fixed'){const info=fixedInfo(state.active.id);if(!info)return '';if(info.dayRemaining>=0)return `Απομένουν ${fmtPrecise(info.dayRemaining)}`;return `Υπέρβαση +${fmtPrecise(info.dayOver)}`;}const c=state.courses.find(x=>x.id===state.active.id);if(!c)return '';const info=courseInfo(c);if(info.remaining>0)return `Απομένουν ${fmtHM(info.remaining)}`;return `Στόχος καλύφθηκε`;}
function activeProgressPct(){if(!state.active)return 0;if(state.active.type==='fixed'){const info=fixedInfo(state.active.id);return info?clamp(info.dayMin/info.dailyCap*100,0,100):0;}const c=state.courses.find(x=>x.id===state.active.id);if(!c)return 0;const info=courseInfo(c);return info.targetMin?clamp(info.weekMin/info.targetMin*100,0,100):0;}

function updateLive(){
  if(state.active){const t=$('#dockTime');if(t)t.textContent=fmtClock(activeElapsedMs());const s=$('#dockSub');if(s)s.textContent=activeSubText();const p=$('#dockProgress');if(p)p.style.width=activeProgressPct()+'%';}
  if($('#homeLogged')){const awake=todayAwakeMin();const logged=allTotalMin(startOfDay(),startOfNextDay());const remain=awake-logged;const pct=clamp(logged/awake*100,0,100);const circ=2*Math.PI*58;$('#homeLogged').textContent=fmtHM(logged);const rem=$('#homeRemain');if(rem){rem.textContent=fmtHM(remain);rem.className=remain<0?'text-danger':'text-success';}const ring=$('#homeRingFg');if(ring)ring.style.strokeDashoffset=circ*(1-pct/100);}
  state.reminders.forEach(r=>{const elapsed=(Date.now()-r.lastDone)/60000;const due=r.intervalMin-elapsed;const pct=clamp(elapsed/r.intervalMin*100,0,100);const dueEl=document.querySelector(`[data-reminder-due="${r.id}"]`);if(dueEl)dueEl.textContent=countdownText(due);const sinceEl=document.querySelector(`[data-reminder-since="${r.id}"]`);if(sinceEl)sinceEl.textContent=timeSinceMinutes(elapsed);const pctEl=document.querySelector(`[data-reminder-pct="${r.id}"]`);if(pctEl)pctEl.textContent=Math.round(pct)+'%';const progEl=document.querySelector(`[data-reminder-progress="${r.id}"]`);if(progEl)progEl.style.width=pct+'%';const card=document.querySelector(`[data-reminder-card="${r.id}"]`);if(card)card.classList.toggle('overdue',due<=0);});
  updateFocusBadge();
  if(!$('#focusOverlay').classList.contains('hidden')){const p=P();$('#foTimer').textContent=p.phase==='proposal'?'—':fmtClock(pomoPhaseRemaining());}
}

function tick(){
const p=P();const now=Date.now();const hb=state.healthBreak;
if(!hb){
if(p.phase==='focus'&&now>=p.phaseEndsAt)completeFocus();
else if((p.phase==='break'||p.phase==='longbreak')&&now>=p.phaseEndsAt)completeBreak();
}
if(state.active&&!hb)handleActive();
updateLive();
if(now-lastReminderCheck>30000){lastReminderCheck=now;checkRemindersDue();}
const nowMin=Math.floor(now/60000);
if(!tick._revMin||tick._revMin!==nowMin){tick._revMin=nowMin;const review=generateWeeklyReview();if(review){pushAlert({title:'📊 Weekly Review',message:`Μελέτη ${review.stats.study.pct.toFixed(0)}% · Compliance ${review.stats.compliance.rate.toFixed(0)}%. ${review.stats.suggestions.length?review.stats.suggestions[0]:''}`,buttons:[{text:'Αναλυτικά',class:'btn-primary',onClick:()=>setTab('analysis')},{text:'Αργότερα',class:'btn-ghost'}]});}}
}
                                                  
function handleActive(){const a=state.active;if(!a)return;if(!Array.isArray(a.shownAlerts))a.shownAlerts=[];if(a.type==='fixed')handleFixedActive(a);else handleCourseActive(a);}
function buildFixedAlerts(def,info){const alerts=[];const d=info.dailyCap;if(def.id==='walk'){alerts.push({key:'day30',scope:'day',min:30,cap:d,title:'30λ'});alerts.push({key:'day60',scope:'day',min:60,cap:d,title:'60λ'});alerts.push({key:'day110',scope:'day',min:Math.max(0,d-10),cap:d,title:'10λ πριν'});alerts.push({key:'daycap',scope:'day',min:d,cap:d,title:'Όριο'});}else if(def.id==='reading'){alerts.push({key:'day20',scope:'day',min:20,cap:d,title:'20λ'});alerts.push({key:'day25',scope:'day',min:25,cap:d,title:'25λ'});alerts.push({key:'daycap',scope:'day',min:d,cap:d,title:'30λ'});}else if(def.id==='relax'){alerts.push({key:'half',scope:'day',min:d/2,cap:d,title:'Μισό'});alerts.push({key:'p80',scope:'day',min:d*0.8,cap:d,title:'80%'});alerts.push({key:'cap',scope:'day',min:d,cap:d,title:'Όριο'});alerts.push({key:'double',scope:'day',min:info.hardLimit,cap:info.hardLimit,title:'Μέγιστο'});}else{alerts.push({key:'p80',scope:'day',min:d*0.8,cap:d,title:'80%'});alerts.push({key:'cap',scope:'day',min:d,cap:d,title:'Όριο'});}const wl=def.id==='relax'?info.weeklyMax:info.weeklyCap;if(wl){alerts.push({key:'week80',scope:'week',min:wl*0.8,cap:wl,title:'80% εβδ.'});alerts.push({key:'weekcap',scope:'week',min:wl,cap:wl,title:'Εβδομαδιαίο'});}const seen=new Set();return alerts.filter(a=>{const k=a.key+'|'+a.scope+'|'+Math.round(a.min*10);if(seen.has(k)||a.min<=0)return false;seen.add(k);return true;});}
function handleFixedActive(a){const info=fixedInfo(a.id);if(!info)return;if(info.def.hard&&info.dayMin>=info.hardLimit-0.05){pushAlert({title:`${info.def.name}: όριο`,message:`Έφτασες ${fmtPrecise(info.dayMin)} από ${fmtPrecise(info.hardLimit)}.`});stopActive(true);return;}buildFixedAlerts(info.def,info).forEach(al=>{const total=al.scope==='week'?info.weekMin:info.dayMin;if(total>=al.min-0.05&&!a.shownAlerts.includes(al.key)){a.shownAlerts.push(al.key);saveState();const cap=al.cap;const st=al.scope==='day'?'ημερήσιο':'εβδομαδιαίο';let msg;if(total>=cap-0.05){msg=`Έφτασες το ${st} όριο.${total>cap?` Υπέρβαση ${fmtHM(total-cap)}.`:''}`;}else{msg=`Χρησιμοποίησες ${fmtHM(total)}. Απομένουν ${fmtHM(cap-total)}.`;}pushAlert({title:`${info.def.name}: ${al.title}`,message:msg});}});}
function handleCourseActive(a){const c=state.courses.find(x=>x.id===a.id);if(!c)return;const info=courseInfo(c);if(info.todayTarget>0&&info.dayMin>=info.todayTarget-0.05&&!a.shownAlerts.includes('today')){a.shownAlerts.push('today');saveState();pushAlert({title:`${c.name}: ημερήσιος`,message:`Κάλυψες ${fmtHM(info.todayTarget)}.`});}if(info.targetMin>0&&info.weekMin>=info.targetMin-0.05&&!a.shownAlerts.includes('week')){a.shownAlerts.push('week');saveState();pushAlert({title:`${c.name}: εβδομαδιαίος`,message:`Έφτασες ${fmtHM(info.targetMin)}.`});}}

function doStart(type,id){
  if(!state.slotRunning && typeof scheduleGetDay==='function' && typeof mondayIndex==='function' && typeof slotStatusGet==='function' && typeof slotEff==='function' && typeof slotStatusSet==='function' && typeof slotParseHM==='function' && typeof slotNowMin==='function'){
    var today=mondayIndex();
    var want=type+':'+id;
    var list=scheduleGetDay(today);

    for(var i=0;i<list.length;i++){
      var s=list[i];
      if(s.activityId!==want)continue;

      var st=slotStatusGet(s.id);
      if(st&&(st.status==='done'||st.status==='skipped'))continue;

      var eff=slotEff(s);
      var late=slotNowMin()>slotParseHM(eff.start);

      slotStatusSet(s.id,{
        status:late?'late':'accepted',
        startedAt:Date.now(),
        endedAt:0,
        actualDurMin:0,
        overtime:false,
        lastAsk:0
      });

      state.slotRunning={
        slotId:s.id,
        type:type,
        id:id,
        start:Date.now()
      };

      break;
    }
  }

  state.active={
    type:type,
    id:id,
    start:Date.now(),
    healthStart:Date.now(),
    pausedAt:null,
    shownAlerts:[]
  };

  if(typeof healthResetThresholds==='function') healthResetThresholds();

  saveState();
  render();
  showToast('Ξεκίνησε.');
}
function startFixed(id){if(state.active){showToast('Τρέχει άλλο.');return;}const info=fixedInfo(id);if(!info)return;if(info.def.hard&&info.dayMin>=info.hardLimit-0.05){pushAlert({title:`${info.def.name}: όριο`,message:`Μέγιστο ${fmtPrecise(info.hardLimit)}.`});return;}if(id==='relax'&&info.dayMin>=info.dailyCap-0.05){if(!info.canOver){pushAlert({title:'Χαλάρωση',message:`${info.overs}/${info.allowed} υπερβάσεις.`});return;}confirmModal('Υπέρβαση',`Ήδη ${fmtPrecise(info.dayMin)}. Συνέχεια έως ${fmtPrecise(info.double)}.`,()=>doStart('fixed',id),'Συνέχεια');return;}if(!info.def.hard&&info.dayRemaining<=0){confirmModal('Υπέρβαση',`${info.def.name}: όριο εξαντλήθηκε.`,()=>doStart('fixed',id),'Έναρξη');return;}doStart('fixed',id);}
function startCourse(id){if(state.active){showToast('Τρέχει άλλο.');return;}const c=state.courses.find(x=>x.id===id);if(!c||!c.active)return;if(c.off.includes(mondayIndex())){pushAlert({title:'Ρεπό',message:`Σήμερα ρεπό για ${c.name}.`});return;}const info=courseInfo(c);if(info.targetMin>0&&info.weekMin>=info.targetMin-0.05){confirmModal('Στόχος',`Ήδη ${fmtHM(info.weekMin)} από ${fmtHM(info.targetMin)}.`,()=>doStart('course',id),'Συνέχεια');return;}doStart('course',id);}
function stopActive(auto){const wasPomo=P().phase==='focus';if(wasPomo){P().phase=null;P().phaseEndsAt=0;closeFocusOverlay();}endSession(auto);render();if(!auto){showToast(wasPomo?'Ο κύκλος τερματίστηκε, ο χρόνος καταγράφηκε.':'Ολοκληρώθηκε.');if(typeof rhEndSheet==='function')rhEndSheet('session');if(typeof rhWellReviewAuto==='function')rhWellReviewAuto();}}
function toggleMonthly(id){ensureMonth();state.monthly.items[id]=!state.monthly.items[id];saveState();render();}
function updateSetting(key,value){if(key==='sleepHours')value=clamp(parseFloat(value)||8,4,12);if(key==='relaxOvers')value=clamp(parseInt(value||0,10),0,7);if(key==='heavyDayPct')value=clamp(parseInt(value||85,10),50,100);if(key==='alertPct')value=clamp(parseInt(value||80,10),50,100);if(key==='suggestionLimit')value=clamp(parseInt(value||3,10),1,10);state.settings[key]=value;saveState();render();}
function toggleSetting(key){state.settings[key]=!state.settings[key];saveState();render();}
function toggleFocusMode(){focusMode=!focusMode;render();showToast(focusMode?'Καθαρό UI ενεργό':'Καθαρό UI ανενεργό');}
async function toggleNotifications(){if(!('Notification' in window)){showToast('Δεν υποστηρίζονται.');return;}if(state.settings.notifications){state.settings.notifications=false;saveState();render();return;}try{const p=await Notification.requestPermission();if(p==='granted'){state.settings.notifications=true;saveState();render();showToast('Ενεργοποιήθηκαν.');}else showToast('Δεν δόθηκε άδεια.');}catch(e){showToast('Δεν υποστηρίζεται.');}}
function markReminderDone(id){const r=state.reminders.find(x=>x.id===id);if(!r)return;r.lastDone=Date.now();r.notifiedAt=null;saveState();render();showToast('Καταγράφηκε.');}
function deleteReminder(id){const r=state.reminders.find(x=>x.id===id);if(!r)return;confirmModal('Διαγραφή',`"${r.name}";`,()=>{state.reminders=state.reminders.filter(x=>x.id!==id);saveState();render();showToast('Διαγράφηκε.');},'Διαγραφή');}
function openReminderEditor(id){const r=id?state.reminders.find(x=>x.id===id):null;const last=r?toLocalInput(r.lastDone):toLocalInput(Date.now());const interval=r?(r.intervalMin/60):24;const body=`<div class="field"><label>Όνομα</label><input id="rName" value="${r?esc(r.name):''}" placeholder="π.χ. Καθαρισμός"></div><div class="field"><label>Διάστημα (ώρες)</label><div class="preset-row"><button type="button" class="preset" onclick="document.getElementById('rInterval').value=24">24ω</button><button type="button" class="preset" onclick="document.getElementById('rInterval').value=48">48ω</button><button type="button" class="preset" onclick="document.getElementById('rInterval').value=168">1 εβδ.</button><button type="button" class="preset" onclick="document.getElementById('rInterval').value=720">30 μ.</button></div><input id="rInterval" type="number" min="0.5" step="0.5" value="${interval}"></div><div class="field"><label>Τελευταία φορά</label><input id="rLast" type="datetime-local" value="${last}"></div><div id="formError" class="form-error"></div>`;openModal({title:r?'Επεξεργασία':'Νέα υπενθύμιση',body,buttons:[{text:'Ακύρωση',class:'btn-ghost'},{text:'Αποθήκευση',class:'btn-primary',close:false,onClick:()=>{const sheet=document.querySelector('#modalOverlay .sheet');const err=sheet.querySelector('#formError');const name=sheet.querySelector('#rName').value.trim();const hours=parseFloat(sheet.querySelector('#rInterval').value)||0;const lv=sheet.querySelector('#rLast').value;const lt=lv?new Date(lv).getTime():Date.now();if(!name){err.textContent='Δώσε όνομα.';err.classList.add('show');return false;}if(hours<=0){err.textContent='Διάστημα > 0.';err.classList.add('show');return false;}if(r){r.name=name;r.intervalMin=hours*60;r.lastDone=lt;r.notifiedAt=null;}else state.reminders.push({id:'rem_'+Date.now(),name,intervalMin:hours*60,lastDone:lt,notifiedAt:null});saveState();closeModal();render();showToast('Αποθηκεύτηκε.');}}]});}
function toLocalInput(ts){const d=new Date(ts);const local=new Date(ts-d.getTimezoneOffset()*60000);return local.toISOString().slice(0,16);}
function deleteFixed(id){const def=FIXED_DEFS.find(x=>x.id===id);if(!def)return;const idx=FIXED_DEFS.indexOf(def);const removedLogs=state.logs.filter(l=>l.type==='fixed'&&l.id===id);if(window.rhSync)window.rhSync.tombLogs(state,removedLogs);const removedSlots=((state.schedule&&state.schedule.slots)||[]).filter(s=>s.activityId==='fixed:'+id);if(state.schedule&&state.schedule.slots)state.schedule.slots=state.schedule.slots.filter(s=>s.activityId!=='fixed:'+id);FIXED_DEFS.splice(idx,1);state.logs=state.logs.filter(l=>!(l.type==='fixed'&&l.id===id));if(state.active&&state.active.type==='fixed'&&state.active.id===id)state.active=null;const p=P();if(p.activityType==='fixed'&&p.activityId===id){p.phase=null;p.phaseEndsAt=0;}undoStack={kind:'fixed',index:idx,def:def,logs:removedLogs,slots:removedSlots};saveState();closeModal();render();undoShow('Διαγράφηκε το «'+def.name+'».');}
function openMonthlyEditor(id){const item=id?MONTHLY_DEFS.find(x=>x.id===id):null;const m=item||{name:'',hours:3};
const body=`<div class="field"><label>Όνομα</label><input id="mName" value="${esc(m.name)}"></div><div class="field"><label>Ωρες</label><input id="mHours" type="number" min="0.5" max="72" step="0.5" value="${m.hours}"></div><div id="formError" class="form-error"></div>`;
openModal({title:item?'Επεξεργασία μηνιαίας':'Νέα μηνιαία επιλογή',body,buttons:[{text:'Ακύρωση',class:'btn-ghost'},{text:'Αποθήκευση',class:'btn-primary',close:false,onClick:()=>{const sheet=document.querySelector('#modalOverlay .sheet');const err=sheet.querySelector('#formError');const name=sheet.querySelector('#mName').value.trim();const hours=clamp(parseFloat(sheet.querySelector('#mHours').value)||0,0.5,72);if(!name){err.textContent='Δώσε όνομα.';err.classList.add('show');return false;}if(item){item.name=name;item.hours=hours;}else{MONTHLY_DEFS.push({id:'mon_'+Date.now(),name,hours});}saveState();closeModal();render();showToast('Αποθηκεύτηκε.');}}]});}
function deleteMonthly(id){const item=MONTHLY_DEFS.find(x=>x.id===id);if(!item)return;confirmModal('Διαγραφή',`Διαγραφή "${item.name}";`,()=>{MONTHLY_DEFS.splice(MONTHLY_DEFS.indexOf(item),1);delete state.monthly.items[id];saveState();closeModal();render();showToast('Διαγράφηκε.');},'Διαγραφή');}
function deleteCourse(id){const c=state.courses.find(x=>x.id===id);if(!c||c.type!=='makeup')return;confirmModal('Καθαρισμός',`"${c.name}";`,()=>{c.name=c.id==='makeup1'?'Εμβόλιμη 1':'Εμβόλιμη 2';c.hours=0;c.off=[];c.active=false;if(window.rhSync)window.rhSync.tombLogs(state,state.logs.filter(l=>l.type==='course'&&l.id===id));state.logs=state.logs.filter(l=>!(l.type==='course'&&l.id===id));if(state.active&&state.active.type==='course'&&state.active.id===id)state.active=null;saveState();closeModal();render();showToast('Καθαρίστηκε.');},'Καθαρισμός');}
function resetSemester(){confirmModal('Νέο εξάμηνο','Μηδενισμός καταγραφών μαθημάτων.',()=>{if(state.active&&state.active.type==='course')endSession(true);if(window.rhSync)window.rhSync.tombLogs(state,state.logs.filter(l=>l.type==='course'));state.logs=state.logs.filter(l=>l.type!=='course');state.semesterStart=Date.now();saveState();render();showToast('Μηδενίστηκε.');},'Μηδενισμός');}
function clearWeekLogs(){confirmModal('Μηδενισμός εβδομάδας','Διαγραφή καταγραφών.',()=>{if(state.active)endSession(true);const ws=startOfWeek(),wn=startOfNextWeek();if(window.rhSync)window.rhSync.tombLogs(state,state.logs.filter(l=>!(l.end<=ws||l.start>=wn)));state.logs=state.logs.filter(l=>l.end<=ws||l.start>=wn);saveState();render();showToast('Μηδενίστηκε.');},'Μηδενισμός');}
function clearAllData(){confirmModal('Επαναφορά','Διαγραφή όλων.',()=>{state=defaultState();saveState();applyUi();render();showToast('Επανήλθε.');},'Επαναφορά');}
function checkRemindersDue(){let ch=false;state.reminders.forEach(r=>{const dueTs=r.lastDone+r.intervalMin*60000;if(Date.now()>=dueTs&&(!r.notifiedAt||r.notifiedAt<r.lastDone)){r.notifiedAt=Date.now();ch=true;pushAlert({title:'Υπενθύμιση',message:`${r.name}: ώρα να την κάνεις.`,buttons:[{text:'Έγινε',class:'btn-success',onClick:()=>markReminderDone(r.id)},{text:'Αργότερα',class:'btn-ghost'}]});}});if(ch)saveState();}
function openModal(cfg){if(modalOpen){alertQueue.push(cfg);return;}modalOpen=true;const overlay=$('#modalOverlay');const sheet=document.createElement('div');sheet.className='sheet';sheet.innerHTML=`<div class="modal-handle"></div>${cfg.title?`<h3>${esc(cfg.title)}</h3>`:''}${cfg.message?`<p class="modal-message">${esc(cfg.message)}</p>`:''}${cfg.body||''}<div class="modal-actions"></div>`;overlay.innerHTML='';overlay.appendChild(sheet);overlay.classList.add('open');const actions=sheet.querySelector('.modal-actions');const buttons=cfg.buttons&&cfg.buttons.length?cfg.buttons:[{text:'Κλείσιμο'}];buttons.forEach(b=>{const btn=document.createElement('button');btn.className='btn '+(b.class||'btn-primary');btn.textContent=b.text;btn.onclick=()=>{if(b.onClick){const res=b.onClick();if(res===false)return;}if(b.close!==false)closeModal();};actions.appendChild(btn);});if(cfg.onMount)cfg.onMount(sheet);}
function closeModal(){modalOpen=false;const overlay=$('#modalOverlay');overlay.classList.remove('open');overlay.innerHTML='';setTimeout(processAlertQueue,220);}
function pushAlert(cfg){if(cfg&&!cfg.buttons){notifPush(cfg);return;}alertQueue.push(cfg);processAlertQueue();}
function processAlertQueue(){if(modalOpen||!alertQueue.length)return;const cfg=alertQueue.shift();openModal(cfg);notify(cfg.title,cfg.message,cfg.sticky);}
function confirmModal(title,message,onConfirm,confirmText,cancelText){openModal({title,message,buttons:[{text:cancelText||'Άκυρο',class:'btn-ghost'},{text:confirmText||'Ναι',class:'btn-primary',onClick:onConfirm}]});}
function notify(title,body,sticky){if(state.settings.notifications&&'Notification' in window&&Notification.permission==='granted'){try{const n=new Notification(title||'Ρυθμός',{body:body||'',requireInteraction:!!sticky,tag:sticky?'rhythmos-health':undefined});n.onclick=function(){try{window.focus();}catch(e){}};}catch(e){}}if(state.settings.sound)beep();}
function beep(){if(!state.settings.sound)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const o=audioCtx.createOscillator();const g=audioCtx.createGain();o.connect(g);g.connect(audioCtx.destination);o.type='sine';o.frequency.setValueAtTime(620,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(880,audioCtx.currentTime+.14);g.gain.setValueAtTime(.0001,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.12,audioCtx.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.32);o.start();o.stop(audioCtx.currentTime+.34);}catch(e){}}
function showToast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2300);}
var rhObLive=null;
function showOnboarding(){
  if(state.onboardingComplete||rhObLive)return;rhObLive=1;
  var steps=[
    {icon:(window.rhClockSVG?window.rhClockSVG(64):'⏱'),title:'Καλώς ήρθες στον Ρυθμό',text:'Χρονοδιαχείριση για φοιτητές: όρια, στόχοι, pomodoro και στατιστικά, όλα σε ένα μέρος.'},
    {icon:'🧭',title:'Πέντε καρτέλες',text:'Ημέρα: overview, πλάνο, προτάσεις. Δραστηριότητες: χρονόμετρα και μαθήματα. Πρόγραμμα: timeline και φορτίο. Ανάλυση: στατιστικά. Ρυθμίσεις.'},
    {icon:'🍅',title:'Pomodoro με καταγραφή',text:'Ξεκίνα κύκλο, διάλεξε μάθημα, και ο χρόνος καταγράφεται αυτόματα εκεί. Ρύθμισε focus και διάλειμμα όπως θες.'}
  ];
  var cur=0;
  var ov=document.createElement('div');ov.className='onboarding-overlay';ov.id='rhOnboarding';
  var step=document.createElement('div');step.className='onboarding-step';
  var ic=document.createElement('div');ic.className='onboarding-icon';
  var h2=document.createElement('h2');
  var p=document.createElement('p');
  var dots=document.createElement('div');dots.className='onboarding-dots';
  var acts=document.createElement('div');acts.className='onboarding-actions';
  var bBack=document.createElement('button');bBack.type='button';bBack.className='btn btn-ghost';
  var bNext=document.createElement('button');bNext.type='button';bNext.className='btn btn-primary';
  acts.appendChild(bBack);acts.appendChild(bNext);
  step.appendChild(ic);step.appendChild(h2);step.appendChild(p);step.appendChild(dots);step.appendChild(acts);
  ov.appendChild(step);document.body.appendChild(ov);
  function rs(){
    var s=steps[cur];
    ic.innerHTML=s.icon;ic.classList.toggle('has-svg',String(s.icon).indexOf('<svg')===0);h2.textContent=s.title;p.textContent=s.text;
    dots.innerHTML='';
    steps.forEach(function(_,i){var d=document.createElement('div');d.className='onboarding-dot'+(i===cur?' active':'');dots.appendChild(d);});
    bBack.textContent=cur>0?'Πίσω':'Παράλειψη';
    bNext.textContent=cur===steps.length-1?'Ξεκίνα':'Συνέχεια';
  }
  function finish(){state.onboardingComplete=true;rhObLive=null;try{saveState();}catch(e){}ov.remove();try{showToast('Καλώς ήρθες!');}catch(e){}}
  bBack.addEventListener('click',function(){if(cur>0){cur--;rs();}else finish();});
  bNext.addEventListener('click',function(){if(cur===steps.length-1)finish();else{cur++;rs();}});
  ov.addEventListener('keydown',function(e){
    if(e.key==='ArrowRight'&&cur<steps.length-1){cur++;rs();}
    else if(e.key==='ArrowLeft'&&cur>0){cur--;rs();}
  });
  window.nextOb=function(){if(cur<steps.length-1){cur++;rs();}};
  window.prevOb=function(){if(cur>0){cur--;rs();}};
  window.skipOb=finish;window.doneOb=finish;
  rs();
}
function resetOnboarding(){state.onboardingComplete=false;rhObLive=null;saveState();showOnboarding();}

var APP_VERSION='3.0.0';
var netGranted=false;
function checkForUpdate(){
  if(netGranted)return;
  confirmModal('Πρόσβαση στο internet','Επιτρέπεις προσωρινή πρόσβαση στο internet αποκλειστικά για τον έλεγχο ενημερώσεων; Η άδεια ανακαλείται αυτόματα μόλις ολοκληρωθεί ο έλεγχος ή η ενημέρωση.',function(){
    netGranted=true;
    runUpdateCheck();
  },'Επιτρέπω','Όχι');
}
function runUpdateCheck(){
  var btn=document.getElementById('updateBtn');
  if(btn)btn.classList.add('busy');
  var done=function(){netGranted=false;if(btn)btn.classList.remove('busy');};
  if(window.__TAURI__&&window.__TAURI__.core){
    window.__TAURI__.core.invoke('check_update').then(function(res){
      done();
      if(!res||!res.available){showToast('Έχεις την πιο πρόσφατη έκδοση ('+APP_VERSION+').');return;}
      confirmModal('Διαθέσιμη ενημέρωση','Υπάρχει νέα έκδοση '+res.version+'. Εσύ τρέχεις την '+APP_VERSION+'. Η εγκατάσταση γίνεται μόνο αφού επαληθευτεί η υπογραφή και το άθροισμα ελέγχου. Να συνεχίσω;',function(){
        netGranted=true;showToast('Λήψη και επαλήθευση…');
        window.__TAURI__.core.invoke('install_update').then(function(r){done();showToast(r&&r.message?r.message:'Η ενημέρωση ολοκληρώθηκε.');}).catch(function(e){done();showToast('Η ενημέρωση ακυρώθηκε: '+(e&&e.message?e.message:String(e)));});
      },'Ενημέρωση','Αργότερα');
    }).catch(function(e){done();showToast('Ο έλεγχος απέτυχε: '+(e&&e.message?e.message:String(e)));});
  }else{
    done();showToast('Ο έλεγχος ενημερώσεων γίνεται μέσα από την εγκατεστημένη εφαρμογή.');
  }
}
  
(function(){var p=P();var now=Date.now(); if(p.phase==='focus'&&p.phaseEndsAt&&now>=p.phaseEndsAt){ if(state.active){var a=state.active;var end=Math.min(now,p.phaseEndsAt);if(end>a.start+500)addLogSplit(a.type,a.id,a.start,end);state.active=null;if(typeof healthClear==='function')healthClear();} p.cycleCount=(p.cycleCount||0)+1;p.phase='proposal';p.phaseEndsAt=0;saveState(); }else if((p.phase==='break'||p.phase==='longbreak')&&p.phaseEndsAt&&now>=p.phaseEndsAt){p.phase='proposal';p.phaseEndsAt=0;saveState();} if(p.phase==='focus'||p.phase==='break'||p.phase==='longbreak'){setTimeout(function(){openFocusOverlay();},0);} })();
