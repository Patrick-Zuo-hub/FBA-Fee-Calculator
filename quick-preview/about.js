;(() => {
 const releases=__APP_RELEASES__, rates=__RATE_RELEASE__;
 const dialog=$('aboutApp');
 function add(parent,tag,text){
   const node=document.createElement(tag);
   if(text)node.textContent=text;
   parent.append(node);
   return node;
 }
 $('appNumber').textContent='v'+releases[0].version;
 $('rateNumber').textContent=rates.version;
 $('rateDate').textContent=rates.updated;
 for(const [market,dates] of rates.coverage){
   add($('rateInfo'),'b',market);
   add($('rateInfo'),'p',dates);
 }
 for(const release of releases){
   const entry=add($('releaseList'),'article');
   add(entry,'b','v'+release.version+' · '+release.date);
   add(entry,'h3',release.title);
   const list=add(entry,'ul');
   for(const change of release.changes)add(list,'li',change);
 }
 const panes={showInfo:'infoPane',logTab:'releaseList',showShare:'sharePane'};
 function show(tab){
   for(const [id,pane] of Object.entries(panes)){
     $(id).setAttribute('aria-pressed',id===tab);
     $(pane).hidden=id!==tab;
   }
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 for(const tab in panes)$(tab).onclick=()=>show(tab);
 $('appMenu').onclick=()=>show('showInfo');
 $('showLog').onclick=()=>show('logTab');
 $('shareShortcut').onclick=()=>show('showShare');
 $('closeApp').onclick=()=>dialog.close();
 const url=$('appUrl').value,result=$('shareResult');
 $('copyLink').onclick=async()=>{
   try{
     await navigator.clipboard.writeText(url);
     result.textContent='已复制安装链接';
   }catch{
     $('appUrl').select();
     result.textContent='请手动复制上方网址';
   }
 };
 $('shareLink').hidden=!navigator.share;
 $('shareLink').onclick=async()=>{
   try{await navigator.share({title:'全球配送费',url})}
   catch(e){if(e.name!=='AbortError')result.textContent='分享未成功，请复制链接。'}
 };
 const sync=()=>$('cacheLabel').textContent=$('offlineState').textContent||'预览模式';
 new MutationObserver(sync).observe($('offlineState'),{childList:true});
 sync();
})();
