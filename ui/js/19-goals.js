/* ===== ΣΤΟΧΟΙ v1: ΤΩΡΑ + ΠΡΟΟΔΟΣ ΕΝΑΝΤΙ ΣΤΟΧΩΝ ===== */
function rhGoalsHTML(){
var h='',now=Date.now(),ws=startOfWeek(),weekFrac=clamp((now-ws)/(7*86400000),0,1);
var courses=state.courses.filter(function(c){return c.active&&c.hours>0;});
if(courses.length){
h+='<div class="rh-g-label">Μαθήματα εβδομάδας</div><div class="stack">';
courses.forEach(function(c){
var ci=courseInfo(c),tgt=c.hours*60;
var frac=tgt?clamp(ci.weekMin/tgt,0,1.5):0;
var on=frac>=weekFrac*0.85;
var ex='';
if(c.examDate){var dd=Math.round((startOfDay(new Date(c.examDate+'T12:00:00').getTime())-startOfDay())/86400000);if(dd>=0)ex=' · '+dd+' ημ. έως εξέταση';}
h+='<div class="list-row"><div class="list-left"><strong style="color:'+c.color+'">'+esc(c.name)+'</strong>'
+'<span class="muted" style="font-size:.72rem">'+fmtHM(ci.weekMin)+' / '+fmtHM(tgt)+ex+'</span>'
+'<div class="rh-bar" style="margin-top:5px"><span style="width:'+clamp(frac*100,0,100)+'%;background:'+c.color+'"></span></div></div>'
+'<span class="pill '+(on?'success':'warn')+'">'+(on?'Εντός':'Πίσω')+'</span></div>';
});
h+='</div>';
}
var targets=FIXED_DEFS.filter(function(d){return d.target;});
if(targets.length){
h+='<div class="rh-g-label">Στόχοι συχνότητας</div><div class="stack">';
targets.forEach(function(d){
var occ=occurrences('fixed',d.id,ws,startOfNextWeek());
var ok=occ>=d.target;
h+='<div class="list-row"><div class="list-left"><strong>'+esc(d.name)+'</strong><span class="muted" style="font-size:.72rem">'+occ+' / '+d.target+' φορές</span></div>'
+'<span class="pill '+(ok?'success':(occ>=d.target-1?'warn':'danger'))+'">'+(ok?'Στόχος':(d.target-occ)+' ακόμα')+'</span></div>';
});
h+='</div>';
}
var tot=0,n=0;
for(var i=0;i<7;i++){
var k=getDailyPlanKey(Date.now()-i*86400000);
var v=(state.sleep&&state.sleep.hours)?(state.sleep.hours[k]||0):0;
if(v>0){tot+=v;n++;}
}
if(n>0){
var avg=tot/n*60,tgtS=state.settings.sleepHours*60;
h+='<div class="rh-g-label">Ύπνος</div><div class="list-row"><div class="list-left"><strong>Μέσος όρος '+n+' ημερών</strong><span class="muted" style="font-size:.72rem">'+fmtHM(avg)+' / '+fmtHM(tgtS)+'</span></div>'
+'<span class="pill '+(avg>=tgtS*0.85?'success':'warn')+'">'+(avg>=tgtS*0.85?'Επαρκής':'Χαμηλός')+'</span></div>';
}
if(!courses.length&&!targets.length&&n===0)h+='<p class="note">Δεν έχεις ορίσει στόχους ακόμα. Βάλε ώρες σε μάθημα ή στόχο συχνότητας σε δραστηριότητα για να εμφανιστεί πρόοδος εδώ.</p>';
return h;
}

function rhWeekGoalsCardHTML(){
  return '<div class="card"><h3>Εβδομαδιαία πρόοδος</h3>'+rhGoalsHTML()+'</div>';
}

/* ===== ΤΕΛΟΣ ΣΤΟΧΩΝ v1 ===== */
