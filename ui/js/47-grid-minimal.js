/* ===== GRID MINIMAL v1 — hold&drag στο κινητό + ζωντανό χρώμα στα color inputs ===== */
(function(){
'use strict';
/* Hold 380ms πάνω σε κάρτα πλέγματος (αφή) → ξεκινά το υπάρχον drag (rhGripDown).
   Σε desktop η λεπτή λαβή στην κορυφή της κάρτας σύρεται κανονικά. */
var hold=null,holdXY=null;
function cancel(){if(hold){clearTimeout(hold);hold=null;}holdXY=null;document.body.classList.remove('rh-holddrag');}
document.addEventListener('pointerdown',function(e){
  if(e.pointerType!=='touch')return;
  var card=e.target.closest?e.target.closest('.act-grid3 .card.activity'):null;
  if(!card||e.target.closest('button,input,select,.rh-grip'))return;
  holdXY=[e.clientX,e.clientY];
  hold=setTimeout(function(){
    hold=null;
    document.body.classList.add('rh-holddrag');
    if(typeof window.rhGripDown==='function')window.rhGripDown(e,card);
  },380);
},true);
document.addEventListener('pointerup',cancel,true);
document.addEventListener('pointercancel',cancel,true);
document.addEventListener('pointermove',function(e){
  if(hold&&holdXY&&(Math.abs(e.clientX-holdXY[0])>8||Math.abs(e.clientY-holdXY[1])>8))cancel();
},true);
/* όσο κρατιέται το hold-drag, μπλοκάρουμε το scroll της σελίδας */
document.addEventListener('touchmove',function(e){
  if(document.body.classList.contains('rh-holddrag'))e.preventDefault();
},{passive:false});
/* το ίδιο το input δείχνει το επιλεγμένο χρώμα (και όπου το native swatch δεν αποδίδει) */
document.addEventListener('input',function(e){
  var t=e.target;
  if(t&&t.matches&&t.matches('input[type=color]'))t.style.background=t.value;
},true);
})();
