const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const distRoot = path.join(root, "dist");

function readDistFile(...segments) {
  return fs.readFileSync(path.join(distRoot, ...segments), "utf8");
}

test("deploy build creates a publishable dist without History exposure", () => {
  const result = spawnSync(process.execPath, [path.join(root, "scripts", "build-deploy-site.js")], {
    cwd: root,
    encoding: "utf8"
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const home = readDistFile("index.html");
  assert.match(home, /全球配送费/);
  assert.ok(home.includes("worker.register('/sw.js'"));
  for (const file of ["app-releases.json", "rate-release.json"]) {
    const data = require("../quick-preview/" + file);
    assert.ok(home.includes(JSON.stringify(data)));
  }
  assert.match(home, /id="installCode">\s*<svg/);
  assert.match(home, /id="checkNow"/);
  assert.doesNotMatch(home, /href="\/changelog\/"/);
  const worker = readDistFile("sw.js");
  const digests = JSON.parse(worker.match(/const files = (.*);/)[1]);
  assert.deepEqual(Object.keys(digests).sort(), [
    "/", "/apple-touch-icon.png", "/assets/app/icon-192.png", "/assets/app/icon-512.png", "/assets/app/manifest.webmanifest"
  ]);
  for (const [url, digest] of Object.entries(digests)) {
    const bytes = fs.readFileSync(path.join(distRoot, url === "/" ? "index.html" : url));
    assert.equal(require("node:crypto").createHash("sha256").update(bytes).digest("hex"), digest);
  }
  assert.doesNotMatch(worker, /__RELEASE__|__OFFLINE_FILES__/);
  assert.ok(home.includes('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2"'));
  assert.ok(home.includes('rel="manifest" href="/assets/app/manifest.webmanifest"'));
  const brand = fs.readFileSync(path.join(distRoot, "assets/app/icon-96.png")).toString("base64");
  assert.ok(home.includes('src="data:image/png;base64,' + brand + '"'));
  assert.ok(home.includes('href="data:image/png;base64,' + brand + '"'));
  const manifest = JSON.parse(readDistFile("assets/app/manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  for (const size of [180, 192, 512]) {
    const file = size === 180 ? "apple-touch-icon.png" :
      "assets/app/" + manifest.icons.find(icon => icon.sizes === size + "x" + size).src.split("?")[0];
    const png = fs.readFileSync(path.join(distRoot, file));
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  assert.match(home, /href="\/workspace\/"/);
  assert.match(readDistFile("workspace", "index.html"), /Marketplace Fee Studio/);
  assert.equal(fs.existsSync(path.join(distRoot, "quick-preview")), false);
  assert.ok(fs.existsSync(path.join(distRoot, "assets", "site.css")));
  assert.ok(fs.existsSync(path.join(distRoot, "data", "versions.json")));
  assert.equal(fs.existsSync(path.join(distRoot, "History")), false);

  assert.ok(fs.existsSync(path.join(distRoot, "au", "index.html")));
  assert.ok(fs.existsSync(path.join(distRoot, "assets", "au-calculator.js")));
  assert.match(readDistFile("au", "index.html"), /Amazon AU/);
  const naRoute = readDistFile("na", "index.html");
  const euRoute = readDistFile("eu-uk", "index.html");
  const walmartRoute = readDistFile("walmart", "index.html");

  assert.doesNotMatch(naRoute, /\/History\//);
  assert.doesNotMatch(euRoute, /\/History\//);
  assert.doesNotMatch(walmartRoute, /\/History\//);
  assert.match(naRoute, /\/embedded\/fba-us-local-fee-calculator\.html/);
  assert.match(euRoute, /\/embedded\/fba-eu-uk-fee-calculator\.html/);
  assert.match(walmartRoute, /\/embedded\/walmart-wfs-fee-calculator\.html/);

  [
    "fba-us-local-fee-calculator.html",
    "fba-us-local-fee-calculator.js",
    "fba-eu-uk-fee-calculator.html",
    "fba-fee-data.js",
    "fba-eu-2027-data.js",
    "fba-eu-2027.js",
    "fba-eu-profit.js",
    "fba-surcharge-rules.js",
    "profit-estimator.js",
    "fba-history.js",
    "walmart-wfs-fee-calculator.html",
    "walmart-wfs-fee-calculator.js"
  ].forEach((filename) => {
    assert.ok(fs.existsSync(path.join(distRoot, "embedded", filename)), `${filename} should be published`);
  });
});
