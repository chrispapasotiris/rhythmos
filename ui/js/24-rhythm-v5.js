/* ===== ΡΥΘΜΟΣ v5: ΥΠΝΟΣ + AUDIT + ΤΡΙΑ ΝΟΥΜΕΡΑ + ΕΦΙΚΤΟΤΗΤΑ + ΚΑΤΑΓΡΑΦΗ + NOTES ===== */
function rhHM2(v){var p=String(v||'0:0').split(':');return (parseInt(p[0],10)||0)*60+(parseInt(p[1],10)||0);}
function rhLoggedAt(type,id,a,b){
var m=0;
state.logs.forEach(function(l){if(l.type===type&&l.id===id)m+=overlap(l.start,l.end,a,b)/60000;});
var ac=state.active;
if(ac&&ac.type===type&&ac.id===id)m+=overlap(ac.start,ac.pausedAt||Date.now(),a,b)/60000;
return m;
}

/* ---------- ΥΠΝΟΣ: ΜΙΑ ΠΗΓΗ ---------- */
function rhSleepList(k){
var w=(state.sleep&&state.sleep.windows)?state.sleep.windows[k]:null;
if(!w)return [];
if(Array.isArray(w))return w.filter(function(x){return x&&x.end>x.start;});
if(w.start&&w.end&&w.end>w.start)return [{start:w.start,end:w.end}];
return [];
}
function rhSleepSet(k,arr){
state.sleep.windows=state.sleep.windows||{};
state.sleep.hours=state.sleep.hours||{};
if(!arr.length){delete state.sleep.windows[k];delete state.sleep.hours[k];return;}
arr.sort(function(a,b){return a.start-b.start;});
state.sleep.windows[k]=arr;
var ms=0;arr.forEach(function(x){ms+=x.end-x.start;});
state.sleep.hours[k]=ms/3600000;
}
function rhSleepNorm(){
if(!state.sleep)return;
state.sleep.windows=state.sleep.windows||{};
Object.keys(state.sleep.windows).forEach(function(k){rhSleepSet(k,rhSleepList(k));});
}
function sleepTodayMin(){
var k=getDailyPlanKey(),s=startOfDay(),e=startOfNextDay(),now=Date.now(),ms=0;
rhSleepList(k).forEach(function(w){ms+=Math.max(0,Math.min(w.end,e,now)-Math.max(w.start,s));});
if(state.sleep&&state.sleep.asleep&&state.sleep.startedAt){
var a=Math.max(state.sleep.startedAt,s),b=Math.min(now,e);
if(b>a)ms+=b-a;
}
return Math.round(ms/60000);
}
var rhWakeOrig=(typeof window.sleepWake==='function')?window.sleepWake:null;
window.sleepWake=function(){
var k=getDailyPlanKey(),before=rhSleepList(k).slice();
var r=rhWakeOrig?rhWakeOrig.apply(this,arguments):null;
var raw=state.sleep.windows?state.sleep.windows[k]:null;
var list=before.slice();
if(raw&&!Array.isArray(raw)&&raw.start&&raw.end>raw.start)list.push({start:raw.start,end:raw.end});
rhSleepSet(k,list);saveState();
return r;
};
var rhManOrig=(typeof window.sleepManual==='function')?window.sleepManual:null;
window.sleepManual=function(){
var r=rhManOrig?rhManOrig.apply(this,arguments):null;
rhSleepNorm();saveState();render();
return r;
};

