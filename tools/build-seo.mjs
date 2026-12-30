// Writes the parts of the site that search engines and AI assistants read without running JavaScript:
//   - index.html: title, description, structured data, and a short plain-HTML summary
//   - cost.html:  a price guide for the service area, priced by the same engine as the estimator
// Everything comes from config.json. Run it after any change there:
//   node tools/build-seo.mjs           write the files
//   node tools/build-seo.mjs --check   fail if the files are out of date (used by the tests)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { brand, tierSection, costCss, esc, jsonLd, makeTable } from "./page.mjs";

const PHOTOS = new Set(["broom", "exposed_aggregate", "stamped", "colored", "stamped_colored"]);

const at = (name) => fileURLToPath(new URL("../" + name, import.meta.url));
// Fixed summer date so the winter surcharge doesn't change the output from month to month.
const SUMMER = new Date("2027-07-15T12:00:00");

export function loadEngine(html) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(html.indexOf("/* ENGINE:START"), html.indexOf("/* ENGINE:END */")) + "\nthis.CE = CE;", ctx);
  return ctx.CE;
}

export function build(html, cfg) {
  const CE = loadEngine(html);
  const problems = CE.validateConfig(cfg);
  if (problems.length) throw new Error("config.json has problems:\n- " + problems.join("\n- "));
  const seo = cfg.seo;
  if (!seo || !Array.isArray(seo.examples) || !seo.examples.length) throw new Error("config.json needs a 'seo' section with at least one example.");
  if (!/^https:\/\/\S+\/$/.test(seo.siteUrl || "")) throw new Error("seo.siteUrl must start with https:// and end with a slash.");
  const biz = cfg.business, area = seo.areaName;

  // The same defaults the estimator starts with, so the guide and the form agree.
  const price = (ex, over = {}, now = SUMMER) => {
    const pt = cfg.projectTypes[ex.projectType];
    if (!pt || typeof pt !== "object") throw new Error(`seo.examples: unknown projectType "${ex.projectType}".`);
    const isSteps = pt.unit === "step";
    if (!(Number(isSteps ? ex.steps : ex.sqft) > 0)) throw new Error(`seo.examples: "${ex.projectType}" needs ${isSteps ? "steps" : "sqft"}.`);
    return CE.computeEstimate(cfg, {
      projectType: ex.projectType, driveKind: "new",
      sections: [{ mode: "sqft", length: "", width: "", sqft: String(ex.sqft || "") }],
      steps: { count: String(ex.steps || ""), widthFt: "4" },
      thickness: isSteps ? null : pt.defaultThickness, finish: "broom",
      reinforcement: pt.defaultReinforcement, gravel: "not_sure", grading: "not_sure",
      tearOut: "no", tearOutMaterial: "concrete", tearOutSqft: "", access: "easy",
      addOns: {}, addOnQty: {}, zip: cfg.serviceArea.zips[0], timeline: "asap", ...over,
    }, now);
  };
  const range = (e) => `${CE.money(e.low)} to ${CE.money(e.high)}`;
  const types = CE.entries(cfg.projectTypes);
  const find = (t) => seo.examples.find((e) => e.projectType === t);
  const rows = seo.examples.map((ex) => ({ ex, label: cfg.projectTypes[ex.projectType]?.label, est: price(ex) }));

  const faq = [];
  const add = (q, a) => faq.push({ q, a });
  const main = rows[0], mainName = main.label.toLowerCase();
  add(`How much does a concrete ${mainName} cost in ${area}?`,
    `${main.ex.size}: ${range(main.est)} with a broom finish and easy truck access. Size, thickness, finish, removal of old material and access change the price.`);
  const drive = find("driveway");
  if (drive) {
    const from = (m) => range(price(drive, { driveKind: "replacement", tearOut: "yes", tearOutMaterial: m }));
    add("What does it cost to replace an old driveway?",
      `For the same driveway, including removal and haul-off: ${from("asphalt")} if the old one is asphalt, or ${from("concrete")} if it is concrete.`);
  }
  const finishEx = find("patio") || main.ex;
  const finishes = CE.entries(cfg.finishes).map(([k, f]) => ({ key: k, label: f.label, description: f.description, est: price(finishEx, { finish: k }) }));
  if (cfg.finishes.stamped) {
    add("How much more is stamped concrete?",
      `${finishEx.size}: ${range(price(finishEx))} with a broom finish, or ${range(price(finishEx, { finish: "stamped" }))} stamped.`);
  }
  if (cfg.pricing.seasonal?.note) add("Does concrete cost more in winter?", cfg.pricing.seasonal.note);
  const permits = types.filter(([, t]) => t.permit?.note).map(([, t]) => `${t.label}: ${t.permit.note}`);
  if (permits.length) add("Do I need a permit?", permits.join(" "));
  add("Is this a quote?", "No. These are ballpark ranges. The final price is set after a free on-site visit to check measurements, soil, slope, drainage and access.");

  const robots = seo.indexable ? "" : '\n<meta name="robots" content="noindex">';
  const costUrl = seo.siteUrl + "cost.html";
  const [city, region] = String(biz.address || "").split(",").map((x) => x.trim()).slice(-2);
  const business = {
    "@type": "GeneralContractor", "@id": seo.siteUrl + "#business", name: biz.name, description: biz.tagline || undefined,
    url: biz.website || seo.siteUrl, telephone: biz.phone || undefined, email: biz.email || undefined, logo: biz.logoUrl || undefined,
    address: city ? { "@type": "PostalAddress", addressLocality: city, addressRegion: (region || "").split(" ")[0] || undefined, addressCountry: "US" } : undefined,
    areaServed: seo.areasServed,
    hasOfferCatalog: {
      "@type": "OfferCatalog", name: "Concrete work",
      itemListElement: types.map(([, t]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: t.label, description: t.description } })),
    },
  };

  const head = (title, desc, url, ld) => `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${robots}
${jsonLd(ld)}`;

  const indexHead = head(
    `Concrete cost estimator | ${biz.name}`,
    `Get a ballpark price for a concrete driveway, patio, sidewalk, garage floor or steps in ${area}. Takes about 2 minutes.`,
    seo.siteUrl,
    { "@context": "https://schema.org", ...business },
  );
  const about = `<section class="about" id="about">
<h2>Concrete work in ${esc(area)}</h2>
<p>${esc(biz.name)}${biz.tagline ? ": " + esc(biz.tagline) : ""}.${biz.phone ? ` Call <a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a> for a free on-site quote.` : ""}</p>
<ul>
${types.map(([, t]) => `<li><strong>${esc(t.label)}</strong> ${esc(t.description)}</li>`).join("\n")}
</ul>
${seo.costGuide === false ? "" : `<p><a href="cost.html">See typical concrete prices in ${esc(area)}</a></p>\n`}</section>`;

  const swap = (src, name, body) => {
    const re = new RegExp(`(<!-- ${name}:START[^\\n]*-->\\n)[\\s\\S]*?(<!-- ${name}:END -->)`);
    if (!re.test(src)) throw new Error(`index.html is missing the ${name} markers.`);
    return src.replace(re, (_, a, b) => a + body + "\n" + b);
  };
  // The shared look and drawing code live in kit/. They're copied in so this page works as a single file.
  const inline = (src, name, file) => {
    const re = new RegExp(`(/\\* ${name}:START[^\\n]*\\n)[\\s\\S]*?(/\\* ${name}:END \\*/)`);
    if (!re.test(src)) throw new Error(`index.html is missing the ${name} markers.`);
    return src.replace(re, (_, a, b) => a + readFileSync(at(file), "utf8") + b);
  };
  const index = inline(inline(swap(swap(html, "SEO", indexHead), "ABOUT", about), "KIT-CSS", "kit/kit.css"), "KIT-DRAW", "kit/draw.js");

  const table = makeTable(CE.money), tierList = vm.runInNewContext(readFileSync(at("kit/draw.js"), "utf8") + "\nDW.tierList");

  const title = `Concrete prices in ${area}`;
  const cost = `<!doctype html>
<html lang="en">
<head>
<!-- Generated from config.json by tools/build-seo.mjs. Don't edit by hand. -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head(`${title} | ${biz.name}`, `${main.ex.size}: ${range(main.est)}. Typical concrete prices in ${area}, by project and finish.`, costUrl,
    { "@context": "https://schema.org", "@graph": [business, { "@type": "FAQPage", "@id": costUrl + "#faq", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] })}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mona+Sans:wght@400..700&display=swap" rel="stylesheet">
${costCss(cfg)}
</head>
<body>
<header><div class="in"><a href="./">${brand(biz)}</a>${biz.phone ? `<a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a>` : ""}</div></header>
<main>
${seo.indexable ? "" : '<p class="demo"><strong>Demo page.</strong> The business is made up. Prices are examples set near what Northeast Ohio contractors publish online. They are not quotes.</p>\n'}<div class="top"><div class="say"><h1>${esc(title)}</h1>
<p>Typical installed prices${seo.pricesAsOf ? ` as of ${esc(seo.pricesAsOf)}` : ""}, from the same price list as our estimator. Your price depends on size, finish, access and what has to come out first.</p>
<a class="btn" href="./">Price your project</a></div><img src="kit/photos/model-concrete.webp" srcset="kit/photos/small/model-concrete.webp 800w, kit/photos/model-concrete.webp 1600w" sizes="(min-width: 960px) 60vw, 100vw" fetchpriority="high" alt="A scale model of a stamped slab cut open to show the rebar, gravel and soil" width="1600" height="1120"></div>
<section class="in"><h2>Prices by project</h2>
${table("New concrete, broom finish, gravel base and grading included, easy truck access.", "Project", rows.map((r) => ({ name: r.label, note: r.ex.size, est: r.est })))}
${cfg.pricing.minimumJob > 0 ? `<p>Our minimum job is ${esc(CE.money(cfg.pricing.minimumJob))}, so small jobs cost more per square foot.</p>` : ""}</section>
<section class="in"><h2>Prices by finish</h2>
${table(`${finishEx.size}, same slab with each finish.`, "Finish", finishes.map((f) => ({ name: f.label, note: f.description, est: f.est, photo: PHOTOS.has(f.key) ? `kit/photos/small/${f.key}.webp` : "" })))}</section>
${tierSection(cfg, table, tierList, main.est, main.ex.size)}<section class="in"><h2>Common questions</h2>
<div class="faq">
${faq.map((f) => `<div><h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p></div>`).join("\n")}
</div></section>
<div class="end"><div class="in"><h2>Get a price for your own project</h2><a class="btn" href="./">Price your project</a></div></div>
</main>
<footer class="in">${esc(biz.name)}${biz.address ? ", " + esc(biz.address) : ""}${biz.licenseLine ? "<br>" + esc(biz.licenseLine) : ""}</footer>
</body>
</html>
`;
  return seo.costGuide === false ? { "index.html": index } : { "index.html": index, "cost.html": cost };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const out = build(readFileSync(at("index.html"), "utf8"), JSON.parse(readFileSync(at("config.json"), "utf8")));
    const stale = Object.keys(out).filter((f) => !existsSync(at(f)) || readFileSync(at(f), "utf8") !== out[f]);
    if (process.argv.includes("--check")) {
      if (stale.length) throw new Error(`Out of date: ${stale.join(", ")}. Run: node tools/build-seo.mjs`);
      console.log("Up to date.");
    } else {
      stale.forEach((f) => writeFileSync(at(f), out[f]));
      console.log(stale.length ? `Wrote ${stale.join(", ")}.` : "Nothing to change.");
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
