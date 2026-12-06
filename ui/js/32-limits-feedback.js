/* ===== ΟΡΙΑ + FEEDBACK + ROADMAP v1 ===== */
function rhThresholdHelp(){
var s=state.settings;
var awake=(typeof todayAwakeMin==='function')?todayAwakeMin():(1440-(s.sleepHours||8)*60);
var hp=s.heavyDayPct||85,ap=s.alertPct||80,sl=s.suggestionLimit||3;
var heavy=Math.round(awake*hp/100);
var d=FIXED_DEFS[0];
var cap=d?d.daily:120;
var nm=d?d.name:'μια δραστηριότητα';
var at=Math.round(cap*ap/100);
var body=''
+'<div class="rh-hlp"><i style="background:linear-gradient(140deg,#ef4444,#f97316)">1</i><div class="b">'
+'<b>Βαριά μέρα</b><p>Πόσο γεμάτη θεωρείται μια ημέρα. Είναι ποσοστό του χρόνου που είσαι ξύπνιος, όχι του 24ώρου. Όταν το φορτίο περάσει αυτό το σημείο, η ημέρα μαρκάρεται ως βαριά και η γραμμή στο γράφημα φορτίου δείχνει το ίδιο όριο.</p>'
+'<div class="ex">Σήμερα είσαι ξύπνιος <b>'+fmtHM(awake)+'</b>. Στο '+hp+'% η ημέρα γίνεται βαριά στα <b>'+fmtHM(heavy)+'</b>. Για τη σημερινή κρίνεται το καταγεγραμμένο φορτίο, για τις επόμενες το προγραμματισμένο.</div></div></div>'
+'<div class="rh-hlp"><i style="background:linear-gradient(140deg,#f59e0b,#eab308)">2</i><div class="b">'
+'<b>Προειδοποίηση ορίων</b><p>Πότε σου χτυπάει η ειδοποίηση πριν φτάσεις στο όριο μιας δραστηριότητας ή ενός μαθήματος. Δεν αλλάζει το ίδιο το όριο — μόνο το πόσο νωρίς σε προειδοποιεί. Δουλεύει και στο ημερήσιο και στο εβδομαδιαίο.</p>'
+'<div class="ex">«'+esc(nm)+'» με ημερήσιο όριο <b>'+fmtHM(cap)+'</b>. Στο '+ap+'% η ειδοποίηση έρχεται στα <b>'+fmtHM(at)+'</b>, δηλαδή '+fmtHM(cap-at)+' πριν το όριο.</div></div></div>'
+'<div class="rh-hlp"><i style="background:linear-gradient(140deg,#6366f1,#8b5cf6)">3</i><div class="b">'
+'<b>Όριο προτάσεων</b><p>Πόσες προτάσεις εμφανίζονται στην Ημέρα κάθε φορά. Οι υποψήφιες δουλειές ταξινομούνται κατά προτεραιότητα και κόβονται σε αυτό το πλήθος, ώστε η οθόνη να μη γεμίζει.</p>'
+'<div class="ex">Τώρα εμφανίζονται έως <b>'+sl+'</b> '+(sl===1?'πρόταση':'προτάσεις')+'. Οι μεταφορές από χθες μπαίνουν πάντα πρώτες και μετράνε μέσα σε αυτό το όριο.</div></div></div>'
+'<p class="note" style="margin-top:12px">Κανένα από τα τρία δεν μπλοκάρει την καταγραφή. Είναι δείκτες και ειδοποιήσεις, όχι περιορισμοί.</p>';
openModal({title:'Τι σημαίνουν τα κατώφλια',body:body,buttons:[{text:'Κατάλαβα',class:'btn-primary'}]});
}
function rhHelpPass(){
var main=document.querySelector('main');if(!main)return;
var act=document.querySelector('.nav-btn.active');
if(!act||act.textContent.indexOf('Ρυθμίσεις')<0)return;
var head=null;
Array.prototype.forEach.call(main.querySelectorAll('.section-title'),function(t){
if(t.textContent.trim().toLowerCase().indexOf('κατώφλια')===0)head=t;
});
if(!head)return;
var card=head.nextElementSibling;
if(!card||!card.classList.contains('card'))return;
if(card.querySelector('.rh-card-help'))return;
var row=document.createElement('div');
row.className='rh-card-help';
row.innerHTML='<button type="button" class="rh-help-btn" onclick="rhThresholdHelp()" aria-label="Τι σημαίνουν τα κατώφλια" title="Τι σημαίνουν τα κατώφλια">?</button>';
card.insertBefore(row,card.firstChild);
}

