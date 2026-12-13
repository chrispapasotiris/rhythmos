/* ===== INTRANET BRIDGE v2 UI — read-only borrowed URIs, no copies, no network =====
   Κρυφή ενότητα όταν το Intranet δεν είναι εγκατεστημένο (όχι νεκρό UI).
   Ροή 1: μετά τον κύκλο Pomodoro → πρόταση βίντεο (favorites/category, unseenOnly).
   Ροή 2: καλλιτέχνες/αγαπημένα → ουρά αναπαραγωγής μέσα στον ρυθμό.
   Μόνο η επιλογή χρήστη (source+id) αποθηκεύεται στα δικά μας prefs. */
(function(){
'use strict';
var avail=false, queue=[], qi=0, cur=null, lastRep=0, cats=[];
var prefs=(function(){try{return JSON.parse(localStorage.getItem('rh_intranet_prefs')||'{}');}catch(e){return {};}})();
function savePrefs(){try{localStorage.setItem('rh_intranet_prefs',JSON.stringify(prefs));}catch(e){}}
function iv(m,a){if(!(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke))return Promise.reject(new Error('Το Intranet απαιτεί native build.'));return window.__TAURI__.core.invoke(m,a||{});}
function call(m,a){return iv('intranet_call',{method:m,args:JSON.stringify(a||{})}).then(function(t){
  var r=JSON.parse(t);
  if(r&&r.error)throw new Error(r.error);
  if(m==='categories')return (r&&r.categories)||[];
  if(m==='artists')return (r&&r.artists)||[];
  if(m==='videos'||m==='audio')return (r&&r.items)||[];
  return r;
});}
function el(id){return document.getElementById(id);}
function stat(m){var s=el('inStat');if(s)s.textContent=m;}
function media(){return el('inMedia');}
function report(completed){
  if(!cur)return;
  var m=media();var pos=m?Math.round((m.currentTime||0)*1000):0;
  call('report',{id:cur.id,positionMs:pos,completed:!!completed}).catch(function(){});
}
function build(){
  if(el('inRoot'))return;
  var d=document.createElement('div');
  d.id='inRoot';d.className='sy-overlay';d.style.display='none';
  d.innerHTML='<div class="sy-card" style="--sy-caret:none;width:min(560px,calc(100vw - 24px));max-height:86vh;display:flex;flex-direction:column">'
    +'<div class="sy-head"><strong>Intranet — δανεικά URIs, χωρίς αντίγραφα</strong><button type="button" class="sy-x" id="inX" aria-label="Κλείσιμο">✕</button></div>'
    +'<div class="in-tabs"><button type="button" class="btn btn-ghost" id="inTabArt">Καλλιτέχνες</button><button type="button" class="btn btn-ghost" id="inTabFav">Αγαπημένα</button><button type="button" class="btn btn-ghost" id="inTabVid">Βίντεο</button></div>'
    +'<div id="inFilters" style="display:none;margin:6px 0"><select id="inSrc"><option value="favorites">Αγαπημένα</option><option value="category">Κατηγορία</option></select> <select id="inCat"></select> <label style="font-size:.75rem"><input type="checkbox" id="inUnseen" checked> μόνο αθέατα</label> <button type="button" class="btn btn-ghost" id="inLoad">Φόρτωση</button></div>'
    +'<div id="inList" class="in-list"></div>'
    +'<div class="in-player" id="inPlayer"></div>'
    +'<p class="note" id="inStat" style="margin:6px 0 0"></p></div>';
  document.body.appendChild(d);
  el('inX').onclick=close;
  el('inTabArt').onclick=function(){loadArtists();};
  el('inTabFav').onclick=function(){loadAudio({favorites:true,limit:50},'Αγαπημένα');};
  el('inTabVid').onclick=function(){showVideos();};
  el('inLoad').onclick=function(){
    var src=el('inSrc').value;
    prefs.source=src;prefs.id=src==='category'?el('inCat').value:null;savePrefs();
    call('videos',{source:src,id:prefs.id||undefined,unseenOnly:el('inUnseen').checked,limit:8}).then(function(items){
      queue=items||[];qi=0;renderList(queue,'video');
      stat(queue.length?'':'Άδειο φίλτρο — δοκίμασε άλλη πηγή.');
    }).catch(function(e){stat(String(e&&e.message||e));});
  };
}
function open(tab){
  if(!avail)return;
  build();el('inRoot').style.display='flex';
  if(tab==='videos')showVideos();else if(tab==='fav')loadAudio({favorites:true,limit:50},'Αγαπημένα');else loadArtists();
}
function close(){
  var m=media();if(m){try{m.pause();}catch(e){}}
  report(false);
  call('endSession',{}).catch(function(){});
  cur=null;queue=[];
  if(el('inRoot'))el('inRoot').style.display='none';
}
function row(it,kind){
  return '<button type="button" class="in-row" data-id="'+it.id+'" data-kind="'+kind+'">'
    +(it.id?'<img src="rhmedia://art/'+encodeURIComponent(it.id)+'" alt="" loading="lazy">':'<span class="in-ph"></span>')
    +'<span class="in-t"><strong>'+String(it.title||it.name||'').replace(/</g,'&lt;')+'</strong>'
    +'<span>'+String(it.artist||it.category||'')+(it.durationMs?' · '+Math.round(it.durationMs/60000)+'′':'')+(it.seen?' · ✓':'')+'</span></span></button>';
}
function renderList(items,kind){
  var L=el('inList');
  L.innerHTML=(items||[]).map(function(it){return row(it,kind);}).join('')||'<p class="note">Άδειο φίλτρο.</p>';
  Array.prototype.forEach.call(L.querySelectorAll('.in-row'),function(b){
    b.onclick=function(){
      var id=b.getAttribute('data-id');var k=b.getAttribute('data-kind');
      var it=(queue||[]).filter(function(x){return String(x.id)===id;})[0];
      if(k==='artist'){loadAudio({artistId:id,limit:200},b.textContent);return;}
      if(it)play(it,k);
    };
  });
}
function loadArtists(){
  el('inFilters').style.display='none';
  call('artists',{}).then(function(a){queue=a||[];renderList(queue,'artist');stat('Διάλεξε καλλιτέχνη (= φάκελο) για ουρά αναπαραγωγής.');}).catch(function(e){stat(String(e&&e.message||e));});
}
function loadAudio(args,label){
  el('inFilters').style.display='none';
  call('audio',args).then(function(items){queue=items||[];qi=0;renderList(queue,'audio');stat(label+' — '+queue.length+' κομμάτια (δανεικά URIs).');}).catch(function(e){stat(String(e&&e.message||e));});
}
function showVideos(){
  el('inFilters').style.display='';
  if(!cats.length)call('categories',{}).then(function(c){cats=c||[];el('inCat').innerHTML=cats.map(function(c){return '<option value="'+c.id+'">'+String(c.name).replace(/</g,'&lt;')+'</option>';}).join('');}).catch(function(){});
  el('inSrc').value=prefs.source||'favorites';
  if(prefs.id)el('inCat').value=prefs.id;
  stat('Διάλεξε πηγή και πάτα Φόρτωση.');
}
function play(it,kind){
  cur=it;
  var P=el('inPlayer');
  var mu='rhmedia://stream/'+encodeURIComponent(it.id);
  P.innerHTML=(kind==='video'?'<video id="inMedia" controls playsinline src="'+mu+'"></video>':'<audio id="inMedia" controls src="'+mu+'"></audio>');
  var m=media();
  m.onended=function(){report(true);qi++;if(queue[qi])play(queue[qi],kind);else stat('Τέλος ουράς.');};
  m.ontimeupdate=function(){var t=Date.now();if(t-lastRep>15000){lastRep=t;report(false);}};
  m.onpause=function(){report(false);};
  m.play().catch(function(){stat('Η αναπαραγωγή μπλοκαρίστηκε — πάτα play.');});
  stat('Παίζει: '+(it.title||'')+' (τα δεδομένα μένουν στο Intranet).');
}
function suggest(){
  if(!avail)return;
  call('videos',{source:prefs.source||'favorites',id:prefs.id||undefined,unseenOnly:true,limit:1}).then(function(items){
    if(!items||!items.length)return;
    var it=items[0];
    if(el('inSug'))el('inSug').remove();
    var d=document.createElement('div');d.id='inSug';d.className='sy-overlay';d.style.display='flex';
    d.innerHTML='<div class="sy-card" style="width:min(420px,calc(100vw - 24px))"><div class="sy-head"><strong>Διάλειμμα με βίντεο από το Intranet</strong><button type="button" class="sy-x" id="inSugX">✕</button></div><p class="note">'+String(it.title||'').replace(/</g,'&lt;')+'</p><div class="actions"><button type="button" class="btn btn-primary" id="inSugGo">Παρακολούθηση</button><button type="button" class="btn btn-ghost" id="inSugNo">Όχι τώρα</button></div></div>';
    document.body.appendChild(d);
    el('inSugX').onclick=el('inSugNo').onclick=function(){d.remove();};
    el('inSugGo').onclick=function(){d.remove();build();el('inRoot').style.display='flex';el('inFilters').style.display='';queue=[it];qi=0;renderList(queue,'video');play(it,'video');};
  }).catch(function(){});
}
function mountEntry(){
  var p=document.getElementById('rhSoundPanel');
  if(p&&!el('inEntry'))p.insertAdjacentHTML('afterbegin','<button type="button" id="inEntry" class="btn btn-ghost" style="display:none;margin:0 0 8px" onclick="rhIntranet.open()">Intranet</button>');
  var b=el('inEntry');if(b)b.style.display=avail?'':'none';
}
var probed=false;
function probe(){
  if(probed)return;probed=true;
  iv('intranet_detect').then(function(ok){
    if(!ok)return;
    return call('handshake',{}).then(function(h){
      if(!h||h.bridge!==2){stat('Το Intranet χρειάζεται αναβάθμιση (bridge v2).');return;}
      avail=true;mountEntry();
    });
  }).catch(function(){});
}
setInterval(function(){var p=document.getElementById('rhSoundPanel');if(p)probe();mountEntry();},1500);
function library(limit){
  if(!avail)return Promise.resolve([]);
  var n=limit||4;
  return Promise.all([
    call('videos',{source:prefs.source||'favorites',id:prefs.id||undefined,unseenOnly:true,limit:n}).catch(function(){return [];}),
    call('audio',{favorites:true,limit:n}).catch(function(){return [];})
  ]).then(function(r){
    var out=[];
    (r[0]||[]).forEach(function(it){out.push({kind:'video',id:it.id,title:it.title||''});});
    (r[1]||[]).forEach(function(it){out.push({kind:'audio',id:it.id,title:it.title||''});});
    return out.slice(0,8);
  });
}
window.rhIntranet={open:open,suggest:suggest,available:function(){return avail;},library:library,call:call,end:function(){return call('endSession',{});}};
})();
