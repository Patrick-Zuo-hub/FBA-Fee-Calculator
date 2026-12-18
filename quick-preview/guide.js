// Columns follow classifyUs: longest, median, shortest, weight, length + girth.
const tiersUS=[
 ['small_standard','Small standard',15,12,.75,1],
 ['large_standard','Large standard',18,14,8,20],
 ['small_bulky','Small bulky',28,24,20,50,130],
 ['medium_bulky','Medium bulky',37,28,20,50,130],
 ['large_bulky','Large bulky',52,28,28,50,130],
 ['extra_large_bulky','Extra-large bulky',59,33,33,50,130],
 ['small_oversize','Small oversize',72,null,null,50,130],
 ['medium_oversize','Medium oversize',78,null,null,70,130],
 ['large_oversize','Large oversize',96,null,null,150,130],
 ['long_oversize','Long oversize',108,null,null,150,165],
 ['special_oversize_light','Special oversize light',null,null,null,150],
 ['special_oversize_heavy','Special oversize heavy']
];
const fmt=x=>Number(x.toFixed(4)), usd=x=>'$'+x.toFixed(2);
const table=(titles,rows,selected=-1)=>'<table><thead><tr>'+titles.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr class="'+(i===selected?'here':'')+'">'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
let activeTier=-1,cmMode=true;
const weightUnitFor=metric=>metric?'kg':'lb';
const ruleWeight=(lb,metric)=>metric?fmt(lb*0.45359237):lb;
const weightText=(lb,metric)=>ruleWeight(lb,metric)+' '+weightUnitFor(metric);
function sizeTable(cm,start=0,end=12){
 const unit=cm?'cm':'in', f=cm?2.54:1;
 const rows=tiersUS.slice(start,end).map(([key,name,l,m,s,w,g],j)=>{
   const i=j+start;
   const limits=i===11?'—':i===10?'长 ≥ '+fmt(108*f)+' 或长围 ≥ '+fmt(165*f):i===9?'长 < '+fmt(l*f):[l,m,s].map(x=>x?fmt(x*f):'—').join(' × ');
   return [name,limits,i===11?'>'+ruleWeight(150,cm):ruleWeight(w,cm),g?(i===9?'&lt;':'')+fmt(g*f):'—'];
 });
 return table(['Size tier','三边上限 · '+unit,'重 '+weightUnitFor(cm),'长围 '+unit],rows,activeTier-start);
}
function ratePair(key){
 const h=naRates.handling({market:'US'},{key,dims:[70,44,3]});
 return [h.flat,h.overhang];
}
function feeGuide(cm){
 const f=cm?2.54:1,u=x=>fmt(f*x)+(cm?' cm':' in');
 const rateRows=tiersUS.slice(6).map(([key,name])=>[name,...ratePair(key).map(x=>x?usd(x):'—')]);
 const bands=naRates.us.packagingFeeBulky;
 const inventory=tiersUS.flatMap(([key,name],i)=>[0,1,2,4,6,9].includes(i)?(i===1?[3,4]:[1]).map(w=>[
 ['Small standard','Large standard '+(w===3?'≤':'>')+weightText(3,cm),'Small / Medium bulky',null,'Large / XL bulky',null,'Small 至 Large oversize',null,null,'Long / Special oversize'][i],
 ...[10,16,24].map(d=>usd(naRates.inventory({longTermDos:d,shortTermDos:d},{key,feeShippingWeight:w}).amount))
 ]):[]);
 return `<h3>Oversize 处理费 · 可叠加</h3>
 <p>Flat 扁平费要求短边 &lt; ${u(4)} 且中边 ≥ ${u(25)}。Overhang 悬垂费要求中边 &gt; ${u(43)}，限 Long 和 Special。2027 取消旧 Overmax。</p>
 ${table(['尺寸分档','Flat','Overhang'],rateRows)}
 <h3>燃油与物流</h3><p>按基础配送费的 3.5% 计算，处理费及包装费不进入基数。</p>
 <h3>Bulky 包装费</h3><p>四档 Bulky 未通过 SIPP 时按体积重收费，已认证免此项。取首个满足的上限。</p>
 ${table(['体积重 '+weightUnitFor(cm),'每件','体积重 '+weightUnitFor(cm),'每件'],bands.slice(0,5).map((b,i)=>[b,bands[i+5]].flatMap(v=>[isFinite(v.maxDimWeightLb)?'≤ '+ruleWeight(v.maxDimWeightLb,cm):'> '+ruleWeight(45,cm),usd(v.amount)])))}
 <h3>标准件 SIPP 折扣</h3><p>认证后按计费重取首个满足的上限。危险品在项目中缺少独立折扣表，未计折扣。</p>
 ${['small_standard','large_standard'].map((k,i)=>'<details><summary>'+tiersUS[i][1]+' 折扣表</summary>'+table(['重量上限 '+weightUnitFor(cm),'普通货','服饰'],naRates.us.sippDiscount.non_apparel[k].map((b,j)=>[ruleWeight(b.maxLb,cm),usd(b.amount),usd(naRates.us.sippDiscount.apparel[k][j].amount)]))+'</details>').join('')}
 <h3>低库存费 · 2027 年 2 月 1 日起</h3><p>按 FNSKU 评估日前、后各 28 天的库存供给天数，取较大值。均小于 28 天且无豁免时按下表估算，四周后独立收费。任一窗口无出货等情形可豁免。快算未计入。</p>
 ${table(['档位 / 天数','<14','14 至 <21','21 至 <28'],inventory)}`;
}
function openGuide(topic=0,site=current){
 const dialog=$('guide');
 if(!dialog.open){cmMode=true;ruleId=site;dialog.showModal()}
 $('guideSite').value=ruleId;
 selectedKey=quotes[ruleId]?.na?.tier.key;
 activeTier=tiersUS.findIndex(r=>r[0]===selectedKey);
 const f=cmMode?2.54:1;
 document.querySelectorAll('#topics button').forEach((b,i)=>{
   b.setAttribute('aria-pressed',i===topic);b.onclick=()=>openGuide(i);
 });
 const unit=cmMode?'cm':'in', mass=x=>weightText(x,cmMode);
 set('metric',cmMode?'切换至 in / lb':'切换至 cm / kg');
 $('metric').onclick=()=>{
   const scroll=dialog.scrollTop;
   const expanded=[...$('reference').querySelectorAll('details')].map(d=>d.open);
   cmMode=!cmMode;openGuide(topic);
   $('reference').querySelectorAll('details').forEach((d,i)=>d.open=expanded[i]);
   dialog.scrollTop=scroll;
 };
 const {code,peak,title}=guideContext(ruleId);
 const usRegular=code==='US'&&!peak;
 set('guideTitle',title);
 $('usNote').hidden=$('sources').hidden=!usRegular;
 set('localNote',usRegular?'':title+' · 依据本项目费率表，换算值取近似数，临界值以'+(code==='US'?'英制':'公制')+'原值为准。');
 dialog.scrollTop=0;
 if(!usRegular){
   $('reference').innerHTML=['US','CA','MX'].includes(code)?regionalGuide(code,peak,topic,cmMode):worldGuide(code,peak,topic,cmMode);
   return;
 }
 $('reference').innerHTML=topic===0?`<p>三边按长、中、短排序。除标明严格不等号外均含上限，逐行取首个全部满足的档位。横线表示无单独限制。</p>
 ${sizeTable(cmMode)}
 <div class="note">长围 = 长边 + 2 ×（中边 + 短边）。Small standard 用实重，其余判档取实重与体积重较大者。超过 ${mass(150)} 优先进入 Special heavy。</div>
 <p>未满足前九档时，长边达到 ${fmt(108*f)} 或长围达到 ${fmt(165*f)}，任一项即进入 Special light（判档重 ≤ ${mass(150)}）。</p>`:topic===1?feeGuide(cmMode):`
 <h3>体积重怎么计算？</h3><p>${cmMode?'长 × 中 × 短（cm）÷ 2.54³ ÷ 139 × 0.45359237，结果为 kg。':'长 × 中 × 短（in）÷ 139，结果为 lb。'}</p>
 <h3>标准件</h3><p>Small standard 仅按实重。Large standard 使用实际三边计算体积重，取实重和体积重较大者。</p>
 <h3>Bulky 与 Oversize</h3><p>中边和短边各至少按 ${fmt(2*f)} ${unit}计算体积重。一般按较大重量计费。Special heavy 判档后仅用实重计费。</p>
 <div class="note">例如 ${[70,44,3].map(n=>fmt(n*f)).join(' × ')} ${unit}、${mass(50)}，长围为 ${fmt(164*f)} ${unit}，体积重约 ${mass(70*44*3/139)}。归入 Long oversize，并同时触发 Flat 和 Overhang。</div>
 <p>美国普通货按售价低于 $10、$10 至 $50、高于 $50 分档，低价资格排除项需在更多参数里设置。</p>`;
 $('sources').innerHTML=Object.entries({'尺寸分档':'GG5KW835AHDJCH8W','配送费':'GABBX6GZPA8MSZGW','处理费':'G7BWWPF848CW9DGH','体积重':'G53Z9EKF8VVZVH29','SIPP':'GFGVB6C7ZF38285W','低库存':'GFU8NTVGHP2JQLCR'}).map(([name,id])=>'<a target="_blank" rel="noopener" href="https://sellercentral.amazon.com/help/hub/reference/'+id+'">'+name+' ↗</a>').join('');
 dialog.scrollTop=0;
}
function gaps(q,i,cm){
 const f=cm?2.54:1,u=cm?' cm':' in', t=q.tier;
 const values=[...t.dims,i===0?+field('weight').value*scale[field('weightUnit').value]/scale.lb:
 Math.max(+field('weight').value*scale[field('weightUnit').value]/scale.lb,
 i===1?t.dims.reduce((a,b)=>a*b,1)/139:t.dimWeight),t.lengthPlusGirth];
 return tiersUS[i].slice(2).flatMap((limit,j)=>{
   if(!limit)return [];
   const diff=fmt((limit-values[j])*(j===3?(cm?0.45359237:1):f));
   const strict=i===9&&(j===0||j===4);
   const name=['长边','中边','短边',i===0?'实重':'判档重','长围'][j];
   const excess=diff<0||strict&&diff===0;
   return [{excess,diff,weight:j===3,text:name+(excess?(strict?'需减超过 ':'超出 '):diff===0?'已到上限':strict?'可增加不足 ':'余 ')+(diff===0&&!strict?'':Math.abs(diff)+(j===3?' '+weightUnitFor(cm):u))}];
 });
}
function showDesign(q){

 $('closeGuide').onclick=()=>$('guide').close();
 activeTier=q?tiersUS.findIndex(r=>r[0]===q.tier.key):-1;
 const i=activeTier,box=$('design');
 set('alerts','');
 box.hidden=i<0;
 if(box.hidden)return;
 const cm=field('dimensionUnit').value==='cm', u=cm?' cm':' in';
 const len=x=>fmt(x*(cm?2.54:1))+u;
 const h=q.handling;
 const lines=['燃油 '+(prefs.US.fuel?usd(q.fuelLogistics.amount):'关闭')];
 if(q.sipp.type==='fee')lines.push('包装 +'+usd(q.sipp.amount));
 if(q.sipp.type==='discount')lines.push('SIPP −'+usd(q.sipp.amount));
 if(h.flat)lines.push('Flat +'+usd(h.flat));
 if(h.overhang)lines.push('Overhang +'+usd(h.overhang));
 $('alerts').innerHTML=lines.join(' · ')+'<button type="button" id="seeFees">附加费规则 ›</button>';
 $('seeFees').onclick=()=>openGuide(1);
 const previous=i?gaps(q,i-1,cm).filter(x=>x.excess).map(x=>x.text):[];
 const limits=gaps(q,i,cm);
 const room=[false,true].map(weight=>limits.filter(x=>x.weight===weight).sort((a,b)=>a.diff-b.diff)[0]?.text).filter(Boolean);
 const [flat,over]=ratePair(q.tier.key);
 const tips=[];
 if(flat)tips.push('Flat '+usd(flat)+' · 短边 < '+len(4)+' 且中边 ≥ '+len(25)+(h.flat?'（已收）':''));
 if(over)tips.push('Overhang '+usd(over)+' · 中边 > '+len(43)+(h.overhang?'（已收）':''));
 if(i>=2&&i<6&&!q.sippCertified){
   const b=naRates.us.packagingFeeBulky.find(b=>q.dimWeight<=b.maxDimWeightLb);
   if(isFinite(b.maxDimWeightLb))tips.push('体积重超过 '+weightText(b.maxDimWeightLb,cm)+' 将提高包装费');
 }
 box.innerHTML=`<div class="row"><h2>尺寸临界点</h2><button type="button" id="allTiers">全部 12 档 ›</button></div>
 ${previous.length?'<p><b>'+(i===11?'离开重型档':'降至 '+tiersUS[i-1][1])+'</b>　'+previous.join(' · ')+'</p>':''}
 ${room.length?'<p><b>最近上限</b>　'+room.join(' · ')+'</p>':''}
 ${tips.map(t=>'<small>'+t+'</small>').join('<br>')}
 <details><summary>相邻档位 <small>长围 ${len(q.lengthPlusGirth)}</small></summary><p>${limits.map(x=>x.text).join(" · ")}</p>${sizeTable(cm,Math.max(0,i-1),i+2)}<small>各项独立比较，三边按长、中、短排序。</small></details>`;
 $('allTiers').onclick=()=>openGuide(0);
}

