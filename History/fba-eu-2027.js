(function (root) {
  'use strict';
  const data = typeof module !== 'undefined' && module.exports ? require('./fba-eu-2027-data.js') : root.FBA_EU_2027_DATA;
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const number = v => v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v);
  const currencies = {UK:'GBP',SE:'SEK',PL:'PLN'};
  const eu4 = ['DE','FR','IT','ES'];
  const countries = ['UK',...eu4,'NL','SE','PL','BE','IE'];
  const definitions = [
    ['light-envelope','Light envelope',[33,23,2.5],0.1,null,0,[.02,.04,.06,.08,.1],'unit'],
    ['standard-envelope','Standard envelope',[33,23,2.5],.46,null,5,[.21,.46],'unit'],
    ['large-envelope','Large envelope',[33,23,4],.96,null,7,[.96],'unit'],
    ['extra-large-envelope','Extra-large envelope',[33,23,6],.96,null,8,[.96],'unit'],
    ['small-parcel','Small parcel',[35,25,12],3.9,3.9,9,[.15,.4,.9,1.4,1.9,3.9],'max'],
    ['standard-parcel','Standard parcel',[45.5,34,26.4],12.3,8.2,15,[.15,.4,.9,1.4,1.9,2.9,3.9,5.9,8.9,12.3],'max'],
    ['standard-oversize','Standard oversize',[101,60,60],15,72.72,25,[3,6,12,Infinity],'max'],
    ['standard-oversize-large','Standard oversize large',[120,60,60],15,86.4,29,[2,11,20,Infinity],'max'],
    ['standard-oversize-heavy','Standard oversize heavy',[120,60,60],23,86.4,33,[16,22,Infinity],'max'],
    ['bulky-oversize','Bulky oversize',null,23,126,36,[9,14,20,35,Infinity],'max'],
    ['heavy-oversize','Heavy oversize',null,31.5,126,41,[31.5],'max'],
    ['special-oversize','Special oversize',null,Infinity,null,43,[30,40,50,60],'unit']
  ].map(([key,label,maxDims,maxUnitWeightKg,maxDimWeightKg,start,bands,shippingWeight]) => ({key,label,maxDims,maxUnitWeightKg,maxDimWeightKg,start,bands,shippingWeight}));
  const selected = [
    ['small-parcel-1','Small parcel 1',[35,25,7],3.9],['small-parcel-2','Small parcel 2',[35,25,9],3.9],
    ['small-parcel-3','Small parcel 3',[35,25,12],3.9],['medium-parcel-1','Medium parcel 1',[40,30,6],12.3],
    ['medium-parcel-2','Medium parcel 2',[40,30,20],12.3],['large-parcel-1','Large parcel 1',[45,34,10],12.3],
    ['large-parcel-2','Large parcel 2',[45,34,26],12.3]
  ].map(([key,label,maxDims,maxUnitWeightKg],index)=>({key,label,maxDims,maxUnitWeightKg,index,shippingWeight:'unit',selected:true}));
  const fits = (dims,max) => !max || dims.every((d,i)=>d<=max[i]+1e-9);
  const ceiling = n => Math.ceil(n-1e-9);

  function classify(input, forceUnit=false) {
    const dims=[input.length,input.width,input.height].sort((a,b)=>b-a);
    const weight=number(input.weightKg), dim=dims.reduce((a,b)=>a*b,1)/5000;
    if (![...dims,weight].every(v=>Number.isFinite(v)&&v>0)) return null;
    let tier;
    if(weight>31.5 || dims[0]>175 || dims[0]+2*dims[1]+2*dims[2]>360) tier=definitions[11];
    else {
      tier=definitions.slice(0,4).find(t=>fits(dims,t.maxDims)&&weight<=t.maxUnitWeightKg);
      if(!tier && input.selectedCategory && !forceUnit) tier=selected.find(t=>fits(dims,t.maxDims)&&weight<=t.maxUnitWeightKg);
      if(!tier) tier=definitions.slice(4,11).find(t=>fits(dims,t.maxDims)&&weight<=t.maxUnitWeightKg&&dim<=t.maxDimWeightKg+1e-9);
    }
    if(!tier) return null;
    const shippingWeightKg=forceUnit || tier.shippingWeight==='unit' ? weight:Math.max(weight,dim);
    let band=tier.bands?.findIndex(limit=>shippingWeightKg<=limit+1e-9);
    if(band===-1) band=tier.bands.length-1;
    return {...tier,dims,dimWeightKg:dim,shippingWeightKg,basis:shippingWeightKg>weight?'dimensional':'unit',row:tier.selected?null:tier.start+band};
  }

  function route(input) {
    const {origin,destination}=input, currency=currencies[destination]||'EUR';
    if(!countries.includes(origin)||!countries.includes(destination)) return {error:'请选择支持的库存国和销售站点。'};
    const promo=input.irelandRate==='promotional';
    const local=origin===destination || (input.panEu && origin!=='UK' && destination!=='UK');
    if(local) return {mode:'local',label:origin===destination?'本地配送':'Pan-EU 本地配送',currency,
      column:destination==='DE'&&input.cepEnrolled?'CEP':destination,ieKey:promo?'localPromo':'local',selectedIe:promo?'IE_PROMO':'IE'};
    if(origin==='UK') {
      if(destination==='IE') return {mode:'remote',label:'Remote UK → IE',currency,column:'UK_IE',ieKey:'remote'};
      const column=eu4.includes(destination)?'UK_EU4':['NL','BE'].includes(destination)?'UK_NL_BE':destination==='SE'?'UK_SE':null;
      return {mode:'remote',label:`Remote UK → ${destination}`,currency,column};
    }
    if(destination==='UK') return {mode:'remote',label:`Remote ${origin} → UK`,currency,column:eu4.includes(origin)?'EU4_UK':null};
    let column=eu4.includes(destination)?'EU4':['NL','BE'].includes(destination)?'NL_BE':destination;
    if(destination==='DE'&&!input.cepEnrolled) column='DE';
    return {mode:'efn',label:'欧洲配送网络 EFN',currency,column,ieKey:promo?'efnPromo':'efn',selectedIe:promo?'IE_PROMO':'IE'};
  }

  function tableFor(input,r,low) {
    if(input.destination==='IE') {
      const key=low?'low'+r.ieKey[0].toUpperCase()+r.ieKey.slice(1):r.ieKey;
      return data.ireland[key];
    }
    return r.mode==='local' ? (low?data.lowPrice:data.local)[r.column] : data.crossBorder[r.column];
  }

  function base(input,r,low=false) {
    const tier=classify({...input,selectedCategory:low?false:input.selectedCategory},low);
    if(!tier) return {error:'尺寸或重量超出已公布的尺寸档条件，请核实包装数据。'};
    let amount;
    if(tier.selected) {
      let key=r.column;
      if(r.mode==='efn') key=input.destination==='DE'?(input.cepEnrolled?'CEP':'DE'):input.destination;
      if(input.destination==='IE'&&r.mode!=='remote') key=r.selectedIe;
      const pair=(r.mode==='local'?data.selectedLocal:data.selectedCross)[key]?.[tier.index];
      if(pair?.every(v=>v!=null)) amount=round(pair[0]+Math.max(0,ceiling((input.weightKg-.1)/.1))*pair[1]);
    } else {
      const table=tableFor(input,r,low);
      amount=table?.[tier.row];
      if(amount!=null && tier.key==='heavy-oversize' && tier.shippingWeightKg>31.5) {
        const increment=table[tier.start+1];
        amount=increment==null?null:round(amount+ceiling(tier.shippingWeightKg-31.5)*increment);
      }
      if(amount!=null && tier.key==='special-oversize' && input.weightKg>60) {
        const increment=table[tier.start+4];
        amount=increment==null?null:round(amount+ceiling(input.weightKg-60)*increment);
      }
    }
    const manual=number(input.manualBaseFee);
    if(manual!=null && manual>=0 && !low) amount=manual;
    if(amount==null) return {error:tier.selected&&r.mode==='remote'&&['UK_EU4','EU4_UK'].includes(r.column)
      ? '指定类目 Remote 的官方 Q/R 列方向及币种待核实，请填写已核定的本件基础费。'
      : `当前路线的 ${tier.label} 没有明确报价，请填写已核定的本件基础费。`,tier};
    return {amount,tier,manual:manual!=null&&!low};
  }

  function lowPriceEligible(input) {
    const price=number(input.price),threshold=input.destination==='SE'?230:input.destination==='PL'?85:20;
    return price!=null&&price>=0&&price<=threshold && input.weightKg<=.4 && fits([input.length,input.width,input.height].sort((a,b)=>b-a),[35,25,12]);
  }

  function calculate(input) {
    const originalPrice=number(input.price),offer=['virtual','buy-x-get-y'].includes(input.multiUnitOffer);
    let transactionPrice=originalPrice;
    if(offer) {
      if(!Number.isInteger(Number(input.quantity))||Number(input.quantity)<2) return {error:'同 ASIN 件数须为至少 2 件的整数。'};
      if(originalPrice==null||originalPrice<=0||number(input.discountPercent)==null||input.discountPercent<0||input.discountPercent>=100) return {error:'请填写原单件含税售价和 0 至不足 100% 的折扣比例。'};
      transactionPrice=round(originalPrice*(1-Number(input.discountPercent)/100));
    }
    input={...input,price:transactionPrice};
    for(const field of ['manualBaseFee','manualFuelFee','manualSippDiscount','manualPackagingFee','manualMultiDiscount','manualPanEuFee']) {
      if(input[field]!=null&&input[field]!==''&&(number(input[field])==null||Number(input[field])<0)) return {error:'人工核定费用必须为不小于 0 的有效金额。'};
    }
    const r=route(input);
    if(r.error) return {error:r.error};
    let usingLowPrice=Boolean(input.useLowPrice&&lowPriceEligible(input)&&number(input.manualBaseFee)==null);
    const standard=base(input,r), low=usingLowPrice?base(input,r,true):null;
    const primary=usingLowPrice?low:standard;
    if(primary.error) return {error:primary.error,route:r};
    const t=primary.tier,breakdown=[],notes=[],pending=[];
    const add=(label,amount,kind='plus',detail='')=>breakdown.push({label,amount:round(amount),kind,detail,currency:r.currency});
    const uncertain=text=>{pending.push(text);notes.push({type:'warn',text});};
    if(number(input.price)!=null&&!lowPriceEligible(input)) notes.push({type:'info',text:'未满足低价 FBA 的售价、35 × 25 × 12 cm 或 400g 实重条件，使用普通费率。'});
    if(input.origin==='DE'&&!input.cepEnrolled&&input.destination!=='DE') add('CEP 未参加附加费',r.currency==='SEK'?2.5:r.currency==='PLN'?1.15:.26,'plus','德国库存未参加中欧计划。');
    if(input.hazmat) add('锂电 / 危险品处理费',r.currency==='SEK'?1:r.currency==='PLN'?.4:.1);

    if(input.sipp&&!input.hazmat&&input.weightKg<=23) {
      const manual=number(input.manualSippDiscount);
      if(t.selected || r.mode==='remote') {
        if(manual!=null) add('SIPP 减免',manual,'minus','人工核定的每件减免。');
        else if(t.selected || t.row<25) uncertain('该指定类目或 Remote 路线的 SIPP 减免需人工核定，尚未计入。');
      } else if(t.row>=8&&t.row<=24) {
        const index=t.row-8;
        const discount=data.sipp[usingLowPrice?'lowPrice':'standard'][input.destination]?.[index];
        if(discount!=null) add('SIPP 减免',manual??discount,'minus','已确认认证生效日期及本批库存满足优惠条件。');
      }
    }
    const ordinaryOversize=!t.selected&&t.row>=25&&t.row<=40;
    if(ordinaryOversize&&!input.sipp&&!input.hazmat) {
      const manual=number(input.manualPackagingFee);
      if(input.packagingStatus==='exempt') notes.push({type:'info',text:'已选择包装费豁免，本次不计包装费。'});
      else if(manual!=null) add('大件包装费',manual,'plus','人工核定。');
      else if(input.packagingStatus==='unknown'||r.mode==='remote') uncertain('大件包装费适用状态或跨境规则待核定，尚未计入。');
      else add('大件包装费',data.sipp.packaging[input.destination][t.row-25],'plus','按符合包装费适用条件、未通过 SIPP 认证的商品估算。');
    }
    if(input.sipp&&input.hazmat) notes.push({type:'warn',text:'危险品不自动应用 SIPP 优惠或大件包装费，按豁免情况核对。'});

    if(offer && input.discountPercent>=5) {
      if(r.mode!=='local'||(!t.selected&&t.row>=25)) notes.push({type:'info',text:'本件路线或大件档不在已公布多件减免表内；利润仍按优惠后成交单价计算。'});
      else if(t.selected) {
        const manual=number(input.manualMultiDiscount);
        if(manual==null) uncertain('指定类目多件减免的档位对应关系待核定，尚未计入。');
        else add('同 ASIN 多件减免',manual,'minus','人工核定的每件减免。');
      } else {
        const column=input.quantity>=25?3:input.quantity>=10?2:input.quantity>=5?1:0;
        add('同 ASIN 多件减免',number(input.manualMultiDiscount)??data.multiUnit[usingLowPrice?'lowPrice':'standard'][r.currency][t.row][column],'minus',`${input.quantity} 件，每件优惠；成交单价 ${transactionPrice.toFixed(2)} ${r.currency}。`);
      }
    } else if(offer) notes.push({type:'info',text:'成交折扣不足 5%，本次不享受 FBA 多件减免。'});

    if(input.panEu&&r.mode==='local'&&!t.selected&&t.row>=25&&t.row<=41&&(input.origin!==input.destination||input.panEuSurchargeStatus==='applicable'||number(input.manualPanEuFee)!=null)) {
      const status=input.panEuSurchargeStatus||'unknown',manual=number(input.manualPanEuFee);
      if(status==='exempt') notes.push({type:'info',text:'泛欧大件附加费：按已确认豁免或不适用处理。'});
      else if(manual!=null) add('泛欧大件附加费',manual,'plus','人工核定。');
      else if(status==='applicable'&&data.panEu[input.destination]) {
        let amount=data.panEu[input.destination][t.row-25];
        if(t.key==='heavy-oversize'&&t.shippingWeightKg>31.5) amount+=ceiling(t.shippingWeightKg-31.5)*data.panEu[input.destination][17];
        add('泛欧大件附加费',amount,'plus','已确认库存分布条件及豁免情况。');
      } else uncertain('泛欧大件附加费需确认库存分布、销售国家和豁免；未核定部分尚未计入。');
    }

    if(input.lowInventory && input.panEu && r.mode==='local' && eu4.includes(input.destination) && (t.selected||t.row<25)) {
      const exemptions=['new-seller','new-fnsku','weekly-sales','category'];
      if(exemptions.includes(input.lowInventoryExemption)) notes.push({type:'info',text:'低库存费：按已选择的豁免条件处理。'});
      else if(input.lowInventoryExemption!=='none') uncertain('请确认低库存费的卖家、FNSKU、销量及类目豁免状态。');
      else {
        let band=input.lowInventoryBand;
        const date=String(input.assessmentDate||'');
        if(!/^2027-\d{2}-\d{2}$/.test(date)||date<'2027-01-15') uncertain('请选择 2027-01-15 起的低库存评估日期。');
        else {
          if(date<'2027-04-01') {
            const short=number(input.dos30),long=number(input.dos90);
            if(short==null||long==null||short<0||long<0) band='unknown';
            else {const days=Math.max(short,long);band=days<14?'lt14':days<21?'lt21':days<28?'lt28':'none';}
          }
          if(!['lt14','lt21','lt28','none'].includes(band)) uncertain('低库存费待确认：4 月起按前后各四周实际出货评估，可手动选择已确认或用于情景估算的档位。');
          else if(band!=='none') {
            const rates=t.key==='light-envelope'?[.27,.18,.16]:t.key==='standard-envelope'?[.41,.25,.18]:t.key==='standard-parcel'||(t.selected&&t.index>=3)?[.67,.35,.21]:[.46,.27,.18];
            add('泛欧低库存费',rates[['lt14','lt21','lt28'].indexOf(band)],'plus',date<'2027-04-01'?'按过去 30/90 天供货天数判断。':'按手动选定的档位估算，不代表系统已完成未来四周评估。');
          }
        }
      }
    }
    const discount=breakdown.filter(x=>x.kind==='minus').reduce((a,b)=>a+b.amount,0);
    if(t.key==='heavy-oversize'&&t.shippingWeightKg>31.5&&number(input.manualBaseFee)==null) {
      notes.push({type:'warn',text:'Heavy oversize 超过 31.5kg 的部分暂按整公斤向上取整估算；附件未明确小数递增规则，可在人工核价中填写账单确认金额。'});
    }
    if(discount>primary.amount) return {error:'减免合计超过基础配送费，请核对人工输入。'};
    const manualFuel=number(input.manualFuelFee);
    const fuelAmount=input.fuelLogisticsSurcharge?manualFuel??round(primary.amount*.02):0;
    const adjusted=breakdown.length>0;
    const fuelLogistics={label:'燃油与物流附加费',applicable:true,rate:.02,enabled:!!input.fuelLogisticsSurcharge,applied:!!input.fuelLogisticsSurcharge,amount:fuelAmount,
      detail:manualFuel!=null?'使用人工核定燃油费。':adjusted?'暂按基础配送费的 2% 估算；折扣及附加费叠加口径请以账单核对，可在人工核价中覆盖。':'按基础配送费的 2% 估算。'};
    if(input.fuelLogisticsSurcharge&&adjusted&&manualFuel==null) notes.push({type:'warn',text:fuelLogistics.detail});
    const total=round(primary.amount+fuelAmount+breakdown.reduce((sum,x)=>sum+(x.kind==='minus'?-x.amount:x.amount),0));
    return {version:'2027-nonpeak',effectiveDate:'2027-01-15',route:r,tier:t,currency:r.currency,
      primaryTotal:total,primaryLabel:pending.length?'已知费用小计 · 待核定费用尚未计入':'2027 淡季 · 2027-01-15 起',
      sizeLabel:t.label,sizeMeta:`${t.dims.join(' × ')} cm`,shippingWeightLabel:`${t.shippingWeightKg.toFixed(3)} kg`,
      weightMeta:`实重 ${Number(input.weightKg).toFixed(3)} kg；体积重 ${t.dimWeightKg.toFixed(3)} kg；${t.basis==='unit'?'按实重':'按体积重'}计费`,
      baseFeeTitle:usingLowPrice?'Low-price 基础费':'基础配送费',baseFeeDetail:primary.manual?'人工核定基础费':`${r.label} · 2027 费率`,baseFeeAmount:primary.amount,
      festiveSeasonPeak:{enabled:false,applied:false,label:'费率版本',detail:'2027 淡季，2027-01-15 起生效。'},
      fuelLogistics,altFee:usingLowPrice&&!standard.error?{title:'普通配送基础费对比',detail:r.label,amount:standard.amount,currency:r.currency}:null,
      breakdown,notes,usingLowPrice,transactionPrice,complete:!pending.length,pending,
      digitalFbaBase:round(primary.amount-discount),estimatedFuel:!!(input.fuelLogisticsSurcharge&&adjusted&&manualFuel==null),
      profitMarket:r.currency==='GBP'?'UK':'EU',profitMarketLabel:input.destination};
  }
  const api={calculate,classify,route,lowPriceEligible,definitions,selected,round,number};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  root.FBA_EU_2027=api;
})(typeof globalThis!=='undefined'?globalThis:window);
