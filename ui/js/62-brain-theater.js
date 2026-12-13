/* ===== BRAINSTORMING THEATER — break-gated Intranet video streaming =====
   Ίδιος μηχανισμός θέασης με το Intranet (bridge v2): δανεικό read-only
   streamUri σε <video controls playsinline>, report{positionMs,completed},
   endSession στο κλείσιμο. Χωρίς αντίγραφα, χωρίς cache περιεχομένου, χωρίς δίκτυο.
   Επιτρέπεται ΜΟΝΟ όσο τρέχει διάλειμμα· μόλις τελειώσει, κλείνει μόνο του
   και γυρίζει στην οθόνη του Pomodoro. */
(function(){
'use strict';
var root=null,timer=null,queue=[],qi=0,cur=null,lastRep=0,armed=false,cats=[];
function el(id){return document.getElementById(id);}
function iv(m,a){if(!(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke))return Promise.reject(new Error('native'));return window.__TAURI__.core.invoke(m,a||{});}
function call(m,a){return iv('intranet_call',{method:m,args:JSON.stringify(a||{})}).then(function(t){
  var r=JSON.parse(t);
  if(r&&r.error)throw new Error(r.error);
  if(m==='categories')return (r&&r.categories)||[];
  if(m==='artists')return (r&&r.artists)||[];
  if(m==='videos'||m==='audio')return (r&&r.items)||[];
  return r;
});}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function inBreak(){var p=(typeof P==='function')?P():{};return p.phase==='break'||p.phase==='longbreak';}
function leftMs(){return (typeof pomoPhaseRemaining==='function')?Math.max(0,pomoPhaseRemaining()):0;}
function mmss(ms){var s=Math.ceil(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function stat(m){var s=el('btStat');if(s)s.textContent=m;}
function media(){return el('btMedia');}
function report(completed){
  if(!cur)return;
  var m=media();var pos=m?Math.round((m.currentTime||0)*1000):0;
  call('report',{id:cur.id,positionMs:pos,completed:!!completed}).catch(function(){});
}
function build(){
  if(el('rhBrainRoot')){root=el('rhBrainRoot');return;}
  root=document.createElement('div');
  root.id='rhBrainRoot';root.className='bt-root';
  root.innerHTML=
     '<div class="bt-head">'
    +  '<div class="bt-title"><span class="bt-dot"></span><strong>Brainstorming</strong><span class="bt-sub">βίντεο από το Intranet · μόνο στο διάλειμμα</span></div>'
    +  '<div class="bt-head-r"><span class="bt-left" id="btLeft" title="Υπόλοιπο διαλείμματος">—</span>'
    +  '<button type="button" class="bt-icon" id="btMute" aria-label="Σίγαση" title="Σίγαση">🔊</button>'
    +  '<button type="button" class="bt-icon" id="btClose" aria-label="Πίσω στο Pomodoro" title="Πίσω στο Pomodoro">✕</button></div>'
    +'</div>'
    +'<div class="bt-bar">'
    +  '<select id="btSrc" aria-label="Πηγή"><option value="favorites">Αγαπημένα</option><option value="category">Κατηγορία</option></select>'
    +  '<select id="btCat" aria-label="Κατηγορία" style="display:none"></select>'
    +  '<label class="bt-chk"><input type="checkbox" id="btUnseen" checked> μόνο αθέατα</label>'
    +  '<button type="button" class="btn btn-ghost bt-btn" id="btLoad">Φόρτωση</button>'
    +  '<button type="button" class="btn btn-ghost bt-btn" id="btNext">Επόμενο ▸</button>'
    +'</div>'
    +'<div class="bt-body">'
    +  '<div class="bt-list" id="btList"></div>'
    +  '<div class="bt-stage"><div class="bt-player" id="btPlayer"><div class="bt-empty">Διάλεξε βίντεο από τη λίστα — παίζει με δανεικά URIs, τα δεδομένα μένουν στο Intranet.</div></div>'
    +  '<p class="bt-stat" id="btStat"></p></div>'
    +'</div>'
    +'<div class="bt-foot"><button type="button" class="btn btn-primary" id="btBack">Πίσω στο Pomodoro</button><span class="bt-note" id="btNote">Όταν τελειώσει το διάλειμμα, το βίντεο κλείνει αυτόματα.</span></div>';
  document.body.appendChild(root);
  el('btClose').onclick=function(){close(false);};
  el('btBack').onclick=function(){close(false);};
  el('btMute').onclick=function(){var m=media();if(!m)return;m.muted=!m.muted;el('btMute').textContent=m.muted?'🔇':'';};
  el('btSrc').onchange=function(){el('btCat').style.display=el('btSrc').value==='category'?'':'none';};
  el('btLoad').onclick=load;
  el('btNext').onclick=function(){qi++;if(queue[qi])play(queue[qi]);else stat('Τέλος ουράς — φόρτωσε άλλα ή γύρνα στο Pomodoro.');};
}
function row(it){
  return '<button type="button" class="bt-row" data-id="'+esc(it.id)+'">'
    +(it.id?'<img src="rhmedia://art/'+encodeURIComponent(it.id)+'" alt="" loading="lazy">':'<span class="bt-ph">▸</span>')
    +'<span class="bt-t"><strong>'+esc(it.title)+'</strong>'
    +'<span>'+esc(it.category||it.artist||'')+(it.durationMs?' · '+Math.max(1,Math.round(it.durationMs/60000))+'′':'')+(it.seen?' · ✓':'')+'</span></span></button>';
}
function renderList(){
  var L=el('btList');
  L.innerHTML=queue.map(row).join('')||'<p class="bt-empty">Άδειο φίλτρο — άλλαξε πηγή ή κλείσε το «μόνο αθέατα».</p>';
  Array.prototype.forEach.call(L.querySelectorAll('.bt-row'),function(b){
    b.onclick=function(){
      var id=b.getAttribute('data-id');
      var it=queue.filter(function(x){return String(x.id)===id;})[0];
      if(it){qi=queue.indexOf(it);play(it);}
    };
  });
}
function load(){
  if(!inBreak()){stat('Το Brainstorming παίζει μόνο στο διάλειμμα.');return;}
  var src=el('btSrc').value;
  var args={source:src,unseenOnly:el('btUnseen').checked,limit:24};
  if(src==='category')args.id=el('btCat').value||undefined;
  stat('Φόρτωση από το Intranet…');
  call('videos',args).then(function(items){
    queue=items||[];qi=0;renderList();
    stat(queue.length?queue.length+' βίντεο — πάτα ένα για αναπαραγωγή.':'Άδειο φίλτρο.');
    if(queue.length)play(queue[0]);
  }).catch(function(e){stat('Σφάλμα γέφυρας: '+String(e&&e.message||e));});
}
function play(it){
  if(!inBreak()){stat('Το διάλειμμα τελείωσε — πίσω στο Pomodoro.');close(true);return;}
  cur=it;
  var Pp=el('btPlayer');
  Pp.innerHTML='<video id="btMedia" controls playsinline preload="metadata" src="rhmedia://stream/'+encodeURIComponent(it.id)+'"></video>';
  var m=media();
  m.muted=(el('btMute').textContent==='🔇');
  m.onended=function(){report(true);qi++;if(queue[qi]&&inBreak())play(queue[qi]);else{stat('Τέλος ουράς.');}};
  m.ontimeupdate=function(){var t=Date.now();if(t-lastRep>15000){lastRep=t;report(false);}};
  m.onpause=function(){report(false);};
  m.onerror=function(){stat('Το βίντεο δεν ανοίγει — έλεγξε ότι η Γέφυρα v2 είναι ενεργή στο Intranet.');};
  var pr=m.play();if(pr&&pr.catch)pr.catch(function(){stat('Η αναπαραγωγή μπλοκαρίστηκε — πάτα play στο βίντεο.');});
  Array.prototype.forEach.call(el('btList').querySelectorAll('.bt-row'),function(b){
    b.classList.toggle('on',b.getAttribute('data-id')===String(it.id));
  });
  stat('Παίζει: '+it.title+' (δανεικό URI — χωρίς αντίγραφα).');
}
function tick(){
  if(!root||root.style.display==='none')return;
  if(!inBreak()){close(true);return;}
  el('btLeft').textContent=mmss(leftMs());
}
function open(){
  build();
  root.style.display='flex';
  if(timer)clearInterval(timer);
  timer=setInterval(tick,1000);
  var bridge=window.rhIntranet&&window.rhIntranet.available&&window.rhIntranet.available();
  if(!bridge){
    el('btList').innerHTML='';
    el('btPlayer').innerHTML='<div class="bt-empty">Το Brainstorming χρειάζεται το <strong>Intranet</strong> με ενεργή <strong>Γέφυρα v2</strong>.<br>Στο Intranet: Συρτάρι → Σύνδεση με ρυθμό → Γέφυρα v2.<br><br><button type="button" class="btn btn-ghost" onclick="rhIntranet.open()">Άνοιγμα Intranet</button></div>';
    stat('Χωρίς γέφυρα δεν υπάρχει περιεχόμενο προς αναπαραγωγή.');
    el('btLeft').textContent=inBreak()?mmss(leftMs()):'—';
    return;
  }
  if(!inBreak()){
    el('btList').innerHTML='';
    el('btPlayer').innerHTML='<div class="bt-empty">Το Brainstorming επιτρέπεται <strong>μόνο όσο έχεις διάλειμμα</strong>.<br>Τώρα: '+esc((P()||{}).phase||'ανενεργό')+'.<br><br><button type="button" class="btn btn-primary" id="btArm">'+(armed?'✓ Ωπλισμένο για το διάλειμμα':'Οπλισμός για το επόμενο διάλειμμα')+'</button></div>';
    var ab=el('btArm');if(ab)ab.onclick=function(){armed=!armed;ab.textContent=armed?'✓ Ωπλισμένο για το διάλειμμα':'Οπλισμός για το επόμενο διάλειμμα';if(armed)stat('Θα ανοίξει μόνο του μόλις ξεκινήσει το διάλειμμα.');};
    stat('Μόλις ξεκινήσει διάλειμμα, το θέατρο ανοίγει (αν οπλιστεί) και κλείνει μόνο του στο τέλος.');
    el('btLeft').textContent='—';
    return;
  }
  el('btLeft').textContent=mmss(leftMs());
  if(!cats.length)call('categories',{}).then(function(c){cats=c||[];el('btCat').innerHTML=cats.map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.name)+(c.count?' ('+c.count+')':'')+'</option>';}).join('');}).catch(function(){});
  load();
}
function close(auto){
  if(!root)return;
  var m=media();
  if(m){try{m.pause();}catch(e){} report(false);try{m.removeAttribute('src');m.load();}catch(e){}}
  call('endSession',{}).catch(function(){});
  cur=null;queue=[];qi=0;
  if(timer){clearInterval(timer);timer=null;}
  root.style.display='none';
  if(auto){
    if(typeof pushAlert==='function')pushAlert('Τέλος διαλείμματος — πίσω στο Pomodoro.','info');
    if(typeof updateFocusOverlay==='function')updateFocusOverlay(true);
  }
}
window.rhBrainOpen=open;
window.rhBrainClose=function(){close(false);};
/* auto-arm watcher: αν οπλιστεί εκτός διαλείμματος, ανοίγει μόλις ξεκινήσει */
setInterval(function(){
  if(armed&&inBreak()&&(!root||root.style.display==='none')){armed=false;open();}
},1000);
})();
