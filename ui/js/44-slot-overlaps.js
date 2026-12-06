function rhSlotOverlaps(day,st,en,skipId){
var a=rhHMtoMin(st),b=rhHMtoMin(en),out=[];
if(typeof scheduleGetDay!=='function')return out;
scheduleGetDay(day).forEach(function(s){
if(skipId&&s.id===skipId)return;
var x=rhHMtoMin(s.start),y=rhHMtoMin(s.end);
if(a<y&&b>x)out.push(s);
});
return out;
}