/* ---------- AUDIT: ΗΜΕΡΑ ΓΙΑ ΘΕΣΕΙΣ, ΕΒΔΟΜΑΔΑ ΓΙΑ ΜΕΛΕΤΗ ---------- */
function dayAudit(ts){
var s=startOfDay(ts),e=startOfNextDay(s),now=Date.now(),checks=[];
var logged=allTotalMin(s,e);
if(logged<=0)return {empty:true,checks:[],score:0,ok:false,logged:0};
FIXED_DEFS.forEach(function(d){
var m=totalMin('fixed',d.id,s,e);
if(m<=0&&!d.hard&&!d.target)return;
var rest=(typeof isRestorative==='function')?isRestorative(d):(d.categoryId==='recover');
var cap=rest?(d.weekly/7):d.daily;
var ok=rest?(typeof rhRestorativeOk==='function'?rhRestorativeOk(d,s):m<=cap*2+0.5):(m<=cap+0.5);
checks.push({label:d.name+' — όριο',ok:ok,detail:fmtHM(m)+' / '+fmtHM(cap)});
});
if(typeof scheduleGetDay==='function'&&typeof mondayIndex==='function'){
var slots=scheduleGetDay(mondayIndex(s)),want=0,got=0;
slots.forEach(function(sl){
var eff=(typeof slotEff==='function')?slotEff(sl):sl;
var a=s+rhHM2(eff.start)*60000,b=s+rhHM2(eff.end)*60000;
if(b>Math.min(now,e))return;
var parts=(typeof slotActivityParts==='function')?slotActivityParts(sl):{type:'fixed',id:''};
want+=(b-a)/60000;got+=rhLoggedAt(parts.type,parts.id,a,b);
});
if(want>0)checks.push({label:'Θέσεις ημέρας',ok:got>=want*0.9-0.5,detail:fmtHM(got)+' / '+fmtHM(want)});
}
var target=state.courses.filter(function(c){return c.active&&c.hours>0;}).reduce(function(a,c){return a+c.hours*60;},0);
if(target>0){
var from=s-6*86400000,study=0;
state.courses.forEach(function(c){if(c.active&&c.hours>0)study+=totalMin('course',c.id,from,e);});
var first=state.logs.length?state.logs.reduce(function(a,l){return Math.min(a,l.start);},now):now;
var span=Math.max(1,Math.min(7,Math.floor((e-Math.max(first,from))/86400000)+1));
var want2=target*span/7;
checks.push({label:'Μελέτη '+span+' ημερών',ok:study>=want2*0.9-0.5,detail:fmtHM(study)+' / '+fmtHM(want2)});
}
var sl=(state.sleep&&state.sleep.hours)?(state.sleep.hours[getDailyPlanKey(s)]||0):0;
if(sl>0){var tg=state.settings.sleepHours*60;checks.push({label:'Ύπνος',ok:sl*60>=tg*0.85,detail:fmtHM(sl*60)+' / '+fmtHM(tg)});}
var pass=checks.filter(function(c){return c.ok;}).length;
return {empty:checks.length===0,checks:checks,score:checks.length?pass/checks.length*100:0,ok:checks.length>0&&pass===checks.length,logged:logged};
}
function dayAuditCardHTML(){
var a=dayAudit(Date.now());
var h='<div class="card"><h3>Έλεγχος σημερινής ημέρας</h3>';
if(a.empty)return h+'<p class="note">Καμία υποχρέωση για σήμερα ή καμία καταγραφή ακόμα. Η ημέρα δεν μετράει στο Compliance.</p></div>';
h+='<div class="stack" style="margin-top:10px">';
a.checks.forEach(function(c){
h+='<div class="list-row"><div class="list-left"><strong>'+esc(c.label)+'</strong><span class="muted" style="font-size:.74rem">'+esc(c.detail)+'</span></div><span class="pill '+(c.ok?'success':'danger')+'">'+(c.ok?'Τηρήθηκε':'Όχι')+'</span></div>';
});
h+='</div><div class="plan-row" style="margin-top:10px"><span>Σκορ ημέρας</span><strong class="'+(a.ok?'text-success':'text-warn')+'">'+Math.round(a.score)+'%</strong></div>';
h+='<p class="note">Τα όρια και οι θέσεις κρίνονται στη ημέρα. Η μελέτη κρίνεται σε κυλιόμενο επταήμερο, όχι ως ημερήσιο μερίδιο — δεν απαιτείται διάβασμα κάθε μέρα για να περάσει η ημέρα.</p></div>';
return h;
}

/* ---------- ΤΡΙΑ ΑΛΗΘΗ ΝΟΥΜΕΡΑ ---------- */
function rhTodayNums(){
var s=startOfDay(),e=startOfNextDay();
var awake=(typeof todayAwakeMin==='function')?todayAwakeMin():(1440-state.settings.sleepHours*60);
var logged=allTotalMin(s,e),planned=0;
if(typeof scheduleGetDay==='function'&&typeof mondayIndex==='function'){
scheduleGetDay(mondayIndex()).forEach(function(sl){
var eff=(typeof slotEff==='function')?slotEff(sl):sl;
planned+=Math.max(0,rhHM2(eff.end)-rhHM2(eff.start));
});
}
return {awake:awake,planned:planned,logged:logged,free:awake-logged};
}

