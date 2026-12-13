/* ===== UNDO v1 ===== */
var undoStack=null;
function undoShow(msg){
  var t=document.getElementById('undoToast');
  if(!t){
    t=document.createElement('div');
    t.id='undoToast';
    t.style.cssText='position:fixed;left:50%;transform:translateX(-50%) translateY(20px);bottom:calc(80px + env(safe-area-inset-bottom));background:var(--toast-bg);color:var(--toast-text);padding:10px 14px;border-radius:16px;font-size:.84rem;font-weight:700;opacity:0;pointer-events:none;transition:.25s;z-index:202;display:flex;align-items:center;gap:12px;max-width:92%;box-shadow:0 12px 30px rgba(0,0,0,.25)';
    document.body.appendChild(t);
  }
  t.innerHTML='<span style="pointer-events:none">'+esc(msg)+'</span><button class="btn btn-ghost" style="pointer-events:auto;flex:0 0 auto;padding:6px 12px" onclick="undoPerform()">Αναίρεση</button>';
  t.style.opacity='1';
  t.style.pointerEvents='auto';
  t.style.transform='translateX(-50%) translateY(0)';
  clearTimeout(undoShow._tm);
  undoShow._tm=setTimeout(function(){
    undoStack=null;
    t.style.opacity='0';
    t.style.pointerEvents='none';
    t.style.transform='translateX(-50%) translateY(20px)';
  },5000);
}
function undoPerform(){
  var u=undoStack;
  if(!u)return;
  undoStack=null;
  if(u.kind==='log'){
    state.logs.splice(Math.min(u.index,state.logs.length),0,u.log);
    }else if(u.kind==='fixed'){
    FIXED_DEFS.splice(Math.min(u.index,FIXED_DEFS.length),0,u.def);
    state.logs=state.logs.concat(u.logs);
    if(window.rhSync)window.rhSync.untombLogs(state,u.logs);
    state.logs.sort(function(a,b){return a.start-b.start;});
    if(u.slots&&u.slots.length){
      if(!state.schedule)state.schedule={slots:[],status:{}};
      if(!state.schedule.slots)state.schedule.slots=[];
      state.schedule.slots=state.schedule.slots.concat(u.slots);
    }
  }
  saveState();
  render();
  var t=document.getElementById('undoToast');
  if(t){
    t.style.opacity='0';
    t.style.pointerEvents='none';
    t.style.transform='translateX(-50%) translateY(20px)';
    clearTimeout(undoShow._tm);
  }
  showToast('Ανααιρέθηκε.');
}
/* ===== ΤΕΛΟΣ UNDO v1 ===== */
