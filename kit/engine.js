/* Shared pricing rules for the fence, roof, septic and remodel estimators. No DOM, so the tests and the
   page builder run exactly the same code the homeowner sees. Each trade.js supplies the questions
   and the cost of the work; this file adds markup, minimum job, range, service area and lead text. */
var KE = (function () {
  "use strict";
  function entries(o) { return Object.keys(o || {}).filter(function (k) { return k.charAt(0) !== "_"; }).map(function (k) { return [k, o[k]]; }); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[, ]/g, "")); return isFinite(n) && n > 0 ? n : 0; }
  function pct(v) { return (Number(v) || 0) / 100; }
  function fmtNum(n) { return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n || 0)); }
  function money(n) { return "$" + fmtNum(n); }
  function roundTo(n, step) { return step > 0 ? Math.round(n / step) * step : Math.round(n); }
  function get(o, path) { return path.split(".").reduce(function (x, k) { return x == null ? x : x[k]; }, o); }
  function val(x, cfg, a) { return typeof x === "function" ? x(cfg, a) : x; }

  /** The questions on a step that apply to the answers so far. */
  function fields(T, cfg, a, step) { return T.steps[step].fields.filter(function (f) { return !f.show || f.show(a, cfg); }); }
  function options(f, cfg, a) { return val(f.options, cfg, a); }

  /** Starting answers, then any choice that no longer applies is moved to a valid one. */
  function defaults(T, cfg, over) {
    var a = { zip: "", timeline: "" };
    T.steps.forEach(function (s) {
      s.fields.forEach(function (f) {
        if (f.type === "nums") f.items.forEach(function (i) { a[i.id] = i.value || ""; });
        else if (f.type === "checks") options(f, cfg, a).forEach(function (o) { a[o.value] = false; });
        else a[f.id] = f.value == null ? "" : f.value;
      });
    });
    for (var k in over || {}) a[k] = over[k];
    return settle(T, cfg, a);
  }
  function settle(T, cfg, a) {
    T.steps.forEach(function (s, i) {
      if (!a.ptype && i > 0) return;
      // Hidden questions too: a style with one material still has to switch to that material.
      s.fields.forEach(function (f) {
        if (f.type !== "cards" && f.type !== "seg") return;
        var o = options(f, cfg, a);
        if (o.length && a[f.id] !== "" && !o.some(function (x) { return String(x.value) === String(a[f.id]); })) a[f.id] = f.fallback ? val(f.fallback, cfg, a) : o[0].value;
      });
    });
    return a;
  }

  /** First-come messages for a step, keyed by answer id. */
  function check(T, cfg, a, step) {
    var e = {};
    fields(T, cfg, a, step).forEach(function (f) {
      if (f.type === "nums") {
        f.items.forEach(function (i) {
          var raw = String(a[i.id] == null ? "" : a[i.id]).trim(), n = num(raw);
          if (!raw) { if (i.required) e[i.id] = i.required; return; }
          if (raw === "0" && !i.required) return;
          if (!n || n < (i.min || 0) || n > (i.max || 1e6)) e[i.id] = "Enter a number from " + fmtNum(i.min || 1) + " to " + fmtNum(i.max || 1e6) + ".";
        });
        if (f.check && !Object.keys(e).length) { var m = f.check(a, cfg); if (m) e[f.id] = m; }
      } else if ((f.type === "cards" || f.type === "seg") && (a[f.id] === "" || a[f.id] == null)) e[f.id] = f.required || "Pick one.";
    });
    return e;
  }

  function inServiceArea(cfg, zip) { return ((cfg.serviceArea || {}).zips || []).indexOf(String(zip)) !== -1; }

  function estimate(T, cfg, a) {
    var P = cfg.pricing, job = T.price(cfg, a);
    var markup = (1 + pct(P.overheadPct)) * (1 + pct(P.profitPct)) * (1 + pct(P.contingencyPct));
    // Markup is folded into each line so the homeowner sees all-in prices.
    var lines = job.items.filter(function (i) { return i.cost > 0 || i.included; }).map(function (i) { return { key: i.key, label: i.label, detail: i.detail || "", amount: i.cost * markup }; });
    var total = lines.reduce(function (s, l) { return s + l.amount; }, 0);
    if (P.minimumJob > 0 && total < P.minimumJob) {
      lines.push({ key: "minimum", label: "Minimum job charge", detail: "Covers crew, truck and setup on smaller jobs", amount: P.minimumJob - total });
      total = P.minimumJob;
    }
    var R = P.range;
    return { lines: lines, total: total, low: roundTo(total * (1 - pct(R.lowPct)), R.roundTo), high: roundTo(total * (1 + pct(R.highPct)), R.roundTo), size: job.size || "", notes: (job.notes || []).filter(Boolean), outsideArea: !inServiceArea(cfg, a.zip), markup: markup };
  }

  var TIMELINE = { asap: "As soon as possible", "1_3_months": "In 1-3 months", researching: "Just researching" };

  /** Every answer in plain words, for the contractor's email and dashboard. */
  function answers(T, cfg, a) {
    var out = [];
    T.steps.forEach(function (s, i) {
      fields(T, cfg, a, i).forEach(function (f) {
        if (f.id === "measure") return; // how they measured, not what they want
        if (f.type === "nums") f.items.forEach(function (n) { if (String(a[n.id]).trim()) out.push([n.lead || n.label, a[n.id] + (n.suffix ? " " + n.suffix : "")]); });
        else if (f.type === "checks") {
          var on = options(f, cfg, a).filter(function (o) { return a[o.value]; }).map(function (o) { return o.label; });
          out.push([f.lead || f.label, on.length ? on.join(", ") : "none"]);
        } else {
          var o = options(f, cfg, a).filter(function (x) { return String(x.value) === String(a[f.id]); })[0];
          if (o) out.push([f.lead || f.label, o.label]);
        }
      });
    });
    return out;
  }
  function leadText(T, cfg, a, est, c, meta) {
    var L = ["NEW ESTIMATE REQUEST  " + meta.ref, "Submitted: " + meta.when];
    if (est.outsideArea) L.push("!! ZIP " + a.zip + " IS OUTSIDE THE LISTED SERVICE AREA");
    L.push("", "CONTACT", "Name: " + c.name, "Phone: " + c.phone, "Email: " + c.email, "Address: " + c.address + "  (ZIP " + a.zip + ")", "Timeline: " + (TIMELINE[a.timeline] || a.timeline), "Photos attached: " + (meta.photos || 0), "", "PROJECT");
    answers(T, cfg, a).forEach(function (r) { L.push(r[0] + (/\?$/.test(r[0]) ? " " : ": ") + r[1]); });
    L.push("", "ESTIMATE SHOWN TO HOMEOWNER: " + money(est.low) + " - " + money(est.high));
    est.lines.forEach(function (l) { L.push("  " + l.label + ": " + (l.amount > .5 ? money(l.amount) : "included") + (l.detail ? "  (" + l.detail + ")" : "")); });
    L.push("  Point estimate: " + money(est.total));
    if (est.notes.length) { L.push("", "NOTES"); est.notes.forEach(function (n) { L.push("- " + n); }); }
    L.push("", "Came from: " + (meta.page || "unknown page"));
    return L.join("\n");
  }

  /** Friendly checks, so someone editing config.json sees exactly what's wrong. */
  function validateConfig(T, cfg) {
    var p = [];
    if (!cfg || typeof cfg !== "object") return ["The file is empty."];
    if (!cfg.business || !cfg.business.name) p.push("business.name is missing.");
    if (!cfg.serviceArea || !Array.isArray(cfg.serviceArea.zips)) p.push("serviceArea.zips must be a list of ZIP codes.");
    else if (cfg.serviceArea.zips.some(function (z) { return typeof z !== "string"; })) p.push('serviceArea.zips must be in quotes, like "44256".');
    ["overheadPct", "profitPct", "contingencyPct", "minimumJob"].forEach(function (k) { if (typeof get(cfg, "pricing." + k) !== "number" || get(cfg, "pricing." + k) < 0) p.push("pricing." + k + " must be a number."); });
    ["lowPct", "highPct", "roundTo"].forEach(function (k) { if (typeof get(cfg, "pricing.range." + k) !== "number") p.push("pricing.range." + k + " must be a number."); });
    T.projectTypes.forEach(function (k) { if (!get(cfg, "projectTypes." + k + ".label")) p.push("projectTypes." + k + ".label is missing."); });
    T.needs.forEach(function (k) {
      var v = get(cfg, "prices." + k);
      if (typeof v !== "number" || !isFinite(v) || v < 0) p.push("prices." + k + " must be a number without quotes or a dollar sign.");
    });
    var L = cfg.lead || {};
    ["endpoint", "hubEndpoint"].forEach(function (k) { if (L[k] && !/^https:\/\//.test(L[k]) && !/^http:\/\/localhost/.test(L[k])) p.push("lead." + k + " must start with https://"); });
    return p;
  }
  return { entries: entries, num: num, pct: pct, money: money, fmtNum: fmtNum, get: get, fields: fields, options: options, defaults: defaults, settle: settle, check: check, estimate: estimate, inServiceArea: inServiceArea, answers: answers, leadText: leadText, validateConfig: validateConfig, TIMELINE: TIMELINE };
})();
