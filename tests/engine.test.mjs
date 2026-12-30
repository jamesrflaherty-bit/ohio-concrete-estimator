// Run with: node --test tests/
// Pulls the pricing engine out of index.html so the page stays a single file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const src = html.slice(html.indexOf("/* ENGINE:START"), html.indexOf("/* ENGINE:END */"));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src + "\nthis.CE = CE;", ctx);
const CE = ctx.CE;
const cfg = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
const JULY = new Date("2027-07-15T12:00:00");
const JAN = new Date("2027-01-15T12:00:00");

const base = (over = {}) => ({
  projectType: "driveway", driveKind: "new",
  sections: [{ mode: "dims", length: "40", width: "12", sqft: "" }],
  steps: { count: "", widthFt: "4" }, thickness: 5, finish: "broom", reinforcement: "rebar",
  gravel: "no", grading: "no", tearOut: "no", tearOutMaterial: "concrete", tearOutSqft: "",
  access: "easy", addOns: {}, addOnQty: {}, zip: "44281", timeline: "asap", ...over,
});
const markup = 1.1 * 1.12 * 1.05;
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} vs ${b}`);
const line = (est, key) => est.lines.find((l) => l.key === key);

test("demo config passes validation", () => {
  const errs = CE.validateConfig(cfg);
  assert.equal(errs.length, 0, errs.join("\n"));
});

test("validation explains mistakes in plain words", () => {
  const bad = structuredClone(cfg);
  delete bad.projectTypes.patio.basePerSqFt["5"];
  bad.projectTypes.driveway.defaultThickness = 4;
  bad.addOns.sealing.type = "per_sqft";
  const errs = CE.validateConfig(bad);
  assert.ok(errs.some((e) => e.includes('patio.basePerSqFt is missing a price for 5"')));
  assert.ok(errs.some((e) => e.includes("driveway.defaultThickness")));
  assert.ok(errs.some((e) => e.includes("addOns.sealing.type")));
});

test("basic driveway: concrete with waste + rebar, marked up", () => {
  const e = CE.computeEstimate(cfg, base(), JULY);
  assert.equal(e.area, 480);
  const expected = (480 * 6.5 * 1.08 + 480 * 0.9) * markup;
  close(line(e, "concrete").amount, expected, "concrete line");
  close(e.total, expected, "total");
  assert.equal(line(e, "finish").amount, 0);
  assert.equal(e.low % 50, 0);
  assert.equal(e.low, Math.round((expected * 0.9) / 50) * 50);
  assert.equal(e.high, Math.round((expected * 1.15) / 50) * 50);
  assert.ok(e.low < e.total && e.total < e.high);
});

test("multiple sections and sq-ft entry add up", () => {
  const e = CE.computeEstimate(cfg, base({ sections: [{ mode: "dims", length: "20", width: "10" }, { mode: "sqft", sqft: "150" }] }), JULY);
  assert.equal(e.area, 350);
});

test("removal, base, finish, access and add-ons each get a line", () => {
  const e = CE.computeEstimate(cfg, base({
    tearOut: "yes", tearOutMaterial: "asphalt", tearOutSqft: "",
    gravel: "yes", grading: "not_sure", finish: "stamped", access: "pump",
    addOns: { sealing: true, drainage: true, border: true }, addOnQty: { drainage: "2", border: "" },
  }), JULY);
  close(line(e, "removal").amount, 480 * (1.2 + 0.6) * markup, "removal uses project area when blank");
  close(line(e, "base").amount, 480 * (1.2 + 0.6) * markup, "base");
  close(line(e, "finish").amount, 480 * 5.5 * markup, "stamped");
  close(line(e, "access").amount, 950 * markup, "pump flat fee");
  const items = line(e, "addons").items;
  assert.equal(items.length, 3);
  close(items.find((i) => i.label === "Drainage").amount, 2 * 750 * markup, "drains x2");
  close(items.find((i) => i.label === "Decorative border").amount, 104 * 9 * markup, "border defaults to perimeter");
  assert.ok(e.notes.some((n) => n.includes("weren't sure")));
});

test("wheelbarrow access is a percentage of pour costs", () => {
  const e = CE.computeEstimate(cfg, base({ access: "wheelbarrow" }), JULY);
  close(line(e, "access").amount, (480 * 6.5 * 1.08 + 480 * 0.9) * 0.18 * markup, "18%");
});

test("minimum job charge tops up small jobs", () => {
  const e = CE.computeEstimate(cfg, base({ projectType: "sidewalk", thickness: 4, reinforcement: "fiber", sections: [{ mode: "dims", length: "10", width: "3" }] }), JULY);
  assert.ok(line(e, "minimum"));
  close(e.total, 2500, "total equals minimum");
});

test("apron adds the permit at cost, without markup", () => {
  const e = CE.computeEstimate(cfg, base({ projectType: "apron", thickness: 6, sections: [{ mode: "dims", length: "16", width: "10" }] }), JULY);
  assert.equal(line(e, "permit").amount, 150);
  assert.ok(e.notes.some((n) => n.includes("right-of-way")));
});

test("steps are priced per step per foot of width", () => {
  const e = CE.computeEstimate(cfg, base({ projectType: "steps", thickness: null, steps: { count: "4", widthFt: "5" }, addOns: { steps: true } }), JULY);
  assert.equal(e.area, 4 * 5 * 1.5);
  close(line(e, "concrete").amount, (4 * 5 * 85 + 30 * 0.9) * markup, "steps concrete");
  assert.equal(line(e, "addons"), undefined, "the 'add steps' add-on is ignored for a steps project");
});

test("cold-weather surcharge: applied, possible, noted, or not", () => {
  const pour = 480 * 6.5 * 1.08 + 480 * 0.9;
  const jan = CE.computeEstimate(cfg, base({ timeline: "asap" }), JAN);
  close(line(jan, "seasonal").amount, pour * 0.08 * markup, "ASAP in January");
  const july = CE.computeEstimate(cfg, base({ timeline: "asap" }), JULY);
  assert.equal(line(july, "seasonal"), undefined);
  assert.ok(!july.notes.some((n) => n.includes("cold-weather")), "no seasonal note in July");
  // 1-3 months from October covers Nov-Jan: all cold -> applied
  assert.equal(CE.seasonInfo(cfg, "1_3_months", new Date("2027-10-10")), "apply");
  // 1-3 months from September covers Oct-Dec: partly cold -> only the high end moves
  const sep = CE.computeEstimate(cfg, base({ timeline: "1_3_months" }), new Date("2027-09-10"));
  assert.equal(line(sep, "seasonal"), undefined);
  const noSeason = CE.computeEstimate(cfg, base({ timeline: "asap" }), JULY);
  assert.equal(sep.low, noSeason.low);
  assert.ok(sep.high > noSeason.high);
  assert.equal(CE.seasonInfo(cfg, "researching", new Date("2027-05-01")), "none");
  assert.equal(CE.seasonInfo(cfg, "researching", new Date("2027-08-01")), "note");
});

test("sales tax is off by default and configurable", () => {
  assert.equal(line(CE.computeEstimate(cfg, base(), JULY), "tax"), undefined);
  const c = structuredClone(cfg);
  c.pricing.salesTax.enabled = true;
  const e = CE.computeEstimate(c, base(), JULY);
  const sub = line(e, "concrete").amount;
  close(line(e, "tax").amount, sub * 0.45 * 0.0675, "tax on materials share");
  c.pricing.salesTax.appliesTo = "total";
  close(line(CE.computeEstimate(c, base(), JULY), "tax").amount, sub * 0.0675, "tax on total");
});

test("service area flag", () => {
  assert.equal(CE.computeEstimate(cfg, base({ zip: "44256" }), JULY).outsideArea, false);
  assert.equal(CE.computeEstimate(cfg, base({ zip: "43215" }), JULY).outsideArea, true);
});

test("lead text has contact, project, every line and the range", () => {
  const input = base({ tearOut: "yes", addOns: { sealing: true }, zip: "43215" });
  const e = CE.computeEstimate(cfg, input, JULY);
  const t = CE.buildLeadText(cfg, input, e, { name: "Pat Doe", phone: "330-555-0100", email: "pat@example.com", address: "1 Main St" }, { ref: "CE-TEST", when: "now", page: "https://x.example/concrete", photos: 2 });
  for (const s of ["CE-TEST", "Pat Doe", "330-555-0100", "1 Main St", "OUTSIDE THE LISTED SERVICE AREA", "Removal & disposal", "Sealing", "Photos attached: 2", CE.money(e.low)]) {
    assert.ok(t.includes(s), `missing ${s}`);
  }
});

test("garbage inputs never produce NaN", () => {
  const e = CE.computeEstimate(cfg, base({ sections: [{ mode: "dims", length: "abc", width: "-5" }], tearOut: "yes", tearOutSqft: "lots" }), JULY);
  assert.ok(Number.isFinite(e.total) && Number.isFinite(e.low) && Number.isFinite(e.high));
});
