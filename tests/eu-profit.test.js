const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file=path.resolve(__dirname,'../History/fba-eu-profit.js');
const profit=fs.existsSync(file)?require(file):require('../History/profit-estimator.js');
const state=(extra={})=>({market:'UK',country:'UK',currency:'GBP',feeVersion:'2027-nonpeak',grossSellingPrice:120,vat:20,referralRate:15,referralCategory:'manual',referralMinimum:0,fbaFee:10,digitalFbaBase:10,chargeableWeightKg:1,firstLegPriceRmbPerKg:0,productCostRmb:0,exchangeRate:9,sellerCountry:'OTHER',digitalMode:'auto',...extra});

test('EU defaults distinguish every country and do not reuse EUR conversion for PLN or SEK',()=>{
  const pl=profit.createProfitState({country:'PL'});
  assert.equal(pl.currency,'PLN');assert.equal(pl.vat,23);assert.equal(pl.exchangeRate,'');
  const se=profit.createProfitState({country:'SE'});
  assert.equal(se.currency,'SEK');assert.equal(se.vat,25);assert.equal(se.exchangeRate,'');
  const de=profit.createProfitState({country:'DE'});
  assert.equal(de.currency,'EUR');assert.equal(de.vat,19);
  const fr=profit.createProfitState({country:'FR'}, {...de,vat:7,exchangeRate:8.1,grossSellingPrice:99});
  assert.equal(fr.vat,20);assert.equal(fr.grossSellingPrice,'');
});

test('digital fees use Amazon fees as the base and profit margin keeps the gross sale denominator',()=>{
  const uk=profit.calculateGrossMargin(state());
  assert.equal(uk.success,true);assert.equal(uk.referralFee,18);assert.equal(uk.digitalServiceFee,.56);
  assert.equal(uk.grossProfit,71.44);assert.equal(uk.grossMarginPercent,59.53);
  const it=profit.calculateGrossMargin(state({country:'IT',currency:'EUR'}));
  assert.equal(it.digitalServiceFee,.54);
  const ie=profit.calculateGrossMargin(state({country:'IE',currency:'EUR',sellerCountry:'FR'}));
  assert.equal(ie.digitalServiceFee,0);
});

test('new referral categories handle gross price thresholds, minimums and stepped rates',()=>{
  assert.equal(profit.calculateGrossMargin(state({country:'PL',referralCategory:'home-linen',grossSellingPrice:85})).referralFee,6.8);
  assert.equal(profit.calculateGrossMargin(state({country:'PL',referralCategory:'home-linen',grossSellingPrice:100})).referralFee,10);
  assert.equal(profit.calculateGrossMargin(state({country:'DE',referralCategory:'3d-printer',grossSellingPrice:300})).referralFee,29);
  assert.equal(profit.calculateGrossMargin(state({country:'PL',referralCategory:'3d-printer',grossSellingPrice:1000})).referralFee,90);
  assert.equal(profit.calculateGrossMargin(state({grossSellingPrice:1,referralCategory:'home-linen'})).referralFee,.25);
  assert.equal(profit.calculateGrossMargin(state({grossSellingPrice:20,referralCategory:'home-linen',feeVersion:'2026-peak'})).referralFee,3);
});

test('manual digital fees replace automatic fees, with zero explicitly supported',()=>{
  assert.equal(profit.calculateGrossMargin(state({digitalMode:'manual',manualDigitalFee:0})).digitalServiceFee,0);
  assert.equal(profit.calculateGrossMargin(state({digitalMode:'manual',manualDigitalFee:2})).grossProfit,70);
  assert.equal(profit.calculateGrossMargin(state({digitalMode:'manual',manualDigitalFee:''})).success,false);
  assert.equal(profit.calculateGrossMargin(state({vat:1,digitalMode:'off'})).netSellingPrice,118.81);
});

test('sync preserves manual costs but uses discounted transaction price and prevents incomplete fee sync',()=>{
  const current=state({vat:5,exchangeRate:8,productCostRmb:120,firstLegPriceRmbPerKg:9});
  const source={country:'UK',currency:'GBP',market:'UK',fbaFee:2.42,complete:true,digitalFbaBase:2.42,transactionPrice:38,syncTransactionPrice:true,lengthCm:30,widthCm:20,heightCm:8,actualWeightKg:.3,feeVersion:'2027-nonpeak'};
  const result=profit.syncEstimatorFields(current,source);
  assert.equal(result.grossSellingPrice,38);assert.equal(result.fbaFee,2.42);assert.equal(result.chargeableWeightKg,.8);
  assert.equal(result.productCostRmb,120);assert.equal(result.firstLegPriceRmbPerKg,9);assert.equal(result.vat,5);assert.equal(result.exchangeRate,8);
  assert.equal(profit.syncEstimatorFields(current,{...source,complete:false}).fbaFee,'');
});
