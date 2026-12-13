// Nightly price update, run by .github/workflows/site.yml (never in the browser: API keys stay in GitHub secrets).
// Writes public/data/prices.json: about 3 years of daily closes for every asset listed in scripts/price_symbols.json.
//   Twelve Data: adjust=all, so closes include dividends and splits (a total-return price). Free plan: 8 requests/minute, 800/day.
//   Stooq: European and Asian listings (free key, non-commercial use), converted to US dollars with the ECB daily reference rates.
//   FRED: the daily 10-year Treasury yield (DGS10), turned into the daily value of a 10-year par bond, like the monthly model does.
//   ECB: daily euro-area AAA 10-year yield (same par-bond method, then in US dollars) and the euro reference exchange rates.
// Usage: TWELVE_DATA_API_KEY=... FRED_API_KEY=... STOOQ_API_KEY=... node scripts/update_prices.mjs [--only=ID,ID] [--dry]
// If a key is missing, or a symbol fails, the previous data for that asset is kept and the problem is logged.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "public/data/prices.json");
const MAP = JSON.parse(fs.readFileSync(path.join(root, "scripts/price_symbols.json"), "utf8"));
delete MAP._doc;
const TD = process.env.TWELVE_DATA_API_KEY, FRED = process.env.FRED_API_KEY, STOOQ = process.env.STOOQ_API_KEY;
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const only = args.only ? new Set(args.only.split(",")) : null;
const YEARS = 3, PAUSE_MS = 8000; // 8 requests a minute on the free plan
const BUDGET_MS = 30 * 60 * 1000, t0 = Date.now(); // stop fetching after 30 min (the job allows 45): remaining assets keep their data
let tdBlocked = false; // set when Twelve Data's daily credits are used up: no more calls tonight

const today = new Date();
const start = new Date(Date.UTC(today.getUTCFullYear() - YEARS, today.getUTCMonth(), today.getUTCDate())).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sig = (x) => Number(x.toPrecision(6)); // 6 significant digits: plenty for daily returns, keeps the file small

let prev = { assets: {} };
try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) { /* first run */ }

async function getText(url, label) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { const res = await fetch(url, { headers: { "User-Agent": "portfolio-simulator-price-bot" } }); if (res.ok) return await res.text(); console.log(`  ${label}: HTTP ${res.status}`); }
    catch (e) { console.log(`  ${label}: network error (${e.message}), retry ${attempt}`); }
    await sleep(5000 * attempt);
  }
  return null;
}
async function getJson(url, label) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "portfolio-simulator-price-bot" } });
      const j = await res.json();
      if (j && j.code === 429) {
        if (/day|daily/i.test(String(j.message)) || attempt > 1) { tdBlocked = true; return { status: "error", message: "API credits used up for today" }; }
        console.log(`  ${label}: rate limit, waiting 65 s`); await sleep(65000); continue;
      }
      return j;
    } catch (e) { console.log(`  ${label}: network error (${e.message}), retry ${attempt}`); if (attempt >= 2) return null; await sleep(5000); }
  }
  return null;
}

// Twelve Data daily closes, oldest first, as [["2024-01-02", 123.4], ...]
async function twelve(sym) {
  const u = new URL("https://api.twelvedata.com/time_series");
  Object.entries({ symbol: sym, interval: "1day", start_date: start, adjust: "all", order: "asc", apikey: TD }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await getJson(u, sym);
  if (!j || j.status !== "ok" || !Array.isArray(j.values)) return { err: (j && j.message) || "no response" };
  const rows = j.values.map((v) => [String(v.datetime).slice(0, 10), +v.close]).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && r[1] > 0 && isFinite(r[1]));
  return rows.length > 20 ? { rows, meta: j.meta } : { err: "too few data points (" + rows.length + ")" };
}

