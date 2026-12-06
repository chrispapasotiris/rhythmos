/* ===== ΚΑΘΑΡΟΙ ΟΡΙΣΜΟΙ v1 ===== */
(function(){
var SEED=['osy','qm1','mech1','comp','elec','makeup1','makeup2','mk1','mk2'];
var SEEDM=['outing1','outing2','cinema'];
function logged(id){var t=0;(state.logs||[]).forEach(function(l){if(l.type==='course'&&l.id===id)t+=(l.dur||0);});return t;}
var c0=state.courses.length,m0=MONTHLY_DEFS.length;
state.courses=state.courses.filter(function(c){
if(!c||SEED.indexOf(c.id)<0)return true;
return logged(c.id)>0.01;
});
for(var i=MONTHLY_DEFS.length-1;i>=0;i--){
if(SEEDM.indexOf(MONTHLY_DEFS[i].id)>=0){
if(state.monthly&&state.monthly.items)delete state.monthly.items[MONTHLY_DEFS[i].id];
MONTHLY_DEFS.splice(i,1);
}
}
if(state.courses.length!==c0||MONTHLY_DEFS.length!==m0)saveState();
})();
/* ===== ΤΕΛΟΣ ΚΑΘΑΡΩΝ ΟΡΙΣΜΩΝ ===== */