/* ---------- FEEDBACK ---------- */
var rhFbFiles=[];
function rhFbSize(b){
if(b<1024)return b+' B';
if(b<1048576)return (b/1024).toFixed(0)+' KB';
return (b/1048576).toFixed(1)+' MB';
}
function rhFbKindSet(k){
state.feedbackKind=k;saveState();
Array.prototype.forEach.call(document.querySelectorAll('[data-fbkind]'),function(b){
b.classList.toggle('on',b.getAttribute('data-fbkind')===k);
});
}
function rhFbFilesAdd(list){
var arr=Array.prototype.slice.call(list||[]),added=0;
arr.forEach(function(f){
if(rhFbFiles.length>=6){return;}
if(f.size>8*1048576){showToast('Το «'+f.name+'» είναι πάνω από 8 MB.');return;}
rhFbFiles.push({name:f.name,size:f.size,type:f.type||''});added++;
});
if(arr.length&&!added)showToast('Όριο 6 αρχείων.');
rhFbFilesRender();
}
function rhFbFileDel(i){rhFbFiles.splice(i,1);rhFbFilesRender();}
function rhFbFilesRender(){
var w=document.getElementById('rhFbFiles');if(!w)return;
w.innerHTML=rhFbFiles.map(function(f,i){
return '<span class="rh-file"><b>'+esc(f.name)+'</b><span>'+rhFbSize(f.size)+'</span>'
+'<button type="button" onclick="rhFbFileDel('+i+')" aria-label="Αφαίρεση '+esc(f.name)+'">✕</button></span>';
}).join('');
}
function rhFbSave(status){
var ta=document.getElementById('rhFbText');
var v=ta?(ta.value||'').trim():'';
if(v.length<3){showToast('Γράψε δυο λόγια παραπάνω.');return;}
state.feedback.unshift({
kind:state.feedbackKind||'Ιδέα',text:v,ts:Date.now(),
ver:(typeof APP_VERSION!=='undefined'?APP_VERSION:''),
status:status,files:rhFbFiles.slice()
});
state.feedbackDraft='';rhFbFiles=[];
if(ta)ta.value='';
saveState();rhNotesRefresh();
showToast(status==='queued'?'Μπήκε στην ουρά αποστολής.':'Αποθηκεύτηκε προσωρινά στη συσκευή.');
}
function rhFbAdd(){rhFbSave('draft');}
function rhFbDel(i){if(!state.feedback[i])return;state.feedback.splice(i,1);saveState();rhNotesRefresh();}
function rhFbComposer(){
var kinds=['Ιδέα','Σφάλμα','Βελτίωση'];
var k=state.feedbackKind||'Ιδέα';
return '<div class="rh-fb-kind"><span>Είδος</span><div class="rh-fb-seg">'
+kinds.map(function(x){return '<button type="button" data-fbkind="'+x+'" class="'+(k===x?'on':'')+'" onclick="rhFbKindSet(\''+x+'\')">'+x+'</button>';}).join('')
+'</div></div>'
+'<div class="field" style="margin-bottom:0"><textarea id="rhFbText" rows="3" placeholder="Περιγραφή, βήματα αναπαραγωγής, τι περίμενες…" oninput="state.feedbackDraft=this.value;">'+esc(state.feedbackDraft||'')+'</textarea></div>'
+'<div class="rh-drop" id="rhFbDrop" ondragover="event.preventDefault();this.classList.add(\'over\')" ondragleave="this.classList.remove(\'over\')" ondrop="event.preventDefault();this.classList.remove(\'over\');rhFbFilesAdd(event.dataTransfer.files)">'
+'<input type="file" id="rhFbFile" multiple style="display:none" onchange="rhFbFilesAdd(this.files);this.value=\'\'">'
+'<button type="button" class="rh-drop-btn" onclick="document.getElementById(\'rhFbFile\').click()">'
+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05l-8.5 8.5a5 5 0 01-7.07-7.07l8.49-8.49a3.33 3.33 0 014.71 4.71l-8.5 8.49a1.67 1.67 0 01-2.36-2.36l7.78-7.78"/></svg>'
+'Επισύναψη αρχείων</button>'
+'<small>Σύρε εδώ ή πάτα το κουμπί. Έως 6 αρχεία, 8 MB το καθένα. Screenshot και log βοηθούν περισσότερο από περιγραφή.</small>'
+'<div class="rh-files" id="rhFbFiles"></div></div>'
+'<div class="rh-fb-acts"><button type="button" class="btn btn-ghost" onclick="rhFbSave(\'draft\')">Προσωρινή αποθήκευση</button>'
+'<button type="button" class="btn btn-primary" onclick="rhFbSave(\'queued\')">Αποστολή</button></div>'
+'<p class="rh-mini">Η προσωρινή αποθήκευση μένει μόνο στη συσκευή και φεύγει μαζί με το backup. Η αποστολή βάζει το αναφορά στην ουρά· ο διακομιστής δεν έχει συνδεθεί ακόμη, οπότε τίποτα δεν φεύγει από τη συσκευή σου.</p>';
}
function rhFbList(){
if(!state.feedback.length)return '';
var h='<div style="margin-top:14px">';
state.feedback.forEach(function(f,i){
var q=f.status==='queued';
h+='<div class="rh-fb-item"><div class="rh-fb-meta">'
+'<span class="pill '+(q?'info':'warn')+'">'+(q?'Σε ουρά':'Πρόχειρο')+'</span>'
+'<span class="pill info">'+esc(f.kind||'Ιδέα')+'</span>'
+'<span>'+new Date(f.ts).toLocaleDateString('el-GR')+(f.ver?' · v'+esc(f.ver):'')+'</span>'
+'<button class="btn btn-ghost-danger" style="margin-left:auto;padding:3px 8px;font-size:.66rem" onclick="rhFbDel('+i+')" aria-label="Διαγραφή αναφοράς">✕</button></div>'
+'<p>'+esc(f.text)+'</p>';
if(f.files&&f.files.length){
h+='<div class="rh-files">'+f.files.map(function(x){return '<span class="rh-file"><b>'+esc(x.name)+'</b><span>'+rhFbSize(x.size)+'</span></span>';}).join('')+'</div>';
}
h+='</div>';
});
return h+'</div>';
}
function rhRoadmap(){
var items=Array.isArray(state.devNotes)?state.devNotes:[];
var h='<div class="card"><div class="rh-rm-top"><h3 style="margin:0">Τι ετοιμάζεται</h3>'
+'<span class="rh-live"><i></i>Ζωντανή ενημέρωση</span></div>';
if(!items.length){
h+='<p class="note">Δεν υπάρχει ανακοινωμένο πλάνο αυτή τη στιγμή.</p>';
}else{
items.forEach(function(n,i){
var st=n.done?2:(i===0?0:1);
var lbl=st===2?'Ολοκληρώθηκε':st===0?'Σε εξέλιξη':'Προγραμματισμένο';
h+='<div class="rh-rm-row"><span class="rh-rm-dot s'+st+'"></span>'
+'<div class="rh-rm-txt"><b>'+esc(n.t)+'</b>'+(n.d?'<small>'+esc(n.d)+'</small>':'')+'</div>'
+'<span class="rh-rm-pill s'+st+'">'+lbl+'</span></div>';
});
}
h+='<div class="rh-rm-note">Ό,τι ολοκληρώνεται εμφανίζεται εδώ για πέντε λεπτά αφότου ανοίξεις την εφαρμογή και μετά κρύβεται αυτόματα, ώστε η λίστα να δείχνει μόνο ό,τι πραγματικά εκκρεμεί.<br><br><b>Προεπισκόπηση.</b> Η ζωντανή ενημέρωση και το αυτόματο κρύψιμο δεν έχουν ενεργοποιηθεί ακόμη — προς το παρόν η λίστα είναι μόνο οπτική και δεν αλλάζει από τη συσκευή σου.</div>';
return h+'</div>';
}
function rhNotesCardHTML(){
rhNotesInit();
return '<div class="card"><h3>Feedback</h3>'+rhFbComposer()+rhFbList()+'</div>'+rhRoadmap();
}
function rhNotesRefresh(){
var w=document.getElementById('rh-notes-wrap');
if(w){w.innerHTML=rhNotesCardHTML();rhFbFilesRender();}
}
rhHelpPass();
rhFbFilesRender();
if(!window.__rhHelp1){
window.__rhHelp1=true;
}
/* ===== ΤΕΛΟΣ ΟΡΙΩΝ + FEEDBACK + ROADMAP v1 ===== */
