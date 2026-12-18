const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const assert=require('node:assert/strict');
const html=readFileSync(__dirname+'/index.html','utf8');
const context={FormData:class{constructor(data){this.get=k=>data[k]??null}}};
context.window=context;
for(const [,source] of [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].slice(0,3))runInNewContext(source,context);
function quote(length,width,height,weight=1,price=100){
 return context.naRates.quote({length,width,height,weight,price,market:'US',category:'non_apparel',dimensionUnit:'in',weightUnit:'lb',fuelLogisticsSurcharge:'on'});
}
for(const [l,w,h,m,price,total] of [[70,44,3,50,100,100.4],[109,1,1,1,100,75.32],[108,1,1,1,100,75.32],[107.99,1,1,1,100,66.91],[100,31,3,1,100,116.55],[99,30,3,1,100,115.93],[13,9,.85,.338,20,4.41]]){
 assert.equal(quote(l,w,h,m,price).total,total);
}
assert.equal(quote(70,43,3).handling.overhang,0);
assert.equal(quote(70,44,4).handling.flat,0);
assert.equal(quote(70,25,3).handling.flat,8.4);
assert.equal(quote(70,24.99,3).handling.flat,0);
assert.equal(quote(108,1,1,151).tier.key,'special_oversize_heavy');
console.log('7 quotes and 5 threshold checks passed');
