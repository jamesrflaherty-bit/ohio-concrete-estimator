// Fence, roof, septic and remodel estimators: prices worked out by hand, form rules, and page output.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TRADES, build, buildOverview, load } from "../tools/build-trades.mjs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.51, `${m || ""} got ${a}, expected ${b}`);
const MARKUP = 1.1 * 1.12 * 1.05;
const setup = (id) => {
  const { KE, TRADE: T, cfg } = load(id);
  return { KE, T, cfg, a: (o) => KE.defaults(T, cfg, o), est: (o) => KE.estimate(T, cfg, KE.defaults(T, cfg, o)) };
};
const line = (e, k) => e.lines.find((l) => l.key === k)?.amount ?? 0;

test("fence: 200 ft of wood privacy with one gate", () => {
  const { est } = setup("fence");
  const e = est({ ptype: "privacy", left: "50", back: "80", right: "50", front: "20" });
  near(e.total, (200 * 22 + 300) * MARKUP);
  assert.equal(e.low, Math.round((e.total * 0.9) / 50) * 50);
  assert.equal(e.high, Math.round((e.total * 1.15) / 50) * 50);
});

test("fence: slope, hard digging, removal and stain add up", () => {
  const { est } = setup("fence");
  const e = est({ ptype: "privacy", measure: "total", total: "100", walkGates: "0", slope: "steep", digging: "hard", removal: "yes", removalFt: "60", stain: true });
  near(line(e, "slope"), 100 * 22 * 0.18 * MARKUP);
  near(line(e, "digging"), 100 * 4 * MARKUP);
  near(line(e, "removal"), 60 * 4 * MARKUP);
  near(line(e, "stain"), 100 * 6 * 2 * 0.6 * MARKUP);
});

test("fence: switching style moves material and height to ones that exist", () => {
  const { KE, T, cfg, a } = setup("fence");
  const x = a({ ptype: "privacy", material: "vinyl", height: "8", measure: "total", total: "100", stain: true });
  for (const [ptype, material, height] of [["chain_link", "chain", "4"], ["aluminum", "aluminum", "4"], ["split_rail", "wood", "4"], ["picket", "wood", "4"], ["privacy", "wood", "6"]]) {
    x.ptype = ptype;
    if (ptype === "privacy") x.height = "3";
    KE.settle(T, cfg, x);
    assert.equal(x.material, material, ptype);
    assert.equal(x.height, height, ptype);
    assert.ok(KE.estimate(T, cfg, x).total > 0);
  }
  x.ptype = "aluminum"; KE.settle(T, cfg, x);
  assert.equal(line(KE.estimate(T, cfg, x), "stain"), 0, "only wood can be stained");
});

test("minimum job charge applies to small jobs", () => {
  const { est, cfg } = setup("fence");
  const e = est({ ptype: "chain_link", measure: "total", total: "10", walkGates: "0" });
  assert.equal(e.total, cfg.pricing.minimumJob);
  assert.ok(line(e, "minimum") > 0);
});

test("roof: area uses the pitch and overhang, price follows squares", () => {
  const { T, a, est } = setup("roof");
  const x = { ptype: "house", length: "44", width: "28", pitch: "6", stories: "1", decking: "none" };
  const sqft = 46 * 30 * Math.sqrt(1 + 0.25);
  near(T.area(a(x)), sqft);
  const sq = (sqft * 1.1) / 100;
  near(est(x).total, (sq * (330 + 80) + 2 * 46 * 3.5) * MARKUP);
  // Typed the other way round, it's the same house.
  near(est({ ...x, length: "28", width: "44" }).total, est(x).total);
});

test("roof: layers, height and steepness cost more; garages skip the ice barrier", () => {
  const { est } = setup("roof");
  const x = { ptype: "house", length: "44", width: "28" };
  const base = est(x).total;
  for (const more of [{ layers: "2" }, { stories: "2" }, { pitch: "9" }, { shape: "complex" }, { decking: "lots" }, { chimneys: "1" }, { skylights: "2" }, { gutters: true }]) assert.ok(est({ ...x, ...more }).total > base, JSON.stringify(more));
  const g = est({ ptype: "garage", length: "24", width: "22", stories: "3", chimneys: "2", skylights: "3" });
  for (const k of ["ice", "stories", "chimney", "skylight"]) assert.equal(line(g, k), 0, k);
  assert.ok(!g.notes.some((n) => /ice barrier/.test(n)));
});

test("roof: a typed-in roof area is used as is", () => {
  const { T, a } = setup("roof");
  assert.equal(T.area(a({ ptype: "house", measure: "area", roofSqft: "2,100" })), 2100);
});

