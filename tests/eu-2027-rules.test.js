const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../History/fba-eu-2027.js');
const input=(extra={})=>({length:30,width:20,height:8,weightKg:.3,origin:'UK',destination:'UK',cepEnrolled:true,useLowPrice:true,price:null,fuelLogisticsSurcharge:false,packagingStatus:'eligible',...extra});

test('ten local currencies use their own 2027 price columns, including Ireland standard and promotion',()=>{
  for(const [country,amount,currency] of [['UK',2.89,'GBP'],['DE',3.15,'EUR'],['FR',6.04,'EUR'],['IT',5.24,'EUR'],['ES',4.28,'EUR'],['NL',4.50,'EUR'],['SE',52.68,'SEK'],['PL',4.21,'PLN'],['BE',4.78,'EUR'],['IE',4.93,'EUR']]) {
    const result=engine.calculate(input({origin:country,destination:country}));
    assert.equal(result.baseFeeAmount,amount,country);assert.equal(result.currency,currency,country);
  }
  assert.equal(engine.calculate(input({origin:'IE',destination:'IE',irelandRate:'promotional'})).baseFeeAmount,2.46);
});

test('four oversize tiers respect side, unit weight, girth and fixed band boundaries',()=>{
  const check=(extra,key,amount)=>{const r=engine.calculate(input(extra));assert.equal(r.tier.key,key);assert.equal(r.baseFeeAmount,amount);};
  check({length:101,width:50,height:5,weightKg:15},'standard-oversize',6.68);
  check({length:101.01,width:50,height:5,weightKg:15},'standard-oversize-large',6.63);
  check({length:101,width:50,height:5,weightKg:15.001},'standard-oversize-heavy',6.62);
  check({length:120.001,width:50,height:5,weightKg:10},'bulky-oversize',12.84);
  check({length:100,width:60.001,height:5,weightKg:10},'bulky-oversize',12.84);
  check({length:180,width:40,height:30,weightKg:61},'special-oversize',42.85);
  assert.equal(engine.classify(input({length:120,width:60,height:60,weightKg:23})).key,'standard-oversize-heavy');
});

test('ordinary large item packaging depends on eligibility, not only the SIPP checkbox',()=>{
  const item=input({length:100,width:50,height:5,weightKg:8});
  assert.equal(engine.calculate(item).primaryTotal,7);
  assert.equal(engine.calculate({...item,sipp:true}).primaryTotal,5.52);
  assert.equal(engine.calculate({...item,packagingStatus:'exempt'}).primaryTotal,5.52);
  assert.equal(engine.calculate({...item,hazmat:true}).primaryTotal,5.62);
  const unknown=engine.calculate({...item,packagingStatus:'unknown'});
  assert.equal(unknown.complete,false);assert.ok(unknown.pending.length);
});

test('SIPP discounts extend to Poland and Ireland while ordinary envelopes have no discount',()=>{
  assert.equal(engine.calculate(input({origin:'PL',destination:'PL',sipp:true})).primaryTotal,4.13);
  assert.equal(engine.calculate(input({origin:'IE',destination:'IE',sipp:true,irelandRate:'promotional'})).primaryTotal,2.38);
  assert.equal(engine.calculate(input({length:30,width:20,height:2,weightKg:.1,sipp:true})).primaryTotal,1.92);
  const pending=engine.calculate(input({selectedCategory:true,sipp:true}));
  assert.equal(pending.complete,false);
  assert.equal(engine.calculate(input({selectedCategory:true,sipp:true,manualSippDiscount:.08})).complete,true);
});

test('low-price uses actual weight and all-category thresholds, stopping at 400g',()=>{
  const r=engine.calculate(input({destination:'FR',origin:'FR',price:18.99,lowPriceSpecial:true}));
  assert.equal(r.usingLowPrice,true);assert.equal(r.baseFeeAmount,4.84);assert.equal(r.tier.shippingWeightKg,.3);
  assert.equal(engine.calculate(input({price:20,weightKg:.4})).usingLowPrice,true);
  assert.equal(engine.calculate(input({price:20,weightKg:.400001})).usingLowPrice,false);
});

