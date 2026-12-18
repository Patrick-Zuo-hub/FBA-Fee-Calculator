'use strict';
const $=id=>document.getElementById(id), form=$('calc'), field=name=>form.elements.namedItem(name);
$('legacyLinks').hidden=location.protocol==='file:'||['8174','8175'].includes(location.port);
const dims=['length','width','height'], pack=[...dims,'weight'];
const numeric=pack.map(field);
const scale={cm:1,in:2.54,kg:1,lb:0.45359237,oz:0.028349523125};
const valid=s=>/^(?:\d+\.?\d*|\.\d+)$/.test(s)&&Number.isFinite(+s)&&+s>0;
const set=(id,val)=>$(id).textContent=val;
const mini=$('mini'), vv=window.visualViewport;
function position(){
  if(vv) mini.style.top=(vv.offsetTop+vv.height-mini.offsetHeight-6)+'px';
}
vv?.addEventListener('resize',position);
vv?.addEventListener('scroll',position);
numeric.forEach((el,i)=>{
  el.inputMode='decimal';
  el.placeholder='—';
  el.enterKeyHint=i<3?'next':'done';
  el.onfocus=()=>{el.select();mini.classList.add('active');position()};
  el.onblur=()=>mini.classList.remove('active');
  el.onkeydown=e=>{
    if(e.key!=='Enter')return;
    e.preventDefault();
    if(i<3&&!numeric[i+1].readOnly) numeric[i+1].focus();else el.blur();
  };
  el.onpaste=e=>{
    const raw=e.clipboardData.getData('text');
    if((raw.match(/\d+(?:\.\d+)?/g)||[]).length>=4){
      e.preventDefault();el.blur();
      if(!parse(raw))openPaste(raw);
    }
  };
});
form.querySelectorAll('button').forEach(b=>b.type='button');
form.querySelectorAll('[data-name] button').forEach(b=>b.onclick=()=>{
  const key=b.parentElement.dataset.name, old=field(key).value;
  if(b.value===old)return;
  if(['dimensionUnit','weightUnit'].includes(key)){
    for(const name of key==='weightUnit'?['weight']:dims){
      const el=field(name);
      if(valid(el.value))el.value=String(+(+el.value*scale[old]/scale[b.value]).toFixed(9));
    }
  }
  if(key==='filter'&&b.value==='all'){
    current=field('market').value='US';opened='';$('detail').hidden=true;
  }
  if(key==='sippMode'&&b.value!=='compare')policy.certified=b.value==='on';
  field(key).value=b.value;
  update();
});
form.oninput=update;
form.onsubmit=e=>e.preventDefault();
$('clearBtn').onclick=()=>{pack.forEach(n=>field(n).value='');update();field('length').focus()};
const area=document.querySelector('textarea');
function openPaste(raw){
  area.value=raw;set('error','');$('pasteDialog').showModal();area.focus();
}
$('pasteBtn').onclick=()=>openPaste('');
function parse(raw){
  const match=raw.normalize('NFKC').trim().toLowerCase().match(/^([\d.]+)[\s×x*,]+([\d.]+)[\s×x*,]+([\d.]+)\s*(cm|in|厘米|英寸)?[\s,×x*]+([\d.]+)\s*(kg|g|lb|oz|克|千克|公斤)?$/);
  if(!match)return false;
  let [,l,w,h,d,m,u]=match;
  if(![l,w,h,m].every(valid))return false;
  if(d)field('dimensionUnit').value=({厘米:'cm',英寸:'in'})[d]||d;
  if(u)field('weightUnit').value=['lb','oz'].includes(u)?u:'kg';
  if(u==='g'||u==='克')m=+m/1000;
  [l,w,h,m].forEach((v,i)=>field(pack[i]).value=v);
  update();return true;
}
$('apply').onclick=()=>{if(parse(area.value))$('pasteDialog').close();else set('error','未识别，请检查四个数值及单位')};
const ids=Object.keys(countries);
let prefs=Object.fromEntries(ids.map(id=>[id,initialSite(id)])),current='US',opened='',quotes={},ruleId='';
const scenarios={};
const both=['MCF','MCS'], isPeak=()=>field('version').value==='peak';
const cash=q=>Number.isFinite(q?.total)?q.total.toFixed(2):q?.error||'—';
const rounded=n=>Number(n.toFixed(3));
function rowFor(id){
 const b=document.createElement('button');b.type='button';b.id='row'+id;
 b.className='line'+(both.includes(id)?' partner':'');
 b.innerHTML='<span>'+flags[ids.indexOf(id)]+' '+countries[id]+'</span><span></span><span class="billweight"></span><span><small></small> <strong></strong></span><i>›</i>';
 b.onclick=()=>choose(id);
 $('rows').append(b);
 $('guideSite').add(new Option(countries[id],id));
}
function choose(id,scroll=false){
 current=field('market').value=id;
 opened=opened===id&&!scroll?'':id;
 const panel=$('detail');
 panel.hidden=!opened;
 if(opened){
   $('row'+id).after(panel);
   buildParams(id);
 }
 update();
 if(scroll)$('row'+id).scrollIntoView({block:'center'});
}
function buildParams(id){
 const s=prefs[id],root=$('params');
 root.replaceChildren();
 const add=(key,label,options)=>{
  const wrap=document.createElement('label');
  const el=document.createElement(options?'select':'input');
  el.dataset.opt=key;
  if(options){
    for(const [value,title] of Object.entries(options))el.add(new Option(title,value));
    el.value=s[key];
  }else if(key==='price'||key==='discount'){
    el.inputMode='decimal';el.value=s[key]??'';el.onfocus=()=>el.select();
  }else{el.type='checkbox';el.checked=!!s[key]}
  el.oninput=()=>{s[key]=el.type==='checkbox'?el.checked:el.value};
  wrap.append(label,el);root.append(wrap);
 };
 if(hasPrice(id)){
  const wrap=document.createElement('label'),input=document.createElement('input');
  input.inputMode='decimal';input.dataset.opt='price';input.value=resolved(id).price;
  input.onfocus=()=>input.select();
  const reset=document.createElement('button');
  reset.type='button';reset.className='follow';reset.textContent='恢复全局售价';
  reset.hidden=s.priceOverride==null;
  input.oninput=()=>{s.priceOverride=input.value;reset.hidden=false};
  reset.onclick=()=>{delete s.priceOverride;refreshParams()};
  wrap.append((id==='MX'||europe[id]?'含税售价 ':'售价 ')+currencyOf(id),input);
  root.append(wrap,reset);
 }
 if(id==='US'||id==='MX')add('category','类目',Object.fromEntries(Object.entries(naRates.categories[id]).map(([k,v])=>[k,v.short])));
 if(id==='AU')add('category','类目',{home:'家居',pet:'宠物',sports:'运动',grocery:'食品',other:'其他'});
 if(id==='WFS')add('apparel','服饰');
 if(id==='WFS'||europe[id])add('hazmat','危险品');
 if(id==='US'||id==='CA'||europe[id])add('fuel','燃油费');
 if(id==='US'&&!isPeak())add('excluded','排除低价优惠');
 if(supportsSipp(id)){
  const wrap=document.createElement('label'),select=document.createElement('select');
  select.dataset.opt='sipp';
  select.add(new Option('跟随全局','follow'));
  select.add(new Option('未认证','off'));select.add(new Option('已认证','on'));
  select.value=s.sippOverride==null?'follow':s.sippOverride?'on':'off';
  select.oninput=()=>{if(select.value==='follow')delete s.sippOverride;else s.sippOverride=select.value==='on'};
  wrap.append('SIPP',select);root.append(wrap);
 }
 if(id==='CA'&&!isPeak())add('discount','认证后填折扣 CAD');
 if(id==='MCF'){
   add('battery','含锂电池');add('remote','偏远地区');
   if(!isPeak())add('wrap','Bulky 需包装服务');
 }
 if(id==='MCS')add('multiBox','多箱商品');
 if(europe[id]){
   add('selected','指定类目');add('low','符合时用低价费率');add('wrap','适用大件包装费');
   if(id==='DE')add('cep','已加入 CEP');
   if(id==='IE')add('promo','促销费率');
 }
}
function period(id){
 if(['US','CA','MCF'].includes(id))return isPeak()?'2026 旺季':'2027 淡季';
 if(europe[id])return '2027 本地';
 return id==='AU'?'不含 GST':'常规';
}
function detail(id,q){
 set('detailTitle',countries[id]+' · '+period(id));
 const root=$('facts');root.replaceChildren();
 const info=text=>{const div=document.createElement('div');div.textContent=text;root.append(div)};
 if(supportsSipp(id)){
  const side=resolved(id).sipp?'已认证':'未认证';
  const {off,on,saving}=scenarios[id];
  if(off){
   const line=document.createElement('div');line.id='scenarioDetail';
   line.textContent='未认证 '+cash(off)+'　已认证 '+cash(on)+(saving==null?'':'　节省 '+saving.toFixed(2))+' '+currencyOf(id);
   root.append(line);
   if(on.error&&on.note&&on!==q)info(on.note);
  }
  info('当前明细 · '+side+(prefs[id].sippOverride==null?'（跟随全局）':'（单独设置）'));
 }
 if(q.weight!=null)info('体积重 '+rounded(q.vol)+' '+q.unit+'　计费重 '+rounded(q.weight)+' '+q.unit);
 for(const [name,amount] of q.lines||[]){
  if(!amount)continue;
  const div=document.createElement('div');div.className='row';
  const value=document.createElement('b');value.textContent=amount.toFixed(2)+' '+currencyOf(id);
  div.append(name,value);root.append(div);
 }
 if(q.note)info(q.note);
 if(!q.lines&&!q.note)info(q.error||'请填写有效的包装参数');
}
function update(){
 const data=Object.fromEntries(new FormData(form)),fast=data.speed==='fast',peak=isPeak();
 const compareSipp=data.sippMode==='compare';
 $('listing').classList.toggle('compare',compareSipp);
 document.querySelector('.headings').hidden=compareSipp;
 document.querySelector('.compareHead').hidden=!compareSipp;
 $('scenarioHint').hidden=!compareSipp;
 set('scenarioHint','同一售价下分别试算。明细沿用'+(policy.certified?'已认证':'未认证')+'或单站设置。加拿大 2027 需填折扣。');
 const count=ids.filter(independent).length;
 $('exceptions').hidden=count===0;
 set('overrideCount',count+' 个站点单独设置');
 set('priceMode',presetNames[policy.mode]+' · 美国 $'+(valid(resolved('US').price)?resolved('US').price:'—')+(prefs.US.priceOverride!=null?'（单独）':'')+' ›');
 const p=pack.every(k=>valid(data[k]))?shipment(data):null;
 set('wu',data.weightUnit);
 set('dates',peak?'2026/10/15 – 2027/01/14':'2027/01/15 起');
 document.querySelectorAll('[data-name] button').forEach(b=>b.setAttribute('aria-pressed',b.value===data[b.parentElement.dataset.name]));
 for(const id of ids){
  const result=scenarios[id]=scenario(id,p,peak,fast,compareSipp);
  const q=result.active;
  const row=$('row'+id),prev=quotes[id];
  row.hidden=data.filter==='ship'?!both.includes(id):data.filter==='eu'?!europe[id]:false;
  row.setAttribute('aria-expanded',id===opened);
  row.classList.remove('changed');
  if(prev?.label&&q.label&&prev.label!==q.label){
    row.classList.add('shift');clearTimeout(row.expiry);
    row.expiry=setTimeout(()=>row.classList.remove('shift'),3000);
  }else if(!q.label)row.classList.remove('shift');
  if(Number.isFinite(prev?.total)&&Number.isFinite(q.total)&&q.total<prev.total){void row.offsetWidth;row.classList.add('changed')}
  const [site,left,right,last]=row.children;
  site.textContent=flags[ids.indexOf(id)]+' '+countries[id];
  if(independent(id)){
    const badge=document.createElement('em');badge.textContent='单独';site.append(badge);
  }
  last.classList.remove('gain','loss');
  if(compareSipp){
   const currency=document.createElement('small');currency.textContent=currencyOf(id);site.append(currency);
   left.textContent=cash(result.off||q);
   right.textContent=result.on?cash(result.on):'不适用';
   const n=result.saving;
   last.textContent=n==null?'—':n.toFixed(2);
   if(n)last.classList.add(n>0?'gain':'loss');
  }else{
   left.textContent=q.label||'—';
   right.textContent=q.weight!=null?rounded(q.weight)+' '+q.unit:'—';
   const currency=document.createElement('small'),amount=document.createElement('strong');
   currency.textContent=currencyOf(id);amount.textContent=cash(q);
   last.replaceChildren(currency,' ',amount);
  }
  quotes[id]=q;
 }
 if($('row'+current).hidden){
   opened='';$('detail').hidden=true;
   current=field('market').value=ids.find(id=>!$('row'+id).hidden);
 }
 const q=quotes[current];
 showDesign(current==='US'&&!peak?q.na:null);
 selectedKey=q.na?.tier.key;
 if(opened)detail(current,q);
 const diff=cents(quotes.MCF.total-quotes.MCS.total);
 const message=Number.isFinite(diff)?diff===0?'两渠道同价':(diff>0?'MCS':'MCF')+' 每件少 $'+Math.abs(diff).toFixed(2):p?'点开渠道查看适用条件':'输入尺寸和重量即可比较';
 set('difference',prefs.MCF.remote?'MCF 为偏远地址，MCS 请核对目的地后比价':message);
 for(const id of both){
   set('sum'+id,id+'  '+(Number.isFinite(quotes[id].total)?'$':'')+cash(quotes[id]));
   set('time'+id,(fast?'2':id==='MCF'?'3':'3–5')+' 工作日 ›');
 }
 const compare=data.filter==='ship';
 $('speedRow').hidden=$('comparison').hidden=!compare;
 $('primaryQuote').hidden=compare;
 const name=countries[current]+(both.includes(current)||current==='WFS'?'':' FBA');
 const amount=(Number.isFinite(q.total)?(currencyOf(current)==='USD'?'$':currencyOf(current)+' '):'')+cash(q);
 set('primaryName',name+' · '+(supportsSipp(current)?(resolved(current).sipp?'已认证':'未认证'):'单件配送费'));
 set('primaryAmount',amount);
 set('primaryTier',q.label?[q.label,q.weight!=null?rounded(q.weight)+' '+q.unit:''].filter(Boolean).join(' · '):p?'查看费用明细 ›':'请输入尺寸和重量');
 const pair=scenarios[current];
 if(compareSipp&&pair.off){
  const unit=currencyOf(current),n=pair.saving;
  set('primaryName',name+' · '+unit);
  set('primaryTier','未认证 '+cash(pair.off)+' → 已认证 '+cash(pair.on));
  set('primaryAmount',n==null?(p?'待核价':'—'):(n<0?'多付 ':'省 ')+Math.abs(n).toFixed(2));
 }
 mini.querySelector('b').textContent=compare?both.map(id=>id+' '+cash(quotes[id])).join('  ·  '):compareSipp&&pair.off?name+' '+currencyOf(current)+'  '+cash(pair.off)+' → '+cash(pair.on):name+'  '+amount;
 $('save').disabled=!p;set('save','保存测算');
}
setupPricing();
ids.forEach(rowFor);
$('primaryQuote').onclick=()=>choose(current,true);
for(const [title,group] of [
 ['Amazon 北美',['US','CA','MX']],
 ['Amazon 欧洲及英国',Object.keys(europe)],
 ['其他站点',['AU','WFS']],
 ['一件代发',['MCF','MCS']]
]){
 const heading=document.createElement('h3'),list=document.createElement('div');
 heading.textContent=title;
 for(const id of group){
   const b=document.createElement('button');
   b.textContent=flags[ids.indexOf(id)]+' '+(id==='WFS'?'WFS':both.includes(id)?id:countries[id]);
   b.onclick=()=>{$('library').close();openGuide(0,id)};
   list.append(b);
 }
 $('librarySites').append(heading,list);
}
$('guideBtn').onclick=()=>{$('library').showModal();$('library').scrollTop=0};
$('closeLibrary').onclick=()=>$('library').close();
$('comparison').innerHTML='<div class="row">'+both.map(id=>'<button type="button" id="jump'+id+'"><b id="sum'+id+'"></b><span id="time'+id+'"></span></button>').join('')+'</div><small id="difference"></small>';
for(const id of both)$('jump'+id).onclick=()=>{if(field('filter').value==='eu')field('filter').value='all';choose(id,true)};
field('version').oninput=()=>{if(opened)buildParams(opened)};
$('rules').onclick=()=>openGuide();
$('guideSite').onchange=()=>{ruleId=$('guideSite').value;openGuide()};
const key='global-quotes-1', maxSaved=30;
let records=[],editing=null,temporary=false;
function readRecords(){
 if(temporary)return;
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(saved))throw Error('Invalid history');
  records=saved.slice(0,maxSaved);
 }catch{temporary=true}
}
function description(r){
 const d=r.data;
 return dims.map(k=>d[k]).join(' × ')+' '+d.dimensionUnit+' · '+d.weight+' '+d.weightUnit;
}
function editNote(r=null){
 editing=r;
 if(!r)readRecords();
 set('noteTitle',r?'编辑备注':'保存测算');
 set('noteSummary',r?description(r)+' · '+r.label:countries[current]+' · '+description({data:Object.fromEntries(new FormData(form))}));
 set('limitHint',temporary?'当前只能暂存，刷新后新增内容会丢失':!r&&records.length>=maxSaved?'已满 30 条，保存后将替换最早一条。':'');
 $('noteText').value=r?.note||'';
 $('noteDialog').showModal();
}
$('save').onclick=()=>editNote();
$('cancelNote').onclick=()=>$('noteDialog').close();
$('noteForm').onsubmit=e=>{
 e.preventDefault();
 const note=$('noteText').value.trim();
 if(editing)editing.note=note;
 else{
  readRecords();
  const data=Object.fromEntries(new FormData(form));
  const record={data,policy:{...policy,prices:{...policy.prices}},prefs:JSON.parse(JSON.stringify(prefs)),label:current+' '+currencyOf(current)+' '+(data.sippMode==='compare'&&scenarios[current].off?cash(scenarios[current].off)+' → '+cash(scenarios[current].on):cash(quotes[current])),note,savedAt:Date.now()};
  records=[record,...records].slice(0,maxSaved);
 }
 if(!temporary)try{localStorage.setItem(key,JSON.stringify(records))}catch{temporary=true}
 $('noteDialog').close();
 if(editing)renderHistory();
 set('save',temporary?'已暂存至本页':'已保存至本机 ✓');
};
function renderHistory(){
 const normalize=s=>s.toLowerCase().replace(/\s/g,'').replace(/[×*]/g,'x');
 const search=normalize($('findRecord').value);
 const list=$('records');
 list.replaceChildren();
 for(const r of records){
  const d=r.data;
  const date=r.savedAt?new Date(r.savedAt).toLocaleString('zh-CN',{hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
  const summary=description(r),name=r.note||countries[d.market]||d.market;
  if(!normalize([name,countries[d.market],summary,r.label,date].join(' ')).includes(search))continue;
  const row=document.createElement('div'),b=document.createElement('button'),edit=document.createElement('button');
  row.className='entry';b.className='recall';edit.className='editNote';
  for(const text of [name,summary,[r.label,date].filter(Boolean).join(' · ')]){
    const line=document.createElement(b.childElementCount?'small':'b');
    line.textContent=text;b.append(line);
  }
  edit.textContent=r.note?'改备注':'加备注';
  edit.onclick=()=>editNote(r);
  b.onclick=()=>{
   prefs=JSON.parse(JSON.stringify(r.prefs));
   policy=r.policy?JSON.parse(JSON.stringify(r.policy)):newPolicy();
   field('sippMode').value=d.sippMode||'off';
   if(!r.policy)for(const id of ids){
    const s=prefs[id];
    if(hasPrice(id)&&s.price!==initialSite(id).price)s.priceOverride=s.price;
    if(supportsSipp(id)&&s.sipp)s.sippOverride=true;
   }
   for(const k of [...pack,'dimensionUnit','weightUnit','speed','version','filter'])field(k).value=d[k];
   $('historyDialog').close();choose(d.market,true);
  };
  row.append(b,edit);list.append(row);
 }
 if(!list.childElementCount){
  const p=document.createElement('p');p.textContent=records.length?'没有匹配的测算':'还没有保存的测算';list.append(p);
 }
}
$('findRecord').oninput=renderHistory;
$('historyBtn').onclick=()=>{
 readRecords();$('findRecord').value='';renderHistory();$('historyDialog').showModal();$('historyDialog').scrollTop=0;
};
update();
