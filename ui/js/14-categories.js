/* ===== ΚΑΤΗΓΟΡΙΕΣ v2: ΔΡΑΣΤΗΡΙΟΤΗΤΕΣ ΤΟΥ ΧΡΗΣΤΗ + ΔΙΟΡΘΩΣΕΙΣ ΠΥΡΗΝΑ ===== */
var ACT_CATS=[
{id:'mind',name:'Μυαλό',color:'#6366f1',color2:'#8b5cf6'},
{id:'body',name:'Σώμα',color:'#10b981',color2:'#059669'},
{id:'recover',name:'Επαναφορά',color:'#f472b6',color2:'#ec4899'},
{id:'organize',name:'Οργάνωση',color:'#f59e0b',color2:'#d97706'},
{id:'social',name:'Επαφή',color:'#0ea5e9',color2:'#0284c7'}
];
function catById(id){return ACT_CATS.find(function(c){return c.id===id;})||ACT_CATS[3];}
function catGuess(name){var n=String(name||'').toLowerCase();if(/γυμν|τρεξ|περπ|βολτ|ποδηλ|διατασ|αθλ|χορ/.test(n))return 'body';if(/διαβ|μελετ|μαθη|σχολ|φυσικ|κβαντ|μηχαν|υπολογ|προγραμμ|γλωσσ|ασκησ|ερευν/.test(n))return 'mind';if(/χαλαρ|μουσ|ταιν|σειρ|διαλογ|μπανι|σιωπ|ξαναπ|υπν/.test(n))return 'recover';if(/τηλεφ|φιλο|οικογ|συναντ|ομαδ|μηνυμ|κλήσ|επαφ/.test(n))return 'social';return 'organize';}
(function(){
FIXED_DEFS.forEach(function(d){
if(!d.categoryId)d.categoryId=catGuess(d.name);
if(typeof d.healthAware!=='boolean')d.healthAware=(d.categoryId==='mind');
if(typeof d.restorative!=='boolean')d.restorative=(d.id==='relax');
if(!Array.isArray(d.milestones))d.milestones=(d.id==='walk')?[30,60,-10]:(d.id==='reading')?[20,25]:null;
});
saveState();
})();

function healthApplies(){
if(!state.active)return false;
if(state.active.type==='course')return true;
var d=FIXED_DEFS.find(function(x){return x.id===state.active.id;});
return !!(d&&d.healthAware);
}

function getQuickActions(){
var last={};
state.logs.forEach(function(l){if(l.type==='fixed'&&(!last[l.id]||l.end>last[l.id]))last[l.id]=l.end;});
var ids=FIXED_DEFS.slice().sort(function(a,b){return (last[b.id]||0)-(last[a.id]||0);}).slice(0,4).map(function(d){return d.id;});
return ids.map(function(id){
var def=FIXED_DEFS.find(function(d){return d.id===id;});if(!def)return null;
var info=fixedInfo(id);
var isActive=state.active&&state.active.type==='fixed'&&state.active.id===id;
var otherActive=state.active&&!isActive;
return {def:def,info:info,isActive:isActive,otherActive:otherActive,canStart:!otherActive&&(!info.def.hard||info.dayMin<info.hardLimit-0.05)};
}).filter(Boolean);
}


function buildFixedAlerts(def,info){
var alerts=[];var d=info.dailyCap;
var ap=(state.settings.alertPct||80)/100;var apTitle=Math.round(ap*100)+'%';
if(Array.isArray(def.milestones)&&def.milestones.length){
def.milestones.forEach(function(m,i){
var min=m<0?Math.max(0,d+m):m;
alerts.push({key:'ms'+i,scope:'day',min:min,cap:d,title:m<0?(-m)+'λ πριν':(m+'λ')});
});
alerts.push({key:'daycap',scope:'day',min:d,cap:d,title:'Όριο'});
}else if(def.restorative){
alerts.push({key:'half',scope:'day',min:d/2,cap:d,title:'Μισό'});
alerts.push({key:'p80',scope:'day',min:d*ap,cap:d,title:apTitle});
alerts.push({key:'cap',scope:'day',min:d,cap:d,title:'Όριο'});
alerts.push({key:'double',scope:'day',min:info.hardLimit,cap:info.hardLimit,title:'Μέγιστο'});
}else{
alerts.push({key:'p80',scope:'day',min:d*ap,cap:d,title:apTitle});
alerts.push({key:'cap',scope:'day',min:d,cap:d,title:'Όριο'});
}
var wl=def.restorative?info.weeklyMax:info.weeklyCap;
if(wl){
alerts.push({key:'week80',scope:'week',min:wl*ap,cap:wl,title:apTitle+' εβδ.'});
alerts.push({key:'weekcap',scope:'week',min:wl,cap:wl,title:'Εβδομαδιαίο'});
}
var seen=new Set();
return alerts.filter(function(a){var k=a.key+'|'+a.scope+'|'+Math.round(a.min*10);if(seen.has(k)||a.min<=0)return false;seen.add(k);return true;});
}


