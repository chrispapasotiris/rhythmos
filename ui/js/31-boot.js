/* ===== ΚΑΘΑΡΗ ΕΚΚΙΝΗΣΗ v2 + ONBOARDING FIX ===== */
function rhUserMade(id){
var s=String(id||'');
return /^act_\d/.test(s)||/^crs_\d/.test(s)||/^mk\d{10,}$/.test(s)||/^mo_\d/.test(s);
}
function rhIsVirgin(){
if(state.__rhCleanV2)return false;
if(Array.isArray(state.logs)&&state.logs.length>0)return false;
if(Array.isArray(state.feedback)&&state.feedback.length>0)return false;
if(state.schedule&&state.schedule.slots&&state.schedule.slots.length>0)return false;
if(FIXED_DEFS.some(function(d){return rhUserMade(d.id);}))return false;
if(state.courses.some(function(c){return rhUserMade(c.id);}))return false;
if(Array.isArray(state.devNotes)&&state.devNotes.some(function(n){return n&&n.userMade;}))return false;
return true;
}
function rhCleanSlate(){
try{FIXED_DEFS.length=0;state.fixedDefs=FIXED_DEFS;}catch(e){state.fixedDefs=[];}
state.courses.length=0;
try{if(typeof MONTHLY_DEFS!=='undefined'&&MONTHLY_DEFS)MONTHLY_DEFS.length=0;}catch(e){}
if(Array.isArray(state.monthlyDefs))state.monthlyDefs.length=0;
if(state.monthly)state.monthly.items={};
if(Array.isArray(state.devNotes))state.devNotes.length=0;
if(Array.isArray(state.feedback))state.feedback.length=0;
if(Array.isArray(state.weeklyReviews))state.weeklyReviews.length=0;
if(state.schedule)state.schedule.slots=[];
state.reviews={};state.reviewNotes={};state.dayClose={};state.carry={};
state.settings.showMakeup=false;
state.feedbackDraft='';
}
function rhWelcomeHTML(){
return '<button type="button" class="rh-w-x" onclick="rhWelcomeOff()" aria-label="Κλείσιμο">✕</button>'
+'<div class="rh-w-head"><div class="rh-w-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg></div>'
+'<div><h3>Ο δικός σου ρυθμός, από το μηδέν</h3><p>Δεν υπάρχει τίποτα προκαθορισμένο. Ό,τι βλέπεις από εδώ και πέρα το ορίζεις εσύ.</p></div></div>'
+'<div class="rh-w-steps">'
+'<div class="rh-w-step"><i>1</i><span>Φτιάξε μια <b>δραστηριότητα</b> — ύπνος, γυμναστήριο, φαγητό, ό,τι θες — με ημερήσιο ή εβδομαδιαίο όριο και κατηγορία.</span></div>'
+'<div class="rh-w-step"><i>2</i><span>Όρισε τα <b>μαθήματά</b> σου με εβδομαδιαίο και συνολικό στόχο, και ημερομηνία εξέτασης αν την ξέρεις.</span></div>'
+'<div class="rh-w-step"><i>3</i><span>Βάλε <b>θέσεις</b> στο εβδομαδιαίο πρόγραμμα και ξεκίνα καταγραφή. Οι στόχοι, η πρόοδος και οι αναφορές γεμίζουν μόνα τους.</span></div>'
+'</div>'
+'<div class="rh-w-acts"><button type="button" class="btn btn-primary" onclick="openFixedEditor(null)">+ Δραστηριότητα</button>'
+'<button type="button" class="btn btn-ghost" onclick="rhStudyEditor(null)">+ Μάθημα</button></div>';
}
function rhWelcomeOff(){
state.__rhWelcomeOff=true;saveState();
var w=document.getElementById('rhWelcome');if(w)w.remove();
}
function rhHideCard(main,needle,when){
if(!when)return;
Array.prototype.slice.call(main.querySelectorAll('.card')).forEach(function(c){
if(c.id==='rhWelcome'||c.closest('#rhWelcome'))return;
var h=c.querySelector('h3');if(!h)return;
if(h.textContent.indexOf(needle)>=0)c.remove();
});
}
function rhEmptyPass(){
var main=document.querySelector('main');if(!main)return;
var act=document.querySelector('.nav-btn.active'),label=act?act.textContent:'';
var noLogs=!(state.logs&&state.logs.length);
var noSlots=!(state.schedule&&state.schedule.slots&&state.schedule.slots.length);
var noCourses=state.courses.filter(function(c){return c.active;}).length===0;
var bare=FIXED_DEFS.length===0&&state.courses.length===0;
if(label.indexOf('Ημέρα')>=0){
Array.prototype.slice.call(main.querySelectorAll('.card')).forEach(function(c){
var h=c.querySelector('h3');if(!h)return;
if(h.textContent.indexOf('Γρήγορη έναρξη')>=0){
var g=c.querySelector('.quick-grid');
if(!g||!g.children.length)c.remove();
}
});
rhHideCard(main,'Μαθήματα σήμερα',noCourses);
rhHideCard(main,'Ημέρα σε λωρίδα',noLogs&&noSlots);
rhHideCard(main,'Πρόγραμμα σήμερα',noLogs&&noSlots);
var g2=document.getElementById('goals-card-extra');
if(g2)g2.style.display=bare?'none':'';
var wel=document.getElementById('rhWelcome');
if(bare&&!state.__rhWelcomeOff){
if(!wel){
wel=document.createElement('div');
wel.id='rhWelcome';
wel.innerHTML=rhWelcomeHTML();
main.insertBefore(wel,main.firstChild);
}
}else if(wel){wel.remove();}
}
if(label.indexOf('Πρόγραμμα')>=0){
rhHideCard(main,'Φορτίο εβδομάδας',noLogs);
}
if(label.indexOf('Ανάλυση')>=0){
rhHideCard(main,'Στόχοι',state.courses.length===0);
rhHideCard(main,'Στατιστικά 4 εβδομάδων',noLogs);
rhHideCard(main,'Ανά δραστηριότητα',noLogs);
}
if(label.indexOf('Δραστηριότητες')>=0){
var mk=state.courses.filter(function(c){return c.type==='makeup';}).length;
Array.prototype.forEach.call(main.querySelectorAll('.rh-mk-bar'),function(b){
b.style.display=(mk===0&&!state.settings.showMakeup)?'none':'';
});
var mo=document.getElementById('rh-monthly-card');
if(mo){
var empty=(typeof MONTHLY_DEFS!=='undefined'&&MONTHLY_DEFS)?MONTHLY_DEFS.length===0:true;
Array.prototype.forEach.call(mo.querySelectorAll('.summary-grid'),function(s){s.style.display=empty?'none':'';});
}
}
}

