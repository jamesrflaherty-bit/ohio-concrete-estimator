// Writes index.html (search text, summary, page shell) and cost.html (price guide) for the fence, roof
// and septic estimators, from each folder's config.json and trade.js.
//   node tools/build-trades.mjs           write the files
//   node tools/build-trades.mjs --check   fail if they are out of date (used by the tests)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { FONT, HEX, costCss, esc, jsonLd, makeTable } from "./page.mjs";

export const TRADES = ["fence", "roof", "septic"];
const at = (name) => fileURLToPath(new URL("../" + name, import.meta.url));
const read = (name) => readFileSync(at(name), "utf8");

/** The same engine, drawings and trade rules the browser runs. */
export function load(id) {
  const ctx = vm.createContext({ Intl });
  vm.runInContext(["kit/draw.js", "kit/engine.js", `${id}/trade.js`].map(read).join("\n") + "\nthis.out = { DW, KE, TRADE };", ctx);
  return { ...ctx.out, cfg: JSON.parse(read(`${id}/config.json`)) };
}

export function build(id, cfg = load(id).cfg) {
  const { KE, TRADE: T } = load(id);
  const problems = KE.validateConfig(T, cfg);
  if (problems.length) throw new Error(`${id}/config.json has problems:\n- ${problems.join("\n- ")}`);
  const seo = cfg.seo, biz = cfg.business, area = seo.areaName;
  if (!/^https:\/\/\S+\/$/.test(seo.siteUrl || "")) throw new Error(`${id}: seo.siteUrl must start with https:// and end with a slash.`);
  const price = (answers) => {
    const a = KE.defaults(T, cfg, answers);
    T.steps.forEach((s, i) => { const e = KE.check(T, cfg, a, i), k = Object.keys(e); if (k.length) throw new Error(`${id} example ${JSON.stringify(answers)}: ${k[0]}: ${e[k[0]]}`); });
    return KE.estimate(T, cfg, a);
  };
  const range = (answers) => { const e = price(answers); return `${KE.money(e.low)} to ${KE.money(e.high)}`; };
  const types = KE.entries(cfg.projectTypes);
  const faq = T.seo.faq(area, range, cfg);
  const tel = biz.phone ? `<a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a>` : "";
  const [city, region] = String(biz.address || "").split(",").map((x) => x.trim()).slice(-2);
  const business = {
    "@type": "HomeAndConstructionBusiness", "@id": seo.siteUrl + "#business", name: biz.name, description: biz.tagline || undefined, url: biz.website || seo.siteUrl, telephone: biz.phone || undefined, email: biz.email || undefined,
    address: city ? { "@type": "PostalAddress", addressLocality: city, addressRegion: region || undefined, addressCountry: "US" } : undefined, areaServed: seo.areasServed,
    hasOfferCatalog: { "@type": "OfferCatalog", name: T.seo.work, itemListElement: types.map(([, t]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: t.label, description: t.description } })) },
  };
  const head = (title, desc, url, ld) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${seo.indexable ? "" : '\n<meta name="robots" content="noindex">'}
<meta name="theme-color" content="${HEX.test(cfg.branding?.primaryDark || "") ? cfg.branding.primaryDark : "#1d2023"}">
${jsonLd(ld)}
${FONT}`;
  const VARS = { primary: "--primary", primaryDark: "--primary-dark", accent: "--accent", accentInk: "--accent-ink", background: "--bg", card: "--surface", text: "--text", muted: "--muted", line: "--line", selected: "--select-bg" };
  const vars = Object.entries(VARS).filter(([k]) => HEX.test(cfg.branding?.[k] || "")).map(([k, v]) => `${v}:${cfg.branding[k]}`).join(";");

  const index = `${head(`${T.title} | ${biz.name}`, `${T.seo.desc} for ${area}.`, seo.siteUrl, { "@context": "https://schema.org", ...business })}
