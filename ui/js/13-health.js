/* ===== ΥΓΕΙΑ v3: ΕΙΔΟΠΟΙΗΣΗ ΜΕ ΕΠΙΛΟΓΗ + ΔΙΑΛΕΙΜΜΑ ΧΩΡΙΣ ΚΛΕΙΔΩΜΑ ===== */
var EYE_MIN=30;
var STAND_MIN=60;
var EYE_BREAK_MIN=3;
var STAND_BREAK_MIN=5;
var HEALTH_NONE=999999;

state.health=state.health||{};
state.healthBreak=state.healthBreak||null;

function healthEnsure(){
  var h=state.health;
  h.eyeEnabled=!!h.eyeEnabled;
  h.standEnabled=!!h.standEnabled;
  if(typeof h.nextEye!=='number'||h.nextEye<=0)h.nextEye=HEALTH_NONE;
  if(typeof h.nextStand!=='number'||h.nextStand<=0)h.nextStand=HEALTH_NONE;
}

function healthApplies(){
  if(!state.active)return false;
  if(state.active.type==='course')return true;
  var d=FIXED_DEFS.find(function(x){return x.id===state.active.id;});
  return !!(d&&(d.id==='reading'||d.id==='school'));
}

function healthResetThresholds(){
  healthEnsure();
  var h=state.health;
  h.nextEye=h.eyeEnabled?EYE_MIN:HEALTH_NONE;
  h.nextStand=h.standEnabled?STAND_MIN:HEALTH_NONE;
}

function healthClear(){
  healthEnsure();
  state.health.nextEye=HEALTH_NONE;
  state.health.nextStand=HEALTH_NONE;
  state.healthBreak=null;
  var bar=document.getElementById('healthBreakBar');
  if(bar)bar.classList.remove('on');
}

function healthElapsedMin(){
  if(!state.active)return 0;
  var a=state.active;
  var base=a.healthStart||a.start;
  var ref=a.pausedAt||Date.now();
  return Math.max(0,Math.floor((ref-base)/60000));
}

function healthResync(){
  healthEnsure();
  var h=state.health;
  var e=healthElapsedMin();
  h.nextEye=h.eyeEnabled?(Math.floor(e/EYE_MIN)+1)*EYE_MIN:HEALTH_NONE;
  h.nextStand=h.standEnabled?(Math.floor(e/STAND_MIN)+1)*STAND_MIN:HEALTH_NONE;
}

function healthOffer(kind){
  var title=kind==='eye'?'Ξεκούραση ματιών':'Ώρα να σηκωθείς';
  var message=kind==='eye'
    ?'30′ συνεχούς εργασίας. Κοίτα 6 μέτρα μακριά για '+EYE_BREAK_MIN+' λεπτά.'
    :'60′ συνεχούς εργασίας. Σηκώσου, τεντώσου και περπάτα για '+STAND_BREAK_MIN+' λεπτά.';
  if(typeof notifTrim==='function'){
    state.notifs.unshift({id:'n'+Date.now()+'_'+Math.floor(Math.random()*100000),title:title,message:message,ts:Date.now(),read:false});
    notifTrim();saveState();
    if(typeof notifBadgeUpdate==='function')notifBadgeUpdate();
  }
  pushAlert({
    title:title,message:message,sticky:true,
    buttons:[
      {text:'Αποδοχή — διάλειμμα',class:'btn-success',onClick:function(){healthBreakStart(kind);}},
      {text:'Απόρριψη — συνέχεια',class:'btn-ghost',onClick:function(){showToast('Συνέχεια εργασίας.');}}
    ]
  });
}

function healthBreakStart(kind){
  if(!state.active){showToast('Δεν τρέχει συνεδρία.');return;}
  var now=Date.now();
  var pomo=false;
  try{var p=P();if(p.phase&&p.phaseEndsAt>now)pomo=true;}catch(e){}
  state.healthBreak={kind:kind,start:now,durMin:kind==='eye'?EYE_BREAK_MIN:STAND_BREAK_MIN,pomo:pomo};
  if(!state.active.pausedAt)state.active.pausedAt=now;
  saveState();render();healthBreakFrame();
}

