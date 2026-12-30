/* New buildings for the remodel estimator: barns and shops, home additions and golf simulator rooms.
   Loaded only when one of them is picked. Same axes and units as rooms.js. */
import { T, M, ROOFS, box, flat, group, house, many, mesh, pickup, plane, profile, rng, rod, seams, slab, rect, tex, trees } from "./parts.js";
import { FLOOR, shell, basement, sofa, tv, rug, coffee, dining, pot, stool, bowl, shelves, put, tag, black, steel, oak, walnut, glow, stretch, simulator } from "./rooms.js";
const B3 = (a, b) => new T.Box3(new T.Vector3(...a), new T.Vector3(...b)), BACK = Math.PI / 2;
const RED = () => tex("plain", "#84433a", 9, { roughness: .6 }), LINER = () => tex("plain", "#eceae4", 9, { roughness: .55, bumpScale: .3 }), pine = () => tex("wood", "#c9a270", 3, { roughness: .8 });

// ---------- from outside ----------
function overhead(w, h) { const g = group(box(w + .7, h + .35, .2, M.trim(), 0, 0, 0, .02)), n = Math.max(4, Math.round(h / 2)), q = h / n; for (let i = 0; i < n; i++) { g.add(box(w - .1, q - .07, .14, tex("plain", "#f1efe9", 9), 0, i * q + .05, .12, .03)); if (i === n - 2) for (let k = 0; k < 4; k++) g.add(box(w / 5, q * .5, .06, M.glass(), (k - 1.5) * w / 4.3, i * q + q * .25, .19, .01)); } return tag(g, "doors"); }
function win(w, h) { return group(box(w + .5, h + .5, .16, M.trim(), 0, -.25, 0, .02), box(w, h, .1, M.glass(), 0, 0, .08, 0), box(.09, h, .1, M.trim(), 0, 0, .11, 0), box(w, .09, .1, M.trim(), 0, h / 2, .11, 0)); }
const entry = () => group(box(3.8, 7.3, .18, M.trim(), 0, 0, 0, .02), box(3.1, 6.8, .14, M.door(), 0, .1, .08, .02), box(4.6, .3, 3, M.pale(), 0, -.05, 1.6, .03));
/** A simple gable building, long side toward you. */
function gable(l, w, h, pitch, side, roof, ribs) {
  const g = group(), rise = w / 2 * pitch / 12, ang = Math.atan(pitch / 12), over = 1.1, run = (w / 2 + over) / Math.cos(ang), b = profile([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + rise], [-w / 2, h]], l, side, -l / 2, .02); b.rotation.y = BACK; g.add(b, box(l + .2, .7, w + .2, M.pale(), 0, -.1, 0));
  if (ribs) { const q = []; for (let x = -l / 2 + .75; x < l / 2; x += 1.5) q.push([x, h / 2, w / 2 + .03, 0, .16, h, .1]); for (let z = -w / 2 + .75; z < w / 2; z += 1.5) { const t = h + rise * (1 - Math.abs(z) / (w / 2)); for (const s of [-1, 1]) q.push([s * (l / 2 + .03), t / 2, z, 0, .1, t, .16]); } g.add(many(new T.BoxGeometry(1, 1, 1), side, q)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(.5, h, .5, M.trim(), x * (l / 2 - .1), 0, z * (w / 2 - .1), .02));
  for (const s of [0, Math.PI]) { const p = group(plane(l + 2 * over, run, .35, ROOFS[roof]()), box(l + 2 * over + .06, .5, .14, M.trim(), 0, -.1, .05, .02)); if (roof === "metal") p.add(seams(l + 2 * over, run, .35)); for (const x of [-1, 1]) p.add(box(.16, .6, run, M.trim(), x * (l / 2 + over + .05), -.15, -run / 2, .02)); p.rotation.x = ang; p.position.set(0, h - over * pitch / 12, w / 2 + over); g.add(put(group(p), 0, 0, 0, s)); }
  g.userData.top = h + rise; return g;
}
/** How many overhead doors fit on the long wall, and how wide each is. */
function bays(n, room) { const w = room >= n * 11.5 ? 10 : Math.max(7, Math.min(10, room / Math.max(1, n) - 1.5)); return { n: Math.max(0, Math.min(n, Math.floor((room + .1) / (w + 1.4)))), w }; }
function barnOut(d) {
  const l = d.l, w = d.w, h = d.h, g = gable(l, w, h, 4, RED(), "metal", true), f = w / 2 + .12, side = l > 26 ? 9 : 5, b = bays(d.doors, l - side), dh = Math.min(10, h - 1.6), x0 = -l / 2 + .9; let deep = 0;
  for (let i = 0; i < b.n; i++) g.add(put(overhead(b.w, dh), x0 + (b.w + 1.4) * (i + .5), 0, f));
  const free = b.n * (b.w + 1.4) + .9 - l / 2; g.add(put(entry(), Math.min(l / 2 - 2.6, free + 2.8), 0, f)); for (let x = free + 7.4; x < l / 2 - 2; x += 6.5) g.add(put(win(3, 3), x, 4, f)); for (const z of w > 16 ? [-w / 4, w / 4] : [0]) g.add(put(win(3, 3), l / 2 + .12, 4, z, BACK));
  if (d.porch) { deep = 8; const y = h - 1.2, p = group(box(l + 1, .3, Math.hypot(8.6, 1.8), ROOFS.metal(), 0, 0, 0, .02)); p.rotation.x = Math.atan(1.8 / 8.4); p.position.set(0, y - 1.2, f + 4.2); g.add(p, box(l, .3, deep, FLOOR.concrete(), 0, -.05, f + 4, .03)); const n = Math.max(2, Math.round(l / 10)); for (let i = 0; i <= n; i++) g.add(box(.5, y - 2, .5, pine(), -l / 2 + .4 + i * (l - .8) / n, .2, f + 7.6, .03)); g.add(box(l, .7, .3, pine(), 0, y - 2.5, f + 7.6, .02)); }
  const small = l < 24, E = (small ? 11 : 21) + deep, lw = b.n * (b.w + 1.4) || 5; if (b.n) g.add(slab(rect(x0 - .4, f + deep, x0 + lw, f + deep + (small ? 8 : 13)), .25, M.gravel(), -.2, .04)); if (b.n && !small) g.add(put(pickup("#dfe2e2"), x0 + (b.w + 1.4) * .5, -.05, f + deep + 9.6, -BACK));
  g.add(slab(rect(-l / 2 - 10, -w / 2 - 8, l / 2 + 10, w / 2 + E), 1, M.lawn(), -1.05, .1), trees([[-l / 2 - 5.5, -w / 2 + 1, 15], [l / 2 + 5.5, -w / 2 - 3, 18], ...(small ? [] : [[l / 2 + 6.4, w / 2 + 15, 8]])], 0));
  return { g, labels: [], frame: B3([-l / 2 - 4, 0, -w / 2], [l / 2 + 4, g.userData.top + 1, w / 2 + E - 7]), front: w / 2 + E - 1.4, cam: { az: 28, el: 16, fov: 22 } };
}
function additionOut(d) {
  const l = d.l, w = d.w, h = d.h, hw = Math.max(26, w + 5), hl = 30, g = group(), home = house({ l: hl, w: hw, h: 10, pitch: 7 }), a = tag(gable(l, w, h, 6, tex("siding", "#8fa08f", 5.4, { bumpScale: 2.4 }), "architectural"), "floor"), f = w / 2 + .1; delete a.userData.pick;
  const n = Math.max(1, Math.floor((l - 5) / 5)); for (let i = 0; i < n; i++) a.add(put(win(3.2, 4.8), -l / 2 + 2.9 + i * 5, 2.6, f)); a.add(put(group(box(6.3, 7.3, .18, M.trim(), 0, 0, 0, .02), ...[-1, 1].map((s) => box(2.7, 6.6, .1, M.glass(), s * 1.45, .3, .1, 0))), l / 2 + .1, 0, 0, BACK), slab(rect(l / 2, -Math.min(6, w / 2), l / 2 + 8, Math.min(6, w / 2)), .4, tex("boards", "#b48b60", 6), -.1, .03));
  const X = (l + hl) / 2; put(home, -X + hl / 2, 0, 0); put(a, X - l / 2, 0, hw / 2 - w / 2 - 2); g.add(home, a, slab(rect(-X - 7, -hw / 2 - 6, X + 14, hw / 2 + 9), 1, M.lawn(), -1.05, .1), trees([[X + 9.5, -hw / 2 + 1, 17], [-X - 4, hw / 2 + 4, 8]], 0));
  return { g, labels: [{ p: [X - l / 2, h + 2, hw / 2 - 2], text: "Your addition", dy: -74 }], base: [X - l / 2, hw / 2 - w / 2 - 2], frame: B3([-X + 4, 0, -hw / 2], [X + 8, 21, hw / 2 + 5]), front: hw / 2 + .4, cam: { az: 30, el: 17, fov: 22 } };
}

