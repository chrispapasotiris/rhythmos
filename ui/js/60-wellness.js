/* ===== ΕΥΕΞΙΑ ΜΕΛΕΤΗΣ — companion module (ORTHO) + απομακρυσμένη κάμερα =====
   Ο υπολογιστής κατέχει τη μηχανή/κάμερα· το κινητό είναι thin remote.
   Ο Ρυθμός βλέπει ΜΟΝΟ αριθμούς/γεγονότα — ποτέ καρέ, ποτέ landmarks.
   Opt-in με ρητή συγκατάθεση· LAN-only μέσω native relay (όχι fetch από WebView). */
'use strict';
function rhWell(){if(!state.wellness)state.wellness={optIn:false,link:true,source:'local',remote:null,hostOn:false};return state.wellness;}
function rhIsMobile(){return /Android|iPhone|iPad/i.test(navigator.userAgent);}
function rhInvoke(cmd,args){
  if(window.__TAURI__&&window.__TAURI__.core)return window.__TAURI__.core.invoke(cmd,args||{});
  return Promise.reject(new Error('native'));
}
function rhWellnessCardHTML(){
  var w=rhWell(),mob=rhIsMobile();
  var h='<div class="section-title">Ευεξία μελέτης · προαιρετικό</div>'
  +'<div class="card"><div class="setting-row"><div><strong>Παρακολούθηση στάσης &amp; ματιών</strong>'
  +'<span class="muted">Module ORTHO. Τοπική ανάλυση κάμερας· ειδοποιήσεις μόνο. Ανενεργό μέχρι να το ενεργοποιήσεις.</span></div>'
  +'<button class="switch '+(w.optIn?'on':'')+'" onclick="rhWellnessToggleOpt()" aria-label="Ενεργοποίηση ευεξίας"></button></div>';
  if(w.optIn&&mob){
    h+='<div class="actions" style="margin-top:10px;align-items:center"><button type="button" class="gp-eye" onclick="rhWellEye()" aria-label="Άνοιγμα διεπαφής ευεξίας στον υπολογιστή" title="Άνοιγμα στον υπολογιστή">'+rwEyeSvg()+'</button>'
    +'<span class="muted" style="font-size:.78rem">Η διεπαφή και η κάμερα ανοίγουν στον υπολογιστή· εδώ μόνο ειδοποιήσεις.</span></div>';
  }else if(w.optIn){
    h+='<div class="rw-src" role="group" aria-label="Πηγή κάμερας">'
    +'<button class="rw-srcbtn '+(w.source==='local'?'on':'')+'" onclick="rhWellSetSource(\'local\')">Κάμερα αυτής της συσκευής</button>'
    +'<button class="rw-srcbtn '+(w.source==='remote'?'on':'')+'" onclick="rhWellSetSource(\'remote\')">Κάμερα υπολογιστή</button></div>';
    if(w.source==='remote'){
      h+='<div class="rw-remote"><input id="rwCode" class="rw-code" maxlength="9" placeholder="Κωδικός 8 χαρακτήρων" value="'+(w.remote?w.remote.c:'')+'" aria-label="Κωδικός σύνδεσης">'
      +'<button class="btn btn-ghost" onclick="rhWellDiscover()">Αναζήτηση</button>'
      +'<button class="btn btn-primary" onclick="rhWellConnect()">'+(w.remote?'Επανασύνδεση':'Σύνδεση')+'</button>'
      +'<div id="rwFound" class="rw-found"></div><div id="rwConn" class="muted rw-conn">'+(w.remote?'Συνδεδεμένο: '+esc(w.remote.name||w.remote.h):'Ο υπολογιστής πρέπει να έχει ανοιχτή συνεδρία ευεξίας (Ρυθμίσεις → Ευεξία → Σύνδεση κινητού.')+'</div></div>';
    }else{
      h+='<div class="actions" style="margin-top:10px"><button class="btn btn-primary" onclick="rhWellnessOpen()">Άνοιγμα χώρου ευεξίας</button>'
      +(mob?'':'<button class="btn btn-ghost" onclick="rhWellHostSheet()">Σύνδεση κινητού</button>')+'</div>';
    }
  }
  return h+'</div>';
}
function rhWellSetSource(s){var w=rhWell();w.source=s;saveState();render();}
function rhWellnessToggleOpt(){
  var w=rhWell();
  if(w.optIn){w.optIn=false;w.hostOn=false;rhInvoke('wellness_host_stop').catch(function(){});rhWellStopLoops();saveState();render();showToast('Η ευεξία απενεργοποιήθηκε.');return;}
  rhWellConsent();
}
function rhWellConsent(){
  var ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhWellConsent';ov.style.display='flex';
  ov.innerHTML='<div class="sy-card" style="max-width:420px;margin:auto"><h3 style="margin:0 0 8px">Ευεξία μελέτης — συγκατάθεση</h3>'
  +'<p class="muted" style="font-size:.85rem;line-height:1.5">Η κάμερα χρησιμοποιείται <strong>μόνο τοπικά</strong>: τα καρέ αναλύονται και απορρίπτονται αμέσως, δεν αποθηκεύονται, δεν στέλνονται πουθενά. Ο Ρυθμός λαμβάνει μόνο αριθμούς και ειδοποιήσεις (στάση, βλεφαρισμός, διάλειμμα). Στο τοπικό δίκτυο ταξιδεύουν μόνο αυτοί οι αριθμοί. Κλείσιμο οποιαδήποτε στιγμή.</p>'
  +'<div class="actions" style="margin-top:12px"><button class="btn btn-ghost" id="rwNo">Όχι τώρα</button><button class="btn btn-primary" id="rwYes">Ενεργοποίηση</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#rwNo').addEventListener('click',function(){ov.remove();});
  ov.querySelector('#rwYes').addEventListener('click',function(){
    var w=rhWell();w.optIn=true;saveState();ov.remove();render();showToast('Η ευεξία ενεργοποιήθηκε.');
    if(w.source==='local')rhWellnessOpen();
  });
}
function rhWellnessToggleLink(){
  var w=rhWell();w.link=!w.link;saveState();
  var b=document.getElementById('rwLink');if(b)b.textContent=w.link?'Σύνδεση: ON':'Σύνδεση: OFF';
  var b2=document.getElementById('rwLink2');if(b2)b2.textContent=w.link?'Ειδοποιήσεις στον Ρυθμό: ON':'Ειδοποιήσεις στον Ρυθμό: OFF';
  showToast(w.link?'Οι ειδοποιήσεις θα φαίνονται στον Ρυθμό.':'Οι ειδοποιήσεις μένουν σιωπηλές.');
}
/* ---------- local space (ORTHO iframe) ---------- */
function rhWellFrame(){
  var root=document.getElementById('rhWellRoot');
  if(!root){
    root=document.createElement('div');root.id='rhWellRoot';
    root.innerHTML='<div class="rw-bar"><button class="btn btn-ghost" id="rwClose">← Ρυθμός</button>'
    +'<strong class="rw-title">Ευεξία · ORTHO</strong><span class="rw-dot" id="rwDot"></span>'
    +'<button class="btn btn-ghost" id="rwStrict" title="Αυστηρές ειδοποιήσεις: ήχος σε κάθε συμβάν"></button>'
    +'<button class="btn btn-ghost" id="rwLink"></button></div>'
    +'<iframe id="rwFrame" title="Χώρος ευεξίας ORTHO" allow="camera" src="wellness/ortho.html?embed=1"></iframe>'
    +'<div id="rwRemote" class="rw-remote-panel"></div>';
    document.body.appendChild(root);
    root.querySelector('#rwClose').addEventListener('click',rhWellnessClose);
    root.querySelector('#rwLink').addEventListener('click',rhWellnessToggleLink);
    root.querySelector('#rwStrict').addEventListener('click',rhWellToggleStrict);
  }
  return root;
}
function rhWellnessOpen(){
  var w=rhWell();
  if(!w.optIn){rhWellConsent();return;}
  var root=rhWellFrame();
  root.querySelector('#rwLink').textContent=w.link?'Σύνδεση: ON':'Σύνδεση: OFF';
  root.querySelector('#rwStrict').textContent=w.strict?'Αυστηρές: ON':'Αυστηρές: OFF';
  if(!w.sess)w.sess={start:Date.now(),n:0,by:{},posture:0,eyes:0,breaks:0};
  root.style.display='flex';
  if(w.source==='remote'){rhWellRemoteOpen();return;}
  root.querySelector('#rwFrame').style.display='block';
  root.querySelector('#rwRemote').style.display='none';
  rhWellSend({cmd:'resume'});
  rhWellSend({cmd:'ui'});
}
function rhWellnessClose(){
  rhWellSend({cmd:'pause'});
  rhWellStopLoops();
  var root=document.getElementById('rhWellRoot');
  if(root)root.style.display='none';
  rhWellReview();
}
function rhWellSend(msg){
  var f=document.getElementById('rwFrame');
  if(f&&f.contentWindow){try{f.contentWindow.postMessage(Object.assign({source:'rhythmos-wellness'},msg),'*');}catch(e){}}
}
/* ---------- desktop host (camera owner) ---------- */
function rhWellHostSheet(){
  var ov=document.getElementById('rhWellHost');
  if(!ov){
    ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhWellHost';ov.style.display='flex';
    ov.innerHTML='<div class="sy-card rw-host-card"><h3 style="margin:0 0 6px">Σύνδεση κινητού</h3>'
    +'<p class="muted" style="font-size:.82rem;line-height:1.45">Ο υπολογιστής κρατά την κάμερα και τη μηχανή. Το κινητό συνδέεται με τον κωδικό και βλέπει μόνο αριθμούς/ειδοποιήσεις. Ίδιο τοπικό δίκτυο.</p>'
    +'<div id="rwHostBody"></div>'
    +'<div class="actions" style="margin-top:12px"><button class="btn btn-ghost" id="rwHostClose">Κλείσιμο</button><button class="btn btn-stop" id="rwHostStop">Τερματισμός συνεδρίας</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#rwHostClose').addEventListener('click',function(){ov.style.display='none';});
    ov.querySelector('#rwHostStop').addEventListener('click',function(){
      var w=rhWell();w.hostOn=false;saveState();
      rhInvoke('wellness_host_stop').catch(function(){});
      rhWellStopLoops();rhWellHostRender(null);render();showToast('Η συνεδρία κινητού τερματίστηκε.');
    });
  }
  ov.style.display='flex';
  rhInvoke('wellness_host_start').then(function(info){
    var w=rhWell();w.hostOn=true;saveState();
    rhWellHostRender(info);rhWellStartLoops();rhWellEngineKeepalive();render();
  }).catch(function(e){rhWellHostRender(null,String(e&&e.message||e));});
}
function rhWellHostRender(info,err){
  var body=document.getElementById('rwHostBody');if(!body)return;
  if(!info){body.innerHTML='<p class="text-danger" style="font-size:.85rem">'+esc(err||'Η συνεδρία δεν ξεκίνησε. Το δίκτυο πρέπει να είναι τοπικό (RFC1918).')+'</p>';return;}
  body.innerHTML='<div class="rw-code-big">'+esc(info.code)+'</div>'
  +'<div class="muted" style="font-size:.78rem;text-align:center;margin:4px 0 10px">'+esc(info.url)+' · '+esc(info.name)+'</div>'
  +'<div id="rwQr"></div>'
  +'<div class="rw-conn" id="rwHostSeen">'+(info.connected?'Κινητό συνδεδεμένο ✓':'Αναμονή για κινητό…')+'</div>';
  var q=document.getElementById('rwQr');
  if(q&&typeof qrCanvas==='function'){try{q.appendChild(qrCanvas(info.envelope,240));}catch(e){}}
}
function rhWellEngineKeepalive(){
  var w=rhWell();
  if(!w.optIn||!w.hostOn)return;
  var root=rhWellFrame();
  if(root.style.display!=='flex'){root.style.display='flex';root.style.visibility='hidden';root.style.pointerEvents='none';
    root.querySelector('#rwFrame').style.display='block';root.querySelector('#rwRemote').style.display='none';
    rhWellSend({cmd:'headless'});rhWellSend({cmd:'resume'});}
}
function rhWellEngineVisible(){
  var root=document.getElementById('rhWellRoot');
  if(root&&root.style.visibility==='hidden'){root.style.visibility='';root.style.pointerEvents='';rhWellSend({cmd:'ui'});}
}
/* ---------- loops: publish/drain (desktop) + poll (phone) ---------- */
var rwDrainTimer=null,rwPollTimer=null,rwLastPub=0,rwSeq=0,rwBackoff=0;
function rhWellStartLoops(){
  var w=rhWell();
  if(w.hostOn&&!rwDrainTimer){
    rwDrainTimer=setInterval(function(){
      rhInvoke('wellness_drain_cmds').then(function(list){
        (list||[]).forEach(function(s){try{var o=JSON.parse(s);if(o&&o.cmd==='open-ui'){rhWellnessOpen();}else{rhWellSend(o);}}catch(e){}});
      }).catch(function(){});
      rhInvoke('wellness_host_info').then(function(info){
        var el=document.getElementById('rwHostSeen');
        if(el&&info)el.textContent=info.connected?'Κινητό συνδεδεμένο ✓':'Αναμονή για κινητό…';
      }).catch(function(){});
    },1200);
  }
  if(w.source==='remote'&&w.remote&&!rwPollTimer){rwPollTimer=setInterval(rhWellPoll,2000);rhWellPoll();}
}
function rhWellStopLoops(){
  if(rwDrainTimer){clearInterval(rwDrainTimer);rwDrainTimer=null;}
  if(rwPollTimer){clearInterval(rwPollTimer);rwPollTimer=null;}
}
function rhWellPublish(obj){
  var w=rhWell();if(!w.hostOn)return;
  rhInvoke('wellness_publish',{json:JSON.stringify(obj)}).catch(function(){});
}
/* ---------- phone remote panel ---------- */
function rhWellDiscover(foundId,codeId){
  var out=document.getElementById(foundId||'rwFound');if(out)out.textContent='Αναζήτηση στο τοπικό δίκτυο…';
  rhInvoke('wellness_remote_discover').then(function(list){
    if(!out)return;
    if(!list||!list.length){out.textContent='Δεν βρέθηκε υπολογιστής με ανοιχτή συνεδρία. Άνοιξε στον υπολογιστή: Ρυθμίσεις → Ευεξία → Σύνδεση κινητού.';return;}
    out.innerHTML='';
    list.forEach(function(d){
      var b=document.createElement('button');b.className='btn btn-ghost rw-foundbtn';b.textContent=d.name+' · '+d.h;
      b.addEventListener('click',function(){var w=rhWell();w.remote={h:d.h,p:d.p,c:(w.remote&&w.remote.c)||'',name:d.name};saveState();
        var ci=document.getElementById(codeId||'rwCode');if(ci)ci.value=w.remote.c;
        out.textContent='Επιλέχθηκε: '+d.name+'. Βάλε τον κωδικό και πάτα Σύνδεση.';});
      out.appendChild(b);
    });
  }).catch(function(){if(out)out.textContent='Η αναζήτηση απαιτεί την εφαρμογή (native).';});
}
function rhWellConnect(codeId){
  var w=rhWell();
  var ci=document.getElementById(codeId||'rwCode');
  var code=(ci?ci.value:'').replace(/[^A-Za-z0-9]/g,'').toUpperCase();
  if(code.length!==8){showToast('Ο κωδικός έχει 8 χαρακτήρες.');return;}
  if(!w.remote||!w.remote.h){showToast('Πρώτα Αναζήτηση για τον υπολογιστή.');return;}
  w.remote.c=code;saveState();
  rhWellStopLoops();rwSeq=0;rwBackoff=0;
  rhWellnessOpen();
  var sh=document.getElementById('rhWellConnect');if(sh)sh.remove();
}
function rhWellConnectSheet(){
  var ov=document.getElementById('rhWellConnect');
  if(!ov){
    ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhWellConnect';ov.style.display='flex';
    ov.innerHTML='<div class="sy-card rw-host-card"><h3 style="margin:0 0 6px">Κάμερα υπολογιστή</h3>'
    +'<p class="muted" style="font-size:.8rem;line-height:1.45">Ο υπολογιστής κρατά την κάμερα· το κινητό βλέπει μόνο αριθμούς και ειδοποιήσεις. Ίδιο τοπικό δίκτυο.</p>'
    +'<div class="rw-remote"><input id="rwCode2" class="rw-code" maxlength="9" placeholder="Κωδικός 8 χαρακτήρων" aria-label="Κωδικός σύνδεσης">'
    +'<button class="btn btn-ghost" onclick="rhWellDiscover(\'rwFound2\',\'rwCode2\')">Αναζήτηση</button>'
    +'<button class="btn btn-primary" onclick="rhWellConnect(\'rwCode2\')">Σύνδεση</button>'
    +'<div id="rwFound2" class="rw-found"></div></div>'
    +'<div class="actions" style="margin-top:12px"><button class="btn btn-ghost" id="rwConnClose">Κλείσιμο</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#rwConnClose').addEventListener('click',function(){ov.remove();});
  }
  ov.style.display='flex';
  var w=rhWell();var ci=ov.querySelector('#rwCode2');if(ci&&w.remote)ci.value=w.remote.c||'';
}
function gpWellRefresh(){
  var b=document.getElementById('gpWellBody');if(!b)return;
  var w=rhWell();
  b.innerHTML='<label class="gp-check"><input type="checkbox" id="gpWellChk"'+(w.optIn?' checked':'')+' onchange="rhWellnessToggleOpt();gpWellRefresh()">'
  +'<span><strong>Παρακολούθηση στάσης &amp; ματιών (ORTHO)</strong><small>Τοπική ανάλυση κάμερας· ειδοποιήσεις μόνο· ανενεργό μέχρι το opt-in.</small></span></label>'
  +(w.optIn?'<div class="actions" style="margin-top:8px;align-items:center">'
    +'<button type="button" class="gp-eye" onclick="rhWellEye()" aria-label="Άνοιγμα διεπαφής ευεξίας" title="Άνοιγμα διεπαφής ευεξίας">'+rwEyeSvg()+'</button>'
    +(rhIsMobile()?'':'<button type="button" class="btn btn-ghost" onclick="rhWellHostSheet()">Σύνδεση κινητού</button>')
    +'<span class="gp-note" style="margin:0">'+(rhIsMobile()?'Το μάτι ανοίγει τη διεπαφή και την κάμερα στον υπολογιστή — όχι εδώ.':'Το μάτι ανοίγει τη διεπαφή ευεξίας με την κάμερα αυτής της συσκευής.')+'</span></div>':'');
}
function rwEyeSvg(){return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';}
/* Το μάτι: στο κινητό ανοίγει τη διεπαφή ΣΤΟΝ ΥΠΟΛΟΓΙΣΤΗ (companion ή Ρυθμός desktop)·
   στον υπολογιστή ανοίγει τον τοπικό χώρο ευεξίας με άδεια κάμερας. */
function rhWellEye(){
  var w=rhWell();
  if(!w.optIn){rhWellConsent();return;}
  if(!rhIsMobile()){if(typeof gpClose==='function')gpClose();rhWellnessOpen();return;}
  w.source='remote';saveState();
  if(w.remote&&w.remote.c&&w.remote.h){
    rhWellRemoteCmd({cmd:'open-ui'});rhWellStartLoops();
    showToast('Στον υπολογιστή άνοιξε η διεπαφή ευεξίας με την κάμερα.');
    return;
  }
  rhInvoke('wellness_remote_discover').then(function(list){
    if(list&&list.length){
      var d=list[0];w.remote={h:d.h,p:d.p,c:(w.remote&&w.remote.c)||'',name:d.name};saveState();
      if(w.remote.c){rhWellRemoteCmd({cmd:'open-ui'});rhWellStartLoops();showToast('Άνοιξε στον υπολογιστή: '+d.name);}
      else rhWellEyeSheet('Βρέθηκε ο υπολογιστής «'+d.name+'». Βάλε τον κωδικό 8 χαρακτήρων που δείχνει ο companion.');
      return;
    }
    rhWellEyeSheet(null);
  }).catch(function(){rhWellEyeSheet(null);});
}
function rhWellEyeSheet(msg){
  var ov=document.getElementById('rhWellEye');
  if(ov)ov.remove();
  ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhWellEye';ov.style.display='flex';
  ov.innerHTML='<div class="sy-card rw-host-card"><h3 style="margin:0 0 6px">Άνοιγμα στον υπολογιστή</h3>'
  +'<p class="muted" style="font-size:.8rem;line-height:1.5">'+(msg||'Δεν βρέθηκε υπολογιστής με ενεργή συνεδρία ευεξίας στο τοπικό δίκτυο.')+'</p>'
  +'<p class="muted" style="font-size:.78rem;line-height:1.5">Στον υπολογιστή — <strong>χωρίς να τρέχει ο Ρυθμός</strong> — τρέξε:<br><code class="rw-cmd">python3 companion/rhythmos-wellness-host.py</code><br>Μένει σε αναμονή (headless)· η διεπαφή και η κάμερα ανοίγουν στον υπολογιστή όταν πατήσεις το μάτι εδώ. Μετά πάτα «Αναζήτηση».</p>'
  +'<div class="rw-remote"><input id="rwCode3" class="rw-code" maxlength="9" placeholder="Κωδικός 8 χαρακτήρων" aria-label="Κωδικός σύνδεσης">'
  +'<button type="button" class="btn btn-ghost" onclick="rhWellEyeDiscover()">Αναζήτηση</button>'
  +'<button type="button" class="btn btn-primary" onclick="rhWellEyeConnect()">Σύνδεση &amp; άνοιγμα</button>'
  +'<div id="rwFound3" class="rw-found"></div></div>'
  +'<div class="actions" style="margin-top:12px"><button type="button" class="btn btn-ghost" id="rwEyeClose">Κλείσιμο</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#rwEyeClose').addEventListener('click',function(){ov.remove();});
  var w=rhWell();var ci=ov.querySelector('#rwCode3');if(ci&&w.remote)ci.value=w.remote.c||'';
}
function rhWellEyeDiscover(){rhWellDiscover('rwFound3','rwCode3');}
function rhWellEyeConnect(){
  var w=rhWell();
  var ci=document.getElementById('rwCode3');
  var code=(ci?ci.value:'').replace(/[^A-Za-z0-9]/g,'').toUpperCase();
  if(code.length!==8){showToast('Ο κωδικός έχει 8 χαρακτήρες.');return;}
  if(!w.remote||!w.remote.h){showToast('Πρώτα Αναζήτηση για τον υπολογιστή.');return;}
  w.remote.c=code;saveState();
  var ov=document.getElementById('rhWellEye');if(ov)ov.remove();
  rhWellStopLoops();rwSeq=0;rwBackoff=0;
  rhWellRemoteCmd({cmd:'open-ui'});rhWellStartLoops();
  showToast('Στον υπολογιστή άνοιξε η διεπαφή ευεξίας με την κάμερα.');
}
function rhWellRemoteOpen(){
  var w=rhWell();
  var root=rhWellFrame();
  root.querySelector('#rwFrame').style.display='none';
  var panel=root.querySelector('#rwRemote');
  panel.style.display='flex';
  if(!panel.dataset.built){
    panel.dataset.built='1';
    panel.innerHTML='<div class="rw-rhead"><strong>Απομακρυσμένη ευεξία</strong><span id="rwRState" class="rw-conn">Σύνδεση…</span></div>'
    +'<div class="rw-tiles"><div class="rw-tile"><span>Στάση</span><b id="rwTps">—</b></div>'
    +'<div class="rw-tile"><span>Βλεφαρισμοί</span><b id="rwTbpm">—</b></div>'
    +'<div class="rw-tile"><span>Φορτίο</span><b id="rwTdose">—</b></div>'
    +'<div class="rw-tile"><span>Μηχανή</span><b id="rwTeng">—</b></div></div>'
    +'<div class="rw-controls">'
    +'<button class="btn btn-primary" id="rwPause">Παύση</button>'
    +'<button class="btn btn-ghost" id="rwCal">Βαθμονόμηση</button>'
    +'<button class="btn btn-ghost" id="rwBreak">Έκανα διάλειμμα</button>'
    +'<select id="rwPreset" class="rw-select" aria-label="Προφίλ"><option value="loose">Χαλαρό</option><option value="balanced" selected>Ισορροπημένο</option><option value="strict">Αυστηρό</option></select>'
    +'<label class="rw-sl">Αυστηρότητα <b id="rwThV">62</b><input type="range" id="rwTh" min="30" max="90" step="1" value="62"></label>'
    +'<label class="rw-sl">Ευαισθησία ματιών <b id="rwEyeV">0.30</b><input type="range" id="rwEye" min="0.10" max="0.60" step="0.01" value="0.30"></label>'
    +'<button class="btn btn-ghost" id="rwSound">Ήχος: ON</button>'
    +'<button class="btn btn-ghost" id="rwLink2"></button>'
    +'<button class="btn btn-stop" id="rwDisc">Αποσύνδεση</button>'
    +'</div><div class="rw-feedhead">Γεγονότα</div><div id="rwFeed" class="rw-feed scroll"></div>';
    panel.querySelector('#rwPause').addEventListener('click',function(){
      var b=panel.querySelector('#rwPause');var pause=b.textContent==='Παύση';
      rhWellRemoteCmd({cmd:pause?'pause':'resume'});b.textContent=pause?'Συνέχεια':'Παύση';
    });
    panel.querySelector('#rwCal').addEventListener('click',function(){rhWellRemoteCmd({cmd:'cal'});showToast('Βαθμονόμηση: κάθισε όπως θες να θεωρείται «σωστό».');});
    panel.querySelector('#rwBreak').addEventListener('click',function(){rhWellRemoteCmd({cmd:'break'});showToast('Το διάλειμμα καταγράφηκε.');});
    panel.querySelector('#rwPreset').addEventListener('change',function(e){rhWellRemoteCmd({cmd:'preset',k:e.target.value});});
    var thT=null,eyeT=null;
    panel.querySelector('#rwTh').addEventListener('input',function(e){
      var v=+e.target.value;panel.querySelector('#rwThV').textContent=v;
      clearTimeout(thT);thT=setTimeout(function(){rhWellRemoteCmd({cmd:'tune',th:v});},250);
    });
    panel.querySelector('#rwEye').addEventListener('input',function(e){
      var v=+e.target.value;panel.querySelector('#rwEyeV').textContent=v.toFixed(2);
      clearTimeout(eyeT);eyeT=setTimeout(function(){rhWellRemoteCmd({cmd:'tune',eyeOff:v});},250);
    });
    panel.querySelector('#rwSound').addEventListener('click',function(){
      var b=panel.querySelector('#rwSound');var on=b.textContent.indexOf('ON')>=0;
      rhWellRemoteCmd({cmd:'sound',v:!on});b.textContent='Ήχος: '+(on?'OFF':'ON');
    });
    panel.querySelector('#rwLink2').addEventListener('click',rhWellnessToggleLink);
    panel.querySelector('#rwDisc').addEventListener('click',function(){
      var w=rhWell();w.remote=null;saveState();rhWellStopLoops();rhWellnessClose();render();showToast('Αποσυνδέθηκες από τον υπολογιστή.');
    });
  }
  panel.querySelector('#rwLink2').textContent=w.link?'Ειδοποιήσεις στον Ρυθμό: ON':'Ειδοποιήσεις στον Ρυθμό: OFF';
  rhWellStartLoops();
}
function rhWellRemoteCmd(obj){
  var w=rhWell();if(!w.remote)return Promise.resolve();
  return rhInvoke('wellness_remote_cmd',{h:w.remote.h,p:w.remote.p,c:w.remote.c,json:JSON.stringify(obj)})
    .catch(function(e){var el=document.getElementById('rwRState');if(el)el.textContent='Σφάλμα: '+String(e&&e.message||e).slice(0,60);});
}
function rhWellPoll(){
  var w=rhWell();if(!w.remote||w.source!=='remote')return;
  rhInvoke('wellness_remote_poll',{h:w.remote.h,p:w.remote.p,c:w.remote.c,since:rwSeq}).then(function(txt){
    rwBackoff=0;
    var d=JSON.parse(txt);rwSeq=d.seq||rwSeq;
    var st=d.state||{};
    var set=function(id,v){var e=document.getElementById(id);if(e)e.textContent=v;};
    set('rwTps',st.posture===null||st.posture===undefined?'—':Math.round(st.posture));
    set('rwTbpm',st.bpm===null||st.bpm===undefined?'—':(+st.bpm).toFixed(1));
    set('rwTdose',(st.doseMin||0)+'′');
    set('rwTeng',st.cam?(st.run?'ζωντανή':'παύση'):(st.phase||'αναμονή'));
    var rs=document.getElementById('rwRState');if(rs)rs.textContent='Συνδεδεμένο: '+(d.name||w.remote.name||w.remote.h);
    var feed=document.getElementById('rwFeed');
    (d.events||[]).forEach(function(ev){
      rhWellSurface(ev);
      if(feed){
        var row=document.createElement('div');row.className='rw-ev '+ev.sev;
        row.innerHTML='<b>'+esc(ev.title)+'</b><span>'+esc(ev.body||'')+'</span>';
        feed.insertBefore(row,feed.firstChild);
        while(feed.children.length>30)feed.removeChild(feed.lastChild);
      }
    });
  }).catch(function(e){
    rwBackoff=Math.min(rwBackoff+1,5);
    var rs=document.getElementById('rwRState');
    if(rs)rs.textContent='Χάθηκε η σύνδεση — προσπάθεια '+(rwBackoff)+'/5…';
    if(rwBackoff>=5){rhWellStopLoops();if(rs)rs.textContent='Αποσυνδέθηκε. Πάτα Επανασύνδεση στις Ρυθμίσεις.';}
  });
}
function rhWellTrack(ev){
  var w=rhWell();if(!w.sess)w.sess={start:Date.now(),n:0,by:{},posture:0,eyes:0,breaks:0};
  var s=w.sess;s.n++;s.by[ev.kind||'info']=(s.by[ev.kind||'info']||0)+1;
  if(ev.kind==='posture')s.posture++;
  if(ev.kind==='eyes'||ev.kind==='dry')s.eyes++;
  if(ev.kind==='break'||ev.kind==='micro')s.breaks++;
}
function rhWellBeep(sev){
  try{
    var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    if(!rwAC)rwAC=new AC();
    var t=rwAC.currentTime;
    var f=sev==='danger'?880:(sev==='eye'?660:520);
    for(var i=0;i<2;i++){
      var o=rwAC.createOscillator(),g=rwAC.createGain();
      o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(0.0001,t+i*0.18);
      g.gain.exponentialRampToValueAtTime(0.22,t+i*0.18+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,t+i*0.18+0.15);
      o.connect(g);g.connect(rwAC.destination);o.start(t+i*0.18);o.stop(t+i*0.18+0.16);
    }
  }catch(e){}
}
var rwAC=null;
function rhWellToggleStrict(){
  var w=rhWell();w.strict=!w.strict;saveState();
  var b=document.getElementById('rwStrict');if(b)b.textContent=w.strict?'Αυστηρές: ON':'Αυστηρές: OFF';
  showToast(w.strict?'Αυστηρές ειδοποιήσεις: ήχος σε κάθε συμβάν στάσης/ματιών.':'Ήπιες ειδοποιήσεις: ανασκόπηση στο τέλος της συνεδρίας.');
  if(w.strict)rhWellBeep('info');
}
function rhWellSurface(ev){
  var w=rhWell();if(!w.link||!w.optIn)return;
  rhWellTrack(ev);
  if(ev.sev==='danger'){document.body.classList.add('rh-alarming');setTimeout(function(){document.body.classList.remove('rh-alarming');},4000);}
  if(w.strict&&(ev.sev==='danger'||ev.sev==='warn'||ev.sev==='eye')){
    rhWellBeep(ev.sev);
    if(typeof pushAlert==='function')pushAlert(ev.title+(ev.body?' · '+ev.body:''),ev.sev==='danger'?'danger':'warn');
    return;
  }
  showToast(ev.title+(ev.body?' · '+ev.body:''));
}
function rhWellSuggestion(s){
  if(s.posture>=s.eyes&&s.posture>0)return 'Η στάση επιβαρύνεται περισσότερο: σήκωσε την οθόνη στο ύψος των ματιών και στήριξε την πλάτη· βάλε υπενθύμιση μικροδιαλείμματος κάθε 20′.';
  if(s.eyes>0)return 'Τα μάτια κουράζονται: κανόνας 20-20-20 (κάθε 20′ κοίτα 20″ μακριά) και συνειδητά ανοιγοκλείσματα· μείωσε τη φωτεινότητα τη νύχτα.';
  if(s.breaks===0)return 'Δεν καταγράφηκε διάλειμμα: κλείδωσε ένα μικροδιάλειμμα 90″ ανά κύκλο Pomodoro — η ανασκόπηση θα το δείχνει.';
  return 'Καλή συνεδρία: κράτα τον ίδιο ρυθμό διαλειμμάτων και στάσης· οι αυστηρές ειδοποιήσεις μπορούν να μείνουν κλειστές.';
}
function rhWellReview(){
  var w=rhWell();var s=w.sess;
  if(!w.optIn||!s||!s.n)return;
  var ov=document.getElementById('rhWellReview');if(ov)ov.remove();
  var mins=Math.max(1,Math.round((Date.now()-s.start)/60000));
  ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhWellReview';ov.style.display='flex';
  ov.innerHTML='<div class="sy-card rw-host-card"><h3 style="margin:0 0 4px">Ανασκόπηση συνεδρίας ευεξίας</h3>'
  +'<p class="muted" style="font-size:.78rem">'+mins+'′ παρακολούθησης · '+s.n+' συμβάντα</p>'
  +'<div class="rw-rev-grid">'
  +'<div><b>'+s.posture+'</b><span>στάση</span></div>'
  +'<div><b>'+s.eyes+'</b><span>μάτια/ξηρότητα</span></div>'
  +'<div><b>'+s.breaks+'</b><span>διαλείμματα</span></div>'
  +'<div><b>'+s.n+'</b><span>σύνολο</span></div></div>'
  +'<p class="rw-rev-sug">'+esc(rhWellSuggestion(s))+'</p>'
  +'<label class="gp-check" style="margin-top:10px"><input type="checkbox" id="rwRevStrict"'+(w.strict?' checked':'')+' onchange="rhWellToggleStrict()"><span><strong>Αυστηρές ειδοποιήσεις</strong><small>Ήχος + ειδοποίηση σε κάθε συμβάν· αλλιώς μόνο αυτή η ανασκόπηση.</small></span></label>'
  +'<div class="actions" style="margin-top:12px"><button type="button" class="btn btn-primary" id="rwRevOk">Εντάξει</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#rwRevOk').addEventListener('click',function(){ov.remove();});
  w.sess={start:Date.now(),n:0,by:{},posture:0,eyes:0,breaks:0};saveState();
}
function rhWellReviewAuto(){var w=rhWell();if(w.optIn&&w.sess&&w.sess.n>0&&!w.strict)rhWellReview();}
/* ---------- bridge from ORTHO iframe ---------- */
window.addEventListener('message',function(ev){
  var f=document.getElementById('rwFrame');
  if(!f||ev.source!==f.contentWindow)return;
  var d=ev.data;if(!d||d.source!=='ortho-wellness'||d.v!==1)return;
  var w=rhWell();
  if(d.type==='sample'){
    var dot=document.getElementById('rwDot');
    if(dot){dot.className='rw-dot'+(d.live?' live':'');dot.title='στάση '+(d.posture===null?'—':Math.round(d.posture))+' · φορτίο '+d.doseMin+'′';}
    var now=Date.now();
    if(w.hostOn&&now-rwLastPub>1900){rwLastPub=now;rhWellPublish({state:d});}
    return;
  }
  if(d.type==='error'){
    if(d.kind==='vendor')showToast('Λείπουν τα τοπικά μοντέλα όρασης. Τρέξε scripts/fetch-wellness-vendor.py στον υπολογιστή.');
    else showToast('Η κάμερα δεν είναι διαθέσιμη σε αυτή τη συσκευή.');
    if(w.hostOn)rhWellPublish({state:{vendor:false,cam:false,phase:'vendor-missing'}});
    return;
  }
  if(d.type!=='event')return;
  rhWellTrack(d);
  if(w.strict&&(d.sev==='danger'||d.sev==='warn'||d.sev==='eye')){rhWellBeep(d.sev);if(typeof pushAlert==='function')pushAlert(d.title+(d.body?' · '+d.body:''),d.sev==='danger'?'danger':'warn');}
  if(w.hostOn)rhWellPublish({event:d});
  rhWellSurface(d);
});
