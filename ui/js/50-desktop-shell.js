/* ===== DESKTOP SHELL v1 — 5 πλαίσια + toggle desktop/κινητό (ΜΟΝΟ desktop builds) =====
   Αρχιτεκτονική (spike): ΕΝΑ document, ΜΙΑ μηχανή state/timers/audio.
   Κάθε view περνάει από την ΚΑΝΟΝΙΚΗ pipeline (render + rhPostRender) στο host #view
   και ΜΕΤΑ μεταφέρεται στο πλαίσιό του — άρα όλα τα passes βλέπουν ένα main, όπως πριν.
   Τα ids των panels παίρνουν suffix __<tab>· ένα lookup-proxy (getElementById/querySelector)
   λύνει τα ονόματα με context από το τελευταίο event ή με fallback σε όλα τα panels.
   Mobile όψη: ΑΝΕΠΑΦΗ — σε μη desktop builds το script επιστρέφει αμέσως. */
(function(){
'use strict';
var UA=navigator.userAgent||'';
var IS_DESKTOP=!/Android|iPhone|iPad|iPod/i.test(UA)&&!!(window.__TAURI_INTERNALS__||window.__TAURI__||/^tauri:/.test(location.protocol)||/^(tauri\.localhost|localhost|127\.0\.0\.1)$/.test(location.hostname));
if(!IS_DESKTOP)return;
var TABS=['day','activities','schedule','analysis','settings'];
var TITLES={day:'Ημέρα',activities:'Δραστηριότητες',schedule:'Πρόγραμμα',analysis:'Ανάλυση',settings:'Ρυθμίσεις'};
var AREAS=['lt','lb','c','rt','rb'];
var DEFAULT_ORDER=['activities','schedule','day','analysis','settings'];
function lsGet(k,d){try{var v=localStorage.getItem(k);return v==null?d:v;}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
var mode=lsGet('rh_ui_mode','desktop');
var order=(function(){try{var o=JSON.parse(lsGet('rh_panel_order_v2','null'));if(Array.isArray(o)&&o.length===5&&TABS.every(function(t){return o.indexOf(t)>=0;}))return o;}catch(e){}return DEFAULT_ORDER.slice();})();
var shellOn=(mode==='desktop');
var ctx=null;
var origGet=document.getElementById.bind(document);
var origQS=document.querySelector.bind(document);
var origQSA=document.querySelectorAll.bind(document);
function panelOf(el){while(el&&el!==document.body){if(el.classList&&el.classList.contains('rh-panel'))return el.getAttribute('data-tab');el=el.parentNode;}return null;}
function rewrite(sel,key){return sel.replace(/#([A-Za-z][A-Za-z0-9_-]*)/g,function(m,id){return origGet(id+'__'+key)?'#'+id+'__'+key:m;});}
function trySel(fn,sel){
  if(typeof sel!=='string'||!shellOn)return fn(sel);
  if(ctx&&/\bmain\b/.test(sel)){var rm=fn(sel.replace(/\bmain\b/g,'#rhBody_'+ctx));if(rm&&(rm.length===undefined||rm.length))return rm;}
  if(ctx){var r=fn(rewrite(sel,ctx));if(r&&(r.length===undefined||r.length))return r;}
  if(sel.indexOf('#')>=0){for(var i=0;i<TABS.length;i++){var r2=fn(rewrite(sel,TABS[i]));if(r2&&(r2.length===undefined||r2.length))return r2;}}
  return fn(sel);
}
if(shellOn){
  document.getElementById=function(id){
    if(ctx){var e=origGet(id+'__'+ctx);if(e)return e;}
    var d=origGet(id);if(d)return d;
    for(var i=0;i<TABS.length;i++){var x=origGet(id+'__'+TABS[i]);if(x)return x;}
    return null;};
  document.querySelector=function(sel){return trySel(origQS,sel);};
  document.querySelectorAll=function(sel){return trySel(origQSA,sel);};
  ['pointerdown','click','input','change','focusin','keydown'].forEach(function(ev){
    document.addEventListener(ev,function(e){var p=panelOf(e.target);if(p)ctx=p;},true);});
}
/* --- namespace: suffix ids + διόρθωση αναφορών, ΧΩΡΙΣ re-parse (κρατάει listeners) --- */
function namespace(root,key){
  var map={},els=root.querySelectorAll('[id]'),i,el;
  for(i=0;i<els.length;i++){map[els[i].id]=els[i].id+'__'+key;}
  for(i=0;i<els.length;i++){els[i].id=map[els[i].id];}
  var all=root.querySelectorAll('*');
  var REF=['for','aria-controls','aria-labelledby','aria-describedby','aria-activedescendant','list'];
  for(i=0;i<all.length;i++){el=all[i];
    for(var a=0;a<REF.length;a++){var v=el.getAttribute&&el.getAttribute(REF[a]);if(!v)continue;
      el.setAttribute(REF[a],v.split(/\s+/).map(function(t){return map[t]||t;}).join(' '));}
    var h=el.getAttribute&&el.getAttribute('href');
    if(h&&h.charAt(0)==='#'&&map[h.slice(1)])el.setAttribute('href','#'+map[h.slice(1)]);
    var st=el.getAttribute&&el.getAttribute('style');
    if(st&&st.indexOf('url(#')>=0)el.setAttribute('style',st.replace(/url\(#([^)]+)\)/g,function(m,id){return map[id]?'url(#'+map[id]+')':m;}));
  }
}
/* --- η κανονική pipeline ×5, με detached panels ώστε τα passes να βλέπουν ΜΟΝΟ το host --- */
function renderAllPanels(){
  if(!shellOn||window.__rhBuilding)return;window.__rhBuilding=true;
  try{
  var host=origGet('view');if(!host)return;
  var bodies={},detached=[];
  TABS.forEach(function(t){var b=origGet('rhBody_'+t);if(!b)return;bodies[t]=b;
    if(b.parentNode){detached.push([b,b.parentNode,b.nextSibling]);b.parentNode.removeChild(b);}});
  var savedTab=currentTab;
  order.forEach(function(tab){
    var body=bodies[tab];if(!body)return;
    currentTab=tab;ctx=null;
    Array.prototype.forEach.call(document.querySelectorAll('.nav-btn'),function(b){b.classList.toggle('active',b.getAttribute('data-tab')===tab);});
    host.innerHTML='';
    var html=tab==='day'?renderDay():tab==='activities'?renderActivities():tab==='schedule'?renderSchedule():tab==='analysis'?renderAnalysis():renderSettings();
    host.innerHTML=html;
    try{if(typeof rhPostRender==='function')rhPostRender();}catch(e){}
    while(host.firstChild)body.appendChild(host.firstChild);
    namespace(body,tab);
  });
  currentTab=savedTab;ctx=null;host.innerHTML='';
  Array.prototype.forEach.call(document.querySelectorAll('.nav-btn'),function(b){b.classList.toggle('active',b.getAttribute('data-tab')===savedTab);});
  if(typeof rhActApplyView==='function')rhActApplyView();
  detached.forEach(function(d){d[1].insertBefore(d[0],d[2]&&d[2].parentNode===d[1]?d[2]:null);});
  }finally{window.__rhBuilding=false;}
}
function applyPositions(){
  order.forEach(function(tab,i){var p=origGet('rhPanel_'+tab);if(p)p.style.gridArea=AREAS[i];});
}
function buildShell(){
  var sh=document.createElement('div');sh.id='rhShell';
  order.forEach(function(tab){
    var p=document.createElement('div');p.className='rh-panel';p.id='rhPanel_'+tab;p.setAttribute('data-tab',tab);
    var hd=document.createElement('div');hd.className='rh-ph';
    hd.innerHTML='<span class="rh-bar" aria-hidden="true"></span><span class="rh-pt">'+TITLES[tab]+'</span>';
    hd.title='Σύρε για ανταλλαγή θέσης με άλλο πλαίσιο';
    var bd=document.createElement('div');bd.className='rh-pb';bd.id='rhBody_'+tab;
    p.appendChild(hd);p.appendChild(bd);sh.appendChild(p);
    hd.addEventListener('pointerdown',function(e){
      e.preventDefault();
      var from=tab;
      function up(ev){
        document.removeEventListener('pointerup',up);
        sh.classList.remove('rh-dragging');
        var el=document.elementFromPoint(ev.clientX,ev.clientY);
        var to=panelOf(el);
        if(to&&to!==from){
          var a=order.indexOf(from),b=order.indexOf(to);
          order[a]=to;order[b]=from;
          lsSet('rh_panel_order_v2',JSON.stringify(order));
          applyPositions();
        }
      }
      sh.classList.add('rh-dragging');
      document.addEventListener('pointerup',up);
    });
  });
  document.body.appendChild(sh);
  document.body.classList.add('rh-desktop');
  applyPositions();
  function fit(){var h=document.querySelector('header');if(h)sh.style.paddingTop=(h.offsetHeight+8)+'px';}
  fit();window.addEventListener('resize',fit);
}
/* --- toggle desktop/κινητό: κοινό πλαίσιο, δύο εικονίδια, πάνω αριστερά --- */
function buildToggle(){
  var w=document.createElement('div');w.id='rhModeToggle';
  w.innerHTML='<button type="button" id="rhModeDesk" title="Desktop — 5 πλαίσια" aria-label="Προβολή desktop">'
    +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg></button>'
    +'<button type="button" id="rhModePhone" title="Κινητό — στενή προβολή" aria-label="Προβολή κινητού">'
    +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg></button>';
  document.body.appendChild(w);
  origGet('rhModeDesk').classList.toggle('on',shellOn);
  origGet('rhModePhone').classList.toggle('on',!shellOn);
  origGet('rhModeDesk').onclick=function(){switchMode('desktop');};
  origGet('rhModePhone').onclick=function(){switchMode('mobile');};
}
/* ζωντανή εναλλαγή χωρίς reload — το reload έχανε την πρώτη εγγραφή mode */
function switchMode(mode){
  lsSet('rh_ui_mode',mode);
  if(mode==='desktop'){
    shellOn=true;
    document.body.classList.remove('rh-phone');
    if(!origGet('rhShell'))buildShell();
    ctx=null;render();
  }else{
    shellOn=false;
    var body=origGet('rhBody_'+currentTab),host=origGet('view');
    if(body&&host){
      while(body.firstChild)host.appendChild(body.firstChild);
      Array.prototype.forEach.call(host.querySelectorAll('[id]'),function(n){n.id=n.id.replace(/__[a-z]+$/,'');});
    }
    var sh=origGet('rhShell');if(sh)sh.remove();
    document.body.classList.remove('rh-desktop');
    document.body.classList.add('rh-phone');
    ctx=null;render();
  }
  origGet('rhModeDesk').classList.toggle('on',shellOn);
  origGet('rhModePhone').classList.toggle('on',!shellOn);
}
/* μέσα σε εργαλείο (σαρωτής/sync/pdf/modal) το toggle κρύβεται ΚΑΙ δεν πατιέται */
var TOOL_ROOTS=['scRoot','syRoot','pdRoot','modalOverlay','focusOverlay'];
setInterval(function(){
  var inTool=false;
  for(var i=0;i<TOOL_ROOTS.length;i++){
    var n=origGet(TOOL_ROOTS[i]);if(!n)continue;
    var cs=getComputedStyle(n);
    if(cs.display!=='none'&&cs.visibility!=='hidden'){inTool=true;break;}
  }
  document.body.classList.toggle('rh-in-tool',inTool);
},300);
buildToggle();
if(shellOn){
  buildShell();
  var origRenderView=window.renderView;
  window.renderView=function(){if(shellOn)renderAllPanels();else origRenderView();};
  var origSetTab=window.setTab;
  window.setTab=function(t){
    if(!shellOn)return origSetTab(t);
    var p=origGet('rhPanel_'+t);
    if(p){p.classList.add('rh-flash');setTimeout(function(){p.classList.remove('rh-flash');},900);
      p.scrollIntoView({behavior:'smooth',block:'nearest'});}
  };
  if(!document.body.classList.contains('rh-phone'))render();
}else{
  document.body.classList.add('rh-phone');
}
window.rhRenderAllPanels=renderAllPanels;
window.rhShellIsOn=function(){return shellOn;};
})();
