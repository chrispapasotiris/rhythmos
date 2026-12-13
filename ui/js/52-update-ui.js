/* ===== UPDATE UI v2 — προσωρινή άδεια internet ΑΝΑ ενέργεια (κόβεται μετά),
   σταθερό popover κάτω από το #updateBtn, minimize σε pill (desktop),
   σφάλματα ΜΟΝΟ ως toast. Ο Rust πυρήνας επαληθεύει ΠΡΙΝ εγκαταστήσει. ===== */
(function(){
'use strict';
var root=null,pill=null,unlisten=null,minimized=false,avail=null,prog={received:0,total:0};
function el(id){return document.getElementById(id);}
function inv(c,a){
  if(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke)return window.__TAURI__.core.invoke(c,a||{});
  return Promise.reject(new Error('Οι ενημερώσεις απαιτούν native build (Tauri).'));
}
function fmtB(n){if(n==null)return '—';return n>1048576?(n/1048576).toFixed(1)+' MB':Math.round(n/1024)+' KB';}
function fmtT(s){if(s==null||!isFinite(s))return '—';s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function friendly(e){
  var m=String(e&&e.message||e);
  if(/api-rate-limit|rate limit/i.test(m))return 'Όριο αιτημάτων στο GitHub — δοκίμασε σε λίγο.';
  if(/android-handoff/.test(m))return 'Η εγκατάσταση χρειάζεται επιβεβαίωση στον installer του συστήματος.';
  var h=m.match(/HTTP (\d{3})/);
  if(h)return h[1]==='404'?'Δεν υπάρχει ακόμα δημοσιευμένο release.':'HTTP '+h[1]+' — δοκίμασε αργότερα.';
  m=m.replace(/url=\S+/g,'').replace(/step=[\w-]+/g,'').replace(/\s+/g,' ').trim();
  return m.slice(0,120)||'Άγνωστο σφάλμα.';
}
function say(m){if(typeof window.showToast==='function')window.showToast(m);else if(typeof window.toast==='function')window.toast(m);}
function desktop(){return !!(window.rhShellIsOn&&window.rhShellIsOn());}
function stopListen(){if(unlisten){unlisten();unlisten=null;}}
function close(){stopListen();minimized=false;if(root)root.style.display='none';if(pill)pill.style.display='none';}
function place(){
  if(!root)return;
  var card=root.querySelector('.sy-card'),b=el('updateBtn');
  if(window.innerWidth<=700){card.style.left='';card.style.top='';card.style.width='';card.style.removeProperty('--sy-caret');return;}
  var vw=window.innerWidth,vh=window.innerHeight,w=Math.min(380,vw-24);
  var r=b?b.getBoundingClientRect():{left:vw-52,right:vw-12,bottom:56};
  var right=Math.max(12+w,Math.min(vw-12,r.right)),left=right-w;
  var top=Math.max(12,Math.min(r.bottom+10,vh-280));
  card.style.left=left+'px';card.style.top=top+'px';card.style.width=w+'px';
  var cx=(r.left+r.right)/2-left;
  card.style.setProperty('--sy-caret',Math.max(20,Math.min(w-20,cx))+'px');
}
window.addEventListener('resize',function(){if(root&&root.style.display==='block'&&!minimized)place();});
function body(html){var b=el('upBody');if(b)b.innerHTML=html;}
function rollbackBtn(){
  inv('rollback_info').then(function(v){
    var b=el('upRoll');if(!b)return;
    if(v){b.style.display='';b.textContent='Επαναφορά σε '+v;b.onclick=rollback;}
    else b.style.display='none';
  }).catch(function(){});
}
function idle(){
  avail=null;
  body('<div class="sy-actions"><button type="button" class="btn btn-primary" id="upCheck">Έλεγχος τώρα (προσωρινή άδεια)</button>'
    +'<button type="button" class="btn btn-ghost" id="upRoll" style="display:none">Επαναφορά</button></div>');
  el('upCheck').onclick=doCheck;
  rollbackBtn();
}
/* Η άδεια ανοίγει ΜΟΝΟ για τη διάρκεια της ενέργειας και κόβεται αμέσως μετά. */
function withConsent(fn){
  return inv('set_internet_consent',{allowed:true}).then(fn).then(function(r){
    return inv('set_internet_consent',{allowed:false}).catch(function(){}).then(function(){return r;});
  },function(e){
    return inv('set_internet_consent',{allowed:false}).catch(function(){}).then(function(){throw e;});
  });
}
function doCheck(){
  body('<p class="sy-note">Έλεγχος…</p>');
  withConsent(function(){return inv('check_update');}).then(function(info){
    try{localStorage.setItem('rh_last_check',String(Date.now()));}catch(e){}
    var lc=el('upLast');if(lc)lc.textContent=new Date().toLocaleString('el-GR');
    if(!info.available){idle();say('Είσαι ενημερωμένος (τρέχουσα '+info.version+').');return;}
    avail=info;showAvailable();
  }).catch(function(e){
    idle();say('Αποτυχία ελέγχου: '+friendly(e));
  });
}
function showAvailable(){
  body('<p class="sy-note"><strong>Νέα έκδοση '+avail.version+'</strong>'+(avail.size?' · '+fmtB(avail.size):'')
    +'<br>'+String(avail.notes||'').replace(/[<>&]/g,'')+'</p>'
    +'<div class="sy-actions"><button type="button" class="btn btn-primary" id="upGo">Εγκατάσταση ενημέρωσης (προσωρινή άδεια)</button></div>');
  el('upGo').onclick=doInstall;
}
function ringOff(pct){
  var c=el('upRing');if(!c)return;
  var C=2*Math.PI*15;
  c.setAttribute('stroke-dasharray',C.toFixed(1));
  c.setAttribute('stroke-dashoffset',(C*(1-Math.min(100,pct)/100)).toFixed(1));
}
function paintProgress(){
  var pct=prog.total?Math.min(100,Math.round(prog.received*100/prog.total)):0;
  var bar=el('upBar');if(bar)bar.style.width=pct+'%';
  var s=el('upStats');
  var txt=fmtB(prog.received)+' / '+fmtB(prog.total)+' · '+pct+'% · '+fmtB(prog.speed)+'/s · ETA '+fmtT(prog.eta);
  if(s)s.textContent=txt;
  var pt=el('upPillTitle');if(pt)pt.textContent='Λήψη ενημέρωσης… '+pct+'%';
  var ps=el('upPillSub');if(ps)ps.textContent=fmtB(prog.received)+' / '+fmtB(prog.total);
  ringOff(pct);
}
function showPill(){
  if(!pill){
    pill=document.createElement('div');pill.id='upPill';pill.className='up-pill';
    pill.innerHTML='<svg class="ring" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="none" stroke="var(--track)" stroke-width="3"/><circle id="upRing" cx="17" cy="17" r="15" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round" transform="rotate(-90 17 17)"/></svg>'
      +'<span class="t"><strong id="upPillTitle">Λήψη ενημέρωσης…</strong><span id="upPillSub">—</span></span>'
      +'<button type="button" id="upPillX" aria-label="Ακύρωση λήψης">✕</button>';
    document.body.appendChild(pill);
    pill.addEventListener('click',function(e){
      if(e.target.closest('#upPillX'))return;
      minimized=false;pill.style.display='none';
      if(root){root.style.display='block';place();}
    });
    el('upPillX').onclick=function(e){
      e.stopPropagation();
      inv('cancel_update').catch(function(){});
      stopListen();minimized=false;pill.style.display='none';
      if(root){root.style.display='block';place();}
      idle();say('Η λήψη ακυρώθηκε.');
    };
  }
  pill.style.display='flex';paintProgress();
}
function doInstall(){
  prog={received:0,total:0};
  body('<div class="pd-row" style="display:block"><div class="progress" style="height:8px"><span id="upBar" style="width:0%"></span></div>'
    +'<p class="sy-note" id="upStats" aria-live="polite">Ξεκινά…</p></div>'
    +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="upCancel">Ακύρωση λήψης</button>'
    +(desktop()?'<button type="button" class="btn btn-ghost" id="upMin">Σμίκρυνση</button>':'')+'</div>');
  el('upCancel').onclick=function(){inv('cancel_update').catch(function(){});};
  var mn=el('upMin');if(mn)mn.onclick=function(){minimized=true;if(root)root.style.display='none';showPill();};
  if(window.__TAURI__.event&&window.__TAURI__.event.listen){
    window.__TAURI__.event.listen('update-progress',function(ev){
      var p=ev.payload||{};
      prog.received=p.received||0;prog.total=p.total||0;prog.speed=p.speed;prog.eta=p.eta;
      paintProgress();
    }).then(function(u){unlisten=u;}).catch(function(){});
  }
  withConsent(function(){return inv('install_update');}).then(function(res){
    stopListen();minimized=false;if(pill)pill.style.display='none';
    if(!desktop()){handoff(res);return;}
    body('<p class="sy-note">'+String(res&&res.message||'Ολοκληρώθηκε.')+'</p>');
    say(String(res&&res.message||'Η ενημέρωση επαληθεύτηκε και εγκαταστάθηκε.').slice(0,120));
  }).catch(function(e){
    stopListen();minimized=false;if(pill)pill.style.display='none';
    if(avail)showAvailable();else idle();
    say('Αποτυχία: '+friendly(e));
  });
}
/* Android handoff: ο installer τρέχει στο σύστημα· η εφαρμογή ΜΕΝΕΙ ζωντανή και
   ελέγχει την εγκατεστημένη έκδοση. Μετά το replace, ο manifest receiver
   (MY_PACKAGE_REPLACED) ανοίγει μόνος του τον Ρυθμό στη νέα έκδοση. */
function handoff(res){
  var before=(document.querySelector('meta[name="app-version"]')||{}).content||'';
  body('<p class="sy-note">'+String(res&&res.message||'Ο installer του Android άνοιξε.')+'</p>'
   +'<p class="sy-note" id="upHand">Επιβεβαίωσε την εγκατάσταση στο παράθυρο του Android. Μόλις ολοκληρωθεί, ο Ρυθμός <strong>ανοίγει μόνος του</strong> στη νέα έκδοση — δεν χρειάζεται χειροκίνητο άνοιγμα.</p>'
   +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="upAgain">Ξανά ο installer</button><button type="button" class="btn btn-ghost" id="upCheck">Έλεγχος έκδοσης</button></div>');
  el('upAgain').onclick=function(){inv('install_update').then(function(r){var h=el('upHand');if(h)h.textContent=String(r&&r.message||'Ο installer άνοιξε ξανά.');}).catch(function(e){say('Αποτυχία: '+friendly(e));});};
  var tries=0;
  var poll=setInterval(function(){
    tries++;
    inv('package_version').then(function(v){
      if(v&&before&&v!==before){
        clearInterval(poll);
        body('<p class="sy-note">Εγκαταστάθηκε η έκδοση '+v+'. Ο Ρυθμός επανεκκινεί μόνος του.</p>');
        say('Η ενημέρωση εγκαταστάθηκε — αυτόματη επανεκκίνηση.');
      }else if(tries>=40){
        clearInterval(poll);
        var h=el('upHand');
        if(h)h.textContent='Δεν ολοκληρώθηκε ακόμα. Αν δεις ειδοποίηση «δεν είναι συμβατό με την τρέχουσα έκδοση Android», το σύστημα απέρριψε το APK — έλεγξε Android 7.0+ και άδεια «εγκατάσταση άγνωστων εφαρμογών» για τον Ρυθμό.';
      }
    }).catch(function(){clearInterval(poll);});
  },3000);
  el('upCheck').onclick=function(){inv('package_version').then(function(v){var h=el('upHand');if(h)h.textContent='Εγκατεστημένη έκδοση τώρα: '+v+' (στόχος: '+before+').';}).catch(function(){});};
}
function rollback(){
  body('<p class="sy-note">Επαναφορά στην προηγούμενη έκδοση από το τοπικά αποθηκευμένο installer — χωρίς internet.</p>'
    +'<div class="sy-actions"><button type="button" class="btn btn-warn" id="upRollGo">Επαναφορά τώρα</button>'
    +'<button type="button" class="btn btn-ghost" id="upRollNo">Άκυρο</button></div>');
  el('upRollGo').onclick=function(){
    inv('rollback_update').then(function(res){
      body('<p class="sy-note">'+String(res&&res.message||'Ολοκληρώθηκε.')+'</p>');
      say('Έγινε επαναφορά στην προηγούμενη έκδοση.');
    }).catch(function(e){idle();say('Αποτυχία επαναφοράς: '+String(e&&e.message||e));});
  };
  el('upRollNo').onclick=idle;
}
function open(){
  if(!window.__TAURI__||!window.__TAURI__.core){say('Οι ενημερώσεις απαιτούν native build.');return;}
  if(!root){
    root=document.createElement('div');root.id='upRoot';root.className='sy-overlay';
    root.innerHTML='<div class="sy-card up-card"><div class="sy-head"><strong>Ενημερώσεις</strong>'
      +'<button type="button" class="sy-x" aria-label="Κλείσιμο">✕</button></div>'
      +'<p class="sy-note">Τελευταίος έλεγχος: <span id="upLast">—</span> · Μόνο GitHub, μόνο με προσωρινή άδειά σου.</p>'
      +'<div id="upBody"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click',function(e){if(e.target===root)close();});
    root.querySelector('.sy-x').onclick=close;
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.style.display==='block'&&!minimized)close();});
  }
  minimized=false;if(pill)pill.style.display='none';
  root.style.display='block';place();
  var lc=0;try{lc=+localStorage.getItem('rh_last_check')||0;}catch(e){}
  el('upLast').textContent=lc?new Date(lc).toLocaleString('el-GR'):'ποτέ';
  idle();
}
window.checkForUpdate=open;
})();
