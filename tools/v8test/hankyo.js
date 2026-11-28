/* 反響一覧 (#/hankyo) の動作テスト。仮のサーバー (mock.js) につないで確かめる。
   使い方: node tools/v8test/hankyo.js */
const pp=require('puppeteer-core'),fs=require('fs'),http=require('http'),path=require('path');
const ROOT=path.join(__dirname,'..','..');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200);r.end(fs.readFileSync(f))}).listen(8767);
  const br=await pp.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'});
  const res=[];const A=(c,m)=>res.push((c?'OK  ':'NG  ')+m);
  const mock=fs.readFileSync(path.join(__dirname,'mock.js'),'utf8');
  const open=async(route,delay)=>{const pg=await br.newPage();await pg.setViewport({width:390,height:844,isMobile:true,hasTouch:true});pg.on('dialog',d=>d.accept());pg.on('pageerror',e=>res.push('PAGEERR '+e.message));
    await pg.evaluateOnNewDocument(mock+';window.__delay='+(delay||0)+';window.__navs=[];');await pg.goto('http://localhost:8767/'+route,{waitUntil:'domcontentloaded'});return pg};
  // 1) つながる前は見本を出さない
  let pg=await open('#/hankyo',2500);await sleep(1200);
  let o=await pg.evaluate(()=>({cards:document.querySelectorAll('.r800hk').length,t:document.getElementById('app').innerText}));
  A(o.cards===0&&/読み込み中/.test(o.t)&&!/サンプル/.test(o.t),'つながる前: 見本の回答を出さず「読み込み中」');
  await sleep(14000);
  o=await pg.evaluate(()=>({hash:location.hash,cards:document.querySelectorAll('.r800hk').length,tabs:[].map.call(document.querySelectorAll('.r800tabs button'),b=>b.textContent).join(','),t:document.getElementById('app').innerText}));
  A(o.hash==='#/hankyo'&&o.cards>0,'直接開いても一覧に飛ばされず、反響が並ぶ ('+o.cards+'枚 / '+o.tabs+')');
  A(!/morning|daytime|evening|undefined|NaN/.test(o.t),'英語や undefined が出ていない');
  // 2) SMS → 文面と「対応中」への移動
  await pg.evaluate(()=>{r615NavigateSms_=function(h){window.__navs.push(h)}});
  const rid=await pg.evaluate(()=>document.querySelector('.r800hk').getAttribute('data-resp'));
  await pg.evaluate(()=>[].find.call(document.querySelectorAll('.r800hk button'),b=>b.textContent==='SMSを送る').click());await sleep(2500);
  o=await pg.evaluate(rid=>({nav:decodeURIComponent(window.__navs[0]||''),st:respStatus(state.responses.find(r=>r.id===rid)),hash:location.hash}),rid);
  A(/^sms:\d{9,}/.test(o.nav)&&/株式会社ファーストスタッフィングの/.test(o.nav),'SMSが開き、名乗りが入る');
  A(o.st==='in_progress'&&o.hash==='#/hankyo','SMSを押すと「対応中」に移る');
  // 3) 文面が反響の中身で変わる
  const b=await pg.evaluate(()=>{var f=window.r800.hkSmsBody,a={name:"山田 花子"},c=CASES[0].id;var t=new Date(Date.now()+864e5),d=t.getFullYear()+"-"+("0"+(t.getMonth()+1)).slice(-2)+"-"+("0"+t.getDate()).slice(-2);
    return {a:f(a,{selected_case_ids:[c],phone_dates:["2020-01-01",d],phone_bands:["morning"]}),b:f(a,{phone_anytime:true}),c:f(a,{intent:"見学希望"}),d:f(a,{phone_dates:["2020-01-01"]})}});
  A(/の求人にご興味/.test(b.a)&&/午前（9〜12時）にお電話いたします/.test(b.a)&&!/1\/1（/.test(b.a),'案件へのお礼 + 希望日時の予告 (過ぎた日は使わない)');
  A(/のちほどお電話/.test(b.b),'「いつでも」→ のちほどお電話');
  A(/見学のご希望/.test(b.c)&&/見学の日程/.test(b.c),'見学希望の文面');
  A(/ご都合の良い日時/.test(b.d),'希望が過ぎた日だけ → 都合を聞く');
  // 4) 対応中タブ → 未対応に戻す / 対応済み
  await pg.evaluate(()=>r800HkTab('doing'));await sleep(500);
  await pg.evaluate(rid=>[].find.call(document.querySelectorAll('.r800hk[data-resp="'+rid+'"] button'),b=>b.textContent==='未対応に戻す').click(),rid);await sleep(800);
  o=await pg.evaluate(rid=>respStatus(state.responses.find(r=>r.id===rid)),rid);A(o==='unhandled','未対応に戻せる');
  await pg.evaluate(()=>r800HkTab('open'));await sleep(500);
  await pg.evaluate(rid=>[].find.call(document.querySelectorAll('.r800hk[data-resp="'+rid+'"] button'),b=>b.textContent==='対応済みにする').click(),rid);await sleep(800);
  o=await pg.evaluate(rid=>({st:respStatus(state.responses.find(r=>r.id===rid)),gone:!document.querySelector('.r800hk[data-resp="'+rid+'"]')}),rid);A(o.st==='handled'&&o.gone,'対応済みにすると未対応から消える');
  await pg.close();
  // 5) 回答一覧・掘り起こしに見本が残らない
  for(const rt of ['#/responses','#/dig']){pg=await open(rt,2500);await sleep(14000);const s=await pg.evaluate(()=>/サンプル/.test(document.getElementById('app').innerText));A(!s,rt+' を直接開いても見本が残らない');await pg.close()}
  // 6) 電話の約束順・ホームの「止まっている反響」
  pg=await open('#/hankyo',0);await sleep(9000);
  o=await pg.evaluate(()=>({note:(document.querySelector('.r800hkdue')||{}).innerText||'',c:[].slice.call(document.querySelectorAll('.r800hk')).slice(0,3).map(c=>(c.querySelector('.r800hkd')||{}).className||'none')}));
  const lateNight=new Date(Date.now()+9*36e5).getUTCHours()>=21; /* 21時以降は「今日の夜の約束」も過ぎた扱いになる */
  if(lateNight){A(/時間を過ぎた人 2名/.test(o.note),'電話の約束の件数が出る ['+o.note+']');A(/late/.test(o.c[0])&&/late/.test(o.c[1])&&o.c[2]==='none','並び: 過ぎた約束 → 約束なし (21時以降)')}
  else{A(/時間を過ぎた人 1名/.test(o.note)&&/今日 1名/.test(o.note),'電話の約束の件数が出る ['+o.note+']');A(/late/.test(o.c[0])&&/today/.test(o.c[1])&&o.c[2]==='none','並び: 過ぎた約束 → 今日の約束 → 約束なし')}
  await pg.evaluate(()=>{location.hash='#/'});await sleep(4000);
  o=await pg.evaluate(()=>(document.querySelector('.r800stuck')||{}).innerText||'');
  A(/電話の約束を過ぎた反響 \d+件/.test(o)&&/対応中のまま2日以上/.test(o),'ホームに止まっている反響が出る');
  await pg.evaluate(()=>document.querySelector('.r800stuck').click());await sleep(1500);
  A(await pg.evaluate(()=>location.hash==='#/hankyo'),'押すと反響一覧へ');
  await pg.close();
  // 7) 再登録した送信済みの人が「まだ送っていない」に出て、もう一度送ると記録されて消える対象になる
  pg=await open('#/list',0);await sleep(7000);
  await pg.evaluate(()=>{window.__navs=[];r615NavigateSms_=function(h){window.__navs.push(h)};try{Object.defineProperty(document,'hidden',{configurable:true,get:function(){return !!window.__hid}});Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return window.__hid?'hidden':'visible'}})}catch(e){};window.__hide=function(v){window.__hid=v;document.dispatchEvent(new Event('visibilitychange'))};r800View('unsent')});await sleep(2500);
  o=await pg.evaluate(()=>{var c=document.querySelector('#app article[data-anchor="app:A199001"]');return {inList:!!c,tag:c?/再登録（前回の送信より後に応募）/.test(c.innerText):false}});
  A(o.inList&&o.tag,'再登録の人が「まだ送っていない」に出て、札が付く');
  await pg.evaluate(()=>document.querySelector('#app article[data-anchor="app:A199001"] button[onclick*="openSmsDirect615("]').click());await sleep(6000);
  await pg.evaluate(()=>{var a=document.querySelector('#app article[data-anchor="app:A199001"] .r614main a[href^="sms:"]');if(a&&!window.__navs.length){a.addEventListener('click',function(e){e.preventDefault()});a.click()}});await sleep(1200);
  o=await pg.evaluate(()=>({navs:window.__navs.length,modal:/もう一度送りますか/.test(document.body.innerText)}));
  A(!o.modal,'再登録の人には「もう一度送りますか」を出さない');
  { // 送信済みの人 (再登録ではない) にも確認を出さず、送ったら記録する
    const sid=await pg.evaluate(()=>{var a=window._r616Roster.items.filter(function(a){return a.sms_sent&&!a.is_test&&!window.r800.isRe(a)&&!window.r800.holdLeft(a)&&a.id!=='A199001'})[0];if(!applicants.find(function(x){return x.id===a.id}))applicants.push(a);window.__navs2=window.__navs.length;try{openSmsDirect615(a.id)}catch(e){}return a.id});
    await sleep(6500);
    const so=await pg.evaluate(()=>({modal:/もう一度送りますか/.test(document.body.innerText),navs:window.__navs.length-window.__navs2}));
    A(!so.modal,'送信済みの人にもう一度送るとき、確認を出さない');
  }
  await pg.evaluate(()=>__hide(true));await sleep(300);await pg.evaluate(()=>__hide(false));await sleep(1200);
  o=await pg.evaluate(()=>(document.getElementById('r659Bar')||{}).innerText||'');A(/送信済みにします/.test(o),'戻ると記録の帯が出る ['+o.replace(/\n/g,' ')+']');
  await pg.evaluate(()=>{var y=document.querySelector('#r659Bar .r659yes');if(y)y.click()});await sleep(1500);
  o=await pg.evaluate(()=>({server:window.__sentReqs.filter(r=>r.applicant_id==='A199001').length,isRe:window.r800.isRe(r6161FindApplicant_('A199001'))}));
  A(o.server===1&&!o.isRe,'記録され、再登録の対象から外れる (サーバーへ'+o.server+'回)');
  await pg.close();
  // 8) Gmailの予約送信
  pg=await open('#/mail',0);await sleep(8000);
  A(await pg.evaluate(()=>!!document.getElementById('r800sc')&&MF.timing==='now'),'Gmail画面に「送るタイミング」が出て、初期は「今すぐ」');
  await pg.evaluate(()=>{r800Sched('sched');r800SchedAt('2020-01-01T09:00')});await sleep(900);
  o=await pg.evaluate(()=>({inv:window._d2SchedInvalid,btn:document.getElementById('r616MailSendBtn').textContent}));A(o.inv&&/日時を確認/.test(o.btn),'過ぎた日時では送れない ['+o.btn+']');
  const when=await pg.evaluate(()=>{var t=new Date(Date.now()+864e5);t.setHours(9,0,0,0);var f=function(n){return (n<10?'0':'')+n};var v=t.getFullYear()+'-'+f(t.getMonth()+1)+'-'+f(t.getDate())+'T09:00';r800SchedAt(v);return {v:v,iso:t.toISOString()}});
  await pg.evaluate(()=>checkMailTargets());await sleep(3500);
  o=await pg.evaluate(()=>document.getElementById('r616MailSendBtn').textContent);A(/^予約する（/.test(o),'ボタンが「予約する（日時）」になる ['+o+']');
  await pg.evaluate(()=>document.getElementById('r616MailSendBtn').click());await sleep(3000);
  o=await pg.evaluate(()=>[].slice.call(document.querySelectorAll('dialog[open],#modal')).map(x=>x.innerText).join(' '));A(/予約日時: \d+\/\d+（.）9:00 以降/.test(o),'確認画面に予約日時が読みやすく出る');
  await pg.evaluate(()=>{var b=[].slice.call(document.querySelectorAll('dialog[open] button,#modal button')).find(b=>/この内容で送信/.test(b.textContent));if(b)b.click()});await sleep(6000);
  o=await pg.evaluate(()=>({req:(window.__mailReqs||[]).filter(r=>r.action==='mailCreateDelivery').map(r=>r.scheduled_at),timing:MF.timing,card:document.getElementById('r800sc').innerText}));
  A(o.req.length===1&&o.req[0]===when.iso,'サーバーへ、時差のあいまいさが無い形で予約日時が届く ['+o.req.join(',')+']');
  A(o.timing==='now'&&/この端末から予約した配信/.test(o.card),'予約後は「今すぐ」に戻り、予約の控えが出る');
  await pg.close();
  // 9) 反響から10日間は配信しない / ピックアップは直近1か月多め / Gmailは古い応募から
  pg=await open('#/list',0);await sleep(9000);
  await pg.evaluate(()=>{window.__navs=[];r615NavigateSms_=function(h){window.__navs.push(h)}});
  o=await pg.evaluate(()=>{var now=Date.now(),hit=null,old=null;(state.responses||[]).forEach(function(r){var t=Date.parse(r.at),a=r6161FindApplicant_(r.applicant_id);if(!a)return;if(now-t<9*864e5&&!hit)hit=a;if(now-t>12*864e5&&!old)old=a});
    var pk=window.r800.pickToday()||{sms:[]};var held=pk.sms.filter(function(id){return window.r800.holdLeft(r6161FindApplicant_(id))>0}).length;
    return {hit:hit&&hit.id,left:hit?window.r800.holdLeft(hit):-1,oldLeft:old?window.r800.holdLeft(old):'(該当なし)',held:held,n:pk.sms.length,recent:pk.recent}});
  A(o.hit&&o.left>0&&o.left<=10,'反響から10日以内の人は「お休み」と判定 (あと'+o.left+'日)');
  A(o.oldLeft===0||o.oldLeft==='(該当なし)','10日を過ぎた人は送れる ['+o.oldLeft+']');
  A(o.n>0&&o.held===0,'今日のピックアップに、お休み中の人が入らない ('+o.n+'人中'+o.held+'人)');
  A(typeof o.recent==='number'&&o.recent>=Math.min(o.n,1),'ピックアップは直近1か月の応募を先に入れる ('+o.n+'人中'+o.recent+'人)');
  await pg.evaluate(id=>{try{openSmsDirect615(id)}catch(e){}},o.hit);await sleep(5000);
  A(await pg.evaluate(()=>window.__navs.length===0),'お休み中の人は、初回SMSを押しても開かない');
  const mw=await pg.evaluate(()=>{var w=window.r800.mailWindow();var days={};window._r616Roster.items.forEach(function(a){if(a.is_test||['京都府','奈良県'].indexOf(a.prefecture)<0||!a.has_fs_history||a.mail_optout===true)return;var d=new Date(Date.parse(a.applied_at)+9*36e5).toISOString().slice(0,10);days[d]=1});var ds=Object.keys(days).sort();return {w:w,oldest:ds[0]}});
  A(mw.w&&mw.w.from===mw.oldest&&mw.w.from<=mw.w.to,'今日のGmailは、いちばん古い応募日から始まる ['+(mw.w&&mw.w.from)+' 〜 '+(mw.w&&mw.w.to)+']');
  A(await pg.evaluate(()=>MF.includeRespInProgress===false),'Gmailは、回答に対応中の人を外す設定');
  { // Gmail: 反響から10日以内の人を宛先から外す・作れたら「送った」と覚える
    const g=await pg.evaluate(hit=>{var ex=window.r800MailExclude();var w=window.r800.mailWindow();window.__mailReqs=[];
      return postJson_({action:'mailPreviewTargets',filter:{applied_from:w.from,applied_to:w.to}}).then(function(){return postJson_({action:'mailCreateDelivery',subject:'x',filter:{applied_from:w.from,applied_to:w.to}})}).then(function(){var rq=window.__mailReqs;var st=JSON.parse(localStorage.getItem('r800mail3'));return {ex:ex.length,hasHit:ex.indexOf(hit)>=0,prev:(rq[0].exclude_ids||[]).length,made:(rq[1].exclude_ids||[]).indexOf(hit)>=0,sent:st.sent}})},o.hit);
    A(g.ex>0&&g.hasHit,'Gmailで外す人に、反響から10日以内の人が入る ('+g.ex+'人)');
    A(g.prev===g.ex&&g.made,'対象の確認と配信の作成の両方で、同じ人を外して送る');
    A(g.sent===true,'配信を作れたら、今日の分は送ったと覚える (次は続きから)');
  }
  await pg.close();
  console.log(res.join('\n'));await br.close();srv.close();process.exit(res.some(x=>!/^OK/.test(x))?1:0);
})();
