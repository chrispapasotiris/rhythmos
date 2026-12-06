/* ===== ΣΤΟΧΟΙ ΕΞΑΜΗΝΟΥ v1: ΣΩΣΤΟ ΠΑΡΑΘΥΡΟ ===== */
function rhSemesterHorizon(){
var day=86400000,s=startOfDay(state.semesterStart||Date.now()),end=0,src='';
if(state.semesterEnd){
var t=startOfDay(new Date(state.semesterEnd+'T12:00:00').getTime());
if(isFinite(t)&&t>s){end=t;src='δικό σου ορισμένο τέλος';}
}
if(!end){
state.courses.forEach(function(c){
if(!c.examDate)return;
var t=startOfDay(new Date(c.examDate+'T12:00:00').getTime());
if(isFinite(t)&&t>end)end=t;
});
if(end>s)src='η τελευταία εξέταση';else end=0;
}
if(!end){end=s+91*day;src='εκτίμηση 13 εβδομάδων';}
return {start:s,end:end,src:src};
}
function rhSemesterSetEnd(v){
if(!v){delete state.semesterEnd;saveState();render();return;}
var t=startOfDay(new Date(v+'T12:00:00').getTime());
if(!isFinite(t)){showToast('Λάθος ημερομηνία.');return;}
if(t<=startOfDay(state.semesterStart||Date.now())){
showToast('Το τέλος πρέπει να είναι μετά την έναρξη του εξαμήνου.');return;
}
state.semesterEnd=v;saveState();render();
}
function rhSemesterStats(){
var h=rhSemesterHorizon(),now=Date.now(),day=86400000,today=startOfDay(now);
var daysLeft=Math.max(0,Math.ceil((h.end-today)/day));
var weeksLeft=Math.max(1/7,daysLeft/7);
var rows=[],done=0,target=0,noGoal=0;
state.courses.forEach(function(c){
if(!c.active)return;
var got=totalMin('course',c.id,h.start,now);
var tgt=(c.totalHours||0)*60;
if(tgt<=0){noGoal++;rows.push({c:c,got:got,tgt:0,pct:0,left:0,need:0,weekly:c.hours||0,st:'none'});return;}
var left=Math.max(0,tgt-got),need=left/weeksLeft,weekly=c.hours||0,st='ok';
if(left<=0.5)st='done';
else if(daysLeft<=0)st='late';
else if(weekly>0&&need>weekly+0.05)st='tight';
done+=got;target+=tgt;
rows.push({c:c,got:got,tgt:tgt,pct:clamp(got/tgt*100,0,100),left:left,need:need,weekly:weekly,st:st});
});
var rank={late:0,tight:1,ok:2,none:3,done:4};
rows.sort(function(a,b){return (rank[a.st]-rank[b.st])||(b.left-a.left);});
return {h:h,rows:rows,done:done,target:target,daysLeft:daysLeft,noGoal:noGoal};
}
function rhSemesterCardHTML(){
var s=rhSemesterStats(),h=s.h;
var pct=s.target>0?clamp(s.done/s.target*100,0,100):0;
var out='<div class="card"><h3>Στόχοι Εξαμήνου</h3>'
+'<p class="muted" style="margin-top:6px">Καταγραφές από την έναρξη του εξαμήνου ('+shortDate(h.start)+') έως σήμερα, απέναντι στον <b>συνολικό</b> στόχο κάθε μαθήματος. Όχι παράθυρο 28 ημερών.</p>';
if(!s.rows.length)return out+'<p class="note">Δεν υπάρχει ενεργό μάθημα. Πρόσθεσε ένα από τις Δραστηριότητες και όρισε συνολικό στόχο σε ώρες.</p></div>';
out+='<div class="summary-grid" style="margin-top:12px">'
+'<div class="stat-box"><span>Καλύφθηκε</span><strong>'+fmtHM(s.done)+'</strong></div>'
+'<div class="stat-box"><span>Στόχος εξαμήνου</span><strong>'+(s.target>0?fmtHM(s.target):'—')+'</strong></div>'
+'<div class="stat-box"><span>Υπολείπεται</span><strong class="'+(s.target>0&&s.done>=s.target?'text-success':'')+'">'+(s.target>0?fmtHM(Math.max(0,s.target-s.done)):'—')+'</strong></div>'
+'<div class="stat-box"><span>Ημέρες έως το τέλος</span><strong class="'+(s.daysLeft<=0?'text-danger':s.daysLeft<=14?'text-warn':'')+'">'+s.daysLeft+'</strong></div>'
+'</div>';
if(s.target>0){
out+='<div class="rh-bar" style="margin-top:10px;height:9px"><span style="width:'+pct+'%;background:linear-gradient(90deg,var(--primary),var(--success))"></span></div>'
+'<div class="rh-pa-row"><span>Συνολική κάλυψη</span><strong>'+Math.round(pct)+'%</strong></div>';
}
out+='<div class="field" style="margin-top:12px"><label>Τέλος εξαμήνου</label>'
+'<input type="date" value="'+(state.semesterEnd||getDailyPlanKey(h.end))+'" min="'+getDailyPlanKey(h.start+86400000)+'" onchange="rhSemesterSetEnd(this.value)">'
+'<small class="muted">'+(state.semesterEnd?'Ορισμένο από εσένα. Σβήσε την ημερομηνία για αυτόματη εκτίμηση.':'Τώρα: '+h.src+'. Βάλε τη σωστή για ακριβή ρυθμό.')+'</small></div>'
+'<div class="rh-g-label" style="margin-top:14px">Ανά μάθημα</div><div class="stack">';
s.rows.forEach(function(r){
var c=r.c,col=c.color||'#6366f1',ex='';
if(c.examDate){
var dd=Math.round((startOfDay(new Date(c.examDate+'T12:00:00').getTime())-startOfDay())/86400000);
ex=dd>=0?(' · '+dd+' ημέρες έως την εξέταση'):' · η εξέταση πέρασε';
}
var pill,cls,sub;
if(r.st==='none'){pill='Χωρίς στόχο';cls='warn';
sub='Καταγεγραμμένα '+fmtHM(r.got)+'. Λείπει ο συνολικός στόχος.';}
else if(r.st==='done'){pill='Έτοιμο';cls='success';
sub='Ο συνολικός στόχος καλύφθηκε'+ex;}
else if(r.st==='late'){pill='Εκτός';cls='danger';
sub='Απομένουν '+fmtHM(r.left)+' και το εξάμηνο τελείωσε'+ex;}
else if(r.st==='tight'){pill='Σφικτό';cls='warn';
sub='Θέλει '+fmtHM(r.need)+'/εβδομάδα, ο εβδομαδιαίος στόχος σου είναι '+fmtHM(r.weekly)+ex;}
else{pill=Math.round(r.pct)+'%';cls=r.pct>=60?'success':'info';
sub='Απομένουν '+fmtHM(r.left)+' · αρκούν '+fmtHM(r.need)+'/εβδομάδα'+ex;}
out+='<div class="list-row"><div class="list-left">'
+'<strong style="color:'+col+'">'+esc(c.name)+'</strong>'
+(r.tgt>0?'<div class="rh-bar" style="margin-top:5px"><span style="width:'+r.pct+'%;background:'+col+'"></span></div>':'')
+'<span class="muted" style="font-size:.72rem">'+(r.tgt>0?fmtHM(r.got)+' / '+fmtHM(r.tgt)+' · ':'')+sub+'</span>'
+'</div><span class="pill '+cls+'">'+pill+'</span></div>';
});
out+='</div>';
if(s.noGoal>0)out+='<p class="note">'+s.noGoal+(s.noGoal===1?' μάθημα δεν μετράει':' μαθήματα δεν μετρούν')+' στο σύνολο, γιατί δεν έχουν συνολικό στόχο. Ο εβδομαδιαίος δεν αρκεί εδώ — χρειάζεται το πεδίο «Συνολικός στόχος (ώρες)» στο ✎ του μαθήματος.</p>';
out+='<p class="note">Ο ρυθμός «ανά εβδομάδα» είναι το υπόλοιπο προς τις εβδομάδες που απομένουν, όχι μέσος όρος τεσσάρων εβδομάδων. Ο «Χάρτης ποιότητας ώρας» μένει στις 28 ημέρες: εκεί κοιτάμε συνήθειες, όχι στόχους.</p>';
return out+'</div>';
}
/* ===== ΤΕΛΟΣ ΣΤΟΧΩΝ ΕΞΑΜΗΝΟΥ v1 ===== */