/* ---------- ONBOARDING: ΚΑΜΙΑ ΔΙΠΛΗ ΕΠΙΚΑΛΥΨΗ, ΚΑΜΙΑ ΚΛΕΙΔΩΜΕΝΗ ΟΘΟΝΗ ---------- */
function rhObNodes(){
var set=[],guard=['MAIN','HEADER','NAV'];
var hits=document.querySelectorAll('[onclick*="nextOb"],[onclick*="prevOb"],[onclick*="doneOb"],[onclick*="skipOb"]');
Array.prototype.forEach.call(hits,function(h){
var n=h;
while(n&&n.parentElement&&n.parentElement!==document.body)n=n.parentElement;
if(!n||n.parentElement!==document.body)return;
if(guard.indexOf(n.tagName)>=0)return;
if(n.id==='app'||n.id==='modalOverlay'||n.id==='safePanel'||n.id==='gearPanel'||n.id==='focusOverlay')return;
if(set.indexOf(n)<0)set.push(n);
});
return set;
}
function rhObUnlock(){
document.body.style.overflow='';
document.body.style.position='';
document.body.style.touchAction='';
document.body.style.pointerEvents='';
document.documentElement.style.overflow='';
['ob-open','no-scroll','modal-open','locked','ob-active'].forEach(function(c){document.body.classList.remove(c);document.documentElement.classList.remove(c);});
}
function rhObFinish(){
state.onboardingComplete=true;saveState();
rhObNodes().forEach(function(n){try{n.remove();}catch(e){}});
rhObUnlock();
try{render();}catch(e){}
try{showToast('Καλώς ήρθες!');}catch(e){}
}
window.doneOb=rhObFinish;
window.skipOb=rhObFinish;
function rhObGuard(){
var nodes=rhObNodes();
if(!nodes.length)return;
if(state.onboardingComplete){
nodes.forEach(function(n){try{n.remove();}catch(e){}});
rhObUnlock();
return;
}
if(nodes.length>1){
for(var i=0;i<nodes.length-1;i++){try{nodes[i].remove();}catch(e){}}
}
}
(function(){
var virgin=rhIsVirgin();
if(virgin)rhCleanSlate();
state.__rhCleanV2=true;
state.__rhInitAt=state.__rhInitAt||Date.now();
saveState();
})();
function rhSplashBye(){
  var s=document.getElementById('rhSplash');
  if(!s||s.dataset.bye)return;s.dataset.bye='1';
  s.classList.add('bye');
  setTimeout(function(){try{s.remove();}catch(e){}},300);
}
window.rhSplashBye=rhSplashBye;
if(state.onboardingComplete){rhObNodes().forEach(function(n){try{n.remove();}catch(e){}});rhObUnlock();rhSplashBye();}
else{try{showOnboarding();}catch(e){}rhSplashBye();}
window.addEventListener('load',function(){setTimeout(rhSplashBye,400);});
setTimeout(rhSplashBye,2500);
document.addEventListener('keydown',function(ev){
if(ev.key==='Escape'&&rhObNodes().length)rhObFinish();
});
/* ===== ΤΕΛΟΣ ΚΑΘΑΡΗΣ ΕΚΚΙΝΗΣΗΣ v2 ===== */
