/* 開いたときの行き先を覚えておく (反響一覧などを直接開いたとき、途中で一覧に書き換えられても戻せるように) */
try{window._r800Hash0=String(location.hash||"")}catch(e){}
/* 8.0.1 起動を速く: 同じ内容の問い合わせが同時に出たら、1回にまとめる (読み取りだけ・返事が来るまでの間だけ)。
   起動時は「接続確認」が4回、「回答の読み込み」「送信待ちの確認」が2回ずつ同時に出ていた。
   書き込みが1つでも通ったら、まとめるのをやめて取り直す (書き込み前の古い返事を使わない)。 */
(function(){try{
  if(typeof postJson_!=="function")return;
  var READ={ping:1,getResponses:1,getResponseSummary:1,getSendQueueStats:1},infl={},p0=postJson_;
  var copy=function(j){try{return (typeof structuredClone==="function")?structuredClone(j):JSON.parse(JSON.stringify(j))}catch(e){return j}};
  postJson_=function(req){
    var a=req&&req.action,k="";
    /* 8.4 Gmailの予約: 端末の時刻 (YYYY-MM-DDTHH:MM) を、時差のあいまいさが無い形 (世界標準時) に直してから送る。予約できたら控えを残す */
    try{
      if(a==="mailCreateDelivery"&&req.scheduled_at){
        if(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(String(req.scheduled_at))){var dd=new Date(req.scheduled_at);if(!isNaN(dd.getTime()))req.scheduled_at=dd.toISOString()}
        var pS=p0.apply(this,arguments),at=String(req.scheduled_at),isTest=req.test===true;
        pS.then(function(j){try{
          if(isTest||(j&&j.ok===false))return;
          var L=[];try{L=JSON.parse(localStorage.getItem("r800sched")||"[]")}catch(e){}
          if(!Array.isArray(L))L=[];
          if(!L.some(function(x){return x&&x.at===at&&Date.now()-x.made<60000})){L.push({at:at,made:Date.now(),n:(j&&j.data&&j.data.target_count)||null});localStorage.setItem("r800sched",JSON.stringify(L.slice(-20)))}
          if(typeof MF!=="undefined"){MF.timing="now";MF.when=""}window._d2SchedInvalid=false;
          try{if(window.r800SchedDone)window.r800SchedDone(at)}catch(e){}
        }catch(e){}},function(){});
        infl={};return pS;
      }
    }catch(e){}
    if(!a||!READ[a]){if(a&&!/^(get|search|list|ng|preview|mailPreview)/.test(String(a)))infl={};return p0.apply(this,arguments)}
    try{k=JSON.stringify(req)}catch(e){return p0.apply(this,arguments)}
    if(infl[k])return infl[k].then(copy);
    var cur=infl,p=p0.apply(this,arguments),done=function(){if(cur[k]===p)delete cur[k]};
    infl[k]=p;p.then(done,done);
    return p;
  };
  window._r800Dedupe=true;
}catch(e){}})();
