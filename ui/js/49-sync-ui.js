/* ===== SYNC UI v1 (S2) — QR pairing πάνω από LAN, δύο ρόλοι σε κάθε πλατφόρμα =====
   QR = ΜΟΝΟ το pairing envelope (RHYTHMOSLINK1). Το payload περνά κρυπτογραφημένο
   από τον native listener (Rust), ποτέ μέσα στο QR. jsQR + qrcode-generator vendored. */
(function(){
'use strict';
var root=null,stream=null,raf=0,lastScan=0,pollTimer=0,hostInfo=null,lastData='';
function el(id){return document.getElementById(id);}
function toast(m){if(typeof window.toast==='function')window.toast(m);else if(typeof window.showToast==='function')window.showToast(m);}
function invoke(cmd,args){
  if(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke)return window.__TAURI__.core.invoke(cmd,args);
  return Promise.reject(new Error('Το sync απαιτεί native build (Tauri), όχι browser.'));
}
function stopCamera(){
  if(raf){cancelAnimationFrame(raf);raf=0;}
  if(stream){stream.getTracks().forEach(function(t){t.stop();});stream=null;}
}
function close(){
  stopCamera();
  if(pollTimer){clearInterval(pollTimer);pollTimer=0;}
  if(hostInfo){invoke('sync_host_stop',{}).catch(function(){});hostInfo=null;}
  if(root)root.style.display='none';
}
function qrCanvas(text,avail){
  var ecc='H',qr;
  try{qr=window.qrcode(0,ecc);qr.addData(text);qr.make();}
  catch(e){qr=window.qrcode(0,'M');qr.addData(text);qr.make();}
  var n=qr.getModuleCount(),q=4,N=n+q*2;
  var box=Math.max(200,avail||Math.min(388,window.innerWidth-76));
  var cell=Math.max(2,Math.floor(box/N));var S=cell*N;
  var cv=document.createElement('canvas');cv.width=S;cv.height=S;
  var cx=cv.getContext('2d');
  cx.fillStyle='#ffffff';cx.fillRect(0,0,S,S);
  cx.fillStyle='#0b0d12';
  for(var r=0;r<n;r++)for(var c=0;c<n;c++)if(qr.isDark(r,c))cx.fillRect((c+q)*cell,(r+q)*cell,cell,cell);
  cv.style.width=S+'px';cv.style.height=S+'px';cv.style.display='block';cv.style.margin='0 auto';
  cv.setAttribute('role','img');cv.setAttribute('aria-label','QR pairing');
  return cv;
}
function hostView(){
  var body=el('syBody');
  body.innerHTML=bannerHTML()
    +'<div class="sy-qr" id="syQr"></div>'
    +'<div class="sy-code" id="syCode">Κωδικός: —</div>'
    +'<p class="sy-note sy-exp" id="syExp"></p>'
    +'<p class="sy-note">Ανέβασε τη φωτεινότητα στο μέγιστο και κράτα την οθόνη ανοιχτή όσο περιμένεις σκανάρισμα.</p>'
    +oldWayHTML()
    +'<div class="sy-foot"><button type="button" class="sy-close" id="syCancel">Κλείσιμο</button></div>';
  el('syCancel').onclick=close;wireOldWay();
  invoke('sync_host_start',{stateJson:JSON.stringify(window.state)}).then(function(info){
    hostInfo=info;
    var q=el('syQr');q.innerHTML='';
    try{q.appendChild(qrCanvas(info.envelope,Math.max(200,q.clientWidth-20)));}
    catch(err){q.innerHTML='<span style="color:#dc2626;font-size:.8rem">Αποτυχία δημιουργίας QR: '+String(err&&err.message||err)+'</span>';}
    var tk=String(info.token||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase();
    var ce=el('syCode');if(ce)ce.textContent='Κωδικός: '+(tk.slice(0,4)+'-'+tk.slice(4,8));
    var until=new Date(info.expires).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'});
    var e0=el('syExp');if(e0)e0.textContent='Παράθυρο ανοιχτό έως '+until+' — σκάναρε το QR με την άλλη συσκευή (μία χρήση).';
    var tick=function(){
      if(Date.now()>=info.expires){close();toast('Το QR έληξε. Άνοιξε νέο sync.');}
    };
    tick();
    pollTimer=setInterval(function(){
      tick();
      invoke('sync_host_take',{}).then(function(inc){
        if(!inc)return;
        clearInterval(pollTimer);pollTimer=0;
        var merged=window.rhSync.merge(window.state,JSON.parse(inc));
        window.state=merged;saveState();render();
        invoke('sync_host_stop',{}).catch(function(){});hostInfo=null;
        close();toast('Συγχρονίστηκε με τη άλλη συσκευή.');
      }).catch(function(){});
    },1000);
  }).catch(function(e){body.innerHTML='<p class="sy-err">'+String(e&&e.message||e)+'</p><p class="sy-note">Αν μπλοκάρει το firewall ή είσαι σε ξένο δίκτυο: πάτα «Σκάναρε QR» και άλλαξε ρόλο.</p><div class="sy-actions"><button type="button" class="btn btn-ghost" id="syBack">Πίσω</button></div>';el('syBack').onclick=rolesView;});
}
function scanView(){
  stopCamera();
  var body=el('syBody');
  body.innerHTML=bannerHTML()
    +'<div class="sy-step"><span class="sy-num">1</span><div class="sy-stepbody">'
    +'<strong>Σκάναρε το QR της άλλης συσκευής</strong>'
    +'<p class="sy-note" id="syCamStat">Κάμερα ανενεργή</p>'
    +'<video id="syVideo" playsinline muted class="sy-video" style="display:none"></video>'
    +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="syCamGo">Άνοιγμα κάμερας</button>'
    +'<button type="button" class="btn btn-ghost" id="syCamStop">Διακοπή</button>'
    +'<button type="button" class="btn btn-ghost" id="syTorch">Φακός</button>'
    +'<button type="button" class="btn btn-ghost" id="syPhoto">Από φωτογραφία</button></div>'
    +'</div></div>'
    +'<div class="sy-step"><span class="sy-num">2</span><div class="sy-stepbody">'
    +'<strong>Κωδικός που δείχνει η άλλη συσκευή</strong>'
    +'<input id="syCodeIn" class="sy-codein" maxlength="9" placeholder="π.χ. ABCD-2345" autocomplete="off" spellcheck="false">'
    +'</div></div>'
    +'<button type="button" class="sy-sync" id="syVerify" disabled>✓ Συγχρονισμός και των δύο συσκευών</button>'
    +'<p class="sy-note" id="syStat">Σκάναρε το QR ή γράψε τον κωδικό για να ξεκλειδώσει ο συγχρονισμός.</p>'
    +'<input type="file" id="syFile" accept="image/*" style="display:none">'
    +oldWayHTML()
    +'<div class="sy-foot"><button type="button" class="sy-close" id="syBack2">Πίσω</button><button type="button" class="sy-close" id="syCloseScan">Κλείσιμο</button></div>';
  var pendingEnv=null,codeReady=false;
  function stat(m){var s=el('syStat');if(s)s.textContent=m;}
  function camStat(m){var s=el('syCamStat');if(s)s.textContent=m;}
  function ready(){var b=el('syVerify');if(b)b.disabled=!(pendingEnv||codeReady);}
  function capturedQR(env){
    pendingEnv=env;codeReady=false;stopCamera();
    var v=el('syVideo');if(v)v.style.display='none';
    camStat('Κάμερα ανενεργή — QR ελήφθη ✓');
    stat('QR ελήφθη ✓ — πάτα «Συγχρονισμός και των δύο συσκευών».');ready();
  }
  el('syBack2').onclick=function(){stopCamera();rolesView();};
  el('syCloseScan').onclick=close;wireOldWay();
  el('syCamStop').onclick=function(){stopCamera();var v=el('syVideo');if(v)v.style.display='none';camStat('Κάμερα ανενεργή');};
  el('syPhoto').onclick=function(){el('syFile').click();};
  el('syFile').onchange=function(){
    var f=this.files&&this.files[0];this.value='';if(!f)return;
    var img=new Image();
    img.onload=function(){
      var cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
      var cx=cv.getContext('2d');cx.drawImage(img,0,0);
      var d=cx.getImageData(0,0,cv.width,cv.height);
      var r=window.jsQR(d.data,cv.width,cv.height,{inversionAttempts:'attemptBoth'});
      URL.revokeObjectURL(img.src);
      if(r&&r.data)capturedQR(r.data);else stat('Δεν βρέθηκε QR στη φωτογραφία.');
    };
    img.src=URL.createObjectURL(f);
  };
  el('syTorch').onclick=function(){
    if(!stream)return;
    var tr=stream.getVideoTracks()[0];
    tr.applyConstraints({advanced:[{torch:true}]}).catch(function(){toast('Ο φακός δεν υποστηρίζεται εδώ.');});
  };
  el('syCodeIn').oninput=function(){
    var v=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
    this.value=v.length>4?v.slice(0,4)+'-'+v.slice(4):v;
    codeReady=v.length===8;
    if(codeReady){pendingEnv=null;stat('Κωδικός έτοιμος ✓ — πάτα «Συγχρονισμός και των δύο συσκευών».');}
    else if(!pendingEnv)stat('Σκάναρε το QR ή γράψε τον κωδικό για να ξεκλειδώσει ο συγχρονισμός.');
    ready();
  };
  /* Η κάμερα ανοίγει ΜΟΝΟ μετά από ρητή ενέργεια χρήστη → το OS ρωτά άδεια */
  el('syCamGo').onclick=function(){
    navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},audio:false}).then(function(s){
      stream=s;
      var tr0=s.getVideoTracks()[0];
      if(tr0&&tr0.applyConstraints)tr0.applyConstraints({advanced:[{focusMode:'manual',focusDistance:0.72}]}).catch(function(){
        tr0.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(function(){});
      });
      var v=el('syVideo');v.style.display='block';v.srcObject=s;v.play();
      camStat('Κάμερα ενεργή — στόχευσε το QR (~30–90 εκ.).');
      var cv=document.createElement('canvas');
      var loop=function(ts){
        raf=requestAnimationFrame(loop);
        if(ts-lastScan<100)return; /* ~10 fps throttle */
        lastScan=ts;
        if(v.readyState<2)return;
        cv.width=v.videoWidth;cv.height=v.videoHeight;
        var cx=cv.getContext('2d');cx.drawImage(v,0,0);
        var d=cx.getImageData(0,0,cv.width,cv.height);
        var r=window.jsQR(d.data,cv.width,cv.height,{inversionAttempts:'attemptBoth'});
        if(r&&r.data&&r.data!==lastData){lastData=r.data;capturedQR(r.data);}
      };
      raf=requestAnimationFrame(loop);
    }).catch(function(){
      camStat('Κάμερα ανενεργή — δεν δόθηκε άδεια.');
      stat('Δεν δόθηκε πρόσβαση στην κάμερα. Γράψε τον κωδικό της άλλης οθόνης ή σκάναρε από φωτογραφία.');
    });
  };
  el('syVerify').onclick=function(){
    var b=el('syVerify');b.disabled=true;
    if(pendingEnv){gotEnvelope(pendingEnv);return;}
    if(codeReady){
      stat('Αναζήτηση συσκευής με τον κωδικό στο LAN…');
      invoke('sync_resolve_code',{code:el('syCodeIn').value}).then(function(env){
        gotEnvelope(env);
      }).catch(function(e){
        stat(String(e&&e.message||e));
        var b2=el('syVerify');if(b2)b2.disabled=false;
      });
    }
  };
}
function gotEnvelope(text){
  var env=window.rhSync.parseEnvelope(text);
  if(!env){toast('Μη έγκυρο ή ληγμένο QR sync.');return;}
  stopCamera();
  var body=el('syBody');
  body.innerHTML='<p class="sy-note">Σύνδεση με '+env.h+'…</p>';
  window.rhSync.push(text,JSON.stringify(window.state)).then(function(respTxt){
    var resp=JSON.parse(respTxt);
    if(resp.IDENTICAL){close();toast('Οι δύο συσκευές έχουν ήδη ίδια δεδομένα.');return;}
    var merged=window.rhSync.merge(window.state,resp.state);
    window.state=merged;saveState();render();
    close();toast('Συγχρονίστηκε με τη άλλη συσκευή.');
  }).catch(function(e){
    body.innerHTML='<p class="sy-err">'+String(e&&e.message||e)+'</p><p class="sy-note">Αν οι συσκευές δεν βλέπονται μεταξύ τους (AP/client isolation σε router ή hotel Wi‑Fi), δοκίμασε hotspot χωρίς router. Αν μπλοκάρει firewall, άλλαξε ρόλο.</p><div class="sy-actions"><button type="button" class="btn btn-ghost" id="syBack4">Πίσω</button></div>';
    el('syBack4').onclick=rolesView;
  });
}
function bannerHTML(){
  return '<div class="sy-banner">Οι δύο συσκευές πρέπει να είναι στο <strong>ίδιο Wi‑Fi</strong>. Πατάς μία φορά Συγχρονισμός και ενημερώνονται <strong>και οι δύο</strong>. Δεν φεύγει τίποτα στο internet.</div>';
}
function oldWayHTML(){
  return '<details class="sy-old"><summary>Χωρίς κοινό δίκτυο; Μεταφορά με QR/αρχείο (παλιός τρόπος)</summary>'
    +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="syExpFile">Εξαγωγή αρχείου</button>'
    +'<button type="button" class="btn btn-ghost" id="syImpFile">Εισαγωγή αρχείου</button></div>'
    +'<input type="file" id="syImpInput" accept=".json,application/json" style="display:none">'
    +'<p class="sy-note">Το αρχείο είναι απλή JSON με τα δεδομένα σου — φύλαξέ το ιδιωτικά. Η εισαγωγή κάνει merge ανά record (νεότερο κερδίζει, οι διαγραφές μένουν).</p></details>';
}
function wireOldWay(){
  var ex=el('syExpFile'),im=el('syImpFile'),inp=el('syImpInput');
  if(ex)ex.onclick=function(){
    var blob=new Blob([JSON.stringify(window.state)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='rhythmos-sync-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
    toast('Το αρχείο αποθηκεύτηκε.');
  };
  if(im&&inp){
    im.onclick=function(){inp.click();};
    inp.onchange=function(){
      var f=this.files&&this.files[0];this.value='';if(!f)return;
      var rd2=new FileReader();
      rd2.onload=function(){
        try{
          var obj=JSON.parse(String(rd2.result));
          if(!obj||typeof obj!=='object')throw new Error('μη έγκυρο αρχείο');
          window.state=window.rhSync.merge(window.state,obj);
          saveState();render();
          toast('Το αρχείο συγχωνεύτηκε (νεότερο κερδίζει).');
        }catch(e){toast('Αποτυχία εισαγωγής: '+String(e&&e.message||e));}
      };
      rd2.readAsText(f);
    };
  }
}
function rolesView(){
  stopCamera();
  if(pollTimer){clearInterval(pollTimer);pollTimer=0;}
  if(hostInfo){invoke('sync_host_stop',{}).catch(function(){});hostInfo=null;}
  el('syBody').innerHTML=bannerHTML()
    +'<div class="sy-rolesrow">'
    +'<button type="button" class="sy-go sy-go-primary" id="syScan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>Σκάναρε QR ή βάλε κωδικό άλλης συσκευής</button>'
    +'<button type="button" class="sy-go sy-go-ghost" id="syHost"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>Δείξε QR και κωδικό επαλήθευσης σε αυτή τη συσκευή</button>'
    +'</div>'
    +oldWayHTML()
    +'<div class="sy-foot"><button type="button" class="sy-close" id="syCloseRoles">Κλείσιμο</button></div>';
  el('syHost').onclick=hostView;
  el('syScan').onclick=scanView;
  el('syCloseRoles').onclick=close;wireOldWay();
}
function place(){
  if(!root)return;
  var card=root.querySelector('.sy-card'),b=document.getElementById('syncBtn');
  var vw=window.innerWidth,vh=window.innerHeight,w=Math.min(420,vw-24);
  var r=b?b.getBoundingClientRect():{left:vw-52,right:vw-12,bottom:56};
  var right=Math.max(12+w,Math.min(vw-12,r.right)),left=right-w;
  var top=Math.max(12,Math.min(r.bottom+10,vh-96));
  card.style.left=left+'px';card.style.top=top+'px';card.style.width=w+'px';
  var body=card.querySelector('#syBody');
  if(body)body.style.maxHeight=Math.max(140,vh-top-70)+'px';
  var cx=(r.left+r.right)/2-left;
  card.style.setProperty('--sy-caret',Math.max(20,Math.min(w-20,cx))+'px');
}
window.addEventListener('resize',function(){if(root&&root.style.display==='block')place();});
function open(){
  if(!root){
    root=document.createElement('div');root.id='syRoot';root.className='sy-overlay';
    root.innerHTML='<div class="sy-card"><div class="sy-head"><strong>Συγχρονισμός</strong><button type="button" class="sy-x" aria-label="Κλείσιμο">✕</button></div><div id="syBody"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click',function(e){if(e.target===root)close();});
    root.querySelector('.sy-x').onclick=close;
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.style.display==='block')close();});
  }
  root.style.display='block';
  rolesView();place();
}
window.openSyncPanel=open;
/* εικονίδιο sync στο header, πριν το γρανάζι — σε ΟΛΕΣ τις πλατφόρμες */
var gear=document.querySelector('.gear-btn');
if(gear){
  var b=document.createElement('button');
  b.className='sync-btn';b.id='syncBtn';
  b.setAttribute('aria-label','Sync συσκευών');
  b.title='Sync συσκευών (τοπικό δίκτυο)';
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5"/><path d="M18 3v4h-4"/><path d="M20 12a8 8 0 0 1-14 5"/><path d="M6 21v-4h4"/></svg>';
  b.onclick=open;
  gear.parentNode.insertBefore(b,gear);
}
})();