// 10-year par bond rebuilt from the daily yield: price change when the yield moves, plus the coupon earned between two days
function parBond(c, y, n) { const k = 2 * n, i = y / 2; return i === 0 ? 1 + c * n : (c / 2) * (1 - Math.pow(1 + i, -k)) / i + Math.pow(1 + i, -k); }
async function fredBond(series) {
  const u = new URL("https://api.stlouisfed.org/fred/series/observations");
  Object.entries({ series_id: series, api_key: FRED, file_type: "json", observation_start: start }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await getJson(u, series);
  if (!j || !Array.isArray(j.observations)) return { err: (j && (j.error_message || j.message)) || "no response" };
  const obs = j.observations.filter((o) => o.value !== "." && isFinite(+o.value)).map((o) => [o.date, +o.value / 100]);
  if (obs.length < 20) return { err: "too few observations" };
  return { rows: bondFromYields(obs) };
}

// Daily yield -> value of a 10-year par bond (shared by FRED and ECB). obs: [["2024-01-02", 0.0412], ...]
function bondFromYields(obs) {
  const rows = [[obs[0][0], 100]];
  for (let t = 1; t < obs.length; t++) {
    const dt = (Date.parse(obs[t][0]) - Date.parse(obs[t - 1][0])) / 864e5, c = obs[t - 1][1];
    rows.push([obs[t][0], rows[t - 1][1] * (parBond(c, obs[t][1], 10 - dt / 365) + (c * dt) / 365)]);
  }
  return rows;
}

// ECB Data Portal, CSV (no key). Returns [["2024-01-02", value], ...]
async function ecbSeries(key) {
  const txt = await getText(`https://data-api.ecb.europa.eu/service/data/${key}?format=csvdata&detail=dataonly&startPeriod=${start}`, "ECB " + key);
  if (!txt) return { err: "no response" };
  const lines = txt.trim().split(/\r?\n/), head = lines[0].split(","), it = head.indexOf("TIME_PERIOD"), iv = head.indexOf("OBS_VALUE");
  if (it < 0 || iv < 0) return { err: "unexpected format" };
  const rows = lines.slice(1).map((l) => l.split(",")).map((c) => [c[it], +c[iv]]).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && isFinite(r[1]) && r[1] !== 0);
  return rows.length > 20 ? { rows: rows.sort((a, b) => (a[0] < b[0] ? -1 : 1)) } : { err: "too few observations" };
}
// US dollars per unit of a currency, from the ECB reference rates (quoted as currency units per euro)
const fxCache = {};
async function usdPer(ccy) {
  if (ccy === "USD") return () => 1;
  if (!fxCache[ccy]) {
    const get = async (c) => { const r = await ecbSeries(`EXR/D.${c}.EUR.SP00.A`); return r.err ? null : r.rows; };
    const usd = fxCache.USDEUR || (fxCache.USDEUR = await get("USD")), other = ccy === "EUR" ? null : await get(ccy);
    if (!usd || (ccy !== "EUR" && !other)) return null;
    const at = (rows) => { const m = new Map(rows); const days = rows.map((r) => r[0]); return (d) => { // last rate on or before d
      let lo = 0, hi = days.length - 1, k = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (days[mid] <= d) { k = mid; lo = mid + 1; } else hi = mid - 1; }
      return k < 0 ? null : m.get(days[k]); }; };
    const u = at(usd), o = other ? at(other) : () => 1;
    fxCache[ccy] = (d) => { const a = u(d), b = o(d); return a && b ? a / b : null; };
  }
  return fxCache[ccy];
}
async function ecbBond(key, ccy) {
  const r = await ecbSeries(key); if (r.err) return r;
  const fx = await usdPer(ccy); if (!fx) return { err: "no ECB exchange rate for " + ccy };
  return { rows: bondFromYields(r.rows.map(([d, y]) => [d, y / 100])).map(([d, v]) => [d, v * fx(d)]).filter((x) => x[1] > 0) };
}

// Stooq daily CSV (Date,Open,High,Low,Close,Volume), converted to US dollars
async function stooq(sym, ccy) {
  const d1 = start.replace(/-/g, "");
  const txt = await getText(`https://stooq.com/q/d/l/?s=${encodeURIComponent(sym)}&i=d&d1=${d1}&apikey=${encodeURIComponent(STOOQ)}`, "Stooq " + sym);
  if (!txt) return { err: "no response" };
  if (!/^Date,/i.test(txt)) return { err: txt.slice(0, 80).replace(/\s+/g, " ") };
  const fx = await usdPer(ccy); if (!fx) return { err: "no ECB exchange rate for " + ccy };
  const lines = txt.trim().split(/\r?\n/), head = lines[0].split(","), ic = head.indexOf("Close");
  const rows = lines.slice(1).map((l) => l.split(",")).map((c) => [c[0], +c[ic]]).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && r[1] > 0)
    .map(([d, v]) => [d, v * (fx(d) || NaN)]).filter((r) => isFinite(r[1]) && r[1] > 0);
  return rows.length > 20 ? { rows } : { err: "too few data points (" + rows.length + ")" };
}

