const test = require("node:test");
const assert = require("node:assert/strict");
const {loadCalculator,setCommonInput,submit}=require('./helpers/eu-calculator.cjs');
function setLocalUkSmallParcelInput(e){setCommonInput(e,{origin:'UK',destination:'UK',weight:.9});}
function setEfnSmallParcelInput(e){setCommonInput(e,{origin:'DE',destination:'FR',weight:.4});}
function setLocalUkOversizeInput(e){setCommonInput(e,{origin:'UK',destination:'UK',weight:1});e.length.value='61';e.width.value='46';e.height.value='46';}

test("EU local parcel uses the published festive peak fee only when enabled", () => {
  const { elements, context } = loadCalculator();
  setLocalUkSmallParcelInput(elements);

  const nonPeakMarkup = submit(elements);
  assert.equal(context.window.__lastResultView.primaryTotal, 2.79);
  assert.match(nonPeakMarkup, /Not applied/);

  elements["festive-season-peak"].checked = true;
  const peakMarkup = submit(elements);
  assert.equal(context.window.__lastResultView.primaryTotal, 3.15);
  assert.match(peakMarkup, /Applied/);
  assert.match(peakMarkup, /October 15, 2026 to January 14, 2027/);
  assert.match(
    peakMarkup,
    /Amazon's festive peak table excludes apparel\. This calculator does not collect an apparel flag, so apparel results require manual review\./
  );
});

test("EU EFN parcel uses its published festive peak fee", () => {
  const { elements, context } = loadCalculator();
  setEfnSmallParcelInput(elements);
  elements["festive-season-peak"].checked = true;

  submit(elements);
  assert.equal(context.window.__lastResultView.primaryTotal, 7.53);
});

test("2026 peak preserves its original oversize fallback independently of 2027", () => {
  const { elements, context } = loadCalculator();
  setLocalUkOversizeInput(elements);
  context.__legacyFeeVersion='2026-nonpeak';
  context.calculate();
  const nonPeak = context.window.__lastResultView.primaryTotal;
  elements["festive-season-peak"].checked = true;

  const peakMarkup = submit(elements);
  assert.equal(context.window.__lastResultView.primaryTotal, nonPeak);
  assert.match(peakMarkup, /Festive season peak/);
  assert.match(peakMarkup, /No published peak fee for this tier/);
  assert.match(peakMarkup, /non-peak fee used/);
});

test("EU low-price selection stays outside festive peak fees", () => {
  const { elements, context } = loadCalculator();
  setLocalUkSmallParcelInput(elements);
  elements.weight.value = "0.4";
  elements.price.value = "15";
  elements["use-low-price"].checked = true;
  elements["festive-season-peak"].checked = false;

  context.__legacyFeeVersion='2026-nonpeak';
  context.calculate();
  const nonPeakTotal = context.window.__lastResultView.primaryTotal;

  elements["festive-season-peak"].checked = true;
  const markup = submit(elements);

  assert.equal(context.window.__lastResultView.primaryTotal, nonPeakTotal);
  assert.equal(context.window.__lastResultView.festiveSeasonPeak.applied, false);
  assert.match(markup, /Low-price/);
  assert.match(markup, /Festive season peak/);
  assert.match(markup, /Low-price fee table is outside the published festive peak table/);
});

test("EU published peak metadata marks unchanged CEP large-envelope as applied", () => {
  const { elements, context } = loadCalculator();
  setCommonInput(elements, { origin: "DE", destination: "DE", weight: 0.9 });
  elements.length.value = "33";
  elements.width.value = "23";
  elements.height.value = "4";
  elements["cep-enrolled"].checked = true;
  elements["festive-season-peak"].checked = true;

  const markup = submit(elements);

  assert.equal(context.window.__lastResultView.primaryTotal, 2.78);
  assert.match(markup, /Applied/);
  assert.match(markup, /using published peak fee values for this tier/);
  assert.doesNotMatch(markup, /No published peak fee for this tier/);
});

test("2026 peak Special oversize uses actual weight and extends the last local band", () => {
  const { elements, context } = loadCalculator();
  for (const [country, weight, expected] of [
    ["FR", 60, 50.54], ["FR", 60.1, 51.03], ["FR", 61, 51.03],
    ["DE", 62, 52.71], ["UK", 62, 42.74], ["IT", 62, 34.12], ["ES", 62, 37.83]
  ]) {
    setCommonInput(elements, { origin: country, destination: country, weight });
    elements.length.value = "180";
    elements.width.value = "80";
    elements.height.value = "50";
    elements["cep-enrolled"].checked = false;
    elements["festive-season-peak"].checked = true;
    submit(elements);
    assert.equal(context.__lastResultView.baseFeeAmount, expected);
    assert.equal(context.__lastResultView.sizeLabel, "Special oversize");
  }
});

test("Special oversize shows an unavailable quote for CEP, EFN and Remote routes", () => {
  const { elements, context } = loadCalculator();
  for (const [origin, destination, message] of [
    ["DE", "DE", /中欧计划（CEP）栏未列出/],
    ["DE", "FR", /EFN \/ Remote 表里没有 Special oversize/],
    ["UK", "FR", /EFN \/ Remote 表里没有 Special oversize/],
    ["FR", "UK", /EFN \/ Remote 表里没有 Special oversize/]
  ]) {
    setCommonInput(elements, { origin, destination, weight: 35 });
    elements["festive-season-peak"].checked = true;
    assert.match(submit(elements), message);
    assert.equal(context.__lastResultView, null);
  }
});
