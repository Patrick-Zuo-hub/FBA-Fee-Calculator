const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCalculator, setCommonInput, submit } = require('./helpers/eu-calculator.cjs');

// Literal expectations from Amazon's 2027 Local and PanEU workbook, rows 12/16/28.
test('European page defaults to 2027, with the complete 2026 peak rules still selectable', () => {
  const { elements: e, context } = loadCalculator();
  setCommonInput(e, {origin:'UK', destination:'UK', weight:0.9});
  submit(e);
  assert.equal(context.__lastResultView.baseFeeAmount, 2.79);
  e['festive-season-peak'].checked = true;
  submit(e);
  assert.equal(context.__lastResultView.baseFeeAmount, 3.15);
  e['festive-season-peak'].checked = false;
  submit(e);
  assert.equal(context.__lastResultView.baseFeeAmount, 2.79);
});

test('expanded 2027 standard parcel boundary changes the tier and removes oversize packaging', () => {
  const { elements: e, context } = loadCalculator();
  setCommonInput(e, {origin:'UK', destination:'UK', weight:8});
  e.length.value='45.2'; e.width.value='34'; e.height.value='26.2';
  submit(e);
  assert.equal(context.__lastResultView.sizeLabel, 'Standard parcel');
  assert.equal(context.__lastResultView.primaryTotal, 3.34);
  e['festive-season-peak'].checked=true;
  submit(e);
  assert.equal(context.__lastResultView.sizeLabel, 'Standard oversize light');
  assert.equal(context.__lastResultView.primaryTotal, 6.97);
});

test('800g envelope cannot receive low-price pricing despite the rate table having a 960g row', () => {
  const { elements: e, context } = loadCalculator();
  setCommonInput(e,{origin:'UK',destination:'UK',weight:0.8});
  e.length.value='30';e.width.value='20';e.height.value='3';e.price.value='15';
  e['use-low-price'].checked=true;
  submit(e);
  assert.equal(context.__lastResultView.baseFeeAmount,2.65);
  assert.doesNotMatch(context.__lastResultView.baseFeeTitle,/Low-price/);
});

test('profit sync recalculates the current country and dimensions before using any amount',()=>{
  const {elements:e,context}=loadCalculator();
  setCommonInput(e,{origin:'UK',destination:'UK',weight:.9});submit(e);
  setCommonInput(e,{origin:'PL',destination:'PL',weight:.3});
  e.length.value='30';e.width.value='20';e.height.value='8';
  const source=context.buildProfitSyncSource();
  assert.equal(source.fbaFee,4.21);assert.equal(source.currency,'PLN');assert.equal(source.country,'PL');
});

test('a record without a version restores its old 2026 rules, while a new submit uses 2027',()=>{
  const {elements:e,context}=loadCalculator();
  setCommonInput(e,{origin:'UK',destination:'UK',weight:.9});
  const fields=context.historyInputs();
  context.restoreHistoryRecord({inputs:{fields},resultSummary:{totalFee:3.04},note:''});
  assert.equal(context.__lastResultView.baseFeeAmount,3.04);
  assert.equal(context.__lastResultView.version,'2026-nonpeak');
  submit(e);
  assert.equal(context.__lastResultView.baseFeeAmount,2.79);
});

test('a missing 2027 script cannot silently fall back to 2026 prices',()=>{
  const {elements:e,context}=loadCalculator();
  setCommonInput(e,{origin:'UK',destination:'UK',weight:.9});
  context.FBA_EU_2027=null;
  const markup=submit(e);
  assert.equal(context.__lastResultView,null);
  assert.match(markup,/2027.*加载/);
});

test('restoring a legacy record and loading the example discard unrelated manual fees and offers',()=>{
  const {elements:e,context}=loadCalculator();
  setCommonInput(e,{origin:'UK',destination:'UK',weight:.9});
  const fields=context.historyInputs().filter(f=>!['manualBaseFee','multiUnitOffer'].includes(f.name));
  e['manual-base-fee'].value='999';e['multi-unit-offer'].value='virtual';
  context.restoreHistoryRecord({inputs:{fields},resultSummary:{totalFee:3.04}});
  submit(e);
  assert.equal(context.__lastResultView.baseFeeAmount,2.79);
  e['manual-base-fee'].value='999';e['multi-unit-offer'].value='virtual';
  e['example-btn'].listeners.click();
  assert.equal(context.__lastResultView.baseFeeAmount,10.63);
});

test('2026 peak low-inventory estimate is opt-in and 800g remains ineligible for low-price',()=>{
  const {elements:e,context}=loadCalculator();
  setCommonInput(e,{origin:'DE',destination:'FR',weight:.9});
  e['festive-season-peak'].checked=true;e['pan-eu'].checked=true;
  e.dos30.value='10';e.dos90.value='10';
  submit(e);
  assert.equal(context.__lastResultView.breakdown.some(x=>/Inventory/.test(x.label)),false);
  e['low-inventory'].checked=true;submit(e);
  assert.equal(context.__lastResultView.breakdown.some(x=>/Inventory/.test(x.label)),true);
  e.length.value='30';e.width.value='20';e.height.value='3';e.weight.value='.8';e.price.value='9';
  e['use-low-price'].checked=true;submit(e);
  assert.doesNotMatch(context.__lastResultView.baseFeeTitle,/Low-price/);
});
