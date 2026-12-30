// The cost guide layout, shared by the concrete builder (build-seo.mjs) and the other trades (build-trades.mjs).
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// "<" is escaped so text from config.json can never close the script tag.
export const jsonLd = (o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 1).replace(/</g, "\\u003c")}\n</script>`;
/** Logo and business name for the price guide header. */
export const brand = (biz) => (biz.logoUrl ? `<img src="${esc(biz.logoUrl)}" alt="${biz.logoWithName ? "" : esc(biz.name)}">` : "") + (biz.logoUrl && !biz.logoWithName ? "" : esc(biz.name));
export const HEX = /^#[0-9a-fA-F]{6}$/;
export const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mona+Sans:wght@400..700&display=swap" rel="stylesheet">`;

// Each range is drawn as a bar on one shared dollar scale, so projects can be compared at a glance.
export const makeTable = (money) => (caption, h1, list) => {
  const top = Math.max(...list.map((r) => r.est.high)), step = [1000, 2000, 2500, 5000, 10000, 20000, 50000, 100000].find((s) => top / s <= 5) || 200000;
  const max = Math.ceil(top / step) * step, at = (n) => ((n / max) * 100).toFixed(1);
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  return `<table style="--grid:${ticks.length - 1}">
<caption>${esc(caption)}</caption>
<thead><tr><th scope="col">${esc(h1)}</th><th scope="col">Typical range</th><td class="axis" aria-hidden="true">${ticks.map((t) => `<i style="left:${at(t)}%">${t >= 1000 ? "$" + t / 1000 + "k" : "$" + t}</i>`).join("")}</td></tr></thead>
<tbody>
${list.map((r) => `<tr><th scope="row"${r.photo ? ' class="pic"' : ""}>${r.photo ? `<img src="${r.photo}" alt="" width="96" height="60" loading="lazy"><span>` : ""}${esc(r.name)}${r.note ? `<small>${esc(r.note)}</small>` : ""}${r.photo ? "</span>" : ""}</th><td>${esc(`${money(r.est.low)} – ${money(r.est.high)}`)}</td><td class="bar" aria-hidden="true"><i style="left:${at(r.est.low)}%;width:${at(r.est.high - r.est.low)}%${r.fill ? `;background:${r.fill}` : ""}"></i></td></tr>`).join("\n")}
</tbody>
</table>`;
};


/** The first example again, from three kinds of company (pricing.tiers). */
export const tierSection = (cfg, table, tierList, est, size) => { const list = tierList(cfg, est), t = cfg.pricing.tiers; return list.length ? `<section class="in"><h2>${esc(t.heading)}</h2>
${table(`${size}, from three kinds of company.`, "Company", list.map((x) => ({ name: x.name, note: x.note, est: x })))}
${t.fine ? `<p>${esc(t.fine)}</p>` : ""}</section>\n` : ""; };