<!-- Written by tools/build-trades.mjs. Change trade.js, config.json or kit/ instead of this file. -->
<link rel="stylesheet" href="../kit/kit.css">
<style>:root{${vars}}</style>
</head>
<body>
<div id="banner"></div>
<header class="top"><div class="top-in" id="top"><span class="brand"><span class="name">${esc(biz.name)}</span></span></div></header>
<main class="wrap" id="app"><p class="lead">Loading the estimator. If nothing happens, turn on JavaScript${tel ? ` or call ${tel}` : ""}.</p></main>
<section class="about" id="about">
<h2>${esc(T.seo.work)} in ${esc(area)}</h2>
<p>${esc(biz.name)}${biz.tagline ? ": " + esc(biz.tagline) : ""}.${tel ? ` Call ${tel}.` : ""}</p>
<ul>
${types.map(([, t]) => `<li><strong>${esc(t.label)}</strong> ${esc(t.description)}</li>`).join("\n")}
</ul>
<p><a href="cost.html">See typical ${esc(T.seo.noun.toLowerCase())} prices in ${esc(area)}</a></p>
</section>
<footer class="foot" id="foot"></footer>
<script src="../kit/draw.js"></script>
<script src="../kit/engine.js"></script>
<script src="trade.js"></script>
<script src="../kit/app.js"></script>
</body>
</html>
`;

  const table = makeTable(KE.money), title = `${T.seo.noun} prices in ${area}`, url = seo.siteUrl + "cost.html";
  const cost = `${head(`${title} | ${biz.name}`, `Typical ${T.seo.noun.toLowerCase()} prices in ${area}. ${seo.examples[0].size}: ${range(seo.examples[0].answers)}.`, url, {
    "@context": "https://schema.org",
    "@graph": [business, { "@type": "Service", name: T.seo.service, provider: { "@id": business["@id"] }, areaServed: seo.areasServed }, { "@type": "FAQPage", "@id": url + "#faq", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }],
  })}
