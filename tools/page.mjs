// The cost guide layout, shared by the concrete builder (build-seo.mjs) and the other trades (build-trades.mjs).
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// "<" is escaped so text from config.json can never close the script tag.
export const jsonLd = (o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 1).replace(/</g, "\\u003c")}\n</script>`;
export const HEX = /^#[0-9a-fA-F]{6}$/;
export const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;700;800&display=swap" rel="stylesheet">`;

// Each range is drawn as a bar on one shared dollar scale, so projects can be compared at a glance.
export const makeTable = (money) => (caption, h1, list) => {
  const top = Math.max(...list.map((r) => r.est.high)), step = [1000, 2000, 2500, 5000, 10000, 20000, 50000, 100000].find((s) => top / s <= 5) || 200000;
  const max = Math.ceil(top / step) * step, at = (n) => ((n / max) * 100).toFixed(1);
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  return `<table style="--grid:${ticks.length - 1}">
<caption>${esc(caption)}</caption>
<thead><tr><th scope="col">${esc(h1)}</th><th scope="col">Typical range</th><td class="axis" aria-hidden="true">${ticks.map((t) => `<i style="left:${at(t)}%">${t >= 1000 ? "$" + t / 1000 + "k" : "$" + t}</i>`).join("")}</td></tr></thead>
<tbody>
${list.map((r) => `<tr><th scope="row">${esc(r.name)}${r.note ? `<small>${esc(r.note)}</small>` : ""}</th><td>${esc(`${money(r.est.low)} – ${money(r.est.high)}`)}</td><td class="bar" aria-hidden="true"><i style="left:${at(r.est.low)}%;width:${at(r.est.high - r.est.low)}%${r.fill ? `;background:${r.fill}` : ""}"></i></td></tr>`).join("\n")}
</tbody>
</table>`;
};


export const costCss = (cfg) => {
  const color = (k, d) => (HEX.test(cfg.branding?.[k] || "") ? cfg.branding[k] : d);
  return `<style>
  :root { --primary: ${color("primary", "#2b2f33")}; --dark: ${color("primaryDark", "#1d2023")}; --accent: ${color("accent", "#f2b705")}; --ink: ${color("accentInk", "#1d2023")}; --bg: ${color("background", "#e3e4e1")}; --card: ${color("card", "#fbfbf9")}; --text: ${color("text", "#22262a")}; --muted: ${color("muted", "#5b6167")}; --line: ${color("line", "#c8cac5")}; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 18px/1.55 Overpass, system-ui, sans-serif; color: var(--text); background: var(--card); }
  h1, h2, h3 { font-weight: 800; line-height: 1.12; margin: 0; letter-spacing: -.02em; text-wrap: balance; }
  h1 { font-size: clamp(38px, 8vw, 68px); line-height: 1; letter-spacing: -.035em; max-width: 13em; }
  h2 { font-size: clamp(28px, 5vw, 38px); margin-bottom: 8px; } h3 { font-size: 21px; margin-bottom: 6px; }
  p { margin: 0 0 12px; max-width: 65ch; } a { color: var(--primary); }
  :focus-visible { outline: 3px solid var(--primary); outline-offset: 3px; }
  .in { max-width: 1160px; margin: 0 auto; padding-inline: 20px; }
  header { background: var(--dark); }
  header .in { display: flex; justify-content: space-between; align-items: center; gap: 14px; min-height: 68px; padding-block: 10px; font-weight: 800; line-height: 1.15; }
  header a { color: #fff; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; } header :focus-visible, .top :focus-visible { outline-color: var(--accent); }
  header a + a { background: var(--accent); color: var(--ink); padding: 7px 14px 5px; border-radius: 3px; white-space: nowrap; }
  .demo { background: var(--accent); color: var(--ink); max-width: none; margin: 0; padding: 9px 20px 7px; font-size: 16px; line-height: 1.35; }
  .top { padding-block: 52px 44px; }
  .top p { font-size: 20px; color: var(--muted); margin: 18px 0 24px; }
  section { padding-block: 44px 12px; }
  .btn { display: inline-block; background: var(--primary); color: #fff; font-weight: 800; font-size: 20px; line-height: 1.2; padding: 17px 26px 13px; text-decoration: none; border-radius: 3px; }
  .btn:hover { background: var(--dark); }
  table { width: 100%; border-collapse: collapse; margin: 20px 0 14px; table-layout: fixed; }
  caption { text-align: left; color: var(--muted); padding-bottom: 14px; }
  th, td { text-align: left; padding: 15px 20px 12px 0; border-top: 1px solid var(--line); vertical-align: middle; font-weight: 800; }
  thead th, thead td { border: 0; padding-block: 0 8px; font-size: 16px; color: var(--muted); font-weight: 600; }
  tbody td { font-variant-numeric: tabular-nums; font-size: 20px; white-space: nowrap; }
  th:nth-child(1) { width: 34%; } th:nth-child(2) { width: 22%; } .axis, .bar { position: relative; padding: 0; }
  .axis i { position: absolute; bottom: 6px; transform: translateX(-50%); font-style: normal; font-size: 15px; white-space: nowrap; } .axis i:last-child { transform: translateX(-100%); } .axis i:first-child { transform: none; }
  .bar { background: repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px calc(100% / var(--grid))); border-right: 1px solid var(--line); }
  .bar i { position: absolute; top: 50%; height: 22px; margin-top: -11px; background: var(--accent); min-width: 6px; box-shadow: inset 0 0 0 1.5px rgba(0,0,0,.3); }
  small { display: block; font-weight: 400; font-size: 16px; line-height: 1.35; color: var(--muted); }
  .faq { display: grid; gap: 26px 56px; margin-top: 22px; } .faq p { margin: 0; }
  .end { margin-top: 48px; background: var(--dark); color: #fff; } .end .in { padding-block: 44px 46px; display: flex; flex-wrap: wrap; gap: 20px 40px; align-items: center; justify-content: space-between; } .end h2 { margin: 0; }
  .end .btn { background: var(--accent); color: var(--ink); } .end :focus-visible { outline-color: var(--accent); }
  footer { color: var(--muted); font-size: 16px; padding-block: 24px 32px; }
  @media (min-width: 760px) { .faq { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 759px) {
    thead { display: none; } table, tbody, caption { display: block; }
    tbody tr { display: grid; grid-template-columns: 1fr auto; border-top: 1px solid var(--line); padding: 13px 0 15px; align-items: start; }
    tbody th, tbody td { border: 0; padding: 0; width: auto !important; } tbody th { padding-right: 14px; } tbody td { font-size: 18px; }
    tbody .bar { grid-column: 1 / -1; height: 16px; margin-top: 9px; background: var(--bg); border: 0; } .bar i { height: 16px; margin-top: -8px; }
  }
</style>`;
};
