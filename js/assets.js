/* Sacha Soulat Simulator — asset library.
   Every asset has: id, name, ticker, cls (category), ccy (main listing currency), desc, src (where its data comes from), url.
   History assets (hist) use real monthly data. All others use ESTIMATES (mu = expected yearly growth %, vol = yearly volatility %,
   rho = correlation with its base factor), prepared with AI and editable in the app. They will be replaced by live data (V3).
   Largest companies by sector: market caps from companiesmarketcap.com, read on 8-9 December 2026 (sector = GICS, assigned by hand). */
(function (root) {
  "use strict";
  var CMC = "https://companiesmarketcap.com";
  var SRC_CAP = "Ranking: companiesmarketcap.com (market cap read on 8–9 Dec 2026). Return/volatility: AI estimate, editable.";
  function cap(url) { return CMC + url; }

  // Sector defaults (estimates): expected growth %, volatility %, correlation with the S&P 500 factor
  var SECTOR = {
    "Information Technology": { mu: 10, vol: 30, rho: 0.7, url: cap("/tech/largest-tech-companies-by-market-cap/") },
    "Communication Services": { mu: 9, vol: 28, rho: 0.65, url: cap("/internet/largest-internet-companies-by-market-cap/") },
    "Consumer Discretionary": { mu: 9, vol: 30, rho: 0.65, url: cap("/retail/largest-retail-companies-by-market-cap/") },
    "Consumer Staples": { mu: 7, vol: 17, rho: 0.45, url: cap("/retail/largest-retail-companies-by-market-cap/") },
    "Financials": { mu: 9, vol: 24, rho: 0.7, url: cap("/financial-services/largest-financial-service-companies-by-market-cap/") },
    "Health Care": { mu: 8, vol: 20, rho: 0.5, url: cap("/healthcare/largest-healthcare-companies-by-market-cap/") },
    "Energy": { mu: 7, vol: 28, rho: 0.45, url: cap("/oil-gas/largest-oil-and-gas-companies-by-market-cap/") },
    "Industrials": { mu: 8, vol: 24, rho: 0.65, url: cap("/aircraft-manufacturers/largest-aircraft-manufacturers-by-market-cap/") },
    "Materials": { mu: 7, vol: 26, rho: 0.55, url: cap("/mining/largest-mining-companies-by-market-cap/") },
    "Utilities": { mu: 6.5, vol: 17, rho: 0.35, url: cap("/electricity/largest-electricity-companies-by-market-cap/") },
    "Real Estate": { mu: 7, vol: 22, rho: 0.55, url: cap("/real-estate/largest-real-estate-companies-by-market-cap/") }
  };

  // [id, name, ticker, sector, ccy, market cap (USD bn), volatility override or null, description, sector-page override]
  var STOCKS = [
    ["AAPL", "Apple", "AAPL", "Information Technology", "USD", 5078, 28, "iPhone, Mac and services maker; the world's largest company by market cap."],
    ["MSFT", "Microsoft", "MSFT", "Information Technology", "USD", 3405, 25, "Software and cloud giant (Windows, Office, Azure), a major AI investor."],
    ["NVDA", "Nvidia", "NVDA", "Information Technology", "USD", 3160, 50, "Designs the GPUs that power most AI data centres."],
    ["TSM", "TSMC", "TSM / 2330.TW", "Information Technology", "TWD", 1767, 35, "Taiwanese contract chipmaker producing the most advanced semiconductors."],
    ["ANT", "Anthropic", "ANT", "Information Technology", "USD", 1546, 60, "AI developer (Claude models), recently listed on Nasdaq; little price history, so volatility is highly uncertain."],

    ["GOOG", "Alphabet (Google)", "GOOG", "Communication Services", "USD", 3491, 30, "Google search, YouTube, Android and Google Cloud."],
    ["META", "Meta Platforms", "META", "Communication Services", "USD", 1663, 38, "Facebook, Instagram and WhatsApp; earns mostly from advertising."],
    ["TCEHY", "Tencent", "0700.HK", "Communication Services", "HKD", 393, 32, "Chinese internet group: WeChat, video games, payments and cloud."],
    ["NFLX", "Netflix", "NFLX", "Communication Services", "USD", 244, 38, "Global subscription video-streaming service."],
    ["CHL", "China Mobile", "0941.HK", "Communication Services", "HKD", 215, 18, "World's largest mobile operator by subscribers.", cap("/telecommunication/largest-telecommunication-companies-by-market-cap/")],

    ["AMZN", "Amazon", "AMZN", "Consumer Discretionary", "USD", 2760, 32, "E-commerce leader and the largest cloud provider (AWS)."],
    ["TSLA", "Tesla", "TSLA", "Consumer Discretionary", "USD", 1455, 60, "Electric cars, batteries and energy storage; very volatile stock."],
    ["HD", "Home Depot", "HD", "Consumer Discretionary", "USD", 351, 24, "Largest home-improvement retailer in the US."],
    ["TM", "Toyota", "7203.T / TM", "Consumer Discretionary", "JPY", 248, 26, "World's largest carmaker by volume, leader in hybrids.", cap("/automakers/largest-automakers-by-market-cap/")],
    ["BABA", "Alibaba", "9988.HK / BABA", "Consumer Discretionary", "HKD", 215, 40, "Chinese e-commerce and cloud computing group."],

    ["WMT", "Walmart", "WMT", "Consumer Staples", "USD", 996, 18, "World's largest retailer by revenue."],
    ["COST", "Costco", "COST", "Consumer Staples", "USD", 486, 20, "Membership warehouse-club retailer."],
    ["KO", "Coca-Cola", "KO", "Consumer Staples", "USD", 414, 15, "World's biggest soft-drink company; a classic defensive stock.", cap("/beverages/largest-beverage-companies-by-market-cap/")],
    ["PG", "Procter & Gamble", "PG", "Consumer Staples", "USD", 410, 15, "Household and personal-care brands (Pampers, Gillette, Ariel)."],
    ["PM", "Philip Morris International", "PM", "Consumer Staples", "USD", 294, 20, "Tobacco group shifting to smoke-free products (IQOS)."],

    ["BRK", "Berkshire Hathaway", "BRK-B", "Financials", "USD", 1224, 17, "Warren Buffett's conglomerate: insurance, railways, energy and stock holdings."],
    ["JPM", "JPMorgan Chase", "JPM", "Financials", "USD", 836, 25, "Largest US bank: retail, corporate and investment banking.", cap("/banks/largest-banks-by-market-cap/")],
    ["V", "Visa", "V", "Financials", "USD", 809, 20, "Global card-payment network."],
    ["MA", "Mastercard", "MA", "Financials", "USD", 588, 21, "Global card-payment network, Visa's main rival."],
    ["CCB", "China Construction Bank", "601939.SS", "Financials", "CNY", 473, 22, "One of China's 'big four' state-owned banks.", cap("/banks/largest-banks-by-market-cap/")],

    ["LLY", "Eli Lilly", "LLY", "Health Care", "USD", 1272, 30, "Pharmaceuticals; leader in diabetes and obesity drugs."],
    ["JNJ", "Johnson & Johnson", "JNJ", "Health Care", "USD", 645, 16, "Pharmaceuticals and medical devices."],
    ["ABBV", "AbbVie", "ABBV", "Health Care", "USD", 511, 22, "Biopharma (immunology, oncology, aesthetics)."],
    ["ROG", "Roche", "RO.SW", "Health Care", "CHF", 391, 20, "Swiss pharma and diagnostics group."],
    ["MRK", "Merck & Co.", "MRK", "Health Care", "USD", 353, 22, "US pharma (oncology, vaccines)."],

    ["ARAMCO", "Saudi Aramco", "2222.SR", "Energy", "SAR", 1725, 18, "Saudi state oil company, the world's largest oil producer."],
    ["XOM", "Exxon Mobil", "XOM", "Energy", "USD", 665, 25, "Largest US oil and gas major."],
    ["CVX", "Chevron", "CVX", "Energy", "USD", 415, 25, "US integrated oil and gas company."],
    ["SHEL", "Shell", "SHEL", "Energy", "GBP", 280, 25, "UK-listed oil, gas and LNG major."],
    ["PTR", "PetroChina", "0857.HK", "Energy", "HKD", 224, 30, "China's largest oil and gas producer."],

    ["SPCX", "SpaceX", "SPCX", "Industrials", "USD", 1741, 55, "Rockets and Starlink satellite internet; recently listed, so its risk is very uncertain."],
    ["GE", "GE Aerospace", "GE", "Industrials", "USD", 344, 30, "World's leading jet-engine maker."],
    ["RTX", "RTX", "RTX", "Industrials", "USD", 274, 22, "Aerospace and defence (Pratt & Whitney, Raytheon)."],
    ["CAT", "Caterpillar", "CAT", "Industrials", "USD", 258, 28, "Construction and mining machinery.", cap("/caterpillar/marketcap/")],
    ["GEV", "GE Vernova", "GEV", "Industrials", "USD", 194, 40, "Gas turbines, wind and grid equipment.", cap("/electricity/largest-electricity-companies-by-market-cap/")],

    ["LIN", "Linde", "LIN", "Materials", "USD", 238, 20, "World's largest industrial-gas company.", cap("/chemicals/largest-chemical-companies-by-market-cap/")],
    ["BHP", "BHP Group", "BHP", "Materials", "AUD", 194, 28, "Australian miner: iron ore, copper, potash."],
    ["AI.PA", "Air Liquide", "AI.PA", "Materials", "EUR", 134, 18, "French industrial-gas group.", cap("/chemicals/largest-chemical-companies-by-market-cap/")],
    ["RIO", "Rio Tinto", "RIO", "Materials", "GBP", 130, 28, "Anglo-Australian miner: iron ore, aluminium, copper."],
    ["SCCO", "Southern Copper", "SCCO", "Materials", "USD", 127, 35, "One of the largest copper producers."],

    ["NEE", "NextEra Energy", "NEE", "Utilities", "USD", 183, 22, "Largest US utility and a world leader in wind and solar."],
    ["IBE", "Iberdrola", "IBE.MC", "Utilities", "EUR", 171, 18, "Spanish utility focused on renewables and networks."],
    ["CYP", "China Yangtze Power", "600900.SS", "Utilities", "CNY", 112, 18, "Operates the Three Gorges hydroelectric dam."],
    ["SO", "Southern Company", "SO", "Utilities", "USD", 111, 17, "US electric and gas utility (south-east US)."],
    ["ENEL", "Enel", "ENEL.MI", "Utilities", "EUR", 107, 20, "Italian utility, large renewable-energy operator."],

    ["WELL", "Welltower", "WELL", "Real Estate", "USD", 187, 22, "REIT owning senior-housing and healthcare buildings."],
    ["PLD", "Prologis", "PLD", "Real Estate", "USD", 125, 25, "REIT owning logistics warehouses worldwide."],
    ["EQIX", "Equinix", "EQIX", "Real Estate", "USD", 98, 24, "REIT running data centres."],
    ["SPG", "Simon Property Group", "SPG", "Real Estate", "USD", 87, 28, "REIT owning shopping malls and outlets."],
    ["AMT", "American Tower", "AMT", "Real Estate", "USD", 87, 25, "REIT owning mobile-phone towers."]
  ];

  // Currency risk vs the US dollar (estimates except EUR, which is measured): yearly volatility %, correlation with EUR/USD
  var FX = {
    EUR: { vol: null, c: 1, name: "euro" }, GBP: { vol: 8, c: 0.65, name: "pound" }, CHF: { vol: 8, c: 0.75, name: "Swiss franc" },
    JPY: { vol: 10, c: 0.35, name: "yen" }, CNY: { vol: 4, c: 0.35, name: "yuan" }, HKD: { vol: 0.5, c: 0, name: "Hong Kong dollar (pegged)" },
    INR: { vol: 6, c: 0.3, name: "rupee" }, KRW: { vol: 10, c: 0.4, name: "won" }, TWD: { vol: 5, c: 0.35, name: "Taiwan dollar" },
    SAR: { vol: 0.3, c: 0, name: "riyal (pegged)" }, AUD: { vol: 10, c: 0.5, name: "Australian dollar" }
  };

  var LIB = [
    { id: "SPX", name: "S&P 500 (total return)", ticker: "SPX", cls: "Global indices", ccy: "USD", hist: 1, base: "sp",
      desc: "The 500 largest US companies, dividends reinvested. Used as the benchmark.", src: "History: Robert Shiller's monthly data (via datahub.io), 1999–2026.", url: "https://github.com/datasets/s-and-p-500" },
    { id: "UST10", name: "US 10-year Treasury", ticker: "UST10", cls: "Bonds & rates", ccy: "USD", hist: 2, base: "ust",
      desc: "US government bond with 10 years to maturity; return rebuilt from the monthly yield.", src: "History: 10-year yield from Shiller's data (via datahub.io), 1999–2026.", url: "https://github.com/datasets/s-and-p-500" },
    { id: "GOLD", name: "Gold", ticker: "XAU", cls: "Gold & commodities", ccy: "USD", hist: 3, base: "gold",
      desc: "Gold price in US dollars per ounce; a classic crisis hedge.", src: "History: World Bank Pink Sheet monthly prices (via datahub.io), 1999–2026.", url: "https://github.com/datasets/gold-prices" },

    // Global indices (estimates)
    idx("URTH", "MSCI World", "URTH", "USD", 0.95, 7.5, 15, "us", "About 1,400 large and mid-size companies from 23 developed countries.", "https://www.msci.com/"),
    idx("ACWI", "MSCI ACWI (all countries)", "ACWI", "USD", 0.93, 7.5, 15, "us", "Developed and emerging markets together: the global stock market in one index.", "https://www.msci.com/"),
    idx("EEM", "MSCI Emerging Markets", "EEM", "USD", 0.7, 7, 20, "em", "Large companies from 24 emerging countries (China, India, Taiwan, Korea, Brazil…).", "https://www.msci.com/"),
    idx("DJI", "Dow Jones Industrial Average", "DJIA", "USD", 0.95, 8, 15, "us", "30 large US blue-chip companies, price-weighted.", "https://www.spglobal.com/spdji/en/"),
    idx("QQQ", "Nasdaq-100", "NDX", "USD", 0.9, 10, 21, "us", "The 100 largest non-financial companies listed on Nasdaq, tech-heavy.", "https://www.nasdaq.com/"),
    idx("RUT", "Russell 2000", "RUT", "USD", 0.85, 7.5, 22, "us", "2,000 small US companies.", "https://www.lseg.com/en/ftse-russell"),
    idx("EUROPE", "MSCI Europe", "MSCI Europe", "EUR", 0.8, 6.5, 16, "eu", "About 400 large companies from 15 European developed countries.", "https://www.msci.com/"),
    idx("SX5E", "Euro Stoxx 50", "SX5E", "EUR", 0.8, 6.5, 19, "eu", "50 leading blue-chip companies of the eurozone.", "https://www.stoxx.com/"),
    idx("CAC", "CAC 40", "PX1", "EUR", 0.78, 6.5, 18, "eu", "40 largest companies listed in Paris.", "https://live.euronext.com/"),
    idx("DAX", "DAX 40", "DAX", "EUR", 0.8, 7, 20, "eu", "40 largest companies listed in Frankfurt (total-return index).", "https://www.stoxx.com/"),
    idx("UKX", "FTSE 100", "UKX", "GBP", 0.7, 6, 15, "eu", "100 largest companies listed in London.", "https://www.lseg.com/en/ftse-russell"),
    idx("SMI", "SMI (Switzerland)", "SMI", "CHF", 0.65, 6, 14, "eu", "20 largest Swiss companies (Nestlé, Roche, Novartis…).", "https://www.six-group.com/"),
    idx("N225", "Nikkei 225", "N225", "JPY", 0.6, 6.5, 19, "asia", "225 leading companies listed in Tokyo.", "https://indexes.nikkei.co.jp/en/"),
    idx("HSI", "Hang Seng", "HSI", "HKD", 0.55, 5, 23, "asia", "Largest companies listed in Hong Kong, many Chinese groups.", "https://www.hsi.com.hk/"),
    idx("CSI300", "CSI 300 (China A-shares)", "000300.SS", "CNY", 0.35, 6, 24, "asia", "300 largest stocks listed in Shanghai and Shenzhen.", "https://www.csindex.com.cn/en/"),
    idx("NIFTY", "Nifty 50 (India)", "NSEI", "INR", 0.5, 9, 19, "asia", "50 largest companies listed in India.", "https://www.niftyindices.com/"),
    idx("KOSPI", "KOSPI (South Korea)", "KS11", "KRW", 0.6, 6, 21, "asia", "All common stocks on the Korea Exchange main board (Samsung, SK Hynix…).", "https://global.krx.co.kr/"),

    // Bonds
    est("BUND", "German 10-year Bund", "DE10Y", "Bonds & rates", "EUR", "ust", 0.6, 2.5, 6, "bonds", "Euro-area benchmark government bond.", "Return/volatility: AI estimate, editable.", "https://www.bundesbank.de/en"),
    est("LQD", "US investment-grade corporates", "LQD", "Bonds & rates", "USD", "ust", 0.75, 4.5, 8, "bonds", "Bonds of large, highly rated US companies.", "Return/volatility: AI estimate, editable.", "https://www.ishares.com/"),

    // Commodities
    est("SILVER", "Silver", "XAG", "Gold & commodities", "USD", "gold", 0.75, 5, 28, "metals", "Precious and industrial metal, more volatile than gold.", "Return/volatility: AI estimate, editable.", "https://www.lbma.org.uk/"),
    est("BRENT", "Brent crude oil", "BRENT", "Gold & commodities", "USD", "sp", 0.3, 3, 35, "energy", "Global benchmark oil price.", "Return/volatility: AI estimate, editable.", "https://www.eia.gov/"),
    est("METALS", "Strategic metals basket", "—", "Gold & commodities", "USD", "sp", 0.45, 5, 25, "metals", "Copper, lithium, rare earths and other metals for the energy transition.", "Return/volatility: AI estimate, editable.", "https://www.worldbank.org/"),

    // Defence (kept from V2)
    est("BA.", "BAE Systems", "BA.L", "Defence", "GBP", "sp", 0.35, 9, 24, "defence", "UK defence contractor (combat aircraft, submarines, armoured vehicles).", "Return/volatility: AI estimate, editable.", "https://companiesmarketcap.com/"),
    est("LMT", "Lockheed Martin", "LMT", "Defence", "USD", "sp", 0.45, 8, 22, "defence", "Largest US defence contractor (F-35).", "Return/volatility: AI estimate, editable.", cap("/aircraft-manufacturers/largest-aircraft-manufacturers-by-market-cap/")),
    est("RHM", "Rheinmetall", "RHM.DE", "Defence", "EUR", "sp", 0.35, 12, 38, "defence", "German maker of ammunition, tanks and military vehicles.", "Return/volatility: AI estimate, editable.", "https://companiesmarketcap.com/"),

    // Themes
    est("AIQ", "Artificial intelligence ETF", "AIQ", "Long-term themes", "USD", "sp", 0.85, 9, 26, "themes", "Basket of companies building or using AI.", "Return/volatility: AI estimate, editable.", "https://www.globalxetfs.com/"),
    est("URA", "Nuclear & uranium ETF", "URA", "Long-term themes", "USD", "sp", 0.55, 7, 32, "themes", "Uranium miners and nuclear-component makers.", "Return/volatility: AI estimate, editable.", "https://www.globalxetfs.com/"),
    est("CIBR", "Cybersecurity ETF", "CIBR", "Long-term themes", "USD", "sp", 0.85, 9, 24, "themes", "Cybersecurity software and hardware companies.", "Return/volatility: AI estimate, editable.", "https://www.ftportfolios.com/"),
    est("IBB", "Biotech ETF", "IBB", "Long-term themes", "USD", "sp", 0.65, 7, 25, "themes", "US biotechnology companies.", "Return/volatility: AI estimate, editable.", "https://www.ishares.com/"),

    // Crypto
    est("BTC", "Bitcoin", "BTC", "Crypto", "USD", "sp", 0.35, 15, 65, "crypto", "The first and largest cryptocurrency; extremely volatile.", "Return/volatility: AI estimate, editable.", "https://companiesmarketcap.com/"),
    est("ETH", "Ethereum", "ETH", "Crypto", "USD", "sp", 0.35, 15, 80, "crypto", "Second-largest cryptocurrency; network for smart contracts.", "Return/volatility: AI estimate, editable.", "https://companiesmarketcap.com/")
  ];

  STOCKS.forEach(function (s) {
    var d = SECTOR[s[3]];
    LIB.push({ id: s[0], name: s[1], ticker: s[2], cls: s[3], ccy: s[4], mcap: s[5], base: "sp", rho: d.rho, mu: d.mu, vol: s[6] || d.vol,
      group: "sec:" + s[3], desc: s[7], src: SRC_CAP, url: s[8] || d.url, top5: true });
  });

  function idx(id, name, ticker, ccy, rho, mu, vol, grp, desc, url) {
    return { id: id, name: name, ticker: ticker, cls: "Global indices", ccy: ccy, base: "sp", rho: rho, mu: mu, vol: vol, group: "idx:" + grp, desc: desc,
      src: "Index provider page. Return/volatility: AI estimate (long-run, dividends included), editable.", url: url };
  }
  function est(id, name, ticker, cls, ccy, base, rho, mu, vol, group, desc, src, url) {
    return { id: id, name: name, ticker: ticker, cls: cls, ccy: ccy, base: base, rho: rho, mu: mu, vol: vol, group: group, desc: desc, src: src, url: url };
  }

  var GROUP_CORR = { bonds: 0.4, metals: 0.4, energy: 0, defence: 0.4, themes: 0.3, crypto: 0.7, "idx:us": 0.6, "idx:eu": 0.6, "idx:asia": 0.3, "idx:em": 0.5 };
  Object.keys(SECTOR).forEach(function (k) { GROUP_CORR["sec:" + k] = 0.3; });

  var CLASS_ORDER = ["Global indices", "Information Technology", "Communication Services", "Consumer Discretionary", "Consumer Staples", "Financials", "Health Care",
    "Energy", "Industrials", "Materials", "Utilities", "Real Estate", "Bonds & rates", "Gold & commodities", "Defence", "Long-term themes", "Crypto"];

  var API = { LIB: LIB, FX: FX, GROUP_CORR: GROUP_CORR, SECTOR: SECTOR, CLASS_ORDER: CLASS_ORDER };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.ASSETS = API;
})(this);
