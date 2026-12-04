const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../..");

function createElement(id, name) {
  return {
    id,
    name,
    value: "",
    checked: false,
    required: false,
    hidden: false,
    innerHTML: "",
    textContent: "",
    className: "",
    placeholder: "",
    listeners: {},
    style: {},
    options: [],
    appendChild(child) {
      this.options.push(child);
      return child;
    },
    addEventListener(type, handler) {
      this.listeners[type] = handler;
    }
  };
}

function createDocument() {
  const ids = [
    ["fee-form", ""],
    ["result-root", ""],
    ["result-caption", ""],
    ["route-pill", ""],
    ["origin", "origin"],
    ["destination", "destination"],
    ["example-btn", ""],
    ["length", "length"],
    ["width", "width"],
    ["height", "height"],
    ["weight", "weight"],
    ["price", "price"],
    ["dos30", "dos30"],
    ["dos90", "dos90"],
    ["fuel-logistics-surcharge", "fuelLogisticsSurcharge"],
    ["festive-season-peak", "festiveSeasonPeak"],
    ["pan-eu", "panEu"],
    ["selected-category", "selectedCategory"],
    ["low-price-special", "lowPriceSpecial"],
    ["use-low-price", "useLowPrice"],
    ["cep-enrolled", "cepEnrolled"],
    ["hazmat", "hazmat"],
    ["sipp", "sipp"]
  ];
  const elements = {};
  ids.forEach(([id, name]) => {
    elements[id] = createElement(id, name);
  });

  const document = {
    getElementById(id) {
      return elements[id];
    },
    createElement(tag) {
      return createElement(tag, "");
    },
    addEventListener() {}
  };

  elements["fee-form"].__elements = elements;
  return { document, elements };
}

class FakeFormData {
  constructor(form) {
    this.form = form;
  }

  get(name) {
    const element = Object.values(this.form.__elements).find((candidate) => candidate.name === name);
    if (!element) return null;
    if (element.checked === true) return "on";
    return element.value === "" ? "" : String(element.value);
  }
}

function extractInlineScript(html) {
  const matches = [...html.matchAll(/<script(?:[^>]*)>([\s\S]*?)<\/script>/g)];
  return matches[matches.length - 1][1];
}

function loadCalculator() {
  const { document, elements } = createDocument();
  const context = {
    console,
    document,
    window: {},
    globalThis: {},
    FormData: FakeFormData
  };
  context.globalThis = context;
  context.window = context;
  context.FBA_FEE_DATA = require("../../History/fba-fee-data.test-wrapper.cjs");
  context.FBA_SURCHARGE_RULES = require("../../History/fba-surcharge-rules.js");

  context.PROFIT_ESTIMATOR = require("../../History/profit-estimator.js");
  for (const name of ["fba-eu-2027-data.js", "fba-eu-2027.js", "fba-eu-profit.js"]) {
    const file = path.join(root, "History", name);
    if (fs.existsSync(file)) vm.runInNewContext(fs.readFileSync(file, "utf8"), context);
  }
  const html = fs.readFileSync(path.join(root, "History", "fba-eu-uk-fee-calculator.html"), "utf8");
  for (const match of html.matchAll(/<(input|select)\b([^>]*)>/g)) {
    const attrs=match[2],id=attrs.match(/\bid="([^"]+)"/)?.[1];
    if(!id) continue;
    const e=elements[id] ||= createElement(id,attrs.match(/\bname="([^"]+)"/)?.[1]||'');
    e.type=attrs.match(/\btype="([^"]+)"/)?.[1]||'select-one';
    e.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||'';
    e.checked=/\bchecked\b/.test(attrs);
    if(match[1]==='select') {
      const body=html.slice(match.index+match[0].length).split('</select>')[0];
      const opts=[...body.matchAll(/<option\b([^>]*)>([^<]*)/g)];
      const selected=opts.find(o=>/\bselected\b/.test(o[1]))||opts[0];
      e.value=selected?.[1].match(/value="([^"]*)"/)?.[1]||'';
    }
  }
  const formElements=Object.values(elements).filter(e=>e.name);
  formElements.namedItem=name=>formElements.find(e=>e.name===name);
  elements['fee-form'].elements=formElements;
  vm.runInNewContext(extractInlineScript(html), context);
  return { elements, context };
}

function submit(elements) {
  elements["fee-form"].listeners.submit({ preventDefault() {} });
  return elements["result-root"].innerHTML;
}

function setCommonInput(elements, { origin, destination, weight }) {
  elements.length.value = "20";
  elements.width.value = "10";
  elements.height.value = "7";
  elements.weight.value = String(weight);
  elements.origin.value = origin;
  elements.destination.value = destination;
  elements.price.value = "";
  elements.dos30.value = "";
  elements.dos90.value = "";
  elements["fuel-logistics-surcharge"].checked = false;
  elements["festive-season-peak"].checked = false;
  elements["pan-eu"].checked = false;
  elements["selected-category"].checked = false;
  elements["low-price-special"].checked = false;
  elements["use-low-price"].checked = false;
  elements["cep-enrolled"].checked = true;
  elements.hazmat.checked = false;
  elements.sipp.checked = false;
}

function setLocalUkSmallParcelInput(elements) {
  setCommonInput(elements, { origin: "UK", destination: "UK", weight: 0.9 });
}

function setEfnSmallParcelInput(elements) {
  setCommonInput(elements, { origin: "DE", destination: "FR", weight: 0.4 });
}

function setLocalUkOversizeInput(elements) {
  setCommonInput(elements, { origin: "UK", destination: "UK", weight: 1 });
  elements.length.value = "61";
  elements.width.value = "46";
  elements.height.value = "46";
  elements.sipp.checked = false;
}

module.exports = {loadCalculator, setCommonInput, submit, createElement};
