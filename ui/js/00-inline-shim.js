/* ===== INLINE-HANDLER RESCUE v1 =====
   Στο native WebView το CSP αποκτά nonce για τα injected scripts της Tauri·
   όταν υπάρχει nonce, το 'unsafe-inline' ΑΓΝΟΕΙΤΑΙ για inline event handlers
   (onclick/oninput/... attributes) — γι' αυτό δούλευαν μόνο τα εργαλεία που
   δένουν handlers με ιδιότητες (.onclick=). Αυτό το shim τα επαναφέρει ΟΛΑ
   με delegation, χωρίς να αγγίξει τα 342+ attributes.
   Feature-detection: αν τα native inline handlers εκτελούνται (PWA/browser),
   δεν εγκαθιστούμε τίποτα — ποτέ διπλή εκτέλεση. */
(function(){
'use strict';
var probe=document.createElement('button');
probe.setAttribute('onclick','window.__rhInlineOK=1');
try{probe.dispatchEvent(new MouseEvent('click',{bubbles:false,cancelable:true}));}catch(e){}
var nativeOK=!!window.__rhInlineOK;
try{delete window.__rhInlineOK;}catch(e){window.__rhInlineOK=undefined;}
if(nativeOK)return;
var MAP={click:'onclick',dblclick:'ondblclick',input:'oninput',change:'onchange',keydown:'onkeydown',keyup:'onkeyup',pointerdown:'onpointerdown',submit:'onsubmit'};
Object.keys(MAP).forEach(function(type){
  var attr=MAP[type];
  document.addEventListener(type,function(e){
    var t=e.target;
    if(!t||!t.closest)return;
    var node=t.closest('['+attr+']');
    if(!node)return;
    var code=node.getAttribute(attr);
    if(!code)return;
    var fn;
    try{fn=new Function('event',code);}catch(err){return;}
    var r;
    try{r=fn.call(node,e);}catch(err){if(window.console)console.error('[rh-inline]',err);}
    if(r===false){e.preventDefault();e.stopPropagation();}
  },false);
});
window.__rhInlineShim=true;
})();
