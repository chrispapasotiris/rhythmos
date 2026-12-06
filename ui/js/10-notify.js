/* ===== ΕΙΔΟΠΟΙΗΣΕΙΣ v1: TOAST + ΚΕΝΤΡΟ ===== */
state.notifs=state.notifs||[];

function notifTrim(){
  if(state.notifs.length>50)state.notifs=state.notifs.slice(0,50);
}
function notifUnread(){
  var n=0;
  for(var i=0;i<state.notifs.length;i++)if(!state.notifs[i].read)n++;
  return n;
}
function notifTimeAgo(ts){
  var d=Date.now()-ts;
  if(d<60000)return 'τώρα';
  if(d<3600000)return Math.floor(d/60000)+'λ';
  if(d<86400000)return Math.floor(d/3600000)+'ω';
  if(d<172800000)return 'χθες';
  var dt=new Date(ts);
  return dt.getDate()+'/'+(dt.getMonth()+1);
}
function notifBadgeUpdate(){
  var row=document.querySelector('header .header-row');
  if(!row)return;
  var badge=row.querySelector('#notifBadge');
  if(!badge){
    badge=document.createElement('button');
    badge.id='notifBadge';
    badge.className='gear-btn';
    badge.style.position='relative';
    badge.setAttribute('aria-label','Ειδοποιήσεις');
    badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span id="notifCount" style="position:absolute;top:-4px;right:-4px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#ef4444;color:#fff;font:700 .62rem system-ui,sans-serif;display:none;place-items:center"></span>';
    badge.onclick=openNotifCenter;
    var gear=row.querySelector('.gear-btn');
    if(gear)row.insertBefore(badge,gear);else row.appendChild(badge);
  }
  var cnt=badge.querySelector('#notifCount');
  var n=notifUnread();
  if(cnt){
    if(n>0){cnt.style.display='grid';cnt.textContent=n>99?'99+':String(n);}
    else cnt.style.display='none';
  }
}
function notifToast(cfg){
  var t=document.getElementById('notifToast');
  if(!t){
    t=document.createElement('div');
    t.id='notifToast';
    t.style.cssText='position:fixed;left:50%;transform:translateX(-50%) translateY(20px);bottom:calc(150px + env(safe-area-inset-bottom));background:var(--toast-bg);color:var(--toast-text);padding:12px 18px;border-radius:20px;font-size:.86rem;font-weight:700;opacity:0;pointer-events:none;transition:.25s;z-index:201;max-width:90%;text-align:center;box-shadow:0 12px 30px rgba(0,0,0,.25)';
    document.body.appendChild(t);
  }
  t.innerHTML='<div style="font-size:.78rem;opacity:.8;margin-bottom:3px">'+esc(cfg.title||'Ειδοποίηση')+'</div><div>'+esc(cfg.message||'')+'</div>';
  t.style.opacity='1';
  t.style.transform='translateX(-50%) translateY(0)';
  clearTimeout(notifToast._tm);
  notifToast._tm=setTimeout(function(){
    t.style.opacity='0';
    t.style.transform='translateX(-50%) translateY(20px)';
  },4000);
}
function notifPush(cfg){
  var item={id:'n'+Date.now()+'_'+Math.floor(Math.random()*100000),title:cfg.title||'',message:cfg.message||'',ts:Date.now(),read:false};
  state.notifs.unshift(item);
  notifTrim();
  saveState();
  notifToast(cfg);
  notifBadgeUpdate();
  try{notify(cfg.title,cfg.message);}catch(e){}
}
function openNotifCenter(){
  var list=state.notifs;
  var body;
  if(!list.length){
    body='<p class="muted">Καμία ειδοποίηση.</p>';
  }else{
    body='<div class="stack" style="margin-top:6px">'+list.map(function(n){
      return '<div class="list-row" style="'+(n.read?'opacity:.6':'')+'">'
        +'<div class="list-left"><strong>'+esc(n.title)+'</strong><span class="muted" style="font-size:.74rem">'+esc(n.message)+' · '+notifTimeAgo(n.ts)+'</span></div>'
        +'<button class="btn btn-ghost-danger" onclick="notifDel(\''+n.id+'\')">✕</button>'
        +'</div>';
    }).join('')+'</div>';
  }
  var buttons=[{text:'Κλείσιμο'}];
  var hasUnread=false;
  for(var i=0;i<list.length;i++)if(!list[i].read){hasUnread=true;break;}
  if(hasUnread){
    buttons.unshift({text:'Σήμανε όλα ως διαβασμένα',class:'btn-ghost',close:false,onClick:function(){notifMarkAllRead();return false;}});
  }
  openModal({title:'Ειδοποιήσεις ('+list.length+')',body:body,buttons:buttons});
}
function notifMarkAllRead(){
  state.notifs.forEach(function(n){n.read=true;});
  saveState();
  notifBadgeUpdate();
  closeModal();
  setTimeout(openNotifCenter,240);
}
function notifDel(id){
  state.notifs=state.notifs.filter(function(n){return n.id!==id;});
  saveState();
  notifBadgeUpdate();
  closeModal();
  setTimeout(openNotifCenter,240);
}
notifBadgeUpdate();
saveState();
/* ===== ΤΕΛΟΣ ΕΙΔΟΠΟΙΗΣΕΩΝ v1 ===== */
