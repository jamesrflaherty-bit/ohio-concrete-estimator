// Writes the parts of the site that search engines and AI assistants read without running JavaScript:
//   - index.html: title, description, structured data, and a short plain-HTML summary
//   - cost.html:  a price guide for the service area, priced by the same engine as the estimator
// Everything comes from config.json. Run it after any change there:
//   node tools/build-seo.mjs           write the files
//   node tools/build-seo.mjs --check   fail if the files are out of date (used by the tests)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const at = (name) => fileURLToPath(new URL("../" + name, import.meta.url));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// "<" is escaped so text from config.json can never close the script tag.
const jsonLd = (o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 1).replace(/</g, "\\u003c")}\n</script>`;
// Fixed summer date so the winter surcharge doesn't change the output from month to month.
const SUMMER = new Date("2027-07-15T12:00:00");
const HEX = /^#[0-9a-fA-F]{6}$/;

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
  const finishes = CE.entries(cfg.finishes).map(([k, f]) => ({ label: f.label, description: f.description, est: price(finishEx, { finish: k }) }));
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
${types.map(([, t]) => `<li><strong>${esc(t.label)}:</strong> ${esc(t.description)}</li>`).join("\n")}
</ul>
${seo.costGuide === false ? "" : `<p><a href="cost.html">See typical concrete prices in ${esc(area)}</a></p>\n`}</section>`;

  const swap = (src, name, body) => {
    const re = new RegExp(`(<!-- ${name}:START[^\\n]*-->\\n)[\\s\\S]*?(<!-- ${name}:END -->)`);
    if (!re.test(src)) throw new Error(`index.html is missing the ${name} markers.`);
    return src.replace(re, (_, a, b) => a + body + "\n" + b);
  };
  const index = swap(swap(html, "SEO", indexHead), "ABOUT", about);

  const color = (k, d) => (HEX.test(cfg.branding?.[k] || "") ? cfg.branding[k] : d);
  const table = (caption, h1, list) => `<table>
<caption>${esc(caption)}</caption>
<thead><tr><th scope="col">${esc(h1)}</th><th scope="col">Typical range</th></tr></thead>
<tbody>
${list.map((r) => `<tr><th scope="row">${esc(r.name)}${r.note ? `<small>${esc(r.note)}</small>` : ""}</th><td>${esc(range(r.est).replace(" to ", " – "))}</td></tr>`).join("\n")}
</tbody>
</table>`;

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
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@112,700;112,800&family=Public+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  :root { --primary: ${color("primary", "#2b2f33")}; --dark: ${color("primaryDark", "#1d2023")}; --accent: ${color("accent", "#f2b705")}; --ink: ${color("accentInk", "#1d2023")}; --bg: ${color("background", "#e3e4e1")}; --card: ${color("card", "#fbfbf9")}; --text: ${color("text", "#22262a")}; --muted: ${color("muted", "#5b6167")}; --line: ${color("line", "#c8cac5")}; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.6 "Public Sans", system-ui, sans-serif; color: var(--text); background: var(--bg); }
  h1, h2, h3 { font-family: Archivo, "Public Sans", sans-serif; font-stretch: 112%; line-height: 1.2; margin: 0 0 8px; text-wrap: balance; }
  h1 { font-size: clamp(28px, 6vw, 38px); font-weight: 800; } h2 { font-size: 22px; margin-top: 36px; } h3 { font-size: 17px; margin-top: 20px; }
  p { margin: 0 0 12px; } a { color: var(--primary); }
  :focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
  header { background: var(--dark); border-bottom: 4px solid var(--accent); }
  .in { max-width: 720px; margin: 0 auto; padding: 0 16px; }
  header .in { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; padding-block: 14px; font-weight: 700; }
  header a { color: #fff; text-decoration: none; } header :focus-visible { outline-color: var(--accent); }
  main.in { padding-block: 32px 40px; }
  .lead { color: var(--muted); }
  .demo { background: var(--card); border: 1px solid var(--line); padding: 10px 12px; font-size: 14px; }
  table { width: 100%; border-collapse: collapse; background: var(--card); border-top: 4px solid var(--primary); margin: 12px 0; }
  caption { text-align: left; color: var(--muted); font-size: 14px; padding-bottom: 8px; }
  th, td { text-align: left; padding: 11px 14px; border-bottom: 1px solid var(--line); vertical-align: top; font-weight: 600; }
  thead th { font-size: 13px; color: var(--muted); } td { font-variant-numeric: tabular-nums; }
  th:last-child, td:last-child { text-align: right; white-space: nowrap; }
  @media (max-width: 480px) { th, td { padding-inline: 10px; font-size: 15px; } }
  small { display: block; font-weight: 400; font-size: 13px; color: var(--muted); }
  .btn { display: inline-block; background: var(--accent); color: var(--ink); font-weight: 700; padding: 13px 22px; text-decoration: none; margin: 8px 0; }
  footer { border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; }
  footer.in { padding-block: 18px 32px; }
</style>
</head>
<body>
<header><div class="in"><a href="./">${esc(biz.name)}</a>${biz.phone ? `<a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a>` : ""}</div></header>
<main class="in">
${seo.indexable ? "" : '<p class="demo"><strong>Demo page.</strong> The business and every price here are made-up examples, not real local prices.</p>\n'}<h1>${esc(title)}</h1>
<p class="lead">Typical installed prices${seo.pricesAsOf ? ` as of ${esc(seo.pricesAsOf)}` : ""}, from the same price list as our estimator. Your price depends on size, finish, access and what has to come out first.</p>
<a class="btn" href="./">Price your project in 2 minutes</a>
<h2>Prices by project</h2>
${table("New concrete, broom finish, gravel base and grading included, easy truck access.", "Project", rows.map((r) => ({ name: r.label, note: r.ex.size, est: r.est })))}
${cfg.pricing.minimumJob > 0 ? `<p>Our minimum job is ${esc(CE.money(cfg.pricing.minimumJob))}, so small jobs cost more per square foot.</p>` : ""}
<h2>Prices by finish</h2>
${table(`${finishEx.size}, same slab with each finish.`, "Finish", finishes.map((f) => ({ name: f.label, note: f.description, est: f.est })))}
<h2>Common questions</h2>
${faq.map((f) => `<h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p>`).join("\n")}
<a class="btn" href="./">Get your ballpark price</a>
</main>
<footer class="in">${esc(biz.name)}${biz.address ? " · " + esc(biz.address) : ""}${biz.licenseLine ? "<br>" + esc(biz.licenseLine) : ""}</footer>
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