${costCss(cfg)}
</head>
<body>
<header><div class="in"><a href="${esc(biz.website || "./")}">${esc(biz.name)}</a>${tel}</div></header>
<main>
${seo.indexable ? "" : '<p class="demo"><strong>Demo page.</strong> The business and every price here are made-up examples, not real local prices.</p>\n'}<div class="in top"><h1>${esc(title)}</h1>
<p>Typical prices${seo.pricesAsOf ? ` as of ${esc(seo.pricesAsOf)}` : ""}, from the same price list as our estimator.</p>
<a class="btn" href="./">Price your job</a></div>
<section class="in"><h2>Prices by job</h2>
${table("Each range covers the job as described.", "Job", seo.examples.map((x) => ({ name: x.label, note: x.size, est: price(x.answers) })))}
<p>Our minimum job is ${esc(KE.money(cfg.pricing.minimumJob))}.</p></section>
<section class="in"><h2>${esc(T.seo.byStyle.title)}</h2>
${table(seo.compareCaption, T.seo.byStyle.col, seo.compare.map((x) => ({ name: x.label, note: x.note, est: price(x.answers) })))}</section>
<section class="in"><h2>Common questions</h2>
<div class="faq">
${faq.map(([q, a]) => `<div><h3>${esc(q)}</h3>\n<p>${esc(a)}</p></div>`).join("\n")}
</div></section>
<div class="end"><div class="in"><h2>Get a price for your own job</h2><a class="btn" href="./">Price your job</a></div></div>
</main>
<footer class="in">${esc(biz.name)}${biz.address ? ", " + esc(biz.address) : ""}<br>${esc(biz.licenseLine || "")}</footer>
</body>
</html>
`;
  return { index, cost };
}

/** One page with all four tools, to open on a sales call. Each drawing comes from the tool itself. */
export function buildOverview() {
  const html = read("index.html"), cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  const ctx = vm.createContext({ Intl });
  vm.runInContext(read("kit/draw.js") + cut("/* ENGINE:START", "/* ENGINE:END */") + cut("var CD = (function", "</script>") + "\nthis.CD = CD; this.DW = DW;", ctx);
  const cc = JSON.parse(read("config.json"));
  const state = { step: 0, projectType: "driveway", sections: [], steps: {}, addOns: {}, finish: "broom" };
  const pic = (svg) => svg.match(/<svg class="dw[\s\S]*?<\/svg>/)[0].replace(/ data-pick="[^"]*"/g, "");
  const rows = [{ name: "Concrete", href: "./", svg: pic(ctx.CD.pane(cc, state, false)), text: "Tap the part of the lot you want poured. See the slab to scale and what's inside it." }];
  let defs = ctx.DW.defs();
  const say = { fence: "Measure the yard side by side. See the fence at full height with its gates and posts.", roof: "Enter the size of the house. See its real pitch, then every layer that goes on.", septic: "See the tank, the sludge and the buried lids before the truck shows up." };
  const show = { fence: [0, 1], roof: [0, 2], septic: [4, 1] };
  for (const id of TRADES) {
    const { KE, TRADE: T, cfg } = load(id), [n, step] = show[id];
    defs += T.patterns ? T.patterns() : "";
    rows.push({ name: id[0].toUpperCase() + id.slice(1), href: `${id}/`, svg: pic(T.draw(cfg, KE.defaults(T, cfg, cfg.seo.examples[n].answers), step).svg), text: say[id] });
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Instant estimators for contractors</title>
<meta name="description" content="Four estimators that draw the customer's own job and show a price range: concrete, fence, roof and septic.">
<meta name="robots" content="noindex">
${FONT}
<!-- Written by tools/build-trades.mjs. -->
<link rel="stylesheet" href="kit/kit.css">
<style>
  .intro, .rows { max-width: 1240px; margin: 0 auto; padding-inline: 20px; }
  .intro { padding-block: 56px 40px; }
  .intro h1 { font-size: clamp(38px, 7vw, 72px); max-width: 13em; }
  .intro p { font-size: 20px; color: var(--muted); max-width: 36em; margin: 18px 0 0; }
  .rows { display: grid; gap: 32px; padding-bottom: 64px; }
  .tool { display: flex; flex-direction: column; background: var(--primary-dark); color: #fff; }
  .tool .art { flex: none; aspect-ratio: 600 / 400; display: grid; align-items: center; background: #d5e3ea; }
  .tool .art svg { width: 100%; height: auto; display: block; overflow: visible; }
  .tool .say { padding: 22px 24px 20px; flex: 1; display: flex; flex-direction: column; }
  .tool h2 { font-size: 32px; } .tool p { color: #d3d7da; flex: 1; }
  .links { display: flex; flex-wrap: wrap; gap: 10px 24px; align-items: center; margin-top: 6px; }
  .links .btn { width: auto; min-height: 50px; padding: 13px 22px 9px; } .links a:not(.btn) { color: #fff; font-weight: 700; min-height: 44px; display: inline-flex; align-items: center; }
  .tool :focus-visible { outline-color: var(--accent); }
  @media (min-width: 860px) { .rows { grid-template-columns: 1fr 1fr; } }
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${defs}</defs></svg>
<main>
<div class="intro"><h1>Customers see their own job, and what it costs</h1><p>Four working estimators. Each one draws the job as the customer answers, shows a price range, and sends you the lead. Every business and price here is a made-up example.</p></div>
<div class="rows">
${rows.map((r) => `<section class="tool"><div class="art">${r.svg}</div><div class="say"><h2>${r.name}</h2><p>${esc(r.text)}</p><div class="links"><a class="btn btn-accent" href="${r.href}">Try the ${r.name.toLowerCase()} estimator</a><a href="${r.href === "./" ? "" : r.href}cost.html" aria-label="${r.name} price guide">Price guide</a></div></div></section>`).join("\n")}
</div>
</main>
</body>
</html>
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes("--check"), stale = [];
  const pages = [["tools.html", buildOverview()]];
  for (const id of TRADES) { const out = build(id); pages.push([`${id}/index.html`, out.index], [`${id}/cost.html`, out.cost]); }
  for (const [file, text] of pages) {
    if (existsSync(at(file)) && read(file) === text) continue;
    stale.push(file);
    if (!check) writeFileSync(at(file), text);
  }
  if (check && stale.length) { console.error(`Out of date: ${stale.join(", ")}. Run: node tools/build-trades.mjs`); process.exit(1); }
  console.log(stale.length ? `Wrote ${stale.join(", ")}.` : "Everything is up to date.");
}
