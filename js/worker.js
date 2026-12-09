/* Runs the Monte Carlo simulation off the main thread, so the page stays responsive. */
self.window = self;
var v = (self.location.search || "");
importScripts("data.js" + v, "assets.js" + v, "model.js" + v);
self.onmessage = function (e) {
  var cfg = e.data.cfg; cfg.hist = self.HIST;
  try { self.postMessage({ id: e.data.id, r: self.SIM.simulate(cfg) }); }
  catch (err) { self.postMessage({ id: e.data.id, error: String(err && err.message || err) }); }
};
