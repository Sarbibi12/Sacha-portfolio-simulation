/* Model checks for the simulator. Run from the repository root: node tests/model.test.js
   No dependencies. Each check prints PASS or FAIL; the script exits with code 1 if any check fails. */
const path = require("path"), root = path.join(__dirname, "..");
global.window = {};
require(path.join(root, "public/js/data.js"));
const S = require(path.join(root, "public/js/model.js")), H = window.HIST;
let fails = 0;
function check(name, ok, detail) { console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  (" + detail + ")" : "")); if (!ok) fails++; }
const base = { hist: H, capital: 100000, monthly: 0, fee: 0.2, window: 0, fatTails: true, years: 20, paths: 1000, seed: 20261209 };
const sim = (o) => S.simulate(Object.assign({}, base, o));
const BAL = [{ id: "SPX", w: 55 }, { id: "UST10", w: 35 }, { id: "GOLD", w: 10 }];

// 1. Data coverage
const months = H.rows.map((r) => r[0]);
let gaps = 0; for (let i = 1; i < months.length; i++) { const [y0, m0] = months[i - 1].split("-").map(Number), [y1, m1] = months[i].split("-").map(Number); if ((y1 * 12 + m1) - (y0 * 12 + m0) !== 1) gaps++; }
check("data: monthly rows without gaps", gaps === 0 && H.rows.every((r) => r.slice(1).every(isFinite)), months[0] + " to " + months[months.length - 1]);

// 2. Monte Carlo median matches the analytical median (100% S&P 500, no fees)
const fs = S.factorStats(H, 0), r1 = sim({ holdings: [{ id: "SPX", w: 100 }], fee: 0 });
const analytical = 100000 * Math.pow(1 + fs.stats.sp.cagr, 20);
check("MC median within 3% of analytical", Math.abs(r1.median / analytical - 1) < 0.03, Math.round(r1.median) + " vs " + Math.round(analytical));

// 3. Benchmark does not depend on the portfolio (separate random stream)
const b1 = sim({ holdings: BAL }).benchMedian, b2 = sim({ holdings: BAL.concat([{ id: "BTC", w: 5 }, { id: "NVDA", w: 5 }]) }).benchMedian;
check("S&P benchmark identical across portfolios", b1 === b2, Math.round(b1) + " / " + Math.round(b2));

// 4. Benchmark pays no fees: 100% S&P with 0 fee equals its own benchmark
check("benchmark has no fees", Math.abs(r1.median - r1.benchMedian) < 1e-6);

// 5. Expected shortfall is at least the Value at Risk (it averages the losses beyond it)
const on = sim({ holdings: [{ id: "SPX", w: 100 }], fatTails: true });
check("CVaR 95% >= VaR 95%", on.cvar95 >= on.var95, (on.cvar95 * 100).toFixed(1) + "% vs " + (on.var95 * 100).toFixed(1) + "%");

// 6. Treasuries are projected at the current yield
const ust = S.simulate(Object.assign({}, base, { holdings: [{ id: "UST10", w: 100 }] })).holdings[0];
check("Treasury expected growth = current 10y yield", Math.abs(ust.mu - H.meta.lastYield / 100) < 1e-12, (ust.mu * 100).toFixed(2) + "%");

// 7. Absurd inputs never produce NaN or Infinity
const bad = [{ id: "SPX", w: 100, mu: -150 }], zv = [{ id: "GOLD", w: 100, vol: 0 }];
const rb = sim({ holdings: bad }), rz = sim({ holdings: zv });
check("growth -150% is clamped (no NaN)", isFinite(rb.median) && isFinite(rb.p10), "median " + Math.round(rb.median));
check("volatility 0 gives no infinite Sharpe", !(rz.sharpe === Infinity || rz.sharpe === -Infinity) && isFinite(rz.median));
check("riskLevel handles NaN and Infinity", S.riskLevel(NaN).cls === 1 && S.riskLevel(Infinity).cls === 7);
const rh = sim({ holdings: [{ id: "BTC", w: 100, vol: 1000 }], fee: 2 });
check("huge volatility never gives negative values", rh.p10 >= 0 && isFinite(rh.p90), "p10 " + Math.round(rh.p10));

// 8. Risk scale (SRRI): balanced portfolio is class 4, 100% S&P is class 6
const rbal = sim({ holdings: BAL });
check("balanced portfolio risk class 4 (Medium)", S.riskLevel(rbal.vol).cls === 4, (rbal.vol * 100).toFixed(1) + "% vol");
check("100% S&P risk class 6 (High)", S.riskLevel(on.vol).cls === 6, (on.vol * 100).toFixed(1) + "% vol");

// 9. Contributions and fees in the backtest
const c0 = S.replay({ hist: H, holdings: [{ id: "SPX", w: 100 }], capital: 0, monthly: 100, fee: 0, years: 5 });
check("backtest: invested = 60 x $100", c0.invested[c0.invested.length - 1] === 6000);
const f0 = S.replay({ hist: H, holdings: [{ id: "SPX", w: 100 }], capital: 100000, fee: 0, years: 20 }), f1 = S.replay({ hist: H, holdings: [{ id: "SPX", w: 100 }], capital: 100000, fee: 1, years: 20 });
check("backtest: 1% fee over 20y costs about 18%", Math.abs(f1.port[f1.port.length - 1] / f0.port[f0.port.length - 1] - 0.8199) < 0.005);

// 10. Weights are normalised
const w1 = sim({ holdings: BAL }), w2 = sim({ holdings: BAL.map((h) => ({ id: h.id, w: h.w * 2 })) });
check("doubling every weight changes nothing", w1.median === w2.median);

console.log(fails ? fails + " check(s) failed" : "All checks passed");
process.exit(fails ? 1 : 0);