// ---------- inside a barn ----------
function bench(len) { const g = group(box(len, .2, 2.4, oak(), 0, 3, 1.2, .03), box(len - .3, .12, 2, oak(), 0, .8, 1.2, .02), box(len, 3.4, .1, tex("plain", "#b99a6e", 4), 0, 3.7, .08, .01)); for (let x = -len / 2 + .25; x <= len / 2; x += (len - .5) / 2) for (const z of [.3, 2.1]) g.add(box(.3, 3, .3, pine(), x, 0, z, .02)); const r = rng(43), C = ["#c96f3b", "#4b5a62", "#b94a3a", "#d9a441"]; for (let i = 0; i < len * 1.4; i++) { const x = -len / 2 + .5 + i / 1.4, h = .7 + r() * 1.1; g.add(box(.12, h, .1, flat(C[i % 4]), x, 4.4 + r() * .6, .2, .02), box(.42, .26, .12, steel(), x, 4.4 + h + .2, .2, .03)); } g.add(box(1.2, .8, .9, flat("#b94a3a"), -len * .28, 3.2, 1.1, .06), box(.9, .7, .8, steel(), len * .3, 3.2, 1.5, .08), box(1.6, .9, 1.3, flat("#c9b08a"), len * .1, .92, 1.2, .02)); return g; }
function chest() { const g = group(box(3.4, 4.6, 1.8, flat("#a03a30", { roughness: .3, envMapIntensity: 1.8 }), 0, .4, .95, .06)); for (let i = 0; i < 6; i++) g.add(box(3.1, .62, .06, flat("#b2453a", { roughness: .3 }), 0, .55 + i * .72, 1.88, .02), box(2.5, .07, .08, steel(), 0, 1.02 + i * .72, 1.94, .01)); for (const x of [-1.4, 1.4]) g.add(box(.3, .4, 1.4, M.dark(), x, 0, .95, .05)); return g; }
function saw() { return group(box(2.4, 2.4, 2.2, flat("#4b5a62"), 0, .3, 0, .08), box(5, .2, 3, steel(), 0, 2.75, 0, .03), box(.12, .3, 3, flat("#d9a441"), 1, 2.95, 0, .02), mesh(new T.CylinderGeometry(.5, .5, .05, 36).rotateZ(BACK), steel(), -.1, 2.98, 0), box(1, .16, 7, pine(), .45, 2.96, .4, .01)); }
function mower() { const r = flat("#4f7a45", { roughness: .35, envMapIntensity: 1.7 }), g = group(box(2, 1.3, 2.7, r, 0, 1.2, 1.2, .3), box(1.8, .5, 1.6, flat("#d9b43c"), 0, 1.9, -1, .15), box(1.8, 1.2, .4, flat("#d9b43c"), 0, 2.2, -1.8, .15), box(3.8, .5, 2.2, r, 0, .5, 0, .15), rod([0, 2.3, .1], [0, 3.1, -.3], .06, black()), mesh(new T.TorusGeometry(.5, .06, 10, 30).rotateX(1.2), black(), 0, 3.12, -.32)); for (const [x, z, q] of [[-1.3, -1.2, .85], [1.3, -1.2, .85], [-1.1, 2, .6], [1.1, 2, .6]]) g.add(mesh(new T.CylinderGeometry(q, q, .7, 28).rotateZ(BACK), flat("#2c2f31"), x, q, z)); return g; }
function stack() { const g = group(), r = rng(71); for (const [x, y, z, s] of [[0, 0, 0, 2.4], [2.6, 0, .1, 2.1], [.2, 2.4, 0, 1.9]]) g.add(put(box(s, s, s, flat(r() > .5 ? "#c9a877" : "#b8956a"), 0, 0, 0, .03), x, y, z, r() * .2)); return g; }
function lift(up) { const y = flat("#c9a227", { roughness: .4 }), g = group(); for (const s of [-1, 1]) g.add(box(.9, up + 5.6, .9, y, s * 5, 0, 0, .06), box(1.8, .15, 2.4, y, s * 5, 0, 0, .02), box(2.6, .35, .4, black(), s * 3.6, up + .7, 1.6, .03), box(2.6, .35, .4, black(), s * 3.6, up + .7, -1.6, .03)); g.add(put(pickup("#8f3f36"), 0, up, 0, -BACK)); return g; }
function truss(w, h) { const m = pine(), r = w / 6, g = group(rod([0, h, -w / 2], [0, h, w / 2], .16, m), rod([0, h, -w / 2], [0, h + r, 0], .16, m), rod([0, h, w / 2], [0, h + r, 0], .16, m), rod([0, h, 0], [0, h + r, 0], .1, m)); for (const s of [-1, 1]) g.add(rod([0, h, s * w * .16], [0, h + r * .55, s * w * .22], .09, m), rod([0, h, s * w * .16], [0, h + r, 0], .09, m)); return g; }
function barn(d) {
  const l = d.l, w = d.w, h = d.h, X = -l / 2, Z = -w / 2, raw = d.inside === "shell", fin = d.inside === "finished", labels = [], wall = raw ? RED() : fin ? null : LINER(), golf = d.golf && l >= 14 && w >= 12, gw = Math.min(14, l - 1.4), gx = l / 2 - gw / 2 - .6, b = bays(d.doors, l - (golf ? gw + 2 : l > 26 ? 9 : 3)), dw = b.w + 1.4, dh = Math.min(10, h - 1.6), end = X + 1 + b.n * dw;
  const g = shell(l, w, d.floor, "#e4e0d6", [], { h, wall, raw: !fin });
  if (raw) { for (let x = X + .3; x < l / 2; x += 8) g.add(box(.5, h, .5, pine(), x, 0, Z + .3, .02)); for (let z = Z + 8; z < w / 2; z += 8) g.add(box(.5, h, .5, pine(), X + .3, 0, z, .02)); for (let y = 2.5; y < h; y += 2.5) g.add(box(l, .45, .14, pine(), 0, y, Z + .08, 0), box(.14, .45, w, pine(), X + .08, y, 0, 0)); }
  else if (!fin) { const q = []; for (let x = X + 1; x < l / 2; x += 1.5) q.push([x, h / 2, Z + .03, 0, .1, h, .06]); for (let z = Z + 1; z < w / 2; z += 1.5) q.push([X + .03, h / 2, z, 0, .06, h, .1]); g.add(many(new T.BoxGeometry(1, 1, 1), LINER(), q)); }
  if (!fin) { const n = Math.max(2, Math.round(l / 9)); for (let i = 0; i < n; i++) g.add(put(truss(w, h), X + .4 + i * (l - .8) / (n - 1), 0, 0)); }
  for (let i = 0; i < b.n; i++) g.add(put(overhead(b.w, dh), X + 1 + dw * (i + .5), 0, Z + .16)); if (b.n) labels.push({ p: [X + 1 + dw * .5, dh, Z + .3], text: b.n > 1 ? "Overhead doors" : "Overhead door", pick: "doors", dy: -40, dx: 0 });
  if (golf) { g.add(put(simulator(d.golf, gw, Math.min(h - .6, 9.4), Math.min(16, w - 1)), gx, 0, Z)); labels.push({ p: [gx, Math.min(h - .8, 9), Z + .6], text: "Golf simulator", pick: "sim", dy: -44, dx: 0 }); }
  const bay = X + 1 + dw * .5, room = golf ? gx - gw / 2 : l / 2, big = w >= 23;
  if (d.lift && b.n && w >= 20) { const up = Math.max(1.5, Math.min(5.5, h - 6.8)); g.add(put(lift(up), Math.max(X + 6.2, bay), 0, Z + 11)); labels.push({ p: [Math.max(X + 6.2, bay), up + 6, Z + 11], text: "Car lift", dy: -34, dx: 26 }); }
  else if (d.use === "store" && b.n && big) g.add(put(pickup("#dfe2e2"), bay, 0, Z + 11.4, -BACK));
  if (d.use === "store") { const bx = room - 4; if (!golf && l > 22) g.add(put(stack(), l / 2 - 5.4, 0, Z + 2), put(shelves(), l / 2 - 10.4 > end + 2 ? l / 2 - 10.4 : l / 2 - 5, 0, l / 2 - 10.4 > end + 2 ? Z : Z + 1e-3)); if (b.n > 1 && w > 18 && end - dw * .5 < room - 1) g.add(put(mower(), X + 1 + dw * 1.5, 0, Z + 7)); else if (!golf && w > 14) g.add(put(mower(), bx, 0, Z + 9)); if (!golf && l > 34) g.add(put(stack(), l / 2 - 6, 0, Z + w * .6)); }
  if (d.use === "shop") { const len = Math.min(14, w - 5), tx = golf ? Math.min(gx - gw / 2 - 3.4, 0) : Math.max(end - dw * .3, l * .12); if (!d.lift || bay - 6.2 > X + 3) g.add(put(bench(len), X, 0, Z + 2 + len / 2, BACK)); else if (!golf) g.add(put(bench(Math.min(12, l / 2 - end - 1 > 5 ? l / 2 - end - 1 : 5)), (end + l / 2) / 2, 0, Z)); if (!golf) { g.add(put(chest(), l / 2 - 2.4, 0, Z + (d.lift ? 5 : 0)), d.lift && tx < bay + 9 ? group() : put(saw(), tx, 0, w * .12)); if (!d.lift && l / 2 - end > 12) g.add(put(bench(Math.min(9, l / 2 - end - 6)), (end + l / 2) / 2 - 2, 0, Z)); } }
  if (d.use === "hang") { const lz = Z + w * .56, wide = room - X; g.add(put(tv(), X, 0, lz, BACK), put(rug(8, 9, "#d6c7ad", "#8d6e57"), X + Math.min(6, wide * .4), 0, lz)); if (wide > 11) g.add(put(sofa(Math.min(8, w * .35)), X + Math.min(10.4, wide * .72), 0, lz, -BACK), put(coffee(), X + Math.min(6, wide * .4), .07, lz, BACK)); if (!golf && l >= 28) { g.add(put(rug(8, 8, "#c8cdbf", "#7f8b74"), l / 2 - 7, 0, w * .1), put(dining(), l / 2 - 7, .07, w * .1)); } g.add(put(pot(4.6), X + 1.6, 0, Z + 1.8)); if (golf && w > 24) g.add(table2(gx, w / 2 - 3.6)); }
  labels.push({ p: [l * .16, .02, w * .4], text: "Floor", pick: "floor", dx: 38, dy: 28 }); return { g, labels, peak: fin ? 0 : w / 6 };
}
/** A tall table with stools, for whoever is waiting to hit. */
function table2(x, z) { const g = group(box(5, .16, 1.7, oak(), 0, 3.3, 0, .04), box(.3, 3.3, 1.2, black(), -1.9, 0, 0, .02), box(.3, 3.3, 1.2, black(), 1.9, 0, 0, .02), bowl(1, 3.46, 0)); for (const k of [-1.3, 1.3]) g.add(put(stool(), k, .3, 1.7)); return put(g, x, 0, z); }