/* --- διορθώσεις πυρήνα --- */
function totalMin(type,id,from,to){var s=state.logs.reduce(function(acc,l){if(l.type===type&&l.id===id)return acc+overlap(l.start,l.end,from,to)/60000;return acc;},0);var a=state.active;if(a&&a.type===type&&a.id===id)s+=overlap(a.start,a.pausedAt||Date.now(),from,to)/60000;return s;}
function allTotalMin(from,to){var s=state.logs.reduce(function(acc,l){return acc+overlap(l.start,l.end,from,to)/60000;},0);var a=state.active;if(a)s+=overlap(a.start,a.pausedAt||Date.now(),from,to)/60000;return s;}
function occurrences(type,id,from,to){var days=new Set();state.logs.forEach(function(l){if(l.type===type&&l.id===id&&l.dur>0.01&&overlap(l.start,l.end,from,to)>0)days.add(startOfDay(l.start));});var a=state.active;if(a&&a.type===type&&a.id===id){var s=Math.max(a.start,from),e=Math.min(a.pausedAt||Date.now(),to);if(e>s)days.add(startOfDay(a.start));}return days.size;}
function handleActive(){var a=state.active;if(!a||a.pausedAt)return;if(!Array.isArray(a.shownAlerts))a.shownAlerts=[];if(a.type==='fixed')handleFixedActive(a);else handleCourseActive(a);}
function openQuickSettings(){gpTogglePanel();}
function clearAllData(){confirmModal('Επαναφορά','Διαγραφή όλων.',function(){state=defaultState();saveState();location.reload();},'Επαναφορά');}
function setTab(tab){currentTab=tab;state.lastTab=tab;saveState();render();window.scrollTo({top:0,behavior:'smooth'});}
function deleteFixed(id){
var def=FIXED_DEFS.find(function(x){return x.id===id;});if(!def)return;
if(state.active&&state.active.type==='fixed'&&state.active.id===id)endSession(true);
var idx=FIXED_DEFS.indexOf(def);
var removedLogs=state.logs.filter(function(l){return l.type==='fixed'&&l.id===id;});
var removedSlots=((state.schedule&&state.schedule.slots)||[]).filter(function(s){return s.activityId==='fixed:'+id;});
if(state.schedule&&state.schedule.slots)state.schedule.slots=state.schedule.slots.filter(function(s){return s.activityId!=='fixed:'+id;});
FIXED_DEFS.splice(idx,1);
state.logs=state.logs.filter(function(l){return !(l.type==='fixed'&&l.id===id);});
var p=P();if(p.activityType==='fixed'&&p.activityId===id){p.phase=null;p.phaseEndsAt=0;closeFocusOverlay();}
undoStack={kind:'fixed',index:idx,def:def,logs:removedLogs,slots:removedSlots};
saveState();closeModal();render();undoShow('Διαγράφηκε το «'+def.name+'».');
}
function deleteCourse(id){
var c=state.courses.find(function(x){return x.id===id;});if(!c||c.type!=='makeup')return;
confirmModal('Καθαρισμός','«'+c.name+'»;',function(){
if(state.active&&state.active.type==='course'&&state.active.id===id)endSession(true);
c.name=c.id==='makeup1'?'Εμβόλιμη 1':'Εμβόλιμη 2';c.hours=0;c.off=[];c.active=false;
state.logs=state.logs.filter(function(l){return !(l.type==='course'&&l.id===id);});
saveState();closeModal();render();showToast('Καθαρίστηκε.');
},'Καθαρισμός');
}
function generateWeeklyReview(){
var ws=startOfWeek();var we=startOfNextWeek();var now=Date.now();
if(now<we-2*3600000)return null;
var weekKey=shortDate(ws)+'-'+shortDate(we-86400000);
if(state.weeklyReviews.find(function(r){return r.key===weekKey;}))return null;
var totalStudy=state.courses.filter(function(c){return c.active&&c.hours>0;}).reduce(function(s,c){return s+totalMin('course',c.id,ws,we);},0);
var targetStudy=state.courses.filter(function(c){return c.active&&c.hours>0;}).reduce(function(s,c){return s+c.hours*60;},0);
var complianceDays=0,totalDays=0;
for(var i=0;i<7;i++){var d=new Date(ws);d.setDate(d.getDate()+i);var ds=d.getTime();var de=startOfNextDay(ds);if(ds>Date.now())continue;var has=false;state.logs.forEach(function(l){if(l.end>ds&&l.start<de)has=true;});if(!has)continue;var ok=true;FIXED_DEFS.forEach(function(def){if(totalMin('fixed',def.id,ds,de)>def.daily+0.5)ok=false;});totalDays++;if(ok)complianceDays++;}
var relaxDef=FIXED_DEFS.find(function(x){return x.restorative;});
var gymDef=FIXED_DEFS.find(function(x){return x.id==='gym';});
var relaxTotal=relaxDef?totalMin('fixed',relaxDef.id,ws,we):0;
var relaxOvers=relaxDef?relaxOversUsed(true):0;
var gymTotal=gymDef?totalMin('fixed',gymDef.id,ws,we):0;
var gymOcc=gymDef?occurrences('fixed',gymDef.id,ws,we):0;
var review={key:weekKey,date:now,stats:{study:{total:totalStudy,target:targetStudy,pct:targetStudy>0?totalStudy/targetStudy*100:0},compliance:{days:complianceDays,total:totalDays,rate:totalDays>0?complianceDays/totalDays*100:0},relax:{total:relaxTotal,overs:relaxOvers},gym:{total:gymTotal,occurrences:gymOcc},suggestions:[]}};
if(review.stats.study.pct<90)review.stats.suggestions.push('Αύξησε τη μελέτη κατά '+fmtHM(targetStudy-totalStudy));
if(review.stats.compliance.rate<80)review.stats.suggestions.push('Μείνε εντός ορίων περισσότερο');
if(relaxDef&&relaxOvers>0)review.stats.suggestions.push('Μείωσε υπερβάσεις χαλάρωσης ('+relaxOvers+')');
if(gymDef&&gymDef.target&&gymOcc<gymDef.target)review.stats.suggestions.push(gymDef.name+': '+(gymDef.target-gymOcc)+' φορές ακόμα');
state.weeklyReviews.push(review);state.lastReviewCheck=now;saveState();return review;
}
function budgetSnapshotExact(courses,fixedDefs,sleepHours){
var slots=(state.schedule&&state.schedule.slots)||[];
var scheduledFixed={},scheduledCourse={};
slots.forEach(function(s){if(!s||!s.activityId)return;var p=String(s.activityId).split(':');if(p[0]==='fixed')scheduledFixed[p.slice(1).join(':')]=1;else if(p[0]==='course')scheduledCourse[p.slice(1).join(':')]=1;});
var unscheduledFixedW=0;
fixedDefs.forEach(function(d){if(!scheduledFixed[d.id])unscheduledFixedW+=(d.weekly||0);});
var unscheduledCourses=[];
courses.forEach(function(c){if(c&&c.active&&c.hours>0&&!scheduledCourse[c.id]){var off=Array.isArray(c.off)?c.off:[];var activeDays=Math.max(1,7-off.length);unscheduledCourses.push({hoursMin:c.hours*60,off:off,per:c.hours*60/activeDays});}});
var scheduledW=0,daysSlot=[0,0,0,0,0,0,0];
var todayIdx=(typeof mondayIndex==='function')?mondayIndex():0;
slots.forEach(function(s){
if(!s)return;var st,en;
if(s.day===todayIdx&&typeof slotEff==='function'){var eff=slotEff(s);st=eff.start;en=eff.end;}else{st=s.start;en=s.end;}
var t=String(st||'0:0').split(':').map(Number),e=String(en||'0:0').split(':').map(Number);
var m=(e[0]*60+(e[1]||0))-(t[0]*60+(t[1]||0));
if(m>0){scheduledW+=m;if(s.day>=0&&s.day<7)daysSlot[s.day]+=m;}
});
var unscheduledCourseW=0,unscheduledCourseDay=[0,0,0,0,0,0,0];
unscheduledCourses.forEach(function(c){unscheduledCourseW+=c.hoursMin;for(var d=0;d<7;d++){if(c.off.indexOf(d)<0)unscheduledCourseDay[d]+=c.per;}});
var plannedW=scheduledW+unscheduledFixedW+unscheduledCourseW;
var actualSleepToday=((typeof sleepTodayMin==='function')?sleepTodayMin():0)||(sleepHours*60);
var weeklySleep=sleepHours*7*60+(actualSleepToday-sleepHours*60);
var weekRem=10080-weeklySleep-plannedW;
var days=[];
for(var d=0;d<7;d++){var sleepD=(d===todayIdx?actualSleepToday:sleepHours*60);var loadD=daysSlot[d]+unscheduledFixedW/7+unscheduledCourseDay[d];days.push(1440-sleepD-loadD);}
return {weekRem:weekRem,days:days,sleepW:weeklySleep,plannedW:plannedW};
}
if(state.lastTab)currentTab=state.lastTab;

/* ===== ΤΕΛΟΣ ΚΑΤΗΓΟΡΙΩΝ v2 ===== */
