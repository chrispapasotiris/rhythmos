/* ===== POMODORO v3: ΡΥΘΜΙΖΟΜΕΝΟΙ ΚΥΚΛΟΙ + ΜΗ ΔΙΠΛΟΤΥΠΑ ΚΟΥΜΠΙΑ ===== */
var rhPomoOpts=[],rhPomoSelIdx=0,rhPomoModeVal='pomo';
function rhCycles(){var pm=PM();return clamp(parseInt(pm.cyclesBeforeLong,10)||4,1,12);}
function rhPhaseName(x){return x==='focus'?'Focus':x==='break'?'Διάλειμμα':x==='longbreak'?'Μεγάλο διάλειμμα':'Αναμονή νέου κύκλου';}
function rhPomoRepair(){
var pm=PM(),ch=false;
if(typeof pm.cyclesBeforeLong==='undefined'){pm.cyclesBeforeLong=4;ch=true;}
if(!state.__pomoRestored){state.__pomoRestored=true;if(state.settings.pomodoroEnabled===false){state.settings.pomodoroEnabled=true;ch=true;}}
if(ch)saveState();
}
function rhBuildOpts(){
var out=[],p=P(),seen={};
function addC(c){
var k='course:'+c.id;if(seen[k])return;seen[k]=1;
var i=courseInfo(c);
out.push({type:'course',id:c.id,name:c.name,color:c.color||'#6366f1',sub:'Μάθημα · απομένουν '+fmtHM(Math.max(0,i.remaining||0))+' αυτή την εβδομάδα'});
}
function addF(d){
var k='fixed:'+d.id;if(seen[k])return;seen[k]=1;
var i=fixedInfo(d.id);
out.push({type:'fixed',id:d.id,name:d.name,color:d.color||'#6366f1',sub:'Δραστηριότητα · σήμερα '+fmtHM(i.dayMin)+' / '+fmtHM(i.dailyCap)});
}
if(p.lastActivity&&p.lastActivity.type){
if(p.lastActivity.type==='course'){var c0=state.courses.find(function(x){return x.id===p.lastActivity.id;});if(c0)addC(c0);}
else{var d0=FIXED_DEFS.find(function(x){return x.id===p.lastActivity.id;});if(d0)addF(d0);}
}
state.courses.filter(function(c){return c.active&&c.hours>0;}).sort(function(a,b){return (courseInfo(b).remaining||0)-(courseInfo(a).remaining||0);}).forEach(addC);
FIXED_DEFS.forEach(addF);
out.push({type:null,id:null,name:'Ελεύθερο focus',color:'var(--muted)',sub:'Χωρίς καταγραφή χρόνου'});
return out;
}
function rhOptsHTML(){
return rhPomoOpts.map(function(o,i){
return '<button type="button" class="rh-opt'+(i===rhPomoSelIdx?' on':'')+'" onclick="rhPomoPick('+i+')">'
+'<i style="background:'+o.color+'"></i><span class="t"><b>'+esc(o.name)+'</b><small>'+esc(o.sub)+'</small></span><span class="ck"></span></button>';
}).join('');
}
function rhPomoPick(i){rhPomoSelIdx=i;var w=document.getElementById('rhOpts');if(w)w.innerHTML=rhOptsHTML();}
function rhPomoMode(m){
rhPomoModeVal=m;
var a=document.getElementById('rhModeP'),b=document.getElementById('rhModeS');
if(a)a.classList.toggle('on',m==='pomo');
if(b)b.classList.toggle('on',m==='plain');
var w=document.getElementById('rhPomoCfgWrap');if(w)w.style.display=m==='pomo'?'block':'none';
var btn=document.querySelector('#modalOverlay .modal-actions .btn-primary');
if(btn)btn.textContent=m==='plain'?'Έναρξη συνεδρίας':'Έναρξη κύκλου';
}
function rhPomoSetVal(kind,val){
var pm=PM(),v=parseInt(val,10);
if(kind==='focus')pm.focusMin=clamp(isNaN(v)?25:v,5,120);
else if(kind==='break')pm.breakMin=clamp(isNaN(v)?5:v,1,30);
else if(kind==='long')pm.longBreakMin=clamp(isNaN(v)?20:v,5,60);
else if(kind==='cycles')pm.cyclesBeforeLong=clamp(isNaN(v)?4:v,1,12);
saveState();rhPomoSyncInputs();rhPomoPreview();
}
function rhPomoAdj(kind,d){
var pm=PM();
var cur=kind==='focus'?pm.focusMin:kind==='break'?pm.breakMin:kind==='long'?pm.longBreakMin:rhCycles();
rhPomoSetVal(kind,cur+d);
}
function rhPomoCardAdj(kind,d){rhPomoAdj(kind,d);rhPomoCardPass(true);}
function rhPomoPreset(f,b,l,c){
var pm=PM();pm.focusMin=f;pm.breakMin=b;pm.longBreakMin=l;pm.cyclesBeforeLong=c;
saveState();rhPomoSyncInputs();rhPomoPreview();rhPomoCardPass(true);
}
function rhPomoSyncInputs(){
var pm=PM();
var a=document.getElementById('rhPFocus'),b=document.getElementById('rhPBreak'),c=document.getElementById('rhPLong'),d=document.getElementById('rhPCyc');
if(a)a.value=pm.focusMin;if(b)b.value=pm.breakMin;if(c)c.value=pm.longBreakMin;
if(d)d.textContent=rhCycles();
var pr=document.getElementById('rhPresets');if(pr)pr.innerHTML=rhPresetsHTML();
}
function rhPresetsHTML(){
var pm=PM(),n=rhCycles();
var list=[{n:'25/5 · 4',f:25,b:5,l:20,c:4},{n:'50/10 · 3',f:50,b:10,l:25,c:3},{n:'90/15 · 2',f:90,b:15,l:30,c:2},{n:'15/3 · 6',f:15,b:3,l:15,c:6}];
return list.map(function(x){
var on=pm.focusMin===x.f&&pm.breakMin===x.b&&pm.longBreakMin===x.l&&n===x.c;
return '<button type="button" class="'+(on?'on':'')+'" onclick="rhPomoPreset('+x.f+','+x.b+','+x.l+','+x.c+')">'+x.n+'</button>';
}).join('');
}
function rhStep(k,label,val,min,max,st){
var id=k==='focus'?'rhPFocus':k==='break'?'rhPBreak':'rhPLong';
return '<div class="f"><label>'+label+'</label><div class="rh-stp">'
+'<button type="button" onclick="rhPomoAdj(\''+k+'\',-'+st+')" aria-label="Μείωση">−</button>'
+'<input id="'+id+'" type="number" min="'+min+'" max="'+max+'" step="'+st+'" value="'+val+'" onchange="rhPomoSetVal(\''+k+'\',this.value)">'
+'<button type="button" onclick="rhPomoAdj(\''+k+'\','+st+')" aria-label="Αύξηση">+</button></div></div>';
}
function rhPomoPreview(){
var el=document.getElementById('rhPrev');if(!el)return;
var pm=PM(),n=rhCycles(),seq=[],i;
for(i=0;i<n;i++){
seq.push({m:pm.focusMin,c:'linear-gradient(180deg,var(--primary),var(--primary2))'});
seq.push({m:i===n-1?pm.longBreakMin:pm.breakMin,c:i===n-1?'#0ea5e9':'var(--success)'});
}
var tot=seq.reduce(function(a,s){return a+s.m;},0);
el.innerHTML=seq.map(function(s){return '<i style="flex:'+s.m+';background:'+s.c+'" title="'+s.m+' λεπτά"></i>';}).join('');
var lb=document.getElementById('rhPrevLbl');
if(lb)lb.innerHTML='<span>'+n+' '+(n===1?'κύκλος':'κύκλοι')+' focus</span><span>'+fmtHM(tot)+' συνολικά</span>';
}
function rhPomoBody(){
var pm=PM(),p=P(),n=rhCycles(),h='';
if(p.phase){
h+='<div class="rh-runbar"><span>Τρέχει κύκλος σε φάση <b>'+rhPhaseName(p.phase)+'</b>. Αν ξεκινήσεις νέο, ο τρέχων τερματίζεται και ο χρόνος του καταγράφεται κανονικά.</span>'
+'<button type="button" onclick="closeModal();openFocusOverlay()">Οθόνη</button>'
+'<button type="button" onclick="abortPomodoro();closeModal();openPomodoroSetup()">Τερματισμός</button></div>';
}
h+='<div class="rh-mode"><button type="button" id="rhModeP" class="'+(rhPomoModeVal==='pomo'?'on':'')+'" onclick="rhPomoMode(\'pomo\')">Pomodoro · κύκλοι</button>'
+'<button type="button" id="rhModeS" class="'+(rhPomoModeVal==='plain'?'on':'')+'" onclick="rhPomoMode(\'plain\')">Απλή συνεδρία</button></div>'
+'<div class="field"><label>Τι θα δουλέψεις</label><div class="rh-opts" id="rhOpts">'+rhOptsHTML()+'</div></div>'
+'<div id="rhPomoCfgWrap" style="display:'+(rhPomoModeVal==='pomo'?'block':'none')+'">'
+'<div class="field"><label>Προεπιλογές focus / διάλειμμα / κύκλοι</label><div class="rh-presets" id="rhPresets">'+rhPresetsHTML()+'</div></div>'
+'<div class="rh-step3">'+rhStep('focus','Focus',pm.focusMin,5,120,5)+rhStep('break','Διάλειμμα',pm.breakMin,1,30,1)+rhStep('long','Μεγάλο',pm.longBreakMin,5,60,5)+'</div>'
+'<div class="rh-cyc-row"><div class="lb"><b>Κύκλοι πριν το μεγάλο</b>Πόσα focus ολοκληρώνεις πριν τη μεγάλη ξεκούραση</div>'
+'<div class="rh-cyc-ctl"><button type="button" onclick="rhPomoAdj(\'cycles\',-1)" aria-label="Λιγότεροι κύκλοι">−</button><b id="rhPCyc">'+n+'</b><button type="button" onclick="rhPomoAdj(\'cycles\',1)" aria-label="Περισσότεροι κύκλοι">+</button></div></div>'
+'<div class="field" style="margin-top:12px"><label>Προεπισκόπηση</label><div class="rh-prev" id="rhPrev"></div><div class="rh-prev-lbl" id="rhPrevLbl"></div></div>'
+'<p class="note">Μετά από '+n+' '+(n===1?'κύκλο':'κύκλους')+' focus έρχεται το μεγάλο διάλειμμα των '+pm.longBreakMin+'λ. Ο χρόνος καταγράφεται αυτόματα σε ό,τι διάλεξες.</p></div>';
return h;
}
function openPomodoroSetup(tab){
rhPomoOpts=rhBuildOpts();
rhPomoSelIdx=0;
if(tab==='settings')rhPomoModeVal='pomo';
openModal({title:'Pomodoro',body:rhPomoBody(),buttons:[
{text:'Άκυρο',class:'btn-ghost'},
{text:rhPomoModeVal==='plain'?'Έναρξη συνεδρίας':'Έναρξη κύκλου',class:'btn-primary',close:false,onClick:function(){rhPomoGo();}}
],onMount:function(){rhPomoSyncInputs();rhPomoPreview();}});
if(tab==='settings'){setTimeout(function(){var w=document.getElementById('rhPomoCfgWrap');if(w)w.scrollIntoView({block:'nearest',behavior:'smooth'});},140);}
}
function rhPomoGo(){
var o=rhPomoOpts[rhPomoSelIdx];
if(!o){showToast('Διάλεξε τι θα δουλέψεις.');return;}
state.settings.pomodoroEnabled=true;
if(P().phase){try{abortPomodoro(true);}catch(e){}}
if(rhPomoModeVal==='plain'){
if(!o.type){showToast('Η απλή συνεδρία χρειάζεται μάθημα ή δραστηριότητα.');return;}
if(state.active)endSession(true);
closeModal();doStart(o.type,o.id);saveState();render();showToast('Ξεκίνησε απλή συνεδρία.');return;
}
try{pomoSel={type:o.type,id:o.id};}catch(e){}
saveState();closeModal();
var ok=false;
try{if(typeof startPomodoro==='function'){startPomodoro();ok=true;}}catch(e){ok=false;}
if(!ok){
var p=P();
if(state.active)endSession(true);
p.activityType=o.type;p.activityId=o.id;p.lastActivity={type:o.type,id:o.id};
p.cycleCount=0;p.phase='focus';p.phaseEndsAt=Date.now()+PM().focusMin*60000;
if(o.type)doStart(o.type,o.id);
saveState();render();openFocusOverlay();
}
rhPomoCardPass(true);
}
function rhCardStep(k,label,val,st){
return '<div class="rh-pstep"><span>'+label+'</span><div class="row">'
+'<button type="button" onclick="rhPomoCardAdj(\''+k+'\',-'+st+')" aria-label="Μείωση '+label+'">−</button>'
+'<b>'+val+'</b>'
+'<button type="button" onclick="rhPomoCardAdj(\''+k+'\','+st+')" aria-label="Αύξηση '+label+'">+</button>'
+'</div></div>';
}
function rhPomoCardHTML(){
var pm=PM(),p=P(),n=rhCycles(),off=state.settings.pomodoroEnabled===false;
if(off){
return '<div class="rh-pomo-head"><div class="rh-pomo-badge" style="filter:grayscale(1);opacity:.55">🍅</div>'
+'<div><h3>Pomodoro</h3><p>Ανενεργό — οι θέσεις ξεκινούν απλή συνεδρία</p></div></div>'
+'<div class="actions"><button class="btn btn-primary" onclick="rhTogglePomodoro(true)">Ενεργοποίηση</button></div>';
}
var ph=p.phase;
var pill=ph==='focus'?'<span class="pill success">Focus</span>':ph==='break'?'<span class="pill info">Διάλειμμα</span>':ph==='longbreak'?'<span class="pill info">Μεγάλο</span>':ph==='proposal'?'<span class="pill warn">Νέος κύκλος;</span>':'<span class="pill info">Έτοιμο</span>';
var last='';
if(p.lastActivity&&p.lastActivity.type){
var nm=p.lastActivity.type==='course'?((state.courses.find(function(x){return x.id===p.lastActivity.id;})||{}).name):((FIXED_DEFS.find(function(x){return x.id===p.lastActivity.id;})||{}).name);
if(nm)last='<div class="rh-pomo-last">Τελευταίο: <b>'+esc(nm)+'</b> · κύκλος '+((p.cycleCount||0)%n+1)+'/'+n+'</div>';
}
var acts='<button class="btn btn-primary" onclick="openPomodoroSetup(\'start\')">'+(ph?'Νέος κύκλος':'Έναρξη κύκλου')+'</button>';
if(ph)acts+='<button class="btn btn-ghost" onclick="openFocusOverlay()">Οθόνη</button>';
return '<div class="rh-pomo-head"><div class="rh-pomo-badge">🍅</div>'
+'<div><h3>Pomodoro</h3></div>'+pill+'</div>'
+'<div class="rh-pomo-stats">'+rhCardStep('focus','Focus',pm.focusMin,5)+rhCardStep('break','Διάλειμμα',pm.breakMin,1)+rhCardStep('long','Μεγάλο',pm.longBreakMin,5)+'</div>'
+'<div class="rh-cyc-row"><div class="lb"><b>Κύκλοι πριν το μεγάλο</b>Τώρα: '+n+' '+(n===1?'κύκλος':'κύκλοι')+'</div>'
+'<div class="rh-cyc-ctl"><button type="button" onclick="rhPomoCardAdj(\'cycles\',-1)" aria-label="Λιγότεροι κύκλοι">−</button><b>'+n+'</b><button type="button" onclick="rhPomoCardAdj(\'cycles\',1)" aria-label="Περισσότεροι κύκλοι">+</button></div></div>'
+last+'<div class="actions" style="margin-top:12px">'+acts+'</div>';
}
function rhPomoCardPass(force){
var main=document.querySelector('main');if(!main)return;
var act=document.querySelector('.nav-btn.active');
if(!act||act.textContent.indexOf('Ημέρα')<0)return;
var card=null;
Array.prototype.forEach.call(main.querySelectorAll('.card'),function(c){
var h=c.querySelector('h3');
if(h&&h.textContent.toLowerCase().indexOf('pomodoro')>=0)card=c;
});
if(!card)return;
var pm=PM(),p=P();
var sig=[pm.focusMin,pm.breakMin,pm.longBreakMin,rhCycles(),p.phase||'-',p.activityId||'-',p.cycleCount,state.settings.pomodoroEnabled===false?0:1].join('|');
if(!force&&card.dataset.rhPomo===sig)return;
card.dataset.rhPomo=sig;
card.innerHTML=rhPomoCardHTML();
}
function rhPomoGear(){
var f=document.getElementById('gpPomo');if(!f)return;
if(!document.getElementById('gpPomoCfg')){
var b=document.createElement('button');
b.type='button';b.id='gpPomoCfg';b.className='rh-icon-btn';b.textContent='⚙';
b.setAttribute('aria-label','Ρυθμίσεις κύκλου');
b.onclick=function(){if(typeof window.gpClose==='function')window.gpClose();openPomodoroSetup('settings');};
var sw=f.querySelector('.switch');
if(sw)f.insertBefore(b,sw);else f.appendChild(b);
}
var lb=f.querySelector('small');
if(lb&&lb.textContent.indexOf('Ρυθμίσεις')<0)lb.textContent='Κύκλοι μελέτης · Ρυθμίσεις από το ⚙';
}
var rhCFOrig=(typeof window.completeFocus==='function')?window.completeFocus:null;
window.completeFocus=function(){
var p=P(),pm=PM(),before=p.cycleCount||0;
if(rhCFOrig){rhCFOrig.apply(this,arguments);}
else{
if(state.active)endSession(true);
p.cycleCount=before+1;
p.phase='break';p.phaseEndsAt=Date.now()+pm.breakMin*60000;
if(window.rhIntranet)window.rhIntranet.suggest();
saveState();
pushAlert({title:'Κύκλος ολοκληρώθηκε',message:'Διάλειμμα '+pm.breakMin+'λ.',buttons:[{text:'Εντάξει',class:'btn-primary',onClick:function(){if(typeof rhEndSheet==='function')rhEndSheet('cycle');}},{text:'Παράλειψη',class:'btn-ghost',onClick:function(){startNextCycle();}}]});
render();try{updateFocusOverlay(true);}catch(e){}
}
var n=rhCycles(),cc=P().cycleCount||before+1;
if(P().phase==='break'||P().phase==='longbreak'){
var isLong=(cc%n===0),want=isLong?'longbreak':'break';
var mins=isLong?PM().longBreakMin:PM().breakMin;
if(P().phase!==want){
P().phase=want;P().phaseEndsAt=Date.now()+mins*60000;saveState();
var lbl=(isLong?'Μεγάλο διάλειμμα ':'Διάλειμμα ')+mins+'λ. Κύκλος '+cc+' από '+n+'.';
var sh=document.querySelector('#modalOverlay .sheet');
if(sh){var m=sh.querySelector('.modal-message')||sh.querySelector('p');if(m&&/διάλειμμα/i.test(m.textContent))m.textContent=lbl;}
try{if(typeof alertQueue!=='undefined'&&alertQueue.length){var last=alertQueue[alertQueue.length-1];if(last&&last.message&&/διάλειμμα/i.test(last.message))last.message=lbl;}}catch(e){}
try{updateFocusOverlay(true);}catch(e){}
try{render();}catch(e){}
}
}
rhPomoCardPass(true);
};
var rhUFOOrig=(typeof window.updateFocusOverlay==='function')?window.updateFocusOverlay:null;
window.updateFocusOverlay=function(){
var r=rhUFOOrig?rhUFOOrig.apply(this,arguments):null;
try{
var d=document.querySelector('#focusOverlay .fo-dots');
if(d){
var n=rhCycles(),done=(P().cycleCount||0)%n;
if(d.dataset.n!==String(n)||d.dataset.done!==String(done)){
d.dataset.n=String(n);d.dataset.done=String(done);
var h='';for(var i=0;i<n;i++)h+='<span class="'+(i<done?'on':'')+'"></span>';
d.innerHTML=h;
}
}
}catch(e){}
return r;
};
rhPomoRepair();
rhPomoCardPass(true);
rhPomoGear();
setTimeout(rhPomoGear,400);
setTimeout(rhPomoGear,1500);
setTimeout(function(){rhPomoCardPass(true);rhPomoGear();},3200);
/* ===== ΤΕΛΟΣ POMODORO v3 ===== */
