/* ===== GRID MINIMAL v2 — ζωντανό χρώμα στα color inputs =====
   Το hold&drag αντικαταστάθηκε από τα πλακίδια TILES v2: στη διάταξη πλέγματος
   κάθε χρωματιστό τετράγωνο ξεκινά/σταματά την καταγραφή με ένα πάτημα. */
(function(){
'use strict';
document.addEventListener('input',function(e){
  var t=e.target;
  if(t&&t.matches&&t.matches('input[type=color]'))t.style.background=t.value;
},true);
})();
