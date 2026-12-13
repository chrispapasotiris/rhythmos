/* ===== BOOT DIAGNOSTIC v1 (προσωρινό, αυτόματο, δεν πατιέται) =====
   Δείχνει στην οθόνη, χωρίς κανένα tap, τι πραγματικά συμβαίνει στο native
   WebView: αν εκτελούνται inline handlers / eval / listeners, τι στοιχείο
   βρίσκεται ΠΑΝΩ από τα κουμπιά (elementFromPoint), αν φτάνουν τα taps και
   σε ποιο στοιχείο, και το πραγματικό CSP header. pointer-events:none —
   δεν μπορεί να μπλοκάρει τίποτα. */
(function(){
'use strict';
var L=[];
function line(s){L.push(s);paint();}
var box=document.createElement('div');
box.id='rhDiag';
box.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9000;pointer-events:none;background:rgba(8,10,16,.92);color:#9ff0e0;font:10px/1.5 monospace;padding:6px 8px;white-space:pre-wrap;max-height:46vh;overflow:hidden;border-bottom:2px solid #ff6f61';
function paint(){box.textContent='RH-DIAG (αυτόματο · δεν πατιέται)\n'+L.join('\n');}
function mount(){if(!box.parentNode)document.body.appendChild(box);paint();}
if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount);
function desc(el){
  if(!el)return 'null';
  return (el.id?'#'+el.id:el.tagName.toLowerCase())+(el.className&&typeof el.className==='string'?'.'+el.className.trim().split(/\s+/).slice(0,2).join('.'):'');
}
function center(el){var r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];}
setTimeout(function(){
  var inlineOK=false;
  try{var p=document.createElement('button');p.setAttribute('onclick','window.__dOK=1');p.dispatchEvent(new MouseEvent('click',{bubbles:false}));inlineOK=!!window.__dOK;delete window.__dOK;}catch(e){}
  var evalOK=false;try{evalOK=(new Function('return 1'))()===1;}catch(e){}
  var listenOK=false;try{var b=document.createElement('button');b.addEventListener('click',function(){window.__dL=1;});b.dispatchEvent(new MouseEvent('click',{bubbles:false}));listenOK=!!window.__dL;delete window.__dL;}catch(e){}
  line('inline:'+inlineOK+' eval:'+evalOK+' listen:'+listenOK+' shim:'+!!window.__rhInlineShim);
  var ov=document.getElementById('rhOnboarding');
  var nb=ov&&ov.querySelector('.btn-primary');
  if(nb){var c=center(nb);line('topNext:'+desc(document.elementFromPoint(c[0],c[1]))+' want:'+desc(nb));}
  else line('topNext:no-onboarding');
  var nav=document.querySelector('nav button');
  if(nav){var c2=center(nav);line('topTab:'+desc(document.elementFromPoint(c2[0],c2[1]))+' want:'+desc(nav));}
  var hb=document.querySelector('header button');
  if(hb){var c3=center(hb);line('topHead:'+desc(document.elementFromPoint(c3[0],c3[1]))+' want:'+desc(hb));}
  try{window.saveState();line('save:ok');}catch(e){line('save:ERR '+e.message);}
  line('tauri:'+!!(window.__TAURI__&&window.__TAURI__.core)+' touch:'+('ontouchstart' in window)+' ptr:'+!!window.PointerEvent+' ver:'+(document.querySelector('meta[name="app-version"]')||{}).content);
  try{
    fetch(location.href).then(function(r){line('csp:'+(r.headers.get('content-security-policy')||'none').slice(0,150));}).catch(function(e){line('csp:fetch-err');});
  }catch(e){line('csp:fetch-err');}
  var vv=window.visualViewport;
  line('vv:'+(vv?('off'+vv.offsetTop+' page'+vv.pageTop+' h'+vv.height):'none')+' innerH:'+window.innerHeight);
  var nb2=document.getElementById('rhOnboarding')&&document.getElementById('rhOnboarding').querySelector('.btn-primary');
  if(nb2){
    var r=nb2.getBoundingClientRect(),scan=[];
    for(var yy=0;yy<window.innerHeight;yy+=Math.round(window.innerHeight/14)){
      var el=document.elementFromPoint(r.left+r.width/2,yy);
      if(el&&el.classList&&el.classList.contains('btn-primary'))scan.push(Math.round(yy/window.innerHeight*100)+'%');
    }
    line('hitScan:'+(scan.join(',')||'none')+' rectTop:'+Math.round(r.top/window.innerHeight*100)+'%');
  }
  var ovs=document.getElementById('rhOnboarding');
  if(ovs){var cs=getComputedStyle(ovs);line('ovPos:'+cs.position+' anim:'+cs.animationName+' tf:'+cs.transform);}
},1500);
var taps=[];
['pointerdown','click'].forEach(function(t){
  window.addEventListener(t,function(e){
    taps.push(t[0]+':'+desc(e.target));
    if(taps.length>4)taps.shift();
    line('taps '+taps.join(' | '));
  },true);
});
window.addEventListener('error',function(e){line('JS-ERR:'+String(e.message).slice(0,90));},true);
})();
