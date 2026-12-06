if(typeof state.audio.shuffle==='undefined'){state.audio.shuffle=false;saveState();}
var SHUFFLE_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>';
function audCatName(catId){var c=state.audio.categories.find(function(x){return x.id===catId;});return c?c.name:'Ρυθμός';}
function audSetMedia(tr,catId){if(!('mediaSession' in navigator))return;try{navigator.mediaSession.metadata=new MediaMetadata({title:tr.name,artist:audCatName(catId),album:'Ρυθμός'});navigator.mediaSession.playbackState='playing';navigator.mediaSession.setActionHandler('play',function(){audToggle();});navigator.mediaSession.setActionHandler('pause',function(){audToggle();});navigator.mediaSession.setActionHandler('previoustrack',function(){audPrev();});navigator.mediaSession.setActionHandler('nexttrack',function(){audNext();});}catch(e){}}
function audSetPlayback(st){if(!('mediaSession' in navigator))return;try{navigator.mediaSession.playbackState=st;}catch(e){}}
var _apM=audPlayTrack;audPlayTrack=function(catId,tr){_apM(catId,tr);audSetMedia(tr,catId);};
var _atM=audToggle;audToggle=function(){_atM();audSetPlayback(state.audio.playing?'playing':'paused');};
function audPickTrack(catId,dir){
  var a=state.audio;
  var c=a.categories.find(function(x){return x.id===catId;});
  if(!c||!c.tracks.length)return null;
  if(c.tracks.length===1)return c.tracks[0];
  var i=c.tracks.findIndex(function(x){return x.id===a.curTrack});
  var n;
  if(a.shuffle&&c.tracks.length>1){
    do{n=Math.floor(Math.random()*c.tracks.length);}
    while(n===i);
  }else{
    n=(i+dir+c.tracks.length)%c.tracks.length;
  }
  return c.tracks[n];
}
function audPrev(){var t=audPickTrack(state.audio.curCat,-1);if(t)audPlayTrack(state.audio.curCat,t);}
audNext=function(){var t=audPickTrack(state.audio.curCat,1);if(t)audPlayTrack(state.audio.curCat,t);};
AUD_EL.addEventListener('ended',function(){if(!state.audio.loop){audNext();}});
var _oaM=openAudioSheet;openAudioSheet=function(){_oaM();var bar=document.querySelector('#modalOverlay .aud-bar');if(bar&&!bar.querySelector('.aud-shuffle')){var b=document.createElement('button');b.type='button';b.className='aud-ico aud-shuffle'+(state.audio.shuffle?' playing':'');b.setAttribute('aria-label','Shuffle');b.innerHTML=SHUFFLE_SVG;b.onclick=function(){state.audio.shuffle=!state.audio.shuffle;saveState();b.classList.toggle('playing',state.audio.shuffle);showToast(state.audio.shuffle?'Shuffle ενεργό':'Shuffle ανενεργό');};bar.appendChild(b);}};
