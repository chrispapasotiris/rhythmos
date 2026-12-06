/* ===== ΡΥΘΜΟΣ v6: ΜΕΛΑΝΙ + ΤΑΞΙΝΟΜΗΣΗ + ΜΑΖΙΚΕΣ ΚΑΤΑΓΡΑΦΕΣ ===== */
function rhInk(hex){return rhRelLum(hex)>0.42?'#1a1410':'#ffffff';}
function rhInkSh(hex){return rhRelLum(hex)>0.42?'none':'0 1px 2px rgba(0,0,0,.38)';}

function rhActObj(key){
if(!key)return null;
var p=key.split(':'),t=p[0],id=p.slice(1).join(':');
if(t==='fixed')return FIXED_DEFS.find(function(x){return x.id===id;})||null;
return state.courses.find(function(x){return x.id===id;})||null;
}
function rhCardKey(c){
var b=c.querySelector('[onclick*="openFixedEditor"]');
if(b){var m=String(b.getAttribute('onclick')).match(/openFixedEditor\('([^']+)'\)/);if(m)return 'fixed:'+m[1];}
b=c.querySelector('[onclick*="rhStudyEditor"]');
if(b){var n=String(b.getAttribute('onclick')).match(/rhStudyEditor\('([^']+)'\)/);if(n)return 'course:'+n[1];}
return '';
}
function rhOrderInit(){
var s={};
FIXED_DEFS.forEach(function(d){
var g='f:'+(d.categoryId||'organize');
if(typeof d.rhOrder!=='number'){s[g]=(s[g]||0)+1;d.rhOrder=s[g];}else s[g]=Math.max(s[g]||0,d.rhOrder);
});
var c2={};
state.courses.forEach(function(c){
var g='c:'+(c.type==='makeup'?'makeup':'study');
if(typeof c.rhOrder!=='number'){c2[g]=(c2[g]||0)+1;c.rhOrder=c2[g];}else c2[g]=Math.max(c2[g]||0,c.rhOrder);
});
}
function rhGroupsAll(main){
var out=[],cur=null;
Array.prototype.forEach.call(main.children,function(el){
if(el.classList.contains('section-title')||el.classList.contains('rh-study-head')){cur={head:el,cards:[]};out.push(cur);return;}
if(cur&&el.classList.contains('card')&&el.classList.contains('activity'))cur.cards.push(el);
});
return out;
}
function rhApplyOrder(){
var main=document.querySelector('main');if(!main)return;
rhGroupsAll(main).forEach(function(g){
if(g.cards.length<2)return;
var want=g.cards.slice().sort(function(a,b){
var oa=rhActObj(rhCardKey(a)),ob=rhActObj(rhCardKey(b));
return ((oa&&oa.rhOrder)||0)-((ob&&ob.rhOrder)||0);
});
var same=true;
for(var i=0;i<want.length;i++){if(want[i]!==g.cards[i]){same=false;break;}}
if(same)return;
var after=g.cards[g.cards.length-1].nextSibling;
want.forEach(function(c){main.insertBefore(c,after);});
});
}
function rhSortBy(mode){
var groups={};
FIXED_DEFS.forEach(function(d){var g='f:'+(d.categoryId||'organize');(groups[g]=groups[g]||[]).push({o:d,t:'fixed'});});
state.courses.forEach(function(c){var g='c:'+(c.type==='makeup'?'makeup':'study');(groups[g]=groups[g]||[]).push({o:c,t:'course'});});
Object.keys(groups).forEach(function(g){
var arr=groups[g];
arr.sort(function(a,b){
if(mode==='name')return String(a.o.name||'').localeCompare(String(b.o.name||''),'el');
if(mode==='today')return totalMin(b.t,b.o.id,startOfDay(),startOfNextDay())-totalMin(a.t,a.o.id,startOfDay(),startOfNextDay());
if(mode==='week')return totalMin(b.t,b.o.id,startOfWeek(),startOfNextWeek())-totalMin(a.t,a.o.id,startOfWeek(),startOfNextWeek());
var ia=a.t==='course'?courseInfo(a.o):fixedInfo(a.o.id);
var ib=b.t==='course'?courseInfo(b.o):fixedInfo(b.o.id);
var va=a.t==='course'?(ia.remaining||0):Math.max(0,(ia.dayRemaining||0));
var vb=b.t==='course'?(ib.remaining||0):Math.max(0,(ib.dayRemaining||0));
return vb-va;
});
arr.forEach(function(x,i){x.o.rhOrder=i+1;});
});
saveState();rhApplyOrder();
showToast('Ταξινόμηση: '+({name:'όνομα',today:'σήμερα',week:'εβδομάδα',left:'υπόλοιπο'}[mode]||mode)+'.');
}
var rhDrag=null;
function rhGripDown(ev,card){
var main=document.querySelector('main');if(!main)return;
var grp=null;
rhGroupsAll(main).forEach(function(g){if(g.cards.indexOf(card)>=0)grp=g;});
if(!grp||grp.cards.length<2){showToast('Μία μόνο κάρτα σε αυτή την ομάδα.');return;}
ev.preventDefault();
rhDrag={card:card,sibs:grp.cards.filter(function(c){return c!==card;}),grp:grp};
card.classList.add('rh-dragging');
try{ev.currentTarget.setPointerCapture(ev.pointerId);}catch(e){}
document.addEventListener('pointermove',rhGripMove,{passive:false});
document.addEventListener('pointerup',rhGripUp);
document.addEventListener('pointercancel',rhGripUp);
}
function rhGripMove(ev){
if(!rhDrag)return;
ev.preventDefault();
var y=ev.clientY,card=rhDrag.card,main=document.querySelector('main');
for(var i=0;i<rhDrag.sibs.length;i++){
var s=rhDrag.sibs[i];
if(s.style.display==='none')continue;
var r=s.getBoundingClientRect(),mid=r.top+r.height/2;
var rel=s.compareDocumentPosition(card);
if(y<mid&&(rel&Node.DOCUMENT_POSITION_FOLLOWING)){main.insertBefore(card,s);return;}
if(y>mid&&(rel&Node.DOCUMENT_POSITION_PRECEDING)){main.insertBefore(card,s.nextSibling);return;}
}
}
function rhGripUp(){
if(!rhDrag)return;
var card=rhDrag.card,grp=rhDrag.grp;
card.classList.remove('rh-dragging');
var all=grp.cards.slice().sort(function(a,b){
return (a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)?-1:1;
});
all.forEach(function(c,i){var o=rhActObj(rhCardKey(c));if(o)o.rhOrder=i+1;});
saveState();
rhDrag=null;
document.removeEventListener('pointermove',rhGripMove);
document.removeEventListener('pointerup',rhGripUp);
document.removeEventListener('pointercancel',rhGripUp);
showToast('Η σειρά αποθηκεύτηκε.');
}
function rhAddGrips(main){
Array.prototype.forEach.call(main.querySelectorAll('.card.activity'),function(c){
var acts=c.querySelector('.actions');
if(!acts||acts.querySelector('.rh-grip'))return;
var g=document.createElement('span');
g.className='rh-grip';g.textContent='⠿';
g.setAttribute('role','button');
g.setAttribute('tabindex','0');
g.setAttribute('aria-label','Σύρε για αλλαγή σειράς');
g.addEventListener('pointerdown',function(ev){rhGripDown(ev,c);});
acts.insertBefore(g,acts.firstChild);
});
}
function rhSortBar(){
var t=document.getElementById('rhActTools');
if(!t||document.getElementById('rhSortBar'))return;
var d=document.createElement('div');
d.id='rhSortBar';d.className='rh-sortbar';
d.innerHTML='<button type="button" onclick="rhSortBy(\'name\')">Όνομα</button>'
+'<button type="button" onclick="rhSortBy(\'today\')">Σήμερα</button>'
+'<button type="button" onclick="rhSortBy(\'week\')">Εβδομάδα</button>'
+'<button type="button" onclick="rhSortBy(\'left\')">Υπόλοιπο</button>';
t.appendChild(d);
}

/* ---------- ΜΑΖΙΚΕΣ ΚΑΤΑΓΡΑΦΕΣ ---------- */
var rhSel={},rhPendingUndo=null,rhUndoT=0;
function rhLogKey(L){return L.start+'|'+L.type+'|'+L.id;}
function rhSelN(){var n=0;Object.keys(rhSel).forEach(function(k){if(rhSel[k])n++;});return n;}
function rhSelSync(){
var bar=document.getElementById('rhBulkBar');if(!bar)return;
var n=rhSelN();
bar.style.display=n?'flex':'none';
var t=document.getElementById('rhBulkN');if(t)t.textContent=n+' επιλεγμένες';
}
function rhSelToggle(k,on){if(on)rhSel[k]=1;else delete rhSel[k];rhSelSync();}
function rhSelAll(on){
var s=rhHistStart(),e=startOfNextDay(s);
state.logs.forEach(function(L){if(L.end>s&&L.start<e){var k=rhLogKey(L);if(on)rhSel[k]=1;else delete rhSel[k];}});
var w=document.getElementById('rh-hist-card');if(w)w.innerHTML=rhHistCardHTML();
}
function rhSelKeys(){return Object.keys(rhSel).filter(function(k){return rhSel[k];});}
function rhUndoOffer(msg,fn){
rhPendingUndo={msg:msg,fn:fn,until:Date.now()+9000};
var w=document.getElementById('rh-hist-card');if(w)w.innerHTML=rhHistCardHTML();
clearTimeout(rhUndoT);
rhUndoT=setTimeout(function(){rhPendingUndo=null;var x=document.getElementById('rh-hist-card');if(x)x.innerHTML=rhHistCardHTML();},9000);
}
function rhUndoRun(){
if(!rhPendingUndo)return;
var f=rhPendingUndo.fn;rhPendingUndo=null;clearTimeout(rhUndoT);
f();saveState();render();showToast('Αναιρέθηκε.');
}
function rhBulkReassign(){
var keys=rhSelKeys();
if(!keys.length){showToast('Διάλεξε καταγραφές πρώτα.');return;}
var opts='<optgroup label="Μαθήματα">'+state.courses.map(function(c){return '<option value="course:'+c.id+'">'+esc(c.name)+'</option>';}).join('')+'</optgroup>'
+'<optgroup label="Δραστηριότητες">'+FIXED_DEFS.map(function(d){return '<option value="fixed:'+d.id+'">'+esc(d.name)+'</option>';}).join('')+'</optgroup>';
openModal({title:'Μεταφορά καταγραφών',body:'<p class="note">'+keys.length+' καταγραφές θα αλλάξουν δραστηριότητα. Ο χρόνος και οι ώρες μένουν ίδια.</p>'
+'<div class="field"><label>Νέα δραστηριότητα ή μάθημα</label><select id="brAct">'+opts+'</select></div>',
buttons:[{text:'Άκυρο',class:'btn-ghost'},{text:'Μεταφορά',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet');
var v=sh.querySelector('#brAct').value;
var p=v.split(':'),nt=p[0],nid=p.slice(1).join(':');
var before=[];
state.logs.forEach(function(L){
var k=rhLogKey(L);
if(rhSel[k]){before.push({L:L,type:L.type,id:L.id});L.type=nt;L.id=nid;}
});
rhSel={};saveState();closeModal();render();
rhUndoOffer('Μεταφέρθηκαν '+before.length+' καταγραφές.',function(){
before.forEach(function(b){b.L.type=b.type;b.L.id=b.id;});
});
}}]});
}
function rhBulkDelete(){
var keys=rhSelKeys();
if(!keys.length){showToast('Διάλεξε καταγραφές πρώτα.');return;}
confirmModal('Διαγραφή',keys.length+' καταγραφές. Μπορείς να αναιρέσεις αμέσως μετά.',function(){
var removed=[];
state.logs=state.logs.filter(function(L){
if(rhSel[rhLogKey(L)]){removed.push(L);return false;}
return true;
});
rhSel={};saveState();closeModal();render();
rhUndoOffer('Διαγράφηκαν '+removed.length+' καταγραφές.',function(){
removed.forEach(function(L){state.logs.push(L);});
state.logs.sort(function(a,b){return a.start-b.start;});
});
},'Διαγραφή');
}
function rhHistCardHTML(){
var s=rhHistStart(),e=startOfNextDay(s),idx=[];
state.logs.forEach(function(L,i){if(L.end>s&&L.start<e)idx.push(i);});
var tot=allTotalMin(s,e);
var lbl=new Date(s).toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'short'});
if(rhHistOff===0)lbl='Σήμερα';else if(rhHistOff===1)lbl='Χθες';
var h='<div class="card"><h3>Ιστορικό καταγραφών</h3>'
+'<div class="rh-hist-nav"><button type="button" class="btn btn-ghost" onclick="rhHistGo(1)" aria-label="Προηγούμενη ημέρα">‹</button>'
+'<div><strong>'+esc(lbl)+'</strong><small>'+fmtHM(tot)+' σύνολο · '+idx.length+' καταγραφές</small></div>'
+'<button type="button" class="btn btn-ghost" onclick="rhHistGo(-1)"'+(rhHistOff<=0?' disabled':'')+' aria-label="Επόμενη ημέρα">›</button></div>'
+'<div class="rh-hist-jump"><input type="date" value="'+getDailyPlanKey(s)+'" max="'+getDailyPlanKey()+'" onchange="rhHistSetDate(this.value)" aria-label="Μετάβαση σε ημερομηνία">'
+'<button type="button" onclick="rhHistGo(7)">−7</button>'
+'<button type="button" onclick="rhHistSetDate(\''+getDailyPlanKey()+'\')">Σήμερα</button></div>';
if(rhPendingUndo&&Date.now()<rhPendingUndo.until){
h+='<div class="rh-undo-row"><span>'+esc(rhPendingUndo.msg)+'</span><button type="button" onclick="rhUndoRun()">Αναίρεση</button></div>';
}
if(!idx.length)return h+'<p class="note">Καμία καταγραφή αυτή την ημέρα.</p></div>';
var allOn=idx.every(function(i){return !!rhSel[rhLogKey(state.logs[i])];});
h+='<div class="rh-bulk-head"><label class="rh-cb"><input type="checkbox"'+(allOn?' checked':'')+' onchange="rhSelAll(this.checked)"><span>Επιλογή όλων</span></label></div>'
+'<div id="rhBulkBar" class="rh-bulk-bar" style="display:'+(rhSelN()?'flex':'none')+'">'
+'<span id="rhBulkN">'+rhSelN()+' επιλεγμένες</span>'
+'<button type="button" onclick="rhBulkReassign()">Μεταφορά σε…</button>'
+'<button type="button" class="d" onclick="rhBulkDelete()">Διαγραφή</button></div>'
+'<div class="stack" style="margin-top:10px">';
idx.forEach(function(i){
var L=state.logs[i],k=rhLogKey(L);
h+='<div class="list-row rh-log-row"><label class="rh-cb"><input type="checkbox"'+(rhSel[k]?' checked':'')+' onchange="rhSelToggle(\''+k+'\',this.checked)" aria-label="Επιλογή καταγραφής"></label>'
+'<div class="list-left"><strong>'+esc(rhHistName(L.type,L.id))+'</strong>'
+'<span class="muted">'+fmtAbs(L.start)+' – '+fmtAbs(L.end)+'</span></div>'
+'<div class="list-value">'+fmtHM(L.dur)+'</div>'
+'<button class="btn btn-ghost" onclick="logEdit('+i+')" aria-label="Επεξεργασία">✎</button>'
+'<button class="btn btn-ghost-danger" onclick="logDel('+i+')" aria-label="Διαγραφή">✕</button></div>';
});
return h+'</div></div>';
}
function rhV6Pass(){
var main=document.querySelector('main');if(!main)return;
Array.prototype.forEach.call(main.querySelectorAll('.card.activity'),function(c){
var a=(c.style.getPropertyValue('--accent')||'').trim();
if(a){c.style.setProperty('--ink',rhInk(a));c.style.setProperty('--ink-sh',rhInkSh(a));}
});
var act=document.querySelector('.nav-btn.active');
if(act&&act.textContent.indexOf('Δραστηριότητες')>=0){
rhAddGrips(main);
rhSortBar();
rhApplyOrder();
}
}
rhOrderInit();
saveState();
/* ===== ΤΕΛΟΣ ΡΥΘΜΟΥ v6 ===== */
