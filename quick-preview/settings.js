// Price groups are shared within a currency and channel. No FX conversion.
const groups=[
 ['US','美国 Amazon','19.99','9.99'],
 ['MX','墨西哥 Amazon','499','149'],
 ['UK','英国','29.99','14.99'],
 ['EUR','欧元区 · 7 站','29.99','14.99'],
 ['SE','瑞典','249','149'],
 ['PL','波兰','99','59'],
 ['AU','澳洲','29.99','12.99'],
 ['WFS','美国 Walmart','19.99','9.99']
];
const presetNames={standard:'标准档',low:'低价档',custom:'自定义'};
const preset=mode=>Object.fromEntries(groups.map(([k,,standard,low])=>[k,mode==='low'?low:standard]));
const priceGroup=id=>currencyOf(id)==='EUR'?'EUR':id;
const hasPrice=id=>!['CA','MCF','MCS'].includes(id);
const supportsSipp=id=>!['AU','MCS','WFS'].includes(id);
const newPolicy=()=>({mode:'standard',prices:preset('standard'),certified:false});
let policy=newPolicy(),draftMode,customDraft;
function resolved(id){
 const s=prefs[id];
 return {...s,price:s.priceOverride??policy.prices[priceGroup(id)],sipp:supportsSipp(id)&&(s.sippOverride??policy.certified)};
}
function resetOverrides(s){
 delete s.priceOverride;
 delete s.sippOverride;
}
const independent=id=>prefs[id].priceOverride!=null||prefs[id].sippOverride!=null;
function refreshParams(){
 if(opened)buildParams(opened);
 update();
}
function showPriceMode(mode,fill=true){
 draftMode=mode;
 const prices=mode==='custom'?customDraft:preset(mode);
 for(const b of document.querySelectorAll('#priceTabs button'))b.setAttribute('aria-pressed',b.value===mode);
 if(fill)for(const [key] of groups){$('group'+key).setCustomValidity('');$('group'+key).value=prices[key]}
 set('priceInfo',mode==='low'?'低价示例不保证享受优惠，仍按类目、尺寸和重量判定。':mode==='standard'?'标准档为各站点示例售价，可按实际售价调整。':'同组站点共用售价。需要例外时，展开对应站点修改。');
}
function setupPricing(){
 for(const [key,label] of groups){
  const row=document.createElement('label'),currency=document.createElement('small'),input=document.createElement('input');
  currency.textContent=key==='EUR'?'EUR':currencyOf(key);
  input.id='group'+key;input.inputMode='decimal';input.required=true;
  input.onfocus=()=>input.select();
  input.oninput=()=>{
   input.setCustomValidity('');
   customDraft=Object.fromEntries(groups.map(([k])=>[k,$('group'+k).value]));
   showPriceMode('custom',false);
  };
  row.append(label,currency,input);$('priceGroups').append(row);
 }
 $('prices').onclick=()=>{
  customDraft={...policy.prices};
  showPriceMode(policy.mode);
  const separate=ids.filter(id=>prefs[id].priceOverride!=null);
  set('priceExceptions',separate.length?'保留单独售价 · '+separate.join('、'):'');
  $('priceDialog').showModal();$('priceDialog').scrollTop=0;
 };
 for(const b of document.querySelectorAll('#priceTabs button'))b.onclick=()=>showPriceMode(b.value);
 $('cancelPrices').onclick=()=>$('priceDialog').close();
 $('priceForm').onsubmit=e=>{
  e.preventDefault();
  for(const [key] of groups){
   const input=$('group'+key);
   if(!valid(input.value)){
    input.setCustomValidity('请输入大于零的售价');input.reportValidity();return;
   }
  }
  policy.mode=draftMode;
  policy.prices=Object.fromEntries(groups.map(([k])=>[k,$('group'+k).value]));
  $('priceDialog').close();refreshParams();
 };
 $('resetAll').onclick=()=>{ids.forEach(id=>resetOverrides(prefs[id]));refreshParams()};
}
function scenario(id,p,peak,fast,compare){
 const effective=resolved(id);
 const run=sipp=>{
  if(!p)return {};
  try{
   const q=singleQuote(id,p,{...effective,sipp},peak,fast);
   if(sipp&&id==='CA'&&!peak&&(!valid(effective.discount||'')&&effective.discount!=='0')){
    return {...q,total:null,error:'待核价',note:'请填写已确认的加拿大 SIPP 折扣（CAD）。'};
   }
   if(sipp&&id==='US'&&effective.category==='dangerous_goods'&&q.na?.tier.key.endsWith('_standard')){
    return {...q,total:null,error:'待核价',note:'危险品标准件缺少已核实的 SIPP 折扣。'};
   }
   return q;
  }catch(err){console.error(id,err);return {error:'待核价',note:err.message}}
 };
 const active=run(effective.sipp);
 if(!compare||!supportsSipp(id))return {active};
 const off=effective.sipp?run(false):active,on=effective.sipp?active:run(true);
 const saving=[off.total,on.total].every(Number.isFinite)?cents(off.total-on.total):null;
 return {active,off,on,saving};
}
