/* ===== POLISH v1: ΤΑΥΤΟΤΗΤΑ ΧΡΩΜΑΤΟΣ + ΕΥΘΥΓΡΑΜΜΙΣΗ + ΦΙΛΤΡΑ ===== */
var RH_SWATCHES=['#6366f1','#0ea5e9','#06b6d4','#10b981','#84cc16','#f59e0b','#f97316','#ef4444','#ec4899','#a855f7','#8b5cf6','#64748b'];
function rhHex2Rgb(h){
h=String(h||'').replace('#','');
if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
if(h.length!==6)return {r:99,g:102,b:241};
return {r:parseInt(h.slice(0,2),16),g:parseInt(h.slice(2,4),16),b:parseInt(h.slice(4,6),16)};
}
function rhRgb2Hex(r,g,b){
var f=function(v){v=Math.max(0,Math.min(255,Math.round(v)));return (v<16?'0':'')+v.toString(16);};
return '#'+f(r)+f(g)+f(b);
}
function rhShade(hex,amt){
var c=rhHex2Rgb(hex),t=amt<0?0:255,p=Math.abs(amt)/100;
return rhRgb2Hex(c.r+(t-c.r)*p,c.g+(t-c.g)*p,c.b+(t-c.b)*p);
}
function rhLum(hex){var c=rhHex2Rgb(hex);return (0.2126*c.r+0.7152*c.g+0.0722*c.b)/255;}
function rhPair(hex){var l=rhLum(hex);return {a:hex,b:l<0.28?rhShade(hex,28):rhShade(hex,-26)};}
function rhPickColor(){
var used={};
FIXED_DEFS.forEach(function(d){used[String(d.color||'').toLowerCase()]=1;});
state.courses.forEach(function(c){used[String(c.color||'').toLowerCase()]=1;});
for(var i=0;i<RH_SWATCHES.length;i++){if(!used[RH_SWATCHES[i]])return RH_SWATCHES[i];}
return RH_SWATCHES[Math.floor(Math.random()*RH_SWATCHES.length)];
}
function rhColorInit(){
FIXED_DEFS.forEach(function(d){
if(!d.color)d.color=rhPickColor();
if(!d.color2||String(d.color2).toLowerCase()===String(d.color).toLowerCase())d.color2=rhPair(d.color).b;
});
state.courses.forEach(function(c){
if(!c.color)c.color=rhPickColor();
if(!c.color2||String(c.color2).toLowerCase()===String(c.color).toLowerCase())c.color2=rhPair(c.color).b;
});
}
function rhActColor(type,id){
if(type==='course'){var c=state.courses.find(function(x){return x.id===id;});return c?c.color:'#64748b';}
var d=FIXED_DEFS.find(function(x){return x.id===id;});
return d?(d.color||'#64748b'):'#64748b';
}
function unplacedBadgesMount(){}
function rhSwatchRow(inputId,cur){
var h='<div class="rh-sw-row">';
RH_SWATCHES.forEach(function(c){
h+='<button type="button" class="rh-sw-btn'+(c.toLowerCase()===String(cur).toLowerCase()?' on':'')+'" data-col="'+c+'" style="background:'+c+'" onclick="rhPickSwatch(this,\''+inputId+'\')" aria-label="Χρώμα '+c+'"></button>';
});
h+='<label class="rh-sw-custom" title="Προσαρμοσμένο χρώμα"><input type="color" id="'+inputId+'" value="'+cur+'" oninput="rhSwatchSync(\''+inputId+'\')"><span>+</span></label></div>'
+'<div class="rh-sw-prev"><span class="rh-sw-icon" id="'+inputId+'Prev"></span><b id="'+inputId+'Name">Προεπισκόπηση</b></div>';
return h;
}
function rhPickSwatch(btn,inputId){
var inp=document.getElementById(inputId);if(!inp)return;
inp.value=btn.getAttribute('data-col');
rhSwatchSync(inputId);
}
function rhSwatchSync(inputId){
var inp=document.getElementById(inputId);if(!inp)return;
var col=inp.value,row=inp.closest('.rh-sw-row');
if(row)Array.prototype.forEach.call(row.querySelectorAll('.rh-sw-btn'),function(b){b.classList.toggle('on',String(b.getAttribute('data-col')).toLowerCase()===col.toLowerCase());});
var p=document.getElementById(inputId+'Prev');
if(p){var pr=rhPair(col);p.style.background='linear-gradient(140deg,'+pr.a+','+pr.b+')';p.style.color=rhInk(col);}
}
function rhNamePrev(nameId,inputId){
var n=document.getElementById(nameId),p=document.getElementById(inputId+'Prev'),t=document.getElementById(inputId+'Name');
var v=n?n.value.trim():'';
if(p)p.textContent=(v.charAt(0)||'•').toUpperCase();
if(t)t.textContent=v||'Προεπισκόπηση';
}
function fixedCard(def,index){
var info=fixedInfo(def.id);
var rest=(typeof isRestorative==='function')?isRestorative(def):(def.categoryId==='recover');
var isActive=state.active&&state.active.type==='fixed'&&state.active.id===def.id;
var other=state.active&&!isActive;
var pr=rhPair(def.color||'#6366f1');
var dayPct=info.dailyCap?clamp(info.dayMin/info.dailyCap*100,0,100):0;
var weekLimit=rest?info.weeklyMax:info.weeklyCap;
var weekPct=weekLimit?clamp(info.weekMin/weekLimit*100,0,100):0;
var sc='info',st='Εντός';
if(info.weekMin>weekLimit+0.5){sc='danger';st='Υπέρβαση εβδομάδας';}
else if(info.dayMin>info.dailyCap+0.5){sc='danger';st='Υπέρβαση ημέρας';}
else if(rest&&info.weekMin>info.weeklyCap+0.5){sc='warn';st='Υπέρβαση βάσης';}
else if(info.target&&info.occ>info.target){sc='warn';st='Πάνω από στόχο';}
else if(info.target&&info.occ>=info.target){sc='success';st='Στόχος';}
else if(dayPct>=80||weekPct>=80){sc='warn';st='Οριακά';}
var dayText=info.dayRemaining>=0?fmtHM(info.dayRemaining):'+'+fmtHM(info.dayOver);
var weekText=info.weekMin<=weekLimit?fmtHM(weekLimit-info.weekMin):'+'+fmtHM(info.weekMin-weekLimit);
var tl='Στόχος',tv='—',ts='';
if(def.target){tv=info.occ+'/'+def.target;ts='φορές';}
else if(rest){tl='Υπερβάσεις';tv=info.overs+'/'+info.allowed;ts='Διπλό '+fmtPrecise(info.double);}
else{tl='Ροή';tv='Ελεύθερη';}
var button;
if(isActive)button='<button class="btn btn-stop" onclick="stopActive()">Διακοπή</button>';
else if(other)button='<button class="btn btn-primary" disabled>Τρέχει άλλο</button>';
else if(def.hard&&info.dayMin>=info.hardLimit-0.05)button='<button class="btn btn-primary" disabled>Όριο</button>';
else if(info.dayRemaining<=0){
if(rest&&!info.canOver)button='<button class="btn btn-primary" disabled>Όριο</button>';
else button='<button class="btn btn-warn" onclick="startFixed(\''+def.id+'\')">Υπέρβαση</button>';
}else button='<button class="btn btn-primary" onclick="startFixed(\''+def.id+'\')">Έναρξη</button>';
var note='';
if(rest)note='Βάση '+fmtPrecise(info.base)+', '+info.allowed+' υπερβάσεις έως '+fmtPrecise(info.double)+'.';
else if(Array.isArray(def.milestones)&&def.milestones.length)note='Ορόσημα: '+def.milestones.map(function(m){return m<0?(-m)+'λ πριν το όριο':m+'λ';}).join(', ')+'.';
else if(def.hard)note='Σκληρό όριο '+fmtHM(info.dailyCap)+'.';
var cat=(typeof catById==='function')?catById(def.categoryId||'organize'):null;
var sub=(cat?'<span class="rh-cat-dot" style="background:'+cat.color+'"></span>'+esc(cat.name):'')+(def.desc?(cat?' · ':'')+esc(def.desc):'');
var tile=!!(state.ui&&state.ui.actView==='grid3');
return '<article class="card activity '+(isActive?'running':'')+'" data-cat="'+(def.categoryId||'organize')+'" data-name="'+esc(String(def.name||'').toLowerCase())+'" style="--accent:'+pr.a+';--accent2:'+pr.b+';--ink:'+rhInk(pr.a)+';animation-delay:'+(index*0.03)+'s" onclick="rhTileTap(event,\'fixed\',\''+def.id+'\')"'+(tile?' tabindex="0" role="button" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();rhTileTap(event,\'fixed\',\''+def.id+'\');}"':'')+'>'
+'<span class="rh-tile-tag" aria-hidden="true">'+esc(String(def.short||def.name.charAt(0)).toUpperCase())+'</span>'
+'<div class="activity-head"><div class="icon">'+esc(def.short||def.name.charAt(0))+'</div>'
+'<div class="activity-title"><h3>'+esc(def.name)+'</h3><p>'+sub+'</p></div>'
+'<span class="pill '+sc+'">'+st+'</span></div>'
+'<div class="metrics">'
+'<div class="metric"><span>Σήμερα</span><strong class="'+(info.dayRemaining<0?'text-danger':'')+'">'+dayText+'</strong><div class="progress '+(info.dayRemaining<0?'over':'')+'"><span style="width:'+dayPct+'%"></span></div><small>'+fmtHM(info.dayMin)+' / '+(rest?fmtPrecise(info.dailyCap):fmtHM(info.dailyCap))+'</small></div>'
+'<div class="metric"><span>Εβδομάδα</span><strong class="'+(info.weekMin>weekLimit?'text-danger':'')+'">'+weekText+'</strong><div class="progress '+(info.weekMin>weekLimit?'over':'')+'"><span style="width:'+weekPct+'%"></span></div><small>'+fmtHM(info.weekMin)+' / '+fmtHM(weekLimit)+'</small></div>'
+'<div class="metric"><span>'+tl+'</span><strong>'+tv+'</strong><small>'+(ts||'&nbsp;')+'</small></div>'
+'</div>'
+(note?'<p class="note">'+note+'</p>':'')
+'<div class="actions">'+RH_GRIP+button
+'<button class="btn btn-ghost" onclick="openFixedEditor(\''+def.id+'\')" aria-label="Επεξεργασία">✎</button>'
+'<button class="btn btn-ghost-danger" onclick="deleteFixed(\''+def.id+'\')" aria-label="Διαγραφή">✕</button>'
+'</div></article>';
}
function rhStudyEditor(id,prefill){
var c=id?state.courses.find(function(x){return x.id===id;}):null;
var d=c||{name:(prefill&&prefill.name)||'',short:'',hours:0,totalHours:0,type:'core',active:true,color:rhPickColor(),examDate:''};
var mk=d.type==='makeup',act=!!d.active;
var catOpts=ACT_CATS.map(function(k){return '<option value="'+k.id+'"'+(k.id==='study'?' selected':'')+'>'+k.name+'</option>';}).join('');
var body='<div class="field"><label>Κατηγορία</label><select id="sCat">'+catOpts+'</select></div>'
+'<div class="field"><label>Όνομα μαθήματος</label><input id="sName" value="'+esc(d.name)+'" oninput="rhNamePrev(\'sName\',\'sColor\')"></div>'
+'<div class="field"><label>Σύντομο γράμμα</label><input id="sShort" maxlength="2" value="'+esc(d.short||'')+'"></div>'
+'<div class="field"><label>Χρώμα</label>'+rhSwatchRow('sColor',d.color||'#4f46e5')+'</div>'
+'<div class="rh-two"><div class="field"><label>Εβδομαδιαίος στόχος (ώρες)</label><input id="sWeek" type="number" min="0" max="80" step="0.5" value="'+(d.hours||0)+'"></div>'
+'<div class="field"><label>Συνολικός στόχος (ώρες)</label><input id="sTotal" type="number" min="0" max="2000" step="1" value="'+(d.totalHours||0)+'"></div></div>'
+'<div class="field"><label>Ημερομηνία εξέτασης</label><input id="sExam" type="date" value="'+(d.examDate||'')+'"></div>'
+'<div class="setting-row"><div><strong>Εμβόλιμη</strong><span class="muted">Πάει στην υποκατηγορία εμβόλιμων.</span></div><button type="button" id="sMk" class="switch '+(mk?'on':'')+'"></button></div>'
+'<div class="setting-row"><div><strong>Ενεργό</strong><span class="muted">Μετράει στους στόχους και στην εφικτότητα.</span></div><button type="button" id="sAct" class="switch '+(act?'on':'')+'"></button></div>'
+'<div id="sErr" class="form-error"></div>';
openModal({title:c?'Επεξεργασία μαθήματος':'Νέο μάθημα',body:body,buttons:[
{text:'Άκυρο',class:'btn-ghost'},
{text:'Αποθήκευση',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet'),err=sh.querySelector('#sErr');
var name=sh.querySelector('#sName').value.trim();
if(!name){err.textContent='Δώσε όνομα μαθήματος.';err.classList.add('show');return false;}
var col=sh.querySelector('#sColor').value;
var data={name:name,short:(sh.querySelector('#sShort').value.trim()||name.charAt(0)),hours:Math.max(0,parseFloat(sh.querySelector('#sWeek').value)||0),totalHours:Math.max(0,parseFloat(sh.querySelector('#sTotal').value)||0),examDate:sh.querySelector('#sExam').value||'',type:mk?'makeup':'core',active:act,color:col,color2:rhPair(col).b,off:[]};
if(c){Object.assign(c,data);}else{state.courses.push(Object.assign({id:'crs_'+Date.now()},data));}
saveState();closeModal();render();showToast('Αποθηκεύτηκε.');
}}],onMount:function(sh){
var b1=sh.querySelector('#sMk');b1.onclick=function(){mk=!mk;b1.classList.toggle('on',mk);};
var b2=sh.querySelector('#sAct');b2.onclick=function(){act=!act;b2.classList.toggle('on',act);};
rhSwatchSync('sColor');rhNamePrev('sName','sColor');
sh.querySelector('#sCat').onchange=function(){
var v=this.value;
if(v==='study')return;
var nm=sh.querySelector('#sName').value.trim();
closeModal();
setTimeout(function(){
openFixedEditor(null);
setTimeout(function(){
var s2=document.querySelector('#modalOverlay .sheet');if(!s2)return;
var n=s2.querySelector('#fName');if(n){n.value=nm;rhNamePrev('fName','fColor');}
var k=s2.querySelector('#fCat');if(k)k.value=v;
},260);
},260);
};
}});
}
var rhActQ='',rhActCat='';
function rhActSetCat(c){rhActCat=c;rhActFilter();}
function rhActToolsHTML(){
  var chips='<button type="button" class="rh-chip" data-rh-cat="" onclick="rhActSetCat(\'\')">Όλα</button>';
  ACT_CATS.forEach(function(k){
    if(k.id==='study')return;
    chips+='<button type="button" class="rh-chip" data-rh-cat="'+k.id+'" onclick="rhActSetCat(\''+k.id+'\')">'+esc(k.name)+'</button>';
  });
  chips+='<button type="button" class="rh-chip" data-rh-cat="study" onclick="rhActSetCat(\'study\')">Μαθήματα</button>'
    +'<button type="button" class="rh-chip" data-rh-cat="makeup" onclick="rhActSetCat(\'makeup\')">Εμβόλιμες</button>';
  return '<div id="rhActTools" class="rh-act-tools">'
    +'<input id="rhActSearch" placeholder="Αναζήτηση δραστηριότητας ή μαθήματος…" value="'+esc(rhActQ)+'" oninput="rhActFilter()">'
    +'<div class="rh-chips">'+chips+'</div>'
    +'<div id="rhSortBar" class="rh-sortbar">'
    +'<button type="button" onclick="rhSortBy(\'name\')">Όνομα</button>'
    +'<button type="button" onclick="rhSortBy(\'today\')">Σήμερα</button>'
    +'<button type="button" onclick="rhSortBy(\'week\')">Εβδομάδα</button>'
    +'<button type="button" onclick="rhSortBy(\'left\')">Υπόλοιπο</button>'
    +'</div></div>';
}
function rhOrdCmp(a,b){return (a.rhOrder||0)-(b.rhOrder||0);}
var RH_GRIP='<span class="rh-grip" role="button" tabindex="0" aria-label="Σύρε για αλλαγή σειράς" onpointerdown="rhGripDown(event,this.closest(\'.card.activity\'))">⠿</span>';  
function rhPolishPass(){
var main=document.querySelector('main');if(!main)return;
Array.prototype.forEach.call(main.querySelectorAll('.unplaced-badge'),function(b){b.remove();});
Array.prototype.forEach.call(main.querySelectorAll('.card.activity'),function(c){
var a=(c.style.getPropertyValue('--accent')||'').trim();
if(a){
c.style.setProperty('--ink',rhInk(a));
var a2=(c.style.getPropertyValue('--accent2')||'').trim();
if(!a2||a2.toLowerCase()===a.toLowerCase())c.style.setProperty('--accent2',rhPair(a).b);
}
if(!c.getAttribute('data-name')){
var h=c.querySelector('.activity-title h3');
c.setAttribute('data-name',(h?h.textContent:'').trim().toLowerCase());
}
if(!c.getAttribute('data-cat')){
var sb=c.querySelector('[onclick*="rhStudyEditor"]');
if(sb){c.setAttribute('data-cat',c.textContent.indexOf('Εμβόλιμη')>=0?'makeup':'study');}
else{
var fb=c.querySelector('[onclick*="openFixedEditor"]');
var m=fb?String(fb.getAttribute('onclick')).match(/openFixedEditor\('([^']+)'\)/):null;
var dd=m?FIXED_DEFS.find(function(x){return x.id===m[1];}):null;
c.setAttribute('data-cat',dd?(dd.categoryId||'organize'):'organize');
}
}
});
if(currentTab!=='activities')return;
if(!document.getElementById('rhActTools')){
var chips='<button type="button" class="rh-chip" data-rh-cat="" onclick="rhActSetCat(\'\')">Όλα</button>';
ACT_CATS.forEach(function(k){
if(k.id==='study')return;
chips+='<button type="button" class="rh-chip" data-rh-cat="'+k.id+'" onclick="rhActSetCat(\''+k.id+'\')">'+esc(k.name)+'</button>';
});
chips+='<button type="button" class="rh-chip" data-rh-cat="study" onclick="rhActSetCat(\'study\')">Μαθήματα</button>'
+'<button type="button" class="rh-chip" data-rh-cat="makeup" onclick="rhActSetCat(\'makeup\')">Εμβόλιμες</button>';
var t=document.createElement('div');
t.id='rhActTools';t.className='rh-act-tools';
t.innerHTML='<input id="rhActSearch" placeholder="Αναζήτηση δραστηριότητας ή μαθήματος…" value="'+esc(rhActQ)+'" oninput="rhActFilter()">'
+'<div class="rh-chips">'+chips+'</div>';
var first=main.firstChild;
if(first)main.insertBefore(t,first);else main.appendChild(t);
}
rhActFilter();
}
rhColorInit();
saveState();
if(!window.__rhPolish1){
window.__rhPolish1=true;
}
rhPolishPass();
/* ===== ΤΕΛΟΣ POLISH v1 ===== */
