/* Sacha Soulat Simulator — interface */
{
  const H = window.HIST, S = window.SIM;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (x) => !isFinite(x) ? "—" : (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("en-US");
  const usdK = (x) => Math.abs(x) >= 1e6 ? "$" + (x / 1e6).toFixed(x >= 1e7 ? 0 : 1) + "M" : "$" + Math.round(x / 1000) + "k";
  const pct = (x, d = 1) => !isFinite(x) ? "—" : (x * 100).toFixed(d) + "%";
  const spct = (x, d = 1) => !isFinite(x) ? "—" : (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(d) + "%";
  const CLS_COL = { "Global indices": "#4c8dff", "Information Technology": "#a78bfa", "Communication Services": "#f472b6", "Consumer Discretionary": "#fb923c",
    "Consumer Staples": "#facc15", "Financials": "#38bdf8", "Health Care": "#34d399", "Energy": "#f87171", "Industrials": "#94a3b8", "Materials": "#d6a36a",
    "Utilities": "#5eead4", "Real Estate": "#c084fc", "Bonds & rates": "#c3cad6", "Gold & commodities": "#e0b341", "Defence": "#ff8a65", "Long-term themes": "#2bd47d", "Crypto": "#f7a531" };

  const lib = (id) => S.LIB.find((a) => a.id === id);

  // ---------- state ----------
  const DEF = { holdings: profileHoldings("balanced"), profile: "balanced", cap: 100000, mon: 0, fee: 0.2, win: 0, fat: true, years: 20, bt: 20, crisis: "gfc", tab: "sim" };
  let st = load();
  function profileHoldings(p) { const w = S.PROFILES[p].w; return Object.keys(w).map((id) => ({ id, w: w[id] })); }
  function load() { try { const s = JSON.parse(localStorage.getItem("sss-v2")); if (s && Array.isArray(s.holdings)) { s.holdings = s.holdings.filter((h) => lib(h.id)); if (s.holdings.length) return Object.assign({}, DEF, s); } } catch (e) {} return JSON.parse(JSON.stringify(DEF)); }
  function save() { try { localStorage.setItem("sss-v2", JSON.stringify(st)); } catch (e) {} }

  // ---------- key facts (also used by the ? buttons) ----------
  const FACTS = {
    mc: ["Monte Carlo simulation", "Instead of one forecast, the simulator draws 1,000 possible futures (500 when the portfolio holds more than 25 assets, to keep the page fast) from the assets' returns, volatilities and correlations. The chart shows the middle path (median) and the range where 80% of futures land (10th to 90th percentile)."],
    median: ["Median scenario", "Half of the simulated futures end above this value, half below. Median growth is the yearly growth rate of that middle path. Amounts are nominal dollars: inflation is not deducted, so $100,000 in 20 years buys less than $100,000 today. It is not a promise: the real outcome will almost certainly differ."],
    avg: ["Average vs median return", "The average yearly return is higher than the median growth rate because volatility drags compounding down: +50% then −50% averages 0% but leaves you with 75%. The average return is the one used in the Sharpe ratio."],
    vol: ["Volatility", "How much the portfolio's yearly return typically swings around its average (annualised standard deviation). 15% means a typical year can easily land 15 points above or below the average."],
    sharpe: ["Sharpe ratio", "Extra return earned per unit of risk: (average return − risk-free rate) ÷ volatility. Here the risk-free rate is the latest 10-year Treasury yield, which is stricter than the usual short-term bill rate. Above 0.5 is decent for a long-term portfolio; below 0 means the risk-free rate beats it on average."],
    mdd: ["Maximum drawdown", "The largest fall from a peak to a later low. A 30% drawdown means that at some point the portfolio lost 30% from its best level before recovering."],
    var: ["Expected shortfall (1 year, worst 5%)", "Take the worst 5% of simulated first years (1 year in 20) and average their losses: that is the expected shortfall, also called CVaR. Unlike the simpler Value at Risk, it looks inside the bad tail instead of stopping at its edge."],
    loss: ["Probability of loss", "Share of simulated futures that end below the total amount of money you put in."],
    corr: ["Correlation", "How two assets move together, from −1 (opposite) to +1 (in lockstep). Mixing assets with low correlation, such as stocks and gold, lowers the portfolio's risk."],
    fat: ["Fat tails", "Real markets crash more often than a bell curve predicts. With fat tails on, the model uses a Student-t distribution so extreme months happen more often and hit all assets at once."],
    fx: ["Currency risk", "Results are in US dollars. An asset priced in euros also moves with the EUR/USD exchange rate, which adds risk for a dollar investor."],
    bt: ["Backtest vs projection", "A backtest replays the portfolio on what really happened. A projection imagines what could happen. A good backtest does not guarantee a good future."]
  };
  function showFact(k) { $("dlgT").textContent = FACTS[k][0]; $("dlgB").textContent = FACTS[k][1]; $("dlg").hidden = false; $("dlgX").focus(); }
  $("dlgX").onclick = () => ($("dlg").hidden = true);
  $("dlg").addEventListener("click", (e) => { if (e.target.id === "dlg") $("dlg").hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("dlg").hidden = true; });
  $("facts").innerHTML = Object.keys(FACTS).map((k) => `<article class="fact"><h3>${esc(FACTS[k][0])}</h3><p>${esc(FACTS[k][1])}</p></article>`).join("");

  function showAsset(id) {
    const a = lib(id); if (!a) return;
    $("dlgT").textContent = a.name + (a.ticker ? " · " + a.ticker : "");
    const fx = S.FX[a.ccy];
    $("dlgB").innerHTML = esc(a.desc) + `<br><br><span class="muted">${esc(a.cls)} · ${esc(a.ccy)}${fx ? " (" + esc(fx.name) + ")" : ""}${a.mcap ? " · market cap $" + (a.mcap >= 1000 ? (a.mcap / 1000).toFixed(2) + "T" : a.mcap + "B") : ""}</span><br><span class="muted">Source: ${esc(a.src)}</span>` + (a.url ? `<br><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>` : "");
    $("dlg").hidden = false; $("dlgX").focus();
  }

  // ---------- asset library tab ----------
  let asCat = "All";
  function renderAssets() {
    const q = ($("asQ").value || "").trim().toLowerCase(), have = new Set(st.holdings.map((h) => h.id));
    const cats = ["All", "Top 5 by sector"].concat(S.CLASS_ORDER);
    $("asCats").innerHTML = cats.map((c) => `<button data-cat="${esc(c)}" class="${asCat === c ? "on" : ""}">${esc(c)}</button>`).join("");
    const fs = histStats();
    const list = S.LIB.filter((a) => (asCat === "All" || (asCat === "Top 5 by sector" ? a.top5 : a.cls === asCat)) &&
      (!q || (a.name + " " + a.ticker + " " + a.cls + " " + a.desc).toLowerCase().includes(q)));
    $("asCount").textContent = S.LIB.length + " assets";
    let html = "", last = "";
    S.CLASS_ORDER.forEach((cl) => list.filter((a) => a.cls === cl).forEach((a) => {
      if (cl !== last) { html += `<h3 class="catH">${esc(cl)}</h3>`; last = cl; }
      const mu = a.hist ? S.histMu(a.base, fs, H.meta.lastYield) : a.mu / 100, vol = a.hist ? fs.stats[a.base].vol * S.AVG_VOL_FIX : a.vol / 100;
      const tick = String(a.ticker || a.id).replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
      html += `<div class="asRow"><span class="badge" style="background:${CLS_COL[a.cls] || "#888"}">${esc(tick)}</span>
        <div><div class="asHead"><b>${esc(a.name)}</b><span class="muted small">${esc(a.ticker)} · ${esc(a.ccy)}${a.mcap ? " · $" + (a.mcap >= 1000 ? (a.mcap / 1000).toFixed(2) + "T" : a.mcap + "B") : ""}</span><span class="tag ${a.hist ? "hist" : "est"}">${a.hist ? "History" : "Estimate"}</span></div>
        <p>${esc(a.desc)}</p><div class="src">${pct(mu)} /yr · vol ${pct(vol, 0)} · ${esc(a.src)}${a.url ? ` <a href="${esc(a.url)}" target="_blank" rel="noopener">Source ↗</a>` : ""}</div></div>
        <button class="addBtn" data-add="${esc(a.id)}" ${have.has(a.id) ? "disabled" : ""}>${have.has(a.id) ? "Added" : "+ Add"}</button></div>`;
    }));
    $("asList").innerHTML = html || `<p class="muted">No asset matches “${esc(q)}”.</p>`;
  }
  $("asQ").addEventListener("input", renderAssets);
  $("asCats").addEventListener("click", (e) => { const c = e.target.dataset.cat; if (c) { asCat = c; renderAssets(); } });
  $("asList").addEventListener("click", (e) => { const id = e.target.dataset.add; if (id) { st.holdings.push({ id, w: 10 }); st.profile = "custom"; renderProfiles(); renderHoldings(); soon(true); renderAssets(); } });

  // ---------- holdings panel ----------
  let editing = null;
  function renderProfiles() {
    const keys = Object.keys(S.PROFILES);
    $("profiles").innerHTML = keys.map((k) => `<button data-p="${k}" class="${st.profile === k ? "on" : ""}">${S.PROFILES[k].label}</button>`).join("") + `<button data-p="custom" class="${st.profile === "custom" ? "on" : ""}">Custom</button>`;
  }
  $("profiles").addEventListener("click", (e) => {
    const p = e.target.dataset.p; if (!p) return;
    if (p !== "custom") st.holdings = profileHoldings(p);
    st.profile = p; editing = null; changed();
  });
  function histStats() { return S.factorStats(H, st.win); }
  function renderTotal() {
    const tot = st.holdings.reduce((s, h) => s + (+h.w || 0), 0);
    $("wTotal").textContent = "Total " + Math.round(tot * 10) / 10 + "%" + (tot > 0 && Math.abs(tot - 100) > 0.05 ? " · scaled to 100%" : "");
  }
  function renderHoldings() {
    const fs = histStats();
    renderTotal();
    $("holdings").innerHTML = st.holdings.map((h, i) => {
      const a = lib(h.id), hist = !!a.hist, s = hist ? fs.stats[a.base] : null;
      const mu = h.mu != null ? h.mu / 100 : hist ? S.histMu(a.base, fs, H.meta.lastYield) : a.mu / 100;
      const vol = h.vol != null ? h.vol / 100 : hist ? s.vol * S.AVG_VOL_FIX : a.vol / 100;
      const col = CLS_COL[a.cls] || "#888";
      const tick = a.id.replace(/[^A-Z0-9]/g, "").slice(0, 4);
      let ed = "";
      if (editing === i) ed = `<div style="grid-column:1/-1;display:flex;gap:8px;align-items:end;flex-wrap:wrap" class="form">
          <label>Median growth %/yr<input type="number" step="0.5" min="-95" data-e="mu" data-i="${i}" value="${(mu * 100).toFixed(1)}"></label>
          <label>Volatility %/yr<input type="number" step="1" min="0" max="200" data-e="vol" data-i="${i}" value="${(vol * 100).toFixed(1)}"></label>
          <button class="edit" data-reset="${i}">Reset</button></div>`;
      return `<li><span class="badge" style="background:${col}">${esc(tick)}</span>
        <div><div class="hn" title="${esc(a.name)}">${esc(a.name)}</div>
        <div class="hm"><span class="tag ${hist ? "hist" : "est"}">${hist ? "History" : "Estimate"}</span><span class="${mu >= 0 ? "up" : "down"}">${mu >= 0 ? "▲" : "▼"} ${pct(mu)}</span><span>vol ${pct(vol, 0)}</span>${a.ccy !== "USD" ? `<span>${a.ccy}</span>` : ""}<button class="edit" data-ed="${i}">${editing === i ? "Close" : "Edit"}</button><button class="info" data-inf="${esc(a.id)}">Info</button></div></div>
        <input class="wIn" type="number" min="0" max="100" step="1" aria-label="Weight of ${esc(a.name)} in %" data-w="${i}" value="${h.w}">
        <button class="rm" data-rm="${i}" aria-label="Remove ${esc(a.name)}">×</button>${ed}</li>`;
    }).join("") || `<li><span></span><span class="muted">Add an asset to start.</span></li>`;
    const have = new Set(st.holdings.map((h) => h.id)), groups = {};
    S.LIB.forEach((a) => { if (!have.has(a.id)) (groups[a.cls] = groups[a.cls] || []).push(a); });
    $("addSel").innerHTML = `<option value="">+ Add an asset…</option>` + S.CLASS_ORDER.filter((g) => groups[g]).map((g) => `<optgroup label="${esc(g)}">${groups[g].map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</optgroup>`).join("");
  }
  $("holdings").addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.w != null) { st.holdings[t.dataset.w].w = Math.max(0, parseFloat(t.value) || 0); st.profile = "custom"; renderProfiles(); renderTotal(); soon(true); }
    if (t.dataset.e) { const v = parseFloat(t.value); if (!isNaN(v)) { st.holdings[t.dataset.i][t.dataset.e] = t.dataset.e === "vol" ? Math.min(S.VOL_MAX * 100, Math.max(0, v)) : Math.max(S.MU_MIN * 100, v); st.profile = "custom"; renderProfiles(); soon(true); } }
  });
  $("holdings").addEventListener("click", (e) => {
    const d = e.target.dataset;
    if (d.rm != null) { st.holdings.splice(+d.rm, 1); st.profile = "custom"; editing = null; changed(); }
    if (d.ed != null) { editing = editing === +d.ed ? null : +d.ed; renderHoldings(); }
    if (d.inf) showAsset(d.inf);
    if (d.reset != null) { delete st.holdings[d.reset].mu; delete st.holdings[d.reset].vol; editing = null; changed(); }
  });
  $("addSel").onchange = (e) => { if (!e.target.value) return; st.holdings.push({ id: e.target.value, w: 10 }); st.profile = "custom"; changed(); };

  // ---------- settings ----------
  const bind = (id, key, parse) => { const el = $(id); el.addEventListener(el.type === "checkbox" ? "change" : "input", () => { st[key] = parse(el); soon(); }); };
  bind("cap", "cap", (el) => Math.max(0, parseFloat(el.value) || 0));
  bind("mon", "mon", (el) => Math.max(0, parseFloat(el.value) || 0));
  bind("fee", "fee", (el) => Math.max(0, parseFloat(el.value) || 0));
  bind("win", "win", (el) => +el.value);
  bind("fat", "fat", (el) => el.checked);
  function syncInputs() { $("cap").value = st.cap; $("mon").value = st.mon; $("fee").value = st.fee; $("win").value = st.win; $("fat").checked = st.fat; }

  // ---------- tabs & pills ----------
  document.querySelector(".tabs").addEventListener("click", (e) => { const t = e.target.dataset.tab; if (t) { st.tab = t; save(); showTab(); } });
  function showTab() {
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === st.tab));
    ["sim", "bt", "cr", "as", "me"].forEach((t) => ($("tab-" + t).hidden = t !== st.tab));
    renderTab();
  }
  function pills(id, key) {
    $(id).addEventListener("click", (e) => { const y = e.target.dataset.y; if (!y) return; st[key] = +y; save(); markPills(); renderTab(true); });
  }
  function markPills() {
    document.querySelectorAll("#horizonPills button").forEach((b) => b.classList.toggle("on", +b.dataset.y === st.years));
    document.querySelectorAll("#btPills button").forEach((b) => b.classList.toggle("on", +b.dataset.y === st.bt));
  }
  pills("horizonPills", "years"); pills("btPills", "bt");

  // ---------- run ----------
  let timer = null, simDirty = true;
  function changed() { renderProfiles(); renderHoldings(); soon(); }
  function soon(keepHoldings) { save(); simDirty = true; if (!keepHoldings) renderHoldings(); clearTimeout(timer); timer = setTimeout(() => renderTab(true), 180); }
  function cfg() { return { hist: H, holdings: st.holdings, capital: st.cap, monthly: st.mon, fee: st.fee, window: st.win, fatTails: st.fat, years: st.years, paths: st.holdings.length > 25 ? 500 : 1000, seed: 20261209 }; }
  function renderTab(force) {
    if (st.tab === "me") return renderMethod();
    if (st.tab === "as") return renderAssets();
    if (!st.holdings.some((h) => +h.w > 0)) return renderEmpty();
    if (st.tab === "sim") renderSim(force);
    if (st.tab === "bt") renderBt();
    if (st.tab === "cr") renderCrises();
  }

  // Empty portfolio: same message on every tab, and no stale charts or figures
  function renderEmpty() {
    const msg = "Add at least one asset with a weight above 0%.";
    ["heroValue", "btValue"].forEach((id) => ($(id).textContent = "—"));
    ["heroDelta", "btDelta"].forEach((id) => ($(id).textContent = msg));
    ["simChart", "btChart", "crChart"].forEach((id) => { $(id).innerHTML = ""; $(id)._draw = null; });
    ["metrics", "btTable"].forEach((id) => ($(id).innerHTML = ""));
    $("gauge").innerHTML = ""; $("riskLabel").textContent = "—"; $("riskVol").textContent = "";
    $("crisisGrid").innerHTML = `<p class="muted">${msg}</p>`;
    ["btNote", "crNote"].forEach((id) => ($(id).textContent = ""));
    lastSim = null; simDirty = true;
  }

  // ---------- simulation tab ----------
  let lastSim = null;
  function renderSim(force) {
    if (!force && lastSim && !simDirty) return;
    $("tab-sim").classList.add("busy");
    setTimeout(() => {
      const r = S.simulate(cfg()); lastSim = r; simDirty = false;
      $("tab-sim").classList.remove("busy");
      $("heroValue").textContent = usd(r.median);
      const gain = r.median - r.invested, vsSp = r.median - r.benchMedian;
      $("heroDelta").innerHTML = `<span class="${gain >= 0 ? "up" : "down"}">${gain >= 0 ? "▲" : "▼"} ${usd(Math.abs(gain))} vs ${usd(r.invested)} invested</span> <span class="muted">·</span> <span class="${vsSp >= 0 ? "up" : "down"}">${vsSp >= 0 ? "+" : "−"}${usd(Math.abs(vsSp)).replace("−", "")} vs 100% S&amp;P 500</span> <span class="muted">in ${st.years} years</span>`;
      const labels = r.bands.p50.map((_, t) => t);
      chart($("simChart"), $("simTip"), {
        x: labels, xfmt: (t) => (t % 12 === 0 ? "Y" + t / 12 : ""), xtick: (t) => t % (st.years > 10 ? 60 : 12) === 0,
        tipTitle: (t) => (t < 12 ? t + " months" : "Year " + (t / 12).toFixed(t % 12 ? 1 : 0)),
        band: [r.bands.p10, r.bands.p90],
        lines: [{ v: r.bands.invested, c: "#55555c", dash: "2 4", n: "Invested" }, { v: r.bands.bench50, c: "var(--sp)", dash: "5 4", n: "S&P 500 median" }, { v: r.bands.p90, c: "transparent", n: "90th pct" }, { v: r.bands.p10, c: "transparent", n: "10th pct" }, { v: r.bands.p50, c: "var(--green)", w: 2.5, n: "Median", main: true }]
      });
      gauge(r.vol);
      $("metrics").innerHTML = [
        ["Median growth", spct(r.medCAGR) + " /yr", "median"], ["Average return", spct(r.expRet) + " /yr", "avg"],
        ["Volatility", pct(r.vol) + " /yr", "vol"], ["Sharpe (vs 10y Treasury)", isFinite(r.sharpe) ? r.sharpe.toFixed(2) : "—", "sharpe"],
        ["Probability of loss", r.probLoss < 0.01 ? "<1%" : pct(r.probLoss), "loss"],
        ["Bad year (worst 5%, avg loss)", isNaN(r.cvar95) ? "—" : r.cvar95 <= 0 ? "no loss" : "−" + pct(r.cvar95) + (st.cap > 0 ? " ≈ −" + usd(r.cvar95 * st.cap).replace("−", "") : ""), "var"], ["Typical max drawdown", "−" + pct(r.medMDD, 0), "mdd"],
        ["Pessimistic (10th pct)", usd(r.p10), "mc"], ["Optimistic (90th pct)", usd(r.p90), "mc"]
      ].map((m) => `<div><dt>${m[0]}<button class="q" data-f="${m[2]}" aria-label="What is ${esc(m[0])}?">?</button></dt><dd>${m[1]}</dd></div>`).join("");
    }, 20);
  }
  $("metrics").addEventListener("click", (e) => { if (e.target.dataset.f) showFact(e.target.dataset.f); });

  function gauge(vol) {
    const lv = S.riskLevel(vol), K = S.RISK_BANDS.length, cols = ["#2bd47d", "#6fd86a", "#b5dc5a", "#e0b341", "#ff9f4c", "#ff7a4f", "#ff5a5f"], cx = 120, cy = 120, R = 92;
    let s = "";
    for (let i = 0; i < K; i++) {
      const a0 = Math.PI + (i / K) * Math.PI + 0.03, a1 = Math.PI + ((i + 1) / K) * Math.PI - 0.03;
      s += `<path d="M${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)} A${R} ${R} 0 0 1 ${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}" stroke="${cols[i]}" stroke-width="${i === lv.idx ? 16 : 10}" fill="none" stroke-linecap="round" opacity="${i === lv.idx ? 1 : 0.35}"/>`;
    }
    const a = Math.PI + lv.pos * Math.PI;
    s += `<line x1="${cx}" y1="${cy}" x2="${cx + (R - 22) * Math.cos(a)}" y2="${cy + (R - 22) * Math.sin(a)}" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="7" fill="var(--ink)"/>`;
    $("gauge").innerHTML = s;
    $("riskLabel").textContent = lv.cls + "/7 · " + lv.label; $("riskLabel").style.color = cols[lv.idx];
    $("riskVol").textContent = "Volatility " + pct(vol) + " per year · EU risk scale (SRRI)";
  }

  // ---------- backtest tab ----------
  function renderBt() {
    const b = S.replay({ hist: H, holdings: st.holdings, capital: st.cap, monthly: st.mon, fee: st.fee, years: st.bt });
    const n = b.port.length - 1, last = b.port[n], inv = b.invested[n], s = b.stats;
    $("btValue").textContent = usd(last);
    $("btDelta").innerHTML = `<span class="${last >= inv ? "up" : "down"}">${last >= inv ? "▲" : "▼"} ${usd(Math.abs(last - inv))} on ${usd(inv)} invested</span> <span class="muted">· ${b.months[0]} → ${b.months[n]}</span>`;
    const step = st.bt <= 1 ? 1 : st.bt <= 5 ? 12 : 24;
    chart($("btChart"), $("btTip"), {
      x: b.months, xfmt: (m) => (st.bt <= 1 ? m.slice(2) : m.slice(0, 4)), xtick: (m, i) => (st.bt <= 1 ? i % 2 === 0 : m.endsWith("-01") && (+m.slice(0, 4)) % (step / 12) === 0),
      tipTitle: (m) => m,
      lines: [{ v: b.invested, c: "#55555c", dash: "2 4", n: "Invested" }, { v: b.bench, c: "var(--sp)", dash: "5 4", n: "S&P 500" }, { v: b.port, c: "var(--green)", w: 2.5, n: "Portfolio", main: true }], area: true
    });
    const bLast = b.bench[n], gain = (x) => (inv > 0 ? spct(x / inv - 1) : "—");
    const rows = [["Gain on money invested", gain(last), gain(bLast)], ["Total return (time-weighted)", spct(s.cum), spct(s.bcum)], ["Annual return (CAGR, time-weighted)", spct(s.cagr), spct(s.bcagr)], ["Volatility (monthly averages, understated)", pct(s.vol), pct(s.bvol)], ["Max drawdown", "−" + pct(s.mdd), "−" + pct(s.bmdd)], ["Best month", spct(s.best), spct(s.bbest)], ["Worst month", spct(s.worst), spct(s.bworst)]];
    $("btTable").innerHTML = `<thead><tr><th></th><th>Portfolio</th><th>S&amp;P 500</th></tr></thead><tbody>` + rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("") + `</tbody>`;
    $("btNote").textContent = (s.proxies.length ? "Approximated from their factor (no real history embedded yet): " + s.proxies.join(", ") + ". These proxies only carry market-wide risk, so their real swings and falls would have been much larger. " : "") + "Monthly-average data: real intra-month falls were deeper than shown.";
  }

  // ---------- crises tab ----------
  function renderCrises() {
    const res = S.CRISES.map((c) => ({ c, r: S.replay({ hist: H, holdings: st.holdings, capital: st.cap, monthly: 0, fee: st.fee, from: c.from, to: c.to, recovery: true }) }));
    $("crisisGrid").innerHTML = res.map(({ c, r }) => {
      const s = r.stats, w = (x) => Math.min(100, Math.max(0, -x * 100 / 0.6));
      const rec = (m) => (m == null ? "not yet" : m === 0 ? "none needed" : m + " mo");
      return `<button class="crisis ${st.crisis === c.id ? "on" : ""}" data-c="${c.id}"><h3>${esc(c.name)}</h3><span class="when">${c.from} → ${c.to}</span>
        <div class="crow"><span>Portfolio</span><b class="${s.cum >= 0 ? "up" : "down"}">${spct(s.cum)}</b></div><div class="bar"><i style="width:${w(s.cum)}%"></i></div>
        <div class="crow"><span>S&amp;P 500</span><b class="${s.bcum >= 0 ? "up" : "down"}">${spct(s.bcum)}</b></div><div class="bar sp"><i style="width:${w(s.bcum)}%"></i></div>
        <div class="crow muted"><span>Recovery</span><span>${rec(s.recovery)} vs ${rec(s.brecovery)}</span></div></button>`;
    }).join("");
    const cur = res.find((x) => x.c.id === st.crisis) || res[0];
    chart($("crChart"), $("crTip"), {
      x: cur.r.months, xfmt: (m) => m.slice(2), xtick: (m, i) => i % Math.max(1, Math.ceil(cur.r.months.length / 6)) === 0, tipTitle: (m) => m,
      lines: [{ v: cur.r.bench, c: "var(--sp)", dash: "5 4", n: "S&P 500" }, { v: cur.r.port, c: "var(--green)", w: 2.5, n: "Portfolio", main: true }], area: true
    });
    $("crNote").textContent = cur.c.note + (cur.r.stats.proxies.length ? " Approximated assets (market-wide risk only, real falls would be larger): " + cur.r.stats.proxies.join(", ") + "." : "") + " Recovery = months after the crisis until the portfolio is back to its pre-crisis value (no new contributions).";
  }
  $("crisisGrid").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) { st.crisis = b.dataset.c; save(); renderCrises(); } });

  // ---------- methodology tab ----------
  function renderMethod() {
    const m = H.meta, fs = histStats(), C = fs.corr, nm = ["S&P 500", "Treasuries", "Gold", "EUR/USD"];
    $("dataList").innerHTML = [
      `<li><b>S&amp;P 500 total return, 10-year Treasury yield, inflation:</b> Robert Shiller's monthly data (via datahub.io/core/s-and-p-500), ${esc(m.start)} to ${esc(m.end)}. Total return adds dividends to price changes. Treasury returns are rebuilt from the yield as a 10-year par bond.</li>`,
      `<li><b>Gold:</b> World Bank Commodity Markets "Pink Sheet", monthly average price (via datahub.io/core/gold-prices).</li>`,
      `<li><b>EUR/USD:</b> Federal Reserve monthly rate (via datahub.io/core/exchange-rates). Latest: ${m.lastEurUsd} dollars per euro.</li>`,
      `<li><b>Window in use:</b> ${esc(fs.from)} to ${esc(fs.to)} (${fs.months} months). Correlations: ` + [[0, 1], [0, 2], [0, 3], [1, 2]].map((p) => `${nm[p[0]]}–${nm[p[1]]} ${C[p[0]][p[1]].toFixed(2)}`).join(", ") + `.</li>`,
      `<li><b>Largest companies by sector:</b> market caps from companiesmarketcap.com, read on 8–9 December 2026. The source of every asset is shown in the Assets tab.</li>`,
      `<li><b>Other assets</b> (marked Estimate) use editable assumptions prepared with AI, to be replaced by live market data (FRED and Twelve Data) in the next version.</li>`
    ].join("");
  }

  // ---------- generic chart ----------
  function chart(svg, tip, o) {
    const draw = () => {
      const W = svg.clientWidth, Hh = svg.clientHeight; if (!W || !Hh) return;
      const narrow = W < 520, L = narrow ? 44 : 58, R = 10, T = 10, B = 26;
      const all = []; o.lines.forEach((l) => all.push(...l.v)); if (o.band) all.push(...o.band[0], ...o.band[1]);
      let lo = Math.min(...all), hi = Math.max(...all); if (o.area || o.band) lo = Math.min(lo, 0); else lo = lo * 0.95;
      if (hi === lo) hi = lo + 1;
      const n = o.x.length, X = (i) => L + (i * (W - L - R)) / Math.max(1, n - 1), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (Hh - T - B);
      let s = `<defs><linearGradient id="g${svg.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2bd47d" stop-opacity=".28"/><stop offset="1" stop-color="#2bd47d" stop-opacity="0"/></linearGradient></defs>`;
      for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = Y(v); s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#1f1f24"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#8e8e93">${usdK(v)}</text>`; }
      o.x.forEach((x, i) => { if (o.xtick(x, i) && (!narrow || i % 2 === 0 || n < 30)) s += `<text x="${X(i)}" y="${Hh - 6}" text-anchor="middle" font-size="11" fill="#8e8e93">${esc(o.xfmt(x))}</text>`; });
      if (o.band) { const [a, b] = o.band; s += `<path d="M${b.map((v, i) => X(i) + " " + Y(v)).join("L")}L${a.map((v, i) => X(n - 1 - i) + " " + Y(a[n - 1 - i])).join("L")}Z" fill="url(#g${svg.id})"/>`; }
      o.lines.forEach((l) => {
        if (l.c === "transparent") return;
        const d = l.v.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
        if (o.area && l.main) s += `<path d="${d}L${X(n - 1)} ${Y(Math.max(lo, 0))}L${X(0)} ${Y(Math.max(lo, 0))}Z" fill="url(#g${svg.id})"/>`;
        s += `<path d="${d}" fill="none" stroke="${l.c}" stroke-width="${l.w || 1.5}" ${l.dash ? `stroke-dasharray="${l.dash}"` : ""} stroke-linejoin="round"/>`;
      });
      const main = o.lines.find((l) => l.main); s += `<circle id="dot${svg.id}" r="4.5" fill="var(--green)" cx="${X(n - 1)}" cy="${Y(main.v[n - 1])}"/><line id="cr${svg.id}" y1="${T}" y2="${Hh - B}" stroke="#3a3a40" visibility="hidden"/>`;
      svg.innerHTML = s;
      svg.onpointermove = (e) => {
        const rect = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - rect.left - L) / (W - L - R)) * (n - 1))));
        const c = svg.querySelector("#cr" + svg.id), dot = svg.querySelector("#dot" + svg.id);
        c.setAttribute("x1", X(i)); c.setAttribute("x2", X(i)); c.setAttribute("visibility", "visible");
        dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(main.v[i]));
        tip.hidden = false;
        tip.innerHTML = `<b>${esc(o.tipTitle(o.x[i]))}</b>` + o.lines.slice().reverse().map((l) => `${esc(l.n)}: ${usd(l.v[i])}`).join("<br>");
        const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw, Math.max(0, X(i) + 12 - (X(i) > W / 2 ? tw + 24 : 0))) + "px";
      };
      svg.onpointerleave = () => { tip.hidden = true; const c = svg.querySelector("#cr" + svg.id); if (c) c.setAttribute("visibility", "hidden"); };
    };
    svg._draw = draw; draw();
    if (!svg._ro) { svg._ro = new ResizeObserver(() => svg._draw && svg._draw()); svg._ro.observe(svg); }
  }

  // ---------- start ----------
  syncInputs(); renderProfiles(); renderHoldings(); markPills(); showTab();
}