test("septic: tank size, digging, hose and risers", () => {
  const { est } = setup("septic");
  near(est({ ptype: "pump" }).total, 310 * MARKUP);
  near(est({ ptype: "pump", tank: "unsure", bedrooms: "mid" }).total, 395 * MARKUP);
  near(est({ ptype: "pump_inspect", lids: "lost", depth: "deep", distance: "far", riser: true }).total, (310 + 180 + 90 + 150 + 85 + 330) * MARKUP);
  assert.equal(line(est({ ptype: "pump", lids: "surface", depth: "deep", riser: true }), "riser"), 0, "no riser when the lids are already at ground level");
  assert.equal(line(est({ ptype: "inspect", distance: "far" }), "hose"), 0, "no hose without pumping");
  assert.match(est({ ptype: "pump", signs: "backup" }).notes[0], /call us now/);
});

test("remodel: a kitchen worked out by hand", () => {
  const { T, a, est } = setup("remodel");
  const M = 1.12 * 1.15 * 1.08, x = { ptype: "kitchen", length: "14", width: "12", older: "no" };
  // L shape: 14 ft on the back wall and 7 ft on the side, less 5.5 ft for the fridge and range
  assert.equal(T.cabinetFeet(a(x)), 21);
  near(est(x).total, (168 * (10 + 38 + 8) + 21 * 450 + 15.5 * 2.1 * 82 + 5200 + 1400) * M);
  near(est({ ...x, length: "12", width: "14" }).total, est(x).total, "typed the other way round");
  near(line(est({ ...x, moving: "moves" }), "moving"), 2800 * M);
  near(line(est({ ...x, backsplash: true }), "backsplash"), 15.5 * 1.5 * 27 * M);
  assert.equal(T.cabinetFeet(a({ ...x, shape: "one" })), 14);
  assert.equal(T.cabinetFeet(a({ ...x, shape: "u" })), 28);
});

test("remodel: bathrooms and basements worked out by hand", () => {
  const { a, est } = setup("remodel"), M = 1.12 * 1.15 * 1.08;
  near(est({ ptype: "bath", length: "8", width: "5" }).total, (40 * (34 + 70 + 17) + 5400 + 1500 + 650 + 2400) * M);
  const b = { ptype: "basement", length: "30", width: "24" };
  near(est(b).total, 720 * (22 + 5.5 + 8) * M);
  near(est({ ...b, bedroom: true, addBath: true }).total - est(b).total, (11500 + 2600 + 3500) * M);
  assert.ok(est({ ...b, bedroom: true }).notes.some((n) => /escape window/.test(n)));
  // Answers left over from another room never reach the price or the lead
  near(est({ ...b, island: true, heated: true, moving: "moves", vanity: "double" }).total, est(b).total);
  assert.equal(line(est({ ptype: "bath", length: "6", width: "5", wet: "none", niche: true }), "niche"), 0);
  assert.equal(a({ ptype: "bath", measure: "area", sqft: "60" }).sqft, "60");
});

