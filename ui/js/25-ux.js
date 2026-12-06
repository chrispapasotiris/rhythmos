/* ===== UX v1: ΕΝΑ ΣΥΝΟΛΟ + ΙΕΡΑΡΧΙΑ + ΙΣΤΟΡΙΚΟ + STEPPERS ===== */
var rhHistOff=0;
function rhHistStart(){return startOfDay(Date.now()-rhHistOff*86400000);}
function rhHistGo(d){
rhHistOff=Math.max(0,Math.min(365,rhHistOff+d));
var w=document.getElementById('rh-hist-card');
if(w)w.innerHTML=rhHistCardHTML();
}
function rhHistName(type,id){
if(typeof rhActName==='function')return rhActName(type,id);
if(type==='course'){var c=state.courses.find(function(x){return x.id===id;});return c?c.name:'Μάθημα';}
var d=FIXED_DEFS.find(function(x){return x.id===id;});return d?d.name:'Δραστηριότητα';
}
function rhSteppers(main){
Array.prototype.slice.call(main.querySelectorAll('.field input[type="number"]')).forEach(function(inp){
if(inp.getAttribute('data-rh-step'))return;
inp.setAttribute('data-rh-step','1');
var wrap=document.createElement('div');wrap.className='rh-step';
inp.parentNode.insertBefore(wrap,inp);
wrap.appendChild(inp);
var step=parseFloat(inp.getAttribute('step'))||1;
var mk=function(txt,dir){
var b=document.createElement('button');
b.type='button';b.className='rh-step-btn';b.textContent=txt;
b.setAttribute('aria-label',dir>0?'Αύξηση':'Μείωση');
b.onclick=function(){
var v=parseFloat(inp.value)||0,nv=v+dir*step;
var mn=parseFloat(inp.getAttribute('min')),mx=parseFloat(inp.getAttribute('max'));
if(isFinite(mn))nv=Math.max(mn,nv);
if(isFinite(mx))nv=Math.min(mx,nv);
inp.value=nv;
inp.dispatchEvent(new Event('input',{bubbles:true}));
inp.dispatchEvent(new Event('change',{bubbles:true}));
};
return b;
};
wrap.insertBefore(mk('−',-1),inp);
wrap.appendChild(mk('+',1));
});
}
function rhUxPass(){
var main=document.querySelector('main');if(!main)return;
var act=document.querySelector('.nav-btn.active'),label=act?act.textContent:'';
if(label.indexOf('Ημέρα')>=0){
var hs=main.querySelector('.hero-stats');
if(hs){
hs.classList.add('rh-3');
if(!document.getElementById('rhPlannedStat')){
var n=(typeof rhTodayNums==='function')?rhTodayNums():{planned:0};
var box=document.createElement('div');
box.className='stat-box';box.id='rhPlannedStat';
box.innerHTML='<span>Προγραμματισμένα</span><strong>'+fmtHM(n.planned)+'</strong>';
hs.appendChild(box);
}else{
var nn=(typeof rhTodayNums==='function')?rhTodayNums():{planned:0};
var st=document.querySelector('#rhPlannedStat strong');
if(st)st.textContent=fmtHM(nn.planned);
}
}
var nums=document.getElementById('rh-nums-card');
if(nums)nums.style.display='none';
var ns=document.getElementById('next-slot-card'),hero=main.querySelector('.card');
if(ns&&hero&&hero.parentNode&&ns.previousElementSibling!==hero){
hero.parentNode.insertBefore(ns,hero.nextSibling);
}
}
if(label.indexOf('Ρυθμίσεις')>=0)rhSteppers(main);
if(label.indexOf('Ανάλυση')>=0&&!document.getElementById('rh-hist-card')){
var w=document.createElement('div');w.id='rh-hist-card';w.innerHTML=rhHistCardHTML();
var f=document.getElementById('rh-feas-card');
if(f&&f.parentNode)f.parentNode.insertBefore(w,f.nextSibling);else main.appendChild(w);
}
Array.prototype.slice.call(main.querySelectorAll('.card')).forEach(function(c){
var u=!!c.querySelector('.pill.danger'),wa=!u&&!!c.querySelector('.pill.warn');
c.classList.toggle('rh-urgent',u);
c.classList.toggle('rh-watch',wa);
});
}
rhUxPass();
/* ===== ΤΕΛΟΣ UX v1 ===== */
