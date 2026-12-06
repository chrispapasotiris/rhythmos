/* ===== ΥΠΝΟΣ v2: ΠΡΟΤΥΠΟ + ΠΑΡΕΚΚΛΙΣΗ ΜΕ ΠΑΡΑΘΥΡΟ ===== */
function schPad2(n){n=Math.floor(n);return (n<10?'0':'')+n;}
function schParseHM(v){var p=String(v||'0:0').split(':');return (parseInt(p[0],10)||0)*60+(parseInt(p[1],10)||0);}
function fmtAbs(ts){var d=new Date(ts);return schPad2(d.getHours())+':'+schPad2(d.getMinutes());}

state.sleepPattern = state.sleepPattern || null;
if(!state.sleepPattern){
  var _sh=clamp(parseFloat(state.settings.sleepHours)||8,4,12);
  var _eh=(23+_sh)%24;
  state.sleepPattern={start:schPad2(23)+':00',end:schPad2(_eh)+':00'};
}
state.sleep=state.sleep||{asleep:false,startedAt:null,hours:{}};
state.sleep.windows=state.sleep.windows||{};
  
function patternSleepMin(){
  var p=state.sleepPattern;
  if(!p)return (state.settings.sleepHours||8)*60;
  var s=schParseHM(p.start),e=schParseHM(p.end);
  return e>=s?(e-s):(1440-s)+e;
}
function sleepWindowPattern(){
  var p=state.sleepPattern;
  if(!p)return null;
  return {start:schParseHM(p.start),end:schParseHM(p.end)};
}
  
function sleepOverlapsSlot(day,s,e){
  var w=sleepWindowPattern();
  if(!w)return false;
  var ws=w.start,we=w.end;
  if(ws<we)return s<we&&e>ws;
  return e>ws||s<we;
}
function scheduleSleepBlocked(day,startStr,endStr){
  if(typeof sleepOverlapsSlot!=='function')return false;
  var s=schParseHM(startStr),e=schParseHM(endStr);
  if(e<=s)return false;
  return sleepOverlapsSlot(day,s,e);
}
function updateSleepPattern(startVal,endVal){
  if(!startVal||!endVal){showToast('Συμπλήρωσε και τις δύο ώρες.');return;}
  state.sleepPattern={start:startVal,end:endVal};
  var dur=patternSleepMin();
  if(dur<3*60||dur>14*60){
    showToast('Παράθυρο ύπνου εκτός ορίων (3–14 ώρες). Επαναφορά 23:00–07:00.');
    state.sleepPattern={start:'23:00',end:'07:00'};
    dur=patternSleepMin();
  }
  state.settings.sleepHours=clamp(dur/60,4,12);
  saveState();
  render();
}
saveState();
/* ===== ΤΕΛΟΣ ΥΠΝΟΥ v2 ===== */
