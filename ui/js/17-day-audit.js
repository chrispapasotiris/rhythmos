/* ===== ΕΛΕΓΧΟΣ ΗΜΕΡΑΣ v1: ΤΙ ΣΗΜΑΙΝΕΙ ΣΥΜΜΟΡΦΩΣΗ ===== */
function rhDayLogged(s,e){return allTotalMin(s,e);}
function rhRestorativeOk(d,ds){
var base=d.weekly/7,m=totalMin('fixed',d.id,ds,startOfNextDay(ds));
if(m<=base+0.5)return true;
if(m>base*2+0.5)return false;
var ws=startOfWeek(ds),n=0;
for(var t=ws;t<=ds;t=startOfNextDay(t)){if(totalMin('fixed',d.id,t,startOfNextDay(t))>base+0.5)n++;}
return n<=(state.settings.relaxOvers||0);
}
function dayCompliant(ts){var a=dayAudit(ts);return !a.empty&&a.ok;}
function dayHasData(ts){var s=startOfDay(ts),e=startOfNextDay(s);return rhDayLogged(s,e)>0;}
function streakCount(){
var day=86400000,cur=startOfDay(),n=0;
var a=dayAudit(cur);
if(a.empty||!a.ok)cur-=day;
while(n<60){var x=dayAudit(cur);if(x.empty||!x.ok)break;n++;cur-=day;}
return n;
}

/* ===== ΤΕΛΟΣ ΕΛΕΓΧΟΥ ΗΜΕΡΑΣ v1 ===== */
