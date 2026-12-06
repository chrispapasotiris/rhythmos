/* ===== ΣΥΝΟΧΗ v1: ΕΝΙΑΙΟ ΜΟΝΤΕΛΟ ΗΜΕΡΑΣ + ΣΗΜΑΙΕΣ ΑΝΤΙ ΓΙΑ IDS ===== */

function daySnap(){return (typeof budgetSnapshotExact==='function'?budgetSnapshotExact:budgetSnapshot)(state.courses,FIXED_DEFS,state.settings.sleepHours);}
function dayModel(idx,snap){
snap=snap||daySnap();
var today=mondayIndex(),isToday=(idx===today);
var d=new Date(startOfWeek());d.setDate(d.getDate()+idx);
var ds=d.getTime(),de=startOfNextDay(ds);
var sleep=isToday?(1440-todayAwakeMin()):(state.settings.sleepHours*60);
var awake=1440-sleep;
var logged=(ds<=Date.now())?allTotalMin(ds,de):0;
var planned=Math.max(0,awake-(snap.days[idx]||0));
return {idx:idx,isToday:isToday,sleep:sleep,awake:awake,logged:logged,planned:planned,freeLogged:awake-logged,freePlanned:awake-planned};
}
function heavyThreshold(awake){return awake*(state.settings.heavyDayPct||85)/100;}

function getHeavyDayWarning(){
var m=dayModel(mondayIndex()),thr=heavyThreshold(m.awake);
return {heavy:m.logged>=thr,load:m.logged,remaining:m.freeLogged,threshold:thr};
}
function getUpcomingHeavyDays(){
var today=mondayIndex(),snap=daySnap(),out=[];
for(var i=today+1;i<7;i++){
var m=dayModel(i,snap);
if(m.planned>=heavyThreshold(m.awake))out.push({day:i,load:m.planned,remaining:m.freePlanned});
}
return out;
}
function dailyFreeMin(){
var snap=daySnap(),s=0;
for(var i=0;i<7;i++)s+=dayModel(i,snap).freePlanned;
return s/7;
}

