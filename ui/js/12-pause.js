/* ===== PAUSE v1 ===== */
function togglePause(){
  if(!state.active)return;
  if(state.healthBreak){healthBreakEnd();return;}
  const a=state.active;
  if(a.pausedAt){
    const pausedMs=Date.now()-a.pausedAt;
    a.start+=pausedMs;
    const resetMin=clamp(parseInt((state.health&&state.health.pauseResetMin)||3,10),1,60);
    if(pausedMs>=resetMin*60000){
      a.healthStart=Date.now();
      if(typeof healthResync==='function')healthResync();
    }
    a.pausedAt=null;
    showToast('Συνέχισε.');
  }else{
    a.pausedAt=Date.now();
    showToast('Παύση.');
  }
  saveState();
  render();
}
/* ===== ΤΕΛΟΣ PAUSE v1 ===== */