/* ---------- ΕΦΙΚΤΟΤΗΤΑ ΕΞΕΤΑΣΤΙΚΗΣ ---------- */
function rhFeasibility(){
var awake=(typeof todayAwakeMin==='function')?todayAwakeMin():(1440-state.settings.sleepHours*60);
var courses=state.courses.filter(function(c){return c.active&&c.hours>0;});
var need=courses.reduce(function(a,c){return a+c.hours*60/7;},0);
var slots=(state.schedule&&state.schedule.slots)||[];
var fixedDaily,src;
if(slots.length){
var tot=0;
slots.forEach(function(s){if(String(s.activityId||'').indexOf('fixed:')===0)tot+=Math.max(0,rhHM2(s.end)-rhHM2(s.start));});
fixedDaily=tot/7;src='από τις θέσεις σου';
}else{
fixedDaily=FIXED_DEFS.reduce(function(a,d){return a+(d.weekly||0)/7;},0);src='εκτίμηση από τα εβδομαδιαία όρια';
}
return {awake:awake,need:need,fixed:fixedDaily,src:src,free:awake-fixedDaily,ok:need<=awake-fixedDaily,courses:courses};
}
function rhFeasCardHTML(){
var f=rhFeasibility();
if(!f.courses.length)return '';
var h='<div class="card"><h3>Βγαίνει η εξεταστική;</h3>'
+'<div class="rh-fs-row"><div><b>Διαθέσιμο για μελέτη</b><small>'+fmtHM(f.awake)+' ξύπνιος μείον '+fmtHM(f.fixed)+' σταθερές ('+f.src+')</small></div><strong>'+fmtHM(f.free)+'</strong></div>'
+'<div class="rh-fs-row"><div><b>Απαιτούμενη μελέτη</b><small>Άθροισμα εβδομαδιαίων στόχων διά 7</small></div><strong>'+fmtHM(f.need)+'</strong></div>'
+'<div class="rh-fs-row"><div><b>'+(f.ok?'Βγαίνει':'Δεν βγαίνει')+'</b><small>'+(f.ok?'Περισσεύουν '+fmtHM(f.free-f.need)+' την ημέρα.':'Λείπουν '+fmtHM(f.need-f.free)+' την ημέρα. Κόψε στόχο ή σταθερές, αλλιώς θα το ανακαλύψεις την τελευταία εβδομάδα.')+'</small></div><span class="pill '+(f.ok?'success':'danger')+'">'+(f.ok?'Εφικτό':'Έλλειμμα')+'</span></div>';
h+='<div class="rh-tl-label" style="margin-top:12px">Ανά μάθημα</div>';
f.courses.forEach(function(c){
var per=c.hours*60/7,ex='';
if(c.examDate){
var dd=Math.round((startOfDay(new Date(c.examDate+'T12:00:00').getTime())-startOfDay())/86400000);
if(dd>=0)ex=dd+' ημέρες έως την εξέταση';else ex='η εξέταση πέρασε';
}
h+='<div class="rh-fs-row"><div><b style="color:'+c.color+'">'+esc(c.name)+'</b><small>'+(ex||'χωρίς ημερομηνία εξέτασης')+'</small></div><strong>'+fmtHM(per)+'/ημέρα</strong></div>';
});
return h+'</div>';
}

