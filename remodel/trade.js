/* Remodel estimator: kitchens, bathrooms, basements, barns and shops, additions and golf simulators. The questions, how the price is worked out,
   and the flat floor plan. Every dollar amount comes from config.json. */
var TRADE = (function () {
  "use strict";
  var f = DW.f, n = KE.num, CAB = 16; // the longest stretch of cabinets we assume on one wall, in feet
  var TYPICAL = { kitchen: { l: 14, w: 12 }, bath: { l: 8, w: 5 }, basement: { l: 30, w: 24 }, barn: { l: 40, w: 30 }, addition: { l: 20, w: 16 }, golf: { l: 20, w: 16 } };
  function is(k) { return function (a) { return a.ptype === k; }; }
  var kitchen = is("kitchen"), bath = is("bath"), basement = is("basement"), golf = is("golf");
  // A simulator can go in a room they have, a new barn or a new addition, and each of those can have one added.
  function isBarn(a) { return a.ptype === "barn" || golf(a) && a.where === "barn"; }
  function isAdd(a) { return a.ptype === "addition" || golf(a) && a.where === "addition"; }
  function wet(a) { return kitchen(a) || bath(a); }
  function simOf(a) { return golf(a) ? a.sim : a.golf && (basement(a) || a.ptype === "barn" || a.ptype === "addition") ? a.simAdd : ""; }
  /** Room size in feet: what they typed, or a typical shape for the area they gave. */
  function size(a) {
    if (a.measure === "area" && n(a.sqft)) { var t0 = TYPICAL[a.ptype] || TYPICAL.kitchen, w = Math.sqrt(n(a.sqft) * t0.w / t0.l); return { l: n(a.sqft) / w, w: w, known: true }; }
    if (a.measure !== "area" && n(a.length) && n(a.width)) return { l: Math.max(n(a.length), n(a.width)), w: Math.min(n(a.length), n(a.width)), known: true };
    return TYPICAL[a.ptype] || TYPICAL.kitchen;
  }
  function area(a) { if (a.measure === "area") return n(a.sqft); var z = size(a); return z.known ? z.l * z.w : 0; }
  /** Feet of cabinets on the back wall and on each side wall. Sides start past the corner and leave a 3 ft walkway. */
  function runs(a) { var z = size(a), side = Math.max(2, Math.min(CAB, z.w - 5)); return { back: Math.min(CAB, z.l), left: a.shape === "one" ? 0 : side, right: a.shape === "u" ? side : 0 }; }
  function cabinetFeet(a) { var r = runs(a); return r.back + r.left + r.right; }
  // The fridge (3 ft) and range (2.5 ft) have no counter. Counters are 25 in deep.
  function counterFeet(a) { return Math.max(2, cabinetFeet(a) - 5.5); }
  function counterArea(a) { return counterFeet(a) * 2.1 + (a.island ? 5.2 * 3 : 0); }
  function islandFits(a) { var z = size(a); return z.w >= 12 && z.l >= 12; }
  function floorOf(a) { return kitchen(a) ? a.floorK : bath(a) ? a.floorB : golf(a) ? a.floorG : a.ptype === "barn" && a.inside !== "finished" ? (a.inside === "shell" ? a.base : "concrete") : a.floorS; }
  function floorName(cfg, a) { var k = floorOf(a); return k === "concrete" || k === "gravel" ? k + " floor" : cfg.prices.floors[k].label.toLowerCase() + (k === "turf" ? "" : " floor"); }

  // ---------- flat floor plan, for browsers that can't show 3D ----------
  var FLOOR = { lvp: "#c9ad8a", wood: "#a9794c", tile: "#d3d4cf", carpet: "#bdb4a9", turf: "#86a368", concrete: "#c6c5bf", gravel: "#a8a39a" }, BOX = { paint: "#f0eee8", stock: "#f7f6f2", semi: "#7f9189", custom: "#7a5236" }, TOP = { laminate: "#b9ab97", quartz: "#f6f5f2", granite: "#4b4a4a" };
  function plan(cfg, a) {
    var z = size(a), s = Math.min(480 / z.l, 320 / z.w), W = z.l * s, D = z.w * s, x0 = 300 - W / 2, y0 = 66, b = '<rect x="-1500" y="-1500" width="3600" height="3600" fill="#e7e5e1"/>';
    var r = function (x, y, w, h, c, e) { return '<rect x="' + f(x0 + x * s) + '" y="' + f(y0 + y * s) + '" width="' + f(w * s) + '" height="' + f(h * s) + '" fill="' + c + '" stroke="' + (e || "#4a4645") + '" stroke-width="1.6"/>'; };
    var o = function (x, y, rx, ry, c) { return '<ellipse cx="' + f(x0 + x * s) + '" cy="' + f(y0 + y * s) + '" rx="' + f(rx * s) + '" ry="' + f(ry * s) + '" fill="' + c + '" stroke="#4a4645" stroke-width="1.6"/>'; };
    b += r(0, 0, z.l, z.w, FLOOR[floorOf(a)] || "#d3d4cf");
    if (kitchen(a)) {
      var R = runs(a), c = TOP[a.counters];
      b += r(0, 0, R.back, 2.1, c); if (R.left) b += r(0, 2.1, 2.1, R.left, c); if (R.right) b += r(z.l - 2.1, 2.1, 2.1, R.right, c);
      b += r(R.back / 2 - 1.2, .35, 2.4, 1.3, "#cfd6d9") + r(R.back - (R.right ? 5.2 : 3), 0, 3, 2.4, "#aab1b5") + (R.left > 3 ? r(0, 2.1 + R.left / 2 - 1.25, 2.1, 2.5, "#33383b") : r(1, 0, 2.5, 2.1, "#33383b"));
      if (a.island && islandFits(a)) b += r(z.l / 2 - 2.6, z.w / 2 + .4, 5.2, 2.6, c);
    } else if (bath(a)) {
      var x = 0, d = Math.min(5, z.w);
      if (a.wet === "tub" || a.wet === "both") { b += r(0, 0, 2.6, d, "#fff") + o(1.3, d / 2, .95, d / 2 - .4, "#eef3f4"); x = 2.7; }
      if (a.wet === "walkin") { b += r(0, 0, 3, d, "#c4d3d8"); x = 3.1; }
      if (a.wet === "both" && z.l >= 10) b += r(z.l - 3, z.w - 3, 3, 3, "#c4d3d8");
      b += r(x + .5, 0, 1.6, .7, "#fff") + o(x + 1.3, 1.4, .65, .85, "#fff");
      var v = Math.max(1.5, Math.min(a.vanity === "double" ? 5 : 3, z.l - x - 2.8)); b += r(z.l - v, 0, v, 1.8, "#f6f5f2") + o(z.l - v / (a.vanity === "double" ? 4 : 2), .9, .55, .4, "#dfe6e8") + (a.vanity === "double" ? o(z.l - v * .75, .9, .55, .4, "#dfe6e8") : "");
    } else if (golf(a) || isBarn(a)) {
      var q = Math.min(13, z.l - 1);
      if (isBarn(a)) for (var i = 0, nd = Math.min(n(a.doors), Math.floor((z.l - 3) / 11.5)); i < nd; i++) b += r(1 + i * 11.4, z.w - .5, 10, .5, "#fff");
      if (simOf(a)) b += r(z.l - q - .5, 0, q, .7, "#2b2f31") + r(z.l - q / 2 - 3, Math.min(10, z.w - 6), 5, 4.5, "#557a3f") + o(z.l - q / 2 - .5, Math.min(10, z.w - 6) + 2.2, .3, .3, "#fff");
      if (a.lift && !golf(a)) b += r(2, z.w * .35, 9, 1, "#c9a227") + r(2, z.w * .35 + 5, 9, 1, "#c9a227"); if (a.use === "shop" && !golf(a)) b += r(0, 2, 2.4, Math.min(12, z.w - 4), "#b98a5a");
    } else {
      b += r(z.l * .55, z.w * .62, 7, 3, "#8f979b") + r(z.l * .55 + 1, z.w * .62 - 4, 5, 2.4, "#a9794c");
      if (a.addBath) b += r(0, 0, 8, 6, "#d3d4cf") + r(0, 0, 2.6, 5, "#fff"); if (a.bedroom) b += r(z.l - 12, 0, 12, Math.min(11, z.w * .6), "#bdb4a9") + r(z.l - 8, .5, 5, 6.6, "#f6f5f2"); if (a.bar) b += r(0, z.w - 9, 2.1, 7, "#7a5236");
    }
    b += '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(D) + '" fill="none" stroke="#2b2728" stroke-width="9"/>';
    if (z.known && a.measure !== "area") b += DW.dim(x0, y0 - 22, x0 + W, y0 - 22, f(z.l) + " ft") + DW.dim(x0 + W + 24, y0, x0 + W + 24, y0 + D, f(z.w) + " ft");
    return DW.svg(b, 600, Math.max(300, Math.round(D + 100)), 0);
  }

  function draw(cfg, a) {
    var t = cfg.projectTypes[a.ptype], P = cfg.prices, sq = area(a);
    if (!t) return { svg: plan(cfg, { ptype: "kitchen", shape: "l", counters: "quartz", floorK: "lvp", cabinets: "semi" }), title: "Your home", text: "Pick a room or a building and it opens up here." };
    var on = extras(a).filter(function (o) { return a[o.value]; }).length, bits = [];
    if (kitchen(a)) bits.push(P.cabinets[a.cabinets].label.toLowerCase() === "paint what i have" ? "painted cabinets" : P.cabinets[a.cabinets].label.toLowerCase() + " cabinets", P.counters[a.counters].label.toLowerCase() + " counters");
    if (bath(a)) bits.push(WET[a.wet][0].toLowerCase(), a.vanity + " vanity");
    if (isBarn(a)) bits.push(INSIDE[a.inside][0].toLowerCase()); if (simOf(a)) bits.push(P.golf.packages[simOf(a)].label.toLowerCase() + " simulator");
    bits.push(floorName(cfg, a), on ? on + (on === 1 ? " extra" : " extras") : "");
    return { svg: plan(cfg, a), facts: facts(cfg, a), title: t.label, text: bits.filter(Boolean).join(", ").replace(/^./, function (c) { return c.toUpperCase(); }) };
  }
  /** The room in numbers, the way a home listing shows beds and baths. */
  function facts(cfg, a) {
    var sq = area(a), out = [];
    if (!sq) return out;
    out.push([KE.fmtNum(sq), "sq ft"]);
    if (kitchen(a)) out.push([KE.fmtNum(cabinetFeet(a)), "ft of cabinets"], [KE.fmtNum(counterArea(a)), "sq ft of counter"]);
    if (bath(a)) out.push([a.vanity === "double" ? "2" : "1", a.vanity === "double" ? "sinks" : "sink"], [{ none: "0", both: "2" }[a.wet] || "1", { none: "tub or shower", tub: "tub", walkin: "shower", both: "tub and shower" }[a.wet]]);
    if (basement(a)) out.push([a.bedroom ? "1" : "0", a.bedroom ? "bed" : "beds"], [a.addBath ? "1" : "0", a.addBath ? "bath" : "baths"]);
    if (isBarn(a)) out.push([a.barnH, "ft walls"], [n(a.doors) ? a.doors : "0", a.doors === "1" ? "overhead door" : "overhead doors"]);
    if (isAdd(a)) out.push([a.ceilA, "ft ceiling"]);
    return out;
  }
  /** The same room as a scale model. See kit/rooms.js. */
  function model(cfg, a, step) {
    if (!a.ptype) return { fn: "home", from: "rooms", d: {} };
    var z = size(a), k = a.ptype, d = { kind: k, view: step ? "in" : "over", l: z.l, w: z.w, dims: !!z.known && a.measure !== "area", floor: floorOf(a) || "lvp" };
    if (k === "kitchen") Object.assign(d, runs(a), { shape: a.shape || "l", cabinets: a.cabinets || "semi", counters: a.counters || "quartz", splash: !!a.backsplash, island: !!a.island && islandFits(a), lights: !!a.lighting });
    if (k === "bath") Object.assign(d, { wet: a.wet, vanity: a.vanity, niche: !!a.niche, bars: !!a.grabBars });
    if (k === "basement") Object.assign(d, { ceiling: a.ceiling, bath: !!a.addBath, bedroom: !!a.bedroom, bar: !!a.bar });
    if (k === "basement") d.golf = simOf(a);
    if (k === "barn" || k === "addition" || k === "golf") {
      // The screen goes on a short wall when the room isn't wide enough to hit across it
      if (golf(a) && z.w < 18) { d.l = z.w; d.w = z.l; }
      Object.assign(d, { where: isBarn(a) ? "barn" : isAdd(a) ? "addition" : "room", h: isBarn(a) ? n(a.barnH) : isAdd(a) ? n(a.ceilA) : { low: 8.4, mid: 9.5, high: 10.5 }[a.ceilR], use: golf(a) ? "hang" : a.use, inside: a.inside, doors: n(a.doors), porch: !!a.porch && !golf(a), lift: !!a.lift && !golf(a), golf: simOf(a), bath: !!a.addBath && !golf(a), bar: !!a.bar });
      return { fn: "build", from: "builds", d: d };
    }
    return { fn: "room", from: "rooms", d: d };
  }

  /** Tapping the picture: pick a room in the house, then change what you touch to the next choice. */
  function pick(cfg, a, k) {
    if (!a.ptype) return ["ptype", k];
    var id = { cabinets: "cabinets", counters: "counters", wet: "wet", vanity: "vanity", floor: kitchen(a) ? "floorK" : bath(a) ? "floorB" : golf(a) ? "floorG" : a.ptype === "barn" && a.inside === "shell" ? "base" : "floorS", sim: golf(a) ? "sim" : "simAdd", doors: "doors" }[k], list = null;
    steps.forEach(function (s) { s.fields.forEach(function (q) { if (q.id === id && (!q.show || q.show(a))) list = KE.options(q, cfg, a); }); });
    if (!list) return null;
    var at = list.map(function (o) { return o.value; }).indexOf(a[id]);
    return [id, list[(at + 1) % list.length].value];
  }

  // ---------- price ----------
  var WET = { none: ["No tub or shower", "A half bath"], tub: ["Tub and shower", "New tub with tile around it"], walkin: ["Walk-in shower", "Tile with a glass panel"], both: ["Tub and separate shower", "Needs a bigger room"] };
  var INSIDE = { shell: ["Bare shell", "Walls, roof and floor"], insulated: ["Insulated", "Wall liner, lights and heat"], finished: ["Finished", "Drywall, heating and cooling"] };
  var WHERE = { room: ["A room I have", "Garage, basement or spare room"], barn: ["A new barn", "Tall and wide, away from the house"], addition: ["A new addition", "Built onto the house"] };
  var USE = { store: ["Storage", "Trucks, mowers and gear"], shop: ["Workshop", "Benches, tools and power"], hang: ["Hangout", "TV, seating and games"] };
  function golfNotes(cfg, a, add, notes) {
    var k = simOf(a); if (!k) return; var p = cfg.prices.golf.packages[k], z = size(a), tall = isBarn(a) ? n(a.barnH) : isAdd(a) ? n(a.ceilA) : basement(a) ? 0 : { low: 8, mid: 9, high: 10 }[a.ceilR];
    add("sim", p.label + " golf simulator", p.cost, p.description);
    if (a.ptype === "barn" && a.inside === "shell") notes.push("A simulator's electronics need a dry, heated space. We'd suggest at least the insulated interior.");
    if (!tall) notes.push("A full swing usually needs a ceiling 9 to 10 ft high, and many basements are lower. We'll have you swing a club at the visit before you buy anything.");
    else if (tall < 9) notes.push("Under 9 ft, most people can't swing a driver. We'll have you swing a club at the visit before you buy anything.");
    else if (tall < 10) notes.push("A 9 ft ceiling works for many golfers, but 10 ft is safer if you're tall. We'll check your swing at the visit.");
    if (z.w < 12 || z.l < 16) notes.push("This room is tight for a simulator. Most need about 15 ft of width and 18 ft of depth.");
    else if (z.w < 15) notes.push("At this width, the setup may only suit right-handed or left-handed players, not both. About 15 ft fits both.");
  }
  /** Barns, additions and simulator rooms: the building, then what goes in it. */
  function priceBuild(cfg, a, sq, sf, add, notes) {
    var P = cfg.prices, B = P.barn, A = P.addition, G = P.golf, fl = P.floors[floorOf(a)], own = !golf(a);
    if (isBarn(a)) {
      var slab = !(own && a.inside === "shell" && a.base === "gravel"), d = n(a.doors);
      add("shell", "Barn shell", sq * (B.shellPerSqFt + Math.max(0, n(a.barnH) - 10) * B.tallerPerSqFt), a.barnH + " ft walls, metal roof and siding, entry door and windows");
      add("slab", slab ? "Concrete floor" : "Gravel floor", sq * (slab ? B.concretePerSqFt : B.gravelPerSqFt), sf);
      if (d) add("doors", d === 1 ? "Overhead door" : d + " overhead doors", d * B.overheadDoor, "With opener");
      if (a.inside === "insulated") add("inside", "Insulation, liner, lights and heat", sq * B.insulatePerSqFt, sf);
      if (a.inside === "finished") add("inside", "Drywall, power, heating and cooling", sq * B.finishPerSqFt, sf);
      notes.push("Assumes a fairly level site. Grading, a driveway, and running power or water out to the building are priced after we see it.");
    } else if (isAdd(a)) {
      add("shell", "Foundation, walls, roof and windows", sq * (A.shellPerSqFt + Math.max(0, n(a.ceilA) - 8) * A.tallerPerSqFt), a.ceilA + " ft ceiling");
      add("inside", "Insulation, drywall, power and paint", sq * A.insidePerSqFt, sf);
      add("tie", "Open up and tie into the house", A.tieIn, "New doorway, roof and siding joined in");
      add("air", "Heating and cooling", A.heatCool);
    } else add("prep", "Room prep", sq * G.prepPerSqFt, "Power, lighting and dark paint");
    if (fl) add("floor", fl.label + (floorOf(a) === "turf" ? "" : " floor"), sq * fl.perSqFt, sf);
    if (own && a.ptype === "barn") {
      if (a.shopPower) add("power", "Shop power", B.shopPower, "100-amp panel and 240-volt outlets");
      if (a.lift) { add("lift", "Car lift", B.lift, "Two-post, installed on a thicker pad"); if (n(a.barnH) < 12) notes.push("A two-post lift usually needs about 12 ft of height. Taller walls would let you stand under a truck."); if (!slab) notes.push("A car lift has to be bolted to concrete, so its price covers a pad under it. A full concrete floor may be the better buy."); }
      if (a.porch) add("porch", "Covered porch", Math.max(size(a).l, 8) * 8 * B.porchPerSqFt, "8 ft deep along the front");
      if (a.addBath) { add("bath", "Bathroom", B.bath, "Shower, vanity and toilet"); notes.push("A bathroom in a barn needs water, and a sewer or septic hookup. We'll price those lines after we see the site."); }
    }
    if (own && a.ptype === "addition" && a.addBath) add("bath", "Add a bathroom", A.bath, "Shower, vanity and toilet");
    if (a.bar && a.ptype !== "barn") add("bar", "Wet bar", G.bar, "Cabinets, counter and sink");
    golfNotes(cfg, a, add, notes);
    if (isBarn(a) || isAdd(a)) notes.push("New buildings and additions have to meet zoning rules on height and distance from the lot lines. We'll check before we draw plans.");
  }
  function price(cfg, a) {
    var P = cfg.prices, sq = area(a), items = [], notes = [], add = function (key, label, cost, detail) { items.push({ key: key, label: label, cost: cost, detail: detail || "" }); }, sf = KE.fmtNum(sq) + " sq ft", fl = P.floors[floorOf(a)], Q = P[a.ptype];
    if (isBarn(a) || isAdd(a) || golf(a)) priceBuild(cfg, a, sq, sf, add, notes);
    else {
    if (!basement(a)) add("demo", "Tear-out and disposal", sq * Q.demoPerSqFt, sf);
    if (kitchen(a)) {
      var ft = cabinetFeet(a), cf = counterArea(a), c = P.cabinets[a.cabinets], t = P.counters[a.counters];
      add("cabinets", a.cabinets === "paint" ? "Paint cabinets, new hardware" : c.label + " cabinets", ft * c.perFoot, "About " + KE.fmtNum(ft) + " ft of wall");
      add("counters", t.label + " counters", cf * t.perSqFt, "About " + KE.fmtNum(cf) + " sq ft");
      if (a.island) add("island", "Island", Q.island, "Cabinets, power and trim");
      if (a.backsplash) add("backsplash", "Tile backsplash", counterFeet(a) * 1.5 * P.backsplashPerSqFt, "Counter to wall cabinets");
      add("appliances", "Appliances", P.appliances[a.appliances], a.appliances === "pro" ? "Allowance for a pro-style set" : "Allowance for fridge, range, dishwasher and hood");
      add("plumbing", "Sink, faucet and hookups", Q.plumbing);
      if (a.wallRemoval) add("wall", "Take out a wall", Q.wallRemoval, "Allows for a support beam");
      if (a.lighting) add("lighting", "Under-cabinet and recessed lights", Q.lighting);
      if (a.wallRemoval) notes.push("If the wall holds up the floor above, an engineer sizes the beam. We'll check that at the visit.");
      if (a.island && !islandFits(a)) notes.push("An island usually needs a room about 12 ft wide, so there's space to walk around it. We priced it, but we'll measure first.");
    } else if (bath(a)) {
      add("wet", WET[a.wet][0], Q.wet[a.wet], WET[a.wet][1]);
      add("vanity", a.vanity === "double" ? "Double vanity" : "Single vanity", Q.vanity[a.vanity], "With top, sink and faucet");
      add("toilet", "New toilet", Q.toilet);
      add("plumbing", "Plumbing hookups", Q.plumbing);
      if (a.heated) add("heated", "Heated floor", sq * Q.heatedFloorPerSqFt, sf);
      if (a.niche && a.wet !== "none") add("niche", "Built-in shower shelf", Q.niche);
      if (a.grabBars) add("bars", "Grab bars", Q.grabBars, "Anchored to blocking in the wall");
      if (a.vanity === "double" && size(a).l < 8) notes.push("Two sinks usually need a room about 8 ft long. We'll measure to see what fits.");
      if (a.wet === "both" && size(a).l < 10) notes.push("A tub and a separate shower usually need a room about 10 ft long. We'll measure to see what fits.");
    } else {
      add("frame", "Walls, insulation, power and paint", sq * Q.framePerSqFt, sf);
      add("ceiling", { drywall: "Drywall ceiling", drop: "Drop ceiling", open: "Painted open ceiling" }[a.ceiling], sq * Q[a.ceiling + "CeilingPerSqFt"], sf);
      if (a.addBath) add("bath", "Add a bathroom", Q.bath, "Shower, vanity and toilet");
      if (a.bedroom) { add("bedroom", "Bedroom", Q.bedroom, "Walls, door and closet"); add("egress", "Escape window", Q.egress, "Larger window and well"); notes.push("Ohio's residential code calls for an escape window in a basement bedroom, so it's included."); }
      if (a.bar) add("bar", "Wet bar", Q.bar, "Cabinets, counter and sink");
      if ((a.addBath || a.bedroom) && (size(a).l < 17 || size(a).w < 12)) notes.push("Extra rooms may be a tight fit in this space. We'll measure and show you what works.");
      golfNotes(cfg, a, add, notes);
      notes.push("Any water getting in has to be fixed first. That isn't in this price.");
    }
    add("floor", fl.label + " floor", sq * fl.perSqFt, sf);
    if (!basement(a)) add("room", bath(a) ? "Walls, paint, fan and lighting" : "Walls, paint, outlets and lighting", sq * Q.roomPerSqFt, sf);
    }
    if (wet(a) && a.moving === "moves") add("moving", "Move plumbing", Q.movePlumbing, "New drain and water lines");
    var old = isBarn(a) ? "no" : a.older;
    if (old === "yes") add("lead", "Lead-safe work", P.leadSafe, "Containment and cleanup");
    if (wet(a) && a.moving === "unsure") notes.push("We priced it with the plumbing staying where it is. Moving a sink, toilet or shower adds cost.");
    if (old === "yes") notes.push("Homes built before 1978 may have lead paint. Federal rules call for a certified crew when old paint is disturbed.");
    if (old === "unsure") notes.push("If your home was built before 1978, lead-safe work may add to the price.");
    notes.push("Work on plumbing, wiring or walls usually needs a permit. We'll check what your city asks for.");
    return { items: items, size: "about " + sf, notes: notes };
  }

  // ---------- questions ----------
  function seg(list) { return list.map(function (x) { return { value: x[0], label: x[1] }; }); }
  function swatch(c) { return '<svg viewBox="0 0 82 76" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="82" height="76" fill="' + (c || "#d8d5d0") + '"/></svg>'; }
  function pics(kind, src, colors) { return KE.entries(src).map(function (e) { return { value: e[0], label: e[1].label, desc: e[1].description, icon: DW.photo("room-" + kind + "-" + e[0], swatch(colors && colors[e[0]])) }; }); }
  function shots(kind, m) { return Object.keys(m).map(function (k) { return { value: k, label: m[k][0], desc: m[k][1], icon: DW.photo("room-" + kind + "-" + k, swatch()) }; }); }
  var GOLF = { value: "golf", label: "Golf simulator", desc: "Screen, mat and launch monitor" };
  function floors(keys) { return function (cfg) { return pics("floor", cfg.prices.floors, FLOOR).filter(function (o) { return keys.indexOf(o.value) > -1; }); }; }
  function extras(a) {
    return kitchen(a) ? [{ value: "backsplash", label: "Tile backsplash", desc: "Between the counter and wall cabinets" }, { value: "island", label: "Island", desc: "More counter and storage, with room for stools" }, { value: "wallRemoval", label: "Take out a wall", desc: "Open the kitchen to the next room" }, { value: "lighting", label: "Better lighting", desc: "Under the cabinets and in the ceiling" }]
      : bath(a) ? [{ value: "heated", label: "Heated floor", desc: "Easiest to add while the floor is up" }, { value: "niche", label: "Built-in shower shelf", desc: "A tiled spot for soap and shampoo" }, { value: "grabBars", label: "Grab bars", desc: "Fixed to solid blocking in the wall" }]
      : golf(a) ? [{ value: "bar", label: "Wet bar", desc: "Cabinets, counter and a small sink" }]
      : a.ptype === "barn" ? [{ value: "shopPower", label: "Shop power", desc: "100-amp panel and 240-volt outlets for tools or a welder" }, { value: "lift", label: "Car lift", desc: "Two-post. Works best with 12 ft walls or taller" }, GOLF, { value: "porch", label: "Covered porch", desc: "8 ft deep along the front" }, { value: "addBath", label: "Bathroom", desc: "Shower, vanity and toilet" }]
      : a.ptype === "addition" ? [{ value: "addBath", label: "Bathroom", desc: "Shower, vanity and toilet" }, { value: "bar", label: "Wet bar", desc: "Cabinets, counter and a small sink" }, GOLF]
      : [{ value: "addBath", label: "Bathroom", desc: "Shower, vanity and toilet" }, { value: "bedroom", label: "Bedroom", desc: "Includes the escape window it needs" }, { value: "bar", label: "Wet bar", desc: "Cabinets, counter and a small sink" }, GOLF];
  }
  var NEEDS = ["leadSafe", "backsplashPerSqFt", "appliances.keep", "appliances.standard", "appliances.pro"];
  [["kitchen", "demoPerSqFt roomPerSqFt plumbing movePlumbing island wallRemoval lighting"], ["bath", "demoPerSqFt roomPerSqFt plumbing toilet movePlumbing heatedFloorPerSqFt niche grabBars wet.none wet.tub wet.walkin wet.both vanity.single vanity.double"], ["basement", "framePerSqFt drywallCeilingPerSqFt dropCeilingPerSqFt openCeilingPerSqFt bath bedroom egress bar"],
    ["cabinets", "paint.perFoot stock.perFoot semi.perFoot custom.perFoot"], ["counters", "laminate.perSqFt quartz.perSqFt granite.perSqFt"], ["barn", "shellPerSqFt tallerPerSqFt concretePerSqFt gravelPerSqFt insulatePerSqFt finishPerSqFt overheadDoor shopPower lift porchPerSqFt bath"], ["addition", "shellPerSqFt tallerPerSqFt insidePerSqFt tieIn heatCool bath"], ["golf", "prepPerSqFt bar packages.basic.cost packages.mid.cost packages.premium.cost"], ["floors", "lvp.perSqFt tile.perSqFt wood.perSqFt carpet.perSqFt turf.perSqFt"]].forEach(function (g) { g[1].split(" ").forEach(function (k) { NEEDS.push(g[0] + "." + k); }); });

  var steps = [
    { name: "Project", title: "What are you building?", lead: "Tap a room in the house, or pick a project here. The picture then follows your answers.", fields: [
      { id: "ptype", type: "cards", label: "Project", cols: "grid-3", required: "Pick a project.", options: function (cfg) { return pics("type", cfg.projectTypes); } },
      { id: "where", type: "cards", label: "Where does it go?", cols: "grid-3", value: "room", show: golf, options: shots("where", WHERE) },
      { id: "use", type: "cards", label: "What's it for?", cols: "grid-3", value: "store", show: is("barn"), options: shots("use", USE) },
      { id: "measure", type: "seg", label: "How big is it?", value: "walls", options: [{ value: "walls", label: "Length and width" }, { value: "area", label: "I know the square feet" }] },
      { id: "walls", type: "nums", label: "Size", hint: "Length and width. Close is fine.", show: function (a) { return a.measure !== "area"; }, items: [{ id: "length", label: "Length", lead: "Room length", suffix: "ft", min: 4, max: 100, required: "Enter the length." }, { id: "width", label: "Width", lead: "Room width", suffix: "ft", min: 4, max: 100, required: "Enter the width." }], total: function (a) { return area(a) ? "About " + KE.fmtNum(area(a)) + " sq ft" : ""; }, drawAfter: true },
      { id: "area", type: "nums", label: "Size", show: function (a) { return a.measure === "area"; }, items: [{ id: "sqft", label: "Floor area", lead: "Floor area", suffix: "sq ft", min: 16, max: 6000, required: "Enter the square feet." }], drawAfter: true },
      { id: "barnH", type: "seg", label: "How tall are the walls?", value: "12", show: isBarn, options: seg([["10", "10 ft"], ["12", "12 ft"], ["14", "14 ft"]]) },
      { id: "ceilA", type: "seg", label: "How tall is the ceiling?", value: "9", show: isAdd, options: function (cfg, a) { return seg((golf(a) ? ["9", "10"] : ["8", "9", "10"]).map(function (h) { return [h, h + " ft"]; })); } },
      { id: "ceilR", type: "seg", label: "How tall is the ceiling?", value: "mid", show: function (a) { return golf(a) && a.where === "room"; }, options: seg([["low", "Under 9 ft"], ["mid", "9 to 10 ft"], ["high", "Over 10 ft"]]) },
      { id: "shape", type: "cards", label: "Where are the cabinets?", cols: "grid-3", value: "l", show: kitchen, options: function () { return [["one", "One wall", "Everything in a line"], ["l", "L shape", "Two walls and a corner"], ["u", "U shape", "Three sides"]].map(function (x) { return { value: x[0], label: x[1], desc: x[2], icon: DW.photo("room-shape-" + x[0], swatch()) }; }); } },
      { id: "wet", type: "cards", label: "Tub or shower?", value: "tub", cols: "grid-2", show: bath, options: function () { return ["tub", "walkin", "both", "none"].map(function (k) { return { value: k, label: WET[k][0], desc: WET[k][1], icon: DW.photo("room-wet-" + k, swatch()) }; }); } }
    ] },
    { name: "Finishes", title: "What goes in it", lead: "Pick the closest, or tap things in the picture to change them.", fields: [
      { id: "sim", type: "cards", label: "Simulator", cols: "grid-3", value: "mid", show: golf, options: function (cfg) { return pics("sim", cfg.prices.golf.packages); } },
      { id: "inside", type: "cards", label: "Inside", cols: "grid-3", value: "shell", show: isBarn, options: function (cfg, a) { return shots("inside", INSIDE).filter(function (o) { return !golf(a) || o.value !== "shell"; }); } },
      { id: "base", type: "seg", label: "Floor", value: "concrete", show: function (a) { return a.ptype === "barn" && a.inside === "shell"; }, options: seg([["concrete", "Concrete"], ["gravel", "Gravel"]]) },
      { id: "doors", type: "seg", label: "Overhead doors", value: "1", show: isBarn, options: seg([["0", "None"], ["1", "One"], ["2", "Two"], ["3", "Three"]]) },
      { id: "cabinets", type: "cards", label: "Cabinets", value: "semi", cols: "grid-2", show: kitchen, options: function (cfg) { return pics("cab", cfg.prices.cabinets, BOX); } },
      { id: "counters", type: "cards", label: "Counters", cols: "grid-3", value: "quartz", show: kitchen, options: function (cfg) { return pics("top", cfg.prices.counters, TOP); } },
      { id: "appliances", type: "seg", label: "Appliances", value: "standard", show: kitchen, options: seg([["keep", "Keep mine"], ["standard", "New"], ["pro", "Pro-style"]]) },
      { id: "vanity", type: "seg", label: "Vanity", value: "single", show: bath, options: seg([["single", "One sink"], ["double", "Two sinks"]]) },
      { id: "ceiling", type: "cards", label: "Ceiling", value: "drywall", show: basement, options: [{ value: "drywall", label: "Drywall", desc: "Smooth, like upstairs" }, { value: "drop", label: "Drop ceiling", desc: "Panels lift out to reach pipes" }, { value: "open", label: "Painted open", desc: "Pipes and beams stay in view" }] },
      { id: "floorK", type: "cards", label: "Floor", cols: "grid-3", value: "lvp", show: kitchen, options: floors(["lvp", "tile", "wood"]) },
      { id: "floorB", type: "cards", label: "Floor", value: "tile", cols: "grid-2", show: bath, options: floors(["lvp", "tile"]) },
      { id: "floorS", type: "cards", label: "Floor", cols: "grid-3", value: "lvp", show: function (a) { return basement(a) || a.ptype === "addition" || a.ptype === "barn" && a.inside === "finished"; }, options: floors(["lvp", "carpet", "tile"]) },
      { id: "floorG", type: "cards", label: "Floor", cols: "grid-3", value: "turf", show: golf, options: floors(["turf", "lvp", "carpet"]) }
    ] },
    { name: "Extras", title: "Extras and timing", lead: "Add what you want. The drawing keeps up.", fields: [
      { id: "addons", type: "checks", label: "Add-ons", hint: "Optional", options: function (cfg, a) { return extras(a); } },
      { id: "simAdd", type: "cards", label: "Which simulator?", cols: "grid-3", value: "mid", show: function (a) { return !golf(a) && !!simOf(a); }, options: function (cfg) { return pics("sim", cfg.prices.golf.packages); } },
      { id: "moving", type: "seg", label: "Is the plumbing moving?", hint: "Sink, toilet, tub or shower", value: "stays", show: wet, options: seg([["stays", "No"], ["moves", "Yes"], ["unsure", "Not sure"]]) },
      { id: "older", type: "seg", label: "Was your home built before 1978?", value: "unsure", show: function (a) { return !isBarn(a); }, options: seg([["no", "No"], ["yes", "Yes"], ["unsure", "Not sure"]]) }
    ] }
  ];

  return {
    id: "remodel", ref: "RM", title: "Remodel cost estimator", heroTitle: "See your new space, and what it costs",
    heroSub: "Kitchen, bathroom, basement, barn, shop, addition or golf simulator. Pick what goes in it and get a price range in about 2 minutes.",
    phoneLabel: "Free in-home visit", whenLabel: "When do you want to start?",
    projectTypes: ["kitchen", "bath", "basement", "barn", "addition", "golf"], needs: NEEDS,
    steps: steps,
    price: price, draw: draw, model: model, pick: pick, area: area, runs: runs, cabinetFeet: cabinetFeet, counterFeet: counterFeet,
    cta: { title: "Want an exact price?", text: "We'll come see the space, measure it, and go over choices with you. Then you get a firm quote. Free, no obligation.", button: "Request my in-home visit" },
    factors: [["What's behind the walls", "Old wiring, bad plumbing or water damage only shows once the room is open."], ["Finishes", "Cabinets, counters and tile come in a wide range of prices."], ["Moving things", "Keeping the sink, toilet and shower where they are saves the most."], ["Age of the home", "Older homes can need lead-safe work and updates to meet today's code."]],
    disclaimer: "Prices are based on what you entered and typical conditions in our area. Your final price is set after a free visit, where we measure the space, check the plumbing, wiring or site, and confirm your choices. Material prices can change.",
    seo: {
      service: "Home remodeling", noun: "Remodel", work: "Remodeling",
      desc: "Pick a kitchen, bathroom, basement, barn, shop, addition or golf simulator, choose the finishes and see a remodel price range",
      byStyle: { title: "Same kitchen, different finishes", col: "Finishes" },
      faq: function (area, p, cfg) {
        var x = cfg.seo.examples, k = x[0].answers;
        return [
          ["How much does a kitchen remodel cost in " + area + "?", x[0].size + ": " + p(k) + ", including new standard appliances. Cabinets, counters and size change the price most."],
          ["How much does a bathroom remodel cost?", x[2].size + ": " + p(x[2].answers) + ". " + x[3].size + ": " + p(x[3].answers) + "."],
          ["How much does it cost to finish a basement?", x[4].size + ": " + p(x[4].answers) + ". Adding a bedroom and a bathroom brings the same space to " + p(x[5].answers) + "."],
          ["How much does a pole barn or shop cost?", x[6].size + ": " + p(x[6].answers) + ". " + x[7].size + ": " + p(x[7].answers) + "."],
          ["How much does a home addition cost?", x[8].size + ": " + p(x[8].answers) + "."],
          ["How much does a home golf simulator cost?", x[9].size + ": " + p(x[9].answers) + ". Putting it in a new barn, " + x[10].size.toLowerCase() + ": " + p(x[10].answers) + "."],
          ["How big does a golf simulator room need to be?", "About 15 ft wide, 18 ft deep and 10 ft high suits most players. Nine feet of height works for many golfers. We check your swing at the visit."],
          ["What does moving the sink or plumbing add?", "Moving the plumbing takes the same " + k.length + " x " + k.width + " ft kitchen to " + p(Object.assign({}, k, { moving: "moves" })) + "."],
          ["Does a basement bedroom need a window?", "Yes. Ohio's residential code calls for an escape window or door in a basement bedroom, so our bedroom price includes one."],
          ["Is this a quote?", "No. These are ballpark ranges. The final price is set after a free visit."]
        ];
      }
    }
  };
})();
