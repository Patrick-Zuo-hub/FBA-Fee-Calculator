// US domestic, one unit per order. Each column pair is standard / expedited.
// Amazon US MCF rate cards pp. 2–3 and 6–7. All thresholds below are in pounds.
const cards={
 regular:{
  small_standard:[[7.60,7.77,8.46,8.96],[10.70,10.83,11.45,13.12]],
  large_standard:[[7.82,7.99,8.91,9.24,11.01,12.16,12.16,.72],[10.88,11.59,11.81,13.12,13.45,14.14,14.14,.69]],
  // base through 2 lb, base at 30+ lb, step per lb
  small_bulky:[[18.53,40.11,.77],[19.45,40.19,.75]],
  medium_bulky:[[18.98,41.09,.79],[20.05,41.41,.76]],
  large_bulky:[[19.54,42.28,.82],[21.34,44.09,.82]],
  extra_large_bulky:[[19.90,43.08,.83],[21.74,44.92,.83]],
  // base, included weight, step
  small_oversize:[[33.25,1,.62],[35.27,1,.65]],
  medium_oversize:[[64.83,51,.62],[67.73,51,.65]],
  large_oversize:[[75,51,.45],[85,51,.55]],
  long_oversize:[[85,1,.45],[95,1,.55]],
  special_oversize_light:[[104.45,1,.45],[115,1,.55]],
  special_oversize_heavy:[[262.86,151,1.75],[299.11,151,1.66]]
 },
 peak:{
  small_standard:[[7.53,7.71,8.38,8.88],[10.89,11.03,11.66,13.34]],
  large_standard:[[7.8,7.98,8.89,9.22,10.97,12.16,12.29,.7],[11.12,11.85,12.09,13.41,13.78,14.55,14.68,.69]],
  small_bulky:[[19.12,40.17,.75],[20.79,41.84,.75]],
  large_bulky:[[19.47,40.93,.77],[21.17,42.63,.77]],
  xl_0_50:[[34.9,1,.62],[38,1,.65]],
  xl_50_70:[[65.45,51,1.01],[70.54,51,1.01]],
  xl_70_150:[[89.08,71,1.41],[94.72,71,1.41]],
  xl_150_plus:[[262.48,151,1.69],[307.62,151,1.66]]
 }
};
const cents=n=>Math.round(n*100+1e-7)/100;
const up=n=>Math.ceil(n-1e-9);
function shipment(values){
 const inches=values.dimensionUnit==='in',m=values.weightUnit;
 const dim=[values.length,values.width,values.height].map(Number).sort((a,b)=>b-a);
 const cm=dim.map(n=>inches?n*2.54:n),inch=dim.map(n=>inches?n:n/2.54);
 const kg=values.weight*({kg:1,lb:.45359237,oz:.45359237/16})[m];
 const lb=m==='kg'?kg/.45359237:m==='oz'?values.weight/16:+values.weight;
 const [l,b,h]=inch;
 return {cm,inch,kg,lb,vol:l*b*h/139,girth:l+2*(b+h)};
}
function mcf(p,s,peak,fast){
 const {inch:[l,b,h],lb,vol,girth}=p,version=peak?'peak':'regular';
 const max=Math.max(vol,lb);
 let tier;
 if(peak){
   tier=[...tiersUS.slice(0,2),['small_bulky','Small bulky',37,28,20,50,130],['large_bulky','Large bulky',59,33,33,50,130]]
    .find(([,n,x,y,z,w,g])=>l<=x&&b<=y&&h<=z&&max<=w&&(!g||girth<=g));
   if(!tier)tier=[max<=50?'xl_0_50':max<=70?'xl_50_70':max<=150?'xl_70_150':'xl_150_plus','Extra-large'];
 }else{
   tier=tiersUS.slice(0,9).find(([,n,x,y,z,w,g])=>l<=x&&(!y||b<=y)&&(!z||h<=z)&&max<=w&&(!g||girth<=g));
   if(!tier){
    if(max>150)tier=tiersUS[11];
    else if(l<108&&girth<165)tier=tiersUS[9];
    else if(l>=180||girth>=165)tier=tiersUS[10];
    else return {error:'待核实',note:'长边 108 至不足 180 in 且长围不足 165 in，MCF 费卡有空档。'};
   }
 }
 const [key,label]=tier, rate=cards[version][key][+fast];
 const standard=key.endsWith('standard'), bulky=key.endsWith('bulky');
 const raw=['small_standard','special_oversize_heavy','xl_150_plus'].includes(key)?lb:max;
 const w=standard&&raw<=1?up(raw*4)/4:up(raw);
 let base,adj=0;
 if(standard){
   const ix=[.25,.5,.75,1,2,3,Infinity].findIndex(n=>n>=w);
   base=ix===6?rate[6]+(w-3)*rate[7]:rate[ix];
   if(s.sipp)adj=-(key==='small_standard'?[.04,.05,.06,.07]:[.04,.04,.07,.08,.11,.14,.23])[ix];
 }else if(bulky){
   base=w<=30?rate[0]+Math.max(0,w-2)*rate[2]:rate[1]+(w-30)*rate[2];
   if(peak&&s.sipp)adj=-1.32;
   if(!peak&&!s.sipp&&s.wrap)adj=[1.51,1.68,1.97,2.60,2.92,3.47,3.60,3.78,3.80,4.04][Math.min(9,up(raw/5)-1)];
 }else base=rate[0]+Math.max(0,w-rate[1])*rate[2];
 base=cents(base);
 if(peak&&s.remote&&key==="small_bulky")return {error:"待核实",note:"旺季费卡未明确 Small bulky 偏远地区费率。"};
 const lithium=s.battery ? .11 : 0,remote=s.remote?cents((base+lithium)*(standard?1:2)):0;
 const fuel=cents(base*.035);
 return {label,weight:w,vol,unit:'lb',lines:[['基础配送',base],['燃油 3.5%',fuel],['锂电池',lithium],['偏远地区',remote],[adj<0?'SIPP 折扣':'包装服务',adj]],
 total:cents(base+adj+fuel+lithium+remote),note:[fast?'加急 2 工作日':'标准 3 工作日',bulky&&!peak&&s.wrap&&!s.sipp?'包装费暂按计费重档估算':'',s.remote?'偏远订单请复核可用时效':''].filter(Boolean).join(' · ')};
}
function walmart(p,s,multi,fast){
 const [lengthIn,widthIn,heightIn]=p.inch;
 const input={lengthIn,widthIn,heightIn,unitWeightLb:p.lb,retailPrice:+s.price,isHazmat:s.hazmat,isApparel:s.apparel};
 const t=wfs.classifyItem(input),os=t.oversizeTier;
 const label=os==='oversize_2'?'Oversize 2':os==='oversize_1'?'Oversize 1':t.sizeLabel;
 const info={label,unit:'lb',vol:p.vol};
 if(!multi){
   if(lengthIn>120||p.lb>500)return {error:'超出费表',note:'WFS 超过 120 in 或 500 lb，需人工核价。'};
   const result=wfs.calculateFulfillment(input,t);
   return {...info,weight:result.pricingWeight,total:result.total,lines:[['基础配送',cents(result.baseAmount)],...result.surcharges.map(x=>[x.label,x.amount])],note:t.warnings.join(' ')};
 }
 if(s.multiBox||t.isBigBulky||Math.max(p.vol,p.lb)>150)return {...info,error:'不适用',note:'多箱、Big & Bulky、实重或体积重超过 150 lb 不适用 MCS。'};
 const raw=(p.lb<1?p.lb:Math.max(p.lb,p.vol))+.25;
 const w=raw<=1?up(raw*16)/16:up(raw);
 if(w>150||fast&&w>30)return {...info,error:'无公开价',note:'计费重 '+w+' lb 超出此时效公开费表。'};
 const rate=n=>n<=.375?7.45:n<=.75?7.75:n<=1?8.05:n<=30?8.65+.6*(n-2):28.05+.6*(n-31);
 const amount=cents(fast?(w<=1?rate(w)+2:11.35+.75*(w-2)):rate(w));
 const fee=os==='oversize_2'?20:os==='oversize_1'?3:0;
 if(fee===20&&w<90)return {...info,error:'待核实',weight:w,note:'Oversize 2 含 $20 附加费。按实际档 $'+cents(amount+20).toFixed(2)+'；若套用 WFS 90 lb 起计，'+(fast?'无公开加急价。':'标准 $'+cents(rate(90)+20).toFixed(2)+'。')+'请在 Seller Center 核对。'};
 return {...info,weight:w,total:cents(amount+fee),lines:[['基础配送',amount],[label,fee]],note:(fast?'加急 2 工作日':'标准 3–5 工作日')+' · 已加 0.25 lb 包材'+(p.lb===1?' · 恰好 1 lb 按两重取大估算':'')};
}
const europe={UK:'英国',DE:'德国',FR:'法国',IT:'意大利',ES:'西班牙',NL:'荷兰',SE:'瑞典',PL:'波兰',BE:'比利时',IE:'爱尔兰'};
const countries={US:'美国',MCF:'Amazon MCF',CA:'加拿大',MX:'墨西哥',...europe,AU:'澳洲',WFS:'沃尔玛 WFS',MCS:'沃尔玛 MCS'};
const currencyOf=id=>({UK:'GBP',SE:'SEK',PL:'PLN',CA:'CAD',MX:'MXN',AU:'AUD'}[id]||(europe[id]?'EUR':'USD'));
const flags='🇺🇸 📦 🇨🇦 🇲🇽 🇬🇧 🇩🇪 🇫🇷 🇮🇹 🇪🇸 🇳🇱 🇸🇪 🇵🇱 🇧🇪 🇮🇪 🇦🇺 🇺🇸 📦'.split(' ');
const initialSite=id=>({
 price:({MX:'499',SE:'249',PL:'99',US:'19.99',WFS:'19.99'}[id]||'29.99'),
 category:({US:'non_apparel',MX:'general',CA:'general',AU:'other'}[id]||''),
 fuel:true,wrap:true,low:true
});
function singleQuote(id,p,s,peak,fast){
 const [length,width,height]=p.cm;
 if(id==='MCF')return mcf(p,s,peak,fast);
 if(id==='MCS')return walmart(p,s,true,fast);
 if(id!=='CA'&&!valid(s.price))return {error:'待填售价'};
 if(id==='WFS')return walmart(p,s,false,fast);
 if(id==='AU'){
  const a=AU_FEES.calculate({length,width,height,weight:p.kg,dimensionUnit:'cm',weightUnit:'kg',price:+s.price,category:s.category,quantity:1,age:0,season:'regular'});
  return {total:a.fulfillment,label:a.tier,weight:a.shippingWeight,vol:a.dimensionalWeight,unit:'kg',lines:[['配送费（不含 GST）',a.fulfillment]],note:a.restricted?'尺寸或实重受限，发货前核实入仓资格。':''};
 }
 if(europe[id]){
  const e=FBA_EU_2027.calculate({origin:id,destination:id,length,width,height,weightKg:p.kg,price:+s.price,
   selectedCategory:s.selected,cepEnrolled:s.cep,hazmat:s.hazmat,sipp:s.sipp,useLowPrice:s.low,
   irelandRate:s.promo?'promotional':'standard',packagingStatus:s.wrap?'applicable':'exempt',fuelLogisticsSurcharge:s.fuel});
  if(e.error)return {error:'待核价',note:e.error};
  return {total:e.complete?e.primaryTotal:null,error:e.complete?'':'待核价',label:e.sizeLabel,weight:e.tier.shippingWeightKg,unit:'kg',vol:e.tier.dimWeightKg,
   lines:[[e.baseFeeTitle,e.baseFeeAmount],['燃油 2%',e.fuelLogistics.amount],...e.breakdown.map(x=>[x.label,x.amount*(x.kind==='minus'?-1:1)])],
   note:e.notes.filter(x=>x.type==='warn').map(x=>x.text).join(' ')};
 }
 const data=new FormData();
 const [l,b,h]=id==='US'?p.inch:p.cm;
 for(const [key,v] of Object.entries({market:id,length:l,width:b,height:h,weight:id==='US'?p.lb:p.kg,dimensionUnit:id==='US'?'in':'cm',weightUnit:id==='US'?'lb':'kg',price:id==='CA'?'':s.price,category:s.category}))data.set(key,v);
 for(const [k,on] of Object.entries({peakFulfillmentFees:peak&&id!=='MX',fuelLogisticsSurcharge:s.fuel&&id!=='MX',sippCertified:s.sipp,lowPriceExcluded:s.excluded&&!peak}))if(on)data.set(k,'on');
 if(id==='CA'&&s.sipp&&!peak)data.set('caSippDiscount',s.discount??'');
 const q=naRates.quote(data);
 if(!q)return {error:'参数无效'};
 return {total:q.total,error:q.total==null?'待核价':'',label:q.tier.label,weight:q.feeShippingWeight,unit:q.weightUnit,vol:q.dimWeight,na:q,
  lines:[['基础配送',q.baseAmount],['燃油',q.fuelLogistics.amount],[q.sipp.type==='discount'?'SIPP 折扣':'包装费',q.sipp.amount*(q.sipp.type==='discount'?-1:1)],['超限费',q.overmax.amount],['Flat',q.handling.flat],['Overhang',q.handling.overhang]],
  note:q.total==null?q.totalLabel:q.warnings.join(' ')};
}
