/* Shared drawing pieces for the estimators: materials, dimension lines, things for scale.
   The flat drawings are SVG text. DW.model() lays a 3D scale model over one when the browser can show it. */
var DW = (function () {
  "use strict";
  // Repeatable "random" numbers, so textures don't change between redraws.
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function f(n) { return Math.round(n * 10) / 10; }
  function txt(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function pat(id, w, h, body, extra) { return '<pattern id="' + id + '" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse"' + (extra || "") + ">" + body + "</pattern>"; }
  function box(w, h, fill) { return '<rect width="' + w + '" height="' + h + '" fill="' + fill + '"/>'; }
  function pebbles(seed, w, h, n, colors, min, max) {
    var r = rng(seed), out = "";
    for (var i = 0; i < n; i++) {
      var s = min + r() * (max - min);
      out += '<ellipse cx="' + f(max + r() * (w - 2 * max)) + '" cy="' + f(max + r() * (h - 2 * max)) + '" rx="' + f(s) + '" ry="' + f(s * .72) + '" fill="' + colors[Math.floor(r() * colors.length)] + '" transform="rotate(' + Math.round(r() * 20 - 10) + ')"/>';
    }
    return out;
  }
  function stone(base, line, light) {
    return box(80, 80, base) + '<path d="M0 0h48v32H0zM28 56h52v24H28z" fill="' + light + '"/><path d="M0 0h80M48 0v56M0 32h48M28 32v48M28 56h52M0 0v80" fill="none" stroke="' + line + '" stroke-width="3.4"/>';
  }
  function broom(base, line) { return box(12, 6, base) + '<path d="M0 1.5h12M0 4.6h12" stroke="' + line + '" stroke-width="1"/>'; }

  function defs() {
    return pat("m-grass", 120, 120, box(120, 120, "#93ad68") + '<rect width="60" height="120" fill="#9bb571"/>') +
      pat("m-asphalt", 60, 60, box(60, 60, "#54595d") + pebbles(7, 60, 60, 26, ["#666b6f", "#474b4f"], .8, 1.7)) +
      pat("m-soil", 90, 90, box(90, 90, "#8d6c4b") + pebbles(3, 90, 90, 24, ["#7b5c3e", "#a07e5a", "#76563a"], 1.4, 4)) +
      pat("m-gravel", 70, 44, box(70, 44, "#a29c8f") + pebbles(11, 70, 44, 46, ["#c6c1b4", "#b4ae9f", "#8f897c", "#d6d1c6"], 3, 6)) +
      pat("m-broom", 12, 6, broom("#dedfda", "#c9cbc4")) +
      pat("m-exposed_aggregate", 60, 60, box(60, 60, "#cdbfa6") + pebbles(23, 60, 60, 70, ["#8f7d66", "#b59d7c", "#e6dcc8", "#6f665b", "#a98f73"], 1.6, 3.6)) +
      pat("m-stamped", 80, 80, stone("#cbccc6", "#9fa199", "#d6d7d1")) +
      pat("m-colored", 12, 6, broom("#cfa988", "#bd9574")) +
      pat("m-stamped_colored", 80, 80, stone("#b88c68", "#835f43", "#c79d79")) +
      pat("m-old", 40, 40, box(40, 40, "#c2c4bb"));
  }
  function mount(more) {
    if (document.getElementById("m-grass")) return;
    var d = document.createElement("div");
    d.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' + defs() + (more || "") + "</defs></svg>";
    document.body.insertBefore(d.firstChild, document.body.firstChild);
  }
  function svg(body, w, h, y) {
    return '<svg class="dw" viewBox="0 ' + (y || 0) + " " + (w || 600) + " " + (h || 480) + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' + body + "</svg>";
  }
  function swatch(id) { return photo(id, '<svg viewBox="0 0 82 76" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="82" height="76" fill="url(#m-' + id + ')"/></svg>'); }

  /** Text with a pale edge, so it reads on any material. */
  function label(x, y, s, o) {
    o = o || {};
    return '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + (o.size || 20) + '" text-anchor="' + (o.anchor || "middle") + '" fill="' + (o.fill || "#1d2023") + '"' +
      (o.halo === null ? "" : ' stroke="' + (o.halo || "#f7f8f4") + '" stroke-width="' + (o.hw || 5) + '" stroke-linejoin="round" paint-order="stroke"') + (o.rotate ? ' transform="rotate(' + o.rotate + " " + f(x) + " " + f(y) + ')"' : "") + ">" + txt(s) + "</text>";
  }
  /** Dimension line with builder's slash ticks. */
  function dim(x1, y1, x2, y2, s, o) {
    o = o || {};
    var v = Math.abs(x1 - x2) < 1, c = o.color || "#1d2023";
    var tick = function (x, y) { return "M" + f(x - 6) + " " + f(y + 6) + "l12 -12"; };
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return '<path d="M' + f(x1) + " " + f(y1) + "L" + f(x2) + " " + f(y2) + tick(x1, y1) + tick(x2, y2) + '" fill="none" stroke="' + c + '" stroke-width="2.4"/>' +
      label(v ? mx + (o.side === "left" ? -14 : 14) : mx, v ? my + 7 : my + (o.below ? 27 : -11), s, { size: o.size || 23, anchor: v ? (o.side === "left" ? "end" : "start") : "middle", halo: o.halo, fill: c });
  }
  /** Callout: a line from the material to its name. */
  function note(x, y, tx, ty, s, o) {
    o = o || {};
    var c = o.fill || "#1d2023";
    return '<path d="M' + f(x) + " " + f(y) + "L" + f(tx) + " " + f(ty) + '" stroke="' + c + '" stroke-width="2.4" fill="none"/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="5" fill="' + c + '"/>' +
      label(tx + (o.anchor === "end" ? -7 : 7), ty + 7, s, { size: o.size || 20, anchor: o.anchor || "start", halo: o.halo, fill: c });
  }
  function tree(x, y, r) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + r / 30 + ')"><circle cx="6" cy="8" r="29" fill="#4d6334" opacity=".4"/><path d="M0-31c10-3 19 2 22 10 9 3 13 13 9 21 3 10-3 20-12 22-5 9-17 11-25 6-10 3-20-3-22-13-8-6-9-17-3-24 0-11 9-20 19-19 3-3 8-4 12-3z" fill="#61803f"/><path d="M-2-22c8-2 15 2 17 8 5 4 5 11 1 15-7 4-14 0-15-6-7 1-13-4-13-9 0-5 5-8 10-8z" fill="#769a4e"/></g>';
  }
  /** Pickup from above, 19 x 6.5 ft, drawn at s pixels per foot. */
  function pickup(cx, cy, s, vertical) {
    return '<g transform="translate(' + f(cx) + " " + f(cy) + ")" + (vertical ? " rotate(-90)" : "") + " scale(" + f(s * 10) / 10 + ')"><rect x="-9.3" y="-3" width="19" height="6.8" rx="1.2" fill="#000" opacity=".22"/><path d="M-9.5-2.6q0-.6.6-.6H5.6q3.6 0 3.9 1.2v4q-.3 1.2-3.9 1.2H-8.9q-.6 0-.6-.6z" fill="#3a6a8c"/><rect x="-9" y="-2.6" width="7.4" height="5.2" fill="#24465e"/><path d="M-9-1.7h7.4M-9-.6h7.4M-9 .6h7.4M-9 1.7h7.4" stroke="#355c76" stroke-width=".14"/><rect x="-1.1" y="-2.8" width="5" height="5.6" rx=".5" fill="#2f5a78"/><path d="M3.9-2.6q1.6 0 1.6 2.6t-1.6 2.6z" fill="#cfe0e8"/><path d="M-1.1-2.3h.7v4.6h-.7z" fill="#cfe0e8"/><path d="M4.2-3.2h.8v-.7h-.6zM4.2 3.2h.8v.7h-.6z" fill="#24465e"/></g>';
  }
  /** Table and four chairs from above, 8 ft across. */
  function table(cx, cy, s) {
    var chairs = [0, 90, 180, 270].map(function (a) { return '<rect x="-.9" y="-3.9" width="1.8" height="1.7" rx=".35" fill="#6d5a45" transform="rotate(' + (a + 45) + ')"/>'; }).join("");
    return '<g transform="translate(' + f(cx) + " " + f(cy) + ") scale(" + f(s * 10) / 10 + ')"><circle cx=".25" cy=".3" r="2.2" opacity=".2"/>' + chairs + '<circle r="2" fill="#8a7257"/><circle r="2" fill="none" stroke="#6d5a45" stroke-width=".14"/><circle r=".22" fill="#4d3f30"/></g>';
  }
  /** Standing adult seen from the front, 5 ft 9 in. x is the middle, y the ground, s pixels per foot. */
  function person(x, y, s) {
    return '<g transform="translate(' + f(x) + " " + f(y) + ") scale(" + f(s * 5.75 / 100 * 1000) / 1000 + ')" fill="#2b2f33"><circle cx="0" cy="-92" r="7.6"/><path d="M-6-82H6q8 0 9 9l2 27q0 3.500-3 3.500t-3.400-3.200L9-66V0H1.500V-40h-3V0H-9V-66l-1.600 20.300Q-11-42.500-14-42.500t-3-3.500l2-27q1-9 9-9z"/></g>';
  }
  /** The same estimate from three kinds of company: pricing.tiers in config.json. Empty when there are none. */
  function tierList(cfg, e) {
    var P = cfg.pricing || {}, t = P.tiers || {}, step = (P.range || {}).roundTo || 50, r = function (v) { return Math.round(v / step) * step; };
    return (Array.isArray(t.list) ? t.list : []).filter(function (x) { return x && x.name && x.factor > 0; }).map(function (x) { return { name: String(x.name), note: String(x.description || ""), low: r(e.low * x.factor), high: r(e.high * x.factor), same: x.factor === 1 }; });
  }
  function tiers(cfg, e, money) {
    var list = tierList(cfg, e), t = (cfg.pricing || {}).tiers || {}; if (!list.length) return "";
    var lo = Math.min.apply(null, list.map(function (x) { return x.low; })), hi = Math.max.apply(null, list.map(function (x) { return x.high; })), at = function (v) { return f((v - lo) / (hi - lo || 1) * 100); };
    return '<div class="tiers"><h3>' + txt(t.heading || "Who you hire changes the price") + "</h3><ul>" + list.map(function (x) {
      return '<li' + (x.same ? ' class="same"' : "") + "><span><b>" + txt(x.name) + "</b><small>" + txt(x.note) + (x.same ? " Same as your estimate above." : "") + "</small></span><strong>" + money(x.low) + " \u2013 " + money(x.high) + '</strong><i aria-hidden="true"><i style="left:' + at(x.low) + "%;width:" + f(at(x.high) - at(x.low)) + '%"></i></i></li>';
    }).join("") + "</ul>" + (t.fine ? "<p>" + txt(t.fine) + "</p>" : "") + "</div>";
  }
  // ---------- scale models ----------
  // The 3D files load after the page is usable. If they can't load or run, the flat drawing simply stays.
  var src = typeof document !== "undefined" && document.currentScript && document.currentScript.src, base = src ? src.replace(/[^\/]*$/, "") : "kit/";
  var able = null, loading = {}, spots = {}, asked = {};
  function can() {
    if (able !== null) return able;
    try {
      var c = document.createElement("canvas"), net = navigator.connection || {};
      able = location.protocol !== "file:" && !net.saveData && !!window.ResizeObserver && !!c.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    } catch (e) { able = false; }
    if (able) window.addEventListener("model-off", flat);
    return able;
  }
  function flat() { able = false; [].forEach.call(document.querySelectorAll(".model"), function (h) { h.classList.remove("model"); }); }
  function load(from) {
    if (!loading[from]) {
      var url = document.baseURI ? new URL(base, document.baseURI).href : base, slow = setTimeout(flat, 9000);
      loading[from] = Promise.all([import(url + "stage.js"), import(url + from + ".js")]).then(function (m) { clearTimeout(slow); return { show: m[0].show, make: m[1] }; });
      loading[from].catch(function () { clearTimeout(slow); flat(); });
    }
    return loading[from];
  }
  /** Put model m = { fn, d } in host (from: the file it's in, if not scenes.js), over the drawing already there. slot names the place, so its picture survives a redraw. */
  function model(slot, host, m, pick) {
    if (!host || !m || !can()) return;
    var s = spots[slot] || (spots[slot] = document.createElement("div")), key = JSON.stringify(m);
    s.className = s.className || "stage"; host.classList.add("model"); host.insertBefore(s, host.firstChild);
    asked[slot] = { key: key, m: m, pick: pick };
    load(m.from || "scenes").then(function (S) {
      if (!able || asked[slot].key !== key || (s.__key === key && s.__view)) return;
      s.__key = key; m.d.fmt = function (v) { return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(v); };
      m.d.accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#f2b705";
      S.show(s, S.make[m.fn](m.d), pick);
    }).catch(function (e) { if (window.console) console.warn("Showing the flat drawing instead.", e); flat(); });
  }
  /** A small photo of the material, with the drawn swatch underneath in case it can't load. */
  function photo(id, drawn) { return drawn + '<img src="' + base + "photos/" + id + '.webp" srcset="' + base + "photos/small/" + id + ".webp 480w, " + base + "photos/" + id + '.webp 800w" sizes="(min-width: 960px) 300px, 46vw" alt="" loading="lazy" decoding="async" onerror="this.remove()">'; }

  return { tiers: tiers, tierList: tierList, model: model, photo: photo, f: f, txt: txt, rng: rng, pat: pat, box: box, pebbles: pebbles, broom: broom, stone: stone, defs: defs, mount: mount, svg: svg, swatch: swatch, label: label, dim: dim, note: note, tree: tree, pickup: pickup, table: table, person: person };
})();