function healthBreakFrame(){
  var hb=state.healthBreak;
  var bar=document.getElementById('healthBreakBar');
  if(hb&&!state.active){healthClear();return;}
  if(!hb){if(bar)bar.classList.remove('on');return;}
  var total=hb.durMin*60000;
  var left=Math.max(0,hb.start+total-Date.now());
  if(left<=0){healthBreakEnd();return;}
  if(!bar){
    bar=document.createElement('div');
    bar.id='healthBreakBar';
    document.body.appendChild(bar);
  }
  if(bar.dataset.kind!==hb.kind||!bar.querySelector('.hb-time')){
    bar.dataset.kind=hb.kind;
    var title=hb.kind==='eye'?'Διάλειμμα ματιών':'Διάλειμμα — σήκω';
    var sub=hb.kind==='eye'?'Κοίτα 6 μέτρα μακριά. Ξεκούρασε τα μάτια.':'Σηκώσου, τεντώσου, περπάτα λίγο.';
    bar.innerHTML='<div class="hb-row"><div><div class="hb-title">'+title+'</div><div class="hb-sub">'+sub+'</div></div><div class="hb-time">0:00</div></div>'
      +'<div class="hb-track"><div class="hb-fill"></div></div>'
      +'<button class="btn btn-success" style="width:100%" onclick="healthBreakEnd()">Τέλος διαλείμματος — συνέχεια</button>';
  }
  var sec=Math.ceil(left/1000);
  var mm=Math.floor(sec/60),ss=sec%60;
  var tEl=bar.querySelector('.hb-time');
  if(tEl)tEl.textContent=mm+':'+(ss<10?'0':'')+ss;
  var fEl=bar.querySelector('.hb-fill');
  if(fEl)fEl.style.width=Math.round((1-left/total)*100)+'%';
  bar.classList.add('on');
}

function healthTick(){
  healthEnsure();
  var h=state.health;
  if(state.healthBreak)return;
  if(!state.active||!healthApplies()){
    if(h.nextEye!==HEALTH_NONE||h.nextStand!==HEALTH_NONE){h.nextEye=HEALTH_NONE;h.nextStand=HEALTH_NONE;}
    return;
  }
  if(state.active.pausedAt)return;
  var e=healthElapsedMin();
  if(e<=0)return;
  if(!h.eyeEnabled)h.nextEye=HEALTH_NONE;
  if(!h.standEnabled)h.nextStand=HEALTH_NONE;
  if(h.eyeEnabled&&h.nextEye===HEALTH_NONE)h.nextEye=(Math.floor(e/EYE_MIN)+1)*EYE_MIN;
  if(h.standEnabled&&h.nextStand===HEALTH_NONE)h.nextStand=(Math.floor(e/STAND_MIN)+1)*STAND_MIN;
  var loops=0;
  while(loops<4){
    loops++;
    var dueStand=h.standEnabled&&e>=h.nextStand;
    var dueEye=h.eyeEnabled&&e>=h.nextEye;
    if(!dueStand&&!dueEye)break;
    if(dueStand){
      var fs=h.nextStand;
      h.nextStand=fs+STAND_MIN;
      if(h.eyeEnabled&&h.nextEye<=fs)h.nextEye=fs+EYE_MIN;
      healthOffer('stand');
      return;
    }
    if(dueEye){
      var fe=h.nextEye;
      h.nextEye=fe+EYE_MIN;
      healthOffer('eye');
      return;
    }
  }
  if(loops>=4)healthResync();
}

function healthToggle(key,chk){
  healthEnsure();
  state.health[key]=!!chk.checked;
  if(state.active)healthResync();else healthResetThresholds();
  saveState();
}

