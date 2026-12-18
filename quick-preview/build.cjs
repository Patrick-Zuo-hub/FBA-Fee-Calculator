const fs = require('node:fs');
process.chdir(__dirname);
const read = name => fs.readFileSync(name,'utf8');
// Reuse the production input conversion and quote path without binding the old UI.
let engine = read('../History/fba-us-local-fee-calculator.js');
function replace(from,to){
  if(engine.split(from).length!==2) throw Error('Check production adapter: '+from);
  engine=engine.replace(from,()=>to);
}
replace('function collectInput() {','function collectInput(form) {');
replace('new FormData(dom.form)','form instanceof FormData ? form : new FormData(form)');
const start=engine.indexOf('  function calculate({ saveHistory');
const end=engine.indexOf('    renderResult(dom.lastResultView);',start);
if(start<0||end<start) throw Error('Review calculation boundaries');
engine=engine.slice(0,start)+`
  window.naRates = {
    categories: DATA.categories, mxSipp: DATA.mx.sippDiscount, ca: DATA.ca, caInventory: lowInventoryFeeCa,
    us: DATA.us, handling: oversizeHandlingFee, inventory: lowInventoryFee2027,
    quote(form) {
      const input=collectInput(form);
      if (!validateInput(input)) return null;
`+engine.slice(engine.indexOf('    const tier = classifySizeTier(input);',start),end).replace('dom.lastResultView = {','return {')+'}};})();';
const wfs=read('../History/walmart-wfs-fee-calculator.js').split('  function calculateReturn(')[0];
if(!wfs.includes('function calculateFulfillment')||wfs.includes('function bindDom'))throw Error('Check WFS adapter');
const scripts=['../History/fba-surcharge-rules.js',null,'guide.js','../History/fba-eu-2027-data.js','../History/fba-eu-2027.js','../assets/au-calculator.js','wfs','shipping.js','settings.js','ui.js'].map(name=>{
 const code=name==='wfs'?wfs+'window.wfs={classifyItem,calculateFulfillment};})();':name?read(name):engine;
 return '<script>\n'+code+'\n</script>';
}).join('\n');
const mark=read('mark.svg').trim();
const releases=JSON.parse(read('app-releases.json'));
const rates=JSON.parse(read('rate-release.json'));
const about=read('about.js').replace('__APP_RELEASES__',()=>JSON.stringify(releases)).replace('__RATE_RELEASE__',()=>JSON.stringify(rates));
fs.writeFileSync('index.html',read('shell.html').replace('<!--brand-->',mark).replace('BRAND_ICON',Buffer.from(mark).toString('base64')).replace('<!--installQR-->',()=>read('install-qr.svg')).replace('<!--logic-->',()=>scripts.replace(/<\/script>$/,()=>about+'\n</script>')));
