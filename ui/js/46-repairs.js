/* ΑΠΟΚΑΤΑΣΤΑΣΗ v1 — συναρτήσεις που ζούσαν μόνο σε σπασμένο (νεκρό) block
   του αρχικού index.html (γραμμές 964-1021, SyntaxError => δεν εκτελούνταν ποτέ).
   Φορτώνονται ΤΕΛΕΥΤΑΙΑ ώστε να μην πειραχτεί η αλυσίδα overrides. */
state.sleep=state.sleep||{asleep:false,startedAt:null,hours:{}};
state.reviews=state.reviews||{};
state.reviewAsk=state.reviewAsk||'';
function sleepSleep(){state.sleep.asleep=true;state.sleep.startedAt=Date.now();saveState();render();}
function sleepCardHTML(){
  var sl=state.sleep;
  var today=sleepTodayMin();
  var target=state.settings.sleepHours*60;
  var pct=target?clamp(today/target*100,0,100):0;
  var k=getDailyPlanKey();
  var w=sl.windows&&sl.windows[k];
  var winLine=(w&&w.start&&w.end)?'<small>Παράθυρο σήμερα: '+fmtAbs(w.start)+' – '+fmtAbs(w.end)+'</small>':'<small>Παράθυρο πρότυπο: '+state.sleepPattern.start+' – '+state.sleepPattern.end+'</small>';
  return '<div class="card"><h3>Ύπνος</h3><div class="metrics"><div class="metric"><span>Σήμερα</span><strong>'+fmtHM(today)+'</strong><div class="progress'+(today>target?' over':'')+'"><span style="width:'+pct+'%"></span></div><small>'+fmtHM(today)+' / '+fmtHM(target)+'</small></div><div class="metric"><span>Κατάσταση</span><strong>'+(sl.asleep?'Σε ύπνο':'Ξύπνιος')+'</strong>'+winLine+'</div></div><div class="actions">'+(sl.asleep?'<button class="btn btn-success" onclick="sleepWake()">Ξύπνησα</button>':'<button class="btn btn-primary" onclick="sleepSleep()">Πάω για ύπνο</button>')+'<button class="btn btn-ghost" onclick="sleepManual()">Χειροκίνητη καταχώρηση</button></div></div>';
}
function logDel(i){var L=state.logs[i];if(!L)return;var k=state.logs.indexOf(L);if(k<0)return;state.logs.splice(k,1);undoStack={kind:'log',index:k,log:L};saveState();render();undoShow('Διαγράφηκε η καταγραφή.');}
function rateDay(r){state.reviews[getDailyPlanKey()]=r;saveState();closeModal();showToast('Καταγράφηκε βαθμολογία '+r);}
function setExam(id,v){var c=state.courses.find(function(x){return x.id===id});if(!c)return;c.examDate=v;saveState();render();}
var _ci=courseInfo;courseInfo=function(c){var r=_ci(c);var exTs=new Date(c.examDate+'T12:00:00').getTime();if(c&&c.examDate&&r.remaining>0&&!r.isOff&&exTs>=startOfDay()){var exS=startOfDay(new Date(c.examDate+'T12:00:00').getTime());var daysLeft=Math.round((exS-startOfDay())/86400000);if(daysLeft>=0&&daysLeft<=21){var act=0;for(var i=0;i<=daysLeft;i++){var wd=mondayIndex(startOfDay()+i*86400000);if(!(c.off||[]).includes(wd))act++;}var urg=1+0.5*(1-daysLeft/21);r.todayTarget=Math.min(r.remaining,Math.max(r.todayTarget,(r.remaining/Math.max(1,act))*urg));}}return r;};
function examCardHTML(){
var rows=state.courses.filter(function(c){return c.active&&c.hours>0;}).map(function(c){
return '<div class="list-row"><div class="list-left"><strong>'+esc(c.name)+'</strong></div><input type="date" style="width:auto" value="'+(c.examDate||'')+'" onchange="setExam(\''+c.id+'\',this.value)"></div>';
}).join('');
return '<div id="exam-card-extra"><div class="section-title">Εξεταστική</div><div class="card">'+(rows||'<p class="muted">Κανένα ενεργό μάθημα.</p>')+'</div></div>';
}
