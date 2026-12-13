/* ===== ΕΝΙΑΙΟ ΡΟΛΟΙ v1 — ίδιο σχέδιο παντού: launcher icon, splash,
   onboarding βήμα 1, welcome panel. Petrol + λευκά ticks/ώρα + coral λεπτά. ===== */
(function(){
'use strict';
window.rhClockSVG=function(px){
  return '<svg viewBox="0 0 96 96" width="'+px+'" height="'+px+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
    +'<rect width="96" height="96" rx="26" fill="#0f766e"/>'
    +'<g stroke="#ffffff" stroke-width="5" stroke-linecap="round"><path d="M48 14v7"/><path d="M48 75v7"/><path d="M14 48h7"/><path d="M75 48h7"/></g>'
    +'<path d="M48 48L34 38" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>'
    +'<path d="M48 48L66 34" stroke="#ff6f61" stroke-width="6" stroke-linecap="round"/>'
    +'<circle cx="48" cy="48" r="5" fill="#ffffff"/>'
    +'<circle cx="48" cy="66" r="3.4" fill="#99f6e4"/></svg>';
};
})();
