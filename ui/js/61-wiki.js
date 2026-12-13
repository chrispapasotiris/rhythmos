/* ===== ΒΙΚΙΠΑΙΔΕΙΑ in-app + brainstorming στο τέλος κύκλου/συνεδρίας =====
   Αναζήτηση και ανάγνωση μέσα στην εφαρμογή (CORS origin=*), με αυστηρή
   απολύμανση HTML: ποτέ script, style, iframe, on-events ή javascript: URLs· εικόνες μόνο
   από upload.wikimedia.org· εσωτερικοί σύνδεσμοι μένουν μέσα στον reader. */
'use strict';
var rhWikiLang='el', rhWikiCache={}, rhWikiHist=[], rhWikiResults=[], rhWikiTimer=null;
function rhWikiLogo(px){
  return '<svg width="'+px+'" height="'+px+'" viewBox="0 0 48 48" aria-hidden="true">'
  +'<circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="2.4"/>'
  +'<ellipse cx="24" cy="24" rx="9.5" ry="21" fill="none" stroke="currentColor" stroke-width="1.7"/>'
  +'<path d="M3.6 17h40.8M3.6 31h40.8" stroke="currentColor" stroke-width="1.7" fill="none"/>'
  +'<path d="M14 15l4.4 15L24 19l5.6 11L34 15" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function rhWikiRoot(){
  var root=document.getElementById('rhWikiRoot');
  if(root)return root;
  root=document.createElement('div');root.id='rhWikiRoot';
  root.innerHTML='<div class="wk-bar"><span class="wk-logo">'+rhWikiLogo(26)+'</span>'
  +'<strong class="wk-title">Βικιπαίδεια</strong>'
  +'<select id="wkLang" class="wk-lang" aria-label="Γλώσσα"><option value="el">Ελληνικά</option><option value="en">English</option></select>'
  +'<button class="btn btn-ghost" id="wkClose">← Ρυθμός</button></div>'
  +'<div class="wk-search"><input id="wkQ" placeholder="Αναζήτηση στη Βικιπαίδεια…" aria-label="Αναζήτηση">'
  +'<button class="btn btn-primary" id="wkGo">Αναζήτηση</button></div>'
  +'<div id="wkBody" class="wk-body scroll"></div>';
  document.body.appendChild(root);
  root.querySelector('#wkClose').addEventListener('click',rhWikiClose);
  root.querySelector('#wkLang').addEventListener('change',function(e){rhWikiLang=e.target.value;rhWikiCache={};rhWikiHist=[];if(rhWikiResults.length)rhWikiSearch();});
  root.querySelector('#wkGo').addEventListener('click',function(){rhWikiSearch();});
  root.querySelector('#wkQ').addEventListener('input',function(){clearTimeout(rhWikiTimer);rhWikiTimer=setTimeout(rhWikiSearch,350);});
  root.querySelector('#wkQ').addEventListener('keydown',function(e){if(e.key==='Enter')rhWikiSearch();});
  return root;
}
function rhWikiOpen(q){
  var root=rhWikiRoot();root.style.display='flex';
  rhWikiHist=[];
  if(q){root.querySelector('#wkQ').value=q;rhWikiSearch();}
  else if(!rhWikiResults.length)rhWikiHome();
  else rhWikiRenderResults();
  setTimeout(function(){var i=root.querySelector('#wkQ');if(i)i.focus();},60);
}
function rhWikiClose(){var r=document.getElementById('rhWikiRoot');if(r)r.style.display='none';}
function rhWikiHome(){
  var b=document.getElementById('wkBody');if(!b)return;
  b.innerHTML='<div class="wk-home"><div class="wk-home-logo">'+rhWikiLogo(64)+'</div>'
  +'<h2>Διάβασε κάτι χρήσιμο</h2><p class="muted">Η αναζήτηση και η ανάγνωση γίνονται μέσα στην εφαρμογή. Δοκίμασε ένα θέμα του μαθήματός σου ή κάτι τυχαίο.</p>'
  +'<div class="wk-chips">'+['Φωτοσύνθεση','Μαύρη τρύπα','Αναγέννηση','Νευροεπιστήμη','Κλιματική αλλαγή'].map(function(t){return '<button class="wk-chip" data-q="'+t+'">'+t+'</button>';}).join('')+'</div></div>';
  b.querySelectorAll('.wk-chip').forEach(function(c){c.addEventListener('click',function(){document.getElementById('wkQ').value=c.dataset.q;rhWikiSearch();});});
}
function rhWikiApi(params){
  var url='https://'+rhWikiLang+'.wikipedia.org/w/api.php?'+params+'&format=json&origin=*';
  return fetch(url).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();});
}
function rhWikiSearch(){
  var q=(document.getElementById('wkQ').value||'').trim();
  var b=document.getElementById('wkBody');if(!b)return;
  if(!q){rhWikiHome();return;}
  b.innerHTML='<div class="wk-loading">Αναζήτηση…</div>';
  rhWikiApi('action=query&list=search&srsearch='+encodeURIComponent(q)+'&srlimit=8').then(function(d){
    rhWikiResults=(d.query&&d.query.search)||[];
    rhWikiRenderResults();
  }).catch(function(e){b.innerHTML='<div class="wk-err">Δεν έγινε η αναζήτηση ('+esc(String(e.message||e))+'). Έλεγξε τη σύνδεση.</div>';});
}
function rhWikiRenderResults(){
  var b=document.getElementById('wkBody');if(!b)return;
  if(!rhWikiResults.length){b.innerHTML='<div class="wk-err">Δεν βρέθηκαν αποτελέσματα. Δοκίμασε άλλη λέξη.</div>';return;}
  b.innerHTML='<div class="wk-results">'+rhWikiResults.map(function(r,i){
    var sn=String(r.snippet||'').replace(/<[^>]*>/g,'');
    return '<button class="wk-result" data-i="'+i+'"><b>'+esc(r.title)+'</b><span>'+esc(sn)+'</span></button>';
  }).join('')+'</div>';
  b.querySelectorAll('.wk-result').forEach(function(el){
    el.addEventListener('click',function(){rhWikiRead(rhWikiResults[+el.dataset.i].title);});
  });
}
function rhWikiSanitize(html){
  var doc=new DOMParser().parseFromString(html,'text/html');
  var kill='script,style,link,meta,iframe,object,embed,form,input,button,select,textarea,audio,video,svg,base';
  doc.querySelectorAll(kill).forEach(function(n){n.remove();});
  doc.querySelectorAll('.reference,.noprint,.navbox,.vertical-navbox,.mw-empty-elt,.metadata,.ambox').forEach(function(n){n.remove();});
  doc.querySelectorAll('img').forEach(function(im){
    var v=(im.getAttribute('src')||'').trim();
    if(v.indexOf('//upload.wikimedia.org/')===0)v='https:'+v;
    if(v.indexOf('https://upload.wikimedia.org/')!==0){im.remove();return;}
    im.setAttribute('src',v);
  });
  doc.querySelectorAll('*').forEach(function(n){
    Array.prototype.slice.call(n.attributes).forEach(function(a){
      var nm=a.name.toLowerCase();
      if(nm.indexOf('on')===0||nm==='style'||nm==='class'||nm==='id'||nm==='srcset'){n.removeAttribute(a.name);return;}
      if(nm==='href'||nm==='src'){
        var v=a.value.trim();
        if(nm==='src'){
          if(v.indexOf('//upload.wikimedia.org/')===0)v='https:'+v;
          if(v.indexOf('https://upload.wikimedia.org/')!==0)n.removeAttribute(a.name);
          return;
        }
        if(v.indexOf('/wiki/')===0){n.setAttribute('data-wiki',decodeURIComponent(v.slice(6)).replace(/#.*$/,''));n.removeAttribute('href');}
        else n.removeAttribute('href');
      }
    });
    if(n.tagName==='A'&&!n.getAttribute('data-wiki')){n.removeAttribute('href');}
    if(n.tagName==='IMG'){n.setAttribute('loading','lazy');n.setAttribute('alt',n.getAttribute('alt')||'');}
  });
  return doc.body;
}
function rhWikiRead(title,push){
  var b=document.getElementById('wkBody');if(!b)return;
  if(push!==false)rhWikiHist.push(title);
  if(rhWikiCache[rhWikiLang+':'+title]){rhWikiRenderArticle(title,rhWikiCache[rhWikiLang+':'+title]);return;}
  b.innerHTML='<div class="wk-loading">Φόρτωση άρθρου…</div>';
  rhWikiApi('action=parse&page='+encodeURIComponent(title)+'&prop=text&displaytitle='+encodeURIComponent(title)).then(function(d){
    if(!d.parse||!d.parse.text){throw new Error('κενό άρθρο');}
    var html=typeof d.parse.text==='string'?d.parse.text:(d.parse.text['*']||'');
    var body=rhWikiSanitize(html);
    rhWikiCache[rhWikiLang+':'+title]=body.innerHTML;
    var keys=Object.keys(rhWikiCache);if(keys.length>20)delete rhWikiCache[keys[0]];
    rhWikiRenderArticle(d.parse.displaytitle||title,body.innerHTML);
  }).catch(function(e){b.innerHTML='<div class="wk-err">Δεν φορτώθηκε το άρθρο ('+esc(String(e.message||e))+'). <button class="btn btn-ghost" id="wkBack">Πίσω</button></div>';
    var bb=document.getElementById('wkBack');if(bb)bb.addEventListener('click',rhWikiBack);});
}
function rhWikiRenderArticle(title,html){
  var b=document.getElementById('wkBody');if(!b)return;
  b.innerHTML='<div class="wk-article"><div class="wk-art-head"><button class="btn btn-ghost" id="wkBack">← Αποτελέσματα</button>'
  +'<span class="muted wk-src">'+esc(rhWikiLang+'.wikipedia.org')+'</span></div>'
  +'<h1>'+title+'</h1><div class="wk-content">'+html+'</div></div>';
  b.scrollTop=0;
  document.getElementById('wkBack').addEventListener('click',rhWikiBack);
  b.querySelectorAll('[data-wiki]').forEach(function(a){
    a.addEventListener('click',function(ev){ev.preventDefault();rhWikiRead(a.getAttribute('data-wiki'));});
  });
}
function rhWikiBack(){
  rhWikiHist.pop();
  if(rhWikiHist.length)rhWikiRead(rhWikiHist[rhWikiHist.length-1],false);
  else rhWikiRenderResults();
}
/* ---------- brainstorming + sheet τέλους κύκλου ---------- */
function rhBrainPrompts(){
  var course='';
  try{if(state.active&&state.active.courseId){var c=(state.courses||[]).find(function(x){return x.id===state.active.courseId;});if(c)course=c.name;}}catch(e){}
  var base=course||'το σημερινό μάθημα';
  return [
    'Τι ήταν το πιο σημαντικό σημείο από '+base+'; Γράψ\' το με δικά σου λόγια.',
    'Ποιο σημείο δεν κατάλαβες πλήρως; Τι θα ρωτούσες αύριο;',
    'Πού συνδέεται αυτό που μελέτησες με κάτι που ήδη ήξερες;',
    'Αν έπρεπε να το εξηγήσεις σε πρωτοετή σε 60 δευτερόλεπτα, τι θα έλεγες;'
  ];
}
function rhBrainOpen(){
  var ov=document.getElementById('rhBrainRoot');
  if(!ov){
    ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhBrainRoot';ov.style.display='flex';
    ov.innerHTML='<div class="sy-card rw-host-card"><h3 style="margin:0 0 6px">Brainstorming</h3>'
    +'<div id="brPrompts" class="br-prompts"></div><div id="brLib" class="br-lib-host"></div>'
    +'<textarea id="brNote" class="br-note" rows="4" placeholder="Η σημείωσή σου…"></textarea>'
    +'<div class="actions" style="margin-top:10px"><button class="btn btn-ghost" id="brClose">Κλείσιμο</button><button class="btn btn-primary" id="brSave">Αποθήκευση σημείωσης</button></div>'
    +'<div id="brHist" class="br-hist"></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#brClose').addEventListener('click',function(){ov.style.display='none';});
    ov.querySelector('#brSave').addEventListener('click',function(){
      var t=ov.querySelector('#brNote').value.trim();if(!t){showToast('Γράψε πρώτα μια σκέψη.');return;}
      if(!state.brainstorm)state.brainstorm=[];
      state.brainstorm.unshift({t:Date.now(),text:t});
      while(state.brainstorm.length>100)state.brainstorm.pop();
      saveState();ov.querySelector('#brNote').value='';rhBrainHist();showToast('Η σημείωση αποθηκεύτηκε.');
    });
  }
  ov.style.display='flex';
  var p=ov.querySelector('#brPrompts');
  p.innerHTML=rhBrainPrompts().map(function(x){return '<div class="br-p">'+esc(x)+'</div>';}).join('');
  rhBrainHist();rhBrainLib();
}
function rhBrainLib(){
  var host=document.getElementById('brLib');if(!host)return;
  if(!(window.rhIntranet&&window.rhIntranet.available&&window.rhIntranet.available())){
    host.innerHTML='<p class="muted" style="font-size:.74rem;line-height:1.45">Η βιβλιοθήκη Intranet είναι διαθέσιμη στο κινητό με εγκατεστημένο Intranet· εδώ χρησιμοποιούνται τοπικές ερωτήσεις.</p>';
    return;
  }
  host.innerHTML='<div class="wk-loading">Φόρτωση βιβλιοθήκης…</div>';
  window.rhIntranet.library(4).then(function(items){
    if(!items||!items.length){host.innerHTML='<p class="muted" style="font-size:.74rem">Άδεια βιβλιοθήκη Intranet — δοκίμασε αργότερα.</p>';return;}
    host.innerHTML='<div class="rw-feedhead">Από τη βιβλιοθήκη Intranet</div>'
    +items.map(function(it,i){return '<button type="button" class="br-lib" data-i="'+i+'"><b>'+esc(it.title)+'</b><span>'+(it.kind==='video'?'βίντεο':'ήχος')+' · σύνδεσέ το με τη μελέτη σου</span></button>';}).join('')
    +'<div class="actions" style="margin-top:8px"><button type="button" class="btn btn-ghost" id="brLibOpen">Άνοιγμα βιβλιοθήκης</button></div>';
    host.querySelectorAll('.br-lib').forEach(function(b){
      b.addEventListener('click',function(){
        var it=items[+b.dataset.i];var ta=document.getElementById('brNote');
        if(ta){ta.value=(ta.value?ta.value+'\n':'')+'«'+it.title+'»: ';ta.focus();}
      });
    });
    var ob=document.getElementById('brLibOpen');
    if(ob)ob.addEventListener('click',function(){window.rhIntranet.open('videos');});
    var p=document.getElementById('brPrompts');
    if(p&&items[0])p.insertAdjacentHTML('afterbegin','<div class="br-p br-p-lib">Παρακολούθησε ή άκουσε «'+esc(items[0].title)+'» από τη βιβλιοθήκη σου και γράψε δύο συνδέσεις με ό,τι μελέτησες σήμερα.</div>');
  }).catch(function(){host.innerHTML='';});
}
function rhBrainHist(){
  var h=document.getElementById('brHist');if(!h)return;
  var list=(state.brainstorm||[]).slice(0,5);
  h.innerHTML=list.length?'<div class="rw-feedhead">Πρόσφατες σημειώσεις</div>'+list.map(function(n){return '<div class="rw-ev good"><span>'+esc(n.text)+'</span></div>';}).join(''):'';
}
function rhEndSheet(kind){
  if(state.settings&&state.settings.endSheet===false)return;
  var ov=document.getElementById('rhEndSheet');
  if(ov)ov.remove();
  ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhEndSheet';ov.style.display='flex';
  ov.innerHTML='<div class="sy-card rw-end-card"><h3 style="margin:0 0 4px">'+(kind==='cycle'?'Τέλος κύκλου':'Τέλος συνεδρίας')+' — τι τώρα;</h3>'
  +'<p class="muted" style="font-size:.82rem;margin:0 0 12px">Μικρή επαναφορά πριν συνεχίσεις. Διάλεξε κάτι χρήσιμο ή απλά κλείσε.</p>'
  +'<div class="rw-end-btns"><button class="btn wk-end-btn" id="esWiki"><span class="wk-logo">'+rhWikiLogo(20)+'</span>Βικιπαίδεια</button>'
  +'<button class="btn btn-ghost" id="esBrain">Brainstorming</button>'
  +'<button class="btn btn-ghost" id="esClose">Συνέχεια</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#esWiki').addEventListener('click',function(){ov.remove();rhWikiOpen();});
  ov.querySelector('#esBrain').addEventListener('click',function(){ov.remove();rhBrainOpen();});
  ov.querySelector('#esClose').addEventListener('click',function(){ov.remove();});
}
function rhToggleEndSheet(){
  if(!state.settings)state.settings={};
  state.settings.endSheet=state.settings.endSheet===false?true:false;
  saveState();render();
  showToast(state.settings.endSheet===false?'Οι προτάσεις τέλους κύκλου απενεργοποιήθηκαν.':'Οι προτάσεις τέλους κύκλου ενεργοποιήθηκαν.');
}
