/* ===== UPDATE UI v1 (φάση U) — ρητή άδεια internet (default OFF), live progress,
   cancel/retry, offline rollback. Ο πυρήνας (Rust) επαληθεύει ΠΡΙΝ εγκαταστήσει. ===== */
(function(){
'use strict';
var root=null,unlisten=null;
function el(id){return document.getElementById(id);}
function inv(c,a){return window.__TAURI__.core.invoke(c,a||{});}
function fmtB(n){if(n==null)return '—';return n>1048576?(n/1048576).toFixed(1)+' MB':Math.round(n/1024)+' KB';}
function fmtT(s){if(s==null||!isFinite(s))return '—';s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function say(m){if(typeof window.showToast==='function')window.showToast(m);}
function close(){
  if(unlisten){unlisten();unlisten=null;}
  if(root)root.style.display='none';
}
function consentRow(){
  return '<div class="pd-row"><span class="pd-name">Επιτρέπεται η χρήση internet για ενημερώσεις</span>'
    +'<button type="button" id="upConsent" class="switch" aria-label="Άδεια internet"></button></div>';
}
function syncConsent(){
  inv('get_internet_consent').then(function(on){
    var b=el('upConsent');if(b)b.classList.toggle('on',!!on);
  }).catch(function(){});
}
function open(){
  if(!window.__TAURI__||!window.__TAURI__.core){say('Οι ενημερώσεις απαιτούν native build.');return;}
  if(!root){
    root=document.createElement('div');root.id='upRoot';root.className='sy-overlay';
    root.innerHTML='<div class="sy-card"><div class="sy-head"><strong>Ενημερώσεις</strong><button type="button" class="sy-x" aria-label="Κλείσιμο">✕</button></div>'
      +consentRow()
      +'<p class="sy-note">Τελευταίος έλεγχος: <span id="upLast">—</span> · Μόνο GitHub, μόνο με την άδειά σου.</p>'
      +'<div class="sy-actions"><button type="button" class="btn btn-primary" id="upCheck">Έλεγχος τώρα</button>'
      +'<button type="button" class="btn btn-ghost" id="upRoll" style="display:none">Επαναφορά</button></div>'
      +'<div id="upBody"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click',function(e){if(e.target===root)close();});
    root.querySelector('.sy-x').onclick=close;
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.style.display==='block')close();});
    el('upConsent').onclick=function(){
      var on=!el('upConsent').classList.contains('on');
      inv('set_internet_consent',{allowed:on}).then(function(){
        el('upConsent').classList.toggle('on',on);
        if(window.state&&window.state.settings){window.state.settings.allowInternet=on;saveState();}
        say(on?'Επετράπηκε το internet για ενημερώσεις.':'Το internet για ενημερώσεις απενεργοποιήθηκε.');
      }).catch(function(e){say(String(e&&e.message||e));});
    };
    el('upCheck').onclick=check;
    el('upRoll').onclick=rollback;
  }
  root.style.display='block';
  var lc=0;try{lc=+localStorage.getItem('rh_last_check')||0;}catch(e){}
  el('upLast').textContent=lc?new Date(lc).toLocaleString('el-GR'):'ποτέ';
  syncConsent();
  inv('rollback_info').then(function(v){
    var b=el('upRoll');
    if(v){b.style.display='';b.textContent='Επαναφορά σε '+v;}else{b.style.display='none';}
  }).catch(function(){});
  el('upBody').innerHTML='';
}
function check(){
  var b=el('upBody');
  b.innerHTML='<p class="sy-note">Έλεγχος…</p>';
  inv('check_update').then(function(info){
    try{localStorage.setItem('rh_last_check',String(Date.now()));}catch(e){}
    el('upLast').textContent=new Date().toLocaleString('el-GR');
    if(!info.available){b.innerHTML='<p class="sy-note">Είσαι ενημερωμένος (τρέχουσα '+info.version+').</p>';return;}
    b.innerHTML='<p class="sy-note"><strong>Νέα έκδοση '+info.version+'</strong><br>'+String(info.notes||'').replace(/[<>&]/g,'')+'</p>'
      +(info.size?'<p class="sy-note">Μέγεθος: '+fmtB(info.size)+'</p>':'')
      +'<div class="sy-actions"><button type="button" class="btn btn-primary" id="upGo">Λήψη &amp; εγκατάσταση</button></div>';
    el('upGo').onclick=install;
  }).catch(function(e){
    b.innerHTML='<p class="sy-err">'+String(e&&e.message||e)+'</p>';
  });
}
function install(){
  var b=el('upBody');
  b.innerHTML='<div class="pd-row" style="display:block"><div class="progress" style="height:8px"><span id="upBar" style="width:0%"></span></div>'
    +'<p class="sy-note" id="upStats" aria-live="polite">Ξεκινά…</p></div>'
    +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="upCancel">Ακύρωση</button></div>';
  el('upCancel').onclick=function(){inv('cancel_update').catch(function(){});};
  if(window.__TAURI__.event&&window.__TAURI__.event.listen){
    window.__TAURI__.event.listen('update-progress',function(ev){
      var p=ev.payload||{};
      var pct=p.total?Math.min(100,Math.round(p.received*100/p.total)):0;
      var bar=el('upBar');if(bar)bar.style.width=pct+'%';
      var s=el('upStats');
      if(s)s.textContent=fmtB(p.received)+' / '+fmtB(p.total)+' · '+pct+'% · '+fmtB(p.speed)+'/s · ETA '+fmtT(p.eta);
    }).then(function(u){unlisten=u;}).catch(function(){});
  }
  inv('install_update').then(function(res){
    if(unlisten){unlisten();unlisten=null;}
    b.innerHTML='<p class="sy-note">'+String(res.message||'Ολοκληρώθηκε.')+'</p>';
    say('Η ενημέρωση επαληθεύτηκε και εγκαταστάθηκε.');
  }).catch(function(e){
    if(unlisten){unlisten();unlisten=null;}
    b.innerHTML='<p class="sy-err">'+String(e&&e.message||e)+'</p>'
      +'<div class="sy-actions"><button type="button" class="btn btn-primary" id="upRetry">Ξανά</button></div>'
      +'<p class="sy-note">Αποτυχία εγκατάστασης; Το επαληθευμένο αρχείο μένει staged για χειροκίνητη εγκατάσταση· η προηγούμενη έκδοση παραμένει διαθέσιμη για επαναφορά χωρίς internet.</p>';
    el('upRetry').onclick=install;
  });
}
function rollback(){
  var b=el('upBody');
  inv('rollback_info').then(function(v){
    if(!v){b.innerHTML='<p class="sy-err">Δεν υπάρχει αποθηκευμένη προηγούμενη έκδοση.</p>';return;}
    b.innerHTML='<p class="sy-note">Θα επανέλθει η έκδοση <strong>'+v+'</strong> από το τοπικά αποθηκευμένο installer — χωρίς internet.</p>'
      +'<div class="sy-actions"><button type="button" class="btn btn-warn" id="upRollGo">Επαναφορά τώρα</button></div>';
    el('upRollGo').onclick=function(){
      inv('rollback_update').then(function(res){
        b.innerHTML='<p class="sy-note">'+String(res.message||'Ολοκληρώθηκε.')+'</p>';
      }).catch(function(e){b.innerHTML='<p class="sy-err">'+String(e&&e.message||e)+'</p>';});
    };
  }).catch(function(e){b.innerHTML='<p class="sy-err">'+String(e&&e.message||e)+'</p>';});
}
window.checkForUpdate=open;
})();
