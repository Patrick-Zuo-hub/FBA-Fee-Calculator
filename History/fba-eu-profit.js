(function(root) {
  'use strict';
  const core=typeof module!=='undefined'&&module.exports?require('./profit-estimator.js'):root.PROFIT_ESTIMATOR;
  const number=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
  const round=n=>Math.round((n+Number.EPSILON)*100)/100;
  // Standard VAT reference: Your Europe VAT-rules-rates; editable for product-specific rates.
  // DSF matrix: Seller Central GMVQXVHHG8Q8KN7L, checked 2026-12-04.
  const countries={UK:['英国','GBP',20],DE:['德国','EUR',19],FR:['法国','EUR',20],IT:['意大利','EUR',22],ES:['西班牙','EUR',21],NL:['荷兰','EUR',21],SE:['瑞典','SEK',25],PL:['波兰','PLN',23],BE:['比利时','EUR',21],IE:['爱尔兰','EUR',23]};
  function getProfitDefaults(context={}) {
    const country=countries[context.country]?context.country:context.market==='UK'?'UK':'DE';
    const [label,currency,vat]=countries[country];
    return {country,currency,label,market:country==='UK'?'UK':'EU',vat,referralRate:15,referralMinimum:0,referralCategory:'manual',
      firstLegPriceRmbPerKg:8,exchangeRate:currency==='GBP'?9:currency==='EUR'?7.8:'',sellerCountry:'OTHER',digitalMode:'auto',
      digitalFbaBase:'',manualDigitalFee:'',grossSellingPrice:'',fbaFee:'',chargeableWeightKg:'',productCostRmb:'',feeVersion:context.feeVersion||'2027-nonpeak'};
  }
  function createProfitState(context={},current={}) {
    const defaults=getProfitDefaults(context);
    if(current.country===defaults.country) return {...defaults,...current,...{market:defaults.market,country:defaults.country,currency:defaults.currency,feeVersion:context.feeVersion||current.feeVersion||defaults.feeVersion}};
    // Keep RMB costs when changing the selling currency, never carry an old local price or FBA amount.
    for(const key of ['productCostRmb','firstLegPriceRmbPerKg','chargeableWeightKg','sellerCountry','digitalMode']) if(current[key]!=null) defaults[key]=current[key];
    return defaults;
  }
  function digitalRates(country,seller) {
    if(country==='IE') return [0,0];
    if(seller==='UK') {const rate=['FR','IT','ES'].includes(country)?.03:.02;return [rate,rate];}
    if(seller==='FR') return [.03,.03];
    if(['IT','ES'].includes(seller)) return [.03,['UK','FR'].includes(country)?.03:0];
    if(country==='UK') return [.02,.02];
    if(country==='FR') return [.03,.03];
    if(['IT','ES'].includes(country)) return [.03,0];
    return [0,0];
  }
  function referral(input,price) {
    const min={GBP:.25,EUR:.3,SEK:3,PLN:1}[countries[input.country][1]];
    if(input.referralCategory==='home-linen') {
      const limit=input.country==='SE'?230:input.country==='PL'?85:20;
      const high=input.country==='PL'?.1:.15;
      const rate=input.feeVersion==='2027-nonpeak'&&price<=limit?.08:high;
      return round(Math.max(min,price*rate));
    }
    if(input.referralCategory==='3d-printer') {
      const limit=input.country==='PL'?800:input.country==='SE'?2100:200;
      return round(Math.max(min,Math.min(price,limit)*(input.country==='PL'?.1:.12)+Math.max(0,price-limit)*.05));
    }
    return round(Math.max(Number(input.referralMinimum||0),price*Number(input.referralRate)/100));
  }
  function calculateGrossMargin(input) {
    const fail=message=>({success:false,message,grossMarginPercent:null});
    if(!countries[input.country]) return fail('请选择销售站点。');
    const keys=['grossSellingPrice','vat','fbaFee','chargeableWeightKg','firstLegPriceRmbPerKg','productCostRmb','exchangeRate'];
    if(keys.some(k=>number(input[k])==null||Number(input[k])<0)||Number(input.grossSellingPrice)<=0||Number(input.exchangeRate)<=0||Number(input.chargeableWeightKg)<=0) return fail('补全售价、费用和本币兑人民币汇率后计算。');
    if(input.referralCategory==='manual'&&(number(input.referralRate)==null||input.referralRate<0||input.referralRate>100||number(input.referralMinimum)==null||input.referralMinimum<0)) return fail('请核对佣金比例和最低佣金。');
    const price=Number(input.grossSellingPrice),net=price/(1+Number(input.vat)/100),referralFee=referral(input,price);
    let digitalServiceFee=0;
    const fbaBase=number(input.digitalFbaBase)??Number(input.fbaFee);
    if(fbaBase<0) return fail('数字服务费的 FBA 基数不能为负。');
    if(input.digitalMode==='manual') {
      if(number(input.manualDigitalFee)==null||input.manualDigitalFee<0) return fail('请填写人工核定的数字服务费，可填 0。');
      digitalServiceFee=round(Number(input.manualDigitalFee));
    } else if(input.digitalMode!=='off') {
      const [sellingRate,fbaRate]=digitalRates(input.country,input.sellerCountry);
      digitalServiceFee=round(round(referralFee*sellingRate)+round(fbaBase*fbaRate));
    }
    const firstLegCostRmb=Number(input.chargeableWeightKg)*Number(input.firstLegPriceRmbPerKg),exchange=Number(input.exchangeRate);
    const firstLegCostLocal=firstLegCostRmb/exchange,productCostLocal=Number(input.productCostRmb)/exchange;
    const grossProfit=round(net-Number(input.fbaFee)-referralFee-digitalServiceFee-firstLegCostLocal-productCostLocal);
    return {success:true,message:'毛利率分母为含税成交售价。未计广告、退货、仓储及不可抵扣服务 VAT。',
      netSellingPrice:round(net),referralFee,digitalServiceFee,grossProfit,grossMarginRate:grossProfit/price,grossMarginPercent:round(grossProfit/price*100),
      firstLegCostRmb:round(firstLegCostRmb),firstLegCostLocal:round(firstLegCostLocal),productCostLocal:round(productCostLocal),extraFeeRows:[['数字服务费',digitalServiceFee]]};
  }
  function syncEstimatorFields(current,source) {
    const next=createProfitState({country:source.country||current.country,feeVersion:source.feeVersion},current);
    const weight=core.calculateChargeableWeightKg(source);
    if(weight!=null) next.chargeableWeightKg=weight;
    if(source.complete===false||number(source.fbaFee)==null) {
      next.fbaFee='';next.digitalFbaBase='';next.syncMessage='配送费用仍有待确认项目，请核定后再同步，或手动填写完整费用。';return next;
    }
    next.fbaFee=round(source.fbaFee);next.digitalFbaBase=source.digitalFbaBase??source.fbaFee;
    next.syncedFbaFee=next.fbaFee;
    if(source.transactionPrice!=null&&(source.syncTransactionPrice||number(next.grossSellingPrice)==null)) next.grossSellingPrice=source.transactionPrice;
    next.syncMessage=source.syncTransactionPrice?'已同步优惠后单件成交价及配送费用。':'已同步当前尺寸、路线及费率版本的费用。';
    return next;
  }
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const select=(id,label,value,options)=>`<label class="profit-field"><span>${label}</span><select id="${id}">${options.map(([v,l])=>`<option value="${v}"${value===v?' selected':''}>${l}</option>`).join('')}</select></label>`;
  const field=(id,label,value)=>`<label class="profit-field"><span>${label}</span><input id="${id}" type="number" min="0" step="0.01" value="${escape(value)}" /></label>`;
  function renderEstimatorPanel(options) {
    const state=createProfitState({country:options.state.country,feeVersion:options.state.feeVersion},options.state);
    const extra=select('profitCountry','销售站点 / 币种',state.country,Object.entries(countries).map(([c,[label,currency]])=>[c,`${label} · ${currency}`]))+
      select('profitReferralCategory','佣金计费规则',state.referralCategory,[['manual','手动比例及最低佣金'],['home-linen','家用纺织品与地毯'],['3d-printer','3D 打印机']])+
      field('profitReferralMinimum',`手动规则最低佣金 (${state.currency})`,state.referralMinimum)+
      select('profitSellerCountry','公司主体所在地',state.sellerCountry,[['OTHER','中国等其他国家 / 地区'],['UK','英国'],['FR','法国'],['IT','意大利'],['ES','西班牙']])+
      select('profitDigitalMode','数字服务费',state.digitalMode,[['auto','按主体与销售站点估算'],['manual','手动输入本件金额'],['off','已包含在手填费用中 / 不计入']])+
      field('profitDigitalFbaBase',`数字服务费 FBA 基数 (${state.currency})`,state.digitalFbaBase)+
      field('profitManualDigitalFee',`手动数字服务费 (${state.currency})`,state.manualDigitalFee)+
      `<p class="eu-profit-help">${escape(state.syncMessage||'VAT 默认采用该站标准税率，可按商品修改。汇率为参考值；SEK / PLN 请填写实际核算汇率。')}<br>数字服务费与燃油费分列；自动基数采用同步的配送基础费减已知折扣，附加费叠加口径需按账单核对，可改基数或手填金额。</p>`;
    let html=core.renderEstimatorPanel({...options,state,extraFieldsHtml:extra,explanation:'毛利率 = 单件利润 ÷ 含税成交售价；费用表金额按未含服务 VAT 计入。'});
    html=html.replace('<span>汇率</span>',`<span>汇率（1 ${state.currency} 折合人民币）</span>`);
    html=html.replace('id="profitReferralRate"',`id="profitReferralRate"${state.referralCategory!=='manual'?' disabled':''}`);
    return html;
  }
  const api={getProfitDefaults,createProfitState,calculateGrossMargin,syncEstimatorFields,renderEstimatorPanel,countries,digitalRates,calculateChargeableWeightKg:core.calculateChargeableWeightKg};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  root.FBA_EU_PROFIT=api;
})(typeof globalThis!=='undefined'?globalThis:window);
