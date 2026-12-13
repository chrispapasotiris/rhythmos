/* ===== ΔΕΔΟΜΕΝΑ ΧΡΗΣΤΗ + ΔΙΑΤΑΞΗ ΚΑΡΤΩΝ ===== */
(function(){
var st=document.createElement('style');
st.textContent='.card.activity{position:relative}'
+'.card.activity>.rh-del-x{position:absolute;top:9px;right:9px;width:30px;height:30px;border-radius:9px;border:1px solid var(--line);background:var(--soft);color:var(--muted);font:700 .85rem/1 system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;z-index:6;padding:0;transition:.15s}'
+'.card.activity>.rh-del-x:hover{color:var(--danger);border-color:var(--danger)}'
+'.card.activity>.pill{position:absolute;bottom:12px;right:12px;margin:0;z-index:6}'
+'.card.activity .actions{padding-right:60px}'
+'.rh-inf-btn{flex:0 0 auto;min-width:44px;width:44px;padding:11px 0;font-size:1.2rem;line-height:1;font-weight:800}';
document.head.appendChild(st);
})();
var RH_ICON_EXPORT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;display:block;margin:0 auto 5px"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>';
var RH_ICON_IMPORT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;display:block;margin:0 auto 5px"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/><path d="M12 11v6"/><path d="M9 14l3 3 3-3"/></svg>';
function rhDataExport(){
try{
var raw=localStorage.getItem(STORE_KEY);
if(!raw){showToast('Δεν υπάρχουν δεδομένα για εξαγωγή.');return;}
var blob=new Blob([raw],{type:'application/json'});
var url=URL.createObjectURL(blob);
var a=document.createElement('a');
var d=new Date();
a.href=url;a.download='rhythmos-backup-'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'.json';
document.body.appendChild(a);a.click();a.remove();
setTimeout(function(){URL.revokeObjectURL(url);},1500);
showToast('Το αντίγραφο κατέβηκε.');
}catch(e){showToast('Αποτυχία εξαγωγής.');}
}
function rhDataImport(){
var inp=document.createElement('input');
inp.type='file';inp.accept='.json,application/json';inp.style.display='none';
document.body.appendChild(inp);
inp.onchange=function(){
var f=inp.files&&inp.files[0];
inp.remove();
if(!f)return;
var r=new FileReader();
r.onload=function(){
var txt=r.result,j;
if(txt.length>10*1024*1024){showToast('Το αρχείο είναι υπερβολικά μεγάλο (όριο 10 MB).');return;}
try{j=JSON.parse(txt);}catch(e){showToast('Το αρχείο δεν είναι έγκυρο JSON.');return;}
var v=(typeof rhValidateBackup==='function')?rhValidateBackup(j):{ok:false,error:'Ο επικυρωτής αντιγράφων δεν φορτώθηκε.'};
if(!v.ok){showToast('Μη έγκυρο αντίγραφο: '+v.error);return;}
openModal({title:'Εισαγωγή δεδομένων',
body:'<p>Θα αντικατασταθούν <b>ΟΛΑ</b> τα τωρινά δεδομένα με όσα περιέχει το αρχείο.</p><p class="note" style="margin-top:8px">Αρχείο: '+esc(f.name)+'</p>',
buttons:[
{text:'Άκυρο',class:'btn-ghost'},
{text:'Εισαγωγή',class:'btn-primary',onClick:function(){
var payload=JSON.stringify(j);
var done=function(){try{localStorage.setItem(STORE_KEY,payload);}catch(e){showToast('Αποτυχία αποθήκευσης.');return;}location.reload();};
if(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke){
window.__TAURI__.core.invoke('save_state',{json:payload}).then(done).catch(function(e){showToast('Ο native φρουρός απέρριψε το αντίγραφο: '+e);});
}else{done();}
}}]});
};
r.onerror=function(){showToast('Αποτυχία ανάγνωσης του αρχείου.');};
r.readAsText(f);
};
inp.click();
}
function rhDataPanelBuild(){
var panel=document.getElementById('gearPanel');
if(!panel||document.getElementById('gpData'))return;
var sec=document.createElement('div');
sec.className='gp-section';sec.id='gpData';
sec.innerHTML='<button type="button" class="gp-head" onclick="gpToggleSection(\'gpDataBody\')">'
+'<span>Δεδομένα χρήστη</span><span class="gp-arrow">▾</span></button>'
+'<div class="gp-body" id="gpDataBody">'
+'<p class="gp-note">Φύλαξε τα δεδομένα σου σε αρχείο ή επανέφερε τα από αντίγραφο.</p>'
+'<div class="gp-grid">'
+'<button type="button" class="gp-choice" onclick="rhDataImport()">'+RH_ICON_IMPORT+'<strong>Εισαγωγή</strong><small>Από αντίγραφο</small></button>'
+'<button type="button" class="gp-choice" onclick="rhDataExport()">'+RH_ICON_EXPORT+'<strong>Εξαγωγή</strong><small>Λήψη αντιγράφου</small></button>'
+'</div></div>';
var cfg=document.getElementById('bfCfg');
if(cfg&&cfg.parentNode===panel)panel.insertBefore(sec,cfg);else panel.appendChild(sec);
}
function rhGetCardIds(card){
var btns=card.querySelectorAll('.actions .btn');
for(var i=0;i<btns.length;i++){
var oc=btns[i].getAttribute('onclick')||'';
var m;
if((m=oc.match(/openFixedEditor\('([^']+)'\)/)))return {type:'fixed',id:m[1]};
if((m=oc.match(/rhStudyEditor\('([^']+)'\)/)))return {type:'course',id:m[1]};
}
return null;
}
function rhForceStart(type,id){
if(state.active)endSession(true);
doStart(type,id);
}
function rhCardLayoutPass(){
var main=document.querySelector('main');
if(!main)return;
Array.prototype.forEach.call(main.querySelectorAll('.card.activity'),function(card){
var ids=rhGetCardIds(card);
if(ids&&!card.querySelector('.rh-del-x')){
var delOc=ids.type==='fixed'?"deleteFixed('"+ids.id+"')":"rhCourseDel('"+ids.id+"')";
var delBtn=null;
var allBtns=card.querySelectorAll('.actions .btn');
for(var i=0;i<allBtns.length;i++){
if((allBtns[i].getAttribute('onclick')||'')===delOc){delBtn=allBtns[i];break;}
}
if(delBtn){
var x=document.createElement('button');
x.className='rh-del-x';x.textContent='✕';
x.setAttribute('aria-label','Διαγραφή');
x.setAttribute('onclick',delOc);
card.appendChild(x);
delBtn.parentNode.removeChild(delBtn);
}
}
var pill=card.querySelector('.activity-head .pill');
if(pill)card.appendChild(pill);
var isRunning=!!card.querySelector('.actions .btn[onclick*="stopActive"]');
if(ids&&!isRunning&&!card.querySelector('.rh-inf-btn')){
var acts=card.querySelector('.actions');
if(acts){
var inf=document.createElement('button');
inf.className='btn btn-ghost rh-inf-btn';
inf.textContent='∞';
inf.title='Έναρξη χωρίς όριο';
inf.setAttribute('aria-label','Έναρξη χωρίς όριο');
inf.setAttribute('onclick',"rhForceStart('"+ids.type+"','"+ids.id+"')");
var startBtn=null;
var actsBtns=acts.querySelectorAll('.btn');
for(var j=0;j<actsBtns.length;j++){
var oc=actsBtns[j].getAttribute('onclick')||'';
if(oc.indexOf('startFixed(')>=0||oc.indexOf('startCourse(')>=0){startBtn=actsBtns[j];break;}
}
if(startBtn)acts.insertBefore(inf,startBtn);else acts.appendChild(inf);
}
}
});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(rhDataPanelBuild,60);});
else setTimeout(rhDataPanelBuild,60);
/* ===== ΤΕΛΟΣ ===== */
