/* ===== ΕΒΔΟΜΑΔΙΑΙΟ ΠΡΟΓΡΑΜΜΑ (Slots) v5 + ΑΠΟΣΥΜΦΟΡΗΣΗ ===== */
state.schedule = state.schedule || { slots: [], status: {} };
var scheduleCurDay = (new Date().getDay()+6)%7;
var scheduleEditId = null;
var schDrag = null;
function scheduleDayName(i){
return ['Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο','Κυριακή'][i];
}
function scheduleAllActivities(){
var list=[];
(state.courses||[]).forEach(function(c){list.push({id:'course:'+c.id,name:c.name});});
(typeof FIXED_DEFS!=='undefined'?FIXED_DEFS:[]).forEach(function(d){list.push({id:'fixed:'+d.id,name:d.name});});
return list;
}
function scheduleActivityOptions(sel){
return scheduleAllActivities().map(function(a){return '<option value="'+a.id+'"'+(sel===a.id?' selected':'')+'>'+esc(a.name)+'</option>';}).join('');
}
function scheduleActivityName(actId){
if(!actId)return '—';
var p=actId.split(':'),type=p[0],id=p.slice(1).join(':');
if(type==='course'){var c=(state.courses||[]).find(function(x){return x.id===id;});return c?c.name:'Μάθημα';}
if(type==='fixed'){var d=(typeof FIXED_DEFS!=='undefined'?FIXED_DEFS:[]).find(function(x){return x.id===id;});return d?d.name:'Δραστηριότητα';}
return actId;
}
function scheduleGetDay(day){
return state.schedule.slots.filter(function(s){return s.day===day;}).sort(function(a,b){return a.start<b.start?-1:(a.start>b.start?1:0);});
}
function scheduleFind(id){return state.schedule.slots.find(function(s){return s.id===id;})||null;}
function scheduleListHTML(day){
var slots=scheduleGetDay(day);
if(!slots.length)return '<p class="muted">Καμία θέση προγραμματισμένη για αυτή την ημέρα.</p>';
return slots.map(function(s,idx){
return '<div class="plan-slot sch-draggable" data-sch-id="'+s.id+'">'
+'<div class="plan-slot-header"><strong>'+esc(scheduleActivityName(s.activityId))+'</strong><span class="muted">'+esc(s.start)+' – '+esc(s.end)+'</span></div>'
+'<div class="plan-slot-actions">'
+'<button onclick="scheduleEdit(\''+s.id+'\')">✎</button>'
+'<button onclick="scheduleMove(\''+s.id+'\',-1)"'+(idx===0?' disabled':'')+'>↑</button>'
+'<button onclick="scheduleMove(\''+s.id+'\',1)"'+(idx===slots.length-1?' disabled':'')+'>↓</button>'
+'<button onclick="scheduleDel(\''+s.id+'\')">✕</button>'
+'</div></div>';
}).join('');
}
function schMakeClone(el,r){
var c=el.cloneNode(true);
c.style.position='fixed';
c.style.zIndex='320';
c.style.pointerEvents='none';
c.style.margin='0';
c.style.opacity='0.95';
c.style.transform='none';
c.style.boxShadow='0 18px 44px rgba(20,25,60,.4)';
c.style.borderRadius='18px';
c.style.width=r.width+'px';
c.style.left=r.left+'px';
c.style.top=r.top+'px';
return c;
}
function schMakeIndicator(){
var el=document.createElement('div');
el.style.height='6px';
el.style.border='none';
el.style.background='var(--primary)';
el.style.borderRadius='999px';
el.style.margin='6px 0';
el.style.opacity='0.9';
return el;
}
function scheduleOpen(day){
if(typeof day==='undefined')day=scheduleCurDay;
scheduleCurDay=day;
if(typeof closeModal==='function'){try{closeModal();}catch(e){}}
var editing=scheduleEditId?scheduleFind(scheduleEditId):null;
var body='<div class="preset-row">';
for(var i=0;i<7;i++){body+='<button class="preset" style="'+(i===day?'background:var(--primary);color:#fff;border-color:transparent':'')+'" onclick="scheduleSetDay('+i+')">'+scheduleDayName(i).slice(0,3)+'</button>';}
body+='</div>';
body+='<div style="margin:12px 0" id="schListWrap">'+scheduleListHTML(day)+'</div>';
body+='<p class="note">Κράτα πατημένη μια θέση μισό δευτερόλεπτο και σύρε κατακόρυφα. Η λεπτή γραμμή δείχνει πού θα μπει.</p>';
body+='<div class="field"><label>Δραστηριότητα / Μάθημα</label><select id="schAct">'+scheduleActivityOptions(editing?editing.activityId:'')+'</select></div>';
body+='<div class="field" style="display:flex;gap:8px"><div style="flex:1"><label>Έναρξη</label><input type="time" id="schStart" value="'+(editing?editing.start:'09:00')+'"></div><div style="flex:1"><label>Λήξη</label><input type="time" id="schEnd" value="'+(editing?editing.end:'10:00')+'"></div></div>';
body+='<div class="actions"><button class="btn btn-primary" onclick="scheduleAdd()">'+(editing?'Αποθήκευση αλλαγών':'Προσθήκη θέσης')+'</button>'+(editing?'<button class="btn btn-ghost" onclick="scheduleCancelEdit()">Άκυρο</button>':'')+'</div>';
openModal({title:'Πρόγραμμα — '+scheduleDayName(day),body:body,buttons:[{text:'Κλείσιμο'}]});
scheduleBindDrag();
}
function scheduleBindDrag(){
document.querySelectorAll('#modalOverlay .sch-draggable').forEach(function(el){
el.addEventListener('pointerdown',schDown);
el.addEventListener('contextmenu',function(ev){if(schDrag)ev.preventDefault();});
});
}
function scheduleRefreshList(){
var wrap=document.getElementById('schListWrap');
if(!wrap){scheduleOpen(scheduleCurDay);return;}
wrap.innerHTML=scheduleListHTML(scheduleCurDay);
scheduleBindDrag();
}
function schListeners(d,off){
var fn=off?'removeEventListener':'addEventListener';
window[fn]('pointermove',d.onMove);
window[fn]('pointerup',d.onUp);
window[fn]('pointercancel',d.onCancel);
document[fn]('touchmove',d.onTouchMove,{passive:false});
}
function schDown(e){
if(schDrag)return;
if(e.target.closest('button'))return;
var el=e.currentTarget;
var d={id:el.dataset.schId,el:el,x0:e.clientX,y0:e.clientY,lastX:e.clientX,lastY:e.clientY,started:false,index:null,from:null,clone:null,ind:null,sheet:null,h:0,offY:0,raf:0,timer:0};
d.onMove=function(ev){
d.lastX=ev.clientX;d.lastY=ev.clientY;
if(!d.started){
if(Math.abs(ev.clientX-d.x0)+Math.abs(ev.clientY-d.y0)>12)schCancel(d);
}else{
schMove(d,ev.clientY);
}
};
d.onUp=function(ev){schUp(d,ev);};
d.onCancel=function(ev){if(d.started){schUp(d,ev);}else{schCancel(d);}};
d.onTouchMove=function(ev){if(d.started&&ev.cancelable)ev.preventDefault();};
d.timer=setTimeout(function(){schStart(d);},280);
schListeners(d,false);
schDrag=d;
}
function schStart(d){
d.started=true;
var r=d.el.getBoundingClientRect();
d.offY=d.lastY-r.top;
d.h=r.height;
d.from=scheduleGetDay(scheduleCurDay).findIndex(function(s){return s.id===d.id;});
d.clone=schMakeClone(d.el,r);
document.body.appendChild(d.clone);
d.el.classList.add('sch-dragging');
d.ind=schMakeIndicator();
d.sheet=document.querySelector('#modalOverlay .sheet');
schMove(d,d.lastY);
var loop=function(){if(!schDrag||schDrag!==d)return;schEdgeScroll(d);d.raf=requestAnimationFrame(loop);};
d.raf=requestAnimationFrame(loop);
}
function schMove(d,y){
if(!d.started)return;
d.clone.style.top=Math.max(4,Math.min(window.innerHeight-d.h-4,y-d.offY))+'px';
var rows=Array.prototype.slice.call(document.querySelectorAll('#modalOverlay .sch-draggable'));
if(!rows.length)return;
var idx=rows.length;
for(var i=0;i<rows.length;i++){
var rr=rows[i].getBoundingClientRect();
if(y<rr.top+rr.height/2){idx=i;break;}
}
var to=idx>d.from?idx-1:idx;
if(to===d.from){
if(d.ind.parentNode)d.ind.parentNode.removeChild(d.ind);
d.index=null;
}else{
d.index=idx;
var parent=rows[0].parentNode;
if(idx<rows.length)parent.insertBefore(d.ind,rows[idx]);else parent.appendChild(d.ind);
}
}
function schEdgeScroll(d){
if(!d.sheet)return;
var r=d.sheet.getBoundingClientRect();
var zone=56;
var y=d.lastY;
var v=0;
if(y<r.top+zone)v=-Math.min(12,Math.ceil((r.top+zone-y)/zone*12));
else if(y>r.bottom-zone)v=Math.min(12,Math.ceil((y-(r.bottom-zone))/zone*12));
if(v){
d.sheet.scrollTop+=v;
schMove(d,d.lastY);
}
}
function schUp(d,ev){
schListeners(d,true);
clearTimeout(d.timer);
cancelAnimationFrame(d.raf);
if(!d.started){schDrag=null;return;}
var sorted=scheduleGetDay(scheduleCurDay);
var from=d.from;
var to=null;
if(d.index!=null){to=d.index>from?d.index-1:d.index;if(to===from)to=null;}
if(from>=0&&to!=null&&to!==from&&to>=0&&to<sorted.length){
var times=sorted.map(function(s){return {start:s.start,end:s.end};});
var moved=sorted.splice(from,1)[0];
sorted.splice(to,0,moved);
for(var k=0;k<sorted.length;k++){sorted[k].start=times[k].start;sorted[k].end=times[k].end;}
saveState();
showToast('Η θέση μετακινήθηκε.');
}
if(d.clone)d.clone.remove();
if(d.ind&&d.ind.parentNode)d.ind.parentNode.removeChild(d.ind);
d.el.classList.remove('sch-dragging');
schDrag=null;
scheduleRefreshList();
}
function schCancel(d){
clearTimeout(d.timer);
cancelAnimationFrame(d.raf);
schListeners(d,true);
if(schDrag===d)schDrag=null;
}
function scheduleSetDay(i){scheduleEditId=null;scheduleCurDay=i;scheduleOpen(i);}
function scheduleOpenFresh(){scheduleEditId=null;scheduleOpen(scheduleCurDay);}
function scheduleEdit(id){scheduleEditId=id;scheduleOpen(scheduleCurDay);}
function scheduleCancelEdit(){scheduleEditId=null;scheduleOpen(scheduleCurDay);}
function scheduleMove(id,dir){
var slots=scheduleGetDay(scheduleCurDay);
var idx=slots.findIndex(function(s){return s.id===id;});
var j=idx+dir;
if(idx<0||j<0||j>=slots.length)return;
var a=slots[idx],b=slots[j];
var tS=a.start,tE=a.end;
a.start=b.start;a.end=b.end;
b.start=tS;b.end=tE;
scheduleEditId=null;
saveState();
scheduleRefreshList();
}
function scheduleAdd(){
var act=document.getElementById('schAct').value;
var st=document.getElementById('schStart').value;
var en=document.getElementById('schEnd').value;
if(!act){showToast('Επίλεξε δραστηριότητα.');return;}
if(!st||!en){showToast('Συμπλήρωσε ώρες.');return;}
if(st>=en){showToast('Η λήξη πρέπει να είναι μετά την έναρξη.');return;}
if(scheduleSleepBlocked(scheduleCurDay,st,en)){showToast('Η θέση πέφτει μέσα στο πρότυπο ύπνου ('+state.sleepPattern.start+'–'+state.sleepPattern.end+').');return;}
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
}
function scheduleDel(id){
state.schedule.slots=state.schedule.slots.filter(function(s){return s.id!==id;});
if(scheduleEditId===id)scheduleEditId=null;
saveState();
scheduleRefreshList();
}
function scheduleMount(){
var main=document.querySelector('main');
if(!main)return;
var active=document.querySelector('.nav-btn.active');
var label=active?active.textContent:'';
if(label.indexOf('Ημέρα')<0)return;
if(document.getElementById('schedule-card'))return;
var today=(new Date().getDay()+6)%7;
var count=scheduleGetDay(today).length;
main.insertAdjacentHTML('beforeend',
'<div id="schedule-card" class="card">'
+'<div class="row"><div><h3>Πρόγραμμα εβδομάδας</h3>'
+'<span class="muted">'+count+' θέσεις σήμερα</span></div>'
+'<button class="btn btn-primary" onclick="scheduleOpenFresh()">Επεξεργασία</button></div>'
+'</div>');
}
/* ===== ΑΠΟΣΥΜΦΟΡΗΣΗ ΗΜΕΡΑΣ (ενσωματωμένη στο v5) ===== */
function weekPlanCardHTML(){
  var snap=(typeof budgetSnapshotExact==='function'?budgetSnapshotExact:budgetSnapshot)(state.courses,FIXED_DEFS,state.settings.sleepHours);

  var sleepWeek=(snap&&typeof snap.sleepW==='number')?snap.sleepW:state.settings.sleepHours*7*60;
  var planned=(snap&&typeof snap.plannedW==='number')?snap.plannedW:plannedWeeklyMin();
  var freeWeek=(snap&&typeof snap.weekRem==='number')?snap.weekRem:10080-sleepWeek-planned;

  var pct=function(v){
    return Math.max(0,Math.min(100,v/10080*100));
  };

  return '<div class="card"><h3>Εβδομαδιαίο πλάνο</h3><div class="stack-bar">'
    +'<div style="width:'+pct(sleepWeek)+'%;background:#c7d2fe"></div>'
    +'<div style="width:'+pct(planned)+'%;background:linear-gradient(90deg,#6366f1,#8b5cf6)"></div>'
    +'<div style="width:'+pct(Math.max(0,freeWeek))+'%;background:linear-gradient(90deg,#34d399,#10b981)"></div>'
    +'</div>'
    +'<div class="plan-row"><span><span class="dot" style="background:#c7d2fe"></span>Ύπνος</span><strong>'+fmtHM(sleepWeek)+'</strong></div>'
    +'<div class="plan-row"><span><span class="dot" style="background:#6366f1"></span>Δραστηριότητες</span><strong>'+fmtHM(planned)+'</strong></div>'
    +'<div class="plan-row"><span><span class="dot" style="background:#10b981"></span>Ελεύθερος</span><strong class="'+(freeWeek<0?'text-danger':'text-success')+'">'+fmtHM(freeWeek)+'</strong></div>'
    +'</div>';
}
function monthlyCardHTML(){
ensureMonth();
var selMonth=selectedMonthlyMin();
var monthFree=monthlyFreeMin();
return '<div class="card"><h3>Μηνιαίες επιλογές</h3><div class="summary-grid"><div class="stat-box"><span>Επιλεγμένες</span><strong>'+fmtHM(selMonth)+'</strong></div><div class="stat-box"><span>Διαθέσιμο</span><strong class="'+(monthFree<0?'text-danger':'text-success')+'">'+fmtHM(monthFree)+'</strong></div></div>'
+'<div class="choice-grid">'+MONTHLY_DEFS.map(function(item){var checked=!!state.monthly.items[item.id];return '<button class="choice '+(checked?'on':'')+'" onclick="toggleMonthly(\''+item.id+'\')"><span><strong>'+esc(item.name)+'</strong><small>'+fmtHM(item.hours*60)+'</small></span><span class="switch '+(checked?'on':'')+'" style="pointer-events:none"></span></button>';}).join('')+'</div></div>';
}
function declutterMount(){
var main=document.querySelector('main');
if(!main)return;
var active=document.querySelector('.nav-btn.active');
var label=active?active.textContent:'';
if(label.indexOf('Ημέρα')>=0){
main.querySelectorAll('.card h3').forEach(function(h){
var t=h.textContent.trim();
if(t==='Εβδομαδιαίο πλάνο'||t==='Μηνιαίες επιλογές'||t==='Υπόλοιπα σταθερών'){
var c=h.closest('.card');
if(c)c.remove();
}
});
}
}
saveState();
/* ===== ΤΕΛΟΣ ΠΡΟΓΡΑΜΜΑΤΟΣ v5 ===== */