let selectedKey;
function guideContext(code){
 const peak=isPeak()&&['US','CA','MCF'].includes(code);
 return {code,peak,title:code+' · '+period(code)};
}

// Metric source values for Canada and Mexico. US peak thresholds use inches and pounds.
function regionalGuide(code,peak,topic,metric){
 const us=code==='US', mx=code==='MX';
 const length=x=>fmt(x*(us?2.54:1)/(metric?1:2.54));
 const weight=x=>fmt(x*(us?0.45359237:1)/(metric?1:0.45359237));
 const du=metric?'cm':'in',wu=weightUnitFor(metric);
 const d=x=>length(x)+' '+du,w=x=>weight(x)+' '+wu;
 const common=[['envelope','Envelope',38,27,2,.5],['standard','Standard',45,35,20,mx?null:9]];
 const rows=us?[
  ...tiersUS.slice(0,2),['small_bulky','Small bulky',37,28,20,50,130],
  ['large_bulky','Large bulky',59,33,33,50,130],
  ...[50,70,150,null].map((v,i)=>[['xl_0_50','xl_50_70','xl_70_150','xl_150_plus'][i],'Extra-large',null,null,null,v])
 ]:mx?[...common,['oversize','Oversize',550,270,270]]:peak?[
  ...common,['small_oversize','Small oversize',152,76,null,32,330],
  ['medium_oversize','Medium oversize',270,null,null,68,330],
  ['large_oversize','Large oversize',270,null,null,68,419],
  ['special_oversize','Special oversize']
 ]:[
  ['small_standard','Small standard',38,27,2,.5],['large_standard','Large standard',45,35,20,9],
  ['small_bulky','Small bulky',95,70,50,23,330],['large_bulky','Large bulky',150,85,85,23,330],
  ['xl_0_30','Extra-large',245,null,null,30],['xl_30_68','Extra-large',245,null,null,68],
  ['xl_68_plus','Extra-large 最高档']
 ];
 if(topic===0){
  const note=us?'Small standard 按实重，其余按实重和体积重较大者判档。超过 '+w(150)+' 进入最后一档。':
   mx?'Envelope 取实重和体积重较大者。Standard 按尺寸判档。超过 Oversize 表列范围需人工核实。':
   peak?'按实重和体积重较大者判档。超出前五档进入 Special oversize。':
   '按实重判档。实重超过 '+w(68)+' 或长边超过 '+d(245)+'，任一项即进入 Extra-large 最高档。';
  const cells=rows.map(([,name,l,m,s,kg,g])=>[name,l?[l,m,s].map(v=>v?length(v):'—').join(' × '):'其余',kg?weight(kg):'—',g?length(g):'—']);
  return '<p>三边从长到短，按上限逐行匹配，取首个满足全部条件的档位。</p>'+
   table(['Size tier','三边上限 · '+du,'重 '+wu,'长围 '+du],cells,rows.findIndex(r=>r[0]===selectedKey))+
   '<div class="note">'+note+'</div><p>长围 = 长边 + 2 ×（中边 + 短边）。横线表示此项没有单独门槛。</p>';
 }
 if(topic===2){
  const formula=us?(metric?'三边乘积 ÷ 2.54³ ÷ 139 × 0.45359237':'三边乘积 ÷ 139'):
   (metric?'三边乘积 ÷ 5000':'三边乘积 × 2.54³ ÷ 5000 ÷ 0.45359237');
  const steps=us?'Small standard 和最高档按实重计费。其他档取实重与体积重较大者，Bulky 和 Extra-large 的中边、短边各至少按 '+d(2)+' 计算。':
   mx?'取实重和体积重较大者。Envelope 和 Standard 首 '+w(1)+' 内按 '+w(.1)+' 向上取档。Standard 超出部分每 '+w(.25)+' 进一档。Oversize 首 '+w(1)+' 后每 '+w(.5)+' 进一档。':
   '取实重和体积重较大者。前两档向上取整至 '+w(.1)+' 的倍数，其余向上取整至 '+w(.5)+' 的倍数。'+(peak?'':'判档只看实重与包装尺寸。');
  return '<h3>体积重（'+wu+'）</h3><div class="note">'+formula+'，三边单位为 '+du+'。</div><h3>计费重量</h3><p>'+steps+'</p>';
 }
 if(mx)return '<h3>含税售价 · MXN</h3><p>按商品类别及含税售价取费率。四档分别为低于 150、150 至不足 299、299 至不足 499、499 及以上。</p>'+
  '<h3>SIPP 折扣</h3><p>已认证且计费前重量不超过 '+w(22.6)+' 时适用。</p>'+
  table(['尺寸档','每件减免 MXN'],rows.map(([k,n])=>[n,naRates.mxSipp[k].toFixed(2)]))+
  '<p>本项目未计墨西哥燃油附加费。超过 '+w(50)+' 的部分超大件组合无可用报价。</p>';
 const fuel='<h3>燃油与物流</h3><p>按基础配送费的 3.5% 计算。</p>';
 if(us)return fuel+'<h3>Overmax 处理费</h3><p>前三档 Extra-large 中，长边超过 '+d(96)+' 或长围超过 '+d(130)+' 时收取。</p>'+
  table(['判档重上限','USD'],rows.slice(4,7).map(r=>[w(r[5]),usd(naRates.us.overmaxFees[r[0]])]))+
  '<p>未认证 SIPP 的 Bulky 按体积重收包装费。2026 旺季不计 2027 Flat 和 Overhang。</p>';
 if(peak)return fuel+'<h3>特殊处理费</h3><p>Special oversize 可能另收费，当前报价未包含。</p><h3>SIPP</h3><p>Envelope、Standard 按计费重量查折扣，Small oversize 固定减 CAD '+naRates.ca.sippSmallOversize.toFixed(2)+'。</p>';
 const inventory=[['Small standard',0],['Large ≤ '+w(.3),.3],['Large ≤ '+w(1),1],['Large ≤ '+w(1.5),1.5],['Large > '+w(1.5),2]].map(([label,v])=>[label,...[10,16,24].map(days=>naRates.caInventory({longTermDos:days,shortTermDos:days},{key:v?'large_standard':'small_standard',feeShippingWeight:v}).amount.toFixed(2))]);
 return fuel+'<h3>特殊处理费 · 未计入</h3><p>长边超过 '+d(270)+'、长围超过 '+d(419)+' 或实重与体积重较大者超过 '+w(68)+' 时需核实。大屏电视也可能适用。</p>'+
  '<h3>SIPP 折扣</h3><p>认证后需填写已确认的单件 CAD 折扣，未确认前不显示完整总额。</p>'+
  '<h3>标准件低库存费 · CAD</h3><p>2027 年 2 月 1 日起，按前后各 28 天的库存供给天数取较大值。无豁免且不足 28 天时按下表估算，快算未计入。Large 按计费重取首个满足的档位。</p>'+
  table(['档位 / 天数','<14','14 至 <21','21 至 <28'],inventory);
}
function worldGuide(id,peak,topic,metric){
 const d=x=>fmt(metric?x:x/2.54),kg=x=>fmt(metric?x:x/.45359237);
 const inch=x=>fmt(metric?x*2.54:x)+(metric?' cm':' in'),lb=x=>weightText(x,metric);
 const head=['尺寸档位',metric?'三边 cm':'三边 in',metric?'实重 kg':'实重 lb'];
 const link=(url,label)=>'<p><a target="_blank" rel="noopener" href="'+url+'">'+label+' ↗</a></p>';
 const q=quotes[id];
 if(europe[id]||id==='AU'){
  const au=id==='AU';
  const defs=au?AU_FEES.tiers:FBA_EU_2027.definitions;
  const rows=defs.map(t=>[t.name||t.label,(t.dims||t.maxDims)?.map(n=>isFinite(n)?d(n):'—').join(' × ')||'特殊档',isFinite(t.max??t.maxUnitWeightKg)?kg(t.max??t.maxUnitWeightKg):'—']);
  const sizing=table(head,rows,rows.findIndex(r=>r[0]===q.label));
  if(topic===0)return sizing+(au?'<p>实重须低于 '+kg(250)+'。超过入仓限制须另核实。Parcel 计费重上限 '+kg(12)+'。</p>':'<p>普通类目按尺寸、实重及体积重共同判定。长边超过 '+d(175)+'、长围超过 '+d(360)+' 或实重超过 '+kg(31.5)+'，优先判 Special oversize。</p><details><summary>指定类目</summary>'+table(head,FBA_EU_2027.selected.map(t=>[t.label,t.maxDims.map(d).join(' × '),kg(t.maxUnitWeightKg)]))+'</details>');
  if(topic===1)return au?'<p>不含 GST。低于 AUD 13 时区分家居、宠物与其他类目。AUD 13 至不足 20 时，家居、宠物、食品、运动有指定费档。未计仓储。</p>':'<p>2027 本地费率，默认计基础费的 2% 燃油。危险品、SIPP、大件包装费和德国 CEP 可逐站调整。叠加优惠时燃油为估算。</p><p>低价资格要求实重不超过 '+kg(.4)+'、三边不超过 '+[35,25,12].map(d).join(' × ')+'，售价不超过 '+(id==='SE'?230:id==='PL'?85:20)+' '+currencyOf(id)+'。</p>';
  return '<p>体积重 = '+(metric?'三边厘米乘积':'三边英寸乘积 × 2.54³')+' ÷ '+(au?4000:5000)+(metric?' kg':' ÷ 0.45359237 lb')+'。信封按实重，普通包裹取较大值。'+(au?'按克向上取整。':'指定类目及特殊超大件按实重。')+'</p>';
 }
 if(id==='MCF'){
  const reference=link('https://supplychain.amazon.com/docs/'+(peak?'2026-peak-card':'2027-rate-card'),'Amazon MCF 官方费卡');
  if(topic===0)return (peak?regionalGuide('US',true,0,metric).split('<div class="note">')[0]:sizeTable(metric).replace('长 ≥ '+fmt(108*(metric?2.54:1)),'长 ≥ '+fmt(180*(metric?2.54:1))))+
   '<p>按三边、长围及实重与体积重较大值判档。'+(peak?'':'费卡第 7 页 Special light 长边印为 180+ in，Long 限长小于 108 in。仅长边落入空档时不报价。')+'</p>'+reference;
  if(topic===1)return '<p>一单一件，标准 3、加急 2 工作日。基础费加 3.5% 燃油。含锂电池加 $0.11。偏远地区按基础费加锂电池费，再加收标准件 100%、其余 200%。不含协议折扣。</p><p>标准件 SIPP 依档折减 $0.04–0.23。'+(peak?'Bulky 认证减 $1.32。':'未认证且需包装服务的 Bulky 按重量估收 $1.51–4.04。不套用 FBA 的 Flat 和 Overhang。')+'</p>'+reference;
  return '<p>按三边英寸乘积 ÷ 139 估算体积重（lb）。小标准件和最高重档按实重计费，其余取两重较大值。标准件一磅内按 4 oz 分段，续磅按整磅向上估算。</p>'+reference;
 }
 const m=id==='MCS';
 const source=link('https://marketplacelearn.walmart.com/guides/Getting%20started/Getting%20started%20with%20WFS/WFS-fees','WFS 费率及超尺寸条件')+(m?link('https://marketplace.walmart.com/multichannel-solutions/','MCS 公开报价')+link('https://marketplacelearn.walmart.com/guides/multichannel-solutions-mcs-fees','MCS 计费指南'):'');
 if(topic===0)return '<p>任一条件触发，优先取更高档。长围 = 长 + 2 ×（中 + 短）。</p>'+table(['档位','长边 >','中边 >','长围 >'],[['Oversize 1',inch(48),inch(30),inch(105)],['Oversize 2',inch(96),'—',inch(130)],['Big & Bulky',inch(108),'—',inch(165)]])+'<p>实重超过 '+lb(150)+' 也属 Big & Bulky。'+(m?'MCS 不接受该档、多箱或体积重超过 '+lb(150)+' 的包裹。':'')+'</p>'+source;
 if(topic===1)return '<p>Oversize 1 加 $3，Oversize 2 加 $20。WFS 二档最低按 90 lb 计。'+(m?'MCS 二档是否同样采用最低重待确认。MCS 不收低售价、服饰和危险品附加费。':'普通件售价低于 $10 加 $1，服饰、危险品各加 $0.50。')+'</p>'+source;
 return '<p>体积重按三边英寸乘积 ÷ 139。'+(m?'不足 1 lb 用实重，其余取实重和体积重较大值。加 0.25 lb 包材，一磅内进位至整盎司，以上进位至整磅。':'普通件不足 1 lb 时实重加 0.25 lb，否则两重取大。大件货运用实重，按整磅进位。')+'</p>'+(m?table(['单件计费重','标准 3–5 天','加急 2 天'],[['≤ 6 oz','$7.45','$9.45'],['≤ 12 oz','$7.75','$9.75'],['≤ 1 lb','$8.05','$10.05'],['2–30 lb','$8.65 起 +0.60/lb','$11.35 起 +0.75/lb'],['31–150 lb','$28.05 起 +0.60/lb','无公开价']]):'')+source;
}
