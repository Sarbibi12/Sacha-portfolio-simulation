/* Sacha Soulat Simulator — interface */
(() => {
  "use strict";
  const H = window.HIST, S = window.SIM;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (x) => !isFinite(x) ? "—" : (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("en-US");
  const usdK = (x) => { const a = Math.abs(x), sg = x < 0 ? "−$" : "$";
    return a >= 1e6 ? sg + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e4 ? sg + Math.round(a / 1000) + "k" : a >= 1000 ? sg + (a / 1000).toFixed(1) + "k" : sg + Math.round(a); };
  const safeUrl = (u) => (/^https:\/\//i.test(String(u || "")) ? u : null);
  const COL = { green: "#2bd47d", sp: "#9aa0a6", ink: "#f5f5f7", inv: "#7a7a80" };
  const pct = (x, d = 1) => !isFinite(x) ? "—" : (x * 100).toFixed(d) + "%";
  const spct = (x, d = 1) => !isFinite(x) ? "—" : (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(d) + "%";
  const CLS_COL = { "Global indices": "#4c8dff", "Information Technology": "#a78bfa", "Communication Services": "#f472b6", "Consumer Discretionary": "#fb923c",
    "Consumer Staples": "#facc15", "Financials": "#38bdf8", "Health Care": "#34d399", "Energy": "#f87171", "Industrials": "#94a3b8", "Materials": "#d6a36a",
    "Utilities": "#5eead4", "Real Estate": "#c084fc", "Bonds & rates": "#c3cad6", "Gold & commodities": "#e0b341", "Defence": "#ff8a65", "Long-term themes": "#2bd47d", "Crypto": "#f7a531" };

  const lib = (id) => S.LIB.find((a) => a.id === id);

  // ---------- state ----------
  const TABS = ["sim", "bt", "cr", "as", "me"];
  const DEF = { holdings: profileHoldings("balanced"), profile: "balanced", cap: 100000, mon: 0, fee: 0.2, win: 0, fat: true, sp: false, years: 20, bt: 20, crisis: "gfc", tab: "sim" };
  function profileHoldings(p) { const w = S.PROFILES[p].w; return Object.keys(w).map((id) => ({ id, w: w[id] })); }
  // Saved state is untrusted (it can be stale or edited): copy only known keys, with checked types and ranges
  const num = (x, lo, hi, d) => { x = Number(x); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const oneOf = (x, list, d) => (list.includes(x) ? x : d);
  // Portfolio fields only (no tab or chart choices): used by saved portfolios, share links and file import
  const PKEYS = ["holdings", "profile", "cap", "mon", "fee", "win", "fat"];
  function cleanPortfolio(s) {
    if (!s || typeof s !== "object" || !Array.isArray(s.holdings)) return null;
    const seen = new Set();
    const hs = s.holdings.filter((h) => h && typeof h.id === "string" && lib(h.id) && !seen.has(h.id) && seen.add(h.id)).slice(0, S.LIB.length).map((h) => {
      const o = { id: h.id, w: num(h.w, 0, 1000, 0) };
      if (h.mu != null && isFinite(+h.mu)) o.mu = num(h.mu, S.MU_MIN * 100, S.MU_MAX * 100, 0);
      if (h.vol != null && isFinite(+h.vol)) o.vol = num(h.vol, 0, S.VOL_MAX * 100, 0);
      return o;
    });
    if (!hs.length) return null;
    return { holdings: hs, profile: oneOf(s.profile, Object.keys(S.PROFILES).concat("custom"), "custom"),
      cap: num(s.cap, 0, 1e12, DEF.cap), mon: num(s.mon, 0, 1e9, DEF.mon), fee: num(s.fee, 0, 10, DEF.fee),
      win: oneOf(+s.win, [0, 5, 10, 20], DEF.win), fat: typeof s.fat === "boolean" ? s.fat : DEF.fat };
  }
  function load() {
    const d = JSON.parse(JSON.stringify(DEF));
    try {
      const s = JSON.parse(localStorage.getItem("sss-v2"));
      const p = cleanPortfolio(s);
      if (!p) return d;
      return Object.assign(p, {
        years: oneOf(+s.years, [5, 10, 20, 30], DEF.years), bt: oneOf(+s.bt, [1, 3, 5, 10, 20], DEF.bt),
        crisis: oneOf(s.crisis, S.CRISES.map((c) => c.id), DEF.crisis), tab: oneOf(s.tab, TABS, DEF.tab), sp: s.sp === true,
        name: typeof s.name === "string" ? s.name.slice(0, 40) : "" });
    } catch (e) { return d; }
  }
  let st = load();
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
  // Help dialog: native <dialog> (focus stays inside, Escape closes), focus returns to the button that opened it
  let opener = null;
  function openDlg() { opener = document.activeElement; const d = $("dlg"); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute("open", ""); $("dlgX").focus(); }
  function closeDlg() { const d = $("dlg"); if (d.close) d.close(); else d.removeAttribute("open"); }
  $("dlg").addEventListener("close", () => { if (opener && opener.focus) opener.focus(); opener = null; });
  $("dlgX").onclick = closeDlg;
  $("dlg").addEventListener("click", (e) => { if (e.target.id === "dlg") closeDlg(); });
  function showFact(k) { $("dlgT").textContent = FACTS[k][0]; $("dlgB").textContent = FACTS[k][1]; openDlg(); }
  $("facts").innerHTML = Object.keys(FACTS).map((k) => `<article class="fact"><h3>${esc(FACTS[k][0])}</h3><p>${esc(FACTS[k][1])}</p></article>`).join("");

  function showAsset(id) {
    const a = lib(id); if (!a) return;
    $("dlgT").textContent = a.name + (a.ticker ? " · " + a.ticker : "");
    const fx = S.FX[a.ccy];
    const u = safeUrl(a.url);
    $("dlgB").innerHTML = esc(a.desc) + `<br><br><span class="muted">${esc(a.cls)} · ${esc(a.ccy)}${fx ? " (" + esc(fx.name) + ")" : ""}${a.mcap ? " · market cap $" + esc(a.mcap >= 1000 ? (a.mcap / 1000).toFixed(2) + "T" : a.mcap + "B") : ""}</span><br><span class="muted">Source: ${esc(a.src)}</span>` + (u ? `<br><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https:\/\//i, "").replace(/\/$/, ""))}</a>` : "");
    openDlg();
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
        <div><div class="asHead"><b>${esc(a.name)}</b><span class="muted small">${esc(a.ticker)} · ${esc(a.ccy)}${a.mcap ? " · $" + esc(a.mcap >= 1000 ? (a.mcap / 1000).toFixed(2) + "T" : a.mcap + "B") : ""}</span><span class="tag ${a.hist ? "hist" : "est"}">${a.hist ? "History" : "Estimate"}</span></div>
        <p>${esc(a.desc)}</p><div class="src">${pct(mu)} /yr · vol ${pct(vol, 0)} · ${esc(a.src)}${safeUrl(a.url) ? ` <a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ""}</div></div>
        <button class="addBtn" data-add="${esc(a.id)}" ${have.has(a.id) ? "disabled" : ""}>${have.has(a.id) ? "Added" : "+ Add"}</button></div>`;
    }));
    $("asList").innerHTML = html || `<p class="muted">No asset matches “${esc(q)}”.</p>`;
  }
  let asTimer = null;
  $("asQ").addEventListener("input", () => { clearTimeout(asTimer); asTimer = setTimeout(renderAssets, 120); });
  $("asCats").addEventListener("click", (e) => { const c = e.target.dataset.cat; if (c) { asCat = c; renderAssets(); } });
  $("asList").addEventListener("click", (e) => { const id = e.target.dataset.add; if (id && addAsset(id)) { renderAssets(); const nb = $("asList").querySelector(".addBtn:not([disabled])"); (nb || $("asQ")).focus({ preventScroll: true }); } });

  // ---------- holdings panel ----------
  let editing = null;
  function renderProfiles() {
    const keys = Object.keys(S.PROFILES);
    $("profiles").innerHTML = keys.map((k) => `<button data-p="${esc(k)}" class="${st.profile === k ? "on" : ""}" aria-pressed="${st.profile === k}">${esc(S.PROFILES[k].label)}</button>`).join("") + `<button data-p="custom" class="${st.profile === "custom" ? "on" : ""}" aria-pressed="${st.profile === "custom"}">Custom</button>`;
    renderMobileBar();
  }
  $("profiles").addEventListener("click", (e) => {
    const p = e.target.dataset.p; if (!p) return;
    if (p !== "custom" && !S.PROFILES[p]) return;
    if (p !== "custom") st.holdings = profileHoldings(p);
    st.profile = p; editing = null; changed();
  });
  function histStats() { return S.factorStats(H, st.win); }
  const total = () => st.holdings.reduce((s, h) => s + (+h.w || 0), 0);
  function renderTotal() {
    const tot = total();
    const off = tot > 0 && Math.abs(tot - 100) > 0.05, left = Math.round((100 - tot) * 10) / 10;
    const t = $("wTotal");
    t.textContent = "Total " + Math.round(tot * 10) / 10 + "%" + (tot <= 0 ? " · 100% left" : !off ? " ✓" : left > 0 ? " · " + left + "% left" : " · " + -left + "% over");
    t.classList.toggle("warn", off || tot <= 0); t.classList.toggle("ok", !off && tot > 0); $("alloc").classList.toggle("over", tot > 100.05);
    t.title = off ? "The simulation scales weights to 100%. Click Make 100% to fix the numbers." : "";
    $("normBtn").hidden = !off; $("eqBtn").hidden = st.holdings.length < 2;
    // Allocation bar: one segment per asset, coloured by category; the grey rest shows what is still unallocated
    const scale = Math.max(100, tot);
    $("allocBar").innerHTML = st.holdings.filter((h) => +h.w > 0).map((h) => { const a = lib(h.id);
      return `<i style="width:${((+h.w / scale) * 100).toFixed(2)}%;background:${CLS_COL[a.cls] || "#888"}" title="${esc(a.name)} ${+h.w}%"></i>`; }).join("");
    renderMobileBar(); renderCurName();
  }
  $("normBtn").onclick = () => {
    const tot = total(); if (!(tot > 0)) return;
    st.holdings.forEach((h) => (h.w = Math.round(((+h.w || 0) / tot) * 1000) / 10));
    // rounding can leave 99.9 or 100.1: give the difference to the largest weight
    const big = st.holdings.reduce((a, h) => (h.w > a.w ? h : a), st.holdings[0]);
    big.w = Math.round((big.w + 100 - st.holdings.reduce((s, h) => s + h.w, 0)) * 10) / 10;
    st.profile = "custom"; changed();
  };
  $("eqBtn").onclick = () => {
    const n = st.holdings.length; if (!n) return;
    const base = Math.floor(1000 / n), extra = 1000 - base * n; // in tenths of a percent: the first "extra" assets get 0.1 more
    st.holdings.forEach((h, i) => (h.w = (base + (i < extra ? 1 : 0)) / 10));
    st.profile = "custom"; changed();
  };
  function renderMobileBar() {
    const p = st.profile === "custom" ? "Custom" : S.PROFILES[st.profile].label, n = st.holdings.filter((h) => +h.w > 0).length;
    $("mobileSum").textContent = p + " · " + n + " asset" + (n === 1 ? "" : "s") + " · " + usdK(st.cap) + (st.mon ? " + " + usdK(st.mon) + "/mo" : "");
  }
  $("mobileEdit").onclick = () => { $("side").scrollIntoView({ behavior: "smooth", block: "start" }); const f = Array.from($("side").querySelectorAll("input,button,select")).find((el) => !el.hidden && el.offsetParent !== null); if (f) setTimeout(() => f.focus({ preventScroll: true }), 400); };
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
          <label>Median growth %/yr<input type="number" step="0.5" min="-95" max="100" data-e="mu" data-i="${i}" value="${(mu * 100).toFixed(1)}"></label>
          <label>Volatility %/yr<input type="number" step="1" min="0" max="200" data-e="vol" data-i="${i}" value="${(vol * 100).toFixed(1)}"></label>
          <button class="edit" data-reset="${i}">Reset</button></div>`;
      return `<li><span class="badge" style="background:${col}">${esc(tick)}</span>
        <div><div class="hn" title="${esc(a.name)}">${esc(a.name)}</div>
        <div class="hm"><span class="tag ${hist ? "hist" : "est"}">${hist ? "History" : "Estimate"}</span><span class="${mu >= 0 ? "up" : "down"}">${mu >= 0 ? "▲" : "▼"} ${pct(mu)}</span><span>vol ${pct(vol, 0)}</span>${a.ccy !== "USD" ? `<span>${esc(a.ccy)}</span>` : ""}<button class="edit" data-ed="${i}">${editing === i ? "Close" : "Edit"}</button><button class="info" data-inf="${esc(a.id)}">Info</button></div></div>
        <span class="wWrap"><input class="wIn" type="number" min="0" max="100" step="0.1" aria-label="Weight of ${esc(a.name)} in %" data-w="${i}" value="${Number(h.w) || 0}"><i aria-hidden="true">%</i></span>
        <button class="rm" data-rm="${i}" aria-label="Remove ${esc(a.name)}">×</button>${ed}</li>`;
    }).join("") || `<li><span></span><span class="muted">Add an asset to start.</span></li>`;
    renderPicker();
  }
  $("holdings").addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.w != null) { st.holdings[t.dataset.w].w = Math.max(0, parseFloat(t.value) || 0); st.profile = "custom"; renderProfiles(); renderTotal(); soon(true); }
    if (t.dataset.e) { const v = parseFloat(t.value); if (!isNaN(v)) { st.holdings[t.dataset.i][t.dataset.e] = t.dataset.e === "vol" ? Math.min(S.VOL_MAX * 100, Math.max(0, v)) : Math.min(S.MU_MAX * 100, Math.max(S.MU_MIN * 100, v)); st.profile = "custom"; renderProfiles(); renderCurName(); soon(true); } }
  });
  $("holdings").addEventListener("click", (e) => {
    const d = e.target.dataset;
    if (d.rm != null) { st.holdings.splice(+d.rm, 1); st.profile = "custom"; editing = null; changed(); }
    if (d.ed != null) { editing = editing === +d.ed ? null : +d.ed; renderHoldings(); }
    if (d.inf) showAsset(d.inf);
    if (d.reset != null) { delete st.holdings[d.reset].mu; delete st.holdings[d.reset].vol; editing = null; changed(); }
  });

  // ---------- asset picker (search with suggestions, replaces the long drop-down list) ----------
  // New asset weight: whatever is left to reach 100%, or 10% if the portfolio is already full (then "Make 100%" appears)
  function addAsset(id) {
    if (!lib(id) || st.holdings.some((h) => h.id === id)) return false;
    const left = Math.round((100 - total()) * 10) / 10;
    st.holdings.push({ id, w: left >= 1 ? left : 10 }); st.profile = "custom"; changed();
    toast(lib(id).name + " added at " + (left >= 1 ? left : 10) + "%");
    return true;
  }
  const POPULAR = ["URTH", "QQQ", "EEM", "UST10", "GOLD", "BTC", "AAPL", "NVDA"];
  const norm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // Rank: exact ticker, then name/ticker starting with the query, then any word starting with it, then anywhere (also in the description)
  function search(q) {
    const have = new Set(st.holdings.map((h) => h.id)), words = norm(q).split(/\s+/).filter(Boolean);
    const pool = S.LIB.filter((a) => !have.has(a.id));
    if (!words.length) return POPULAR.map(lib).filter((a) => a && !have.has(a.id));
    const score = (a) => {
      const name = norm(a.name), tick = norm(a.ticker + " " + a.id), cls = norm(a.cls), all = name + " " + tick + " " + cls + " " + norm(a.desc);
      if (!words.every((w) => all.includes(w))) return -1;
      const w = words[0]; let s = 0;
      if (tick.split(/[\s/.]+/).includes(w)) s += 100;
      if (name.startsWith(w)) s += 60; else if ((" " + name).includes(" " + w)) s += 40; else if (name.includes(w)) s += 5;
      if (tick.startsWith(w)) s += 30;
      if ((" " + cls).includes(" " + w)) s += 35; else if (cls.includes(w)) s += 5;
      return s + (a.mcap ? Math.min(5, a.mcap / 1000) : 0);
    };
    return pool.map((a) => [a, score(a)]).filter((x) => x[1] >= 0).sort((x, y) => y[1] - x[1]).slice(0, 8).map((x) => x[0]);
  }
  let pickRes = [], pickAt = -1;
  const tagOf = (a) => `<span class="tag ${a.hist ? "hist" : "est"}" title="${a.hist ? "Based on real past prices" : "Based on assumed return and volatility (editable)"}">${a.hist ? "History" : "Estimate"}</span>`;
  function badgeOf(a) { return `<span class="badge sm" style="background:${CLS_COL[a.cls] || "#888"}">${esc(String(a.ticker || a.id).replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase())}</span>`; }
  function renderPicker() {
    const have = new Set(st.holdings.map((h) => h.id));
    $("quickAdd").innerHTML = POPULAR.filter((id) => lib(id) && !have.has(id)).slice(0, 4).map((id) => `<button type="button" data-quick="${esc(id)}">+ ${esc(lib(id).name)}</button>`).join("") + `<button type="button" class="ghost" id="browseBtn">Browse all ${S.LIB.length}</button>`;
    if (!$("pickList").hidden) drawPick();
  }
  function drawPick() {
    const q = $("pickQ").value.trim(); pickRes = search(q);
    if (pickAt >= pickRes.length) pickAt = pickRes.length - 1;
    const head = q ? "" : `<li class="pickHead" role="presentation">Popular choices · History = real past prices, Estimate = assumed figures</li>`;
    $("pickList").innerHTML = head + (pickRes.map((a, i) => `<li role="option" id="pk-${i}" data-pick="${esc(a.id)}" aria-selected="${i === pickAt}" class="${i === pickAt ? "on" : ""}">${badgeOf(a)}<span class="pkTxt"><b>${esc(a.name)}</b><span class="muted small">${esc(a.ticker)} · ${esc(a.cls)}</span></span>${tagOf(a)}</li>`).join("") ||
      `<li class="pickHead" role="presentation">No asset matches “${esc(q)}”. Try a ticker (NVDA), a sector (energy) or a theme (crypto).</li>`);
    if (pickAt >= 0) $("pickQ").setAttribute("aria-activedescendant", "pk-" + pickAt); else $("pickQ").removeAttribute("aria-activedescendant");
    $("pickLive").textContent = q ? (pickRes.length ? pickRes.length + " result" + (pickRes.length === 1 ? "" : "s") : "No asset matches") : "";
    const on = $("pickList").querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function openPick(open) { $("pickList").hidden = !open; $("pickQ").setAttribute("aria-expanded", open); if (open) drawPick(); else pickAt = -1; }
  $("pickQ").addEventListener("focus", () => { openPick(true);
    if (matchMedia("(min-width:981px)").matches) requestAnimationFrame(() => $("pickList").scrollIntoView({ block: "nearest" })); });
  $("pickQ").addEventListener("input", () => { pickAt = $("pickQ").value.trim() ? 0 : -1; openPick(true); });
  $("pickQ").addEventListener("keydown", (e) => {
    const n = pickRes.length;
    if (e.key === "ArrowDown") { e.preventDefault(); if ($("pickList").hidden) openPick(true); pickAt = n ? (pickAt + 1) % n : -1; drawPick(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); pickAt = n ? (pickAt <= 0 ? n - 1 : pickAt - 1) : -1; drawPick(); }
    else if (e.key === "Enter") { e.preventDefault(); const a = pickRes[pickAt >= 0 ? pickAt : 0]; if (a && ($("pickQ").value.trim() || pickAt >= 0)) pickOne(a); }
    else if (e.key === "Escape") { if (!$("pickList").hidden) { e.preventDefault(); openPick(false); } }
  });
  function pickOne(a) { if (!a) return; addAsset(a.id); $("pickQ").value = ""; pickAt = -1; $("pickQ").focus(); openPick(true); }
  $("pickList").addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the search box
  $("pickList").addEventListener("click", (e) => { const li = e.target.closest("[data-pick]"); if (li) pickOne(lib(li.dataset.pick)); });
  document.addEventListener("pointerdown", (e) => { if (!$("picker").contains(e.target)) openPick(false); });
  $("pickQ").addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== $("pickQ")) openPick(false); }, 0));
  $("quickAdd").addEventListener("click", (e) => {
    if (e.target.id === "browseBtn") return browseAll();
    const id = e.target.dataset.quick; if (!id) return;
    addAsset(id); const nb = $("quickAdd").querySelector("button"); if (nb) nb.focus(); // focus the next chip, not lost on <body>
  });
  const browseAll = () => { goTab("as"); $("tab-as").scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => $("asQ").focus({ preventScroll: true }), 300); };

  // ---------- my portfolios: saved in this browser (localStorage), plus share link and file export/import ----------
  const MYKEY = "sss-portfolios-v1", MYMAX = 50;
  const snap = (p) => JSON.stringify(PKEYS.map((k) => p[k]));
  function readMy() {
    try { const a = JSON.parse(localStorage.getItem(MYKEY)); if (!Array.isArray(a)) return [];
      return a.map((x) => { const p = x && cleanPortfolio(x); return p && typeof x.name === "string" && x.name.trim() ? Object.assign(p, { name: x.name.trim().slice(0, 40), saved: typeof x.saved === "string" ? x.saved : "" }) : null; }).filter(Boolean).slice(0, MYMAX);
    } catch (e) { return []; }
  }
  let my = readMy();
  function writeMy() { try { localStorage.setItem(MYKEY, JSON.stringify(my)); return true; } catch (e) { toast("Could not save: this browser blocks local storage (private mode?)."); return false; } }
  const pick = (o) => { const r = {}; PKEYS.forEach((k) => (r[k] = JSON.parse(JSON.stringify(o[k])))); return r; };
  const short = (n) => (n.length > 24 ? n.slice(0, 22) + "…" : n);
  const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
  function summary(p) { const n = p.holdings.length; return n + " asset" + (n === 1 ? "" : "s") + " · " + usdK(p.cap) + (p.mon ? " + " + usdK(p.mon) + "/mo" : ""); }
  let curState = "";
  function renderCurName() {
    const m = st.name && my.find((x) => x.name === st.name), edited = m && snap(m) !== snap(st);
    $("curName").textContent = m ? m.name + (edited ? " · edited" : "") : "";
    $("quickSave").textContent = edited ? "Save changes" : "Save";
    $("quickSave").hidden = !!m && !edited;
    const k = (m ? m.name : "") + (edited ? 1 : 0); if (k !== curState) { curState = k; if ($("savedList").children.length) renderMyList(); }
  }
  $("quickSave").onclick = () => {
    const m = st.name && my.find((x) => x.name === st.name);
    if (m) return $("saveForm").requestSubmit();
    $("myCard").scrollIntoView({ behavior: "smooth", block: "nearest" }); $("saveName").focus({ preventScroll: true });
  };
  function renderMy() { renderMyList(); renderCurName(); }
  function renderMyList() {
    $("myCount").textContent = my.length ? my.length + " saved" : "";
    $("savedList").innerHTML = my.map((p, i) => { const cur = p.name === st.name, same = cur && snap(p) === snap(st);
      return `<li><button type="button" class="svName" data-perf="${i}" aria-expanded="${perfOpen === p.name}"><b>${esc(p.name)}</b><span class="muted small">${cur ? `<span class="cur">${same ? "Open now" : "Open, edited"}</span> · ` : ""}${esc(summary(p))}${fmtDate(p.saved) ? " · " + esc(fmtDate(p.saved)) : ""} · <span class="perfLink">${perfOpen === p.name ? "Hide performance ▴" : "Performance ▾"}</span></span></button>
      ${same ? "<span></span>" : `<button type="button" class="chipBtn" data-load="${i}" aria-label="${cur ? "Revert to saved " : "Load "}${esc(p.name)}">${cur ? "Revert" : "Load"}</button>`}<button type="button" class="rm" data-del="${i}" aria-label="Delete ${esc(p.name)}">×</button>${perfOpen === p.name ? perfHtml(p) : ""}</li>`; }).join("") ||
      `<li class="empty muted small">No saved portfolio yet. Build one above, give it a name and press Save.</li>`;
  }
  // Performance of a saved portfolio on real monthly data (same engine as the Backtest tab, no contributions):
  // the past 1, 5 and 20 years, and the months completed since it was saved (data ends at H.meta.end)
  let perfOpen = null;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monName = (m) => MON[+m.slice(5, 7) - 1] + " " + m.slice(0, 4);
  const nextMonth = (m) => { let y = +m.slice(0, 4), mo = +m.slice(5, 7) + 1; if (mo > 12) { y++; mo = 1; } return y + "-" + (mo < 10 ? "0" : "") + mo; };
  // Daily prices (public/data/prices.json, refreshed every night by the price robot): buy-and-hold value since the save date.
  // Start price = last close BEFORE the save day; assets without daily prices are left out and the covered share is shown.
  let PR = null, prLoading = false;
  function loadPrices() {
    if (PR || prLoading) return; prLoading = true;
    fetch("data/prices.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j) => { PR = j && j.assets && typeof j.assets === "object" ? j : { assets: {} }; prLoading = false;
        if (perfOpen) { const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.perf : null; renderMyList();
          if (f != null) { const nb = $("savedList").querySelector(`[data-perf="${f}"]`); if (nb) nb.focus(); } } });
  }
  const dayOf = (t) => Math.floor(t / 864e5);
  function series(id) { // [[day number, close], ...] or null
    const a = PR && PR.assets[id]; if (!a || !Array.isArray(a.c) || !Array.isArray(a.d) || isNaN(Date.parse(a.s))) return null;
    let d = dayOf(Date.parse(a.s)); const out = [[d, +a.c[0]]];
    for (let i = 1; i < a.c.length; i++) { d += +a.d[i - 1] || 1; out.push([d, +a.c[i]]); }
    return out.every((x) => x[1] > 0 && isFinite(x[1])) ? out : null;
  }
  function since(id, day0) { // growth factor of one asset from the last close before day0 to its latest close
    const z = series(id); if (!z) return null;
    let i = -1; for (let k = 0; k < z.length && z[k][0] < day0; k++) i = k;
    const late = i < 0; if (late) i = 0; // saved before the stored window: start at its first day
    return { g: z[z.length - 1][1] / z[i][1], from: z[i][0], to: z[z.length - 1][0], late };
  }
  const dayName = (d) => new Date(d * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  function dailyHtml(p, sd) {
    if (!PR) { loadPrices(); return `<p class="muted">Loading daily prices…</p>`; }
    const day0 = dayOf(Date.UTC(sd.getFullYear(), sd.getMonth(), sd.getDate()));
    const hs = p.holdings.filter((h) => +h.w > 0), tot = hs.reduce((s, h) => s + +h.w, 0);
    let cov = 0, sum = 0, from = Infinity, to = 0, late = false; const none = [];
    const rs = hs.map((h) => [h, since(h.id, day0)]), newest = Math.max(0, ...rs.map((x) => (x[1] ? x[1].to : 0)));
    rs.forEach(([h, r]) => { if (!r || r.to < newest - 5) { none.push(lib(h.id).name + (r ? " (prices out of date)" : "")); return; } // stale series: left out, and said so
      cov += +h.w; sum += +h.w * r.g; from = Math.min(from, r.from); to = Math.max(to, r.to); late = late || r.late; });
    if (!cov || late) return ""; // nothing priced, or saved before the stored daily window: the monthly line covers the whole period
    if (to <= from || to < day0) return `<p><b>Since saved:</b> first result after the next market close (prices are refreshed every night).</p>`;
    const g = (sum / cov) * Math.pow(1 - p.fee / 100, (to - from) / 365) - 1;
    const b = st.sp ? since("SPX", day0) : null;
    const share = Math.round((cov / tot) * 100);
    return `<div class="sinceBox"><span class="muted">Since saved${late ? " (from " + esc(dayName(from)) + ", first stored day)" : ""}</span><b class="${g >= 0 ? "up" : "down"}">${spct(g, 2)}</b>${b ? `<span class="muted">S&amp;P 500 ${spct(b.g - 1, 2)}</span>` : ""}</div>
      <p>Daily closing prices to ${esc(dayName(to))}, refreshed automatically every night, after fees.${share < 100 ? ` Covers ${share}% of the portfolio: no daily price yet for ${esc(none.join(", "))}.` : ""}</p>`;
  }
  function perfHtml(p) {
    if (!p.holdings.some((h) => +h.w > 0)) return `<div class="svPerf"><p>All weights are 0%: nothing to measure.</p></div>`;
    const run = (o) => S.replay(Object.assign({ hist: H, holdings: p.holdings, capital: 100, monthly: 0, fee: p.fee }, o));
    const y1 = run({ years: 1 }), y5 = run({ years: 5 }), y20 = run({ years: 20 });
    const cell = (lbl, r) => `<div><span class="muted">${lbl}</span><b class="${r.stats.cum >= 0 ? "up" : "down"}">${spct(r.stats.cum)}</b>${st.sp ? `<span class="muted">S&amp;P ${spct(r.stats.bcum)}</span>` : ""}</div>`;
    // sparkline of the last 5 years (portfolio, plus S&P 500 when the comparison is on)
    const W = 300, Hh = 56, v = y5.port, bv = y5.bench, all = st.sp ? v.concat(bv) : v, lo = Math.min(...all), hi = Math.max(...all);
    const path = (a) => a.map((x, i) => (i ? "L" : "M") + ((i * W) / (a.length - 1)).toFixed(1) + " " + (Hh - 4 - ((x - lo) / (hi - lo || 1)) * (Hh - 8)).toFixed(1)).join("");
    const spark = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Value over the last 5 years: ${spct(y5.stats.cum)}">${st.sp ? `<path d="${path(bv)}" fill="none" stroke="${COL.sp}" stroke-dasharray="4 3" stroke-width="1.2" vector-effect="non-scaling-stroke"/>` : ""}<path d="${path(v)}" fill="none" stroke="${COL.green}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    // since saved: full months after the save month that are already in the data
    // save month in the visitor's local time (the date shown next to the name), only if it is a real date
    const sd = new Date(p.saved || ""), ok = !isNaN(sd) && sd.getFullYear() >= 1990 && sd.getFullYear() <= 2200;
    const sm = ok ? sd.getFullYear() + "-" + String(sd.getMonth() + 1).padStart(2, "0") : null;
    const from = sm && (nextMonth(sm) < H.rows[0][0] ? H.rows[0][0] : nextMonth(sm));
    let since;
    if (!sm) since = "Save date unknown.";
    else if (from > H.meta.end) since = `Since saved, monthly data: first result once ${monName(from)} is in the data (updated automatically).`;
    else { const r = run({ from }); since = `Since saved (${esc(monName(from))} → ${esc(monName(H.meta.end))}): <b class="${r.stats.cum >= 0 ? "up" : "down"}">${spct(r.stats.cum)}</b>${st.sp ? ` vs S&amp;P 500 ${spct(r.stats.bcum)}` : ""}.`; }
    const prox = y1.stats.proxies.length ? ` <b>Approximate:</b> no real price history yet for ${esc(y1.stats.proxies.join(", "))}, so their part is a statistical proxy built from their market factor.` : "";
    const daily = sm ? dailyHtml(p, sd) : "";
    return `<div class="svPerf">${daily}<div class="row3">${cell("Past year", y1)}${cell("5 years", y5)}${cell("20 years", y20)}</div>${spark}${daily ? "" : `<p>${since}</p>`}<p>Real monthly data to ${esc(monName(H.meta.end))}, after fees, without contributions.${prox}</p></div>`;
  }

  $("saveForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("saveName").value.trim().slice(0, 40) || (st.name || "");
    if (!name) { $("saveName").focus(); toast("Type a name first."); return; }
    if (!st.holdings.length) { toast("Add at least one asset before saving."); return; }
    const p = Object.assign(pick(st), { name, saved: new Date().toISOString() });
    const i = my.findIndex((x) => x.name.toLowerCase() === name.toLowerCase());
    if (i < 0 && my.length >= MYMAX) { toast("You already have " + MYMAX + " saved portfolios: delete one first."); return; }
    const old = my.slice();
    if (i >= 0) my[i] = p; else my.unshift(p);
    if (!writeMy()) { my = old; return; }
    st.name = name; save(); $("saveName").value = ""; renderMy();
    toast(i >= 0 ? "“" + short(name) + "” updated" : "“" + short(name) + "” saved in this browser");
  });
  function applyPortfolio(p, name) {
    Object.assign(st, pick(p)); st.name = name || ""; editing = null;
    syncInputs(); changed(); renderMy();
  }
  $("savedList").addEventListener("click", (e) => {
    const pb = e.target.closest("[data-perf]");
    if (pb) { const p = my[+pb.dataset.perf]; if (p) { perfOpen = perfOpen === p.name ? null : p.name; renderMyList(); const nb = $("savedList").querySelector(`[data-perf="${pb.dataset.perf}"]`); if (nb) nb.focus(); } return; }
    const d = e.target.dataset;
    if (d.load != null) { const p = my[+d.load]; if (p) { applyPortfolio(p, p.name); toast("“" + short(p.name) + "” loaded"); } }
    if (d.del != null) {
      const i = +d.del, p = my[i]; if (!p) return;
      my.splice(i, 1); writeMy(); renderMy();
      toast("“" + short(p.name) + "” deleted", "Undo", () => { my.splice(Math.min(i, my.length), 0, p); writeMy(); renderMy(); });
      $("toastAct").focus({ preventScroll: true }); // keyboard users can undo right away
    }
  });
  // Share link: the portfolio is packed into the address (?p=...), nothing is sent to a server
  const b64e = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const b64d = (str) => new TextDecoder().decode(Uint8Array.from(atob(str.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  function shareUrl() {
    const p = pick(st), c = { v: 1, h: p.holdings.map((h) => [h.id, h.w].concat(h.mu != null || h.vol != null ? [h.mu ?? null, h.vol ?? null] : [])), c: p.cap, m: p.mon, f: p.fee, w: p.win, t: p.fat ? 1 : 0, n: st.name || undefined };
    return location.origin + location.pathname + "?p=" + b64e(JSON.stringify(c)) + "#simulation";
  }
  function fromShare(str) {
    const c = JSON.parse(b64d(str));
    if (!c || !Array.isArray(c.h)) return null;
    const p = cleanPortfolio({ holdings: c.h.map((x) => Array.isArray(x) ? { id: x[0], w: x[1], mu: x[2], vol: x[3] } : null), profile: "custom", cap: c.c, mon: c.m, fee: c.f, win: c.w, fat: c.t == null ? undefined : c.t === 1 });
    return p && { p, name: typeof c.n === "string" ? c.n.slice(0, 40) : "" };
  }
  $("shareBtn").onclick = async () => {
    const url = shareUrl(), out = $("shareOut");
    out.value = url; out.hidden = false;
    try { await navigator.clipboard.writeText(url); toast("Share link copied. Anyone who opens it sees this portfolio."); }
    catch (e) { out.focus(); out.select(); out.scrollLeft = 0; toast("Copy the link shown below the buttons."); }
  };
  $("exportBtn").onclick = () => {
    const list = my.length ? my : [Object.assign(pick(st), { name: st.name || "My portfolio", saved: new Date().toISOString() })];
    const blob = new Blob([JSON.stringify({ app: "sacha-soulat-simulator", version: 1, exported: new Date().toISOString(), portfolios: list }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "my-portfolios.json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(list.length + " portfolio" + (list.length === 1 ? "" : "s") + " exported to my-portfolios.json");
  };
  $("importBtn").onclick = () => $("importFile").click();
  $("importFile").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    if (f.size > 1e6) { toast("This file is too large to be a portfolio export."); return; }
    try {
      const j = JSON.parse(await f.text()), arr = Array.isArray(j) ? j : j && Array.isArray(j.portfolios) ? j.portfolios : [j];
      let added = 0, bad = 0, same = 0, full = 0; const old = my.slice();
      arr.forEach((x) => {
        const p = x && cleanPortfolio(x);
        if (!p) { bad++; return; }
        let name = (typeof x.name === "string" && x.name.trim() ? x.name.trim() : "Imported").slice(0, 40), k = 2;
        if (my.some((y) => y.name.toLowerCase() === name.toLowerCase() && snap(y) === snap(p))) { same++; return; } // already there: re-importing your own export adds nothing
        while (my.some((y) => y.name.toLowerCase() === name.toLowerCase())) name = (name.replace(/ \(\d+\)$/, "").slice(0, 34) + " (" + k++ + ")");
        if (my.length >= MYMAX) { full++; return; }
        my.push(Object.assign(p, { name, saved: typeof x.saved === "string" ? x.saved : new Date().toISOString() })); added++;
      });
      if (added && !writeMy()) { my = old; return; }
      const why = [bad && bad + " not valid", same && same + " already saved", full && full + " over the limit of " + MYMAX].filter(Boolean).join(", ");
      renderMy(); toast((added ? added + " portfolio" + (added === 1 ? "" : "s") + " imported" : "Nothing imported") + (why ? " (" + why + ")" : "") + ".");
    } catch (err) { toast("Could not read this file: it is not a portfolio export."); }
  };

  // ---------- toast (short confirmation, with an optional Undo) ----------
  let toastT = null, toastFn = null;
  function toast(msg, act, fn) {
    $("toastMsg").textContent = msg; toastFn = fn || null;
    $("toastAct").hidden = !act; $("toastAct").textContent = act || "";
    $("toast").classList.add("show"); clearTimeout(toastT); toastT = setTimeout(hideToast, act ? 8000 : 3500);
  }
  function hideToast() {
    if ($("toast").matches(":hover, :focus-within")) { toastT = setTimeout(hideToast, 1500); return; } // never vanishes while being used
    $("toast").classList.remove("show"); $("toastMsg").textContent = ""; $("toastAct").hidden = true; toastFn = null;
  }
  $("toastAct").onclick = () => { const f = toastFn; toastFn = null; $("toast").classList.remove("show"); $("toastAct").hidden = true; if (f) f(); };

  // ---------- settings ----------
  const bind = (id, key, parse) => { const el = $(id); el.addEventListener(el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input", () => { st[key] = parse(el); renderMobileBar(); renderCurName(); soon(key !== "win"); }); };
  bind("cap", "cap", (el) => Math.max(0, parseFloat(el.value) || 0));
  bind("mon", "mon", (el) => Math.max(0, parseFloat(el.value) || 0));
  bind("fee", "fee", (el) => Math.max(0, parseFloat(el.value) || 0));
  bind("win", "win", (el) => oneOf(+el.value, [0, 5, 10, 20], DEF.win));
  bind("fat", "fat", (el) => el.checked);
  $("resetBtn").onclick = () => { const tab = st.tab; const sp = st.sp; st = JSON.parse(JSON.stringify(DEF)); st.tab = tab; st.sp = sp; st.name = ""; editing = null; syncInputs(); markPills(); changed(); };
  function syncInputs() { $("cap").value = st.cap; $("mon").value = st.mon; $("fee").value = st.fee; $("win").value = st.win; $("fat").checked = st.fat; }

  // ---------- tabs & pills ----------
  // Tabs: ARIA tabs pattern (arrow keys, Home/End), and a shareable #hash per tab
  const HASH = { sim: "simulation", bt: "backtest", cr: "crises", as: "assets", me: "methodology" };
  const fromHash = () => { const h = location.hash.slice(1).toLowerCase(); return TABS.find((t) => HASH[t] === h); };
  const tabBtns = () => Array.from(document.querySelectorAll(".tabs [role=tab]"));
  function goTab(t, focus) {
    st.tab = t; save(); showTab();
    if (location.hash.slice(1) !== HASH[t]) history.replaceState(null, "", "#" + HASH[t]);
    if (focus) $("t-" + t).focus();
  }
  document.querySelector(".tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) goTab(b.dataset.tab); });
  document.querySelector(".tabs").addEventListener("keydown", (e) => {
    const i = TABS.indexOf(st.tab), k = e.key;
    const j = k === "ArrowRight" ? (i + 1) % TABS.length : k === "ArrowLeft" ? (i + TABS.length - 1) % TABS.length : k === "Home" ? 0 : k === "End" ? TABS.length - 1 : -1;
    if (j >= 0) { e.preventDefault(); goTab(TABS[j], true); }
  });
  window.addEventListener("hashchange", () => { const t = fromHash(); if (t && t !== st.tab) { st.tab = t; save(); showTab(); } });
  function showTab() {
    tabBtns().forEach((b) => { const on = b.dataset.tab === st.tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    TABS.forEach((t) => ($("tab-" + t).hidden = t !== st.tab));
    $("facts-sec").hidden = st.tab !== "sim";
    renderTab();
  }
  function pills(id, key) {
    $(id).addEventListener("click", (e) => { const y = e.target.dataset.y; if (!y) return; st[key] = +y; save(); markPills(); if (key === "years") simDirty = true; renderTab(true); });
  }
  function markPills() {
    document.querySelectorAll("#horizonPills button").forEach((b) => { const on = +b.dataset.y === st.years; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    document.querySelectorAll("#btPills button").forEach((b) => { const on = +b.dataset.y === st.bt; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  }
  pills("horizonPills", "years"); pills("btPills", "bt");

  // S&P 500 comparison: hidden by default, shown by clicking "Compare with S&P 500" under any chart
  function markSp() { document.querySelectorAll("[data-sp]").forEach((b) => b.setAttribute("aria-pressed", st.sp)); }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-sp]"); if (!b) return; st.sp = !st.sp; save(); markSp(); lastSim = null; renderTab(true); if (perfOpen) renderMyList(); });

  // ---------- run ----------
  let timer = null, simDirty = true;
  function changed() { renderProfiles(); renderHoldings(); soon(); renderMy(); $("shareOut").hidden = true; }
  function soon(keepHoldings) { save(); simDirty = true; if (!keepHoldings) renderHoldings(); clearTimeout(timer); timer = setTimeout(() => renderTab(true), 180); }
  function cfg() { return { holdings: st.holdings.map((h) => Object.assign({}, h)), capital: st.cap, monthly: st.mon, fee: st.fee, window: st.win, fatTails: st.fat, years: st.years, paths: st.holdings.length > 25 ? 500 : 1000, seed: 20261209 }; }
  // Simulation runs in a Web Worker (the page stays responsive); results are cached per settings, so switching back is instant.
  // If workers are unavailable (e.g. the page is opened as a local file), it runs on the main thread.
  let worker = null, reqId = 0;
  const pending = new Map(), simCache = new Map();
  try {
    worker = new Worker("js/worker.js?v=20261209");
    worker.onmessage = (e) => { const cb = pending.get(e.data.id); pending.delete(e.data.id); if (cb) cb(e.data.error ? null : e.data.r); };
    worker.onerror = (e) => { e.preventDefault(); worker = null; pending.forEach((cb, id) => cb(null)); pending.clear(); };
  } catch (e) { worker = null; }
  function runSim(c, cb) {
    const key = JSON.stringify(c);
    if (simCache.has(key)) return cb(simCache.get(key));
    const done = (r) => { if (!r) r = S.simulate(Object.assign({ hist: H }, c)); if (simCache.size > 30) simCache.delete(simCache.keys().next().value); simCache.set(key, r); cb(r); };
    if (!worker) return setTimeout(() => done(null), 20);
    const id = ++reqId; pending.set(id, done); worker.postMessage({ id, cfg: c });
  }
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
  let lastSim = null, simSeq = 0;
  function renderSim(force) {
    if (!force && lastSim && !simDirty) return;
    $("tab-sim").classList.add("busy");
    const mine = ++simSeq;
    runSim(cfg(), (r) => {
      if (mine !== simSeq) return; // a newer request superseded this one
      $("tab-sim").classList.remove("busy");
      if (st.tab !== "sim" || !st.holdings.some((h) => +h.w > 0)) return; // not drawn: stays dirty, redrawn on return (from cache)
      lastSim = r; simDirty = false;
      $("heroValue").textContent = usd(r.median);
      const gain = r.median - r.invested, vsSp = r.median - r.benchMedian;
      $("heroDelta").innerHTML = `<span class="${gain >= 0 ? "up" : "down"}">${gain >= 0 ? "▲" : "▼"} ${usd(Math.abs(gain))} vs ${usd(r.invested)} invested</span> ${st.sp ? `<span class="muted">·</span> <span class="vs">${vsSp >= 0 ? "+" : "−"}${usd(Math.abs(vsSp)).replace("−", "")} vs 100% S&amp;P 500</span> ` : ""}<span class="muted">in ${st.years} years</span><br><span class="muted small">Risk: ${pct(r.vol)} volatility per year${st.sp ? ` for your portfolio vs ${pct(r.spVol)} for the S&amp;P 500 alone` : ""}.</span>`;
      const labels = r.bands.p50.map((_, t) => t);
      chart($("simChart"), $("simTip"), {
        x: labels, xfmt: (t) => (t % 12 === 0 ? "Y" + t / 12 : ""), xtick: (t) => t % (st.years > 10 ? 60 : 12) === 0,
        tipTitle: (t) => (t < 12 ? t + " months" : "Year " + (t / 12).toFixed(t % 12 ? 1 : 0)),
        band: [r.bands.p10, r.bands.p90],
        lines: [{ v: r.bands.invested, c: COL.inv, dash: "2 4", n: "Invested" }, { v: r.bands.bench50, c: COL.sp, dash: "5 4", n: "S&P 500 median", sp: true }, { v: r.bands.p90, c: "transparent", n: "90th pct" }, { v: r.bands.p10, c: "transparent", n: "10th pct" }, { v: r.bands.p50, c: COL.green, w: 2.5, n: "Median", main: true }]
      });
      gauge(r.vol);
      $("metrics").innerHTML = [
        ["Median growth", spct(r.medCAGR) + " /yr", "median"], ["Average return", spct(r.expRet) + " /yr", "avg"],
        ["Volatility", pct(r.vol) + " /yr", "vol"], ["Sharpe (vs 10y Treasury)", isFinite(r.sharpe) ? r.sharpe.toFixed(2) : "—", "sharpe"],
        ["Probability of loss", r.probLoss < 0.01 ? "<1%" : pct(r.probLoss), "loss"],
        ["Bad year (worst 5%, avg loss)", isNaN(r.cvar95) ? "—" : r.cvar95 <= 0 ? "no loss" : "−" + pct(r.cvar95) + (st.cap > 0 ? " ≈ −" + usd(r.cvar95 * st.cap).replace("−", "") : ""), "var"], ["Typical max drawdown", "−" + pct(r.medMDD, 0), "mdd"],
        ["Pessimistic (10th pct)", usd(r.p10), "mc"], ["Optimistic (90th pct)", usd(r.p90), "mc"]
      ].map((m) => `<div><dt>${esc(m[0])}<button class="q" data-f="${m[2]}" aria-label="What is ${esc(m[0])}?">?</button></dt><dd>${esc(m[1])}</dd></div>`).join("");
      $("simChart").setAttribute("aria-label", `Projection over ${st.years} years: median ${usd(r.median)}, 80% of scenarios between ${usd(r.p10)} and ${usd(r.p90)}; 100% S&P 500 median ${usd(r.benchMedian)}; money invested ${usd(r.invested)}.`);
    });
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
    s += `<line x1="${cx}" y1="${cy}" x2="${cx + (R - 22) * Math.cos(a)}" y2="${cy + (R - 22) * Math.sin(a)}" stroke="${COL.ink}" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="7" fill="${COL.ink}"/>`;
    $("gauge").innerHTML = s;
    $("gauge").setAttribute("aria-label", "Risk level " + lv.cls + " of 7, " + lv.label + ", volatility " + pct(vol) + " per year");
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
      lines: [{ v: b.invested, c: COL.inv, dash: "2 4", n: "Invested" }, { v: b.bench, c: COL.sp, dash: "5 4", n: "S&P 500", sp: true }, { v: b.port, c: COL.green, w: 2.5, n: "Portfolio", main: true }], area: true
    });
    $("btChart").setAttribute("aria-label", `Backtest ${b.months[0]} to ${b.months[n]}: portfolio ${usd(last)}${st.sp ? ", 100% S&P 500 " + usd(b.bench[n]) : ""}, money invested ${usd(inv)}.`);
    const bLast = b.bench[n], gain = (x) => (inv > 0 ? spct(x / inv - 1) : "—");
    const rows = [["Gain on money invested", gain(last), gain(bLast)], ["Total return (time-weighted)", spct(s.cum), spct(s.bcum)], ["Annual return (CAGR, time-weighted)", spct(s.cagr), spct(s.bcagr)], ["Volatility (monthly averages, understated)", pct(s.vol), pct(s.bvol)], ["Max drawdown", "−" + pct(s.mdd), "−" + pct(s.bmdd)], ["Best month", spct(s.best), spct(s.bbest)], ["Worst month", spct(s.worst), spct(s.bworst)]];
    $("btTable").innerHTML = `<thead><tr><th></th><th>Portfolio</th><th>S&amp;P 500</th></tr></thead><tbody>` + rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("") + `</tbody>`;
    $("btNote").textContent = (s.proxies.length ? "Approximated from their factor (no real history embedded yet): " + s.proxies.join(", ") + ". These proxies only carry market-wide risk, so their real swings and falls would have been much larger. " : "") + "Monthly-average data: real intra-month falls were deeper than shown.";
  }

  // ---------- crises tab ----------
  function renderCrises() {
    const res = S.CRISES.map((c) => ({ c, r: S.replay({ hist: H, holdings: st.holdings, capital: st.cap, monthly: 0, fee: st.fee, from: c.from, to: c.to, recovery: true }) }));
    $("crisisGrid").innerHTML = res.map(({ c, r }) => {
      const s = r.stats, w = (x) => Math.min(100, Math.max(0, -x * 100 / 0.6));
      const rec = (m) => (m == null ? "not recovered by " + H.meta.end : m === 0 ? "none needed" : m + " mo");
      return `<div role="button" tabindex="0" aria-pressed="${st.crisis === c.id}" class="crisis ${st.crisis === c.id ? "on" : ""}" data-c="${esc(c.id)}"><span class="title">${esc(c.name)}</span><span class="when">${esc(c.from)} → ${esc(c.to)}</span>
        <div class="crow"><span>Portfolio</span><b class="${s.cum >= 0 ? "up" : "down"}">${spct(s.cum)}</b></div><div class="bar"><i style="width:${w(s.cum)}%"></i></div>
        <div class="crow"><span>S&amp;P 500</span><b class="${s.bcum >= 0 ? "up" : "down"}">${spct(s.bcum)}</b></div><div class="bar sp"><i style="width:${w(s.bcum)}%"></i></div>
        <div class="crow muted"><span>Recovery</span><span>${esc(rec(s.recovery))} vs ${esc(rec(s.brecovery))}</span></div></div>`;
    }).join("");
    const cur = res.find((x) => x.c.id === st.crisis) || res[0];
    chart($("crChart"), $("crTip"), {
      x: cur.r.months, xfmt: (m) => m.slice(2), xtick: (m, i) => i % Math.max(1, Math.ceil(cur.r.months.length / 6)) === 0, tipTitle: (m) => m,
      lines: [{ v: cur.r.bench, c: COL.sp, dash: "5 4", n: "S&P 500", sp: true }, { v: cur.r.port, c: COL.green, w: 2.5, n: "Portfolio", main: true }], area: true
    });
    $("crChart").setAttribute("aria-label", `${cur.c.name}, ${cur.c.from} to ${cur.c.to}: portfolio ${spct(cur.r.stats.cum)}, S&P 500 ${spct(cur.r.stats.bcum)}.`);
    $("crNote").textContent = cur.c.note + (cur.r.stats.proxies.length ? " Approximated assets (market-wide risk only, real falls would be larger): " + cur.r.stats.proxies.join(", ") + "." : "") + " Recovery = months after the crisis until the portfolio is back to its pre-crisis value (no new contributions).";
  }
  const pickCrisis = (b) => { st.crisis = b.dataset.c; save(); renderCrises(); const nb = $("crisisGrid").querySelector(`[data-c="${b.dataset.c}"]`); if (nb) nb.focus(); };
  $("crisisGrid").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) pickCrisis(b); });
  $("crisisGrid").addEventListener("keydown", (e) => { const b = e.target.closest("[data-c]"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickCrisis(b); } });

  // ---------- methodology tab ----------
  function renderMethod() {
    const m = H.meta, fs = histStats(), C = fs.corr, nm = ["S&P 500", "Treasuries", "Gold", "EUR/USD"];
    $("dataList").innerHTML = [
      `<li><b>S&amp;P 500 total return, 10-year Treasury yield, inflation:</b> Robert Shiller's monthly data (via datahub.io/core/s-and-p-500), ${esc(m.start)} to ${esc(m.end)}. Total return adds dividends to price changes. Treasury returns are rebuilt from the yield as a 10-year par bond.</li>`,
      `<li><b>Gold:</b> World Bank Commodity Markets "Pink Sheet", monthly average price (via datahub.io/core/gold-prices).</li>`,
      `<li><b>EUR/USD:</b> Federal Reserve monthly rate (via datahub.io/core/exchange-rates). Latest: ${esc(Number(m.lastEurUsd).toFixed(4))} dollars per euro.</li>`,
      `<li><b>Window in use:</b> ${esc(fs.from)} to ${esc(fs.to)} (${fs.months} months). Correlations: ` + [[0, 1], [0, 2], [0, 3], [1, 2]].map((p) => `${nm[p[0]]}–${nm[p[1]]} ${C[p[0]][p[1]].toFixed(2)}`).join(", ") + `.</li>`,
      `<li><b>Largest companies by sector:</b> market caps from companiesmarketcap.com, read on 8–9 December 2026. The source of every asset is shown in the Assets tab.</li>`,
      `<li><b>Other assets</b> (marked Estimate) use editable assumptions prepared with AI from public information. They are not live market data: check them and edit them if you disagree.</li>`
    ].join("");
  }

  // ---------- generic chart ----------
  function chart(svg, tip, o) {
    o = Object.assign({}, o, { lines: o.lines.filter((l) => !l.sp || st.sp) });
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
      const main = o.lines.find((l) => l.main); s += `<circle id="dot${svg.id}" r="4.5" fill="${COL.green}" cx="${X(n - 1)}" cy="${Y(main.v[n - 1])}"/><line id="cr${svg.id}" y1="${T}" y2="${Hh - B}" stroke="#3a3a40" visibility="hidden"/>`;
      svg.innerHTML = s;
      const show = (i) => {
        const c = svg.querySelector("#cr" + svg.id), dot = svg.querySelector("#dot" + svg.id);
        c.setAttribute("x1", X(i)); c.setAttribute("x2", X(i)); c.setAttribute("visibility", "visible");
        dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(main.v[i]));
        tip.hidden = false;
        tip.innerHTML = `<b>${esc(o.tipTitle(o.x[i]))}</b>` + o.lines.slice().reverse().map((l) => `${esc(l.n)}: ${usd(l.v[i])}`).join("<br>");
        const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw, Math.max(0, X(i) + 12 - (X(i) > W / 2 ? tw + 24 : 0))) + "px";
        svg._i = i;
      };
      const fromEvt = (e) => { const rect = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - rect.left - L) / (W - L - R)) * (n - 1)))); };
      let raf = 0;
      svg.onpointermove = svg.onpointerdown = (e) => { const i = fromEvt(e); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => show(i)); };
      svg.onkeydown = (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault(); const step = n > 60 ? 12 : 1, i0 = svg._i == null ? n - 1 : svg._i;
        show(Math.max(0, Math.min(n - 1, i0 + (e.key === "ArrowRight" ? step : -step))));
      };
      svg.onblur = () => svg.onpointerleave();
      if (!svg._outside) { svg._outside = true; document.addEventListener("pointerdown", (e) => { if (!svg.contains(e.target) && svg.onpointerleave) svg.onpointerleave(); }); }
      svg.onpointerleave = (e) => { if (e && e.pointerType === "touch") return; svg._i = null; tip.hidden = true; const c = svg.querySelector("#cr" + svg.id); if (c) c.setAttribute("visibility", "hidden"); };
    };
    svg._draw = draw; draw();
    if (!svg._ro) { let rf = 0; svg._ro = new ResizeObserver(() => { cancelAnimationFrame(rf); rf = requestAnimationFrame(() => svg._draw && svg._draw()); }); svg._ro.observe(svg); }
  }

  // ---------- start ----------
  const ht = fromHash(); if (ht) st.tab = ht;
  let shared = null;
  try { const q = new URLSearchParams(location.search).get("p"); if (q) shared = fromShare(q) || "bad"; } catch (e) { shared = "bad"; }
  let mine = null;
  if (shared && shared !== "bad") { mine = Object.assign(pick(st), { name: st.name || "" }); Object.assign(st, shared.p); st.name = ""; }
  if (shared || /[?&]p=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash); // clean address: refresh keeps your own edits
  syncInputs(); renderProfiles(); renderHoldings(); markPills(); markSp(); showTab(); renderMy();
  if (shared === "bad") toast("This share link is broken or incomplete: your own portfolio is shown instead.");
  else if (shared) {
    if (shared.name) $("saveName").value = shared.name; // ready to save under its name
    save(); toast("Shared portfolio opened. Save it below to keep it.", "Back to mine", () => { applyPortfolio(mine, mine.name); toast("Your own portfolio is back"); });
  }
})();
