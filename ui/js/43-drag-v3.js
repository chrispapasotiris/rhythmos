/* ===== ΣΥΡΣΙΜΟ ΔΡΑΣΤΗΡΙΟΤΗΤΩΝ v3: ΛΕΠΤΗ ΓΡΑΜΜΗ + ΣΩΣΤΗ ΘΕΣΗ ===== */
function rhMakeIndicator2(){
var el=document.createElement('div');
el.className='rh-drop-indicator';
el.style.height='6px';
el.style.border='none';
el.style.background='var(--primary)';
el.style.borderRadius='999px';
el.style.margin='6px 0';
el.style.opacity='0.9';
el.style.boxShadow='none';
return el;
}
function rhMoveDrag2(d,y){
if(!d.started)return;
d.clone.style.top=Math.max(4,Math.min(window.innerHeight-d.h-4,y-d.offY))+'px';
var rows=Array.prototype.slice.call(d.grp.cards).filter(function(c){return c.style.display!=='none';});
if(!rows.length)return;
var idx=rows.length;
for(var i=0;i<rows.length;i++){
var rr=rows[i].getBoundingClientRect();
if(y<rr.top+rr.height/2){idx=i;break;}
}
var to=idx>d.from?idx-1:idx;
if(to===d.from){
if(d.ind.parentNode)d.ind.parentNode.removeChild(d.ind);
d.index=null;
}else{
d.index=idx;
var parent=rows[0].parentNode;
if(idx<rows.length)parent.insertBefore(d.ind,rows[idx]);else parent.appendChild(d.ind);
}
}
function rhUpDrag2(d,ev){
window.removeEventListener('pointermove',d.onMove);
window.removeEventListener('pointerup',d.onUp);
window.removeEventListener('pointercancel',d.onCancel);
document.removeEventListener('touchmove',d.onTouchMove);
clearTimeout(d.timer);
cancelAnimationFrame(d.raf);
if(!d.started){rhDrag2=null;return;}
var rows=Array.prototype.slice.call(d.grp.cards).filter(function(c){return c.style.display!=='none';});
var from=d.from;
var to=null;
if(d.index!=null){to=d.index>from?d.index-1:d.index;if(to===from)to=null;}
if(from>=0&&to!=null&&to!==from&&to>=0&&to<rows.length){
var all=d.grp.cards.slice();
var moved=all.splice(from,1)[0];
all.splice(to,0,moved);
all.forEach(function(c,i){var o=rhActObj(rhCardKey(c));if(o)o.rhOrder=i+1;});
saveState();
showToast('Η σειρά αποθηκεύτηκε.');
}
if(d.clone)d.clone.remove();
if(d.ind&&d.ind.parentNode)d.ind.parentNode.removeChild(d.ind);
d.el.classList.remove('rh-dragging');
rhDrag2=null;
}
/* ===== ΤΕΛΟΣ ===== */
