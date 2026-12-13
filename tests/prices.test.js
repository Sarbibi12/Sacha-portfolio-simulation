/* Checks public/data/prices.json (written by scripts/update_prices.mjs). Run: node tests/prices.test.js
   Structural problems fail (exit 1); suspicious daily jumps are only reported, since real markets can jump. */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const file = path.join(root, "public/data/prices.json");
let fails = 0;
const check = (name, ok, detail) => { console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  (" + detail + ")" : "")); if (!ok) fails++; };
if (!fs.existsSync(file)) { console.log("SKIP no prices.json yet (the robot has not run)"); process.exit(0); }
global.window = {};
require(path.join(root, "public/js/data.js")); const S = require(path.join(root, "public/js/model.js"));
const P = JSON.parse(fs.readFileSync(file, "utf8")), ids = new Set(S.LIB.map((a) => a.id));
check("file has an update time", !isNaN(Date.parse(P.updated)), P.updated);
const A = P.assets || {};
check("every priced asset exists in the library", Object.keys(A).every((id) => ids.has(id)), Object.keys(A).filter((id) => !ids.has(id)).join(", "));
let bad = [], jumps = [];
for (const [id, a] of Object.entries(A)) {
  const okShape = /^\d{4}-\d{2}-\d{2}$/.test(a.s) && Array.isArray(a.c) && Array.isArray(a.d) && a.d.length === a.c.length - 1 && a.c.length > 20;
  const okVals = okShape && a.c.every((x) => typeof x === "number" && x > 0 && isFinite(x)) && a.d.every((x) => Number.isInteger(x) && x >= 1 && x <= 10);
  if (!okVals) { bad.push(id); continue; }
  for (let i = 1; i < a.c.length; i++) { const r = a.c[i] / a.c[i - 1] - 1; if (Math.abs(r) > 0.4) jumps.push(id + " " + (r * 100).toFixed(0) + "%"); }
}
check("every series is well formed (dates, gaps of 1–10 days, positive closes)", !bad.length, bad.join(", "));
if (jumps.length) console.log("NOTE daily moves above 40% (check for a data error): " + jumps.slice(0, 20).join("; "));
const last = Object.values(A).map((a) => { let t = Date.parse(a.s); a.d.forEach((x) => (t += x * 864e5)); return t; });
if (last.length && (Date.parse(P.updated) - Math.max(...last)) / 864e5 > 10) console.log("NOTE the newest price is more than 10 days old: check the robot's log");
console.log(fails ? fails + " check(s) failed" : "All price checks passed");
process.exit(fails ? 1 : 0);
