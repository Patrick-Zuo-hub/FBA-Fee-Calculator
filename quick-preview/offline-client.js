(() => {
 const state=$('offlineState'),notice=$('releaseNotice'),apply=$('applyRelease');
 const worker=navigator.serviceWorker;
 const homeCache='global-fees-home-';
 const draftKey='fees-reload-draft';
 let registration,refreshing=false,hasCache=false,changed=false,lastCheck=0;
 function status(){
   state.textContent=hasCache
    ? navigator.onLine?'✓ 离线可用':'离线中 · 使用已下载的费率'
    : navigator.onLine?'正在准备离线数据…':'离线数据尚未就绪';
   $('legacyLinks').hidden=!navigator.onLine;
 }
 try{
   const draft=JSON.parse(sessionStorage.getItem(draftKey));
   sessionStorage.removeItem(draftKey);
   if(draft && Date.now()-draft.time<120000){
     prefs=draft.prefs;policy=draft.policy;
     for(const k of [...pack,'dimensionUnit','weightUnit','speed','version','filter','sippMode'])field(k).value=draft.data[k];
     current=field('market').value=draft.data.market;
     if(draft.opened)choose(current);else update();
   }
 }catch{}
 if(!worker||!window.caches){state.textContent='当前浏览器无法启用离线使用';return}
 async function ready(){
   const names=await caches.keys();
   hasCache=(await Promise.all(names.filter(n=>n.startsWith(homeCache)).map(async n=>
     (await caches.open(n)).match('/',{ignoreVary:true})))).some(Boolean);
   status();
 }
 function promptUpdate(){
   if(changed || (registration?.waiting && worker.controller))notice.hidden=false;
 }
 async function check(force=false){
   if(!navigator.onLine || !registration || document.hidden)return;
   if(!force && Date.now()-lastCheck<60000)return;
   lastCheck=Date.now();
   try{await registration.update();promptUpdate()}catch{}
 }
 function reload(){
   try{
     const data=Object.fromEntries(new FormData(form));
     sessionStorage.setItem(draftKey,JSON.stringify({time:Date.now(),prefs,policy,data,opened}));
   }catch{}
   location.reload();
 }
 let controlled=!!worker.controller;
 worker.addEventListener('controllerchange',()=>{
   if(refreshing){reload();return}
   if(controlled){changed=true;promptUpdate()}
   controlled=true;
   ready().catch(()=>{});
 });
 apply.onclick=()=>{
   const next=registration?.waiting;
   if(!next){reload();return}
   refreshing=true;apply.disabled=true;
   next.postMessage('APPLY_UPDATE');
   setTimeout(()=>{apply.disabled=false;refreshing=false;apply.textContent='重试更新'},8000);
 };
 function watch(){
   const next=registration.installing;
   if(next)next.addEventListener('statechange',()=>{
     if(next.state==='installed' && worker.controller)notice.hidden=false;
     if(next.state==='redundant'&&!hasCache)state.textContent='离线保存失败，请联网刷新';
   });
   promptUpdate();
 }
 async function start(){
   status();
   try{
     registration=await worker.getRegistration('/');
     if(!registration)registration=await worker.register('/sw.js',{updateViaCache:'none'});
     registration.addEventListener('updatefound',watch);
     watch();
     if(registration.active)await ready();
     worker.ready.then(ready).catch(()=>{});
     if(!hasCache&&!registration.installing&&!registration.waiting)check(true);
     else check();
   }catch{state.textContent='离线保存失败，请联网刷新'}
 }
 window.addEventListener('offline',status);
 window.addEventListener('online',()=>{status();if(registration)check(true);else start()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){check();promptUpdate()}});
 setInterval(()=>check(),30*60*1000);
 start();
})();