/* ---- dropdown στο γρανάζι ---- */
function gpGetGear(){
  var btns=document.querySelectorAll('.gear-btn');
  for(var i=0;i<btns.length;i++){if(btns[i].id!=='notifBadge')return btns[i];}
  return null;
}
function gpToggleSection(bodyId){
  var body=document.getElementById(bodyId);
  if(!body)return;
  var sec=body.closest('.gp-section');
  if(sec)sec.classList.toggle('open');
}
function gpSetTheme(t){state.settings.theme=t;saveState();if(typeof applyUi==='function')applyUi();render();gpSyncThemeUI();}
function gpSetScale(s){state.settings.uiScale=s;saveState();if(typeof applyUi==='function')applyUi();render();gpSyncThemeUI();}
function gpSyncThemeUI(){
  var th=state.settings.theme||'light';
  var sc=state.settings.uiScale||'normal';
  document.querySelectorAll('[data-gp-theme]').forEach(function(b){b.classList.toggle('on',b.dataset.gpTheme===th);});
  document.querySelectorAll('[data-gp-scale]').forEach(function(b){b.classList.toggle('on',b.dataset.gpScale===sc);});
}
function gpPosition(panel,gear){
  var r=gear.getBoundingClientRect();
  var pw=panel.offsetWidth||320;
  var left=Math.max(12,Math.min(window.innerWidth-pw-12,r.right-pw));
  panel.style.left=left+'px';
  panel.style.top=(r.bottom+8)+'px';
}
function gpClose(){
  var p=document.getElementById('gearPanel');
  if(p)p.classList.remove('open');
}
function gpTogglePanel(){
  var gear=gpGetGear();
  if(!gear)return;
  var panel=document.getElementById('gearPanel');
  if(!panel){gpBuildPanel();panel=document.getElementById('gearPanel');}
  if(panel.classList.contains('open')){gpClose();return;}
  gpSyncThemeUI();
  gpPosition(panel,gear);
  panel.classList.add('open');
}
function gpBuildPanel(){
  if(document.getElementById('gearPanel'))return;
  var h=state.health||{};
  var panel=document.createElement('div');
  panel.id='gearPanel';
  panel.className='gear-panel';
  panel.innerHTML=''
    +'<div class="gp-section" id="gpThemes">'
      +'<button type="button" class="gp-head" onclick="gpToggleSection(\'gpThemesBody\')">'
        +'<span>Εμφάνιση</span><span class="gp-arrow">▾</span>'
      +'</button>'
      +'<div class="gp-body" id="gpThemesBody">'
        +'<div class="gp-label">Μέγεθος</div>'
        +'<div class="gp-grid">'
          +'<button type="button" class="gp-choice" data-gp-scale="normal" onclick="gpSetScale(\'normal\')"><strong>Κανονικό</strong><small>Προεπιλεγμένο</small></button>'
          +'<button type="button" class="gp-choice" data-gp-scale="small" onclick="gpSetScale(\'small\')"><strong>Μικρό</strong><small>Συμπαγές</small></button>'
        +'</div>'
        +'<div class="gp-label">Θέμα</div>'
        +'<div class="gp-grid">'
          +'<button type="button" class="gp-choice" data-gp-theme="light" onclick="gpSetTheme(\'light\')"><strong>Φωτεινό</strong><small>Ανοιχτό</small></button>'
          +'<button type="button" class="gp-choice" data-gp-theme="blue" onclick="gpSetTheme(\'blue\')"><strong>Νυχτερινό</strong><small>Μπλε</small></button>'
          +'<button type="button" class="gp-choice" data-gp-theme="dark" onclick="gpSetTheme(\'dark\')"><strong>Σκοτεινό</strong><small>Γκρι</small></button>'
        +'</div>'
      +'</div>'
    +'</div>'
    +'<div class="gp-section" id="gpHealth">'
      +'<button type="button" class="gp-head" onclick="gpToggleSection(\'gpHealthBody\')">'
        +'<span>Ευεξία</span><span class="gp-arrow">▾</span>'
      +'</button>'
      +'<div class="gp-body" id="gpHealthBody">'
        +'<label class="gp-check"><input type="checkbox" id="gpEyeChk"'+(h.eyeEnabled?' checked':'')+' onchange="healthToggle(\'eyeEnabled\',this)">'
          +'<span><strong>Ξεκούραση ματιών</strong><small>Ειδοποίηση κάθε 30′ — διάλειμμα '+EYE_BREAK_MIN+'′ μόνο με αποδοχή</small></span></label>'
        +'<label class="gp-check"><input type="checkbox" id="gpStandChk"'+(h.standEnabled?' checked':'')+' onchange="healthToggle(\'standEnabled\',this)">'
          +'<span><strong>Σήκωμα</strong><small>Ειδοποίηση κάθε 60′ — διάλειμμα '+STAND_BREAK_MIN+'′ μόνο με αποδοχή</small></span></label>'
        +'<p class="gp-note">Καμία αυτόματη παύση. Στα 60′ έρχεται μόνο σήκωμα, όχι και μάτια. Το διάλειμμα τερματίζεται όποτε θες και δεν τρώει χρόνο pomodoro. Ισχύει για μαθήματα, Σχολή και Διάβασμα.</p>'
      +'</div>'
    +'</div>'
    +'<div class="gp-section" id="gpWell">'
      +'<button type="button" class="gp-head" onclick="gpToggleSection(\'gpWellBody\')">'
        +'<span>Ευεξία μελέτης · add-on</span><span class="gp-arrow">▾</span>'
      +'</button>'
      +'<div class="gp-body" id="gpWellBody"></div>'
    +'</div>'
    +'<div class="gp-section" id="gpKnow">'
      +'<button type="button" class="gp-head" onclick="gpToggleSection(\'gpKnowBody\')">'
        +'<span>Γνώση & επαναφορά</span><span class="gp-arrow">▾</span>'
      +'</button>'
      +'<div class="gp-body" id="gpKnowBody">'
        +'<label class="gp-check"><input type="checkbox" id="gpEndChk"'+(state.settings.endSheet===false?'':' checked')+' onchange="rhToggleEndSheet();this.checked=state.settings.endSheet!==false">'
          +'<span><strong>Προτάσεις στο τέλος κύκλου/συνεδρίας</strong><small>Βικιπαίδεια ή brainstorming μετά από κάθε κύκλο.</small></span></label>'
        +'<div class="actions" style="margin-top:8px"><button type="button" class="btn btn-ghost wk-end-btn" onclick="gpClose();rhWikiOpen()"><span class="wk-logo">'+(typeof rhWikiLogo==='function'?rhWikiLogo(18):'')+'</span>Βικιπαίδεια</button>'
        +'<button type="button" class="btn btn-ghost" onclick="gpClose();rhBrainOpen()">Brainstorming</button></div>'
      +'</div>'
    +'</div>';
  document.body.appendChild(panel);
  if(typeof gpWellRefresh==='function')gpWellRefresh();

  var gear=gpGetGear();
  if(gear){gear.onclick=function(ev){ev.stopPropagation();gpTogglePanel();};}

  document.addEventListener('click',function(ev){
    var p=document.getElementById('gearPanel');
    if(!p||!p.classList.contains('open'))return;
    if(p.contains(ev.target))return;
    var g=gpGetGear();
    if(g&&g.contains(ev.target))return;
    gpClose();
  });
  window.addEventListener('resize',gpClose);
  window.addEventListener('scroll',gpClose,true);
}