test("remodel: barns, additions and golf simulators worked out by hand", () => {
  const { KE, T, cfg, a, est } = setup("remodel"), M = 1.12 * 1.15 * 1.08, B = { ptype: "barn", length: "40", width: "30", barnH: "10", doors: "2" };
  near(est(B).total, (1200 * (16 + 6) + 2 * 1900) * M);
  near(est({ ...B, base: "gravel" }).total, (1200 * (16 + 1.6) + 2 * 1900) * M);
  near(est({ ...B, barnH: "14" }).total - est(B).total, 1200 * 4 * .8 * M);
  near(est({ ...B, inside: "insulated", base: "gravel", shopPower: true, lift: true }).total, (1200 * (16 + 6 + 10) + 3800 + 3200 + 4300) * M, "insulated means concrete");
  near(est({ ...B, inside: "finished", porch: true, addBath: true }).total, (1200 * (16 + 6 + 36 + 8) + 3800 + 40 * 8 * 15 + 13500) * M);
  const A = { ptype: "addition", length: "20", width: "16", older: "no" };
  near(est(A).total, (320 * (84 + 4 + 33 + 8) + 4200 + 4200) * M);
  near(est({ ...A, golf: true, simAdd: "premium" }).total - est(A).total, 31000 * M);
  const G = { ptype: "golf", length: "20", width: "16", older: "no", ceilR: "high" };
  near(est(G).total, (320 * (12 + 9) + 13500) * M);
  // The same barn and addition prices, whichever way they get there
  near(est({ ...G, where: "barn", barnH: "10", doors: "1", inside: "insulated" }).total, (320 * (16 + 6 + 10 + 9) + 1900 + 13500) * M);
  near(est({ ...G, where: "addition", ceilA: "9" }).total, (320 * (84 + 4 + 33 + 9) + 8400 + 13500) * M);
  // A simulator needs heat and headroom, and a barn has no old paint
  assert.equal(a({ ...G, where: "barn", inside: "shell" }).inside, "insulated"); assert.equal(a({ ...G, where: "addition", ceilA: "8" }).ceilA, "9");
  near(line(est({ ...B, older: "yes" }), "lead"), 0); assert.ok(line(est({ ...A, older: "yes" }), "lead") > 0);
  assert.ok(est({ ...G, ceilR: "low" }).notes.some((n) => /can't swing a driver/.test(n))); assert.ok(!est(G).notes.some((n) => /ceiling|driver/.test(n)));
  assert.ok(est({ ptype: "basement", length: "30", width: "24", golf: true }).notes.some((n) => /many basements are lower/.test(n)));
  // Leftovers from another project never reach the price
  near(est({ ...G, lift: true, porch: true, golf: true, addBath: true, shopPower: true, moving: "moves" }).total, est(G).total);
  near(est({ ptype: "kitchen", length: "14", width: "12", golf: true, where: "barn" }).total, est({ ptype: "kitchen", length: "14", width: "12" }).total);
  // The model turns a narrow room so you hit down its length
  assert.equal(JSON.stringify([T.model(cfg, a(G), 1).d.l, T.model(cfg, a(G), 1).d.w, T.model(cfg, a(G), 1).from]), '[16,20,"builds"]');
  assert.ok(KE.answers(T, cfg, a({ ...B, golf: true })).some((r) => r[0] === "Which simulator?"));
});

test("remodel: tapping the picture picks a room, then steps through real choices", () => {
  const { KE, T, cfg, a } = setup("remodel");
  assert.equal(JSON.stringify(T.pick(cfg, a({}), "bath")), '["ptype","bath"]');
  for (const [ptype, keys] of [["kitchen", ["cabinets", "counters", "floor"]], ["bath", ["wet", "vanity", "floor"]], ["basement", ["floor"]], ["golf", ["sim", "floor"]], ["barn", ["doors", "floor"]]]) for (const k of keys) {
    const x = a({ ptype }), seen = new Set();
    for (let i = 0; i < 4; i++) { const [id, v] = T.pick(cfg, x, k); x[id] = v; seen.add(v); assert.equal(JSON.stringify(KE.settle(T, cfg, { ...x })[id]), JSON.stringify(v)); }
    assert.ok(seen.size >= 2, ptype + " " + k);
  }
  assert.equal(T.pick(cfg, a({ ptype: "basement" }), "cabinets"), null);
});

for (const id of TRADES) {
  test(`${id}: starting answers pass every step once the sizes are in, and every drawing renders`, () => {
    const { KE, T, cfg, a } = setup(id);
    const fill = { left: "50", total: "100", length: "40", width: "26", roofSqft: "1500", sqft: "300" };
    assert.deepEqual(Object.keys(KE.check(T, cfg, a({}), 0)).includes("ptype"), true);
    for (const ptype of T.projectTypes) {
      const base = a({ ptype, ...fill });
      T.steps.forEach((_, i) => assert.equal(JSON.stringify(KE.check(T, cfg, base, i)), "{}", `${ptype} step ${i}`));
      // Every choice on every question must price and draw without a broken number.
      T.steps.forEach((s) => s.fields.forEach((f) => {
        if (f.type === "nums" || f.id === "ptype") return;
        for (const o of KE.options(f, cfg, base)) {
          const x = a({ ...base, [f.type === "checks" ? o.value : f.id]: f.type === "checks" ? true : o.value });
          const e = KE.estimate(T, cfg, x);
          assert.ok(Number.isFinite(e.total) && e.total > 0 && e.low < e.high, `${ptype} ${f.id}=${o.value}`);
          for (let step = 0; step < 5; step++) {
            const d = T.draw(cfg, x, step);
            assert.doesNotMatch(d.svg + d.title + d.text, /NaN|undefined|Infinity/, `${ptype} ${f.id}=${o.value} step ${step}`);
          }
        }
      }));
    }
    assert.doesNotMatch(T.draw(cfg, a({}), 0).svg, /NaN|undefined/);
  });

  test(`${id}: bad sizes are caught, config mistakes are explained`, () => {
    const { KE, T, cfg, a } = setup(id);
    if (id === "fence") {
      assert.ok(KE.check(T, cfg, a({ ptype: "privacy" }), 0).sides);
      assert.ok(KE.check(T, cfg, a({ ptype: "privacy", left: "99999" }), 0).left);
      assert.ok(KE.check(T, cfg, a({ ptype: "privacy", left: "abc" }), 0).left);
    }
    if (id === "roof") assert.ok(KE.check(T, cfg, a({ ptype: "house", length: "2", width: "28" }), 0).length);
    if (id === "remodel") assert.ok(KE.check(T, cfg, a({ ptype: "bath", length: "2", width: "8" }), 0).length);
    const bad = structuredClone(cfg);
    KE.get(bad, "pricing").overheadPct = "10%";
    const [first, ...rest] = T.needs[0].split(".");
    if (rest.length) bad.prices[first][rest[0]] = "270"; else bad.prices[first] = "300";
    const p = KE.validateConfig(T, bad);
    assert.equal(p.length, 2);
    assert.match(p[1], new RegExp("prices\\." + T.needs[0].replace(/\./g, "\\.")));
    assert.throws(() => build(id, bad), /has problems/);
  });

  test(`${id}: lead email lists every answer and the range`, () => {
    const { KE, T, cfg, a } = setup(id);
    const x = a({ ptype: T.projectTypes[0], left: "50", length: "40", width: "26", zip: "90210", timeline: "asap" });
    const e = KE.estimate(T, cfg, x);
    const t = KE.leadText(T, cfg, x, e, { name: "Rosa", phone: "3305550142", email: "r@example.com", address: "12 Elm" }, { ref: "X-1", when: "today" });
    assert.match(t, /OUTSIDE THE LISTED SERVICE AREA/);
    assert.ok(t.includes(`${KE.money(e.low)} - ${KE.money(e.high)}`));
    assert.doesNotMatch(t, /undefined|NaN|\?:|Measure the walls|Measure the room/);
  });

  test(`${id}: committed pages match the config`, () => {
    const out = build(id);
    assert.equal(read(`${id}/index.html`), out.index, "Run: node tools/build-trades.mjs");
    assert.equal(read(`${id}/cost.html`), out.cost, "Run: node tools/build-trades.mjs");
  });

  test(`${id}: demo pages are not indexed and say the prices are made up`, () => {
    const out = build(id);
    assert.match(out.index, /name="robots" content="noindex"/);
    assert.match(out.cost, /The business is made up. Prices are examples/);
    const ld = JSON.parse(out.cost.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const body = out.cost.slice(out.cost.indexOf("<main")).replace(/&#39;/g, "'").replace(/&amp;/g, "&");
    for (const q of ld["@graph"].find((g) => g["@type"] === "FAQPage").mainEntity) { assert.ok(body.includes(q.name), q.name); assert.ok(body.includes(q.acceptedAnswer.text), q.name); }
  });

  test(`${id}: text from config can't break out of the page`, () => {
    const cfg = structuredClone(load(id).cfg);
    cfg.business.name = '</script><img src=x onerror="alert(1)">';
    const out = build(id, cfg);
    assert.ok(!(out.index + out.cost).includes("<img src=x"));
  });
}

test("the three company sizes come from config, straddle the estimate, and can be turned off", () => {
  for (const id of TRADES) {
    const { DW, KE, cfg } = load(id), e = { low: 1000, high: 2000 };
    const [a, b, c] = DW.tierList(cfg, e);
    assert.deepEqual([b.low, b.high, b.same], [1000, 2000, true]);
    assert.ok(a.high < b.high && c.high > b.high);
    assert.match(DW.tiers(cfg, e, KE.money), /\$1,000 – \$2,000/);
    const off = structuredClone(cfg); delete off.pricing.tiers;
    assert.equal(DW.tiers(off, e, KE.money), "");
    assert.ok(!build(id, off).cost.includes(cfg.pricing.tiers.heading) && build(id).cost.includes(cfg.pricing.tiers.heading));
    const evil = structuredClone(cfg); evil.pricing.tiers.list[0].name = "<img src=x>";
    assert.ok(!(DW.tiers(evil, e, KE.money) + build(id, evil).cost).includes("<img src=x"));
  }
});

test("every trade config says its prices are placeholders", () => {
  for (const id of TRADES) assert.match(JSON.stringify(load(id).cfg._README), /PLACEHOLDER PRICES/);
});

test("the overview page is up to date and links to all five tools", () => {
  const html = buildOverview();
  assert.equal(read("tools.html"), html, "Run: node tools/build-trades.mjs");
  for (const h of ["./", "fence/", "roof/", "septic/", "remodel/"]) assert.ok(html.includes(`href="${h}"`), h);
  assert.doesNotMatch(html, /NaN|undefined/);
});