/** A simulator room on its own: one you have, or a new addition. */
function golfRoom(d) {
  const l = d.l, w = d.w, h = d.h, X = -l / 2, Z = -w / 2, g = shell(l, w, d.floor, "#56645e", [], { h }), gw = Math.max(8, Math.min(15, l - .8)), off = l > 21 ? l / 2 - gw / 2 - 1 : 0, labels = [];
  g.add(put(simulator(d.golf, Math.min(gw, l - .3), h - .6, Math.min(16, w - .6)), off, 0, Z));
  if (l > 21) { const lz = Z + w * .5; g.add(put(rug(6, 8, "#d6c7ad", "#8d6e57"), X + 5, 0, lz), put(sofa(Math.min(7, w * .45)), X + 1.8, 0, lz, BACK), put(coffee(), X + 5.6, .07, lz, BACK), put(pot(4.4), X + 1.6, 0, Z + 1.6)); } else if (w > 18.5 && !d.bar) { const q = table2(X + 1.2, w / 2 - 3.4); q.rotation.y = BACK; g.add(q); }
  if (d.bar && w > 13) { const b = Math.min(7, w * .35), q = stretch({ cabinets: "custom", counters: "granite", splash: true }, b, { fixed: [{ k: "sink", w: 2, at: b / 2 }] }); q.traverse((o) => { delete o.userData.pick; }); if (l > 14) { g.add(put(q, X, 0, w / 2 - .4, BACK)); labels.push({ p: [X + 1, 7.4, w / 2 - b / 2], text: "Wet bar", dy: -40, dx: 0 }); } }
  labels.push({ p: [off, h - 1.2, Z + .6], text: "Simulator", pick: "sim", dy: -48, dx: 0 }, { p: [off + gw * .36, .1, w * .32], text: "Floor", pick: "floor", dx: 34, dy: 30 }); return { g, labels };
}

