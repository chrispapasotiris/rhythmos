/* ===== SYNC CORE v1 (S1) — migration updatedAt/tombstones + record-level merge + envelope =====
   Το transport/crypto ζει στη Rust (sync.rs). Εδώ: (α) migration ώστε κάθε record να έχει
   updatedAt και κάθε διαγραφή tombstone, (β) merge newest-wins που ΔΕΝ χάνει δεδομένα,
   (γ) έγκυρο/ασφαλές parsing του QR envelope RHYTHMOSLINK1 (RFC1918-only, TTL, token charset).
   Καμία εγγραφή στο δίκτυο από εδώ — μόνο invoke προς τον native πυρήνα. */
(function(){
'use strict';
var ARRAYS=['fixedDefs','courses','monthlyDefs','reminders'];
var PREFIX='RHYTHMOSLINK1.';
function isObj(o){return o&&typeof o==='object'&&!Array.isArray(o);}
function migrate(st){
  if(!isObj(st))return st;
  if(!isObj(st.deleted))st.deleted={};
  ARRAYS.forEach(function(k){
    if(!Array.isArray(st[k]))st[k]=[];
    st[k].forEach(function(r){if(isObj(r)&&typeof r.updatedAt!=='number')r.updatedAt=0;});
  });
  if(typeof st.metaUpdatedAt!=='number')st.metaUpdatedAt=0;
  if(!isObj(st.logDeleted))st.logDeleted={};
  if(!isObj(st.planDeleted))st.planDeleted={};
  return st;
}
/* shadow-diff: κάθε saveState σημειώνει updatedAt ΜΟΝΟ σε ό,τι άλλαξε,
   και tombstone σε ό,τι εξαφανίστηκε. Έτσι το merge ξέρει τι είναι νεότερο. */
var shadow=null;
var shadowPlans=null;
function snap(st){
  var o={};
  ARRAYS.forEach(function(k){o[k]={};(st[k]||[]).forEach(function(r){if(isObj(r)&&r.id!=null)o[k][String(r.id)]=JSON.stringify(r);});});
  o.meta=JSON.stringify([st.settings,st.pomodoro,st.monthly,st.dailyPlans,st.weeklyReviews]);
  return o;
}
function stamp(st){
  var cur=snap(st),t=Date.now();
  if(shadow){
    ARRAYS.forEach(function(k){
      Object.keys(cur[k]).forEach(function(id){
        var rec=(st[k]||[]).filter(function(r){return isObj(r)&&String(r.id)===id;})[0];
        if(!rec)return;
        if(shadow[k][id]===undefined){if(!rec.updatedAt)rec.updatedAt=t;}
        else if(shadow[k][id]!==cur[k][id])rec.updatedAt=t;
      });
      Object.keys(shadow[k]).forEach(function(id){if(cur[k][id]===undefined)st.deleted[id]=t;});
    });
    if(cur.meta!==shadow.meta)st.metaUpdatedAt=t;
    var plans=st.dailyPlans||{};
    Object.keys(plans).forEach(function(k){
      var s=JSON.stringify(plans[k]);
      if(!shadowPlans||shadowPlans[k]!==s){if(isObj(plans[k]))plans[k].updatedAt=t;}
    });
    if(shadowPlans)Object.keys(shadowPlans).forEach(function(k){if(plans[k]===undefined)st.planDeleted[k]=t;});
  }
  shadowPlans={};
  Object.keys(st.dailyPlans||{}).forEach(function(k){shadowPlans[k]=JSON.stringify(st.dailyPlans[k]);});
  shadow=snap(st);
}
var origSave=window.saveState;
window.saveState=function(){
  try{if(isObj(window.state)){migrate(window.state);stamp(window.state);}}catch(e){}
  return origSave.apply(this,arguments);
};
function merge(a,b){
  a=migrate(JSON.parse(JSON.stringify(a)));b=migrate(JSON.parse(JSON.stringify(b)));
  var out=JSON.parse(JSON.stringify(a));
  var del={};
  [a.deleted,b.deleted].forEach(function(d){Object.keys(d||{}).forEach(function(id){del[id]=Math.max(del[id]||0,d[id]);});});
  out.deleted=del;
  ARRAYS.forEach(function(k){
    var map={};
    (a[k]||[]).forEach(function(r){if(isObj(r)&&r.id!=null)map[String(r.id)]=r;});
    (b[k]||[]).forEach(function(r){
      if(!isObj(r)||r.id==null)return;
      var cur=map[String(r.id)];
      if(!cur||(r.updatedAt||0)>(cur.updatedAt||0))map[String(r.id)]=r;
    });
    out[k]=Object.keys(map).map(function(id){return map[id];})
      .filter(function(r){var d=del[String(r.id)];return !(d&&d>=(r.updatedAt||0));});
  });
  /* logs: append-only union, dedupe by id ή by (start,end,source) */
  function lkey(l){return (l.type||'')+'|'+(l.id!=null?l.id:'')+'|'+(l.start||0)+'|'+(l.end||0);}
  var lm={};
  (a.logs||[]).forEach(function(l){if(isObj(l))lm[lkey(l)]=l;});
  (b.logs||[]).forEach(function(l){if(isObj(l)&&!lm[lkey(l)])lm[lkey(l)]=l;});
  var delL={};
  [a.logDeleted,b.logDeleted].forEach(function(d){Object.keys(d||{}).forEach(function(k){delL[k]=Math.max(delL[k]||0,d[k]);});});
  out.logDeleted=delL;
  out.logs=Object.keys(lm).map(function(k){return lm[k];})
    .filter(function(l){var d=delL[lkey(l)];return !(d&&d>=(l.updatedAt||0));})
    .sort(function(x,y){return (x.start||0)-(y.start||0);});
  /* weeklyReviews: union χωρίς διπλότυπα */
  var seen={},rv=[];
  (a.weeklyReviews||[]).concat(b.weeklyReviews||[]).forEach(function(r){var k=JSON.stringify(r);if(!seen[k]){seen[k]=1;rv.push(r);}});
  out.weeklyReviews=rv;
  /* dailyPlans: ανά κλειδί το νεότερο */
  var delP={};
  [a.planDeleted,b.planDeleted].forEach(function(d){Object.keys(d||{}).forEach(function(k){delP[k]=Math.max(delP[k]||0,d[k]);});});
  out.planDeleted=delP;
  out.dailyPlans=Object.assign({},a.dailyPlans||{});
  Object.keys(b.dailyPlans||{}).forEach(function(k){
    var av=(a.dailyPlans||{})[k],bv=b.dailyPlans[k];
    var dp=delP[k];
    if(dp&&dp>=(bv.updatedAt||0))return;
    if(!isObj(av)){out.dailyPlans[k]=bv;return;}
    if(isObj(bv)&&(bv.updatedAt||0)>(av.updatedAt||0))out.dailyPlans[k]=bv;
  });
  Object.keys(out.dailyPlans).forEach(function(k){var dp=delP[k];if(dp&&dp>=((out.dailyPlans[k]||{}).updatedAt||0))delete out.dailyPlans[k];});
  /* meta (settings/pomodoro/monthly): όλο το πακέτο από τη νεότερη πλευρά */
  if((b.metaUpdatedAt||0)>(a.metaUpdatedAt||0)){
    out.settings=b.settings;out.pomodoro=b.pomodoro;out.monthly=b.monthly;out.metaUpdatedAt=b.metaUpdatedAt;
  }
  /* active session: ΠΟΤΕ blind merge — κρατάμε την τοπική (ασφάλεια καταγραφής) */
  out.active=a.active;
  return out;
}
function tombLogs(st,removed){
  if(!isObj(st))return;
  st.logDeleted=st.logDeleted||{};
  var t=Date.now();
  (removed||[]).forEach(function(l){if(isObj(l))st.logDeleted[(l.type||'')+'|'+(l.id!=null?l.id:'')+'|'+(l.start||0)+'|'+(l.end||0)]=t;});
}
function untombLogs(st,restored){
  if(!isObj(st)||!isObj(st.logDeleted))return;
  (restored||[]).forEach(function(l){if(isObj(l))delete st.logDeleted[(l.type||'')+'|'+(l.id!=null?l.id:'')+'|'+(l.start||0)+'|'+(l.end||0)];});
}
function b64urlEnc(s){return btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function b64urlDec(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return decodeURIComponent(escape(atob(s)));}
function makeEnvelope(h,p,t,e){return PREFIX+b64urlEnc(JSON.stringify({v:1,h:h,p:p,t:t,e:e}));}
function parseEnvelope(s){
  if(typeof s!=='string'||s.indexOf(PREFIX)!==0||s.length>2048)return null;
  var o;try{o=JSON.parse(b64urlDec(s.slice(PREFIX.length)));}catch(e){return null;}
  if(!isObj(o)||o.v!==1)return null;
  if(typeof o.h!=='string'||!/^(\d{1,3}\.){3}\d{1,3}$/.test(o.h))return null;
  var oc=o.h.split('.').map(Number);
  if(oc.some(function(x){return x>255;}))return null;
  var priv=(oc[0]===10)||(oc[0]===172&&oc[1]>=16&&oc[1]<=31)||(oc[0]===192&&oc[1]===168);
  if(!priv)return null;
  if(typeof o.p!=='number'||!isFinite(o.p)||o.p<1024||o.p>65535)return null;
  if(typeof o.t!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(o.t))return null;
  if(typeof o.e!=='number'||!isFinite(o.e)||o.e<=Date.now()||o.e-Date.now()>605000)return null;
  return o;
}
function invoke(cmd,args){
  if(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke)return window.__TAURI__.core.invoke(cmd,args);
  return Promise.reject(new Error('Το sync απαιτεί native build (desktop/κινητό), όχι browser.'));
}
window.rhSync={
  migrate:migrate,merge:merge,makeEnvelope:makeEnvelope,parseEnvelope:parseEnvelope,
  hostStart:function(json){return invoke('sync_host_start',{stateJson:json});},
  hostStop:function(){return invoke('sync_host_stop',{});},
  push:function(env,json){return invoke('sync_client_push',{envelope:env,stateJson:json});}
};
window.rhSync.tombLogs=tombLogs;
window.rhSync.untombLogs=untombLogs;
window.rhSync.lkey=function(l){return (l.type||'')+'|'+(l.id!=null?l.id:'')+'|'+(l.start||0)+'|'+(l.end||0);};
})();
