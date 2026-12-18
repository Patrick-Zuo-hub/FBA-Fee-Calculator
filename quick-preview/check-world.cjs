const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c={FormData};c.window=c;
for(const [,src] of [...fs.readFileSync(__dirname+'/index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].slice(0,-1))vm.runInNewContext(src,c);
vm.runInNewContext('const valid=s=>Number(s)>0',c);
c.cents=x=>Math.round(x*100+1e-8)/100;c.initialSite=vm.runInNewContext("initialSite",c);
const pack=(length,width,height,weight)=>c.shipment({length,width,height,weight,dimensionUnit:'in',weightUnit:'lb'});
const mcs=(dims,fast=false)=>c.walmart(pack(...dims),{},true,fast);
// Walmart public pricing examples, standard single-item order.
for(const [l,b,h,w,expected] of [[1,1,2,.13,7.75],[18.6,10.5,3,3.7,10.45],[14.5,7,7,5.97,11.65],[28.74,12.6,11.42,15.9,28.05],[49,7.7,26.4,25.6,55.65],[22.85,9.85,20.09,36.3,31.65],[43,17,17,55.8,66.45],[39,16.54,20.47,71.2,70.05]]){
 assert.equal(mcs([l,b,h,w]).total,expected);
}
assert.equal(mcs([1,1,1,.125],true).total,9.45);
assert.equal(mcs([1,1,1,29.75],true).total,32.35);
assert.equal(mcs([1,1,1,29.76],true).error,'无公开价');
assert.equal(mcs([100,2,2,1]).error,'待核实');
assert.equal(mcs([109,2,2,1]).error,'不适用');
assert.equal(mcs([80,30,10,1]).error,'不适用');
assert.equal(c.walmart(pack(5,5,5,.4),{retailPrice:5,price:5,apparel:true},false).total,4.95);
for(const [dims,reg,fast,peak,express] of [
 [[5,3,.5,.25],7.6,10.7,7.53,10.89],[[16,5,1,3],12.16,14.14,12.16,14.55],
 [[16,5,1,3.1],12.88,14.83,12.99,15.37],[[24,3,1,2],18.53,19.45,19.12,20.79],
 [[29,3,1,31],41.88,42.17,40.92,42.59],[[60,2,1,1],33.25,35.27,34.9,38],
 [[77,2,1,51],64.83,67.73,65.45,70.54],[[100,1,1,1],85,95,34.9,38],
 [[80,2,2,151],262.86,299.11,262.48,307.62]]){
 for(const [i,base] of [reg,fast,peak,express].entries()){
 const q=c.mcf(pack(...dims),{},i>=2,!!(i%2));
 assert.equal(q.lines[0][1],base);assert.equal(q.total,c.cents(base*1.035));
 }
}
assert.equal(c.mcf(pack(108,1,1,1),{},false,false).error,'待核实');
assert.equal(c.mcf(pack(24,3,1,2),{wrap:true},false,false).lines.at(-1)[1],1.51);
assert.equal(c.mcf(pack(24,3,1,2),{sipp:true},true,false).lines.at(-1)[1],-1.32);
for(const id of vm.runInNewContext('Object.keys(countries)',c)){
 const s=c.initialSite(id);
 const p=c.shipment({length:32.5,width:24,height:12,weight:1.25,dimensionUnit:'cm',weightUnit:'kg'});
 const q=c.singleQuote(id,p,s,false,false);
 assert(Number.isFinite(q.total),id);
 assert.equal(q.total,c.cents(q.lines.reduce((a,[k,v])=>a+v,0)),id);
}
console.log('8 Walmart examples, MCS limits, MCF season/speed tests and 17 line reconciliations passed');
// The two scenarios must differ only in certification and leave site exceptions intact.
vm.runInNewContext(`
const ids=Object.keys(countries),prefs=Object.fromEntries(ids.map(id=>[id,initialSite(id)]));
`,c);
const sipp=(id)=>c.scenario(id,pack(13,9,4,2),false,false,true);
const model=code=>vm.runInNewContext(code,c);
model("policy.prices.EUR='18';prefs.DE.priceOverride='22';prefs.DE.sippOverride=false;policy.certified=true");
assert.equal(c.resolved('DE').price,'22');
assert.equal(c.resolved('FR').price,'18');
assert.equal(c.resolved('DE').sipp,false);
assert.equal(c.resolved('FR').sipp,true);
assert.equal(sipp('DE').active.total,sipp('DE').off.total);
assert.equal(sipp('FR').active.total,sipp('FR').on.total);
assert.equal(sipp('CA').saving,null);
model("prefs.CA.discount='1.25'");
assert.equal(sipp('CA').saving,1.25);
for(const id of ['AU','MCS','WFS'])assert.equal(sipp(id).on,undefined);
assert(sipp('MCF').saving>0);
assert(sipp('US').saving>0);
model("resetOverrides(prefs.DE)");
assert.equal(c.resolved('DE').price,'18');
assert.equal(c.resolved('DE').sipp,true);
console.log('Global pricing, SIPP scenarios and exceptions passed');
