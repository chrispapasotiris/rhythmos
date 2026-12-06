/* ===== ΠΥΡΗΝΑΣ ΧΡΟΝΙΣΜΟΥ & RENDER v1 ===== */

/* ---- 1. ΕΝΙΑΙΟ ΠΕΡΑΣΜΑ ΜΕΤΑ ΤΟ RENDER ---- */
var rhPassBusy=false;
function rhPostRender(){
  if(rhPassBusy||window.__rhBooting)return;
  if(!document.querySelector('main'))return;
  rhPassBusy=true;
  var steps=[declutterMount,sleepExtrasMount,scheduleMount,nextSlotMount,
             rhDomPass,rhPass2,rhUxPass,rhPolishPass,rhV6Pass,
             rhEmptyPass,rhHelpPass,rhFixPass,rhCardLayoutPass];
  for(var i=0;i<steps.length;i++){
    try{steps[i]();}catch(e){}
  }
  rhPassBusy=false;
}

/* ---- 2. ΑΠΟΛΟΓΙΣΜΟΣ ΗΜΕΡΑΣ (το setInterval 60 s που σβήστηκε) ---- */
function rhReviewAsk(){
  var h=new Date().getHours(),key=getDailyPlanKey();
  if(h<21||state.reviews[key]||state.reviewAsk===key||modalOpen)return;
  state.reviewAsk=key;saveState();
  var logged=allTotalMin(startOfDay(),startOfNextDay());
  openModal({title:'Απολογισμός ημέρας',
    body:'<p class="muted">Καταγραφή: '+fmtHM(logged)+'</p>'
        +'<p class="muted">Ύπνος: '+fmtHM(sleepTodayMin())+'</p>'
        +'<p class="muted" style="margin:10px 0 6px">Βαθμολόγησε τη μέρα:</p>'
        +'<div class="actions">'+[1,2,3,4,5].map(function(r){
            return '<button class="btn btn-ghost" onclick="rateDay('+r+')">'+r+'</button>';
          }).join('')+'</div>',
    buttons:[{text:'Παράλειψη',class:'btn-ghost'}]});
}

/* ---- 3. ΕΝΑΣ ΧΡΟΝΟΜΕΤΡΗΤΗΣ ΓΙΑ ΟΛΑ ---- */
var RH_JOBS=[];
function rhJob(fn,ms,bg){RH_JOBS.push({f:fn,ms:ms,last:0,bg:!!bg});}
function rhDispatch(){
  var now=Date.now(),hid=document.hidden;
  for(var i=0;i<RH_JOBS.length;i++){
    var j=RH_JOBS[i];
    if(hid&&!j.bg)continue;
    if(now-j.last<j.ms)continue;
    j.last=now;
    try{j.f();}catch(e){}
  }
}
function rhJobsInit(){
  /* 250 ms — μόνο η μπάρα ήχου */
  rhJob(function(){if(state.audio&&state.audio.playing&&!audDragging)audUpdateSeek();},250,false);

  /* 1 s — πυρήνας, τρέχει και στο παρασκήνιο */
  rhJob(tick,1000,true);
  rhJob(function(){if(state.healthBreak)healthBreakFrame();},1000,true);
  rhJob(function(){if(state.settings.theme==='butterflies')rhBfGate();},1000,false);

  /* 5 s */
  rhJob(slotUpdateOvertimeUI,5000,false);
  rhJob(notifBadgeUpdate,5000,false);

  /* 15 s */
  rhJob(slotTick,15000,true);
  rhJob(healthTick,15000,true);
  rhJob(function(){var el=document.getElementById('rhNowLine');
    if(el&&typeof rhPct==='function')el.style.left=rhPct(rhMinOfDay(Date.now()))+'%';},15000,false);
  rhJob(function(){if(!rhDrag)rhV6Pass();},15000,false);
  rhJob(rhPolishPass,15000,false);
  rhJob(rhHelpPass,15000,false);
  rhJob(rhFixPass,15000,false);

  /* 30 s */
  rhJob(nextSlotMount,30000,false);
  rhJob(function(){var el=document.getElementById('goals-card-extra');if(!el)return;
    var a=document.querySelector('.nav-btn.active');
    if(a&&a.textContent.indexOf('Ημέρα')>=0)el.innerHTML=rhGoalsCardHTML();},30000,false);
  rhJob(function(){var el=document.getElementById('rhPlannedStat');if(!el)return;
    var a=document.querySelector('.nav-btn.active');
    if(a&&a.textContent.indexOf('Ημέρα')>=0){var st=el.querySelector('strong');
      if(st)st.textContent=fmtHM(rhTodayNums().planned);}},30000,false);
  rhJob(function(){rhLightInit();rhColorInit();rhNoteBtn();rhPomoFrame();rhPomoGear();rhSndSync();},30000,false);
  rhJob(function(){rhThemeApply();rhThemeGrid();bfCfgNode();},30000,false);
  rhJob(function(){rhEmptyPass();rhObGuard();},30000,false);

  /* 60 s */
  rhJob(rhReviewAsk,60000,true);
  rhJob(function(){var el=document.getElementById('rh-hour-card');if(!el)return;
    var a=document.querySelector('.nav-btn.active');
    if(a&&a.textContent.indexOf('Ανάλυση')>=0)el.innerHTML=rhHourCardHTML();},60000,false);
}

/* ---- 4. ΕΚΚΙΝΗΣΗ: το ΜΟΝΟ render της φόρτωσης ---- */
function rhBoot(){
  if(window.__rhBooted)return;
  window.__rhBooted=true;
  try{applyUi();}catch(e){}
  try{gpBuildPanel();}catch(e){}
  try{rhThemeApply();}catch(e){}
  try{rhThemeGrid();rhPanelScrollFix();}catch(e){}
  try{rhNoteBtn();rhPomoFrame();rhPomoGear();}catch(e){}
  window.__rhBooting=false;
  render();
  rhJobsInit();
  setInterval(rhDispatch,250);
  try{rhObGuard();}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',rhBoot);
else setTimeout(rhBoot,0);
/* ===== ΤΕΛΟΣ ΠΥΡΗΝΑ ===== */
