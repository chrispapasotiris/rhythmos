/* ===== PDF TOOLS v1 (S2) — Συνένωση πολλών PDF + Διαχωρισμός ενός σε N μέρη =====
   pdf-lib 1.17.1 (MIT) vendored · καθαρά client-side, κανένα network/shell.
   Caps ασφαλείας: ≤32 MB συνολικά input, ≤50 αρχεία, ≤2000 σελίδες ανά εργασία. */
(function(){
'use strict';
var MAX_TOTAL=32*1024*1024, MAX_FILES=50, MAX_PAGES=2000;
var root=null,mergeFiles=[],mode='pages';
var vDocs=[],vPages=[],thumbBusy=false;
function el(id){return document.getElementById(id);}
function say(m){if(typeof window.showToast==='function')window.showToast(m);}
function err(m){var e=el('pdErr');if(e)e.textContent=m;}
function close(){if(root){root.style.display='none';root.classList.remove('pd-full');}}
function fmtMB(n){return (n/1048576).toFixed(1)+' MB';}
function download(blob,name){
  var u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(u);a.remove();},4000);
}
async function loadDoc(buf){
  return await window.PDFLib.PDFDocument.load(buf,{ignoreEncryption:false});
}
function mergeView(){
  var b=el('pdBody');
  b.innerHTML='<p class="pd-note">Διάλεξε πολλά PDF· ενώνονται με τη σειρά της λίστας (≤'+MAX_FILES+' αρχεία, ≤32 MB συνολικά).</p>'
    +'<input type="file" id="pdIn" accept="application/pdf" multiple>'
    +'<div id="pdList"></div><div class="pd-err" id="pdErr"></div>'
    +'<div class="pd-actions"><button type="button" class="btn btn-primary" id="pdGo">Συνένωση & λήψη</button></div>';
  el('pdIn').onchange=function(){
    mergeFiles=Array.prototype.slice.call(this.files||[]);
    if(mergeFiles.length>MAX_FILES){err('Πάνω από '+MAX_FILES+' αρχεία.');mergeFiles=[];}
    var tot=mergeFiles.reduce(function(s,f){return s+f.size;},0);
    if(tot>MAX_TOTAL){err('Συνολικό μέγεθος '+fmtMB(tot)+' > 32 MB.');mergeFiles=[];}
    renderList();
  };
  el('pdGo').onclick=async function(){
    err('');
    if(!mergeFiles.length){err('Διάλεξε πρώτα αρχεία.');return;}
    try{
      var out=await window.PDFLib.PDFDocument.create();
      var pages=0;
      for(var i=0;i<mergeFiles.length;i++){
        var doc=await loadDoc(await mergeFiles[i].arrayBuffer());
        pages+=doc.getPageCount();
        if(pages>MAX_PAGES){err('Ξεπεράστηκε το όριο των '+MAX_PAGES+' σελίδων.');return;}
        var cp=await out.copyPages(doc,doc.getPageIndices());
        cp.forEach(function(p){out.addPage(p);});
      }
      var bytes=await out.save();
      download(new Blob([bytes],{type:'application/pdf'}),'rhythmos-merged.pdf');
      say('Ενώθηκαν '+mergeFiles.length+' PDF ('+pages+' σελίδες).');
    }catch(e){err('Αποτυχία ανάγνωσης PDF (κρυπτογραφημένο ή κατεστραμμένο;): '+e.message);}
  };
  renderList();
}
function renderList(){
  var l=el('pdList');if(!l)return;
  l.innerHTML=mergeFiles.map(function(f,i){
    return '<div class="pd-row"><span class="pd-name">'+(i+1)+'. '+f.name.replace(/[<>&"]/g,'')+'</span>'
      +'<span class="pd-size">'+fmtMB(f.size)+'</span>'
      +'<button type="button" class="pd-mv" data-i="'+i+'" data-d="-1" aria-label="Πάνω">↑</button>'
      +'<button type="button" class="pd-mv" data-i="'+i+'" data-d="1" aria-label="Κάτω">↓</button></div>';
  }).join('');
  Array.prototype.forEach.call(l.querySelectorAll('.pd-mv'),function(btn){
    btn.onclick=function(){
      var i=+btn.dataset.i,d=+btn.dataset.d,j=i+d;
      if(j<0||j>=mergeFiles.length)return;
      var t=mergeFiles[i];mergeFiles[i]=mergeFiles[j];mergeFiles[j]=t;
      renderList();
    };
  });
}
function splitView(){
  var b=el('pdBody');
  b.innerHTML='<p class="pd-note">Διάλεξε ένα PDF και σε πόσα μέρη θα σπάσει (ίσα κομμάτια σελιδών).</p>'
    +'<input type="file" id="pdIn1" accept="application/pdf">'
    +'<div class="pd-row"><label for="pdN">Μέρη</label><input type="number" id="pdN" min="2" max="12" value="2" style="width:80px"></div>'
    +'<div class="pd-err" id="pdErr"></div><div id="pdOut"></div>'
    +'<div class="pd-actions"><button type="button" class="btn btn-primary" id="pdGo1">Διαχωρισμός</button></div>';
  el('pdGo1').onclick=async function(){
    err('');el('pdOut').innerHTML='';
    var f=el('pdIn1').files&&el('pdIn1').files[0];
    if(!f){err('Διάλεξε πρώτα ένα PDF.');return;}
    if(f.size>MAX_TOTAL){err('Αρχείο '+fmtMB(f.size)+' > 32 MB.');return;}
    var n=Math.max(2,Math.min(12,parseInt(el('pdN').value,10)||2));
    try{
      var doc=await loadDoc(await f.arrayBuffer());
      var total=doc.getPageCount();
      if(total>MAX_PAGES){err('Πάνω από '+MAX_PAGES+' σελίδες.');return;}
      if(total<n){err('Το PDF έχει '+total+' σελίδες — δεν σπάει σε '+n+' μέρη.');return;}
      var per=Math.ceil(total/n),links=[];
      for(var i=0;i<n;i++){
        var from=i*per,to=Math.min(total,(i+1)*per);
        if(from>=to)break;
        var out=await window.PDFLib.PDFDocument.create();
        var idx=[];for(var p=from;p<to;p++)idx.push(p);
        var cp=await out.copyPages(doc,idx);
        cp.forEach(function(pg){out.addPage(pg);});
        var bytes=await out.save();
        var blob=new Blob([bytes],{type:'application/pdf'});
        var u=URL.createObjectURL(blob);
        links.push('<a class="pd-link" href="'+u+'" download="rhythmos-part-'+(i+1)+'.pdf">Μέρος '+(i+1)+' (σελ. '+(from+1)+'–'+to+')</a>');
      }
      el('pdOut').innerHTML=links.join('');
      say('Έτοιμα '+links.length+' μέρη — πάτα τους συνδέσμους για λήψη.');
    }catch(e){err('Αποτυχία ανάγνωσης PDF: '+e.message);}
  };
}

/* ---------- Προβολή: full-screen viewer, μία σελίδα τη φορά + μπάρα επεξεργασίας ---------- */
var vCur=0,vZoom=1,vSeq=0,vLastDel=-1;
function liveIdx(){var a=[];for(var i=0;i<vPages.length;i++)if(!vPages[i].del)a.push(i);return a;}
function pagesView(){
  if(vDocs.length){enterFull();return;}
  var b=el('pdBody');
  b.innerHTML='<p class="pd-note">Άνοιξε PDF για προβολή πλήρους οθόνης — μία σελίδα τη φορά, ζουμ, περιστροφή, διαγραφή, σειρά κι εξαγωγή. Όλα offline.</p>'
    +'<input type="file" id="pdVIn" accept="application/pdf" multiple>'
    +'<div class="pd-err" id="pdErr"></div>';
  el('pdVIn').onchange=function(){addViewerFiles(Array.prototype.slice.call(this.files||[]));};
}
async function addViewerFiles(files){
  err('');
  var tot=vDocs.reduce(function(s,d){return s+d.size;},0)+files.reduce(function(s,f){return s+f.size;},0);
  if(tot>MAX_TOTAL){err('Συνολικό μέγεθος > 32 MB.');return;}
  for(var i=0;i<files.length;i++){
    var f=files[i];
    try{
      var buf=await f.arrayBuffer();
      var lib=await window.PDFLib.PDFDocument.load(buf);
      if(vPages.length+lib.getPageCount()>MAX_PAGES){err('Όριο '+MAX_PAGES+' σελίδων.');return;}
      var pj=await window.pdfjsLib.getDocument({data:buf.slice(0)}).promise;
      var di=vDocs.length;
      vDocs.push({lib:lib,pj:pj,size:f.size,name:f.name});
      for(var p=0;p<lib.getPageCount();p++)vPages.push({d:di,i:p,rot:0,del:false});
    }catch(e){err('Αποτυχία ανάγνωσης «'+f.name+'»: '+e.message);return;}
  }
  enterFull();
}
function enterFull(){
  root.classList.add('pd-full');
  var b=el('pdBody');
  b.innerHTML='<div class="pd-vwrap">'
    +'<div class="pd-vbar"><span class="pd-vname" id="pdVName"></span><span class="pd-vcount" id="pdVCount"></span>'
    +'<span class="pd-vops">'
    +'<button type="button" id="pdVZo" aria-label="Σμίκρυνση">−</button>'
    +'<button type="button" id="pdVFit" aria-label="Προσαρμογή στο παράθυρο">⤢</button>'
    +'<button type="button" id="pdVZi" aria-label="Μεγέθυνση">+</button>'
    +'<button type="button" id="pdVRot" aria-label="Περιστροφή σελίδας">⟳</button>'
    +'<button type="button" id="pdVMl" aria-label="Μετακίνηση σελίδας αριστερά">←</button>'
    +'<button type="button" id="pdVMr" aria-label="Μετακίνηση σελίδας δεξιά">→</button>'
    +'<button type="button" id="pdVDel" aria-label="Διαγραφή σελίδας">✕</button>'
    +'<button type="button" id="pdVUndo" aria-label="Αναίρεση διαγραφής" hidden>↩</button>'
    +'<button type="button" id="pdVOut" class="pd-vexport">Εξαγωγή</button>'
    +'</span></div>'
    +'<div class="pd-vstage" id="pdVStage"><canvas id="pdVCanvas"></canvas><div class="pd-vempty" id="pdVEmpty" hidden></div></div>'
    +'<div class="pd-vnav"><button type="button" id="pdVPrev" aria-label="Προηγούμενη σελίδα">‹</button>'
    +'<input type="range" id="pdVRange" min="1" max="1" value="1" aria-label="Μετάβαση σε σελίδα">'
    +'<button type="button" id="pdVNext" aria-label="Επόμενη σελίδα">›</button></div>'
    +'<div class="pd-err" id="pdErr"></div></div>';
  el('pdVZo').onclick=function(){vZoom=Math.max(0.4,vZoom/1.25);renderCurrent();};
  el('pdVZi').onclick=function(){vZoom=Math.min(4,vZoom*1.25);renderCurrent();};
  el('pdVFit').onclick=function(){vZoom=1;renderCurrent();};
  el('pdVRot').onclick=function(){var p=curPage();if(!p)return;p.rot=(p.rot+90)%360;renderCurrent();};
  el('pdVMl').onclick=function(){moveCur(-1);};
  el('pdVMr').onclick=function(){moveCur(1);};
  el('pdVDel').onclick=function(){
    var li=liveIdx();if(!li.length)return;
    var p=vPages[li[Math.min(vCur,li.length-1)]];
    p.del=true;vLastDel=vPages.indexOf(p);
    vCur=Math.min(vCur,Math.max(0,liveIdx().length-1));
    el('pdVUndo').hidden=false;renderCurrent();
    say('Η σελίδα διαγράφηκε — ↩ για αναίρεση.');
  };
  el('pdVUndo').onclick=function(){
    if(vLastDel<0||!vPages[vLastDel])return;
    vPages[vLastDel].del=false;vCur=liveIdx().indexOf(vLastDel);vLastDel=-1;
    el('pdVUndo').hidden=true;renderCurrent();
  };
  el('pdVOut').onclick=exportViewer;
  el('pdVPrev').onclick=function(){vCur=Math.max(0,vCur-1);renderCurrent();};
  el('pdVNext').onclick=function(){vCur=Math.min(liveIdx().length-1,vCur+1);renderCurrent();};
  el('pdVRange').oninput=function(){vCur=(+this.value)-1;renderCurrent();};
  var li=liveIdx();vCur=Math.min(vCur,Math.max(0,li.length-1));
  renderCurrent();
}
function curPage(){var li=liveIdx();if(!li.length)return null;return vPages[li[Math.min(vCur,li.length-1)]];}
function moveCur(d){
  var li=liveIdx();if(li.length<2)return;
  var i=Math.min(vCur,li.length-1),j=i+d;
  if(j<0||j>=li.length)return;
  var a=li[i],b=li[j],tmp=vPages[a];vPages[a]=vPages[b];vPages[b]=tmp;
  vCur=j;renderCurrent();
}
async function renderCurrent(){
  var seq=++vSeq;
  var stage=el('pdVStage'),cv=el('pdVCanvas'),empty=el('pdVEmpty');
  if(!stage||!cv)return;
  var li=liveIdx(),p=curPage();
  var rng=el('pdVRange');
  if(rng){rng.max=String(Math.max(1,li.length));rng.value=String(li.length?Math.min(vCur,li.length-1)+1:1);}
  var cnt=el('pdVCount');
  if(cnt)cnt.textContent=li.length?('σελ. '+(Math.min(vCur,li.length-1)+1)+' / '+li.length):'0 σελίδες';
  var nm=el('pdVName');
  if(nm)nm.textContent=p?vDocs[p.d].name:'—';
  if(!p){cv.hidden=true;empty.hidden=false;empty.textContent='Όλες οι σελίδες διαγράφηκαν. Πάτα ↩ για αναίρεση ή ✕ για κλείσιμο.';return;}
  empty.hidden=true;cv.hidden=false;
  try{
    var page=await vDocs[p.d].pj.getPage(p.i+1);
    if(seq!==vSeq)return;
    var base=vDocs[p.d].lib.getPage(p.i).getRotation().angle;
    var rot=(base+p.rot)%360;
    var vp1=page.getViewport({scale:1,rotation:rot});
    var W=stage.clientWidth-28,H=stage.clientHeight-28;
    var fit=Math.min(W/vp1.width,H/vp1.height);
    if(!isFinite(fit)||fit<=0)fit=1;
    var vp=page.getViewport({scale:fit*vZoom,rotation:rot});
    var dpr=Math.min(2,window.devicePixelRatio||1);
    cv.width=Math.max(1,Math.ceil(vp.width*dpr));cv.height=Math.max(1,Math.ceil(vp.height*dpr));
    cv.style.width=Math.ceil(vp.width)+'px';cv.style.height=Math.ceil(vp.height)+'px';
    await page.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
  }catch(e){err('Αποτυχία προβολής σελίδας: '+e.message);}
}
async function exportViewer(){
  err('');
  var live=vPages.filter(function(p){return !p.del;});
  if(!live.length){err('Δεν υπάρχουν σελίδες για εξαγωγή.');return;}
  try{
    var out=await window.PDFLib.PDFDocument.create();
    for(var k=0;k<live.length;k++){
      var p=live[k];
      var cp=await out.copyPages(vDocs[p.d].lib,[p.i]);
      var pg=cp[0];
      var base=vDocs[p.d].lib.getPage(p.i).getRotation().angle;
      pg.setRotation(window.PDFLib.degrees((base+p.rot)%360));
      out.addPage(pg);
    }
    var bytes=await out.save();
    download(new Blob([bytes],{type:'application/pdf'}),'rhythmos-edited.pdf');
    say('Εξήχθησαν '+live.length+' σελίδες.');
  }catch(e){err('Αποτυχία εξαγωγής: '+e.message);}
}
function open(){
  if(!root){
    root=document.createElement('div');root.id='pdRoot';root.className='sy-overlay';
    root.innerHTML='<div class="sy-card"><div class="sy-head"><strong>PDF — προβολή & επεξεργασία</strong><button type="button" class="sy-x" aria-label="Κλείσιμο">✕</button></div>'
      +'<div class="pd-tabs"><button type="button" id="pdTabP">Προβολή</button><button type="button" id="pdTabM">Συνένωση</button><button type="button" id="pdTabS">Διαχωρισμός</button></div>'
      +'<div id="pdBody"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click',function(e){if(e.target===root)close();});
    root.querySelector('.sy-x').onclick=close;
    document.addEventListener('keydown',function(e){
      if(root.style.display!=='block')return;
      if(e.key==='Escape'){close();return;}
      if(!root.classList.contains('pd-full')||mode!=='pages')return;
      if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
      if(e.key==='ArrowLeft'){vCur=Math.max(0,vCur-1);renderCurrent();}
      else if(e.key==='ArrowRight'){vCur=Math.min(liveIdx().length-1,vCur+1);renderCurrent();}
      else if(e.key==='+'||e.key==='='){vZoom=Math.min(4,vZoom*1.25);renderCurrent();}
      else if(e.key==='-'){vZoom=Math.max(0.4,vZoom/1.25);renderCurrent();}
    });
    var rsT=null;
    window.addEventListener('resize',function(){
      if(!root||root.style.display!=='block'||!root.classList.contains('pd-full'))return;
      if(rsT)clearTimeout(rsT);
      rsT=setTimeout(function(){rsT=null;renderCurrent();},150);
    });
    el('pdTabP').onclick=function(){mode='pages';tabs();pagesView();};
    el('pdTabM').onclick=function(){mode='merge';root.classList.remove('pd-full');tabs();mergeView();};
    el('pdTabS').onclick=function(){mode='split';root.classList.remove('pd-full');tabs();splitView();};
  }
  root.style.display='block';
  tabs();
  if(mode==='pages')pagesView();else if(mode==='merge')mergeView();else splitView();
}
function tabs(){
  el('pdTabP').classList.toggle('on',mode==='pages');
  el('pdTabM').classList.toggle('on',mode==='merge');
  el('pdTabS').classList.toggle('on',mode==='split');
}
if(window.pdfjsLib&&window.pdfjsLib.GlobalWorkerOptions)window.pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs-3.11.174.worker.min.js';
window.openPdfTools=open;
})();
