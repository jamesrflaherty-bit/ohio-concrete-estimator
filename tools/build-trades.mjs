// Writes index.html (search text, summary, page shell) and cost.html (price guide) for the fence, roof,
// septic and remodel estimators, from each folder's config.json and trade.js.
//   node tools/build-trades.mjs           write the files
//   node tools/build-trades.mjs --check   fail if they are out of date (used by the tests)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { tierSection, FONT, brand, HEX, costCss, esc, jsonLd, makeTable } from "./page.mjs";

export const TRADES = ["fence", "roof", "septic", "remodel"];
const at = (name) => fileURLToPath(new URL("../" + name, import.meta.url));
const read = (name) => readFileSync(at(name), "utf8");

const ALT = { fence: "A scale model of a yard with a wood privacy fence on four sides", roof: "A scale model of a two-story house with a new shingle roof", septic: "A scale model of a yard cut open to show the septic tank and leach field", remodel: "A two-story house cut open to show a furnished kitchen, bathroom and basement" };
// Only styles we have an honest picture of: a vinyl fence must not show a wood one.
const photo = (a) => { const st = { chain_link: "chain", split_rail: "rail" }[a.ptype] || a.ptype, own = { privacy: "wood", picket: "wood", rail: "wood", chain: "chain", aluminum: "aluminum" }[st]; return own === a.material ? `../kit/photos/small/fence-${st}.webp` : ""; };

/** The same engine, drawings and trade rules the browser runs. */
export function load(id) {
  const ctx = vm.createContext({ Intl });
  vm.runInContext(["kit/draw.js", "kit/engine.js", `${id}/trade.js`].map(read).join("\n") + "\nthis.out = { DW, KE, TRADE };", ctx);
  return { ...ctx.out, cfg: JSON.parse(read(`${id}/config.json`)) };
}

export function build(id, cfg = load(id).cfg) {
  const { KE, TRADE: T, DW } = load(id);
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
<header><div class="in"><a href="${esc(biz.website || "./")}">${brand(biz)}</a>${tel}</div></header>
<main>
${seo.indexable ? "" : '<p class="demo"><strong>Demo page.</strong> The business is made up. Prices are examples set near what Northeast Ohio contractors publish online. They are not quotes.</p>\n'}<div class="top"><div class="say"><h1>${esc(title)}</h1>
<p>Typical prices${seo.pricesAsOf ? ` as of ${esc(seo.pricesAsOf)}` : ""}, from the same price list as our estimator.</p>
<a class="btn" href="./">Price your job</a></div><img src="../kit/photos/model-${id}.webp" srcset="../kit/photos/small/model-${id}.webp 800w, ../kit/photos/model-${id}.webp 1600w" sizes="(min-width: 960px) 60vw, 100vw" fetchpriority="high" alt="${esc(ALT[id])}" width="1600" height="1120"></div>
<section class="in"><h2>Prices by job</h2>
${table("Each range covers the job as described.", "Job", seo.examples.map((x) => ({ name: x.label, note: x.size, est: price(x.answers), photo: id === "fence" ? photo(x.answers) : id === "remodel" ? `../kit/photos/small/room-type-${x.answers.ptype}.webp` : "" })))}
<p>Our minimum job is ${esc(KE.money(cfg.pricing.minimumJob))}.</p></section>
<section class="in"><h2>${esc(T.seo.byStyle.title)}</h2>
${table(seo.compareCaption, T.seo.byStyle.col, seo.compare.map((x) => ({ name: x.label, note: x.note, est: price(x.answers), photo: id === "roof" ? `../kit/photos/small/roof-${x.answers.material}.webp` : id === "remodel" ? `../kit/photos/small/room-cab-${x.answers.cabinets}.webp` : "" })))}</section>
${tierSection(cfg, table, DW.tierList, price(seo.examples[0].answers), seo.examples[0].size)}<section class="in"><h2>Common questions</h2>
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

/** One page with all five tools, to open on a sales call. Pictures: tools/photos.html. */
export function buildOverview() {
  const alt = { concrete: "A stamped slab cut open to show the rebar, gravel and soil", ...ALT };
  const rows = [
    ["concrete", "./", "Tap the part of the lot you want poured. See the slab to scale and what's inside it."],
    ["fence", "fence/", "Measure the yard side by side. See the fence at full height with its gates and posts."],
    ["roof", "roof/", "Enter the size of the house. See its real pitch, then every layer that goes on."],
    ["septic", "septic/", "See the tank, the sludge and the buried lids before the truck shows up."],
    ["remodel", "remodel/", "Kitchens, baths, basements, barns, shops, additions and golf simulators. Watch the space change as you pick."],
  ].map(([id, href, text]) => ({ id, href, text, name: id[0].toUpperCase() + id.slice(1) }));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Instant estimators for contractors</title>
<meta name="description" content="Five estimators that draw the customer's own job and show a price range: concrete, fence, roof, septic and remodel.">
<meta name="robots" content="noindex">
${FONT}
<!-- Written by tools/build-trades.mjs. -->
<link rel="stylesheet" href="kit/kit.css">
<style>
  body { background: var(--surface); }
  .intro { max-width: 1440px; margin: 0 auto; padding: 72px 20px 56px; }
  .intro h1 { font-size: clamp(42px, 7vw, 100px); line-height: .98; letter-spacing: -.05em; max-width: 11.5em; }
  .intro p { font-size: 19px; color: var(--muted); max-width: 36em; margin: 26px 0 0; }
  .rows { display: grid; gap: 2px; }
  .tool { position: relative; background: var(--studio); }
  .tool img { display: block; width: 100%; height: auto; aspect-ratio: 10 / 7; object-fit: cover; }
  .say { padding: 6px 20px 36px; }
  .tool h2 { font-size: clamp(32px, 3.4vw, 46px); font-weight: 520; letter-spacing: -.04em; } .tool p { max-width: 30em; color: color-mix(in srgb, var(--text) 85%, var(--studio)); }
  .links { display: flex; flex-wrap: wrap; gap: 10px 26px; align-items: center; margin-top: 20px; }
  .links .btn { width: auto; } .links a:not(.btn) { color: var(--text); font-weight: 560; min-height: 44px; display: inline-flex; align-items: center; text-decoration-thickness: 1px; text-underline-offset: 5px; }
  @media (min-width: 860px) { .intro { padding: 120px 48px 88px; } .rows { grid-template-columns: 1fr 1fr; } .say { padding: 6px 48px 56px; } .tool:last-child:nth-child(odd) { grid-column: 1 / -1; display: grid; grid-template-columns: 3fr 2fr; align-items: center; } }
</style>
</head>
<body>
<main>
<div class="intro"><h1>Customers see their own job, and what it costs</h1><p>Five working estimators. Each one draws the job as the customer answers, shows a price range, and sends you the lead. Every business here is made up, and every price is an example set near what Northeast Ohio contractors publish online.</p></div>
<div class="rows">
${rows.map((r) => `<section class="tool"><img src="kit/photos/model-${r.id}.webp" srcset="kit/photos/small/model-${r.id}.webp 800w, kit/photos/model-${r.id}.webp 1600w" sizes="(min-width: 960px) 50vw, 100vw" alt="${esc(alt[r.id])}" width="1600" height="1120"><div class="say"><h2>${r.name}</h2><p>${esc(r.text)}</p><div class="links"><a class="btn btn-primary" href="${r.href}">Try the ${r.name.toLowerCase()} estimator</a><a href="${r.href === "./" ? "" : r.href}cost.html" aria-label="${r.name} price guide">Price guide</a></div></div></section>`).join("\n")}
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