/* ---------- ΧΕΙΡΟΚΙΝΗΤΗ ΚΑΤΑΓΡΑΦΗ ---------- */
function rhAddLog(){
var opts='<optgroup label="Μαθήματα">'+state.courses.filter(function(c){return c.active;}).map(function(c){return '<option value="course:'+c.id+'">'+esc(c.name)+'</option>';}).join('')+'</optgroup>'
+'<optgroup label="Δραστηριότητες">'+FIXED_DEFS.map(function(d){return '<option value="fixed:'+d.id+'">'+esc(d.name)+'</option>';}).join('')+'</optgroup>';
var now=new Date(),pad=function(n){return (n<10?'0':'')+n;};
var endT=pad(now.getHours())+':'+pad(now.getMinutes());
var st=new Date(now.getTime()-3600000);
var startT=pad(st.getHours())+':'+pad(st.getMinutes());
var body='<div class="field"><label>Τι έκανες</label><select id="alAct">'+opts+'</select></div>'
+'<div class="field"><label>Ημερομηνία</label><input type="date" id="alDate" value="'+getDailyPlanKey()+'"></div>'
+'<div class="field" style="display:flex;gap:8px"><div style="flex:1"><label>Από</label><input type="time" id="alStart" value="'+startT+'"></div>'
+'<div style="flex:1"><label>Έως</label><input type="time" id="alEnd" value="'+endT+'"></div></div>'
+'<p class="note">Για δουλειά που ξέχασες να καταγράψεις. Αν η λήξη είναι πριν την έναρξη, περνάει στα μεσάνυχτα της επόμενης ημέρας.</p>'
+'<div id="alErr" class="form-error"></div>';
openModal({title:'Νέα καταγραφή',body:body,buttons:[{text:'Άκυρο',class:'btn-ghost'},{text:'Καταχώρηση',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet'),err=sh.querySelector('#alErr');
var v=sh.querySelector('#alAct').value,dv=sh.querySelector('#alDate').value;
var sv=sh.querySelector('#alStart').value,ev=sh.querySelector('#alEnd').value;
if(!v||!dv||!sv||!ev){err.textContent='Συμπλήρωσε όλα τα πεδία.';err.classList.add('show');return false;}
var base=startOfDay(new Date(dv+'T12:00:00').getTime());
if(!isFinite(base)){err.textContent='Λάθος ημερομηνία.';err.classList.add('show');return false;}
var a=base+rhHM2(sv)*60000,b=base+rhHM2(ev)*60000;
if(b<=a)b+=86400000;
var mins=(b-a)/60000;
if(mins<1||mins>960){err.textContent='Διάρκεια εκτός ορίων (1 λεπτό έως 16 ώρες).';err.classList.add('show');return false;}
if(b>Date.now()+60000){err.textContent='Δεν γίνεται καταγραφή στο μέλλον.';err.classList.add('show');return false;}
var p=v.split(':'),type=p[0],id=p.slice(1).join(':');
addLogSplit(type,id,a,b);
saveState();closeModal();render();showToast('Καταγράφηκε '+fmtHM(mins)+'.');
}}]});
}

