/* ===== ΔΙΟΡΘΩΣΕΙΣ v1: ΑΝΤΙΘΕΣΗ + ΦΙΛΤΡΟ + ΙΣΤΟΡΙΚΟ + ΠΡΟΣΒΑΣΙΜΟΤΗΤΑ ===== */
function rhSrgbLin(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}
function rhRelLum(hex){var c=rhHex2Rgb(hex);return 0.2126*rhSrgbLin(c.r)+0.7152*rhSrgbLin(c.g)+0.0722*rhSrgbLin(c.b);}
function rhActFilter(){
var main=document.querySelector('main');if(!main)return;
var s=document.getElementById('rhActSearch');
rhActQ=(s?s.value:'').trim().toLowerCase();
var q=rhActQ,cat=rhActCat,filtering=!!(q||cat);
Array.prototype.forEach.call(main.querySelectorAll('.card.activity'),function(c){
var okQ=!q||(c.getAttribute('data-name')||'').indexOf(q)>=0;
var okC=!cat||c.getAttribute('data-cat')===cat;
c.style.display=(okQ&&okC)?'':'none';
});
var mk=document.getElementById('rh-monthly-card');
if(mk)mk.style.display=filtering?'none':'';
Array.prototype.forEach.call(main.querySelectorAll('.rh-mk-bar'),function(b){b.style.display=filtering?'none':'';});
var kids=Array.prototype.slice.call(main.children);
for(var i=0;i<kids.length;i++){
var el=kids[i];
if(!el.classList.contains('section-title')&&!el.classList.contains('rh-study-head'))continue;
var any=false;
for(var j=i+1;j<kids.length;j++){
var n=kids[j];
if(n.classList.contains('section-title')||n.classList.contains('rh-study-head'))break;
if(n.style.display==='none')continue;
if(n.classList.contains('card')||n.classList.contains('rh-empty')){any=true;break;}
}
el.style.display=any?'':'none';
}
Array.prototype.forEach.call(document.querySelectorAll('[data-rh-cat]'),function(b){b.classList.toggle('on',b.getAttribute('data-rh-cat')===cat);});
}
function rhHistSetDate(v){
if(!v)return;
var t=startOfDay(new Date(v+'T12:00:00').getTime());
if(!isFinite(t))return;
rhHistOff=Math.max(0,Math.min(3650,Math.round((startOfDay()-t)/86400000)));
var w=document.getElementById('rh-hist-card');if(w)w.innerHTML=rhHistCardHTML();
}
/* ===== ΤΕΛΟΣ ΔΙΟΡΘΩΣΕΩΝ v1 ===== */
