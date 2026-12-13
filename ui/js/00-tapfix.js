/* ===== TAP RETARGET v1 =====
   Το diag έδειξε: taps φτάνουν στη JS αλλά με target το container αντί το
   κουμπί (paint/hit-test απόκλιση στο Android WebView), και το Tauri κόβει
   το 'unsafe-eval' από το CSP. Δύο διορθώσεις χωρίς eval:
   1) retarget: όταν ο στόχος δεν είναι interactive, ψάχνουμε με
      elementsFromPoint σε διορθωμένες συντεταγμένες (visualViewport offsets)
      και στέλνουμε synthetic click στο πραγματικό κουμπί.
   2) band fallback: για onboarding και nav, αν το tap πέσει σε container,
      αποφασίζουμε από τη ΘΕΣΗ του tap στην οθόνη (γνωστή γεωμετρία σχεδίου).
   Ποτέ διπλή εκτέλεση: δρούμε μόνο όταν ο αρχικός στόχος ΔΕΝ είναι interactive. */
(function(){
'use strict';
function interactive(el){
  return !!(el&&el.closest&&el.closest('button,a,input,select,textarea,[role="button"],[onclick]'));
}
function fire(el,type){
  try{el.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,view:window}));}catch(e){}
}
function retarget(e){
  if(interactive(e.target))return;
  var vv=window.visualViewport;
  var offs=vv?[vv.offsetTop,-vv.offsetTop,vv.pageTop,-vv.pageTop]:[0];
  for(var i=0;i<offs.length;i++){
    var dy=offs[i];if(!dy&&i>0)continue;
    var stack;try{stack=document.elementsFromPoint(e.clientX,e.clientY+dy);}catch(err){continue;}
    for(var k=0;k<stack.length;k++){
      var el=stack[k];
      if(el===e.target)continue;
      if(interactive(el)){fire(el,'click');e.preventDefault();e.stopPropagation();return;}
    }
  }
}
function bands(e){
  if(interactive(e.target))return;
  var W=window.innerWidth,H=window.innerHeight,x=e.clientX/W,y=e.clientY/H;
  var ov=document.getElementById('rhOnboarding');
  if(ov&&ov.contains(e.target)){
    if(y>0.60&&y<0.90){
      var btns=ov.querySelectorAll('.onboarding-actions .btn');
      if(btns.length===2){fire(x<0.5?btns[0]:btns[1],'click');e.preventDefault();e.stopPropagation();}
    }
    return;
  }
  var nav=document.querySelector('nav');
  if(nav&&nav.contains(e.target)&&y>0.90){
    var tabs=nav.querySelectorAll('button');
    var idx=Math.min(tabs.length-1,Math.floor(x*tabs.length));
    if(tabs[idx]){fire(tabs[idx],'click');e.preventDefault();e.stopPropagation();}
  }
}
document.addEventListener('click',function(e){retarget(e);bands(e);},true);
window.__rhTapFix=true;
})();
