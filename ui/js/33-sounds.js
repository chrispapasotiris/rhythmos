/* ===== ΗΧΟΙ v4: 5 ΑΠΛΟΙ + 5 ΚΡΟΥΣΗΣ ===== */
(function(){
function boot(){
try{
if(window.__rhSndV4)return;
window.__rhSndV4=true;
if(typeof state==='undefined'||!state||!state.settings)return;
var A=[],P=[];
function tone(c,t,type,f,d,g,slide,L){
try{
var o=c.createOscillator(),gn=c.createGain();
o.type=type;o.frequency.setValueAtTime(f,t);
if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t+d);
gn.gain.setValueAtTime(0.0001,t);
gn.gain.exponentialRampToValueAtTime(Math.max(0.0002,g),t+0.012);
gn.gain.exponentialRampToValueAtTime(0.0001,t+d);
o.connect(gn);gn.connect(c.destination);
o.start(t);o.stop(t+d+0.06);
L.push(o);
}catch(e){}
}
function sweep(c,t,f0,f1,f2,d,g,L){
try{
var o=c.createOscillator(),gn=c.createGain();
o.type='sine';
o.frequency.setValueAtTime(f0,t);
o.frequency.linearRampToValueAtTime(f1,t+d*.5);
o.frequency.linearRampToValueAtTime(f2,t+d);
gn.gain.setValueAtTime(0.0001,t);
gn.gain.exponentialRampToValueAtTime(Math.max(0.0002,g),t+0.03);
gn.gain.setValueAtTime(Math.max(0.0002,g),t+d-0.06);
gn.gain.exponentialRampToValueAtTime(0.0001,t+d);
o.connect(gn);gn.connect(c.destination);
o.start(t);o.stop(t+d+0.05);
L.push(o);
}catch(e){}
}
var SIMPLE=[
{id:'ditono',n:'Δίτονο',d:'Δύο καθαροί τόνοι, ουδέτερο. Σαν το κλασικό Tri-tone του iPhone.',f:function(c,t,g,L){tone(c,t,'sine',760,.14,g,0,L);tone(c,t+.16,'sine',1040,.20,g,0,L);}},
{id:'arpa',n:'Άρπα',d:'Πλεγμένη χορδή που σβήνει απαλά. Σαν την Άρπα της Samsung.',f:function(c,t,g,L){tone(c,t,'triangle',880,.50,g*.9,0,L);tone(c,t,'triangle',1760,.35,g*.35,0,L);tone(c,t,'triangle',2640,.22,g*.14,0,L);}},
{id:'plop',n:'Πλοπ',d:'Μαλακός βυθιζόμενος τόνος, πολύ διακριτικός. Σαν το Note του iPhone.',f:function(c,t,g,L){tone(c,t,'sine',540,.16,g,300,L);}},
{id:'krystallo',n:'Κρύσταλλο',d:'Ψηλοί κρύσταλλοι με αντήχηση. Σαν το Crystals των σημείων ειδοποίησης.',f:function(c,t,g,L){tone(c,t,'sine',1560,.60,g*.7,0,L);tone(c,t+.03,'sine',2080,.50,g*.4,0,L);tone(c,t+.06,'sine',3120,.35,g*.2,0,L);}},
{id:'veloudo',n:'Βελούδο',d:'Ζεστή συγχορδία, ήπια. Σαν τα Gentle και Soft του Pixel.',f:function(c,t,g,L){tone(c,t,'triangle',330,.50,g*.6,0,L);tone(c,t+.02,'triangle',415,.50,g*.5,0,L);tone(c,t+.04,'triangle',494,.50,g*.4,0,L);}}
];
var ALARM=[
{id:'radar',n:'Ραντάρ',d:'Τρεις παλμοί σόναρ και χαμηλή απόηχη. Σαν το Radar, το κλασικό ξυπνητήρι του iPhone.',f:function(c,t,g,L){for(var i=0;i<3;i++)tone(c,t+i*.17,'sine',1245,.11,g,0,L);tone(c,t+.55,'sine',932,.28,g*.55,0,L);}},
{id:'seirina',n:'Σειρήνα',d:'Ανεβοκατέβασμα που δεν αγνοείται. Σαν το Alarm του iOS.',f:function(c,t,g,L){sweep(c,t,700,1250,700,1.0,g*.8,L);}},
{id:'xypnitiri',n:'Ξυπνητήρι',d:'Μεταλλικό τριλ, το κλασικό ξυπνητήρι με τα δύο κουδούνια.',f:function(c,t,g,L){for(var b=0;b<2;b++){var t0=t+b*.55;for(var i=0;i<8;i++)tone(c,t0+i*.055,'square',2093,.032,g*.42,0,L);}}},
{id:'triplo',n:'Τριπλό μπιπ',d:'Τρία κοφτά ψηφιακά μπιπ. Σαν το Beep-beep της Samsung.',f:function(c,t,g,L){for(var i=0;i<3;i++){tone(c,t+i*.16,'square',1568,.085,g*.5,0,L);tone(c,t+i*.16,'sine',1568,.085,g*.5,0,L);}}},
{id:'avgi',n:'Αυγή',d:'Ξεκινά απαλά και δυναμώνει σε κάθε κύκλο. Σαν το Slow rise — για όσους μισούν τα απότομα ξυπνήματα.',f:function(c,t,g,L,rep){var k=g*(0.3+(rep||0)*0.14);tone(c,t,'sine',659,.30,k,0,L);tone(c,t+.25,'sine',880,.30,k,0,L);tone(c,t+.5,'sine',1319,.45,k,0,L);}}
];
function cur(kind){
var bank=kind==='alert'?ALARM:SIMPLE;
var key=kind==='alert'?'sndAlert':'sndSimple';
var v=state.settings[key],s=null,i;
for(i=0;i<bank.length;i++)if(bank[i].id===v)s=bank[i];
if(!s){s=bank[0];state.settings[key]=s.id;}
return s;
}
function stopList(L){
for(var i=0;i<L.length;i++){try{L[i].stop();}catch(e){}}
L.length=0;
}
function ctx(){
try{return (typeof rhCtx==='function')?rhCtx():null;}catch(e){return null;}
}
function playSimple(c){stopList(P);cur('simple').f(c,c.currentTime+0.03,0.26,P,0);}
function playAlarmPreview(c){stopList(P);cur('alert').f(c,c.currentTime+0.03,0.30,P,2);}
function playAlarm(c){
stopList(A);
var s=cur('alert'),t=c.currentTime+0.03,k;
for(k=0;k<6;k++)s.f(c,t+k*1.12,0.30,A,k);
}
cur('simple');cur('alert');
try{saveState();}catch(e){}
var bO=window.beep,ssO=window.rhSoundStart,stO=window.rhSoundStop,syO=window.rhSndSync;
window.beep=function(){
try{
if(!state.settings.sound)return;
var c=ctx();
if(!c||c.state!=='running'){if(bO)return bO.apply(this,arguments);return;}
playSimple(c);
}catch(e){try{if(bO)bO.apply(this,arguments);}catch(e2){}}
};
window.rhSoundStart=function(){
try{
if(!state.settings.sound)return;
var c=ctx();
if(!c||c.state!=='running'){if(ssO)return ssO.apply(this,arguments);return;}
playAlarm(c);
}catch(e){try{if(ssO)ssO.apply(this,arguments);}catch(e2){}}
};
window.rhSoundStop=function(){
try{stopList(A);}catch(e){}
try{if(stO)stO.apply(this,arguments);}catch(e){}
};
window.rhSndSet=function(kind,id){
try{
var bank=kind==='alert'?ALARM:SIMPLE,ok=false,i;
for(i=0;i<bank.length;i++)if(bank[i].id===id)ok=true;
if(!ok)return;
if(kind==='alert')state.settings.sndAlert=id;else state.settings.sndSimple=id;
saveState();sync();
}catch(e){}
};
window.rhSndPrev=function(kind){
try{
var c=ctx();
if(!c){if(typeof showToast==='function')showToast('Δεν υπάρχει διαθέσιμη ηχοκάρτα.');return;}
if(c.state==='suspended'){try{c.resume();}catch(e){}}
if(kind==='alert')playAlarmPreview(c);else playSimple(c);
var b=document.getElementById(kind==='alert'?'rhPvAlert':'rhPvSimple');
if(b){b.classList.remove('on');void b.offsetWidth;b.classList.add('on');setTimeout(function(){try{b.classList.remove('on');}catch(e){}},520);}
}catch(e){}
};
window.rhSndReset=function(){
try{
state.settings.sndSimple='ditono';state.settings.sndAlert='radar';
saveState();sync();
if(typeof showToast==='function')showToast('Δίτονο και Ραντάρ, όπως στην αρχή.');
}catch(e){}
};
function opts(bank,sel){
var h='',i;
for(i=0;i<bank.length;i++)h+='<option value="'+bank[i].id+'"'+(bank[i].id===sel?' selected':'')+'>'+bank[i].n+'</option>';
return h;
}
var PLAY='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l12 8-12 8z"/></svg>';
function inject(){
try{
var p=document.getElementById('rhSoundPanel');
if(!p||document.getElementById('rhSndPickers'))return;
var d=document.createElement('div');
d.id='rhSndPickers';
d.innerHTML='<div class="rh-snd-pick"><label>Απλή ειδοποίηση</label>'
+'<span class="cat">Σύντομοι, διακριτικοί ήχοι — παίζουν μία φορά.</span>'
+'<div class="row"><select id="rhSelSimple" onchange="rhSndSet(\'simple\',this.value)" aria-label="Ήχος απλής ειδοποίησης">'+opts(SIMPLE,cur('simple').id)+'</select>'
+'<button type="button" class="rh-snd-pv" id="rhPvSimple" onclick="rhSndPrev(\'simple\')" aria-label="Ακρόαση απλής ειδοποίησης">'+PLAY+'</button></div>'
+'<div class="rh-snd-desc" id="rhDescSimple"></div></div>'
+'<div class="rh-snd-pick"><label>Συνεχής κρούση</label>'
+'<span class="cat">Διαπεραστικοί, επαναλαμβανόμενοι για 7″ με δόνηση — διαλείμματα ματιών και σηκώματος. Η ακρόαση παίζει έναν κύκλο.</span>'
+'<div class="row"><select id="rhSelAlert" onchange="rhSndSet(\'alert\',this.value)" aria-label="Ήχος συνεχούς κρούσης">'+opts(ALARM,cur('alert').id)+'</select>'
+'<button type="button" class="rh-snd-pv" id="rhPvAlert" onclick="rhSndPrev(\'alert\')" aria-label="Ακρόαση ενός κύκλου κρούσης">'+PLAY+'</button></div>'
+'<div class="rh-snd-desc" id="rhDescAlert"></div></div>'
+'<button type="button" class="rh-snd-reset" onclick="rhSndReset()">Επαναφορά ήχων</button>'
+'<p class="rh-snd-note">Οι απλοί ήχοι πάνε σε όρια, ολοκληρώσεις και προτάσεις. Οι ήχοι κρούσης επαναλαμβάνονται έξι φορές μέσα στα επτά δευτερόλεπτα και κόβονται αμέσως με την Αποδοχή.</p>';
var act=p.querySelector('.rh-snd-act');
if(act&&act.parentNode===p)p.insertBefore(d,act);else p.appendChild(d);
sync();
}catch(e){}
}
function sync(){
try{
var a=document.getElementById('rhSelSimple'),b=document.getElementById('rhSelAlert');
var sa=cur('simple'),sb=cur('alert');
if(a&&a.value!==sa.id)a.value=sa.id;
if(b&&b.value!==sb.id)b.value=sb.id;
var da=document.getElementById('rhDescSimple'),db=document.getElementById('rhDescAlert');
if(da)da.textContent=sa.d;
if(db)db.textContent=sb.d;
}catch(e){}
}
function fit(){
try{
var p=document.getElementById('rhSoundPanel');
if(!p||!p.classList.contains('open'))return;
var h=p.offsetHeight||0,top=parseFloat(p.style.top)||0;
var max=Math.max(12,window.innerHeight-h-12);
if(top>max)p.style.top=max+'px';
}catch(e){}
}
window.rhSndSync=function(){
try{if(syO)syO.apply(this,arguments);}catch(e){}
inject();sync();fit();
};
inject();sync();
}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(boot,0);});
else setTimeout(boot,0);
})();
/* ===== ΤΕΛΟΣ ΗΧΩΝ v4 ===== */