/** Outside while they size it (view "over"), then inside. */
export function build(d) {
  const l = d.l, w = d.w, out = d.view === "over" && d.where !== "room", b = out ? (d.where === "barn" ? barnOut : additionOut)(d) : d.where === "barn" ? barn(d) : d.kind === "golf" ? golfRoom(d) : basement({ ...d, kind: "addition" });
  const [cx, cz] = b.base || [0, 0], z = out ? Math.max(b.front - (d.where === "barn" ? 0 : 0), cz + w / 2 + 1.2) : w / 2 + Math.max(.9, w * .06), x = l / 2 + Math.max(.9, l * .05);
  const dims = d.dims && d.view === "over" ? [{ a: [cx - l / 2, .1, z], b: [cx + l / 2, .1, z], text: d.fmt(l) + " ft", side: 1 }, { a: [cx + x + (out && d.where !== "barn" ? 8 : 1), .1, cz + w / 2], b: [cx + x + (out && d.where !== "barn" ? 8 : 1), .1, cz - w / 2], text: d.fmt(w) + " ft", side: 1 }] : [];
  const over = d.view === "over", top = d.h + (b.peak || 0), wide = l > 26 || d.where === "barn";
  return { scene: d.where + d.kind + (out ? "out" : d.view), root: b.g, picks: true, clear: true, labels: over ? b.labels.filter((q) => !q.pick) : b.labels, dims, swing: 22, key: [.42, .8, .62],
    frame: out ? b.frame : B3([-l / 2 - .5, 0, -w / 2 - .5], [l / 2 + (over ? 1 : 0), over ? top : top * .96, w / 2 + (over ? 1 : wide ? 0 : -Math.min(3, w * .25))]), pad: out ? .95 : over ? .93 : wide ? .97 : 1.02,
    cam: out ? b.cam : over ? { az: 25, el: 34, fov: 20 } : wide ? { az: 25, el: 27, fov: 22 } : { az: 22, el: 16, fov: 30 } };
}
