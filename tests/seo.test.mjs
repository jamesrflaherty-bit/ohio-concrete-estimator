// Run with: node --test tests/seo.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../tools/build-seo.mjs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html");
const cfg = JSON.parse(read("config.json"));
const ld = (page) => JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test("committed pages match config.json", () => {
  const out = build(html, cfg);
  assert.equal(out["index.html"], html, "run: node tools/build-seo.mjs");
  assert.equal(out["cost.html"], read("cost.html"), "run: node tools/build-seo.mjs");
});

test("price changes in config.json reach the cost guide", () => {
  const c = structuredClone(cfg);
  c.projectTypes.driveway.basePerSqFt["5"] = 20;
  const pick = (p) => p.match(/Two-car driveway[^<]*<\/small><\/th><td>([^<]*)/)[1];
  assert.notEqual(pick(build(html, c)["cost.html"]), pick(build(html, cfg)["cost.html"]));
});

test("demo pages are kept out of search until indexable is true", () => {
  const demo = build(html, cfg), live = build(html, { ...cfg, seo: { ...cfg.seo, indexable: true } });
  for (const f of ["index.html", "cost.html"]) {
    assert.match(demo[f], /name="robots" content="noindex"/);
    assert.doesNotMatch(live[f], /name="robots"/);
  }
  assert.match(demo["cost.html"], /The business is made up. Prices are examples/);
  assert.doesNotMatch(live["cost.html"], /The business is made up. Prices are examples/);
});

test("text from config.json can't break out of the page", () => {
  const c = structuredClone(cfg);
  c.business.name = 'Bob</script><script>alert(1)</script> "& Sons $&';
  const out = build(html, c);
  for (const f of ["index.html", "cost.html"]) assert.doesNotMatch(out[f], /<script>alert/);
  assert.equal(ld(out["index.html"]).name, c.business.name);
});

test("every question in the structured data is visible on the page", () => {
  const page = read("cost.html");
  const faq = ld(page)["@graph"].find((g) => g["@type"] === "FAQPage").mainEntity;
  assert.ok(faq.length >= 4);
  const text = page.slice(page.indexOf("<main")).replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  for (const q of faq) assert.ok(text.includes(q.name) && text.includes(q.acceptedAnswer.text), q.name);
});

test("the cost guide can be turned off", () => {
  const out = build(html, { ...cfg, seo: { ...cfg.seo, costGuide: false } });
  assert.deepEqual(Object.keys(out), ["index.html"]);
  assert.doesNotMatch(out["index.html"], /cost\.html/);
});