// Sort by date, drop duplicate dates, and refuse series the site cannot use (gaps over 10 days, too short)
function clean(rows) {
  const m = new Map(); rows.forEach(([d, v]) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && v > 0 && isFinite(v)) m.set(d, v); });
  const r = [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (r.length <= 20) return { err: "too few data points (" + r.length + ")" };
  for (let i = 1; i < r.length; i++) { const g = (Date.parse(r[i][0]) - Date.parse(r[i - 1][0])) / 864e5; if (g > 10) return { err: "gap of " + g + " days before " + r[i][0] }; }
  return { rows: r };
}

// Compact storage: first date, day gaps, closes
function pack(rows) {
  const d = []; for (let i = 1; i < rows.length; i++) d.push(Math.round((Date.parse(rows[i][0]) - Date.parse(rows[i - 1][0])) / 864e5));
  return { s: rows[0][0], d, c: rows.map((r) => sig(r[1])) };
}

const out = { updated: today.toISOString(), start, note: "Daily closes in US dollars. Twelve Data (adjust=all: dividends and splits included); Stooq listings converted with ECB reference rates; FRED and ECB 10-year yields rebuilt as par bonds. Generated by scripts/update_prices.mjs.", assets: {}, missing: {} };
const ids = Object.keys(MAP).filter((id) => !only || only.has(id));
let calls = 0, ok = 0, kept = 0;
if (!TD) console.log("TWELVE_DATA_API_KEY is not set: Twelve Data assets keep their previous prices.");
if (!FRED) console.log("FRED_API_KEY is not set: US Treasuries keep their previous prices.");
if (!STOOQ) console.log("STOOQ_API_KEY is not set: Stooq listings are skipped.");

for (const id of Object.keys(MAP)) {
  const m = MAP[id];
  if (!ids.includes(id)) { if (prev.assets[id]) out.assets[id] = prev.assets[id]; continue; }
  let got = null, used = null; const why = [];
  const tryOne = async (label, fn) => { if (got && !got.err) return; got = await fn(); if (!got.err) got = clean(got.rows); used = label; if (got.err) why.push(label + ": " + got.err); };
  if (Date.now() - t0 > BUDGET_MS) why.push("time budget reached");
  else {
  if (m.fred) { if (FRED) await tryOne("FRED " + m.fred, () => fredBond(m.fred)); else why.push("FRED: no key"); }
  if (m.ecb) for (const key of [].concat(m.ecb)) await tryOne("ECB " + key.split(".").pop(), () => ecbBond(key, m.ccy || "EUR"));
  if (m.td) { if (!TD) why.push("Twelve Data: no key"); else if (tdBlocked) why.push("Twelve Data: credits used up for today");
    else for (const sym of m.td) { if ((got && !got.err) || tdBlocked) break; if (calls++ > 0) await sleep(PAUSE_MS); await tryOne(sym, () => twelve(sym)); } }
  if (m.stooq) { if (STOOQ) { await sleep(1500); await tryOne("Stooq " + m.stooq[0], () => stooq(m.stooq[0], m.stooq[1])); } else why.push("Stooq: no key"); }
  }
  if (got && !got.err) {
    const first = m.fred ? "FRED " + m.fred : m.ecb ? "ECB " + [].concat(m.ecb)[0].split(".").pop() : m.td ? m.td[0] : "Stooq " + (m.stooq || [])[0];
    const label = used === first && m.label ? m.label : used.startsWith("Stooq") ? used + " (" + m.stooq[1] + ", converted to USD with ECB rates)" : used;
    out.assets[id] = Object.assign({ src: used, label }, pack(got.rows));
    ok++; console.log(`OK   ${id.padEnd(7)} ${used.padEnd(10)} ${got.rows.length} days, last ${got.rows[got.rows.length - 1][0]}`);
  } else if (prev.assets[id]) {
    out.assets[id] = prev.assets[id]; kept++; console.log(`KEEP ${id.padEnd(7)} previous data kept (${why.join("; ")})`);
  } else { out.missing[id] = why.join("; "); console.log(`MISS ${id.padEnd(7)} ${why.join("; ")}`); }
}

const n = Object.keys(out.assets).length;
console.log(`\n${ok} updated, ${kept} kept from the previous run, ${Object.keys(out.missing).length} without daily prices. ${n} assets in the file.`);
if ("dry" in args) { console.log("Dry run: nothing written."); process.exit(0); }
if (!ok && !kept && prev.updated) { console.log("Nothing fetched: the previous file is left untouched."); process.exit(0); }
if (!ok || JSON.stringify(out.assets) === JSON.stringify(prev.assets)) out.updated = prev.updated || out.updated; // nothing new: no commit tonight
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out));
console.log("Wrote " + path.relative(root, OUT) + " (" + Math.round(fs.statSync(OUT).size / 1024) + " KB)");
