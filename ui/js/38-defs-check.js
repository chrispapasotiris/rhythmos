/* ===== ΕΛΕΓΧΟΣ ΟΡΙΣΜΩΝ v1 ===== */
(function(){
var fns=['renderActivities','openFixedEditor','rhStudyEditor','rhStudyCard',
'rhMonthlyEditor','rhMonthlyInner','rhMakeupAdd','rhMakeupTrim','rhCourseDel',
'rhStudyInit','rhActToolsHTML','rhActFilter','rhInk','rhHistCardHTML',
'rhSemesterCardHTML','rhGoalsCardHTML','sleepExtrasMount','rhPostRender'];
var miss=[];
fns.forEach(function(n){if(typeof window[n]!=='function')miss.push(n);});
try{if(typeof RELAX_WEEK==='undefined')miss.push('RELAX_WEEK');}catch(e){miss.push('RELAX_WEEK');}
if(typeof window.RH_GRIP!=='string')miss.push('RH_GRIP');
if(typeof window.ACT_CATS==='object'&&window.ACT_CATS&&!window.ACT_CATS.some(function(c){return c.id==='study';}))miss.push('κατηγορία Μαθήματα');
if(!miss.length)return;
var b=document.createElement('div');
b.id='rhMissing';
b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:500;background:#b91c1c;color:#fff;font:700 .72rem/1.45 system-ui,sans-serif;padding:9px 12px;box-shadow:0 4px 18px rgba(0,0,0,.4)';
b.textContent='Σπασμένο μπλοκ κώδικα — λείπουν: '+miss.join(', ')+'. Άνοιξε την κονσόλα και κοίτα το πρώτο SyntaxError.';
document.body.appendChild(b);
})();
/* ===== ΤΕΛΟΣ ΕΛΕΓΧΟΥ ΟΡΙΣΜΩΝ ===== */
