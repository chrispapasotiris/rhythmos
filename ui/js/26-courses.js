/* ===== ΜΑΘΗΜΑΤΑ v1: ΚΑΤΗΓΟΡΙΑ ΜΕΛΕΤΗΣ + ΕΜΒΟΛΙΜΕΣ + ΜΗΝΙΑΙΑ CRUD ===== */
(function(){
if(!ACT_CATS.some(function(c){return c.id==='study';})){
ACT_CATS.splice(1,0,{id:'study',name:'Μαθήματα',color:'#4f46e5',color2:'#7c3aed'});
}
})();
var RH_SEED_IDS=['osy','qm1','mech1','comp','elec','makeup1','makeup2'];
function rhCourseLogged(id){
var t=0;state.logs.forEach(function(l){if(l.type==='course'&&l.id===id)t+=(l.dur||0);});
return t;
}
function mergeCourses(saved){
var arr=Array.isArray(saved)?saved:[];
return arr.map(function(c){
return Object.assign({hours:0,totalHours:0,off:[],type:'core',active:false,color:'#6366f1',color2:'#8b5cf6',short:(c.name||'Μ').charAt(0)},c,{off:[]});
});
}
function rhStudyInit(){
if(typeof state.settings.showMakeup==='undefined')state.settings.showMakeup=true;
if(!state.__studyMigrated){
state.__studyMigrated=true;
var keep=[];
state.courses.forEach(function(c){
if(RH_SEED_IDS.indexOf(c.id)>=0&&rhCourseLogged(c.id)<=0.01)return;
keep.push(c);
});
state.courses=keep;
saveState();
}
state.courses.forEach(function(c){
if(typeof c.totalHours==='undefined')c.totalHours=0;
if(!c.short)c.short=(c.name||'Μ').charAt(0);
if(!Array.isArray(c.off))c.off=[];
});
}
function rhMakeupAdd(){
var n=state.courses.filter(function(c){return c.type==='makeup';}).length+1;
var id='mk'+Date.now();
state.courses.push({id:id,name:'Εμβόλιμη θέση '+n,short:'Ε'+n,hours:0,totalHours:0,off:[],type:'makeup',active:false,color:'#0ea5e9',color2:'#0284c7',examDate:''});
saveState();render();rhStudyEditor(id);
}
function rhMakeupTrim(){
var mk=state.courses.filter(function(c){return c.type==='makeup';});
for(var i=mk.length-1;i>=0;i--){
if(rhCourseLogged(mk[i].id)<=0.01){
state.courses=state.courses.filter(function(c){return c.id!==mk[i].id;});
saveState();render();showToast('Αφαιρέθηκε κενή εμβόλιμη.');return;
}
}
showToast('Όλες οι εμβόλιμες έχουν καταγραφές.');
}
function rhToggleMakeup(){
state.settings.showMakeup=!state.settings.showMakeup;
saveState();render();
}
function rhCourseDel(id){
var c=state.courses.find(function(x){return x.id===id;});if(!c)return;
var mins=rhCourseLogged(id);
confirmModal('Διαγραφή','«'+c.name+'»'+(mins>0.01?' και '+fmtHM(mins)+' καταγραφές':'')+'. Οριστικό.',function(){
if(state.active&&state.active.type==='course'&&state.active.id===id)endSession(true);
state.courses=state.courses.filter(function(x){return x.id!==id;});
state.logs=state.logs.filter(function(l){return !(l.type==='course'&&l.id===id);});
if(state.schedule&&state.schedule.slots)state.schedule.slots=state.schedule.slots.filter(function(s){return s.activityId!=='course:'+id;});
saveState();closeModal();render();showToast('Διαγράφηκε.');
},'Διαγραφή');
}
function rhStudyCard(c,i){
var info=courseInfo(c);
var isActive=state.active&&state.active.type==='course'&&state.active.id===c.id;
var other=state.active&&!isActive;
var wk=info.targetMin||0;
var wp=wk?clamp(info.weekMin/wk*100,0,100):0;
var tot=(c.totalHours||0)*60;
var done=totalMin('course',c.id,state.semesterStart||0,Date.now()+86400000);
var tp=tot?clamp(done/tot*100,0,100):0;
var ex='—',exSub='χωρίς ημερομηνία';
if(c.examDate){
var dd=Math.round((startOfDay(new Date(c.examDate+'T12:00:00').getTime())-startOfDay())/86400000);
if(dd>=0){ex=dd+' ημ.';exSub='έως την εξέταση';}else{ex='Πέρασε';exSub='η εξέταση';}
}
var sc='info',st='Εντός';
if(!c.active){sc='info';st='Ανενεργό';}
else if(wk&&info.weekMin>=wk-0.5){sc='success';st='Στόχος';}
else if(wp>=80){sc='warn';st='Οριακά';}
else if(c.examDate&&ex!=='Πέρασε'&&parseInt(ex,10)<=7){sc='danger';st='Κοντά εξέταση';}
var btn;
if(isActive)btn='<button class="btn btn-stop" onclick="stopActive()">Διακοπή</button>';
else if(other)btn='<button class="btn btn-primary" disabled>Τρέχει άλλο</button>';
else if(!c.active)btn='<button class="btn btn-primary" disabled>Ανενεργό</button>';
else btn='<button class="btn btn-primary" onclick="startCourse(\''+c.id+'\')">Έναρξη</button>';
return '<article class="card activity '+(isActive?'running':'')+'" style="--accent:'+c.color+';--accent2:'+(c.color2||c.color)+';animation-delay:'+(i*0.03)+'s">'
+'<div class="activity-head"><div class="icon">'+esc(c.short||c.name.charAt(0))+'</div>'
+'<div class="activity-title"><h3>'+esc(c.name)+'</h3><p class="muted">'+(c.type==='makeup'?'Εμβόλιμη · ':'')+(wk?fmtHM(wk)+' / εβδομάδα':'χωρίς εβδομαδιαίο στόχο')+'</p></div>'
+'<span class="pill '+sc+'">'+st+'</span></div>'
+'<div class="metrics">'
+'<div class="metric"><span>Εβδομάδα</span><strong>'+(wk?fmtHM(Math.max(0,wk-info.weekMin)):'—')+'</strong><div class="progress"><span style="width:'+wp+'%"></span></div><small>'+fmtHM(info.weekMin)+(wk?' / '+fmtHM(wk):'')+'</small></div>'
+'<div class="metric"><span>Συνολικός στόχος</span><strong>'+(tot?fmtHM(Math.max(0,tot-done)):'—')+'</strong><div class="progress '+(tot&&done>=tot?'':'')+'"><span style="width:'+tp+'%"></span></div><small>'+fmtHM(done)+(tot?' / '+fmtHM(tot)+' · '+Math.round(tp)+'%':' · χωρίς στόχο')+'</small></div>'
+'<div class="metric"><span>Εξέταση</span><strong>'+ex+'</strong><small>'+exSub+'</small></div>'
+'</div>'
+'<div class="actions">'+RH_GRIP+btn
+'<button class="btn btn-ghost" onclick="rhStudyEditor(\''+c.id+'\')">✎</button>'
+'<button class="btn btn-ghost-danger" onclick="rhCourseDel(\''+c.id+'\')">✕</button>'
+'</div></article>';
}
function renderActivities(){
+'<button class="btn btn-ghost" onclick="rhStudyEditor(null)">+ Νέο μάθημα</button></div>';
if(!FIXED_DEFS.length&&!state.courses.length){
html+='<div class="rh-empty">Καμία δραστηριότητα ακόμα. Φτιάξε μία και διάλεξε κατηγορία — τα μαθήματα πάνε στην κατηγορία «Μαθήματα».</div>';
}
ACT_CATS.forEach(function(cat){
if(cat.id==='study')return;
var list=FIXED_DEFS.filter(function(d){return (d.categoryId||'organize')===cat.id;});
if(!list.length)return;
html+='<div class="section-title" style="color:'+cat.color+'">'+cat.name+' <span class="muted" style="font-size:.78rem">· '+list.length+'</span></div>';
html+=list.slice().sort(rhOrdCmp).map(function(d,i){return fixedCard(d,i);}).join('');
});
var core=state.courses.filter(function(c){return c.type!=='makeup';});
var mk=state.courses.filter(function(c){return c.type==='makeup';});
html+='<div class="rh-study-head"><span class="t" style="color:#4f46e5">Μαθήματα · '+core.length+'</span>'
+'<div class="ops"><button class="rh-icon-btn" onclick="rhStudyEditor(null)" aria-label="Νέο μάθημα">+</button></div></div>';
if(!core.length)html+='<div class="rh-empty">Δεν έχεις ορίσει μαθήματα. Πάτα + και όρισε εβδομαδιαίο και συνολικό στόχο.</div>';
else html+=core.slice().sort(rhOrdCmp).map(function(c,i){return rhStudyCard(c,i);}).join('');
html+='<div class="rh-study-head"><span class="t" style="color:#0ea5e9">Εμβόλιμες · '+mk.length+'</span>'
+'<div class="ops"><button class="rh-icon-btn" onclick="rhMakeupTrim()" aria-label="Αφαίρεση κενής">−</button>'
+'<button class="rh-icon-btn" onclick="rhMakeupAdd()" aria-label="Προσθήκη">+</button></div></div>';
html+='<div class="rh-mk-bar"><div><strong>Εμφάνιση εμβόλιμων</strong><small>Δύο θέσεις από προεπιλογή. Πρόσθεσε όσες χρειάζεσαι.</small></div>'
+'<button class="switch '+(state.settings.showMakeup?'on':'')+'" onclick="rhToggleMakeup()"></button></div>';
if(state.settings.showMakeup){
if(!mk.length)html+='<div class="rh-empty">Καμία εμβόλιμη θέση. Πάτα + για να προσθέσεις.</div>';
else html+=mk.slice().sort(rhOrdCmp).map(function(c,i){return rhStudyCard(c,i);}).join('');
}
html+='<div class="rh-study-head"><span class="t" style="color:#f59e0b">Μηνιαίες επιλογές</span>'
+'<div class="ops"><button class="rh-icon-btn" onclick="rhMonthlyEditor(null)" aria-label="Νέα μηνιαία">+</button></div></div>';
html+='<div class="card" id="rh-monthly-card">'+rhMonthlyInner()+'</div>';
return html;
}
function rhMonthlyInner(){
ensureMonth();
var h='';
if(!MONTHLY_DEFS.length)h+='<div class="rh-empty">Καμία μηνιαία επιλογή. Πάτα + για να ορίσεις π.χ. έξοδο ή σινεμά.</div>';
MONTHLY_DEFS.forEach(function(m){
var on=!!state.monthly.items[m.id];
h+='<div class="setting-row"><div><strong>'+esc(m.name)+'</strong><span class="muted">'+fmtHM((m.hours||0)*60)+'</span></div>'
+'<div style="display:flex;align-items:center;gap:6px">'
+'<button class="rh-icon-btn" onclick="rhMonthlyEditor(\''+m.id+'\')" aria-label="Επεξεργασία">✎</button>'
+'<button class="rh-icon-btn" onclick="rhMonthlyDel(\''+m.id+'\')" aria-label="Διαγραφή">✕</button>'
+'<button class="switch '+(on?'on':'')+'" onclick="toggleMonthly(\''+m.id+'\')"></button></div></div>';
});
var free=(typeof monthlyFreeMin==='function')?monthlyFreeMin():0;
h+='<div class="summary-grid" style="margin-top:10px"><div class="stat-box"><span>Επιλεγμένα</span><strong>'+fmtHM(selectedMonthlyMin())+'</strong></div>'
+'<div class="stat-box"><span>Διαθέσιμο μήνα</span><strong class="'+(free<0?'text-danger':'text-success')+'">'+fmtHM(free)+'</strong></div></div>';
return h;
}
function rhMonthlyEditor(id){
var m=id?MONTHLY_DEFS.find(function(x){return x.id===id;}):null;
var d=m||{name:'',hours:3};
var body='<div class="field"><label>Όνομα</label><input id="mName" value="'+esc(d.name)+'" placeholder="π.χ. Έξοδος, Σινεμά, Ταξίδι"></div>'
+'<div class="field"><label>Ώρες</label><input id="mHours" type="number" min="0.5" max="200" step="0.5" value="'+(d.hours||3)+'"></div>'
+'<div id="mErr" class="form-error"></div>';
openModal({title:m?'Επεξεργασία μηνιαίας':'Νέα μηνιαία επιλογή',body:body,buttons:[
{text:'Άκυρο',class:'btn-ghost'},
{text:'Αποθήκευση',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet'),err=sh.querySelector('#mErr');
var nm=sh.querySelector('#mName').value.trim();
var hr=parseFloat(sh.querySelector('#mHours').value)||0;
if(!nm){err.textContent='Δώσε όνομα.';err.classList.add('show');return false;}
if(hr<=0){err.textContent='Βάλε θετικό αριθμό ωρών.';err.classList.add('show');return false;}
if(m){m.name=nm;m.hours=hr;}
else{MONTHLY_DEFS.push({id:'mo_'+Date.now(),name:nm,hours:hr});}
saveState();closeModal();render();showToast('Αποθηκεύτηκε.');
}}]});
}
function rhMonthlyDel(id){
var m=MONTHLY_DEFS.find(function(x){return x.id===id;});if(!m)return;
confirmModal('Διαγραφή','«'+m.name+'»; Οριστικό.',function(){
var i=MONTHLY_DEFS.indexOf(m);
if(i>=0)MONTHLY_DEFS.splice(i,1);
if(state.monthly&&state.monthly.items)delete state.monthly.items[id];
saveState();closeModal();render();showToast('Διαγράφηκε.');
},'Διαγραφή');
}
function openFixedEditor(id){
var def=id?FIXED_DEFS.find(function(x){return x.id===id;}):null;
var d=def||{name:'',short:'',color:'#6366f1',color2:'#8b5cf6',daily:60,weekly:420,target:0,hard:false,timeRange:[8,22],desc:'',categoryId:'',healthAware:false};
var hard=!!d.hard,hw=!!d.healthAware,cat=d.categoryId||'';
var catOpts='<option value="">Αυτόματο από το όνομα</option>'+ACT_CATS.map(function(c){return '<option value="'+c.id+'"'+(cat===c.id?' selected':'')+'>'+c.name+'</option>';}).join('');
var body='<div class="field"><label>Όνομα</label><input id="fName" value="'+esc(d.name)+'"></div>'
+'<div class="field"><label>Κατηγορία</label><select id="fCat">'+catOpts+'</select></div>'
+'<div class="rh-two"><div class="field"><label>Σύντομο</label><input id="fShort" maxlength="2" value="'+esc(d.short)+'"></div>'
+'<div class="field"><label>Χρώμα</label><input id="fColor" type="color" value="'+d.color+'" style="width:100%;padding:4px;height:42px;background:'+d.color+'"></div></div>'
+'<div class="field"><label>Περιγραφή</label><input id="fDesc" value="'+esc(d.desc||'')+'"></div>'
+'<div class="rh-two"><div class="field"><label>Ημερήσιο όριο (λεπτά)</label><input id="fDaily" type="number" min="5" max="1440" step="5" value="'+d.daily+'"></div>'
+'<div class="field"><label>Εβδομαδιαίο όριο (λεπτά)</label><input id="fWeekly" type="number" min="5" max="10080" step="5" value="'+d.weekly+'"></div></div>'
+'<div class="field"><label>Στόχος φορές / εβδομάδα (0 = χωρίς)</label><input id="fTarget" type="number" min="0" max="21" step="1" value="'+(d.target||0)+'"></div>'
+'<div class="rh-two"><div class="field"><label>Ώρες από</label><input id="fFrom" type="number" min="0" max="24" step="1" value="'+d.timeRange[0]+'"></div>'
+'<div class="field"><label>Ώρες έως</label><input id="fTo" type="number" min="0" max="24" step="1" value="'+d.timeRange[1]+'"></div></div>'
+'<div class="setting-row"><div><strong>Σκληρό όριο</strong><span class="muted">Διακοπή καταγραφής στο όριο.</span></div><button id="fHardBtn" type="button" class="switch '+(hard?'on':'')+'"></button></div>'
+'<div class="setting-row"><div><strong>Ευεξία</strong><span class="muted">Ειδοποιήσεις ματιών και σηκώματος.</span></div><button id="fHealthBtn" type="button" class="switch '+(hw?'on':'')+'"></button></div>'
+'<div id="formError" class="form-error"></div>';
openModal({title:def?'Επεξεργασία δραστηριότητας':'Νέα δραστηριότητα',body:body,buttons:[
{text:'Άκυρο',class:'btn-ghost'},
{text:'Αποθήκευση',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet'),err=sh.querySelector('#formError');
var name=sh.querySelector('#fName').value.trim();
if(!name){err.textContent='Δώσε όνομα.';err.classList.add('show');return false;}
var daily=clamp(parseInt(sh.querySelector('#fDaily').value)||60,5,1440);
var weekly=clamp(parseInt(sh.querySelector('#fWeekly').value)||daily,5,10080);
var target=clamp(parseInt(sh.querySelector('#fTarget').value)||0,0,21);
var from=clamp(parseInt(sh.querySelector('#fFrom').value)||0,0,24);
var to=clamp(parseInt(sh.querySelector('#fTo').value)||24,0,24);if(to<=from)to=Math.min(24,from+1);
if(weekly<daily){err.textContent='Το εβδομαδιαίο όριο δεν γίνεται μικρότερο από το ημερήσιο.';err.classList.add('show');return false;}
var chosen=sh.querySelector('#fCat').value||catGuess(name);
var col=sh.querySelector('#fColor').value;
var data={name:name,short:(sh.querySelector('#fShort').value.trim()||name.charAt(0)),desc:sh.querySelector('#fDesc').value.trim(),color:col,color2:col,daily:daily,weekly:weekly,target:target,hard:hard,healthAware:hw,categoryId:chosen,timeRange:[from,to]};
if(def){Object.assign(def,data);}
else{FIXED_DEFS.push(Object.assign({id:'act_'+Date.now(),restorative:false,milestones:null},data));}
saveState();closeModal();render();showToast('Αποθηκεύτηκε.');
}}],onMount:function(sh){
var hb=sh.querySelector('#fHardBtn');hb.onclick=function(){hard=!hard;hb.classList.toggle('on',hard);};
var hwb=sh.querySelector('#fHealthBtn');hwb.onclick=function(){hw=!hw;hwb.classList.toggle('on',hw);};
sh.querySelector('#fCat').onchange=function(){
if(this.value!=='study')return;
var nm=sh.querySelector('#fName').value.trim();
closeModal();
setTimeout(function(){rhStudyEditor(null,{name:nm});},260);
};
}});
}
rhStudyInit();

/* ===== ΤΕΛΟΣ ΜΑΘΗΜΑΤΩΝ v1 ===== */