export const costCss = (cfg) => {
  const color = (k, d) => (HEX.test(cfg.branding?.[k] || "") ? cfg.branding[k] : d);
  return `<style>
  :root { --primary: ${color("primary", "#2b2f33")}; --dark: ${color("primaryDark", "#1d2023")}; --accent: ${color("accent", "#f2b705")}; --ink: ${color("accentInk", "#1d2023")}; --bg: ${color("background", "#e3e4e1")}; --card: ${color("card", "#fbfbf9")}; --text: ${color("text", "#22262a")}; --muted: ${color("muted", "#5b6167")}; --line: ${color("line", "#c8cac5")}; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 17px/1.55 "Mona Sans", system-ui, sans-serif; color: var(--text); background: var(--card); -webkit-font-smoothing: antialiased; }
  h1, h2, h3 { font-weight: 520; line-height: 1.1; margin: 0; text-wrap: balance; }
  h1 { font-size: clamp(40px, 5.4vw, 76px); line-height: 1; letter-spacing: -.045em; }
  h2 { font-size: clamp(30px, 4vw, 46px); letter-spacing: -.036em; margin-bottom: 10px; } h3 { font-size: 20px; font-weight: 560; line-height: 1.25; letter-spacing: -.016em; margin-bottom: 7px; }
  p { margin: 0 0 12px; max-width: 62ch; } a { color: var(--primary); text-decoration-thickness: 1px; text-underline-offset: 4px; }
  :focus-visible { outline: 2px solid var(--dark); outline-offset: 3px; }
  .in { max-width: 1336px; margin: 0 auto; padding-inline: 20px; }
  header .in { display: flex; justify-content: space-between; align-items: center; gap: 14px; min-height: 68px; padding-block: 10px; font-weight: 600; letter-spacing: -.015em; line-height: 1.15; }
  header a { color: inherit; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; } header a + a { white-space: nowrap; } header a:hover { text-decoration: underline; }
  header img { height: 40px; width: auto; margin-right: 11px; }
  .demo { background: var(--bg); max-width: none; margin: 0; padding: 8px 20px; font-size: 14px; line-height: 1.4; } .demo strong { font-weight: 600; }
  .top { display: grid; background: #e4e4e1; }
  .top .say { padding: 40px 20px 44px; background: var(--card); }
  .top p { font-size: 18px; color: var(--muted); margin: 20px 0 28px; max-width: 34em; }
  .top img { display: block; width: 100%; height: auto; aspect-ratio: 10 / 7; align-self: center; -webkit-mask: linear-gradient(transparent, #000 9% 91%, transparent); mask: linear-gradient(transparent, #000 9% 91%, transparent); }
  section { padding-block: 64px 8px; }
  .btn { display: inline-block; background: var(--primary); color: #fff; font-weight: 560; font-size: 18px; letter-spacing: -.008em; line-height: 1.2; padding: 18px 28px; text-decoration: none; border-radius: 3px; }
  .btn:hover { background: var(--dark); }
  table { width: 100%; border-collapse: collapse; margin: 26px 0 18px; table-layout: fixed; }
  caption { text-align: left; color: var(--muted); padding-bottom: 18px; }
  th, td { text-align: left; padding: 18px 24px 18px 0; border-top: 1px solid var(--line); vertical-align: middle; font-weight: 560; }
  tbody th { font-size: 18px; letter-spacing: -.012em; line-height: 1.3; } .pic { padding-block: 10px; } .pic img { float: left; width: 96px; height: 60px; object-fit: cover; border-radius: 3px; margin-right: 18px; } .pic span { display: flow-root; padding-top: 5px; }
  thead th, thead td { border: 0; padding-block: 0 10px; font-size: 14.5px; color: var(--muted); font-weight: 400; }
  tbody td { font-size: 20px; font-weight: 500; letter-spacing: -.02em; white-space: nowrap; }
  th:nth-child(1) { width: 38%; } th:nth-child(2) { width: 22%; } .axis, .bar { position: relative; padding: 0; }
  .axis i { position: absolute; bottom: 8px; transform: translateX(-50%); font-style: normal; white-space: nowrap; } .axis i:last-child { transform: translateX(-100%); } .axis i:first-child { transform: none; }
  .bar { background: repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px calc(100% / var(--grid))); border-right: 1px solid var(--line); }
  .bar i { position: absolute; top: 50%; height: 10px; margin-top: -5px; background: var(--primary); min-width: 6px; border-radius: 1px; }
  small { display: block; font-weight: 400; font-size: 15px; letter-spacing: 0; line-height: 1.4; color: var(--muted); margin-top: 1px; }
  .faq { display: grid; gap: 0 72px; margin-top: 26px; } .faq div { border-top: 1px solid var(--line); padding: 20px 0 28px; } .faq p { margin: 0; color: var(--muted); }
  .end { margin-top: 72px; background: var(--dark); color: #fff; } .end .in { padding-block: 64px; display: flex; flex-wrap: wrap; gap: 24px 40px; align-items: center; justify-content: space-between; } .end h2 { margin: 0; }
  .end .btn { background: var(--accent); color: var(--ink); } .end :focus-visible { outline-color: var(--accent); }
  footer { color: var(--muted); font-size: 15px; padding-block: 28px 40px; }
  @media (min-width: 760px) { .faq { grid-template-columns: 1fr 1fr; } }
  @media (min-width: 960px) {
    .in, .demo { padding-inline: 48px; } header .in { min-height: 88px; max-width: none; }
    .top { grid-template-columns: 1fr 1.18fr; } .top .say { padding: 88px 56px 96px max(48px, calc((100vw - 1240px) / 2)); align-self: center; }
    section { padding-block: 96px 0; }
  }
  @media (max-width: 759px) {
    .top img { order: -1; }
    thead { display: none; } table, tbody, caption { display: block; }
    tbody tr { display: grid; grid-template-columns: 1fr auto; border-top: 1px solid var(--line); padding: 15px 0 18px; align-items: start; }
    tbody th, tbody td { border: 0; padding: 0; width: auto !important; } tbody th { padding-right: 14px; } .pic img { width: 64px; height: 48px; margin-right: 12px; } .pic span { padding: 0; } tbody td { font-size: 17px; }
    tbody .bar { grid-column: 1 / -1; height: 6px; margin-top: 13px; background: var(--bg); border: 0; } .bar i { height: 6px; margin-top: -3px; }
  }
</style>`;
};
