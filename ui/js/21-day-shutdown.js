/* ===== ΛΗΞΗ ΗΜΕΡΑΣ v1: ΚΛΕΙΣΙΜΟ + ΜΕΤΑΦΟΡΑ + ΣΥΝΟΨΗ ===== */
(function(){
if(state.carry){
var tk=getDailyPlanKey();
Object.keys(state.carry).forEach(function(k){if(k<tk)delete state.carry[k];});
}
})();
function rhTodaySlotReport(){
var rows=[];
if(typeof scheduleGetDay!=='function')return rows;
var now=Date.now(),base=startOfDay();
scheduleGetDay(mondayIndex()).forEach(function(sl){
var eff=(typeof slotEff==='function')?slotEff(sl):sl;
var st=(typeof slotStatusGet==='function')?(slotStatusGet(sl.id)||{}):{};
var parts=(typeof slotActivityParts==='function')?slotActivityParts(sl):{type:'fixed',id:''};
var a=base+rhHMtoMin(eff.start)*60000,b=base+rhHMtoMin(eff.end)*60000;
var want=Math.max(0,(b-a)/60000);
var got=(typeof rhLoggedIn==='function')?rhLoggedIn(parts.type,parts.id,a,b):0;
var status=st.status||'pending',label;
if(status==='done')label='Έγινε';
else if(status==='skipped')label='Απορρίφθηκε';
else if(now>b)label=got>0?'Μισό':'Χάθηκε';
else label='Ανοιχτή';
rows.push({id:sl.id,name:(typeof slotName==='function')?slotName(sl):'',type:parts.type,actId:parts.id,want:want,got:got,status:status,label:label,open:now<=b,color:rhActColor(parts.type,parts.id)});
});
return rows;
}
function rhCarryKey(){return getDailyPlanKey(startOfNextDay());}
function openDayShutdown(){
var key=getDailyPlanKey();
var closed=!!(state.dayClose&&state.dayClose[key]);
var rows=rhTodaySlotReport();
var body='<div class="stack">';
if(!rows.length)body+='<p class="note">Δεν υπάρχουν θέσεις σήμερα. Η λήξη θα καταγράψει μόνο βαθμολογία και σημείωση.</p>';
rows.forEach(function(r,i){
var carryable=!closed&&!r.open&&(r.label==='Χάθηκε'||r.label==='Μισό')&&(r.want-r.got)>=10;
body+='<div class="list-row"><div class="list-left"><strong style="color:'+r.color+'">'+esc(r.name)+'</strong>'
+'<span class="muted" style="font-size:.72rem">'+fmtHM(r.got)+' / '+fmtHM(r.want)+'</span></div>'
+'<span class="pill '+(r.label==='Έγινε'?'success':(r.label==='Ανοιχτή'?'info':(r.label==='Μισό'?'warn':'danger')))+'">'+r.label+'</span>'
+(carryable?'<label class="gp-check" style="margin-left:8px"><input type="checkbox" data-carry="'+i+'"><span style="font-size:.72rem">Αύριο</span></label>':'')
+'</div>';
});
body+='</div>';
body+='<div class="field" style="margin-top:12px"><label>Βαθμολογία ημέρας</label><div class="actions">'
+[1,2,3,4,5].map(function(r){return '<button type="button" class="btn btn-ghost" data-rate="'+r+'">'+r+'</button>';}).join('')
+'</div></div>';
body+='<div class="field"><label>Σημείωση σύνοψης</label><input id="rhNote" placeholder="Τι πήγε καλά, τι όχι"></div>';
if(closed)body+='<p class="note">Η ημέρα έχει ήδη κλείσει. Όλα είναι μόνο για ανάγνωση.</p>';
openModal({title:'Λήξη ημέρας',body:body,buttons:[
{text:'Κλείσιμο',class:'btn-ghost'},
closed?{text:'ΟΚ',class:'btn-primary'}:{text:'Κλείσε την ημέρα',class:'btn-primary',close:false,onClick:function(){
var sh=document.querySelector('#modalOverlay .sheet');
var rateBtn=sh.querySelector('[data-rate].on');
var rating=rateBtn?parseInt(rateBtn.getAttribute('data-rate'),10):0;
var note=(sh.querySelector('#rhNote').value||'').trim();
var carried=[];
sh.querySelectorAll('[data-carry]:checked').forEach(function(cb){
var r=rows[parseInt(cb.getAttribute('data-carry'),10)];
carried.push({type:r.type,id:r.actId,name:r.name,minutes:Math.round(r.want-r.got)});
});
if(rating)state.reviews[key]=rating;
if(note){state.reviewNotes=state.reviewNotes||{};state.reviewNotes[key]=note;}
if(carried.length){state.carry=state.carry||{};state.carry[rhCarryKey()]=carried;}
state.dayClose=state.dayClose||{};state.dayClose[key]=Date.now();
saveState();closeModal();render();
showToast(carried.length?('Η ημέρα έκλεισε. '+carried.length+' θέσεις πάνε αύριο.'):'Η ημέρα έκλεισε.');
}}
],onMount:function(sh){
sh.querySelectorAll('[data-rate]').forEach(function(b){
b.onclick=function(){
sh.querySelectorAll('[data-rate]').forEach(function(x){x.classList.remove('on','btn-primary');x.classList.add('btn-ghost');});
b.classList.add('on','btn-primary');b.classList.remove('btn-ghost');
};
});
}});
}
function rhGoalsCardHTML(){
var key=getDailyPlanKey();
var closed=!!(state.dayClose&&state.dayClose[key]);
return '<div class="card"><h3>Κλείσιμο ημέρας</h3>'
+'<p class="muted" style="margin-top:6px">'
+(closed?'Η ημέρα έχει κλείσει. Μπορείς να δεις τη σύνοψη.'
        :'Βαθμολόγησε τη μέρα και μετέφερε στο αύριο ό,τι δεν έγινε.')
+'</p>'
+'<div class="actions" style="margin-top:12px"><button class="btn '
+(closed?'btn-ghost':'btn-warn')+'" onclick="openDayShutdown()">'
+(closed?'Ανακεφαλαίωση':'Λήξη ημέρας')+'</button></div></div>';
}
function getSmartSuggestions(){
var out=[],today=mondayIndex();
var m=(typeof dayModel==='function')?dayModel(today):null;
var free=m?m.freeLogged:960;
var hour=new Date().getHours();
var carried=(state.carry&&state.carry[getDailyPlanKey()])||[];
carried.forEach(function(c){
out.push({type:c.type,id:c.id,name:c.name,duration:Math.max(15,Math.min(c.minutes,free)),priority:'high',reason:'Μεταφορά από χθες · '+fmtHM(c.minutes),timeOk:true});
});
var rest=[];
if(free>=30){
state.courses.forEach(function(c){
if(!c.active||!c.hours||c.off.includes(today))return;
var i=courseInfo(c);
if(i.remaining>60)rest.push({type:'course',id:c.id,name:c.name,duration:Math.min(i.remaining,free),priority:i.remaining>180?'high':i.remaining>120?'medium':'low',reason:'Χρειάζεσαι '+fmtHM(i.remaining)+' ακόμα',timeOk:true});
});
FIXED_DEFS.forEach(function(def){
var r=def.timeRange||[0,24];
if(!(hour>=r[0]&&hour<r[1]))return;
var i=fixedInfo(def.id);
if(def.target&&i.occ<def.target){rest.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(def.daily,free),priority:'medium',reason:i.occ+'/'+def.target+' φορές',timeOk:true});return;}
if((typeof isRestorative==='function'?isRestorative(def):(def.id==='relax'))&&i.dayRemaining>30){rest.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(i.dayRemaining,free),priority:'low',reason:'Επαναφορά',timeOk:true});return;}
if(def.categoryId==='body'&&i.dayRemaining>60){rest.push({type:'fixed',id:def.id,name:def.name,duration:Math.min(120,free),priority:'low',reason:'Κίνηση',timeOk:true});}
});
rest.sort(function(a,b){var p={high:3,medium:2,low:1};return p[b.priority]-p[a.priority];});
}
return out.concat(rest).slice(0,state.settings.suggestionLimit||3);
}

/* ===== ΤΕΛΟΣ ΛΗΞΗΣ ΗΜΕΡΑΣ v1 ===== */
