const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const distRoot = path.join(root, "dist");
const historyRoot = path.join(root, "History");
const embeddedRoot = path.join(distRoot, "embedded");

const siteEntries = [
  "index.html",
  "na",
  "au",
  "eu-uk",
  "walmart",
  "changelog",
  "assets",
  "data"
];

const embeddedFiles = [
  "fba-us-local-fee-calculator.html",
  "fba-us-local-fee-calculator.js",
  "fba-eu-uk-fee-calculator.html",
  "fba-eu-2027-data.js",
  "fba-eu-2027.js",
  "fba-eu-profit.js",
  "fba-fee-data.js",
  "fba-surcharge-rules.js",
  "profit-estimator.js",
  "fba-history.js",
  "walmart-wfs-fee-calculator.html",
  "walmart-wfs-fee-calculator.js"
];

const routeEmbedMap = {
  "na/index.html": {
    from: "/History/fba-us-local-fee-calculator.html",
    to: "/embedded/fba-us-local-fee-calculator.html"
  },
  "eu-uk/index.html": {
    from: "/History/fba-eu-uk-fee-calculator.html",
    to: "/embedded/fba-eu-uk-fee-calculator.html"
  },
  "walmart/index.html": {
    from: "/History/walmart-wfs-fee-calculator.html",
    to: "/embedded/walmart-wfs-fee-calculator.html"
  }
};

function copySiteEntry(entry) {
  fs.cpSync(path.join(root, entry), path.join(distRoot, entry), { recursive: true });
}

function copyEmbeddedFiles() {
  fs.mkdirSync(embeddedRoot, { recursive: true });
  embeddedFiles.forEach((filename) => {
    fs.copyFileSync(path.join(historyRoot, filename), path.join(embeddedRoot, filename));
  });
}

function rewriteRouteEmbeds() {
  Object.entries(routeEmbedMap).forEach(([relativePath, replacement]) => {
    const filePath = path.join(distRoot, relativePath);
    const source = fs.readFileSync(filePath, "utf8");
    fs.writeFileSync(filePath, source.replaceAll(replacement.from, replacement.to));
  });
}

function buildDeploySite() {
  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(distRoot, { recursive: true });

  siteEntries.forEach(copySiteEntry);
  fs.copyFileSync(path.join(distRoot, "assets/app/apple-touch-icon.png"), path.join(distRoot, "apple-touch-icon.png"));
  copyEmbeddedFiles();
  rewriteRouteEmbeds();

  // Keep the previous dashboard and all regional profit calculators reachable.
  const workspace = path.join(distRoot, "workspace");
  fs.mkdirSync(workspace, { recursive: true });
  fs.renameSync(path.join(distRoot, "index.html"), path.join(workspace, "index.html"));
  const preview = path.join(root, "quick-preview");
  const { execFileSync } = require("node:child_process");
  for (const script of ["build.cjs", "check.cjs", "check-world.cjs"]) {
    execFileSync(process.execPath, [path.join(preview, script)], { stdio: "inherit" });
  }
  const source = name => fs.readFileSync(path.join(preview, name), "utf8");
  const hash = data => require("node:crypto").createHash("sha256").update(data).digest("hex");
  const home = source("index.html").replace("</html>", () => "<script>\n" + source("offline-client.js") + "\n</script></html>");
  fs.writeFileSync(path.join(distRoot, "index.html"), home);
  const files = { "/": hash(home) };
  for (const file of ["apple-touch-icon.png", "assets/app/manifest.webmanifest", "assets/app/icon-192.png", "assets/app/icon-512.png"]) {
    files["/" + file] = hash(fs.readFileSync(path.join(distRoot, file)));
  }
  const worker = source("offline-worker.js").replace("__OFFLINE_FILES__", JSON.stringify(files));
  fs.writeFileSync(path.join(distRoot, "sw.js"), worker.replace("__RELEASE__", hash(worker)));
}

buildDeploySite();
