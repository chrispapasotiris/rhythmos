/* ===== ΠΡΟΓΡΑΜΜΑ v6: ΡΕΠΟ ΑΠΟ ΘΕΣΕΙΣ + ΑΚΡΙΒΕΣ 24ΩΡΟ ===== */
function schedulePlacedDays(courseId){
var days=[];
(state.schedule&&state.schedule.slots||[]).forEach(function(s){
if(s.activityId==='course:'+courseId&&days.indexOf(s.day)<0)days.push(s.day);
});
return days;
}
function scheduleDayMinutes(day){
var m=0;
(state.schedule&&state.schedule.slots||[]).forEach(function(s){
if(s.day===day){
var t=String(s.start).split(':').map(Number),e=String(s.end).split(':').map(Number);
m+=(e[0]*60+e[1])-(t[0]*60+t[1]);
}
});
return m;
}
function scheduleSlotCount(){return (state.schedule&&state.schedule.slots||[]).length;}
function budgetSnapshotExact(courses,fixedDefs,sleepHours){
  var slots=(state.schedule&&state.schedule.slots)||[];
  var scheduledFixed={};
  var scheduledCourse={};

  slots.forEach(function(s){
    if(!s||!s.activityId)return;
    var p=String(s.activityId).split(':');
    if(p[0]==='fixed')scheduledFixed[p.slice(1).join(':')]=1;
    else if(p[0]==='course')scheduledCourse[p.slice(1).join(':')]=1;
  });

  var unscheduledFixedW=0;
  fixedDefs.forEach(function(d){
    if(!scheduledFixed[d.id])unscheduledFixedW+=(d.weekly||0);
  });

  var unscheduledCourses=[];
  courses.forEach(function(c){
    if(c&&c.active&&c.hours>0&&!scheduledCourse[c.id]){
      var off=Array.isArray(c.off)?c.off:[];
      var activeDays=Math.max(1,7-off.length);
      unscheduledCourses.push({
        id:c.id,
        hoursMin:c.hours*60,
        off:off,
        per:c.hours*60/activeDays
      });
    }
  });

  var scheduledW=0;
  var daysSlot=[0,0,0,0,0,0,0];
  var todayIdx=(typeof mondayIndex==='function')?mondayIndex():0;

  slots.forEach(function(s){
    if(!s)return;
    var st,en;

    if(s.day===todayIdx && typeof slotEff==='function'){
      var eff=slotEff(s);
      st=eff.start;
      en=eff.end;
    }else{
      st=s.start;
      en=s.end;
    }

    var t=String(st||'0:0').split(':').map(Number);
    var e=String(en||'0:0').split(':').map(Number);
    var m=(e[0]*60+(e[1]||0))-(t[0]*60+(t[1]||0));

    if(m>0){
      scheduledW+=m;
      if(s.day>=0&&s.day<7)daysSlot[s.day]+=m;
    }
  });

  var unscheduledCourseW=0;
  var unscheduledCourseDay=[0,0,0,0,0,0,0];

  unscheduledCourses.forEach(function(c){
    unscheduledCourseW+=c.hoursMin;
    for(var d=0;d<7;d++){
      if(c.off.indexOf(d)<0)unscheduledCourseDay[d]+=c.per;
    }
  });

  var plannedW=scheduledW+unscheduledFixedW+unscheduledCourseW;

  var actualSleepToday=(typeof sleepTodayMin==='function')?sleepTodayMin():(sleepHours*60);
  var weeklySleep=sleepHours*7*60+(actualSleepToday-sleepHours*60);
  var weekRem=10080-weeklySleep-plannedW;

  var days=[];
  for(var d=0;d<7;d++){
    var sleepD=(d===todayIdx?actualSleepToday:sleepHours*60);
    var loadD=daysSlot[d]+unscheduledFixedW/7+unscheduledCourseDay[d];
    days.push(1440-sleepD-loadD);
  }

  return {
    weekRem:weekRem,
    days:days,
    sleepW:weeklySleep,
    plannedW:plannedW
  };
}
function unplacedBadgesMount(){
var main=document.querySelector('main');
if(!main)return;
var active=document.querySelector('.nav-btn.active');
var label=active?active.textContent:'';
if(label.indexOf('Δραστηριότητες')<0)return;
state.courses.forEach(function(c){
if(!c.active||!c.hours)return;
if(schedulePlacedDays(c.id).length>0)return;
main.querySelectorAll('article.card').forEach(function(card){
var h=card.querySelector('.activity-title h3');
if(!h||h.textContent.trim()!==c.name)return;
if(card.querySelector('.unplaced-badge'))return;
var t=card.querySelector('.activity-title');
if(t)t.insertAdjacentHTML('beforeend',' <span class="badge warn unplaced-badge">Ατοποθέτητο</span>');
});
});
}
saveState();
/* ===== ΤΕΛΟΣ ΠΡΟΓΡΑΜΜΑΤΟΣ v6 ===== */
