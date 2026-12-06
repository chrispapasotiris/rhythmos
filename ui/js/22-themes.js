/* ===== ΘΕΜΑΤΑ v3 ===== */
var RH_THEMES=[
{id:'light',n:'Φωτεινό',s:'Ανοιχτό',a:'#6366f1',b:'#e9eeff'},
{id:'paper',n:'Χαρτί',s:'Σέπια',a:'#8a5a2b',b:'#f7f1e3'},
{id:'nature',n:'Φύση',s:'Πράσινο',a:'#4f9663',b:'#f2f7ec'},
{id:'butterflies',n:'Πεταλούδες',s:'Λιβάδι',a:'#e2670f',b:'#2563eb'},
{id:'blue',n:'Νυχτερινό',s:'Μπλε',a:'#60a5fa',b:'#0b1220'},
{id:'dusk',n:'Σούρουπο',s:'Δειλινό',a:'#f0913f',b:'#221a3d'},
{id:'dark',n:'Σκοτεινό',s:'Γκρι',a:'#9ca3af',b:'#2a2a2a'}
];
function rhThemeApply(){
var t=state.settings.theme||'light',r=document.documentElement;
['nature','dusk','paper','butterflies'].forEach(function(c){r.classList.toggle(c,t===c);});
}
function rhSwatch(t){return '<span class="rh-sw"><i style="background:'+t.a+'"></i><i style="background:'+t.b+'"></i></span>';}
function setTheme(v){
var t=RH_THEMES.some(function(x){return x.id===v;})?v:'light';
state.settings.theme=t;saveState();
if(typeof applyUi==='function')applyUi();
rhThemeApply();
document.querySelectorAll('[data-theme-choice]').forEach(function(el){el.classList.toggle('on',el.getAttribute('data-theme-choice')===t);});
if(typeof gpSyncThemeUI==='function')gpSyncThemeUI();
if(typeof bfApplyAll==='function')bfApplyAll();
if(typeof bfCfgSync==='function')bfCfgSync();
render();
}
function gpSetTheme(t){setTheme(t);}
var RH_COG='<span class="bf-cog" role="button" tabindex="0" aria-label="Ρυθμίσεις πεταλούδων" onclick="event.stopPropagation();bfOpenCfg();" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();event.stopPropagation();bfOpenCfg();}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></svg></span>';
var RH_THEME_GROUPS=[
{id:'flat',n:'Επιφάνειες',s:'Παλέτα και φόντο'}
];
function rhThemeKind(t){return 'flat';}
function rhThemeGroupsHTML(base,fn){
var h='';
RH_THEME_GROUPS.forEach(function(g){
var list=RH_THEMES.filter(function(t){return rhThemeKind(t)===g.id;});
if(!list.length)return;
h+='<div class="rh-tg-head"><b>'+g.n+'</b><small>'+g.s+'</small><i>'+list.length+'</i></div>'
+'<div class="'+base+' rh-tg-'+g.id+'">'+list.map(fn).join('')+'</div>';
});
return h;
}
function rhThemeGrid(){
var body=document.getElementById('gpThemesBody');if(!body)return;
var sig=RH_THEMES.map(function(t){return t.id;}).join(',');
if(body.getAttribute('data-rh-sig')===sig)return;
var first=!body.getAttribute('data-rh-sig');
body.setAttribute('data-rh-sig',sig);
if(first){
var grids=body.querySelectorAll('.gp-grid');
if(grids.length)grids[grids.length-1].remove();
var labs=body.querySelectorAll('.gp-label');
if(labs.length)labs[labs.length-1].remove();
}
var old=document.getElementById('rhThemeGroups');if(old)old.remove();
var wrap=document.createElement('div');
wrap.id='rhThemeGroups';
wrap.innerHTML=rhThemeGroupsHTML('gp-grid rh-theme-grid',function(t){
var bf=t.id==='butterflies';
return '<button type="button" class="gp-choice'+(bf?' bf-card':'')+'" data-gp-theme="'+t.id+'" onclick="gpSetTheme(\''+t.id+'\')">'+rhSwatch(t)+'<strong>'+t.n+'</strong><small>'+t.s+'</small>'+(bf?RH_COG:'')+'</button>';
});
body.appendChild(wrap);
if(typeof gpSyncThemeUI==='function')gpSyncThemeUI();
}
function openAppearance(){
var theme=state.settings.theme||'light',scale=state.settings.uiScale||'normal';
var body='<div class="appearance-label">Μέγεθος</div><div class="appearance-grid">'
+'<button type="button" class="appearance-choice '+(scale==='normal'?'on':'')+'" data-scale-choice="normal" onclick="setUiScale(\'normal\')"><strong>Κανονικό</strong><small>Προεπιλεγμένο</small></button>'
+'<button type="button" class="appearance-choice '+(scale==='small'?'on':'')+'" data-scale-choice="small" onclick="setUiScale(\'small\')"><strong>Μικρό</strong><small>Συμπαγές</small></button></div>'
+rhThemeGroupsHTML('appearance-grid rh-theme-grid',function(t){
return '<button type="button" class="appearance-choice '+(theme===t.id?'on':'')+'" data-theme-choice="'+t.id+'" onclick="setTheme(\''+t.id+'\')">'+rhSwatch(t)+'<strong>'+t.n+'</strong><small>'+t.s+'</small></button>';
})
+'<p class="bf-hint">Οι ρυθμίσεις των πεταλούδων ανοίγουν από το εικονίδιο στην κάρτα «Πεταλούδες».</p>';
openModal({title:'Εμφάνιση',body:body,buttons:[{text:'Κλείσιμο',class:'btn-primary'}]});
}
var rhGpCloseOrig=(typeof window.gpClose==='function')?window.gpClose:null;
var rhGpCloseMine=function(){if(rhGpCloseOrig)rhGpCloseOrig();if(typeof bfCloseCfg==='function')bfCloseCfg();};
window.gpClose=rhGpCloseMine;
function rhPanelScrollFix(){
if(rhGpCloseOrig){
window.removeEventListener('scroll',rhGpCloseOrig,true);
window.removeEventListener('scroll',rhGpCloseOrig,false);
window.removeEventListener('resize',rhGpCloseOrig);
document.removeEventListener('scroll',rhGpCloseOrig,true);
}
window.removeEventListener('scroll',rhGpCloseMine,true);
window.removeEventListener('scroll',rhGpCloseMine,false);
window.removeEventListener('resize',rhGpCloseMine);
if(window.__rhPanelScroll)return;
window.__rhPanelScroll=true;
var guard=function(ev){
var p=document.getElementById('gearPanel');
if(p&&p.classList.contains('open')){ev.stopImmediatePropagation();}
};
window.addEventListener('scroll',guard,true);
document.addEventListener('scroll',guard,true);
window.addEventListener('resize',function(){
var p=document.getElementById('gearPanel');
if(p&&p.classList.contains('open'))return;
window.gpClose();
});
document.addEventListener('keydown',function(ev){
if(ev.key!=='Escape')return;
var p=document.getElementById('gearPanel');
if(p&&p.classList.contains('open'))window.gpClose();
});
}
/* ===== ΠΕΤΑΛΟΥΔΕΣ v2 ===== */
var BF_SPECIES=[
{id:'purple',n:'Μωβ',lat:'Apatura iris',shape:'nymph',pat:'irid',c:{a:'#7b52c4',b:'#4a2f86',e:'#221833',s:'#f1e8ff'}},
{id:'blue',n:'Μπλε',lat:'Morpho peleides',shape:'morpho',pat:'irid',c:{a:'#2f86f0',b:'#1a4fae',e:'#12161d',s:'#e8f2ff'}},
{id:'turq',n:'Τυρκουάζ',lat:'Papilio ulysses',shape:'swallow',pat:'irid',c:{a:'#12bcd6',b:'#0a7fa8',e:'#0f1317',s:'#dcfaff'}},
{id:'green',n:'Πράσινο',lat:'Siproeta stelenes',shape:'nymph',pat:'patch',c:{a:'#63c46e',b:'#2f8f4a',e:'#161a15',s:'#e6ffe8'}},
{id:'yellow',n:'Κίτρινο',lat:'Gonepteryx rhamni',shape:'brim',pat:'plain',c:{a:'#f3d44e',b:'#dfb520',e:'#7d5f10',s:'#fffbe4'}},
{id:'orange',n:'Πορτοκαλί',lat:'Danaus plexippus',shape:'nymph',pat:'vein',c:{a:'#e8761c',b:'#c85a10',e:'#191310',s:'#fff3e0'}},
{id:'red',n:'Κόκκινο',lat:'Vanessa atalanta',shape:'nymph',pat:'band',c:{a:'#d63a2c',b:'#a82418',e:'#16110e',s:'#fdefe9'}},
{id:'pink',n:'Ροζ',lat:'Graphium weiskei',shape:'swallow',pat:'spot',c:{a:'#ec6fa8',b:'#c94f88',e:'#130f13',s:'#ffe6f2'}},
{id:'white',n:'Λευκό',lat:'Idea leuconoe',shape:'pierid',pat:'lace',c:{a:'#f8f5ed',b:'#e4ded0',e:'#1e1e1b',s:'#ffffff'}},
{id:'brown',n:'Καφέ',lat:'Kallima inachus',shape:'leaf',pat:'leaf',c:{a:'#96602f',b:'#6b4220',e:'#291b0f',s:'#e8d3b0'}}
];
var BF_SHAPES={
nymph:['M2,-9 C13,-21 29,-23 33,-13 C35,-5 27,2 15,4 C8,5 3,0 2,-5 Z','M2,2 C12,2 21,6 23,14 C24,22 17,27 9,25 C3,23 2,15 2,7 Z'],
morpho:['M2,-10 C16,-24 34,-24 38,-11 C40,-1 29,5 15,6 C7,6 3,0 2,-6 Z','M2,2 C14,2 26,8 27,17 C28,26 17,31 8,28 C2,25 2,16 2,8 Z'],
swallow:['M2,-10 C14,-22 30,-23 33,-13 C35,-6 27,1 15,3 C8,4 3,-1 2,-6 Z','M2,2 C12,2 21,6 23,13 C24,19 20,23 16,25 L19,34 L12,27 C6,25 2,15 2,7 Z'],
brim:['M2,-10 L31,-19 L34,-7 C34,-1 24,3 14,4 C7,5 3,0 2,-6 Z','M2,2 L22,8 L23,18 L13,26 C6,24 2,15 2,7 Z'],
pierid:['M2,-9 C12,-19 25,-21 29,-12 C31,-4 24,1 13,3 C7,4 3,-1 2,-5 Z','M2,1 C11,1 19,6 20,13 C21,20 14,24 7,22 C2,20 2,13 2,6 Z'],
leaf:['M2,-11 C16,-20 32,-16 34,-6 C35,0 26,3 14,4 C7,5 3,0 2,-6 Z','M2,2 C13,3 22,9 22,17 C22,24 14,28 8,25 C3,22 2,14 2,7 Z']
};
var BF_DEF={count:6,size:100,speed:100,flap:45,erratic:55,wind:0,density:100,fly:1,glide:1,depth:1};
function bfEnsure(){
state.butterflies=state.butterflies||{};
var b=state.butterflies;
if(!b.species)b.species={purple:1,blue:1,orange:1};
BF_SPECIES.forEach(function(s){if(typeof b.species[s.id]==='undefined')b.species[s.id]=0;});
Object.keys(BF_DEF).forEach(function(k){if(typeof b[k]==='undefined')b[k]=BF_DEF[k];});
b.count=clamp(parseInt(b.count,10)||0,0,12);
b.size=clamp(parseInt(b.size,10)||100,60,170);
b.speed=clamp(parseInt(b.speed,10)||100,30,220);
b.flap=clamp(parseInt(b.flap,10)||45,20,90);
b.erratic=clamp(parseInt(b.erratic,10),0,100);
b.wind=clamp(parseInt(b.wind,10),-100,100);
b.density=clamp(parseInt(b.density,10)||100,40,200);
b.fly=b.fly?1:0;b.glide=b.glide?1:0;b.depth=b.depth?1:0;
return b;
}
function bfEnabled(){var b=bfEnsure();return BF_SPECIES.filter(function(s){return !!b.species[s.id];});}
function bfRng(seed){var t=seed>>>0;return function(){t+=0x6D2B79F5;var r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296;};}
function bfWings(sp){
var s=BF_SHAPES[sp.shape],c=sp.c,f=s[0],h=s[1],p=sp.pat,m='';
var base=(p==='irid'||p==='band'||p==='patch'||p==='spot')?c.e:c.a;
var sw=(p==='vein')?3.2:2.2;
m+='<path d="'+f+'" fill="'+base+'" stroke="'+c.e+'" stroke-width="'+sw+'" stroke-linejoin="round"/>';
m+='<path d="'+h+'" fill="'+base+'" stroke="'+c.e+'" stroke-width="'+sw+'" stroke-linejoin="round"/>';
if(p==='irid'){
m+='<path d="'+f+'" fill="'+c.b+'" transform="scale(.87)"/><path d="'+h+'" fill="'+c.b+'" transform="scale(.85)"/>';
m+='<path d="'+f+'" fill="'+c.a+'" transform="scale(.63)"/><path d="'+h+'" fill="'+c.a+'" opacity=".92" transform="scale(.6)"/>';
m+='<g fill="'+c.s+'" opacity=".9"><circle cx="30" cy="-15" r="1.1"/><circle cx="34" cy="-8" r="1"/><circle cx="21" cy="21" r="1.1"/><circle cx="13" cy="25" r="1"/></g>';
}else if(p==='vein'){
m+='<path d="M3,-5 L30,-16 M3,-4 L32,-9 M3,-2 L26,1 M3,4 L21,12 M3,6 L16,22 M3,8 L10,24" fill="none" stroke="'+c.e+'" stroke-width="1.2" opacity=".95"/>';
m+='<g fill="'+c.s+'"><circle cx="31" cy="-14" r="1.1"/><circle cx="33" cy="-7" r="1"/><circle cx="27" cy="-2" r=".9"/><circle cx="21" cy="20" r="1.1"/><circle cx="14" cy="24" r="1"/><circle cx="8" cy="24" r=".9"/></g>';
}else if(p==='band'){
m+='<path d="M7,-15 C15,-20 25,-19 31,-13 L27,-6 C21,-12 13,-12 8,-8 Z" fill="'+c.a+'"/>';
m+='<path d="M4,13 C10,17 17,20 22,16 L21,22 C14,26 7,22 4,19 Z" fill="'+c.a+'"/>';
m+='<g fill="'+c.s+'"><circle cx="30" cy="-16" r="1.2"/><circle cx="26" cy="-19" r="1"/><circle cx="33" cy="-11" r=".9"/></g>';
}else if(p==='patch'){
m+='<path d="M8,-15 C17,-19 27,-17 30,-11 C24,-8 14,-8 8,-6 Z" fill="'+c.a+'" opacity=".95"/>';
m+='<path d="M6,6 C13,7 19,11 20,16 C13,19 7,15 6,10 Z" fill="'+c.a+'" opacity=".9"/>';
}else if(p==='plain'){
m+='<path d="M27,-18 C32,-16 34,-11 33,-7 L28,-11 Z" fill="'+c.e+'" opacity=".5"/>';
m+='<circle cx="18" cy="-9" r="1.3" fill="'+c.e+'" opacity=".45"/><circle cx="14" cy="14" r="1.1" fill="'+c.e+'" opacity=".35"/>';
}else if(p==='spot'){
m+='<g fill="'+c.a+'"><ellipse cx="12" cy="-13" rx="3" ry="2.4"/><ellipse cx="21" cy="-13" rx="2.6" ry="2.2"/><ellipse cx="28" cy="-9" rx="2.2" ry="2"/><ellipse cx="11" cy="6" rx="2.6" ry="2.4"/><ellipse cx="17" cy="13" rx="2.4" ry="2.2"/><ellipse cx="10" cy="19" rx="2" ry="1.8"/></g>';
}else if(p==='lace'){
m+='<path d="M3,-6 L30,-16 M3,-4 L32,-8 M3,-1 L26,2 M3,3 L22,11 M3,6 L17,21 M3,8 L10,24 M14,-16 L16,3 M22,-17 L21,2" fill="none" stroke="'+c.e+'" stroke-width=".9" opacity=".85"/>';
}else{
m+='<path d="M2,-8 C14,-11 26,-11 33,-7" fill="none" stroke="'+c.e+'" stroke-width="1.2" opacity=".8"/>';
m+='<path d="M2,4 C12,7 19,12 21,19" fill="none" stroke="'+c.e+'" stroke-width="1.1" opacity=".7"/>';
m+='<path d="M10,-10 L12,-16 M18,-10 L21,-16 M26,-9 L28,-13 M9,7 L7,13 M15,11 L14,18" fill="none" stroke="'+c.b+'" stroke-width=".8" opacity=".8"/>';
}
return m;
}
function bfBody(sp){
var c=sp.c;
return '<ellipse cx="0" cy="2" rx="2.1" ry="13" fill="'+c.e+'"/><circle cx="0" cy="-12" r="2.6" fill="'+c.e+'"/>'
+'<path d="M-1,-14 C-5,-20 -9,-22 -12,-23 M1,-14 C5,-20 9,-22 12,-23" fill="none" stroke="'+c.e+'" stroke-width="1"/>'
+'<circle cx="-12" cy="-23" r="1.2" fill="'+c.e+'"/><circle cx="12" cy="-23" r="1.2" fill="'+c.e+'"/>';
}
function bfInner(sp,pose){
var c=sp.c,g='<g transform="translate(50,40)">';
if(pose==='closed'){
g+='<path d="M0,-11 C-6,-13 -9,-5 -8,5 C-7,15 -3,20 0,19 Z" fill="'+c.a+'" opacity=".5" stroke="'+c.e+'" stroke-width="1.2"/>';
g+='<path d="M0,-12 C11,-16 17,-6 15,6 C13,18 5,25 0,21 Z" fill="'+c.b+'" stroke="'+c.e+'" stroke-width="1.6"/>';
g+='<path d="M1,-8 C7,-4 10,2 9,8 M1,-2 C6,2 8,8 7,13" fill="none" stroke="'+c.e+'" stroke-width=".8" opacity=".65"/>';
}else{
var w=bfWings(sp),sx=pose==='half'?0.58:1;
g+='<g transform="scale('+sx+',1)">'+w+'<g transform="scale(-1,1)">'+w+'</g></g>';
}
return g+bfBody(sp)+'</g>';
}
function bfFlyerSvg(sp){
var w=bfWings(sp);
return '<svg viewBox="0 0 100 80"><g transform="translate(50,40)">'
+'<g class="bf-wl" transform="scale(-1,1)">'+w+'</g>'
+'<g class="bf-wr">'+w+'</g>'+bfBody(sp)+'</g></svg>';
}
function bfTile(S,count,seed,list,k){
var r=bfRng(seed),out='<svg xmlns="http://www.w3.org/2000/svg" width="'+S+'" height="'+S+'" viewBox="0 0 '+S+' '+S+'">';
for(var i=0;i<count;i++){
var sp=list[Math.floor(r()*list.length)%list.length];
var q=r(),pose=q<.55?'open':(q<.86?'half':'closed');
var x=(24+r()*(S-48)).toFixed(1),y=(24+r()*(S-48)).toFixed(1);
var rot=Math.floor(r()*360),sc=((0.42+r()*0.6)*k).toFixed(2),op=(0.55+r()*0.4).toFixed(2);
out+='<g opacity="'+op+'" transform="translate('+x+','+y+') rotate('+rot+') scale('+sc+') translate(-50,-40)">'+bfInner(sp,pose)+'</g>';
}
return out+'</svg>';
}
function bfUri(svg){return 'url("data:image/svg+xml,'+svg.replace(/#/g,'%23')+'")';}
function bfApplyBackground(){
var b=bfEnsure(),s=document.body.style;
if(state.settings.theme!=='butterflies'){s.backgroundImage='';s.backgroundSize='';s.backgroundPosition='';s.backgroundRepeat='';s.backgroundAttachment='';return;}
var list=bfEnabled();if(!list.length)list=[BF_SPECIES[1]];
var d=b.density/100,k=b.size/100;
var t1=bfTile(520,Math.max(3,Math.round(13*d)),20261121,list,k);
var t2=bfTile(760,Math.max(2,Math.round(8*d)),777123,list,k*1.22);
s.backgroundImage=bfUri(t1)+','+bfUri(t2)+',radial-gradient(circle at 86% 8%,rgba(245,158,11,.16),transparent 46%),radial-gradient(circle at 10% 92%,rgba(37,99,235,.12),transparent 48%),linear-gradient(170deg,#eaf1ff 0%,#f6f1e6 46%,#eef6ea 100%)';
s.backgroundSize='520px 520px,760px 760px,auto';
s.backgroundPosition='0 0,190px 130px,0 0';
s.backgroundRepeat='repeat,repeat,no-repeat';
s.backgroundAttachment='scroll,scroll,fixed';
}
var BF_FLY={list:[],raf:0,last:0,on:false};
function bfSkyEl(){var s=document.getElementById('bfSky');if(!s){s=document.createElement('div');s.id='bfSky';document.body.appendChild(s);}return s;}
function bfStopFlight(){
if(BF_FLY.raf){cancelAnimationFrame(BF_FLY.raf);BF_FLY.raf=0;}
BF_FLY.on=false;BF_FLY.last=0;BF_FLY.list.length=0;bfSkyEl().innerHTML='';
}
function bfBuildFlight(){
bfStopFlight();
var b=bfEnsure();
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if(state.settings.theme!=='butterflies'||!b.fly||b.count<1||reduce)return;
var list=bfEnabled();if(!list.length)list=[BF_SPECIES[1]];
var sky=bfSkyEl(),W=window.innerWidth,H=window.innerHeight;
for(var i=0;i<b.count;i++){
var sp=list[i%list.length];
var depth=b.depth?(0.6+Math.random()*0.65):1;
var el=document.createElement('div');el.className='bf-fly';
var w=Math.round(58*depth*(b.size/100)),h=Math.round(w*0.8);
el.style.width=w+'px';el.style.height=h+'px';
el.style.opacity=(b.depth?(0.42+depth*0.52):0.92).toFixed(2);
el.innerHTML=bfFlyerSvg(sp);
sky.appendChild(el);
BF_FLY.list.push({el:el,wr:el.querySelector('.bf-wr'),wl:el.querySelector('.bf-wl'),w:w,h:h,
x:Math.random()*W,y:Math.random()*H,hd:Math.random()*6.283,depth:depth,
ph:Math.random()*6.283,hzK:0.85+Math.random()*0.35,
tx:Math.random()*W,ty:Math.random()*H,rt:1+Math.random()*3,
gl:0,gt:2+Math.random()*5,wb:Math.random()*6.283});
}
BF_FLY.on=true;BF_FLY.last=0;
BF_FLY.raf=requestAnimationFrame(bfStep);
}
function bfStep(ts){
if(!BF_FLY.on)return;
BF_FLY.raf=requestAnimationFrame(bfStep);
if(!BF_FLY.last){BF_FLY.last=ts;return;}
var dt=Math.min(0.05,(ts-BF_FLY.last)/1000);BF_FLY.last=ts;
var b=bfEnsure(),W=window.innerWidth,H=window.innerHeight;
var base=58*(b.speed/100),err=b.erratic/100,wind=b.wind*0.42;
for(var i=0;i<BF_FLY.list.length;i++){
var f=BF_FLY.list[i];
f.rt-=dt;
var dd=Math.hypot(f.tx-f.x,f.ty-f.y);
if(f.rt<=0||dd<48){f.tx=50+Math.random()*Math.max(60,W-100);f.ty=50+Math.random()*Math.max(60,H-100);f.rt=1.7+Math.random()*3.2;}
var want=Math.atan2(f.ty-f.y,f.tx-f.x);
var diff=((want-f.hd+Math.PI*3)%6.283185)-Math.PI;
var mt=(1.0+err*3.6)*dt;
f.hd+=Math.max(-mt,Math.min(mt,diff));
f.wb+=dt*(2.1+err*5.2);
f.hd+=(Math.sin(f.wb)*0.95+Math.sin(f.wb*2.7)*0.45)*err*dt;
if(b.glide){f.gt-=dt;if(f.gt<=0){f.gl=0.3+Math.random()*0.8;f.gt=2.6+Math.random()*5;}if(f.gl>0)f.gl-=dt;}else{f.gl=0;}
var gliding=f.gl>0;
if(!gliding)f.ph+=dt*(b.flap/10)*f.hzK*6.283185;
var thrust=gliding?0.88:(0.7+0.55*Math.max(0,Math.sin(f.ph)));
var sp=base*f.depth*thrust;
f.x+=(Math.cos(f.hd)*sp+wind)*dt;
f.y+=Math.sin(f.hd)*sp*dt;
if(f.x<-100)f.x=W+90;else if(f.x>W+100)f.x=-90;
if(f.y<-100)f.y=H+90;else if(f.y>H+100)f.y=-90;
var bob=gliding?0:Math.sin(f.ph)*4.4*f.depth;
var k=gliding?0.94:(0.26+0.74*(0.5+0.5*Math.cos(f.ph)));
var bank=1-Math.min(0.24,Math.abs(diff)*0.2);
f.el.style.transform='translate3d('+(f.x-f.w/2).toFixed(1)+'px,'+(f.y+bob-f.h/2).toFixed(1)+'px,0) rotate('+(f.hd*57.29578+90).toFixed(1)+'deg) scale('+bank.toFixed(3)+',1)';
if(f.wr)f.wr.setAttribute('transform','scale('+k.toFixed(3)+',1)');
if(f.wl)f.wl.setAttribute('transform','scale('+(-k).toFixed(3)+',1)');
}
}
function bfResizeFlight(){
var b=bfEnsure();
BF_FLY.list.forEach(function(f){
f.w=Math.round(58*f.depth*(b.size/100));f.h=Math.round(f.w*0.8);
f.el.style.width=f.w+'px';f.el.style.height=f.h+'px';
f.tx=Math.min(f.tx,window.innerWidth-40);f.ty=Math.min(f.ty,window.innerHeight-40);
});
}
function bfApplyAll(){bfApplyBackground();bfBuildFlight();}
var bfT1=0,bfT2=0;
function bfSoftBg(){clearTimeout(bfT1);bfT1=setTimeout(bfApplyBackground,120);}
function bfRebuild(){clearTimeout(bfT2);bfT2=setTimeout(bfBuildFlight,120);}
function bfToggle(id,on){
var b=bfEnsure();b.species[id]=on?1:0;saveState();
var chip=document.querySelector('[data-bf-chip="'+id+'"]');
if(chip)chip.classList.toggle('on',!!on);
bfSoftBg();bfRebuild();
}
function bfAll(v){var b=bfEnsure();BF_SPECIES.forEach(function(s){b.species[s.id]=v?1:0;});saveState();bfCfgSync();bfApplyAll();}
function bfMix(){var b=bfEnsure();BF_SPECIES.forEach(function(s){b.species[s.id]=(s.id==='purple'||s.id==='blue'||s.id==='orange')?1:0;});saveState();bfCfgSync();bfApplyAll();}
function bfRandom(){
var b=bfEnsure();
BF_SPECIES.forEach(function(s){b.species[s.id]=Math.random()<0.45?1:0;});
if(!bfEnabled().length)b.species[BF_SPECIES[Math.floor(Math.random()*BF_SPECIES.length)].id]=1;
b.count=3+Math.floor(Math.random()*7);
b.size=75+Math.floor(Math.random()*70);
b.speed=70+Math.floor(Math.random()*90);
b.flap=30+Math.floor(Math.random()*40);
b.erratic=25+Math.floor(Math.random()*65);
b.wind=Math.floor(Math.random()*7)*10-30;
b.density=70+Math.floor(Math.random()*90);
saveState();bfCfgSync();bfApplyAll();showToast('Τυχαίο λιβάδι.');
}
function bfReset(){
var b=bfEnsure();
Object.keys(BF_DEF).forEach(function(k){b[k]=BF_DEF[k];});
b.species={};BF_SPECIES.forEach(function(s){b.species[s.id]=(s.id==='purple'||s.id==='blue'||s.id==='orange')?1:0;});
saveState();bfCfgSync();bfApplyAll();showToast('Επαναφορά πεταλούδων.');
}
function bfSetN(k,v){
var b=bfEnsure();b[k]=parseInt(v,10);bfEnsure();saveState();
var lab=document.getElementById('bfV_'+k);if(lab)lab.textContent=bfLabel(k,b[k]);
if(k==='size'){bfResizeFlight();bfSoftBg();}
else if(k==='density'){bfSoftBg();}
else if(k==='count'){bfRebuild();}
}
function bfSetB(k,on){var b=bfEnsure();b[k]=on?1:0;saveState();if(k==='fly'||k==='depth')bfBuildFlight();}
function bfLabel(k,v){
if(k==='flap')return (v/10).toFixed(1)+' Hz';
if(k==='wind')return (v===0?'άπνοια':(v>0?'→ ':'← ')+Math.abs(v)+'%');
if(k==='count')return String(v);
if(k==='erratic')return v+'%';
return v+'%';
}
function bfExport(){
var b=bfEnsure();
try{
var blob=new Blob([JSON.stringify({theme:'butterflies',settings:b},null,2)],{type:'application/json'});
var u=URL.createObjectURL(blob),a=document.createElement('a');
a.href=u;a.download='rhythmos-butterflies.json';document.body.appendChild(a);a.click();a.remove();
setTimeout(function(){URL.revokeObjectURL(u);},2500);
showToast('Εξαγωγή ρυθμίσεων πεταλούδων.');
}catch(e){showToast('Αποτυχία εξαγωγής.');}
}
function bfCfgNode(){
var panel=document.getElementById('gearPanel');if(!panel)return null;
var cfg=document.getElementById('bfCfg');
if(cfg)return cfg;
var b=bfEnsure();
var chips=BF_SPECIES.map(function(s){
return '<label class="bf-chip'+(b.species[s.id]?' on':'')+'" data-bf-chip="'+s.id+'">'
+'<input type="checkbox"'+(b.species[s.id]?' checked':'')+' onchange="bfToggle(\''+s.id+'\',this.checked)">'
+'<svg viewBox="0 0 100 80">'+bfInner(s,'open')+'</svg>'
+'<span><b>'+s.n+'</b><i>'+s.lat+'</i></span></label>';
}).join('');
function rng(k,min,max,step,title){
return '<div class="bf-row"><b>'+title+'</b><span id="bfV_'+k+'">'+bfLabel(k,b[k])+'</span></div>'
+'<input class="bf-range" id="bfR_'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+b[k]+'" oninput="bfSetN(\''+k+'\',this.value)">';
}
function chk(k,title,sub){
return '<label class="gp-check"><input type="checkbox" id="bfB_'+k+'"'+(b[k]?' checked':'')+' onchange="bfSetB(\''+k+'\',this.checked)"><span><strong>'+title+'</strong><small>'+sub+'</small></span></label>';
}
cfg=document.createElement('div');
cfg.id='bfCfg';cfg.style.display='none';
cfg.innerHTML='<div class="bf-cfg-head"><button type="button" class="bf-back" onclick="bfCloseCfg()">← Πίσω</button><strong>Πεταλούδες</strong></div>'
+'<p class="bf-hint" id="bfHint"></p>'
+'<div class="bf-act" id="bfActivate" style="display:none"><button type="button" class="pri" onclick="gpSetTheme(\'butterflies\')">Ενεργοποίηση θέματος</button></div>'
+'<div class="bf-sec">Είδη στο λιβάδι</div><div class="bf-grid">'+chips+'</div>'
+'<div class="bf-quick"><button type="button" onclick="bfAll(1)">Όλα</button><button type="button" onclick="bfMix()">Μίξη τριών</button><button type="button" onclick="bfAll(0)">Τίποτα</button><button type="button" onclick="bfRandom()">Τυχαίο</button></div>'
+'<div class="bf-sec">Πτήση</div>'
+rng('count',0,12,1,'Πλήθος')
+rng('speed',30,220,5,'Ταχύτητα')
+rng('flap',20,90,5,'Ρυθμός φτερουγίσματος')
+rng('erratic',0,100,5,'Ακανόνιστη πορεία')
+rng('wind',-100,100,10,'Άνεμος')
+chk('fly','Ζωντανή πτήση','Πεταλούδες που πετούν πίσω από την εφαρμογή')
+chk('glide','Ξεκούραση στον αέρα','Πού και πού γλιστρούν με ανοιχτά φτερά')
+chk('depth','Βάθος πεδίου','Κοντινές μεγάλες και ζωηρές, μακρινές μικρές και θαμπές')
+'<div class="bf-sec">Εμφάνιση</div>'
+rng('size',60,170,5,'Μέγεθος')
+rng('density',40,200,10,'Πυκνότητα φόντου')
+'<div class="bf-act"><button type="button" onclick="bfReset()">Επαναφορά</button><button type="button" onclick="bfExport()">Εξαγωγή</button></div>'
+'<p class="bf-hint">Η μύτη κάθε πεταλούδας δείχνει πάντα προς την κατεύθυνση που πετάει, γέρνει στις στροφές και ανεβοκατεβαίνει με τον ρυθμό των φτερών της. Όλα σχεδιάζονται μέσα στο αρχείο.</p>';
panel.appendChild(cfg);
return cfg;
}
function bfCfgSync(){
var b=bfEnsure(),cfg=document.getElementById('bfCfg');if(!cfg)return;
BF_SPECIES.forEach(function(s){
var chip=cfg.querySelector('[data-bf-chip="'+s.id+'"]');if(!chip)return;
var cb=chip.querySelector('input');if(cb)cb.checked=!!b.species[s.id];
chip.classList.toggle('on',!!b.species[s.id]);
});
['count','speed','flap','erratic','wind','size','density'].forEach(function(k){
var r=document.getElementById('bfR_'+k);if(r)r.value=b[k];
var l=document.getElementById('bfV_'+k);if(l)l.textContent=bfLabel(k,b[k]);
});
['fly','glide','depth'].forEach(function(k){var c=document.getElementById('bfB_'+k);if(c)c.checked=!!b[k];});
var act=state.settings.theme==='butterflies';
var hint=document.getElementById('bfHint'),btn=document.getElementById('bfActivate');
if(hint)hint.textContent=act?'Οι αλλαγές εφαρμόζονται αμέσως στην οθόνη.':'Το θέμα δεν είναι ενεργό. Οι ρυθμίσεις αποθηκεύονται και θα φανούν μόλις το ενεργοποιήσεις.';
if(btn)btn.style.display=act?'none':'flex';
}
function bfOpenCfg(){
var panel=document.getElementById('gearPanel');
if(!panel)return;
if(!panel.classList.contains('open')){if(typeof gpTogglePanel==='function')gpTogglePanel();}
var cfg=bfCfgNode();if(!cfg)return;
Array.prototype.forEach.call(panel.querySelectorAll('.gp-section'),function(s){s.style.display='none';});
cfg.style.display='block';
panel.scrollTop=0;
bfCfgSync();
}
function bfCloseCfg(){
var panel=document.getElementById('gearPanel'),cfg=document.getElementById('bfCfg');
if(cfg)cfg.style.display='none';
if(panel)Array.prototype.forEach.call(panel.querySelectorAll('.gp-section'),function(s){s.style.display='';});
}

/* ===== ΧΑΡΤΗΣ ΩΡΩΝ + ΔΙΑΙΤΑ ===== */
function rhHourBuckets(){
var bk=[],i;for(i=0;i<24;i++)bk.push(0);
var from=Date.now()-28*86400000;
function add(s,e){
if(e<=from)return;
s=Math.max(s,from);
var guard=0;
while(s<e&&guard<2000){
guard++;
var d=new Date(s),h=d.getHours();
var nx=new Date(s);nx.setMinutes(0,0,0);nx.setHours(h+1);
var t=Math.min(e,nx.getTime());
if(t<=s)break;
bk[h]+=(t-s)/60000;s=t;
}
}
state.logs.forEach(function(l){add(l.start,l.end);});
var a=state.active;if(a)add(a.start,a.pausedAt||Date.now());
return bk;
}
function rhHourCardHTML(){
var bk=rhHourBuckets(),max=Math.max.apply(null,bk),i;
var total=bk.reduce(function(a,b){return a+b;},0);
var h='<div class="card"><h3>Χάρτης ποιότητας ώρας</h3>';
if(total<60)return h+'<p class="note">Χρειάζονται λίγες ακόμη καταγραφές για να βγει πότε αποδίδεις πραγματικά.</p></div>';
h+='<p class="muted" style="font-size:.78rem">Πού πήγε ο χρόνος σου τις τελευταίες 28 ημέρες, ανά ώρα του 24ώρου.</p><div class="rh-hm">';
for(i=0;i<24;i++){
var r=max?bk[i]/max:0;
h+='<i title="'+i+':00 — '+fmtHM(bk[i])+'" style="background:color-mix(in srgb,var(--primary) '+Math.round(r*100)+'%,var(--track))"></i>';
}
h+='</div><div class="rh-hm-x"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>';
var idx=bk.map(function(v,i){return {v:v,i:i};}).sort(function(a,b){return b.v-a.v;}).slice(0,3).sort(function(a,b){return a.i-b.i;});
var best=idx.map(function(o){return (o.i<10?'0':'')+o.i+':00–'+((o.i+1)<10?'0':'')+(o.i+1)+':00';}).join(', ');
h+='<div class="plan-row" style="margin-top:10px"><span>Οι τρεις καλύτερες ώρες σου</span><strong class="text-success">'+best+'</strong></div>';
h+='<p class="note">Βάλε τη βαριά νοητική δουλειά εκεί. Οι ώρες με σχεδόν άδειο κελί είναι ώρες που ιστορικά δεν αποδίδεις.</p></div>';
return h;
}
function rhDomPass(){
var main=document.querySelector('main');if(!main)return;
var act=document.querySelector('.nav-btn.active'),label=act?act.textContent:'';
if(label.indexOf('Ρυθμίσεις')>=0){
Array.prototype.slice.call(main.querySelectorAll('.section-title')).forEach(function(t){
var k=t.textContent.trim().toLowerCase();
var drop=k.indexOf('εμφάνιση')===0||k.indexOf('μηνιαίες')===0||k.indexOf('δραστηριότητες')===0
||k.indexOf('onboarding')>=0||k.indexOf('εισαγωγ')>=0
||k.indexOf('focus')>=0||k.indexOf('pomodoro')>=0||k.indexOf('ειδοποι')>=0;
if(!drop)return;
var nodes=[t],n=t.nextElementSibling;
while(n&&!n.classList.contains('section-title')){nodes.push(n);n=n.nextElementSibling;}
nodes.forEach(function(x){x.remove();});
});
Array.prototype.slice.call(main.querySelectorAll('.summary-grid')).forEach(function(g){
if(g.textContent.indexOf('Ελεύθερος')<0)return;
var c=g.closest('.card');g.remove();
if(c&&!c.textContent.trim()&&!c.querySelector('input,button'))c.remove();
});
var ob=document.getElementById('rhOnboardRow');if(ob)ob.remove();
}
if(label.indexOf('Ανάλυση')>=0&&!document.getElementById('rh-hour-card')){
var w=document.createElement('div');w.id='rh-hour-card';w.innerHTML=rhHourCardHTML();
var anchor=main.querySelector('.card');
if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(w,anchor.nextSibling);else main.appendChild(w);
}
if(typeof rhPomoCardPass==='function')rhPomoCardPass();
if(typeof rhPomoGear==='function')rhPomoGear();
}
bfEnsure();
rhThemeApply();
rhThemeGrid();
rhPanelScrollFix();
bfApplyAll();
if(!window.__rhTheme3){
window.__rhTheme3=true;
document.addEventListener('visibilitychange',function(){
if(document.hidden){if(BF_FLY.raf){cancelAnimationFrame(BF_FLY.raf);BF_FLY.raf=0;}}
else if(BF_FLY.on&&!BF_FLY.raf){BF_FLY.last=0;BF_FLY.raf=requestAnimationFrame(bfStep);}
});
var rz=0;
window.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(bfResizeFlight,180);});
}
rhDomPass();
/* ===== ΤΕΛΟΣ ΘΕΜΑΤΩΝ v3 ===== */