if(!window.__healthV3Mounted){
  window.__healthV3Mounted=true;
  var hst=document.createElement('style');
  hst.textContent='#healthBreakBar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(150px + env(safe-area-inset-bottom));width:calc(100% - 28px);max-width:402px;z-index:170;background:var(--card);border:1px solid var(--card-border);border-radius:22px;box-shadow:0 18px 42px rgba(23,30,61,.34);padding:14px;display:none}'
    +'#healthBreakBar.on{display:block;animation:fadeUp .3s both}'
    +'.hb-row{display:flex;align-items:center;justify-content:space-between;gap:10px}'
    +'.hb-title{font-weight:700;font-size:.95rem}'
    +'.hb-sub{color:var(--muted);font-size:.76rem;margin-top:3px;line-height:1.35}'
    +'.hb-time{font-size:1.5rem;font-weight:700;font-variant-numeric:tabular-nums;color:var(--primary)}'
    +'.hb-track{height:6px;border-radius:999px;background:var(--track);overflow:hidden;margin:10px 0}'
    +'.hb-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,var(--primary),var(--success));width:0;transition:width 1s linear}';
  document.head.appendChild(hst);
  healthEnsure();
  if(state.healthBreak&&!state.active)state.healthBreak=null;
  if(state.active)healthResync();else healthResetThresholds();
  if(document.readyState!=='loading')gpBuildPanel();
  else document.addEventListener('DOMContentLoaded',gpBuildPanel);
}
saveState();
/* ===== ΤΕΛΟΣ ΥΓΕΙΑΣ v3 ===== */
