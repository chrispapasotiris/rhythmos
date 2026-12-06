/* ===== ΡΥΘΜΟΣ v4: ΕΛΑΦΡΥΝΣΗ + ΗΧΟΣ ΣΤΟ HEADER + POMODORO FLAG ===== */
function rhLightInit(){
var changed=false;
if(typeof state.settings.pomodoroEnabled==='undefined'){state.settings.pomodoroEnabled=true;changed=true;}
state.courses.forEach(function(c){if(Array.isArray(c.off)&&c.off.length){c.off=[];changed=true;}});
if(changed)saveState();
}
function budgetBad(){return false;}
function startCourse(id){
if(state.active){showToast('Τρέχει άλλο.');return;}
var c=state.courses.find(function(x){return x.id===id;});
if(!c||!c.active)return;
var info=courseInfo(c);
if(info.targetMin>0&&info.weekMin>=info.targetMin-0.05){
confirmModal('Στόχος','Ήδη '+fmtHM(info.weekMin)+' από '+fmtHM(info.targetMin)+'.',function(){doStart('course',id);},'Συνέχεια');
return;
}
doStart('course',id);
}
var rhPomoSetupOrig=(typeof window.openPomodoroSetup==='function')?window.openPomodoroSetup:null;
window.openPomodoroSetup=function(){
if(state.settings.pomodoroEnabled===false){showToast('Το Pomodoro είναι ανενεργό.');return;}
if(rhPomoSetupOrig)return rhPomoSetupOrig.apply(this,arguments);
};
var rhPomoStartOrig=(typeof window.startPomodoro==='function')?window.startPomodoro:null;
window.startPomodoro=function(){
if(state.settings.pomodoroEnabled===false){
var t=null,id=null;
if(state.slotRunning){t=state.slotRunning.type;id=state.slotRunning.id;}
else if(typeof pomoSel!=='undefined'&&pomoSel&&pomoSel.type){t=pomoSel.type;id=pomoSel.id;}
if(!t){var c=state.courses.find(function(x){return x.active&&x.hours>0;});if(c){t='course';id=c.id;}}
closeModal();
if(t)doStart(t,id);else showToast('Δεν υπάρχει διαθέσιμη δραστηριότητα.');
return;
}
if(rhPomoStartOrig)return rhPomoStartOrig.apply(this,arguments);
};
function rhTogglePomodoro(on){
state.settings.pomodoroEnabled=!!on;
if(!on){try{if(P().phase)abortPomodoro(true);}catch(e){}}
saveState();render();rhPomoSync();
showToast(on?'Pomodoro ενεργό.':'Pomodoro ανενεργό. Οι θέσεις ξεκινούν απλή συνεδρία.');
}
function rhPomoFrame(){
var panel=document.getElementById('gearPanel');if(!panel)return;
var f=document.getElementById('gpPomo');
if(!f){
f=document.createElement('div');
f.id='gpPomo';f.className='gp-section gp-flat';
f.innerHTML='<div><strong>Pomodoro</strong><small>Κύκλοι μελέτης με focus και διαλείμματα</small></div>'
+'<button type="button" class="switch" id="gpPomoSw" onclick="rhTogglePomodoro(state.settings.pomodoroEnabled===false)"></button>';
var cfg=document.getElementById('bfCfg');
if(cfg&&cfg.parentNode===panel)panel.insertBefore(f,cfg);else panel.appendChild(f);
}
rhPomoSync();
}
function rhPomoSync(){
var sw=document.getElementById('gpPomoSw');
if(sw)sw.classList.toggle('on',state.settings.pomodoroEnabled!==false);
}
function rhStripRepo(){
var sh=document.querySelector('#modalOverlay .sheet');if(!sh)return;
var els=sh.querySelectorAll('label,strong,span,p,h3,div');
for(var i=0;i<els.length;i++){
var el=els[i],own='';
for(var j=0;j<el.childNodes.length;j++){if(el.childNodes[j].nodeType===3)own+=el.childNodes[j].nodeValue;}
if(own.toLowerCase().indexOf('ρεπό')<0)continue;
var box=el.closest('.field')||el.closest('.setting-row')||el.parentElement;
if(!box||box.getAttribute('data-rh-repo'))continue;
box.style.display='none';box.setAttribute('data-rh-repo','1');
var nx=box.nextElementSibling;
if(nx&&(nx.classList.contains('day-row')||nx.querySelector('.day-btn'))){nx.style.display='none';nx.setAttribute('data-rh-repo','1');}
}
}
function rhNoteBtn(){
var gear=(typeof gpGetGear==='function')?gpGetGear():null;
if(!gear||!gear.parentNode)return null;
var b=document.getElementById('rhNoteBtn');
if(b&&b.parentNode===gear.parentNode)return b;
if(b&&b.parentNode)b.parentNode.removeChild(b);
b=document.createElement('button');
b.type='button';b.id='rhNoteBtn';b.className='rh-note-btn';
b.setAttribute('aria-label','Ήχος και ειδοποιήσεις');
b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>';
b.onclick=function(ev){ev.stopPropagation();rhSndPanelToggle();};
gear.parentNode.insertBefore(b,gear);
rhSndSync();
return b;
}
function rhSndPanel(){
var p=document.getElementById('rhSoundPanel');if(p)return p;
p=document.createElement('div');
p.id='rhSoundPanel';p.className='gear-panel rh-snd';
p.innerHTML='<div class="rh-snd-head"><strong>Ήχος &amp; ειδοποιήσεις</strong></div>'
+'<div class="setting-row"><div><strong>Ειδοποιήσεις</strong><span class="muted">Εμφάνιση στη μπάρα του κινητού.</span></div>'
+'<button type="button" class="switch" id="rhSwNotif" onclick="rhSndNotif()"></button></div>'
+'<div class="setting-row"><div><strong>Ήχος</strong><span class="muted">Σήμα σε όρια, διαλείμματα και ολοκληρώσεις.</span></div>'
+'<button type="button" class="switch" id="rhSwSound" onclick="rhSndSound()"></button></div>'
+'<div class="rh-snd-act"><button type="button" onclick="rhTestSound()">Δοκιμή ήχου</button></div>'
+'<p class="rh-snd-note" id="rhSndHint"></p>';
document.body.appendChild(p);
return p;
}
function rhSndSync(){
var n=document.getElementById('rhSwNotif'),s=document.getElementById('rhSwSound'),b=document.getElementById('rhNoteBtn');
if(n)n.classList.toggle('on',!!state.settings.notifications);
if(s)s.classList.toggle('on',!!state.settings.sound);
if(b)b.classList.toggle('live',!!state.settings.sound||!!state.settings.notifications);
var h=document.getElementById('rhSndHint');
if(h){
if(!('Notification' in window))h.textContent='Η συσκευή δεν υποστηρίζει ειδοποιήσεις συστήματος. Ο ήχος και οι ειδοποιήσεις μέσα στην εφαρμογή δουλεύουν κανονικά.';
else if(Notification.permission==='denied')h.textContent='Οι ειδοποιήσεις έχουν αποκλειστεί από τον browser για αυτή τη σελίδα. Άλλαξέ το από τις ρυθμίσεις του site.';
else if(Notification.permission!=='granted')h.textContent='Ενεργοποιώντας τις ειδοποιήσεις, ο browser θα ζητήσει άδεια.';
else h.textContent='Οι ειδοποιήσεις συστήματος είναι ενεργές. Ο συναγερμός διαλείμματος ηχεί και δονεί για 7 δευτερόλεπτα.';
}
}
function rhSndClose(){var p=document.getElementById('rhSoundPanel');if(p)p.classList.remove('open');}
function rhSndPanelToggle(){
var b=document.getElementById('rhNoteBtn');if(!b)return;
var p=rhSndPanel();
if(p.classList.contains('open')){rhSndClose();return;}
if(typeof window.gpClose==='function')window.gpClose();
rhSndSync();
var r=b.getBoundingClientRect(),pw=p.offsetWidth||310;
p.style.left=Math.max(12,Math.min(window.innerWidth-pw-12,r.right-pw))+'px';
p.style.top=(r.bottom+8)+'px';
p.classList.add('open');
}
function rhSndNotif(){
var r=(typeof toggleNotifications==='function')?toggleNotifications():null;
if(r&&r.then)r.then(rhSndSync);
rhSndSync();setTimeout(rhSndSync,350);setTimeout(rhSndSync,1200);
}
function rhSndSound(){
state.settings.sound=!state.settings.sound;saveState();
if(typeof render==='function')render();
rhNoteBtn();rhSndSync();
if(state.settings.sound)rhTestSound();else showToast('Ήχος ανενεργός.');
}
function rhTestSound(){
if(!state.settings.sound){showToast('Ο ήχος είναι ανενεργός.');return;}
try{if(typeof beep==='function')beep();}catch(e){}
var b=document.getElementById('rhNoteBtn');
if(b){b.classList.remove('ping');void b.offsetWidth;b.classList.add('ping');setTimeout(function(){b.classList.remove('ping');},400);}
showToast('Έτσι ακούγεται το σήμα.');
}
rhLightInit();
rhNoteBtn();
rhPomoFrame();
rhStripRepo();
if(!window.__rhLightV4){
window.__rhLightV4=true;
var hdr=document.querySelector('header')||document.querySelector('.header');
if(hdr&&typeof MutationObserver==='function')new MutationObserver(function(){rhNoteBtn();}).observe(hdr,{childList:true,subtree:true});
var ov=document.getElementById('modalOverlay');
if(ov&&typeof MutationObserver==='function')new MutationObserver(function(){rhStripRepo();}).observe(ov,{childList:true,subtree:true});
document.addEventListener('click',function(ev){
var p=document.getElementById('rhSoundPanel');
if(!p||!p.classList.contains('open'))return;
var b=document.getElementById('rhNoteBtn');
if(p.contains(ev.target)||(b&&b.contains(ev.target)))return;
rhSndClose();
});
var sndGuard=function(ev){
var p=document.getElementById('rhSoundPanel');
if(p&&p.classList.contains('open'))ev.stopImmediatePropagation();
};
window.addEventListener('scroll',sndGuard,true);
document.addEventListener('scroll',sndGuard,true);
document.addEventListener('keydown',function(ev){if(ev.key==='Escape')rhSndClose();});
window.addEventListener('resize',function(){rhSndClose();var b=document.getElementById('rhNoteBtn');if(b)rhSndSync();});
}

/* ===== ΤΕΛΟΣ ΡΥΘΜΟΥ v4 ===== */
