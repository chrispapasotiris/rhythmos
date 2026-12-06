/* ===== ΣΤΑΘΕΡΟΤΗΤΑ & ΑΝΤΙΓΡΑΦΑ v1 (native) =====
   Αντικαθιστά το παλιό "safe mode" panel που στηριζόταν σε service worker
   και φάκελο good/. Σε native εφαρμογή η σταθερότητα εξασφαλίζεται από:
   - τον signed updater της Rust (rollback σε αποτυχία),
   - τα τοπικά αντίγραφα δεδομένων (export/import με επικύρωση).
   Το chrome του panel διατηρείται ίδιο με το παλιό για οπτική συνέχεια. */
'use strict';

function rhValidateBackup(j){
  var MAX_ITEMS=50000, MAX_STR=20000, MAX_DEPTH=14;
  if(!j||typeof j!=='object'||Array.isArray(j))return{ok:false,error:'δεν είναι αντικείμενο δεδομένων'};
  var arrays=['logs','fixedDefs','monthlyDefs','courses','reminders'];
  for(var i=0;i<arrays.length;i++){
    if(!Array.isArray(j[arrays[i]]))return{ok:false,error:'λείπει ή δεν είναι πίνακας: '+arrays[i]};
    if(j[arrays[i]].length>MAX_ITEMS)return{ok:false,error:'υπερβολικά πολλά στοιχεία στο '+arrays[i]};
  }
  if(j.settings&&(typeof j.settings!=='object'||Array.isArray(j.settings)))return{ok:false,error:'μη έγκυρα settings'};
  for(var l=0;l<j.logs.length;l++){
    var g=j.logs[l];
    if(!g||typeof g!=='object')return{ok:false,error:'μη έγκυρη καταγραφή #'+l};
    if(typeof g.type!=='string'||typeof g.id!=='string')return{ok:false,error:'μη έγκυρος τύπος/ταυτότητα καταγραφής #'+l};
    if(typeof g.start!=='number'||typeof g.end!=='number'||typeof g.dur!=='number'||!isFinite(g.start)||!isFinite(g.end)||!isFinite(g.dur))return{ok:false,error:'μη έγκυροι χρόνοι καταγραφής #'+l};
  }
  for(var c=0;c<j.courses.length;c++){
    var k=j.courses[c];
    if(!k||typeof k!=='object'||typeof k.id!=='string'||typeof k.name!=='string')return{ok:false,error:'μη έγκυρο μάθημα #'+c};
  }
  for(var r=0;r<j.reminders.length;r++){
    var m=j.reminders[r];
    if(!m||typeof m!=='object'||typeof m.id!=='string'||typeof m.name!=='string'||typeof m.intervalMin!=='number'||!isFinite(m.intervalMin))return{ok:false,error:'μη έγκυρη υπενθύμιση #'+r};
  }
  var bad=null;
  (function walk(v,d){
    if(bad||d>MAX_DEPTH){bad=bad||'υπερβολικό βάθος δεδομένων';return;}
    if(typeof v==='string'){if(v.length>MAX_STR)bad='υπερβολικά μεγάλο κείμενο ('+v.length+' χαρακτήρες)';return;}
    if(typeof v==='number'){if(!isFinite(v))bad='μη έγκυρος αριθμός';return;}
    if(v&&typeof v==='object'){
      if(Array.isArray(v)){for(var i=0;i<v.length;i++)walk(v[i],d+1);}
      else{for(var key in v)if(Object.prototype.hasOwnProperty.call(v,key))walk(v[key],d+1);}
    }
  })(j,0);
  if(bad)return{ok:false,error:bad};
  return{ok:true,error:''};
}

function safeExport(){if(typeof rhDataExport==='function')rhDataExport();}

function safeSettings(){
  var old=document.getElementById('safePanel');if(old)old.remove();
  var v=(typeof APP_VERSION!=='undefined')?APP_VERSION:'άγνωστη';
  var p=document.createElement('div');p.id='safePanel';
  p.style.cssText='position:fixed;inset:0;z-index:390;background:rgba(0,0,0,.7);display:flex;align-items:flex-end;justify-content:center';
  p.innerHTML='<div style="width:100%;max-width:430px;background:#1e1e2e;color:#fff;border-radius:28px 28px 0 0;padding:18px 18px 26px;font-family:system-ui,sans-serif">'
    +'<h3 style="margin:0 0 6px;font-size:1.1rem">Σταθερότητα &amp; αντίγραφα</h3>'
    +'<p style="margin:0 0 14px;font-size:.82rem;opacity:.75">Έκδοση εφαρμογής: '+esc(v)+'. Τα δεδομένα σου μένουν στη συσκευή. Η ενημέρωση εγκαθίσταται μόνο με επαληθευμένη υπογραφή και άθροισμα ελέγχου.</p>'
    +'<button style="display:block;width:100%;margin-bottom:8px;padding:12px;border:none;border-radius:14px;background:#6366f1;color:#fff;font:700 .9rem system-ui,sans-serif" onclick="document.getElementById(\'safePanel\').remove();checkForUpdate();">Έλεγχος ενημερώσεων</button>'
    +'<button style="display:block;width:100%;margin-bottom:8px;padding:12px;border:none;border-radius:14px;background:#333a55;color:#fff;font:700 .9rem system-ui,sans-serif" onclick="safeExport()">Εξαγωγή αντιγράφου</button>'
    +'<button style="display:block;width:100%;margin-bottom:8px;padding:12px;border:none;border-radius:14px;background:#335533;color:#fff;font:700 .9rem system-ui,sans-serif" onclick="document.getElementById(\'safePanel\').remove();rhDataImport();">Εισαγωγή backup</button>'
    +'<button style="display:block;width:100%;padding:12px;border:none;border-radius:14px;background:#553333;color:#fff;font:700 .9rem system-ui,sans-serif" onclick="document.getElementById(\'safePanel\').remove()">Κλείσιμο</button></div>';
  p.onclick=function(e){if(e.target===p)p.remove();};
  document.body.appendChild(p);
}
window.safeSettings=safeSettings;
window.safeExport=safeExport;
window.rhValidateBackup=rhValidateBackup;

/* Durable restore: αν το localStorage είναι άδειο (π.χ. καθαρισμός webview)
   και υπάρχει durable αντίγραφο στη Rust, επαναφορά μία φορά πριν το boot. */
(function(){
  if(!(window.__TAURI__&&window.__TAURI__.core))return;
  try{
    if(localStorage.getItem(STORE_KEY))return;
    if(sessionStorage.getItem('rh-restore-tried'))return;
    sessionStorage.setItem('rh-restore-tried','1');
    window.__TAURI__.core.invoke('load_state').then(function(txt){
      if(txt){localStorage.setItem(STORE_KEY,txt);location.reload();}
    }).catch(function(e){console.warn('durable restore failed:',e);});
  }catch(e){}
})();
/* ===== ΤΕΛΟΣ ΣΤΑΘΕΡΟΤΗΤΑΣ v1 ===== */
