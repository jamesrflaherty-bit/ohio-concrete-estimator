/* Septic service estimator: the questions, how the price is worked out, and the drawing.
   Every dollar amount comes from config.json. */
var TRADE = (function () {
  "use strict";
  var f = DW.f, n = KE.num;
  var GAL = { "1000": "1,000 gal", "1500": "1,500 gal", "2000": "2,000 gal" };
  function gallons(a) { return a.tank === "unsure" ? { small: "1000", mid: "1500", large: "2000" }[a.bedrooms] : a.tank; }
  function pumps(a) { return a.ptype !== "inspect"; }
  function inspects(a) { return a.ptype !== "pump"; }
  function digs(a) { return a.lids === "buried" || a.lids === "lost"; }
  var FILL = { recent: .1, mid: .24, old: .42, never: .55 };

  /** The yard cut open: house, tank, lids and the field, with the tank as full as their answers suggest. */
  function yard(cfg, a, step) {
    var picked = !!a.ptype, g = 92, gal = gallons(a) || "1000", tw = { "1000": 150, "1500": 186, "2000": 222 }[gal], tx = 170, th = 118;
    var deep = digs(a) ? { shallow: 34, mid: 52, deep: 80 }[a.depth] : 40, ty = g + deep, b = "", i, mound = a.system === "mound", air = a.system === "aeration";
    var ground = "M-1500 " + g + "H" + (tx + tw + 40) + (mound ? "q26 -4 44 -34q6 -12 26 -12H640q30 0 60 46" : "") + "H2100";
    b += '<rect x="-1500" y="-1500" width="3600" height="1700" fill="#d5e3ea"/><path d="' + ground + 'V2000H-1500z" fill="url(#m-soil)"/><path d="' + ground + '" fill="none" stroke="#6b8a42" stroke-width="10"/>';
    // House and the line out
    b += '<path d="M-1500 -1500H118V' + (g + 78) + 'H-1500z" fill="#e9e6dd"/><path d="M-1500 ' + (g + 4) + "H118V" + (g + 90) + 'H-1500z" fill="#b9bbb4"/><rect x="20" y="16" width="52" height="46" fill="#6e8594" stroke="#fff" stroke-width="6"/>';
    var inY = ty + 30, outY = ty + 38, fx = tx + tw + 34, fy = mound ? g - 8 : g + 62;
    b += '<path d="M100 ' + (g + 50) + "H126L" + (tx + 14) + " " + inY + '" fill="none" stroke="#f1f2ee" stroke-width="13" stroke-linejoin="round"/>';
    // Field: gravel bed with a perforated pipe
    b += '<rect x="' + fx + '" y="' + (fy - 6) + '" width="1400" height="38" fill="url(#m-gravel)"/><path d="M' + (tx + tw - 12) + " " + outY + "H" + (tx + tw + 14) + "L" + (fx + 10) + " " + (fy + 8) + 'H2000" fill="none" stroke="#f1f2ee" stroke-width="12" stroke-linejoin="round"/><path d="M' + (fx + 22) + " " + (fy + 8) + 'H2000" stroke="#54595d" stroke-width="4" stroke-dasharray="4 13"/>';
    for (i = 0; i < 16; i++) b += '<path d="M' + (fx + 20 + i * 42) + " " + (fy + 38) + 'v18m-5 -6l5 7 5 -7" fill="none" stroke="#a9c9d8" stroke-width="3.500"/>';
    // Tank
    var lv = ty + 34, ih = th - 46, sl = (FILL[a.last] == null ? .24 : FILL[a.last]) * ih, sc = 6 + sl * .28, x1 = tx + 9, iw = tw - 18, bot = ty + th - 9;
    b += '<rect x="' + tx + '" y="' + ty + '" width="' + tw + '" height="' + th + '" fill="#c4c6bf" stroke="#8f9288" stroke-width="2"/><rect x="' + x1 + '" y="' + (ty + 9) + '" width="' + iw + '" height="' + (th - 18) + '" fill="#3c4246"/>';
    b += '<rect x="' + x1 + '" y="' + lv + '" width="' + iw + '" height="' + (bot - lv) + '" fill="#7f9a93"/><path d="M' + x1 + " " + f(bot - sl) + "q" + iw / 4 + " -9 " + iw / 2 + " 0t" + iw / 2 + " 0V" + bot + "H" + x1 + 'z" fill="#4a3826"/><rect x="' + x1 + '" y="' + lv + '" width="' + iw + '" height="' + f(sc) + '" fill="#9b8250"/>';
    if (air) { b += '<rect x="' + (tx + tw * .56) + '" y="' + (ty + 9) + '" width="7" height="' + (th - 18) + '" fill="#c4c6bf"/>'; for (i = 0; i < 9; i++) b += '<circle cx="' + f(tx + tw * .66 + (i % 3) * tw * .1) + '" cy="' + (lv + 22 + Math.floor(i / 3) * 14) + '" r="4" fill="none" stroke="#dcebe8" stroke-width="2"/>'; b += '<path d="M' + f(tx + tw * .78) + " " + (lv + 58) + "V" + (g - 4) + '" stroke="#24282b" stroke-width="4"/><rect x="' + f(tx + tw * .78 - 15) + '" y="' + (g - 28) + '" width="30" height="24" rx="3" fill="#4f7a53"/>'; }
    // Lids
    var riser = a.riser || !digs(a);
    [.2, .8].forEach(function (u, k) {
      if (air && k) u = .42;
      var lx = tx + tw * u;
      if (riser) b += '<rect x="' + f(lx - 15) + '" y="' + (g - 3) + '" width="30" height="' + (deep + 5) + '" fill="#5f8a57"/><rect x="' + f(lx - 19) + '" y="' + (g - 9) + '" width="38" height="8" rx="2" fill="#3f6b3b"/>';
      else b += '<rect x="' + f(lx - 17) + '" y="' + (ty - 8) + '" width="34" height="10" fill="#8f9288"/>';
    });
    if (a.lids === "lost") b += '<path d="M' + (tx - 8) + " " + (g + 14) + "h" + (tw + 16) + "v" + (deep + th - 4) + "h" + -(tw + 16) + 'z" fill="none" stroke="#fff" stroke-width="3.500" stroke-dasharray="9 8"/>' + DW.label(tx + tw / 2, g - 18, "Lid not found", { size: 21 });
    var L = { fill: "#fff", halo: "#3a2c1c" };
    if (step === 1 && digs(a)) b += DW.dim(tx + tw / 2, g + 4, tx + tw / 2, ty - 2, { shallow: "Under 1 ft", mid: "1 to 2 ft", deep: "Over 2 ft" }[a.depth], { color: "#fff", halo: "#3a2c1c", size: 19 });
    if (picked) b += DW.label(tx + tw / 2, ty + th + 26, "Tank, " + GAL[gal] + (a.tank === "unsure" ? "?" : ""), Object.assign({ size: 21 }, L));
    if (sl > 20) b += DW.label(tx + tw / 2, bot - sl / 2 + 8, "Sludge", Object.assign({ size: 19 }, L));
    b += DW.label(fx + 110, fy + 84, mound ? "Mound" : "Leach field", Object.assign({ size: 21 }, L)) + DW.label(48, g + 58, "House", { size: 20 });
    return DW.svg(b, 600, 318, 0);
  }

  function draw(cfg, a, step) {
    var t = cfg.projectTypes[a.ptype];
    if (!t) return { svg: yard(cfg, a, step), title: "Your septic system, cut open", text: "Everything from the house to the field. Pick what you need." };
    var s = { recent: "Pumped in the last 3 years", mid: "Last pumped 3 to 5 years ago", old: "Last pumped over 5 years ago", never: "No record of pumping" }[a.last];
    return { svg: yard(cfg, a, step), title: t.label, text: GAL[gallons(a)] + " tank. " + s + ". Sludge shown is a typical guess." };
  }

  /** The same system as a scale model. See kit/scenes.js. */
  function model(cfg, a, step) {
    var g = gallons(a) || "1000", dig = digs(a);
    return { fn: "septic", d: { gal: +g, picked: !!a.ptype, gname: GAL[g] + (a.tank === "unsure" ? "?" : ""), sludge: FILL[a.last] == null ? .24 : FILL[a.last], deep: dig ? { shallow: .8, mid: 1.7, deep: 2.9 }[a.depth] : .5, riser: !!(a.riser && dig), lost: a.lids === "lost",
      depthName: step === 1 && dig && !a.riser ? { shallow: "Under 1 ft", mid: "1 to 2 ft", deep: "Over 2 ft" }[a.depth] : "", mound: a.system === "mound", aeration: a.system === "aeration" } };
  }

  function price(cfg, a) {
    var P = cfg.prices, g = gallons(a), items = [];
    if (pumps(a)) items.push({ key: "pump", label: "Pump out the tank", cost: P.pump[g], detail: GAL[g] + ", including disposal" });
    if (inspects(a)) items.push({ key: "inspect", label: "Inspection and written report", cost: P.inspection, detail: "Tank, baffles, levels and field" });
    if (a.system === "aeration") items.push({ key: "aeration", label: "Aeration system", cost: P.aerationService, detail: "Extra chamber, motor and timer to service" });
    if (a.lids === "lost") items.push({ key: "locate", label: "Find the tank", cost: P.locate, detail: "Probe or electronic locator" });
    if (digs(a)) items.push({ key: "dig", label: "Dig to the lids", cost: P.dig[a.depth], detail: { shallow: "Under 1 ft down", mid: "1 to 2 ft down", deep: "Over 2 ft down" }[a.depth] });
    if (pumps(a)) items.push({ key: "hose", label: "Long hose run", cost: P.hose[a.distance], detail: { near: "", mid: "100 to 200 ft", far: "Over 200 ft" }[a.distance] });
    if (a.riser && digs(a)) items.push({ key: "riser", label: "Riser to ground level", cost: P.riser, detail: "No more digging next time" });
    if (a.filter) items.push({ key: "filter", label: "Clean the effluent filter", cost: P.filter });
    return {
      items: items, size: GAL[g] + " tank",
      notes: [
        a.signs === "backup" ? "Sewage backing up is urgent. Stop running water and call us now instead of waiting for a callback." : "",
        a.signs === "slow" || a.signs === "wet" ? "Slow drains, smells or wet spots can mean more than a full tank. We'll check the field while we're there." : "",
        a.tank === "unsure" ? "We guessed the tank size from your bedrooms. The driver will confirm it on site." : "",
        a.lids === "lost" ? "Your county health department may have a drawing that shows where the tank is." : "",
        inspects(a) ? "If this is for an operation permit or a home sale, tell us, and ask your county health department what they need." : ""
      ]
    };
  }
  function seg(l) { return l.map(function (x) { return { value: x[0], label: x[1] }; }); }

  return {
    id: "septic", ref: "SP", title: "Septic pumping and inspection cost", heroTitle: "What will pumping your tank cost?",
    heroSub: "Answer a few questions about your tank and lids and see a price range right away.",
    phoneLabel: "Backing up? Call now", whenLabel: "When do you need us?",
    projectTypes: ["pump", "pump_inspect", "inspect"],
    needs: ["pump.1000", "pump.1500", "pump.2000", "inspection", "aerationService", "locate", "dig.shallow", "dig.mid", "dig.deep", "hose.near", "hose.mid", "hose.far", "riser", "filter"],
    steps: [
      { name: "Service", title: "What do you need?", lead: "Pick a service, then tell us what you know about the tank. Guesses are fine.", fields: [
        { id: "ptype", type: "cards", label: "Service", required: "Pick a service.", options: function (cfg) { return KE.entries(cfg.projectTypes).map(function (e) { return { value: e[0], label: e[1].label, desc: e[1].description }; }); } },
        { id: "tank", type: "cards", label: "Tank size", cols: "grid-2", value: "1000", options: seg([["1000", "1,000 gallons"], ["1500", "1,500 gallons"], ["2000", "2,000 gallons"], ["unsure", "Not sure"]]) },
        { id: "bedrooms", type: "seg", label: "How many bedrooms?", hint: "Gives us a rough tank size.", value: "small", show: function (a) { return a.tank === "unsure"; }, options: seg([["small", "1 to 3"], ["mid", "4 or 5"], ["large", "6 or more"]]) },
        { id: "last", type: "cards", label: "When was it last pumped?", cols: "grid-2", value: "mid", options: seg([["recent", "Under 3 years ago"], ["mid", "3 to 5 years ago"], ["old", "Over 5 years ago"], ["never", "Never, or no idea"]]) },
        { id: "signs", type: "cards", label: "Any trouble?", cols: "grid-2", value: "none", options: seg([["none", "None"], ["slow", "Slow drains"], ["wet", "Smell or wet spots"], ["backup", "Sewage backing up"]]) }
      ] },
      { name: "Access", title: "Can we get to it?", lead: "Digging and hose length are the two things that surprise people on the bill.", fields: [
        { id: "lids", type: "cards", label: "Where are the lids?", value: "surface", options: [{ value: "surface", label: "At ground level", desc: "You can see them in the yard" }, { value: "buried", label: "Buried, but I know where", desc: "We'll dig down to them" }, { value: "lost", label: "I can't find them", desc: "We'll locate the tank first" }] },
        { id: "depth", type: "seg", label: "How deep are they?", hint: "A guess is fine.", value: "shallow", show: digs, options: seg([["shallow", "Under 1 ft"], ["mid", "1 to 2 ft"], ["deep", "Over 2 ft"]]) },
        { id: "distance", type: "seg", label: "How far from the truck to the tank?", hint: "From where a big truck can park", value: "near", show: pumps, options: seg([["near", "Under 100 ft"], ["mid", "100 to 200"], ["far", "Over 200"]]) },
        { id: "system", type: "cards", label: "What kind of system?", value: "gravity", options: [{ value: "gravity", label: "Tank and leach field", desc: "The most common setup" }, { value: "mound", label: "Mound", desc: "The field is a raised hump in the yard" }, { value: "aeration", label: "Aeration", desc: "Has a motor or air pump and an alarm" }] }
      ] },
      { name: "Extras", title: "Extras and timing", lead: "Two small jobs that save money on the next visit.", fields: [
        { id: "addons", type: "checks", label: "Add-ons", hint: "Optional", options: function (cfg, a) { return [digs(a) ? { value: "riser", label: "Add a riser", desc: "Brings the lid up to ground level so nobody has to dig again" } : null, { value: "filter", label: "Clean the outlet filter", desc: "Keeps solids out of the field" }].filter(Boolean); } }
      ] }
    ],
    price: price, draw: draw, model: model,
    cta: { title: "Ready to get on the schedule?", text: "We'll call to confirm the price and pick a day.", button: "Request a visit" },
    factors: [["Tank size", "A bigger tank takes longer and costs more to dump."], ["Buried lids", "Digging is often the biggest extra. A riser ends it."], ["Distance", "Long hose runs take more setup."], ["How long it's been", "Packed sludge can take extra time to break up."]],
    disclaimer: "Prices are based on what you entered and typical conditions in our area. The driver confirms tank size, depth and access on site before starting. Repairs aren't included.",
    seo: {
      service: "Septic tank pumping and inspection", noun: "Septic service", work: "Septic service",
      desc: "Tell us your tank size and where the lids are and see a price range for septic pumping or inspection",
      byStyle: { title: "Prices by tank size", col: "Pumping" },
      faq: function (area, p, cfg) {
        var ex = cfg.seo.examples[0];
        return [
          ["How much does septic pumping cost in " + area + "?", ex.size + ": " + p(ex.answers) + " with lids at ground level. Tank size, buried lids and hose length change the price."],
          ["What if my lids are buried?", "For the same tank with lids 1 to 2 ft down: " + p(Object.assign({}, ex.answers, { lids: "buried", depth: "mid" })) + ". Adding a riser means no digging next time."],
          ["What does an inspection add?", "Pumping and inspection together: " + p(Object.assign({}, ex.answers, { ptype: "pump_inspect" })) + "."],
          ["How often should I pump?", "It depends on the tank size and how many people live there. Every 3 to 5 years is a common rule of thumb. An inspection tells you how fast yours fills."],
          ["Is this a quote?", "No. These are ballpark ranges. The driver confirms the price on site before starting."]
        ];
      }
    }
  };
})();