test('specified categories use ceiling 100g blocks and retain their own dimensional limit',()=>{
  assert.equal(engine.calculate(input({origin:'DE',destination:'DE',width:24,height:6,selectedCategory:true})).baseFeeAmount,3.24);
  assert.equal(engine.calculate(input({origin:'DE',destination:'DE',width:24,height:6,weightKg:.300001,selectedCategory:true})).baseFeeAmount,3.29);
  const r=engine.calculate(input({length:45.2,width:34,height:26.2,weightKg:8,selectedCategory:true}));
  assert.equal(r.tier.key,'standard-parcel');assert.equal(r.baseFeeAmount,3.34);
});

test('cross-border routes use dedicated tables and never infer ambiguous Q/R prices',()=>{
  assert.equal(engine.calculate(input({origin:'DE',destination:'FR'})).baseFeeAmount,9.28);
  assert.equal(engine.calculate(input({destination:'BE'})).baseFeeAmount,10.13);
  assert.equal(engine.calculate(input({origin:'DE',destination:'UK'})).baseFeeAmount,4.86);
  assert.match(engine.calculate(input({destination:'FR',selectedCategory:true})).error,/Q\/R/);
  assert.equal(engine.calculate(input({destination:'FR',selectedCategory:true,manualBaseFee:9.50})).baseFeeAmount,9.5);
  assert.match(engine.calculate(input({origin:'DE',destination:'DE',length:180,weightKg:35})).error,/报价/);
});

test('multi-unit discounts require the eligible offer, quantity and at least 5 percent price reduction',()=>{
  const offer=input({price:40,multiUnitOffer:'virtual',quantity:2,discountPercent:5});
  const r=engine.calculate(offer);
  assert.equal(r.primaryTotal,2.42);assert.equal(r.transactionPrice,38);
  assert.equal(engine.calculate({...offer,quantity:5}).primaryTotal,2.14);
  assert.equal(engine.calculate({...offer,manualMultiDiscount:0}).primaryTotal,2.89);
  assert.equal(engine.calculate({...offer,discountPercent:4.99}).primaryTotal,2.89);
  assert.equal(engine.calculate({...offer,multiUnitOffer:'none'}).primaryTotal,2.89);
  assert.equal(engine.calculate({...offer,destination:'FR'}).primaryTotal,8.72);
  assert.equal(engine.calculate({...offer,quantity:2.5}).error.includes('整数'),true);
});

test('Pan-EU oversize charges require confirmed applicability and are separate from packaging',()=>{
  const item=input({origin:'DE',destination:'FR',panEu:true,length:100,width:50,height:5,weightKg:8,sipp:true});
  assert.equal(engine.calculate({...item,panEuSurchargeStatus:'exempt'}).primaryTotal,9);
  assert.equal(engine.calculate({...item,panEuSurchargeStatus:'applicable'}).primaryTotal,11.57);
  assert.equal(engine.calculate({...item,panEuSurchargeStatus:'unknown'}).complete,false);
});

test('April low inventory assessment does not reuse 30/90 days and respects exemptions',()=>{
  const item=input({origin:'DE',destination:'FR',panEu:true,lowInventory:true,lowInventoryExemption:'none',assessmentDate:'2027-04-01',dos30:1,dos90:1});
  assert.equal(engine.calculate(item).complete,false);
  assert.equal(engine.calculate({...item,lowInventoryBand:'lt14'}).primaryTotal,6.50);
  assert.equal(engine.calculate({...item,lowInventoryBand:'lt21'}).primaryTotal,6.31);
  assert.equal(engine.calculate({...item,lowInventoryBand:'none'}).primaryTotal,6.04);
  assert.equal(engine.calculate({...item,lowInventoryExemption:'weekly-sales'}).primaryTotal,6.04);
  assert.equal(engine.calculate({...item,assessmentDate:'2027-03-31'}).primaryTotal,6.50);
  assert.equal(engine.calculate({...item,assessmentDate:'2027-03-31',dos90:28}).primaryTotal,6.04);
});

test('explicit manual zero is valid and manual fuel override is not added twice',()=>{
  const r=engine.calculate(input({fuelLogisticsSurcharge:true,manualFuelFee:0}));
  assert.equal(r.primaryTotal,2.89);
  assert.equal(engine.calculate(input({fuelLogisticsSurcharge:true,manualFuelFee:.20})).primaryTotal,3.09);
});
