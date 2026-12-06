/* ===== ΟΨΗ ΗΜΕΡΑΣ v1: ΛΩΡΙΔΑ + ΠΛΑΝΟ/ΠΡΑΓΜΑΤΙΚΟ + ΕΠΕΞΕΡΓΑΣΙΑ + CSV ===== */

function rhHMtoMin(v){var p=String(v||'0:0').split(':');return (parseInt(p[0],10)||0)*60+(parseInt(p[1],10)||0);}
function rhMinOfDay(ts){var d=new Date(ts);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60;}
function rhPct(m){return clamp(m/1440*100,0,100);}
function rhActName(type,id){
if(type==='course'){var c=state.courses.find(function(x){return x.id===id;});return c?c.name:'Μάθημα';}
var d=FIXED_DEFS.find(function(x){return x.id===id;});return d?d.name:'Δραστηριότητα';
}
function rhLoggedIn(type,id,a,b){
var m=0;
state.logs.forEach(function(l){if(l.type===type&&l.id===id)m+=overlap(l.start,l.end,a,b)/60000;});
var ac=state.active;
if(ac&&ac.type===type&&ac.id===id)m+=overlap(ac.start,ac.pausedAt||Date.now(),a,b)/60000;
return m;
}
function rhTodaySlots(){
if(typeof scheduleGetDay!=='function'||typeof mondayIndex!=='function')return [];
return scheduleGetDay(mondayIndex()).map(function(sl){
var eff=(typeof slotEff==='function')?slotEff(sl):sl;
var base=startOfDay();
var parts=(typeof slotActivityParts==='function')?slotActivityParts(sl):{type:'fixed',id:''};
return {id:sl.id,name:(typeof slotName==='function')?slotName(sl):'',type:parts.type,actId:parts.id,
a:base+rhHMtoMin(eff.start)*60000,b:base+rhHMtoMin(eff.end)*60000,
s:rhHMtoMin(eff.start),e:rhHMtoMin(eff.end),status:eff.status||'pending'};
});
}
function rhSleepSegs(){
var s=startOfDay(),e=startOfNextDay(),out=[];
var w=(state.sleep&&state.sleep.windows)?state.sleep.windows[getDailyPlanKey()]:null;
if(w&&w.end>w.start){
var a=Math.max(w.start,s),b=Math.min(w.end,e);
if(b>a)out.push([rhMinOfDay(a),rhMinOfDay(b)]);
}else if(state.sleepPattern){
var ps=rhHMtoMin(state.sleepPattern.start),pe=rhHMtoMin(state.sleepPattern.end);
if(pe>ps)out.push([ps,pe]);
else{out.push([ps,1440]);if(pe>0)out.push([0,pe]);}
}
if(state.sleep&&state.sleep.asleep&&state.sleep.startedAt){
var a2=Math.max(state.sleep.startedAt,s),b2=Math.min(Date.now(),e);
if(b2>a2)out.push([rhMinOfDay(a2),rhMinOfDay(b2)]);
}
return out;
}
function rhDayTimelineHTML(){
var s=startOfDay(),e=startOfNextDay(),i;
var sleep=rhSleepSegs();
var sleepHtml='';
for(i=0;i<sleep.length;i++){
sleepHtml+='<div class="rh-tl-sleep" style="left:'+rhPct(sleep[i][0])+'%;width:'+rhPct(sleep[i][1]-sleep[i][0])+'%"></div>';
}
var slots=rhTodaySlots();
var planHtml='';
for(i=0;i<slots.length;i++){
var sl=slots[i];
planHtml+='<div class="rh-tl-plan" title="'+esc(sl.name)+'" style="left:'+rhPct(sl.s)+'%;width:'+rhPct(Math.max(4,sl.e-sl.s))+'%;border-color:'+rhActColor(sl.type,sl.actId)+'"></div>';
}
var realHtml='';
state.logs.forEach(function(l){
if(l.end<=s||l.start>=e)return;
var a=rhMinOfDay(Math.max(l.start,s)),b=rhMinOfDay(Math.min(l.end,e));
realHtml+='<div class="rh-tl-seg" title="'+esc(rhActName(l.type,l.id))+'" style="left:'+rhPct(a)+'%;width:'+rhPct(Math.max(3,b-a))+'%;background:'+rhActColor(l.type,l.id)+'"></div>';
});
var ac=state.active;
if(ac){
var end=ac.pausedAt||Date.now();
if(end>s&&ac.start<e){
var a3=rhMinOfDay(Math.max(ac.start,s)),b3=rhMinOfDay(Math.min(end,e));
realHtml+='<div class="rh-tl-seg" style="left:'+rhPct(a3)+'%;width:'+rhPct(Math.max(3,b3-a3))+'%;background:'+rhActColor(ac.type,ac.id)+';box-shadow:0 0 0 2px var(--card) inset"></div>';
}
}
var nowPct=rhPct(rhMinOfDay(Date.now()));
var hours='<div class="rh-tl-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>';
return '<div class="rh-tl-label">Πλάνο</div><div class="rh-tl">'+sleepHtml+planHtml+'<div class="rh-tl-now" style="left:'+nowPct+'%"></div></div>'
+'<div class="rh-tl-label">Πραγματικό</div><div class="rh-tl">'+sleepHtml+realHtml+'<div class="rh-tl-now" id="rhNowLine" style="left:'+nowPct+'%"></div></div>'+hours
+'<div class="rh-legend"><span><i style="background:var(--track)"></i>Ύπνος</span><span><i style="background:var(--danger)"></i>Τώρα</span><span>Διακεκομμένο = προγραμματισμένο</span></div>';
}
function rhPlanActualHTML(){
var s=startOfDay(),e=startOfNextDay();
var logged=allTotalMin(s,e);
var slots=rhTodaySlots(),planned=0,i;
for(i=0;i<slots.length;i++)planned+=Math.max(0,(slots[i].b-slots[i].a)/60000);
var awake=(typeof todayAwakeMin==='function')?todayAwakeMin():(1440-state.settings.sleepHours*60);
var diff=logged-planned;
var h='<div class="rh-tl-label">Σύνολο ημέρας</div>'
+'<div class="rh-pa-row"><span>Προγραμματισμένα</span><strong>'+fmtHM(planned)+'</strong></div>'
+'<div class="rh-bar"><span style="width:'+clamp(planned/awake*100,0,100)+'%;background:var(--primary)"></span></div>'
+'<div class="rh-pa-row"><span>Καταγεγραμμένα</span><strong>'+fmtHM(logged)+'</strong></div>'
+'<div class="rh-bar"><span style="width:'+clamp(logged/awake*100,0,100)+'%;background:var(--success)"></span></div>'
+'<div class="rh-pa-row"><span>Διαφορά</span><strong class="'+(diff<0?'text-warn':'text-success')+'">'+(diff>=0?'+':'−')+fmtHM(Math.abs(diff))+'</strong></div>';
if(!slots.length)return h+'<p class="note">Δεν υπάρχει προγραμματισμένη θέση για σήμερα, άρα η σύγκριση γίνεται με το μηδέν.</p>';
h+='<div class="rh-tl-label">Ανά θέση</div><div class="stack">';
var now=Date.now();
for(i=0;i<slots.length;i++){
var sl=slots[i];
var want=Math.max(0,(sl.b-sl.a)/60000);
var got=rhLoggedIn(sl.type,sl.actId,sl.a,sl.b);
var pc=want?clamp(got/want*100,0,100):0;
var cls='info',txt='Εκκρεμεί';
if(got>=want*0.9-0.5){cls='success';txt='Έγινε';}
else if(got>0){cls='warn';txt='Μισό';}
else if(now>sl.b){cls='danger';txt='Χάθηκε';}
if(sl.status==='skipped'){cls='danger';txt='Απορρίφθηκε';}
h+='<div class="list-row"><div class="list-left"><strong style="color:'+rhActColor(sl.type,sl.actId)+'">'+esc(sl.name)+'</strong>'
+'<span class="muted" style="font-size:.72rem">'+fmtHM(got)+' / '+fmtHM(want)+'</span>'
+'<div class="rh-bar" style="margin-top:5px"><span style="width:'+pc+'%;background:'+rhActColor(sl.type,sl.actId)+'"></span></div></div>'
+'<span class="pill '+cls+'">'+txt+'</span></div>';
}
return h+'</div>';
}
function rhExportCSV(){
if(!state.logs.length){showToast('Δεν υπάρχουν καταγραφές.');return;}
var rows=[['type','activity','date','start','end','minutes']];
state.logs.slice().sort(function(a,b){return a.start-b.start;}).forEach(function(l){
rows.push([l.type,rhActName(l.type,l.id),getDailyPlanKey(l.start),fmtAbs(l.start),fmtAbs(l.end),Number(l.dur||0).toFixed(2)]);
});
var csv=rows.map(function(r){
return r.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(',');
}).join('\r\n');
try{
var blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
var url=URL.createObjectURL(blob);
var a=document.createElement('a');
a.href=url;a.download='rhythmos-'+getDailyPlanKey()+'.csv';
document.body.appendChild(a);a.click();a.remove();
setTimeout(function(){URL.revokeObjectURL(url);},3000);
showToast('Εξαγωγή '+(rows.length-1)+' καταγραφών.');
}catch(err){showToast('Αποτυχία εξαγωγής.');}
}
function logsTodayHTML(){
var s=startOfDay(),e=startOfNextDay(),idx=[];
state.logs.forEach(function(L,i){if(L.end>s&&L.start<e)idx.push(i);});
var h='<div class="card"><h3>Ημέρα σε λωρίδα 24ώρου</h3>'+rhDayTimelineHTML()+rhPlanActualHTML()
+'<div class="actions" style="margin-top:12px"><button class="btn btn-ghost" onclick="rhExportCSV()">Εξαγωγή CSV</button></div></div>';
if(!idx.length)return h;
var rows=idx.map(function(i){
var L=state.logs[i];
return '<div class="list-row"><div class="list-left"><strong style="color:'+rhActColor(L.type,L.id)+'">'+esc(rhActName(L.type,L.id))+'</strong>'
+'<span class="muted">'+fmtAbs(L.start)+' – '+fmtAbs(L.end)+'</span></div>'
+'<div class="list-value">'+fmtHM(L.dur)+'</div>'
+'<button class="btn btn-ghost" onclick="logEdit('+i+')">✎</button>'
+'<button class="btn btn-ghost-danger" onclick="logDel('+i+')">✕</button></div>';
}).join('');
return h+'<div class="card"><h3>Καταγραφές σήμερα</h3><div class="stack" style="margin-top:10px">'+rows+'</div></div>';
}
function logEdit(i){
var L=state.logs[i];if(!L)return;
var body='<div class="field"><label>Ημερομηνία</label><input type="date" id="leDate" value="'+getDailyPlanKey(L.start)+'"></div>'
+'<div class="field" style="display:flex;gap:8px"><div style="flex:1"><label>Έναρξη</label><input type="time" id="leStart" value="'+fmtAbs(L.start)+'"></div>'
+'<div style="flex:1"><label>Λήξη</label><input type="time" id="leEnd" value="'+fmtAbs(L.end)+'"></div></div>'
+'<p class="note">Αν η λήξη είναι πριν την έναρξη, η καταγραφή περνάει στα μεσάνυχτα της επόμενης ημέρας.</p>'
+'<div id="leErr" class="form-error"></div>';
openModal({title:'Επεξεργασία καταγραφής',body:body,buttons:[
{text:'Άκυρο',class:'btn-ghost'},
{text:'Αποθήκευση',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet');
var err=sh.querySelector('#leErr');
var dv=sh.querySelector('#leDate').value;
var sv=sh.querySelector('#leStart').value;
var ev=sh.querySelector('#leEnd').value;
if(!dv||!sv||!ev){err.textContent='Συμπλήρωσε ημερομηνία και ώρες.';err.classList.add('show');return false;}
var base=startOfDay(new Date(dv+'T12:00:00').getTime());
if(!isFinite(base)){err.textContent='Λάθος ημερομηνία.';err.classList.add('show');return false;}
var a=base+rhHMtoMin(sv)*60000,b=base+rhHMtoMin(ev)*60000;
if(b<=a)b+=86400000;
var mins=(b-a)/60000;
if(mins<1||mins>960){err.textContent='Διάρκεια εκτός ορίων (1 λεπτό έως 16 ώρες).';err.classList.add('show');return false;}
L.start=a;L.end=b;L.dur=mins;
saveState();closeModal();render();showToast('Ενημερώθηκε η καταγραφή.');
}}]});
}
function scheduleAdd(){
var act=document.getElementById('schAct').value;
var st=document.getElementById('schStart').value;
var en=document.getElementById('schEnd').value;
if(!act){showToast('Επίλεξε δραστηριότητα.');return;}
if(!st||!en){showToast('Συμπλήρωσε ώρες.');return;}
if(st>=en){showToast('Η λήξη πρέπει να είναι μετά την έναρξη.');return;}
if(typeof scheduleSleepBlocked==='function'&&scheduleSleepBlocked(scheduleCurDay,st,en)){
showToast('Η θέση πέφτει μέσα στο πρότυπο ύπνου.');return;
}
var commit=function(){
if(scheduleEditId){
var s=scheduleFind(scheduleEditId);
if(s){s.activityId=act;s.start=st;s.end=en;}
scheduleEditId=null;
showToast('Η θέση ενημερώθηκε.');
}else{
state.schedule.slots.push({id:'sch'+Date.now()+'_'+Math.floor(Math.random()*10000),day:scheduleCurDay,start:st,end:en,activityId:act});
showToast('Προστέθηκε θέση.');
}
saveState();
scheduleOpen(scheduleCurDay);
};
var ov=rhSlotOverlaps(scheduleCurDay,st,en,scheduleEditId);
if(ov.length){
var names=ov.map(function(s){return (typeof slotName==='function')?slotName(s):'';}).join(', ');
confirmModal('Επικάλυψη','Η θέση πέφτει πάνω σε: '+names+'. Να αποθηκευτεί έτσι;',commit,'Αποθήκευση');
return;
}
commit();
}
/* ===== ΤΕΛΟΣ ΟΨΗΣ ΗΜΕΡΑΣ v1 ===== */
