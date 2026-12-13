/* ===== ΕΥΕΞΙΑ ΜΕΛΕΤΗΣ — προαιρετικό companion module (ORTHO) =====
   Ο Ρυθμός ξέρει ΜΟΝΟ γεγονότα/αριθμούς· ποτέ καρέ, ποτέ landmarks.
   Opt-in με ρητή συγκατάθεση· ο χώρος ρυθμίσεων του module είναι το ORTHO HUD
   σε iframe ίδιου origin· χωρίς σύνδεση δικτύου από αυτό το module. */
'use strict';
function rhWell(){if(!state.wellness)state.wellness={optIn:false,link:true};return state.wellness;}
function rhWellnessCardHTML(){
  var w=rhWell();
  return '<div class="section-title">Ευεξία μελέτης · προαιρετικό</div>'
  +'<div class="card"><div class="setting-row"><div><strong>Παρακολούθηση στάσης &amp; ματιών</strong>'
  +'<span class="muted">Προαιρετικό module (ORTHO). Τοπική ανάλυση κάμερας· ειδοποιήσεις μόνο. Ανενεργό μέχρι να το ενεργοποιήσεις.</span></div>'
  +'<button class="switch '+(w.optIn?'on':'')+'" onclick="rhWellnessToggleOpt()" aria-label="Ενεργοποίηση ευεξίας"></button></div>'
  +(w.optIn?'<div class="actions" style="margin-top:10px"><button class="btn btn-primary" onclick="rhWellnessOpen()">Άνοιγμα χώρου ευεξίας</button></div>':'')
  +'</div>';
}
function rhWellnessToggleOpt(){
  var w=rhWell();
  if(w.optIn){w.optIn=false;saveState();render();showToast('Η ευεξία απενεργοποιήθηκε.');return;}
  rhWellConsent();
}
function rhWellConsent(){
  var ov=document.createElement('div');ov.className='sy-overlay';ov.id='rhWellConsent';ov.style.display='flex';
  ov.innerHTML='<div class="sy-card" style="max-width:420px;margin:auto"><h3 style="margin:0 0 8px">Ευεξία μελέτης — συγκατάθεση</h3>'
  +'<p class="muted" style="font-size:.85rem;line-height:1.5">Το module χρησιμοποιεί την κάμερα <strong>μόνο τοπικά</strong>: τα καρέ αναλύονται και απορρίπτονται αμέσως, δεν αποθηκεύονται, δεν στέλνονται πουθενά. Ο Ρυθμός λαμβάνει μόνο αριθμούς και ειδοποιήσεις (στάση, βλεφαρισμός, διάλειμμα). Μπορείς να το κλείσεις οποιαδήποτε στιγμή.</p>'
  +'<div class="actions" style="margin-top:12px"><button class="btn btn-ghost" id="rwNo">Όχι τώρα</button><button class="btn btn-primary" id="rwYes">Ενεργοποίηση</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#rwNo').addEventListener('click',function(){ov.remove();});
  ov.querySelector('#rwYes').addEventListener('click',function(){
    var w=rhWell();w.optIn=true;saveState();ov.remove();render();showToast('Η ευεξία ενεργοποιήθηκε.');rhWellnessOpen();
  });
}
function rhWellnessToggleLink(){
  var w=rhWell();w.link=!w.link;saveState();
  var b=document.getElementById('rwLink');if(b)b.textContent=w.link?'Σύνδεση: ON':'Σύνδεση: OFF';
  showToast(w.link?'Οι ειδοποιήσεις θα φαίνονται στον Ρυθμό.':'Οι ειδοποιήσεις μένουν σιωπηλές μέσα στο module.');
}
function rhWellnessOpen(){
  var w=rhWell();
  if(!w.optIn){rhWellConsent();return;}
  var root=document.getElementById('rhWellRoot');
  if(!root){
    root=document.createElement('div');root.id='rhWellRoot';
    root.innerHTML='<div class="rw-bar"><button class="btn btn-ghost" id="rwClose">← Ρυθμός</button>'
    +'<strong class="rw-title">Ευεξία · ORTHO</strong><span class="rw-dot" id="rwDot"></span>'
    +'<button class="btn btn-ghost" id="rwLink"></button></div>'
    +'<iframe id="rwFrame" title="Χώρος ευεξίας ORTHO" allow="camera" src="wellness/ortho.html?embed=1"></iframe>';
    document.body.appendChild(root);
    root.querySelector('#rwClose').addEventListener('click',rhWellnessClose);
    root.querySelector('#rwLink').addEventListener('click',rhWellnessToggleLink);
  }
  root.querySelector('#rwLink').textContent=w.link?'Σύνδεση: ON':'Σύνδεση: OFF';
  root.style.display='flex';
  rhWellSend({cmd:'resume'});
}
function rhWellnessClose(){
  rhWellSend({cmd:'pause'});
  var root=document.getElementById('rhWellRoot');
  if(root)root.style.display='none';
}
function rhWellSend(msg){
  var f=document.getElementById('rwFrame');
  if(f&&f.contentWindow){try{f.contentWindow.postMessage(Object.assign({source:'rhythmos-wellness'},msg),'*');}catch(e){}}
}
window.addEventListener('message',function(ev){
  var f=document.getElementById('rwFrame');
  if(!f||ev.source!==f.contentWindow)return;
  var d=ev.data;if(!d||d.source!=='ortho-wellness'||d.v!==1)return;
  var w=rhWell();
  if(d.type==='sample'){
    var dot=document.getElementById('rwDot');
    if(dot){dot.className='rw-dot'+(d.live?' live':'');dot.title='στάση '+(d.posture===null?'—':Math.round(d.posture))+' · φορτίο '+d.doseMin+'′';}
    return;
  }
  if(d.type!=='event'||!w.link||!w.optIn)return;
  if(d.sev==='danger'){document.body.classList.add('rh-alarming');setTimeout(function(){document.body.classList.remove('rh-alarming');},4000);}
  showToast(d.title+(d.body?' · '+d.body:''));
});
