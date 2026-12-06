/* ===== SYNC UI v1 (S2) — QR pairing πάνω από LAN, δύο ρόλοι σε κάθε πλατφόρμα =====
   QR = ΜΟΝΟ το pairing envelope (RHYTHMOSLINK1). Το payload περνά κρυπτογραφημένο
   από τον native listener (Rust), ποτέ μέσα στο QR. jsQR + qrcode-generator vendored. */
(function(){
'use strict';
var root=null,stream=null,raf=0,lastScan=0,pollTimer=0,hostInfo=null,lastData='';
function el(id){return document.getElementById(id);}
function toast(m){if(typeof window.toast==='function')window.toast(m);else if(typeof window.showToast==='function')window.showToast(m);}
function invoke(cmd,args){return window.__TAURI__.core.invoke(cmd,args);}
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
  body.innerHTML='<p class="sy-note">Η άλλη συσκευή σκανάρει αυτό το QR. Μόνο τοπικό δίκτυο — τίποτα δεν φεύγει στο internet.</p>'
    +'<div class="sy-qr" id="syQr"><span style="color:#0b0d12;font-size:.8rem">Δημιουργία QR…</span></div>'
    +'<p class="sy-note" id="syExp"></p>'
    +'<p class="sy-note">Ανέβασε τη φωτεινότητα της οθόνης στο μέγιστο για καλύτερη σάρωση.</p>'
    +'<p class="sy-note">Κράτα την οθόνη ανοιχτή και την εφαρμογή στο προσκήνιο όσο περιμένεις σκανάρισμα.</p>'
    +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="syCancel">Ακύρωση</button></div>';
  el('syCancel').onclick=close;
  invoke('sync_host_start',{stateJson:JSON.stringify(window.state)}).then(function(info){
    hostInfo=info;
    var q=el('syQr');q.innerHTML='';
    try{q.appendChild(qrCanvas(info.envelope,Math.max(200,q.clientWidth-20)));}
    catch(err){q.innerHTML='<span style="color:#dc2626;font-size:.8rem">Αποτυχία δημιουργίας QR: '+String(err&&err.message||err)+'</span>';}
    var tick=function(){
      var left=Math.max(0,Math.round((info.expires-Date.now())/1000));
      var e=el('syExp');if(e)e.textContent='Ισχύει για '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+' · μία χρήση';
      if(left<=0){close();toast('Το QR έληξε. Άνοιξε νέο sync.');}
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
  var body=el('syBody');
  body.innerHTML='<video id="syVideo" playsinline muted class="sy-video"></video>'
    +'<p class="sy-note">Στόχευσε το QR της άλλης συσκευής (απόσταση ~30–90 εκ.).</p>'
    +'<div class="sy-actions"><button type="button" class="btn btn-ghost" id="syTorch">Φακός</button>'
    +'<button type="button" class="btn btn-ghost" id="syPhoto">Από φωτογραφία</button>'
    +'<button type="button" class="btn btn-ghost" id="syBack2">Πίσω</button></div>'
    +'<input type="file" id="syFile" accept="image/*" style="display:none">';
  el('syBack2').onclick=function(){stopCamera();rolesView();};
  el('syPhoto').onclick=function(){el('syFile').click();};
  el('syFile').onchange=function(){
    var f=this.files&&this.files[0];if(!f)return;
    var img=new Image();
    img.onload=function(){
      var cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
      var cx=cv.getContext('2d');cx.drawImage(img,0,0);
      var d=cx.getImageData(0,0,cv.width,cv.height);
      var r=window.jsQR(d.data,cv.width,cv.height,{inversionAttempts:'attemptBoth'});
      URL.revokeObjectURL(img.src);
      if(r&&r.data)gotEnvelope(r.data);else toast('Δεν βρέθηκε QR στη φωτογραφία.');
    };
    img.src=URL.createObjectURL(f);
  };
  el('syTorch').onclick=function(){
    if(!stream)return;
    var tr=stream.getVideoTracks()[0];
    tr.applyConstraints({advanced:[{torch:true}]}).catch(function(){toast('Ο φακός δεν υποστηρίζεται εδώ.');});
  };
  var startCam=function(){
  navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},audio:false}).then(function(s){
    stream=s;
    var tr0=s.getVideoTracks()[0];
    if(tr0&&tr0.applyConstraints)tr0.applyConstraints({advanced:[{focusMode:'manual',focusDistance:0.72}]}).catch(function(){
      tr0.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(function(){});
    });
    var v=el('syVideo');v.style.display='block';v.srcObject=s;v.play();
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
      if(r&&r.data&&r.data!==lastData){lastData=r.data;gotEnvelope(r.data);}
    };
    raf=requestAnimationFrame(loop);
  }).catch(function(){
    body.innerHTML='<p class="sy-err">Δεν δόθηκε πρόσβαση στην κάμερα.</p><p class="sy-note">Μπορείς να σκανάρεις από φωτογραφία, ή να αλλάξεις ρόλο («Δείξε QR») και να σκανάρει η άλλη συσκευή.</p><div class="sy-actions"><button type="button" class="btn btn-ghost" id="syBack3">Πίσω</button></div>';
    el('syBack3').onclick=rolesView;
  });
  };
  /* Η κάμερα ανοίγει ΜΟΝΟ μετά από ρητή ενέργεια χρήστη → το OS ρωτά άδεια */
  var gate=document.createElement('div');
  gate.innerHTML='<p class="sy-note">Η κάμερα ανοίγει μόνο αφού το επιτρέψεις. Θα ζητηθεί άδεια από τη συσκευή.</p><div class="sy-actions"><button type="button" class="btn btn-primary" id="syCamGo">Άνοιγμα κάμερας</button></div>';
  body.insertBefore(gate,body.firstChild);
  el('syCamGo').onclick=function(){gate.remove();startCam();};
  var v0=el('syVideo');if(v0)v0.style.display='none';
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
function rolesView(){
  stopCamera();
  if(pollTimer){clearInterval(pollTimer);pollTimer=0;}
  if(hostInfo){invoke('sync_host_stop',{}).catch(function(){});hostInfo=null;}
  el('syBody').innerHTML='<div class="sy-roles">'
    +'<button type="button" class="sy-role" id="syHost"><strong>Δείξε QR</strong><span>Αυτή η συσκευή φιλοξενεί· η άλλη σκανάρει και στέλνει.</span></button>'
    +'<button type="button" class="sy-role" id="syScan"><strong>Σκάναρε QR</strong><span>Αυτή η συσκευή στέλνει τα δικά της και παίρνει της άλλης.</span></button>'
    +'</div><p class="sy-note">Και οι δύο ρόλοι κάνουν merge ανά record (νεότερο κερδίζει, οι διαγραφές μένουν διαγραφές). Ίδιο Wi‑Fi/LAN απαιτείται.</p>';
  el('syHost').onclick=hostView;
  el('syScan').onclick=scanView;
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
    root.innerHTML='<div class="sy-card"><div class="sy-head"><strong>Sync συσκευών</strong><button type="button" class="sy-x" aria-label="Κλείσιμο">✕</button></div><div id="syBody"></div></div>';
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