/* ---------- FEEDBACK & DEV NOTES ---------- */
var RH_DEV_SEED=[
{t:'Σύνδεση διαλειμμάτων Pomodoro με Ευεξία',d:'Τα διαλείμματα του pomodoro να μετράνε ως διάλειμμα ματιών και σηκώματος. Τώρα ο μετρητής μηδενίζει σε κάθε κύκλο και με 25/5 η ευεξία δεν χτυπάει ποτέ.',done:false},
{t:'Ενιαίο πέρασμα render',d:'Κατάργηση των mounts που σβήνουν κάρτες μετά το render. Μία δηλωμένη λίστα καρτών, ένα πέρασμα.',done:false},
{t:'Θέματα ως μεταβλητές',d:'Δύο βασικά σχήματα και accent ως μεταβλητή, αντί για επτά πλήρη σετ overrides που σπάνε σε κάθε νέο στοιχείο.',done:false}
];
function rhNotesInit(){
if(!Array.isArray(state.devNotes))state.devNotes=RH_DEV_SEED.map(function(x){return {t:x.t,d:x.d,done:x.done,ts:Date.now()};});
if(!Array.isArray(state.feedback))state.feedback=[];
if(typeof state.feedbackDraft!=='string')state.feedbackDraft='';
if(!state.feedbackKind)state.feedbackKind='Ιδέα';
}
function rhDnAdd(){
var el=document.getElementById('rhDnInput');if(!el)return;
var v=(el.value||'').trim();if(!v){showToast('Γράψε κάτι πρώτα.');return;}
state.devNotes.unshift({t:v,d:'',done:false,ts:Date.now()});
el.value='';saveState();rhNotesRefresh();showToast('Προστέθηκε.');
}
function rhDnToggle(i){if(!state.devNotes[i])return;state.devNotes[i].done=!state.devNotes[i].done;saveState();rhNotesRefresh();}
function rhDnDel(i){if(!state.devNotes[i])return;state.devNotes.splice(i,1);saveState();rhNotesRefresh();}
function rhDnEdit(i){
var n=state.devNotes[i];if(!n)return;
var t=prompt('Τίτλος:',n.t);if(t===null)return;
var d=prompt('Περιγραφή:',n.d||'');if(d===null)return;
n.t=t.trim()||n.t;n.d=d.trim();saveState();rhNotesRefresh();
}
function rhFbAdd(){
var ta=document.getElementById('rhFbText'),sel=document.getElementById('rhFbKind');
if(!ta)return;
var v=(ta.value||'').trim();
if(v.length<3){showToast('Γράψε δυο λόγια παραπάνω.');return;}
state.feedback.unshift({kind:sel?sel.value:'Ιδέα',text:v,ts:Date.now(),ver:(typeof APP_VERSION!=='undefined'?APP_VERSION:'')});
state.feedbackDraft='';ta.value='';saveState();rhNotesRefresh();showToast('Αποθηκεύτηκε τοπικά.');
}
function rhFbDel(i){if(!state.feedback[i])return;state.feedback.splice(i,1);saveState();rhNotesRefresh();}
function rhNotesExport(){
try{
var blob=new Blob([JSON.stringify({app:'Ρυθμός',version:(typeof APP_VERSION!=='undefined'?APP_VERSION:''),exported:new Date().toISOString(),devNotes:state.devNotes,feedback:state.feedback},null,2)],{type:'application/json'});
var u=URL.createObjectURL(blob),a=document.createElement('a');
a.href=u;a.download='rhythmos-notes-'+getDailyPlanKey()+'.json';
document.body.appendChild(a);a.click();a.remove();
setTimeout(function(){URL.revokeObjectURL(u);},2500);
showToast('Εξαγωγή σημειώσεων.');
}catch(e){showToast('Αποτυχία εξαγωγής.');}
}
function rhNotesCardHTML(){
rhNotesInit();
var h='<div class="card"><h3>Feedback</h3>'
+'<div class="field"><label>Είδος</label><select id="rhFbKind" onchange="state.feedbackKind=this.value;saveState();">'
+['Ιδέα','Σφάλμα','Βελτίωση'].map(function(k){return '<option'+(state.feedbackKind===k?' selected':'')+'>'+k+'</option>';}).join('')+'</select></div>'
+'<div class="field"><label>Τι σκέφτεσαι</label><textarea id="rhFbText" rows="3" placeholder="Περιγραφή, βήματα αναπαραγωγής, τι περίμενες…" oninput="state.feedbackDraft=this.value;">'+esc(state.feedbackDraft)+'</textarea></div>'
+'<div class="actions"><button class="btn btn-primary" onclick="rhFbAdd()">Αποθήκευση</button><button class="btn btn-ghost" onclick="rhNotesExport()">Εξαγωγή όλων</button></div>'
+'<p class="rh-mini">Δεν αποστέλλεται πουθενά. Μένει στη συσκευή μέχρι να συνδεθεί αποστολή, και φεύγει μαζί με το backup.</p>';
if(state.feedback.length){
h+='<div style="margin-top:10px">';
state.feedback.forEach(function(f,i){
h+='<div class="rh-fb"><div class="meta"><span class="pill info">'+esc(f.kind)+'</span><span>'+new Date(f.ts).toLocaleDateString('el-GR')+(f.ver?' · v'+esc(f.ver):'')+'</span>'
+'<button class="btn btn-ghost-danger" style="margin-left:auto;padding:3px 8px;font-size:.68rem" onclick="rhFbDel('+i+')">✕</button></div><p>'+esc(f.text)+'</p></div>';
});
h+='</div>';
}
h+='</div>';
h+='<div class="card"><h3>Dev notes</h3>';
if(!state.devNotes.length)h+='<p class="note">Καμία σημείωση.</p>';
state.devNotes.forEach(function(n,i){
h+='<div class="rh-dn'+(n.done?' done':'')+'"><input type="checkbox"'+(n.done?' checked':'')+' onchange="rhDnToggle('+i+')">'
+'<div class="txt" onclick="rhDnEdit('+i+')"><b>'+esc(n.t)+'</b>'+(n.d?'<small>'+esc(n.d)+'</small>':'')+'</div>'
+'<button onclick="rhDnDel('+i+')" aria-label="Διαγραφή">✕</button></div>';
});
h+='<div class="rh-add"><input id="rhDnInput" placeholder="Νέα σημείωση…" onkeydown="if(event.key===\'Enter\')rhDnAdd()"><button class="btn btn-ghost" onclick="rhDnAdd()">+</button></div>'
+'<p class="rh-mini">Πάτα το κείμενο για επεξεργασία. Το τικ σημαίνει «έκλεισε», δεν το σβήνει.</p></div>';
return h;
}
function rhNotesRefresh(){
var w=document.getElementById('rh-notes-wrap');
if(w)w.innerHTML=rhNotesCardHTML();
}