/* --- αποκαταστατική σημαια αντί για id 'relax' --- */
function isRestorative(d){return !!(d&&(d.restorative===true||d.categoryId==='recover'));}
function relaxDef(){return FIXED_DEFS.find(isRestorative)||null;}
function relaxBaseDaily(){var d=relaxDef();return d?d.weekly/7:RELAX_WEEK/7;}
function relaxDouble(){return relaxBaseDaily()*2;}
function relaxOversUsed(includeToday){
var d=relaxDef();if(!d)return 0;
var base=d.weekly/7,ws=startOfWeek(),today=startOfDay(),n=0;
for(var i=0;i<7;i++){
var x=new Date(ws);x.setDate(x.getDate()+i);
var ds=x.getTime();
if(ds>today)continue;
if(includeToday===false&&ds>=today)continue;
if(totalMin('fixed',d.id,ds,startOfNextDay(ds))>base+0.5)n++;
}
return n;
}
function fixedInfo(id){
var def=FIXED_DEFS.find(function(x){return x.id===id;});if(!def)return null;
var rest=isRestorative(def);
var dayMin=totalMin('fixed',id,startOfDay(),startOfNextDay());
var weekMin=totalMin('fixed',id,startOfWeek(),startOfNextWeek());
var occ=occurrences('fixed',id,startOfWeek(),startOfNextWeek());
var dailyCap=def.daily,weeklyCap=def.weekly,hardLimit=Infinity,extra={restorative:rest};
if(rest){
var base=def.weekly/7,allowed=state.settings.relaxOvers;
var before=relaxOversUsed(false),shown=relaxOversUsed(true),canOver=before<allowed;
dailyCap=base;weeklyCap=def.weekly;hardLimit=canOver?base*2:base;
extra={restorative:true,base:base,double:base*2,overs:shown,oversBefore:before,allowed:allowed,canOver:canOver,weeklyMax:def.weekly+allowed*base};
}else if(def.hard){hardLimit=dailyCap;}
return Object.assign({def:def,dayMin:dayMin,weekMin:weekMin,occ:occ,dailyCap:dailyCap,weeklyCap:weeklyCap,hardLimit:hardLimit,dayRemaining:dailyCap-dayMin,dayOver:Math.max(0,dayMin-dailyCap),weekRemaining:weeklyCap-weekMin,weekOver:Math.max(0,weekMin-weeklyCap),target:def.target},extra);
}
function startFixed(id){
if(state.active){showToast('Τρέχει άλλο.');return;}
var info=fixedInfo(id);if(!info)return;
if(info.def.hard&&info.dayMin>=info.hardLimit-0.05){pushAlert({title:info.def.name+': όριο',message:'Μέγιστο '+fmtPrecise(info.hardLimit)+'.'});return;}
if(info.restorative&&info.dayMin>=info.dailyCap-0.05){
if(!info.canOver){pushAlert({title:info.def.name,message:info.overs+'/'+info.allowed+' υπερβάσεις.'});return;}
confirmModal('Υπέρβαση','Ήδη '+fmtPrecise(info.dayMin)+'. Συνέχεια έως '+fmtPrecise(info.double)+'.',function(){doStart('fixed',id);},'Συνέχεια');return;
}
if(!info.def.hard&&info.dayRemaining<=0){confirmModal('Υπέρβαση',info.def.name+': το όριο εξαντλήθηκε.',function(){doStart('fixed',id);},'Έναρξη');return;}
doStart('fixed',id);
}
function fixedCard(def,index){
var info=fixedInfo(def.id),rest=isRestorative(def);
var isActive=state.active&&state.active.type==='fixed'&&state.active.id===def.id;
var otherActive=state.active&&!isActive;
var dayPct=info.dailyCap?clamp(info.dayMin/info.dailyCap*100,0,100):0;
var weekLimit=rest?info.weeklyMax:info.weeklyCap;
var weekPct=weekLimit?clamp(info.weekMin/weekLimit*100,0,100):0;
var sc='info',st='Εντός';
if(info.weekMin>weekLimit+0.5){sc='danger';st='Υπέρβαση εβδομάδας';}
else if(info.dayMin>info.dailyCap+0.5){sc='danger';st='Υπέρβαση ημέρας';}
else if(rest&&info.weekMin>info.weeklyCap+0.5){sc='warn';st='Υπέρβαση βάσης';}
else if(info.target&&info.occ>info.target){sc='warn';st='Πάνω από στόχο';}
else if(info.target&&info.occ>=info.target){sc='success';st='Στόχος';}
else if(dayPct>=80||weekPct>=80){sc='warn';st='Οριακά';}
var dayText=info.dayRemaining>=0?fmtHM(info.dayRemaining):'+'+fmtHM(info.dayOver);
var weekText=info.weekMin<=weekLimit?fmtHM(weekLimit-info.weekMin):'+'+fmtHM(info.weekMin-weekLimit);
var tl='Στόχος',tv='—',ts='';
if(def.target){tv=info.occ+'/'+def.target;ts='φορές';}
else if(rest){tl='Υπερβάσεις';tv=info.overs+'/'+info.allowed;ts='Διπλό '+fmtPrecise(info.double);}
else{tl='Ροή';tv='Ελεύθερη';}
var button;
if(isActive)button='<button class="btn btn-stop" onclick="stopActive()">Διακοπή</button>';
else if(otherActive)button='<button class="btn btn-primary" disabled>Τρέχει άλλο</button>';
else if(def.hard&&info.dayMin>=info.hardLimit-0.05)button='<button class="btn btn-primary" disabled>Όριο</button>';
else if(info.dayRemaining<=0){
if(rest&&!info.canOver)button='<button class="btn btn-primary" disabled>Όριο</button>';
else button='<button class="btn btn-warn" onclick="startFixed(\''+def.id+'\')">Υπέρβαση</button>';
}else button='<button class="btn btn-primary" onclick="startFixed(\''+def.id+'\')">Έναρξη</button>';
var note='';
if(rest)note='Βάση '+fmtPrecise(info.base)+', '+info.allowed+' υπερβάσεις έως '+fmtPrecise(info.double)+'.';
else if(Array.isArray(def.milestones)&&def.milestones.length)note='Ορόσημα: '+def.milestones.map(function(m){return m<0?(-m)+'λ πριν το όριο':m+'λ';}).join(', ')+'.';
else if(def.hard)note='Σκληρό όριο '+fmtHM(info.dailyCap)+'.';
var cat=catById(def.categoryId||'organize');
return '<article class="card activity '+(isActive?'running':'')+'" style="--accent:'+cat.color+';--accent2:'+cat.color2+';animation-delay:'+(index*0.03)+'s">'
+'<div class="activity-head"><div class="icon">'+esc(def.short)+'</div><div class="activity-title"><h3>'+esc(def.name)+'</h3><p class="muted">'+esc(def.desc||'')+'</p></div><span class="pill '+sc+'">'+st+'</span></div>'
+'<div class="metrics"><div class="metric"><span>Σήμερα</span><strong class="'+(info.dayRemaining<0?'text-danger':'')+'">'+dayText+'</strong><div class="progress '+(info.dayRemaining<0?'over':'')+'"><span style="width:'+dayPct+'%"></span></div><small>'+fmtHM(info.dayMin)+' / '+(rest?fmtPrecise(info.dailyCap):fmtHM(info.dailyCap))+'</small></div>'
+'<div class="metric"><span>Εβδομάδα</span><strong class="'+(info.weekMin>weekLimit?'text-danger':'')+'">'+weekText+'</strong><div class="progress '+(info.weekMin>weekLimit?'over':'')+'"><span style="width:'+weekPct+'%"></span></div><small>'+fmtHM(info.weekMin)+' / '+fmtHM(weekLimit)+'</small></div>'
+'<div class="metric"><span>'+tl+'</span><strong>'+tv+'</strong><small>'+(ts||'&nbsp;')+'</small></div></div>'
+(note?'<p class="note">'+note+'</p>':'')
+'<div class="actions">'+button+'<button class="btn btn-ghost" onclick="openFixedEditor(\''+def.id+'\')">✎</button></div></article>';
}
function relaxSettingsHTML(){
var d=relaxDef();
if(!d)return '<p class="note">Καμία αποκαταστατική δραστηριότητα. Βάλε μία δραστηριότητα στην κατηγορία «Επαναφορά» για να εμφανιστούν εδώ οι υπερβάσεις της.</p>';
var base=d.weekly/7,max=d.weekly+state.settings.relaxOvers*base;
return '<div class="field"><label>Υπερβάσεις «'+esc(d.name)+'» / εβδομάδα</label><input type="number" min="0" max="7" step="1" value="'+state.settings.relaxOvers+'" onchange="updateSetting(\'relaxOvers\',parseInt(this.value||0,10))"></div>'
+'<div class="summary-grid"><div class="stat-box"><span>Ημερήσια βάση</span><strong>'+fmtPrecise(base)+'</strong></div><div class="stat-box"><span>Διπλό</span><strong>'+fmtPrecise(base*2)+'</strong></div><div class="stat-box"><span>Εβδομαδιαία βάση</span><strong>'+fmtHM(d.weekly)+'</strong></div><div class="stat-box"><span>Μέγιστο</span><strong>'+fmtPrecise(max)+'</strong></div></div>';
}

