/* Fence estimator: the questions, how the price is worked out, and the drawings.
   Every dollar amount comes from config.json. */
var TRADE = (function () {
  "use strict";
  var f = DW.f, n = KE.num;
  var SIDES = ["left", "back", "right", "front"];
  function sides(a) { return a.measure === "total" ? n(a.total) : SIDES.reduce(function (s, k) { return s + n(a[k]); }, 0); }
  function gates(a) { return Number(a.walkGates) + Number(a.driveGates); }
  function mats(cfg, a) { return (cfg.prices.styles[a.ptype] || {}).perFoot || {}; }
  function has(cfg, a, m) { return KE.entries(mats(cfg, a)).some(function (e) { return e[0] === m; }); }
  function heights(cfg, a) { return KE.entries(mats(cfg, a)[a.material]).map(function (e) { return e[0]; }); }
  var MAT = { wood: "Wood", vinyl: "Vinyl", chain: "Galvanized chain link", coated: "Black vinyl-coated", aluminum: "Aluminum" };
  function wood(a) { return a.material === "wood"; }

  // ---------- drawings ----------
  var WOOD = ["#b98a5c", "#c0936a", "#b08255", "#bb8d63", "#c49a72"], VINYL = "#f4f5f1";
  /** One stretch of fence, seen straight on. (x, y) is the bottom left, at ground level. */
  function panel(style, mat, x, y, w, h, s, seed, stain) {
    var r = DW.rng(seed || 5), b = "", i, vinyl = mat === "vinyl", tone = stain ? ["#7e4d2c", "#885634", "#764626"] : WOOD, rail = vinyl ? "#e0e3dc" : stain ? "#673c21" : "#9c7046", edge = vinyl ? "#c5cac0" : stain ? "#54301a" : "#8a6240";
    function bar(dy, t, c) { return '<rect x="' + f(x) + '" y="' + f(y - dy) + '" width="' + f(w) + '" height="' + t + '" fill="' + c + '"/>'; }
    if (style === "privacy") {
      var bw = vinyl ? .5 * s : .46 * s, c = Math.round(w / bw); bw = w / c;
      for (i = 0; i < c; i++) b += '<rect x="' + f(x + i * bw) + '" y="' + f(y - h) + '" width="' + f(bw) + '" height="' + f(h - 3) + '" fill="' + (vinyl ? VINYL : tone[Math.floor(r() * tone.length)]) + '" stroke="' + edge + '" stroke-width="1"/>';
      if (vinyl) b += bar(h + 2, 10, rail) + bar(12, 10, rail);
    } else if (style === "picket") {
      b += bar(h * .8, .28 * s, rail) + bar(h * .3, .28 * s, rail);
      var pc = Math.round(w / (.55 * s)), pw = w / pc;
      for (i = 0; i < pc; i++) { var px = x + i * pw + pw * .18, q = pw * .64; b += '<path d="M' + f(px) + " " + f(y - 3) + "V" + f(y - h + q * .5) + "l" + f(q / 2) + " " + f(-q * .5) + "l" + f(q / 2) + " " + f(q * .5) + "V" + f(y - 3) + 'z" fill="' + (vinyl ? VINYL : tone[Math.floor(r() * tone.length)]) + '" stroke="' + edge + '" stroke-width="1"/>'; }
    } else if (style === "chain") {
      b += '<rect x="' + f(x) + '" y="' + f(y - h) + '" width="' + f(w) + '" height="' + f(h) + '" fill="url(#m-' + (mat === "coated" ? "meshb" : "mesh") + ')"/>' + bar(h + 2, 5, mat === "coated" ? "#26292b" : "#8d979c");
    } else if (style === "rail") {
      [.92, .56, .2].slice(h < 3.5 * s ? 1 : 0).concat(h < 3.5 * s ? [.95] : []).forEach(function (k) { b += '<path d="M' + f(x - 4) + " " + f(y - h * k) + "q" + f(w / 2) + " " + f(r() * 6 - 1) + " " + f(w + 8) + ' 0l0 ' + f(.34 * s) + "q" + f(-w / 2) + " " + f(r() * 5) + " " + f(-w - 8) + ' 0z" fill="' + tone[Math.floor(r() * tone.length)] + '" stroke="' + edge + '"/>'; });
    } else if (style === "aluminum") {
      b += bar(h, 5, "#24282b") + bar(h - .55 * s, 5, "#24282b") + bar(.5 * s, 5, "#24282b");
      var ac = Math.round(w / (.42 * s)); for (i = 0; i <= ac; i++) b += '<rect x="' + f(x + i * w / ac - 1.300) + '" y="' + f(y - h) + '" width="2.6" height="' + f(h - 3) + '" fill="#24282b"/>';
    }
    return b;
  }
  function postColor(a) { return a.material === "vinyl" ? "#e9ebe5" : a.material === "aluminum" || a.material === "coated" ? "#1d2022" : a.material === "chain" ? "#7f898e" : a.stain ? "#6a4025" : "#a0744a"; }

  /** The fence from the front, to scale beside a person, with the posts in the ground. */
  function elevation(cfg, a) {
    var s = Math.min(25, 172 / n(a.height)), h = n(a.height) * s, pw = 8 * s, rise = { flat: 0, some: 9, steep: 22 }[a.slope], g = 226, style = a.ptype === "split_rail" ? "rail" : a.ptype === "chain_link" ? "chain" : a.ptype;
    var gy = function (x) { return g - (x - 300) / pw * rise; };
    var sky = '<rect x="-1500" y="-1500" width="3600" height="1800" fill="#d5e3ea"/><path d="M-1500 ' + (g - 6) + 'Q-500 ' + (g - 60) + " 120 " + (g - 26) + "T2100 " + (g - 40) + "V" + (g + 20) + 'H-1500z" fill="#b9cda0"/>';
    var line = "M-1500 " + f(gy(-1500)) + "L2100 " + f(gy(2100));
    var b = sky + '<path d="' + line + '" stroke="#6b8a42" stroke-width="26"/><path d="M-1500 ' + f(gy(-1500) + 5) + "L2100 " + f(gy(2100) + 5) + 'V2000H-1500z" fill="url(#m-soil)"/>';
    for (var i = -3; i < 6; i++) {
      var x = 20 + i * pw, y = gy(x + pw / 2) - 3, isGate = i === 1 && gates(a) > 0, wide = Number(a.walkGates) === 0;
      var gw = isGate ? (wide ? pw : 4 * s) : 0;
      if (gw < pw) b += panel(style, a.material, x + gw, y, pw - gw, h, s, 11 + (i + 3) * 37, a.stain);
      if (isGate) {
        b += panel(style, a.material, x + 4, y - 4, gw - 8, h - 4, s, 91, a.stain) + '<path d="M' + f(x + 5) + " " + f(y - 8) + "V" + f(y - h + 2) + "H" + f(x + gw - 5) + "V" + f(y - 8) + "zL" + f(x + gw - 5) + " " + f(y - h + 2) + '" fill="none" stroke="' + (a.material === "vinyl" ? "#aab1a6" : "#2b2f33") + '" stroke-width="4"/>';
        b += '<path d="M' + f(x + gw) + " " + f(y + 6) + "V" + f(y - h - 8) + '" stroke="' + postColor(a) + '" stroke-width="10"/>' + DW.label(x + gw / 2, y - h / 2 + 8, "Gate", { size: 21 });
      }
      // Post: in the ground about a third of its length, set in concrete.
      var py = gy(x) + 3, dp = 2.6 * s;
      b += '<rect x="' + f(x - 12) + '" y="' + f(py) + '" width="24" height="' + dp + '" fill="#b9bbb4" stroke="#8f9288"/><rect x="' + f(x - 5.500) + '" y="' + f(py - h - 9) + '" width="11" height="' + f(h + dp - 2) + '" fill="' + postColor(a) + '" stroke="rgba(0,0,0,.3)"/>';
      if (a.caps) b += '<path d="M' + f(x - 9) + " " + f(py - h - 9) + "h18l-9 -9z" + '" fill="#2b2f33"/>';
      if (a.guard) b += '<path d="M' + f(x + 12) + " " + f(gy(x) + 8) + "L" + f(x + pw - 12) + " " + f(gy(x + pw) + 8) + '" stroke="#e6e8e2" stroke-width="16" stroke-dasharray="2 5" opacity=".9"/>';
    }
    b += DW.person(566, gy(566), s) + DW.dim(500, gy(500) - 4, 500, gy(500) - 4 - h, a.height + " ft", { side: "left", size: 24 });
    b += DW.note(220, g + 40, 262, g + 46, "Posts set in concrete", { fill: "#fff", halo: "#5b4329", size: 20 });
    return DW.svg(b, 600, 310, 0);
  }

  /** The yard from above, with each side they've measured. */
  function yard(cfg, a) {
    var total = a.measure === "total", L = n(a.left), B = n(a.back), R = n(a.right), F = n(a.front), any = !total && (L || B || R || F);
    var W = B || Math.max(60, F + 34), D = Math.max(L, R) || W * .6, s = Math.min(370 / W, 170 / D), w = Math.max(150, W * s), d = Math.max(70, D * s);
    var x = 300 - w / 2, y = 50, yb = y + d, hw = Math.min(w - 40, Math.max(100, w * .56)), hx = 300 - hw / 2, hy = yb - 26, hh = 76;
    var b = '<rect x="-1500" y="-1500" width="3600" height="3600" fill="url(#m-grass)"/>';
    [[52, 56, 28], [548, 90, 26], [70, 262, 22], [540, 280, 24], [-70, 160, 32], [680, 200, 34], [150, -80, 30], [470, -120, 34], [110, 420, 30], [500, 440, 28]].forEach(function (t) { b += DW.tree(t[0], t[1], t[2]); });
    var col = a.material === "vinyl" ? "#fff" : a.material === "aluminum" || a.material === "coated" ? "#1d2022" : a.material === "chain" ? "#69757b" : "#8a5a30";
    var side = function (x1, y1, x2, y2, on) {
      if (!on) return '<path d="M' + f(x1) + " " + f(y1) + "L" + f(x2) + " " + f(y2) + '" stroke="#fff" stroke-width="3" stroke-dasharray="7 9" opacity=".75"/>';
      var len = Math.hypot(x2 - x1, y2 - y1), c = Math.max(1, Math.round(len / 34)), p = "";
      for (var i = 0; i <= c; i++) p += '<rect x="' + f(x1 + (x2 - x1) * i / c - 5) + '" y="' + f(y1 + (y2 - y1) * i / c - 5) + '" width="10" height="10" fill="' + col + '" stroke="#1d2023" stroke-width="1.500"/>';
      return '<path d="M' + f(x1 + 5) + " " + f(y1 + 6) + "L" + f(x2 + 5) + " " + f(y2 + 6) + '" stroke="#000" opacity=".22" stroke-width="8"/><path d="M' + f(x1) + " " + f(y1) + "L" + f(x2) + " " + f(y2) + '" stroke="' + col + '" stroke-width="6"/>' + p;
    };
    var ft = function (v) { return KE.fmtNum(v) + " ft"; };
    b += side(x, yb, x, y, total ? n(a.total) : L) + side(x, y, x + w, y, total ? n(a.total) : B) + side(x + w, y, x + w, yb, total ? n(a.total) : R) + side(x, yb, hx, yb, total ? n(a.total) : F) + side(hx + hw, yb, x + w, yb, total ? n(a.total) : F);
    b += '<path d="M' + f(hx + 6) + " " + f(hy + 7) + "h" + f(hw) + "v" + hh + "h" + f(-hw) + 'z" opacity=".2"/><path d="M' + f(hx) + " " + f(hy) + "h" + f(hw) + "v" + hh + "h" + f(-hw) + 'z" fill="#6a7178"/><path d="M' + f(hx) + " " + f(hy + hh / 2) + "h" + f(hw) + "v" + hh / 2 + "h" + f(-hw) + 'z" fill="#565d64"/><path d="M' + f(hx) + " " + f(hy + hh / 2) + "h" + f(hw) + '" stroke="#40464c" stroke-width="3"/>' + DW.label(300, hy + hh / 2 + 7, "House", { size: 21 });
    if (total) b += DW.label(300, y - 16, n(a.total) ? ft(n(a.total)) + " in all" : "Total length", { size: 24 });
    else {
      b += DW.label(300, y - 16, B ? "Back, " + ft(B) : "Back", { size: 23 }) + DW.label(x - 14, y + d * .45, L ? ft(L) : "Left", { anchor: "end", size: 23 }) + DW.label(x + w + 14, y + d * .45, R ? ft(R) : "Right", { anchor: "start", size: 23 });
      b += DW.label(hx - 12, yb + 34, F ? "Front, " + ft(F) : "Front", { size: 23, anchor: "end" });
    }
    return DW.svg(b, 600, 320, 0);
  }

  function swatch(style, mat) {
    var h = { privacy: 58, picket: 44, chain: 52, rail: 44, aluminum: 52 }[style];
    return '<svg viewBox="0 0 82 76" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="82" height="76" fill="#d5e3ea"/><rect y="60" width="82" height="16" fill="#8fac62"/>' + panel(style, mat, -8, 68, 100, h, 24, 17) + "</svg>";
  }

  function draw(cfg, a, step) {
    var t = cfg.projectTypes[a.ptype];
    if (!t) return { svg: yard(cfg, a), title: "Your yard, from above", text: "Pick a fence, then add the sides you want to close in." };
    var len = sides(a), bits = [];
    if (len) bits.push(KE.fmtNum(len) + " ft");
    bits.push(a.height + " ft tall");
    if (has(cfg, a, a.material) && KE.entries(mats(cfg, a)).length > 1) bits.push(MAT[a.material].toLowerCase());
    if (gates(a)) bits.push(gates(a) === 1 ? "1 gate" : gates(a) + " gates");
    if (step >= 1 && a.removal === "yes") bits.push("old fence hauled away");
    return { svg: step === 0 ? yard(cfg, a) : elevation(cfg, a), title: t.label, text: step === 0 && !len ? "Add the sides you want to close in." : bits.join(", ") + (step > 1 ? ". The person is 5 ft 9 in, for scale." : "") };
  }

  /** The same job as a scale model. See kit/scenes.js. */
  function model(cfg, a, step) {
    var picked = !!cfg.projectTypes[a.ptype];
    return { fn: "fenceModel", d: { kind: picked && step > 0 ? "bays" : "yard", picked: picked && sides(a) > 0, style: STYLE[a.ptype] || a.ptype || "privacy", mat: a.material || "wood", h: n(a.height) || 6, slope: a.slope,
      gates: gates(a), wide: !n(a.walkGates) && n(a.driveGates) > 0, stain: !!(a.stain && wood(a)), caps: !!a.caps, guard: !!a.guard,
      left: a.measure === "total" ? 0 : n(a.left), back: a.measure === "total" ? 0 : n(a.back), right: a.measure === "total" ? 0 : n(a.right), front: a.measure === "total" ? 0 : n(a.front), total: a.measure === "total" ? n(a.total) : 0 } };
  }
  var STYLE = { chain_link: "chain", split_rail: "rail" };

  // ---------- price ----------
  function price(cfg, a) {
    var P = cfg.prices, len = sides(a), rate = ((mats(cfg, a)[a.material]) || {})[a.height] || 0, base = len * rate, items = [], posts = Math.ceil(len / 8) + 1 + gates(a);
    items.push({ key: "fence", label: "Fence, posts and labor", cost: base, detail: KE.fmtNum(len) + " ft of " + a.height + " ft " + MAT[a.material].toLowerCase() });
    var w = Number(a.walkGates), d = Number(a.driveGates);
    items.push({ key: "gates", label: "Gates", cost: w * P.walkGate + d * P.driveGate, detail: [w ? w + " walk-through" : "", d ? d + " drive-through" : ""].filter(Boolean).join(", ") });
    items.push({ key: "slope", label: "Sloped ground", cost: base * KE.pct(P.slopePct[a.slope]), detail: "Panels stepped or racked to follow the grade" });
    items.push({ key: "digging", label: "Hard digging", cost: len * P.diggingPerFoot[a.digging], detail: "Rock, roots or tight access" });
    if (a.removal === "yes") { var old = n(a.removalFt) || len; items.push({ key: "removal", label: "Remove old fence", cost: old * P.removalPerFoot, detail: KE.fmtNum(old) + " ft, including haul-off" }); }
    if (a.stain && wood(a)) items.push({ key: "stain", label: "Stain and seal", cost: len * n(a.height) * 2 * P.stainPerSqFt, detail: "Both sides" });
    if (a.caps) items.push({ key: "caps", label: "Post caps", cost: posts * P.postCap, detail: "About " + posts + " posts" });
    if (a.guard) items.push({ key: "guard", label: "Dig guard", cost: len * P.digGuardPerFoot, detail: "Buried mesh along the bottom" });
    return {
      items: items, size: "about " + KE.fmtNum(len) + " ft",
      notes: [
        "Many cities and HOAs limit fence height, especially in front yards, and some require a permit. We'll check yours before we build.",
        "Utility lines get marked through OHIO811 before anyone digs.",
        a.digging === "unsure" ? "We assumed normal soil. Rock or heavy roots can add to the price." : "",
        "Know where your property line is. A survey may be needed if the pins can't be found."
      ]
    };
  }

  return {
    id: "fence", ref: "FE", title: "Fence cost estimator", heroTitle: "See your fence and what it costs",
    heroSub: "Measure the sides, pick a style, and get a price range in about 2 minutes.",
    phoneLabel: "Free on-site quote", whenLabel: "When would you like it built?",
    projectTypes: ["privacy", "picket", "chain_link", "split_rail", "aluminum"],
    needs: ["walkGate", "driveGate", "removalPerFoot", "stainPerSqFt", "postCap", "digGuardPerFoot", "slopePct.flat", "slopePct.some", "slopePct.steep", "diggingPerFoot.easy", "diggingPerFoot.hard", "diggingPerFoot.unsure",
      "styles.privacy.perFoot.wood.6", "styles.privacy.perFoot.vinyl.6", "styles.picket.perFoot.wood.4", "styles.picket.perFoot.vinyl.4", "styles.chain_link.perFoot.chain.4", "styles.split_rail.perFoot.wood.4", "styles.aluminum.perFoot.aluminum.4"],
    steps: [
      { name: "Fence", title: "What kind of fence?", lead: "Pick a style, then tell us which sides of the yard to close in.", fields: [
        { id: "ptype", type: "cards", label: "Fence style", cols: "grid-2", required: "Pick a fence style.", options: function (cfg) { return KE.entries(cfg.projectTypes).map(function (e) { var st = { chain_link: "chain", split_rail: "rail" }[e[0]] || e[0]; return { value: e[0], label: e[1].label, desc: e[1].description, icon: DW.photo("fence-" + st, swatch(st, { chain: "chain", aluminum: "aluminum" }[st] || "wood")) }; }); } },
        { id: "material", type: "seg", label: "Material", value: "wood", show: function (a, cfg) { return KE.entries(mats(cfg, a)).length > 1; }, options: function (cfg, a) { return KE.entries(mats(cfg, a)).map(function (e) { return { value: e[0], label: MAT[e[0]] || e[0] }; }); } },
        { id: "measure", type: "seg", label: "How do you want to measure?", value: "sides", options: [{ value: "sides", label: "Side by side" }, { value: "total", label: "I know the total" }] },
        { id: "sides", type: "nums", label: "How long is each side?", hint: "Rough is fine. Leave a side blank if you don't need fence there.", show: function (a) { return a.measure !== "total"; }, drawAfter: true,
          items: [{ id: "left", label: "Left side", lead: "Left side", suffix: "ft", max: 2000 }, { id: "back", label: "Back", lead: "Back", suffix: "ft", max: 2000 }, { id: "right", label: "Right side", lead: "Right side", suffix: "ft", max: 2000 }, { id: "front", label: "Front, both pieces together", lead: "Front", suffix: "ft", max: 2000 }],
          total: function (a) { return sides(a) ? "Total: " + KE.fmtNum(sides(a)) + " ft" : ""; },
          check: function (a) { return sides(a) < 8 ? "Enter the length of at least one side." : ""; } },
        { id: "totalLen", type: "nums", label: "Total length", show: function (a) { return a.measure === "total"; }, drawAfter: true, items: [{ id: "total", label: "All sides together", lead: "Total length", suffix: "ft", min: 8, max: 5000, required: "Enter the total length." }] }
      ] },
      { name: "Build", title: "Height, gates and ground", lead: "The drawing updates as you choose. We'll confirm everything on site.", fields: [
        { id: "height", type: "seg", label: "Height", value: "6", fallback: function (cfg, a) { var h = heights(cfg, a), want = a.ptype === "privacy" ? "6" : "4"; return h.indexOf(want) !== -1 ? want : h[0]; }, options: function (cfg, a) { return heights(cfg, a).map(function (h) { return { value: h, label: h + " ft" }; }); } },
        { id: "walkGates", type: "seg", label: "Walk-through gates", hint: "About 4 ft wide", value: "1", options: ["0", "1", "2", "3"].map(function (v) { return { value: v, label: v }; }) },
        { id: "driveGates", type: "seg", label: "Drive-through gates", hint: "Wide enough for a mower or truck", value: "0", options: ["0", "1", "2"].map(function (v) { return { value: v, label: v }; }) },
        { id: "slope", type: "seg", label: "Is the ground sloped?", value: "flat", options: [{ value: "flat", label: "Mostly flat" }, { value: "some", label: "Some" }, { value: "steep", label: "Steep" }] },
        { id: "digging", type: "seg", label: "How's the digging?", hint: "Rock, big roots, or spots a machine can't reach", value: "easy", options: [{ value: "easy", label: "Normal" }, { value: "hard", label: "Hard" }, { value: "unsure", label: "Not sure" }] },
        { id: "removal", type: "seg", label: "Is there an old fence to take out?", value: "no", options: [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }] },
        { id: "removalLen", type: "nums", label: "How much old fence?", hint: "Leave blank if it's the same length as the new one.", show: function (a) { return a.removal === "yes"; }, items: [{ id: "removalFt", label: "Old fence", lead: "Old fence to remove", suffix: "ft", max: 5000 }] }
      ] },
      { name: "Extras", title: "Extras and timing", lead: "Optional upgrades, plus where and when.", fields: [
        { id: "addons", type: "checks", label: "Add-ons", hint: "Optional", options: function (cfg, a) { return [wood(a) ? { value: "stain", label: "Stain and seal", desc: "Slows graying and rot" } : null, { value: "caps", label: "Post caps", desc: "Finished look, sheds water" }, { value: "guard", label: "Dig guard", desc: "Buried mesh so dogs can't dig under" }].filter(Boolean); } }
      ] }
    ],
    price: price, draw: draw, model: model, length: sides,
    patterns: function () {
      return DW.pat("m-mesh", 12, 12, '<path d="M0 0l12 12M12 0L0 12" stroke="#8d979c" stroke-width="1.300"/>') + DW.pat("m-meshb", 12, 12, '<path d="M0 0l12 12M12 0L0 12" stroke="#26292b" stroke-width="1.500"/>');
    },
    cta: { title: "Want an exact price?", text: "We'll walk the line with you, check the grade and give you a firm quote. Free, no obligation.", button: "Request my exact quote" },
    factors: [["Ground", "Slopes, rock and roots slow the digging."], ["Gates", "Each gate needs heavier posts and hardware."], ["Height and style", "Taller fences and solid panels use more material."], ["Old fence", "Pulling posts and hauling them away takes time."]],
    disclaimer: "Prices are based on what you entered and typical conditions in our area. Your final price is set after a free visit, where we measure and check the ground, property line and any permit or HOA rules. Material prices can change.",
    seo: {
      service: "Fence installation", noun: "Fence", work: "Fences",
      desc: "Draw your yard, pick a wood, vinyl, chain link, split rail or aluminum fence, and see a price range",
      byStyle: { title: "Prices by height", col: "Privacy fence" },
      faq: function (area, p, cfg) {
        var ex = cfg.seo.examples[0], c = cfg.seo.examples.filter(function (e) { return e.answers.ptype === "chain_link"; })[0];
        return [
          ["How much does a privacy fence cost in " + area + "?", ex.size + ": " + p(ex.answers) + " installed. Length, height, gates, slope and removing an old fence change the price."],
          ["Is vinyl more than wood?", "For the same fence, wood is " + p(ex.answers) + " and vinyl is " + p(Object.assign({}, ex.answers, { material: "vinyl" })) + ". Vinyl doesn't need staining."],
          c ? ["What is the cheapest fence?", "Chain link is usually the lowest price. " + c.size + ": " + p(c.answers) + "."] : null,
          ["What does it cost to replace an old fence?", "For the same privacy fence, including taking out and hauling away the old one: " + p(Object.assign({}, ex.answers, { removal: "yes" })) + "."],
          ["Do I need a permit?", "It depends on your city or township, and HOAs often have their own rules on height and style. We'll check before we build."],
          ["Is this a quote?", "No. These are ballpark ranges. The final price is set after a free visit to measure and check the ground."]
        ].filter(Boolean);
      }
    }
  };
})();
