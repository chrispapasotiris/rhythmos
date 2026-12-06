/* ===== ΣΕΡΙ v2: ΚΑΝΟΝΑΣ ΔΥΟ ΗΜΕΡΩΝ + ΣΥΝΕΠΕΙΑ ===== */
function streakCount(){
var day=86400000,cur=startOfDay(),n=0,miss=0,guard=0;
while(guard<120){
var a=dayAudit(cur);
if(a.empty){cur-=day;guard++;continue;}
if(a.ok){n++;miss=0;}
else{miss++;if(miss>=2)break;}
cur-=day;guard++;
}
return n;
}
function consistency14(){
var day=86400000,cur=startOfDay(),tot=0,ok=0;
for(var i=0;i<14;i++){
var a=dayAudit(cur-i*day);
if(a.empty)continue;
tot++;if(a.ok)ok++;
}
return {ok:ok,tot:tot};
}
function sleepExtrasMount(){
  var main=document.querySelector('main');
  if(!main)return;
  var active=document.querySelector('.nav-btn.active');
  var label=active?active.textContent:'';
  if(label.indexOf('Ημέρα')>=0){
    if(!document.getElementById('sleep-card-extra')){
      main.insertAdjacentHTML('beforeend','<div id="sleep-card-extra">'+sleepCardHTML()+logsTodayHTML()+'</div>');
    }
    if(!document.getElementById('goals-card-extra')){
      main.insertAdjacentHTML('beforeend','<div id="goals-card-extra">'+rhGoalsCardHTML()+'</div>');
    }
  }
  if(label.indexOf('Ανάλυση')>=0){
    if(!document.getElementById('streak-card-extra')){
      var c14=consistency14();
      main.insertAdjacentHTML('afterbegin','<div id="streak-card-extra"><div class="card"><h3>Σερί και συνέπεια</h3>'
        +'<div class="stat-card"><div class="stat-value">'+streakCount()+' ημέρες</div><div class="stat-sub">σερί με κανόνα δύο ημερών</div></div>'
        +'<div class="plan-row" style="margin-top:8px"><span>Συνέπεια 14 ημερών</span><strong>'+c14.ok+'/'+c14.tot+'</strong></div>'
        +'<p class="note">Μία μη συμμορφωμένη ημέρα δεν σπάει το σερί· δύο διαδοχικές το σπάνε. Ημέρες χωρίς καταγραφές είναι ουδέτερες.</p></div></div>');
    }
    if(!document.getElementById('rh-weekgoals-card')){
      main.insertAdjacentHTML('beforeend','<div id="rh-weekgoals-card">'+rhWeekGoalsCardHTML()+'</div>');
    }
  }
  if(label.indexOf('Δραστηριότητες')>=0){
    if(!document.getElementById('exam-card-extra')){main.insertAdjacentHTML('beforeend',examCardHTML());}
  }
}

/* ===== ΤΕΛΟΣ ΣΕΡΙ v2 ===== */
