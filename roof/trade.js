/* Roof estimator: the questions, how the price is worked out, and the drawings.
   Every dollar amount comes from config.json. A "square" is 100 sq ft of roof. */
var TRADE = (function () {
  "use strict";
  var f = DW.f, n = KE.num, OVER = 1; // eaves and rakes hang about 1 ft past the walls
  var PITCH = { "4": "Low", "6": "Medium", "9": "Steep", "12": "Very steep" };
  function factor(a) { var p = n(a.pitch); return Math.sqrt(1 + p * p / 144); }
  function garage(a) { return a.ptype === "garage"; }
  /** Building size in feet: what they typed, or a typical shape for the area they gave. */
  function size(a) {
    if (a.measure === "area" && n(a.roofSqft)) { var w = Math.sqrt(n(a.roofSqft) / factor(a) / 1.45); return { l: w * 1.45 - 2 * OVER, w: w - 2 * OVER, known: true }; }
    if (a.measure !== "area" && n(a.length) && n(a.width)) return { l: Math.max(n(a.length), n(a.width)), w: Math.min(n(a.length), n(a.width)), known: true };
    return garage(a) ? { l: 24, w: 22 } : { l: 44, w: 28 };
  }
  function area(a) { if (a.measure === "area") return n(a.roofSqft); var z = size(a); return z.known ? (z.l + 2 * OVER) * (z.w + 2 * OVER) * factor(a) : 0; }
  function squares(cfg, a) { return area(a) * (1 + KE.pct(cfg.prices.wastePct[a.shape])) / 100; }
  function eave(a) { return 2 * (size(a).l + 2 * OVER); }

  // ---------- drawings ----------
  var SKIN = { architectural: { base: "#5d5f63", tones: ["#54565a", "#696b6f", "#4c4e52", "#73757a"] }, designer: { base: "#6b5647", tones: ["#5c4a3d", "#7c6555", "#514136", "#8a7363"] }, metal: { base: "#4c6472", tones: [] } };
  function skin(k) { return SKIN[k] || SKIN.architectural; }
  /** Point on a sloped plane: u along the eave (0 to 1), v up the slope (0 to 1). */
  function surface(at, cols, rows, k) {
    var s = skin(k), r = DW.rng(29), b = "", q = function (u, v, u2, v2) { return "M" + [at(u, v), at(u2, v), at(u2, v2), at(u, v2)].map(function (p) { return f(p[0]) + " " + f(p[1]); }).join("L") + "z"; };
    b += '<path d="' + q(0, 0, 1, 1) + '" fill="' + s.base + '"/>';
    if (k === "metal") { for (var c = 0; c <= cols / 2; c++) { var p1 = at(c * 2 / cols, 0), p2 = at(c * 2 / cols, 1); b += '<path d="M' + f(p1[0]) + " " + f(p1[1]) + "L" + f(p2[0]) + " " + f(p2[1]) + '" stroke="#34495a" stroke-width="2.6"/><path d="M' + f(p1[0] + 2.4) + " " + f(p1[1]) + "L" + f(p2[0] + 2.4) + " " + f(p2[1]) + '" stroke="#7d95a3" stroke-width="1.300"/>'; } return b; }
    for (var i = 0; i < rows; i++) for (var j = 0; j < cols; j++) if (r() > .42) { var u = Math.min(1, Math.max(0, (j + (i % 2) * .5) / cols)); b += '<path d="' + q(u, i / rows, Math.min(1, u + .92 / cols), (i + 1) / rows) + '" fill="' + s.tones[Math.floor(r() * 4)] + '"/>'; }
    for (i = 0; i <= rows; i++) { var a1 = at(0, i / rows), a2 = at(1, i / rows); b += '<path d="M' + f(a1[0]) + " " + f(a1[1]) + "L" + f(a2[0]) + " " + f(a2[1]) + '" stroke="#2f3134" stroke-width="1.200" opacity=".7"/>'; }
    return b;
  }
  var SKY = '<rect x="-1500" y="-1500" width="3600" height="3600" fill="#d5e3ea"/>';

  /** The building, drawn to the size, pitch and stories they entered. */
  function house(cfg, a) {
    var z = size(a), p = n(a.pitch), st = garage(a) ? 1 : n(a.stories) || 1, H = st * 9, rise = z.w / 2 * p / 12, kx = .48, ky = .27;
    var s = Math.min(470 / (z.l + z.w * kx), 226 / (H + rise + z.w * ky * .5)), g = 292, x0 = 300 - (z.l + z.w * kx) * s / 2, P = function (l, d, u) { return [x0 + (l + d * kx) * s, g - (u + d * ky) * s]; }, J = function (pts) { return "M" + pts.map(function (q) { return f(q[0]) + " " + f(q[1]); }).join("L") + "z"; };
    var b = SKY + '<rect x="-1500" y="' + f(g - z.w * ky * s * .55) + '" width="3600" height="2000" fill="#93ad68"/><path d="' + J([P(-2, -4, 0), P(z.l + 6, -4, 0), P(z.l + 6, z.w, 0), P(0, z.w, 0)]) + '" fill="#6f8a48" opacity=".6"/>';
    // Walls: eave side in front, gable end on the right
    b += '<path d="' + J([P(0, 0, 0), P(z.l, 0, 0), P(z.l, 0, H), P(0, 0, H)]) + '" fill="#e9e6dd"/><path d="' + J([P(z.l, 0, 0), P(z.l, z.w, 0), P(z.l, z.w, H), P(z.l, z.w / 2, H + rise), P(z.l, 0, H)]) + '" fill="#cfcbbf"/>';
    for (var i = 1; i < H; i++) { var q1 = P(0, 0, i), q2 = P(z.l, 0, i), q3 = P(z.l, z.w, i); b += '<path d="M' + f(q1[0]) + " " + f(q1[1]) + "L" + f(q2[0]) + " " + f(q2[1]) + "L" + f(q3[0]) + " " + f(q3[1]) + '" fill="none" stroke="#b9b4a6" stroke-width="1" opacity=".8"/>'; }
    var hole = function (l, w, u, h, c) { return '<path d="' + J([P(l, 0, u), P(l + w, 0, u), P(l + w, 0, u + h), P(l, 0, u + h)]) + '" fill="' + c + '" stroke="#fff" stroke-width="' + f(Math.max(2, .28 * s)) + '"/>'; };
    if (garage(a)) b += hole(z.l * .14, z.l * .72, 0, 7, "#b8bdbf"); else {
      b += hole(z.l * .46, 3, 0, 6.8, "#7a3b2e");
      for (var k = 0; k < st; k++) [.12, .3, .64, .82].forEach(function (u) { b += hole(z.l * u - 1.300, 3, k * 9 + 3, 4, "#6e8594"); });
    }
    // Roof: near slope from eave to ridge, 1 ft past the walls
    var drop = OVER * p / 12, E1 = P(-OVER, -OVER, H - drop), E2 = P(z.l + OVER, -OVER, H - drop), R1 = P(-OVER, z.w / 2, H + rise), R2 = P(z.l + OVER, z.w / 2, H + rise), B2 = P(z.l + OVER, z.w + OVER, H - drop);
    var at = function (u, v) { return [E1[0] + (E2[0] - E1[0]) * u + (R1[0] - E1[0]) * v, E1[1] + (R1[1] - E1[1]) * v]; };
    b += surface(at, Math.round(z.l / 1.7), Math.max(6, Math.round(z.w / 2 * factor(a) / 1.15)), a.material);
    b += '<path d="M' + f(E2[0]) + " " + f(E2[1]) + "L" + f(R2[0]) + " " + f(R2[1]) + "L" + f(B2[0]) + " " + f(B2[1]) + '" fill="none" stroke="#fff" stroke-width="' + f(Math.max(4, .55 * s)) + '" stroke-linejoin="round"/>';
    var spot = function (u, v, w, h, c, e) { return '<path d="' + J([at(u, v), at(u + w, v), at(u + w, v + h), at(u, v + h)]) + '" fill="' + c + '" stroke="' + e + '" stroke-width="3"/>'; };
    for (i = 0; i < n(a.skylights); i++) b += spot(.16 + i * .17, .38, .075, .3, "#bfe0ee", "#24282b");
    for (i = 0; i < n(a.chimneys); i++) { var c = at(.8 - i * .3, .74), cw = 2.6 * s, ch = 6 * s; b += '<path d="M' + f(c[0]) + " " + f(c[1]) + "h" + f(cw) + "v" + f(-ch) + "h" + f(-cw) + 'z" fill="#96523c"/><path d="M' + f(c[0] + cw) + " " + f(c[1]) + "l" + f(cw * .45) + " " + f(-cw * .26) + "v" + f(-ch) + "l" + f(-cw * .45) + " " + f(cw * .26) + 'z" fill="#7a3f2d"/><rect x="' + f(c[0] - 3) + '" y="' + f(c[1] - ch - 5) + '" width="' + f(cw * 1.45 + 6) + '" height="7" fill="#c9c6bc"/>'; }
    if (a.ridgeVent) b += '<path d="M' + f(R1[0]) + " " + f(R1[1] - 2) + "L" + f(R2[0]) + " " + f(R2[1] - 2) + '" stroke="#24282b" stroke-width="9" stroke-linecap="round"/>';
    if (a.gutters || a.guards) b += '<path d="M' + f(E1[0]) + " " + f(E1[1] + 4) + "L" + f(E2[0]) + " " + f(E2[1] + 4) + '" stroke="#fff" stroke-width="9"/><path d="M' + f(E1[0]) + " " + f(E1[1] + 9) + "L" + f(E2[0]) + " " + f(E2[1] + 9) + '" stroke="#a9b0b3" stroke-width="2"/><path d="M' + f(E2[0] - 14) + " " + f(E2[1] + 8) + "V" + (g - 4) + '" stroke="#fff" stroke-width="7"/>';
    if (a.guards) b += '<path d="M' + f(E1[0]) + " " + f(E1[1]) + "L" + f(E2[0]) + " " + f(E2[1]) + '" stroke="#24282b" stroke-width="3" stroke-dasharray="3 3"/>';
    if (z.known && a.measure !== "area") { var d1 = P(0, 0, 0), d2 = P(z.l, 0, 0), d3 = P(z.l, z.w, 0); b += DW.dim(d1[0], g + 18, d2[0], g + 18, f(z.l) + " ft", { below: true }) + DW.label((d2[0] + d3[0]) / 2 + 20, (d2[1] + d3[1]) / 2 + 22, f(z.w) + " ft", { anchor: "start", size: 23 }); }
    b += DW.label((R1[0] + R2[0]) / 2, Math.max(24, R1[1] - 16), p + "/12 pitch", { size: 23 });
    return DW.svg(b, 600, 346, 0);
  }

  /** What goes on the roof, peeled back layer by layer. */
  function layers(cfg, a) {
    var top = 34, bot = 238, lean = .34, at = function (x0, x1) { return function (u, v) { return [x0 + (x1 - x0) * u + (bot - top) * v * lean, bot - (bot - top) * v]; }; };
    var quad = function (x0, x1, y0, y1, c) { return '<path d="M' + f(x0 + (bot - y0) * lean) + " " + y0 + "H" + f(x1 + (bot - y0) * lean) + "L" + f(x1 + (bot - y1) * lean) + " " + y1 + "H" + f(x0 + (bot - y1) * lean) + 'z" fill="' + c + '" stroke="rgba(0,0,0,.35)" stroke-width="1.500"/>'; };
    var b = SKY + '<rect x="-1500" y="' + (bot + 4) + '" width="3600" height="2000" fill="url(#m-siding)"/><path d="M-1500 ' + (bot + 8) + 'H2100" stroke="#fff" stroke-width="24"/>', c;
    b += quad(-1500, 1600, top, bot, "url(#m-deck)");
    if (a.decking === "few" || a.decking === "lots") for (c = 0; c < (a.decking === "lots" ? 3 : 1); c++) b += quad(-70 + c * -150, 8 + c * -150, 70, 160, "#5a4634");
    b += quad(118, 1600, top, bot, "#6e7f8c") + (iceNeeded(a) ? quad(118, 1600, 168, bot, "#24282b") : "");
    b += '<path d="M' + f(118 + (bot - 100) * lean) + ' 100H1700M' + f(118 + (bot - 70) * lean) + ' 70H1700" stroke="#8fa0ac" stroke-width="2"/>';
    b += surface(at(322, 1500), 60, 9, a.material);
    b += DW.label(76, 128, "Wood deck", { size: 20 }) + DW.label(250, 108, "Underlayment", { size: 20 });
    if (iceNeeded(a)) b += DW.label(222, 212, "Ice barrier", { size: 20 });
    b += DW.label(474, 146, (cfg.prices.materials[a.material] || {}).short || "Shingles", { size: 21 });
    return DW.svg(b, 600, 268, 0);
  }
  function iceNeeded(a) { return !garage(a); }

  function draw(cfg, a, step) {
    var t = cfg.projectTypes[a.ptype], sq = area(a);
    if (!t) return { svg: house(cfg, a), title: "Your roof", text: "Pick house or garage and watch the drawing match yours." };
    var m = cfg.prices.materials[a.material], bits = [sq ? "about " + KE.fmtNum(sq) + " sq ft of roof" : "", PITCH[a.pitch].toLowerCase() + " pitch", step ? m.label.toLowerCase() : "", step && a.skylights !== "0" ? a.skylights + " skylight" + (a.skylights === "1" ? "" : "s") : ""].filter(Boolean);
    return { svg: step === 1 ? layers(cfg, a) : house(cfg, a), title: t.label, text: bits.join(", ").replace(/^./, function (c) { return c.toUpperCase(); }) };
  }
  function pitchIcon(p) { var h = Math.min(50, 27 * p / 12 * 1.700); return '<svg viewBox="0 0 82 76" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="82" height="76" fill="#d5e3ea"/><path d="M14 ' + (60 - 0) + "V76H68V60L41 " + f(60 - h) + 'z" fill="#e9e6dd"/><path d="M7 63L41 ' + f(60 - h) + 'L75 63" fill="none" stroke="#54565a" stroke-width="7" stroke-linejoin="round"/></svg>'; }
  function matIcon(k) { var at = function (u, v) { return [82 * u, 76 - 76 * v]; }; return '<svg viewBox="0 0 82 76" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + surface(at, 6, 6, k) + "</svg>"; }

  /** The same job as a scale model. See kit/scenes.js. */
  function model(cfg, a, step) {
    var z = size(a), g = garage(a), m = cfg.prices.materials[a.material] || {}, picked = !!cfg.projectTypes[a.ptype];
    if (step === 1 && picked) return { fn: "roof", d: { kind: "layers", pitch: n(a.pitch), material: a.material, ice: iceNeeded(a), bad: a.decking === "lots" ? 3 : a.decking === "few" ? 1 : 0, name: m.short || "Shingles" } };
    return { fn: "roof", d: { kind: "house", l: z.l, w: z.w, dims: !!z.known && a.measure !== "area", garage: g, stories: g ? 1 : n(a.stories) || 1, pitch: n(a.pitch) || 6, material: a.material || "architectural",
      skylights: step && !g ? n(a.skylights) : 0, chimneys: step && !g ? n(a.chimneys) : 0, gutters: !!a.gutters, guards: !!a.guards, ridgeVent: !!a.ridgeVent } };
  }

  // ---------- price ----------
  function price(cfg, a) {
    var P = cfg.prices, sq = squares(cfg, a), m = P.materials[a.material], items = [], base = sq * m.perSquare, L = a.layers === "unsure" ? 1 : n(a.layers), e = eave(a);
    items.push({ key: "roof", label: m.label, cost: base, detail: f(sq) + " squares with waste, installed over new underlayment" });
    items.push({ key: "tearoff", label: "Tear-off and disposal", cost: sq * (P.tearOffPerSquare + (L - 1) * P.extraLayerPerSquare), detail: L === 1 ? "1 layer" : L + " layers" });
    if (iceNeeded(a)) items.push({ key: "ice", label: "Ice barrier along the eaves", cost: e * P.iceBarrierPerFoot, detail: "About " + KE.fmtNum(e) + " ft" });
    var sheets = P.deckingSheets[a.decking]; items.push({ key: "decking", label: "Replace bad decking", cost: sheets * P.deckingSheet, detail: "Allows for " + sheets + " sheets" });
    items.push({ key: "pitch", label: "Steep roof", cost: base * KE.pct(P.pitchPct[a.pitch]), detail: "Extra safety gear and time at " + a.pitch + "/12" });
    if (!garage(a)) items.push({ key: "stories", label: "Height", cost: base * KE.pct(P.storyPct[a.stories]), detail: a.stories + " stories" });
    var ch = garage(a) ? 0 : n(a.chimneys), sk = garage(a) ? 0 : n(a.skylights);
    items.push({ key: "chimney", label: "Chimney flashing", cost: ch * P.chimneyFlashing, detail: ch + (ch === 1 ? " chimney" : " chimneys") });
    items.push({ key: "skylight", label: "New skylights", cost: sk * P.skylight, detail: sk + " replaced with the roof" });
    if (a.gutters) items.push({ key: "gutters", label: "New gutters and downspouts", cost: e * P.guttersPerFoot, detail: "About " + KE.fmtNum(e) + " ft" });
    if (a.guards) items.push({ key: "guards", label: "Gutter guards", cost: e * P.gutterGuardsPerFoot, detail: "About " + KE.fmtNum(e) + " ft" });
    if (a.ridgeVent) items.push({ key: "ridge", label: "Ridge vent", cost: size(a).l * P.ridgeVentPerFoot, detail: "About " + KE.fmtNum(size(a).l) + " ft" });
    return {
      items: items, size: "about " + KE.fmtNum(area(a)) + " sq ft of roof",
      notes: [
        iceNeeded(a) ? "Ohio's residential code calls for an ice barrier along the eaves of heated homes, so it's included." : "",
        a.decking === "unsure" ? "We allowed for a few sheets of decking. Nobody knows the real number until the old roof is off." : "",
        a.layers === "unsure" ? "We assumed one old layer. A second layer adds tear-off cost." : "",
        "Some cities require a permit for a new roof. We'll check yours."
      ]
    };
  }
  function seg(list) { return list.map(function (x) { return { value: x[0], label: x[1] }; }); }

  return {
    id: "roof", ref: "RF", title: "Roof cost estimator", heroTitle: "Price your new roof from the ground",
    heroSub: "No ladder and no salesperson. Enter the size of the house and see a price range in about 2 minutes.",
    phoneLabel: "Free roof inspection", whenLabel: "When do you need it done?",
    projectTypes: ["house", "garage"],
    needs: ["tearOffPerSquare", "extraLayerPerSquare", "iceBarrierPerFoot", "deckingSheet", "chimneyFlashing", "skylight", "guttersPerFoot", "gutterGuardsPerFoot", "ridgeVentPerFoot", "wastePct.simple", "wastePct.hip", "wastePct.complex", "deckingSheets.none", "deckingSheets.few", "deckingSheets.lots", "deckingSheets.unsure", "pitchPct.4", "pitchPct.6", "pitchPct.9", "pitchPct.12", "storyPct.1", "storyPct.2", "storyPct.3", "materials.architectural.perSquare", "materials.designer.perSquare", "materials.metal.perSquare"],
    steps: [
      { name: "Roof", title: "Which roof?", lead: "The drawing on this page follows your answers, so you can check it looks like yours.", fields: [
        { id: "ptype", type: "cards", label: "Building", cols: "grid-2", required: "Pick house or garage.", options: function (cfg) { return KE.entries(cfg.projectTypes).map(function (e) { return { value: e[0], label: e[1].label, desc: e[1].description }; }); } },
        { id: "measure", type: "seg", label: "How big is it?", value: "walls", options: [{ value: "walls", label: "Measure the walls" }, { value: "area", label: "I know the roof area" }] },
        { id: "walls", type: "nums", label: "Outside walls", hint: "Pace it off. We add the slope and overhang for you.", show: function (a) { return a.measure !== "area"; }, items: [{ id: "length", label: "Length", lead: "Building length", suffix: "ft", min: 8, max: 300, required: "Enter the length." }, { id: "width", label: "Width", lead: "Building width", suffix: "ft", min: 8, max: 200, required: "Enter the width." }], total: function (a) { return area(a) ? "About " + KE.fmtNum(area(a)) + " sq ft of roof" : ""; }, drawAfter: true },
        { id: "sqft", type: "nums", label: "Roof area", show: function (a) { return a.measure === "area"; }, items: [{ id: "roofSqft", label: "Roof area", lead: "Roof area", suffix: "sq ft", min: 100, max: 50000, required: "Enter the roof area." }], drawAfter: true },
        { id: "pitch", type: "cards", label: "How steep is it?", hint: "Match the outline to your gable end.", cols: "grid-2", value: "6", options: function () { return [["4", "Easy to walk on"], ["6", "Most homes"], ["9", "Hard to stand on"], ["12", "Rises as fast as it runs"]].map(function (x) { return { value: x[0], label: PITCH[x[0]], desc: x[1], icon: DW.photo("pitch-" + x[0], pitchIcon(Number(x[0]))) }; }); } },
        { id: "stories", type: "seg", label: "Stories", value: "1", show: function (a) { return !garage(a); }, options: seg([["1", "1"], ["2", "2"], ["3", "3"]]) }
      ] },
      { name: "Build", title: "What goes on it", lead: "These change the price most. Pick the closest. We'll confirm from the roof.", fields: [
        { id: "material", type: "cards", label: "Roofing", value: "architectural", cols: "grid-2", options: function (cfg) { return KE.entries(cfg.prices.materials).map(function (e) { return { value: e[0], label: e[1].label, desc: e[1].description, icon: DW.photo("roof-" + e[0], matIcon(e[0])) }; }); } },
        { id: "layers", type: "seg", label: "Old layers to tear off", value: "1", options: seg([["1", "1"], ["2", "2"], ["3", "3"], ["unsure", "Not sure"]]) },
        { id: "decking", type: "cards", label: "Any soft or sagging spots?", hint: "That usually means bad wood underneath.", value: "unsure", cols: "grid-2", options: seg([["none", "None"], ["few", "One or two"], ["lots", "Several"], ["unsure", "Not sure"]]) },
        { id: "shape", type: "cards", label: "Roof shape", value: "simple", options: [{ value: "simple", label: "Simple", desc: "Two slopes and a ridge, like the drawing" }, { value: "hip", label: "Hip", desc: "Slopes on all four sides" }, { value: "complex", label: "Lots going on", desc: "Dormers, valleys or several roof lines" }] }
      ] },
      { name: "Extras", title: "Extras and timing", lead: "Things that are cheapest to do while the roof is open.", fields: [
        { id: "chimneys", type: "seg", label: "Chimneys", value: "0", show: function (a) { return !garage(a); }, options: seg([["0", "0"], ["1", "1"], ["2", "2"]]) },
        { id: "skylights", type: "seg", label: "Skylights to replace", value: "0", show: function (a) { return !garage(a); }, options: seg([["0", "0"], ["1", "1"], ["2", "2"], ["3", "3"]]) },
        { id: "addons", type: "checks", label: "Add-ons", hint: "Optional", options: [{ value: "gutters", label: "New gutters and downspouts", desc: "Easiest to match while the edge is open" }, { value: "guards", label: "Gutter guards", desc: "Keeps leaves out" }, { value: "ridgeVent", label: "Ridge vent", desc: "Lets hot, damp attic air out at the peak" }] }
      ] }
    ],
    price: price, draw: draw, model: model, area: area, squares: squares,
    patterns: function () {
      return DW.pat("m-deck", 160, 68, '<rect width="160" height="68" fill="#c79f6c"/>' + DW.pebbles(31, 160, 68, 60, ["#b98f5c", "#d5b182", "#ad8450"], 2, 6) + '<path d="M0 0H160M0 34H160M80 0V34M30 34V68M150 34V68" stroke="#8d6a41" stroke-width="2.4"/>', ' patternTransform="skewX(-18.800)"') + DW.pat("m-siding", 40, 22, '<rect width="40" height="22" fill="#e9e6dd"/><path d="M0 21H40" stroke="#b9b4a6" stroke-width="2"/>');
    },
    cta: { title: "Want an exact price?", text: "We'll get on the roof, take photos, and give you a firm quote. Free, no obligation.", button: "Request my roof inspection" },
    factors: [["What's under the shingles", "Rotten decking only shows once the old roof is off."], ["Pitch and height", "Steep or tall roofs need more safety gear and time."], ["Shape", "Valleys, dormers and hips take more cutting and waste."], ["Layers", "Two old layers cost more to tear off than one."]],
    disclaimer: "Prices are based on what you entered and typical conditions in our area. Your final price is set after a free inspection, where we measure the roof and check the decking, flashing and ventilation. Material prices can change.",
    seo: {
      service: "Roof replacement", noun: "Roof", work: "Roofing",
      desc: "Enter the size, pitch and stories of your home and see a roof replacement price range",
      byStyle: { title: "Prices by material", col: "Material" },
      faq: function (area, p, cfg) {
        var ex = cfg.seo.examples[0];
        return [
          ["How much does a new roof cost in " + area + "?", ex.size + ": " + p(ex.answers) + " with architectural shingles, including tear-off. Size, pitch, stories, layers and decking change the price."],
          ["How much more is a metal roof?", "For the same house, standing seam metal is " + p(Object.assign({}, ex.answers, { material: "metal" })) + "."],
          ["What does a second layer of shingles add?", "Tearing off two layers instead of one brings the same roof to " + p(Object.assign({}, ex.answers, { layers: "2" })) + "."],
          ["What is an ice barrier?", "A waterproof sheet under the shingles at the eaves. It keeps water from backed-up ice from getting inside. Ohio's residential code calls for it on heated homes, so our house prices include it."],
          ["Is this a quote?", "No. These are ballpark ranges. The final price is set after a free inspection."]
        ];
      }
    }
  };
})();