/* ---------- ΠΕΤΑΛΟΥΔΕΣ: ΟΧΙ ΣΤΟ ΠΑΡΑΣΚΗΝIO, ΟΧΙ ΣΤΟ FOCUS ---------- */
function rhBfAllowed(){
if(document.hidden)return false;
var fo=document.getElementById('focusOverlay');
if(fo&&!fo.classList.contains('hidden'))return false;
return true;
}
function rhBfGate(){
if(typeof BF_FLY==='undefined'||!BF_FLY.on)return;
var want=rhBfAllowed();
if(!want&&BF_FLY.raf){cancelAnimationFrame(BF_FLY.raf);BF_FLY.raf=0;}
else if(want&&!BF_FLY.raf&&typeof bfStep==='function'){BF_FLY.last=0;BF_FLY.raf=requestAnimationFrame(bfStep);}
}

/* ---------- DOM PASS ---------- */
function rhPass2(){
var main=document.querySelector('main');if(!main)return;
var act=document.querySelector('.nav-btn.active'),label=act?act.textContent:'';
if(label.indexOf('Ρυθμίσεις')>=0){
Array.prototype.slice.call(main.querySelectorAll('.card')).forEach(function(c){
var h=c.querySelector('h3');
if(h&&h.textContent.indexOf('Πλάνο 24')>=0)c.remove();
});
if(!document.getElementById('rh-notes-wrap')){
var t=document.createElement('div');t.className='section-title';t.textContent='Feedback & Dev notes';
var w=document.createElement('div');w.id='rh-notes-wrap';w.innerHTML=rhNotesCardHTML();
main.appendChild(t);main.appendChild(w);
}
}
if(label.indexOf('Ημέρα')>=0){
if(!document.getElementById('rhAddLogBtn')){
var csv=null;
Array.prototype.slice.call(main.querySelectorAll('button')).forEach(function(b){
if((b.getAttribute('onclick')||'').indexOf('rhExportCSV')>=0)csv=b;
});
if(csv&&csv.parentNode){
var b2=document.createElement('button');
b2.id='rhAddLogBtn';b2.className='btn btn-primary';b2.textContent='+ Καταγραφή';
b2.onclick=rhAddLog;
csv.parentNode.insertBefore(b2,csv);
}
}
}
if(label.indexOf('Ανάλυση')>=0){
Array.prototype.slice.call(main.querySelectorAll('.card')).forEach(function(c){
var h=c.querySelector('h3');
if(h&&(h.textContent.indexOf('Εβδομαδιαίο πλάνο')>=0||h.textContent.indexOf('Πλάνο 24')>=0))c.remove();
});
if(!document.getElementById('rh-feas-card')){
var f=rhFeasCardHTML();
if(f){var w2=document.createElement('div');w2.id='rh-feas-card';w2.innerHTML=f;
var hc=document.getElementById('rh-hour-card');
if(hc&&hc.nextSibling)main.insertBefore(w2,hc.nextSibling);else main.appendChild(w2);}
}
}
rhBfGate();
}
rhNotesInit();
rhSleepNorm();
saveState();
if(!window.__rhV5){
window.__rhV5=true;
var fo=document.getElementById('focusOverlay');
if(fo&&typeof MutationObserver==='function')new MutationObserver(rhBfGate).observe(fo,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',rhBfGate);
}
rhPass2();
/* ===== ΤΕΛΟΣ ΡΥΘΜΟΥ v5 ===== */