/* --- ποσοστό κατωφλιού σε ΟΛΕΣ τις δραστηριότητες, dedup ανά λεπτό --- */
function buildFixedAlerts(def,info){
var alerts=[],d=info.dailyCap;
var ap=(state.settings.alertPct||80)/100,apTitle=Math.round(ap*100)+'%';
if(Array.isArray(def.milestones)&&def.milestones.length){
def.milestones.forEach(function(m,i){
var min=m<0?Math.max(0,d+m):m;
alerts.push({key:'ms'+i,scope:'day',min:min,cap:d,title:m<0?(-m)+'λ πριν':(m+'λ')});
});
}
if(info.restorative){
alerts.push({key:'half',scope:'day',min:d/2,cap:d,title:'Μισό'});
alerts.push({key:'double',scope:'day',min:info.hardLimit,cap:info.hardLimit,title:'Μέγιστο'});
}
alerts.push({key:'cap',scope:'day',min:d,cap:d,title:'Όριο'});
alerts.push({key:'pct',scope:'day',min:d*ap,cap:d,title:apTitle});
var wl=info.restorative?info.weeklyMax:info.weeklyCap;
if(wl){
alerts.push({key:'weekcap',scope:'week',min:wl,cap:wl,title:'Εβδομαδιαίο'});
alerts.push({key:'weekpct',scope:'week',min:wl*ap,cap:wl,title:apTitle+' εβδ.'});
}
var seen={};
return alerts.filter(function(a){
if(!(a.min>0))return false;
var k=a.scope+'|'+Math.round(a.min*10);
if(seen[k])return false;
seen[k]=1;return true;
});
}

