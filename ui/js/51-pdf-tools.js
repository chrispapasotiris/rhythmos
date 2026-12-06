/* ===== PDF TOOLS v1 (S2) — Συνένωση πολλών PDF + Διαχωρισμός ενός σε N μέρη =====
   pdf-lib 1.17.1 (MIT) vendored · καθαρά client-side, κανένα network/shell.
   Caps ασφαλείας: ≤32 MB συνολικά input, ≤50 αρχεία, ≤2000 σελίδες ανά εργασία. */
(function(){
'use strict';
var MAX_TOTAL=32*1024*1024, MAX_FILES=50, MAX_PAGES=2000;
var root=null,mergeFiles=[],mode='merge';
function el(id){return document.getElementById(id);}
function say(m){if(typeof window.showToast==='function')window.showToast(m);}
function err(m){var e=el('pdErr');if(e)e.textContent=m;}
function close(){if(root)root.style.display='none';}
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
function open(){
  if(!root){
    root=document.createElement('div');root.id='pdRoot';root.className='sy-overlay';
    root.innerHTML='<div class="sy-card"><div class="sy-head"><strong>PDF — συνένωση / διαχωρισμός</strong><button type="button" class="sy-x" aria-label="Κλείσιμο">✕</button></div>'
      +'<div class="pd-tabs"><button type="button" id="pdTabM">Συνένωση</button><button type="button" id="pdTabS">Διαχωρισμός</button></div>'
      +'<div id="pdBody"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click',function(e){if(e.target===root)close();});
    root.querySelector('.sy-x').onclick=close;
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.style.display==='block')close();});
    el('pdTabM').onclick=function(){mode='merge';tabs();mergeView();};
    el('pdTabS').onclick=function(){mode='split';tabs();splitView();};
  }
  root.style.display='block';
  tabs();
  if(mode==='merge')mergeView();else splitView();
}
function tabs(){
  el('pdTabM').classList.toggle('on',mode==='merge');
  el('pdTabS').classList.toggle('on',mode==='split');
}
window.openPdfTools=open;
})();
