/* Sacha Soulat Simulator — model (pure functions, no DOM).
   Works in the browser (window.SIM) and in Node (module.exports) for testing. */
(function (root) {
  "use strict";

  // ---------- Asset library (js/assets.js) ----------
  var A = (typeof module !== "undefined" && module.exports) ? require("./assets.js") : root.ASSETS;
  var LIB = A.LIB, GROUP_CORR = A.GROUP_CORR, FXP = A.FX;

  var PROFILES = {
    conservative: { label: "Conservative", w: { SPX: 25, UST10: 60, GOLD: 15 } },
    balanced: { label: "Balanced", w: { SPX: 55, UST10: 35, GOLD: 10 } },
    growth: { label: "Growth", w: { SPX: 80, UST10: 10, GOLD: 10 } }
  };

  var CRISES = [
    { id: "dotcom", name: "Dot-com bust", from: "2000-09", to: "2003-02", note: "Tech bubble bursts; S&P 500 falls for two years." },
    { id: "gfc", name: "Global financial crisis", from: "2007-11", to: "2009-03", note: "Subprime crisis and Lehman Brothers collapse." },
    { id: "covid", name: "COVID-19 crash", from: "2020-02", to: "2020-03", note: "Fastest bear market on record; monthly averages hide most of the intra-month fall." },
    { id: "rates2022", name: "2022 inflation & rate shock", from: "2022-01", to: "2022-10", note: "Stocks and bonds fall together as rates jump." }
  ];

  // Monthly averaging of prices (Shiller, World Bank, Fed monthly series) understates volatility.
  // For a random walk sampled as monthly averages, variance is about 2/3 of the true one (Working, 1960).
  var AVG_VOL_FIX = Math.sqrt(1.5);

  // ---------- Random numbers (seeded, so results are reproducible) ----------
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; };
  }
  function gaussFactory(u) {
    var spare = null;
    return function () {
      if (spare !== null) { var t = spare; spare = null; return t; }
      var a, b, r;
      do { a = u() * 2 - 1; b = u() * 2 - 1; r = a * a + b * b; } while (r === 0 || r >= 1);
      var m = Math.sqrt(-2 * Math.log(r) / r); spare = b * m; return a * m;
    };
  }
  function chi2(g, nu) { var s = 0; for (var i = 0; i < nu; i++) { var z = g(); s += z * z; } return s; }

  // ---------- Statistics from history ----------
  function windowRows(hist, years) {
    var rows = hist.rows; if (!years) return rows;
    return rows.slice(Math.max(0, rows.length - years * 12));
  }
  function colStats(rows, c) {
    var n = rows.length, sl = 0, m = 0, i;
    for (i = 0; i < n; i++) { sl += Math.log(1 + rows[i][c]); m += rows[i][c]; }
    m /= n; var v = 0;
    for (i = 0; i < n; i++) v += Math.pow(rows[i][c] - m, 2);
    v /= (n - 1);
    return { cagr: Math.exp(sl / n * 12) - 1, vol: Math.sqrt(v * 12), mean: m };
  }
  function corr(rows, a, b) {
    var n = rows.length, ma = 0, mb = 0, i;
    for (i = 0; i < n; i++) { ma += rows[i][a]; mb += rows[i][b]; }
    ma /= n; mb /= n; var sab = 0, saa = 0, sbb = 0;
    for (i = 0; i < n; i++) { var da = rows[i][a] - ma, db = rows[i][b] - mb; sab += da * db; saa += da * da; sbb += db * db; }
    return sab / Math.sqrt(saa * sbb);
  }
  // Factors: sp, ust, gold, fx (columns 1..4)
  var FACTORS = ["sp", "ust", "gold", "fx"];
  function factorStats(hist, years) {
    var rows = windowRows(hist, years), st = {}, C = [], i, j;
    for (i = 0; i < 4; i++) st[FACTORS[i]] = colStats(rows, i + 1);
    for (i = 0; i < 4; i++) { C.push([]); for (j = 0; j < 4; j++) C[i].push(i === j ? 1 : corr(rows, i + 1, j + 1)); }
    return { stats: st, corr: C, months: rows.length, from: rows[0][0], to: rows[rows.length - 1][0] };
  }
  function cholesky(A) {
    var n = A.length, L = [], i, j, k;
    for (i = 0; i < n; i++) { L.push(new Array(n).fill(0)); }
    for (i = 0; i < n; i++) for (j = 0; j <= i; j++) {
      var s = A[i][j]; for (k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      if (i === j) { if (s <= 1e-12) s = 1e-12; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
    }
    return L;
  }

  // Resolve every holding into model parameters (annual CAGR, annual vol, factor loading)
  function resolve(holdings, fs, opt) {
    var tot = holdings.reduce(function (s, h) { return s + (+h.w || 0); }, 0);
    return holdings.filter(function (h) { return +h.w > 0; }).map(function (h) {
      var a = LIB.find(function (x) { return x.id === h.id; }) || h;
      var p = { id: a.id, name: a.name, ccy: a.ccy, base: a.base, w: h.w / tot, hist: !!a.hist };
      var fxp = FXP[a.ccy];
      if (fxp) { p.fxc = fxp.c; p.fxv = fxp.vol == null ? opt.eurVol : fxp.vol / 100; } else { p.fxc = 0; p.fxv = 0; }
      if (a.hist) {
        var s = fs.stats[a.base];
        p.mu = h.mu != null ? h.mu / 100 : histMu(a.base, fs, opt.lastYield);
        p.vol = h.vol != null ? h.vol / 100 : s.vol * (opt.volFix ? AVG_VOL_FIX : 1);
        p.rho = 1; p.g = 0;
      } else {
        p.mu = (h.mu != null ? h.mu : a.mu) / 100; p.vol = (h.vol != null ? h.vol : a.vol) / 100;
        p.rho = a.rho; p.group = a.group; p.g = GROUP_CORR[a.group] || 0;
      }
      // Guards: growth cannot be below -95%/yr, volatility cannot be negative
      if (!isFinite(p.mu)) p.mu = 0;
      p.mu = Math.min(MU_MAX, Math.max(MU_MIN, p.mu));
      if (!isFinite(p.vol) || p.vol < 0) p.vol = 0;
      p.vol = Math.min(VOL_MAX, p.vol);
      return p;
    });
  }
  var MU_MIN = -0.95, MU_MAX = 1, VOL_MAX = 2;
  // Expected median growth of a history asset. Treasuries: the current 10-year yield is the best
  // forward estimate (a bond held to maturity earns its yield); past bond returns mostly reflect past rate moves.
  function histMu(base, fs, lastYield) {
    if (base === "ust" && lastYield != null) return lastYield / 100;
    return fs.stats[base].cagr;
  }

  // ---------- Monte Carlo ----------
  // Monthly steps, contributions at the start of each month, monthly rebalancing to target weights,
  // fees taken monthly, Student-t shocks (common scale => joint crashes) when fatTails is on.
  function simulate(cfg) {
    var hist = cfg.hist, fs = factorStats(hist, cfg.window), opt = { volFix: cfg.volFix !== false, lastYield: hist.meta.lastYield };
    opt.eurVol = fs.stats.fx.vol * (opt.volFix ? AVG_VOL_FIX : 1);
    var P = resolve(cfg.holdings, fs, opt), n = P.length;
    var ccys = {}; P.forEach(function (p) { if (p.fxv > 0 && p.fxc < 1) ccys[p.ccy] = 1; });
    var ck = Object.keys(ccys);
    var T = Math.round(cfg.years * 12), N = cfg.paths || 1000, nu = 5;
    var L = cholesky(fs.corr), seed = cfg.seed || 12345;
    // Two random streams: market factors (shared by every portfolio, so the S&P 500 benchmark does not change
    // when you edit the portfolio) and asset-specific shocks.
    var gm = gaussFactory(rng(seed)), g = gaussFactory(rng(seed ^ 0x9e3779b9));
    var fxVol = fs.stats.fx.vol * (opt.volFix ? AVG_VOL_FIX : 1) / Math.sqrt(12);
    var fee = (cfg.fee || 0) / 100 / 12;
    var spMu = Math.log(1 + fs.stats.sp.cagr) / 12, spVol = fs.stats.sp.vol * (opt.volFix ? AVG_VOL_FIX : 1) / Math.sqrt(12);
    var groups = {}; P.forEach(function (p) { if (p.group) groups[p.group] = 1; });
    var gk = Object.keys(groups);
    var drift = P.map(function (p) { return Math.log(1 + p.mu) / 12; }), sm = P.map(function (p) { return p.vol / Math.sqrt(12); });
    var vals = [], bench = [], i, t, k;
    var idio = P.map(function (p) { return p.hist ? 0 : Math.sqrt(1 - p.rho * p.rho); }), gs = P.map(function (p) { return Math.sqrt(p.g || 0); }), gi = P.map(function (p) { return Math.sqrt(1 - (p.g || 0)); });
    var fxm = P.map(function (p) { return p.fxv / Math.sqrt(12); }), fxi = P.map(function (p) { return p.fxc < 1 ? Math.sqrt(1 - p.fxc * p.fxc) : 0; });
    var e = new Float64Array(4), z = new Float64Array(4);
    for (t = 0; t <= T; t++) { vals.push(new Float64Array(N)); bench.push(new Float64Array(N)); }
    var oneYear = new Float64Array(N), mdd = new Float64Array(N), annRet = [];
    var cap = cfg.capital, mon = cfg.monthly || 0;
    for (i = 0; i < N; i++) {
      var v = cap, b = cap, ix = 1, peak = 1, dd = 0, y1 = 1;
      vals[0][i] = v; bench[0][i] = b;
      for (t = 1; t <= T; t++) {
        var scale = cfg.fatTails === false ? 1 : Math.min(3, Math.sqrt((nu - 2) / chi2(gm, nu))); // capped: keeps fat tails without infinite-mean blow-ups
        e[0] = gm(); e[1] = gm(); e[2] = gm(); e[3] = gm();
        for (k = 0; k < 4; k++) { var s = 0; for (var j = 0; j <= k; j++) s += L[k][j] * e[j]; z[k] = s * scale; }
        var F = { sp: z[0], ust: z[1], gold: z[2] }, fxz = z[3], G = {};
        for (k = 0; k < gk.length; k++) G[gk[k]] = g() * scale;
        var Cz = {}; for (k = 0; k < ck.length; k++) Cz[ck[k]] = g() * scale;
        var rp = 0;
        for (k = 0; k < n; k++) {
          var p = P[k], shock;
          if (p.hist) shock = F[p.base];
          else shock = p.rho * F[p.base] + idio[k] * (gs[k] * (G[p.group] || 0) + gi[k] * g() * scale);
          var lr = drift[k] + sm[k] * shock;
          // currency risk: part shared with EUR/USD (measured) + part specific to the currency (estimate)
          if (p.fxv > 0) lr += fxm[k] * (p.fxc * fxz + fxi[k] * (Cz[p.ccy] || 0));
          rp += p.w * (Math.exp(lr) - 1);
        }
        rp = Math.max(-1, rp - fee); // a portfolio cannot lose more than 100% in a month
        v = (v + mon) * (1 + rp);
        b = (b + mon) * Math.exp(spMu + spVol * F.sp); // benchmark: 100% S&P 500, no fees (same rule as backtest)
        ix *= (1 + rp); if (ix > peak) peak = ix; if (1 - ix / peak > dd) dd = 1 - ix / peak;
        if (t === 12) y1 = ix;
        vals[t][i] = v; bench[t][i] = b;
      }
      oneYear[i] = T >= 12 ? y1 - 1 : NaN; mdd[i] = dd; annRet.push(Math.pow(ix, 12 / T) - 1);
    }
    // Quantiles: each array is sorted once (typed-array sort is numeric and fast), then read at several points
    function sorted(arr) { return Float64Array.from(arr).sort(); }
    function at(a, p) { return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))]; }
    function q(arr, p) { return at(sorted(arr), p); }
    function cvar(arr, p) { var a = sorted(arr), k = Math.max(1, Math.floor(p * a.length)), s = 0; for (var j = 0; j < k; j++) s += a[j]; return -s / k; }
    var bands = { p10: [], p50: [], p90: [], bench50: [], invested: [] };
    for (t = 0; t <= T; t++) {
      var sv = sorted(vals[t]);
      bands.p10.push(at(sv, 0.1)); bands.p50.push(at(sv, 0.5)); bands.p90.push(at(sv, 0.9));
      bands.bench50.push(q(bench[t], 0.5)); bands.invested.push(cap + mon * t);
    }
    var invested = cap + mon * T, fin = vals[T], loss = 0;
    for (i = 0; i < N; i++) if (fin[i] < invested) loss++;
    // Analytical portfolio expectations (for the Sharpe ratio)
    // Arithmetic (average) expected return: each asset's median growth mu plus half its variance
    var expRet = P.reduce(function (s, p) { return s + p.w * ((1 + p.mu) * Math.exp(p.vol * p.vol / 2) - 1); }, 0) - (cfg.fee || 0) / 100;
    var annVols = annRet.slice().sort(function (a, b) { return a - b; });
    var monthlyVol = portfolioVol(P, fs, opt);
    var rf = (cfg.rf != null ? cfg.rf : hist.meta.lastYield) / 100;
    return {
      bands: bands, T: T, invested: invested, factor: fs, holdings: P,
      median: q(fin, 0.5), p10: q(fin, 0.1), p90: q(fin, 0.9), p5: q(fin, 0.05), benchMedian: q(bench[T], 0.5),
      probLoss: loss / N, var95: T >= 12 ? -q(oneYear, 0.05) : NaN, var99: T >= 12 ? -q(oneYear, 0.01) : NaN, cvar95: T >= 12 ? cvar(oneYear, 0.05) : NaN, medMDD: q(mdd, 0.5), worstMDD: q(mdd, 0.95),
      medCAGR: annVols[Math.floor(annVols.length / 2)], expRet: expRet, vol: monthlyVol,
      spVol: fs.stats.sp.vol * (opt.volFix ? AVG_VOL_FIX : 1),
      sharpe: monthlyVol > 1e-9 ? (expRet - rf) / monthlyVol : NaN, rf: rf
    };
  }

  // Annual portfolio volatility implied by the factor model (normal case)
  function portfolioVol(P, fs, opt) {
    var n = P.length, idx = { sp: 0, ust: 1, gold: 2 }, s = 0, i, j;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      var a = P[i], b = P[j], c;
      if (i === j) c = 1;
      else {
        c = (a.hist ? 1 : a.rho) * (b.hist ? 1 : b.rho) * fs.corr[idx[a.base]][idx[b.base]];
        if (!a.hist && !b.hist && a.group === b.group) c += Math.sqrt((1 - a.rho * a.rho) * (1 - b.rho * b.rho)) * a.g;
      }
      var cov = c * a.vol * b.vol, la = a.hist ? 1 : a.rho, lb = b.hist ? 1 : b.rho;
      var sa = Math.sqrt(1 - a.fxc * a.fxc), sb = Math.sqrt(1 - b.fxc * b.fxc);
      cov += a.fxv * b.fxv * (a.fxc * b.fxc + (a.ccy === b.ccy ? sa * sb : 0))   // currency x currency
        + a.fxv * a.fxc * lb * fs.corr[3][idx[b.base]] * b.vol                 // a's currency x b's market
        + b.fxv * b.fxc * la * fs.corr[3][idx[a.base]] * a.vol;                // b's currency x a's market
      s += a.w * b.w * cov;
    }
    return Math.sqrt(Math.max(s, 0));
  }

  // ---------- Historical replay (backtest & crises) ----------
  // History assets use their real monthly returns. Estimated assets are proxied:
  // r = mu/12 + beta * (r_base - mean_base), beta = rho * vol / vol_base, plus EUR/USD moves for non-USD assets.
  function assetReturnFn(hist, holdings, fs) {
    var eurVol = fs.stats.fx.vol * AVG_VOL_FIX;
    var P = resolve(holdings, fs, { volFix: true, eurVol: eurVol, lastYield: hist.meta.lastYield });
    var col = { sp: 1, ust: 2, gold: 3 };
    return {
      P: P,
      at: function (row) {
        var r = 0;
        for (var k = 0; k < P.length; k++) {
          var p = P[k], c = col[p.base], x;
          if (p.hist) x = row[c];
          else {
            var bs = fs.stats[p.base], beta = p.rho * p.vol / (bs.vol * AVG_VOL_FIX);
            x = Math.pow(1 + p.mu, 1 / 12) - 1 + beta * (row[c] - bs.mean);
          }
          // EUR assets use the real EUR/USD move; other currencies a scaled proxy of it (only the part shared with EUR)
          if (p.fxv > 0) x = (1 + x) * (1 + p.fxc * (p.fxv / eurVol) * row[4]) - 1;
          r += p.w * x;
        }
        return r;
      }
    };
  }
  function replay(cfg) {
    var hist = cfg.hist, rows = hist.rows, fs = factorStats(hist, 0);
    var i0 = cfg.from ? rows.findIndex(function (r) { return r[0] >= cfg.from; }) : Math.max(0, rows.length - cfg.years * 12);
    var i1 = cfg.to ? rows.findIndex(function (r) { return r[0] >= cfg.to; }) : rows.length - 1;
    if (i1 < 0) i1 = rows.length - 1;
    var f = assetReturnFn(hist, cfg.holdings, fs), fee = (cfg.fee || 0) / 100 / 12;
    var v = cfg.capital, b = cfg.capital, mon = cfg.monthly || 0;
    var out = { months: [i0 > 0 ? rows[i0 - 1][0] : prevMonth(rows[0][0])], port: [v], bench: [b], invested: [v], pr: [], br: [] };
    var ix = 1, bx = 1, pk = 1, bpk = 1, dd = 0, bdd = 0;
    for (var i = i0; i <= i1; i++) {
      var r = f.at(rows[i]) - fee, rb = rows[i][1];
      v = (v + mon) * (1 + r); b = (b + mon) * (1 + rb);
      ix *= 1 + r; bx *= 1 + rb; pk = Math.max(pk, ix); bpk = Math.max(bpk, bx);
      dd = Math.max(dd, 1 - ix / pk); bdd = Math.max(bdd, 1 - bx / bpk);
      out.months.push(rows[i][0]); out.port.push(v); out.bench.push(b); out.invested.push(out.invested[out.invested.length - 1] + mon);
      out.pr.push(r); out.br.push(rb);
    }
    var n = out.pr.length;
    function vol(a) { var m = a.reduce(function (s, x) { return s + x; }, 0) / a.length; return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1) * 12); }
    out.stats = {
      cum: ix - 1, bcum: bx - 1, cagr: Math.pow(ix, 12 / n) - 1, bcagr: Math.pow(bx, 12 / n) - 1,
      vol: n > 2 ? vol(out.pr) : NaN, bvol: n > 2 ? vol(out.br) : NaN, mdd: dd, bmdd: bdd,
      best: Math.max.apply(null, out.pr), worst: Math.min.apply(null, out.pr), bbest: Math.max.apply(null, out.br), bworst: Math.min.apply(null, out.br), proxies: f.P.filter(function (p) { return !p.hist; }).map(function (p) { return p.name; })
    };
    // months to recover after the window (portfolio index back to its pre-crisis level)
    if (cfg.recovery) {
      var j = i1 + 1, m = 0, target = 1;
      // index level at end of window relative to start is ix; recover when cumulative >= 1
      var cur = ix;
      while (j < rows.length && cur < target) { cur *= 1 + f.at(rows[j]) - fee; j++; m++; }
      out.stats.recovery = cur >= target ? m : null;
      var bc = bx, jb = i1 + 1, mb = 0;
      while (jb < rows.length && bc < 1) { bc *= 1 + rows[jb][1]; jb++; mb++; }
      out.stats.brecovery = bc >= 1 ? mb : null;
    }
    return out;
  }

  function prevMonth(m) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1; if (mo === 0) { y--; mo = 12; } return y + "-" + (mo < 10 ? "0" : "") + mo; }
  // European SRRI scale (UCITS KIID, CESR/10-673): risk class 1 to 7 from annual volatility
  var RISK_BANDS = [[0, 0.005, "Very low"], [0.005, 0.02, "Low"], [0.02, 0.05, "Low to medium"], [0.05, 0.10, "Medium"],
    [0.10, 0.15, "Medium to high"], [0.15, 0.25, "High"], [0.25, 0.40, "Very high"]];
  function riskLevel(vol) {
    if (vol !== vol || vol < 0) vol = 0; // NaN or negative: lowest class; Infinity falls in class 7
    for (var i = 0; i < RISK_BANDS.length; i++) {
      var b = RISK_BANDS[i];
      if (vol < b[1] || i === RISK_BANDS.length - 1) return { idx: i, cls: i + 1, label: b[2], pos: (i + Math.min(1, (vol - b[0]) / (b[1] - b[0]))) / RISK_BANDS.length };
    }
  }

  var API = { LIB: LIB, FX: FXP, CLASS_ORDER: A.CLASS_ORDER, PROFILES: PROFILES, CRISES: CRISES, GROUP_CORR: GROUP_CORR, AVG_VOL_FIX: AVG_VOL_FIX,
    RISK_BANDS: RISK_BANDS, MU_MIN: MU_MIN, MU_MAX: MU_MAX, VOL_MAX: VOL_MAX, histMu: histMu, factorStats: factorStats, simulate: simulate, replay: replay, riskLevel: riskLevel, cholesky: cholesky, colStats: colStats };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SIM = API;
})(this);