/* --- προτάσεις από το ενιαίο μοντέλο, μόνο εντός ώρας --- */
function getSmartSuggestions(){
var out=[],today=mondayIndex(),m=dayModel(today);
var free=m.freeLogged,hour=new Date().getHours();
if(free<30)return out;
state.courses.forEach(function(c){
if(!c.active||!c.hours||c.off.includes(today))return;
var i=courseInfo(c);
if(i.remaining>60)out.push({type:'course',id:c.id,name:c.name,duration:Math.min(i.remaining,free),priority:i.remaining>180?'high':i.remaining>120?'medium':'low',reason:'Χρειάζεσαι '+fmtHM(i.remaining)+' ακόμα',timeOk:true});
});
FIXED_DEFS.forEach(function(def){
var r=def.timeRange||[0,24];
if(!(hour>=r[0]&&hour<r[1]))return;
var i=fixedInfo(def.id);
if(def.target&&i.occ<def.target){out.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(def.daily,free),priority:'medium',reason:i.occ+'/'+def.target+' φορές',timeOk:true});return;}
if(isRestorative(def)&&i.dayRemaining>30){out.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(i.dayRemaining,free),priority:'low',reason:'Επαναφορά',timeOk:true});return;}
if(def.categoryId==='body'&&i.dayRemaining>60){out.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(120,free),priority:'low',reason:'Κίνηση',timeOk:true});}
});
out.sort(function(a,b){var p={high:3,medium:2,low:1};return p[b.priority]-p[a.priority];});
return out.slice(0,state.settings.suggestionLimit||3);
}

/* --- χειροκίνητος ύπνος: σωστό παράθυρο πέρα από τα μεσάνυχτα --- */
function sleepManual(){
var d=prompt('Ημερομηνία (YYYY-MM-DD):',getDailyPlanKey());if(!d)return;
var s=prompt('Ύπνος ξεκινά (HH:MM):','23:00');if(!s)return;
var e=prompt('Ύπνος τελειώνει (HH:MM):','07:00');if(!e)return;
var sm=schParseHM(s),em=schParseHM(e);
var base=startOfDay(new Date(d+'T12:00:00').getTime());
if(!isFinite(base)){showToast('Λάθος ημερομηνία.');return;}
var start=base+sm*60000,end=base+em*60000;
if(em<=sm)end+=86400000;
var dur=(end-start)/60000;
if(dur<1||dur>16*60){showToast('Διάρκεια εκτός ορίων (1 λεπτό έως 16 ώρες).');return;}
state.sleep.hours=state.sleep.hours||{};
state.sleep.windows=state.sleep.windows||{};
var mid=startOfNextDay(start);
if(end<=mid){
var k=getDailyPlanKey(start);
state.sleep.hours[k]=dur/60;
state.sleep.windows[k]={start:start,end:end};
}else{
var k1=getDailyPlanKey(start),k2=getDailyPlanKey(end);
state.sleep.hours[k1]=(mid-start)/3600000;
state.sleep.hours[k2]=(end-mid)/3600000;
state.sleep.windows[k1]={start:start,end:mid};
state.sleep.windows[k2]={start:mid,end:end};
}
saveState();render();showToast('Καταχωρήθηκε ύπνος '+fmtHM(dur)+'.');
}

/* --- ο ήχος δεν πετάει πια εκκρεμείς ειδοποιήσεις --- */
function audSheetOpen(){
var s=document.querySelector('#modalOverlay .sheet');
return !!(s&&s.querySelector('.aud-bar, .aud-row, .aud-cat, #audSeekWrap'));
}
function audReopen(fn){closeModal();fn();}
function processAlertQueue(){
if(modalOpen||!alertQueue.length)return;
if(audSheetOpen())return;
var cfg=alertQueue.shift();
openModal(cfg);
if(cfg.alarm)rhSystemNotify(cfg.title,cfg.message);
else notify(cfg.title,cfg.message,cfg.sticky);
}
/* ===== ΤΕΛΟΣ ΣΥΝΟΧΗΣ v1 ===== */
