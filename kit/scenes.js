/* The scale models: one function per estimator. Each takes plain numbers from the form and returns a
   spec for stage.js: { scene, root, frame, cam, labels, dims, picks }. One unit is one foot. */
import { T, M, ROOFS, box, feet, figure, finish, flat, group, house, many, mesh, pickup, plane, plinth, profile, rect, rng, rod, seams, slab, table, tex, trees, tube } from "./parts.js";
const V = (x, y, z) => new T.Vector3(x, y, z), B3 = (a, b) => new T.Box3(V(...a), V(...b));
const tag = (o, k) => { o.userData.pick = k; return o; };

// ---------- concrete ----------
const LOT = { patio: [rect(-43, -19, -25, -3), [-34, .6, -11]], driveway: [rect(25, 14, 41, 38), [33, .5, 27]], garage_floor: [rect(22.6, -9.4, 43.400, 14), [33, .6, 5]], apron: [[[25, 42], [41, 42], [44, 48], [22, 48]], [33, .4, 45]], sidewalk: [[[-2, 20], [2, 20], [2, 26], [25, 26], [25, 30], [-2, 30]], [11, .5, 28]], steps: [null, [-3, 1.4, 17.5]] };
const LOTNAME = { patio: "Patio", driveway: "Driveway", garage_floor: "Garage", apron: "Apron", sidewalk: "Walk", steps: "Steps" };
const LOTLINE = { patio: [0, 0], driveway: [0, 0], garage_floor: [0, 0], apron: [0, 0], sidewalk: [0, 0], steps: [-46, 18] };
function lot(d) {
  const g = group(slab(rect(-52, -27, 52, 60), 2.4, M.base(), -2.74, .14), slab(rect(-51.6, -26.6, 51.6, 47.6), .2, M.lawn(), -.2, .03), slab(rect(-51.6, 48.4, 51.6, 59.6), .16, M.road(), -.3, .02), box(103.2, .5, .7, M.pale(), 0, -.3, 48.05), slab(rect(-51.6, 38, 51.6, 42), .22, M.pale(), -.06, .03));
  g.add(many(new T.BoxGeometry(4, .02, .4), M.trim(), Array.from({ length: 10 }, (_, i) => [-46 + i * 10.2, -.12, 54, 0])));
  const h = house({ l: 44, w: 28, h: 9.5, pitch: 5 }); g.add(h);
  // Garage with the roof lifted off, so the floor shows
  g.add(box(.7, 9.5, 24, M.plaster(), 43.650, 0, 2.2), box(21.6, 9.5, .7, M.plaster(), 32.6, 0, -9.7), box(2.6, 9.5, .7, M.plaster(), 23.300, 0, 14), box(2.6, 9.5, .7, M.plaster(), 42.6, 0, 14));
  const accent = flat(d.accent, { roughness: .6 });
  for (const k of d.types) {
    const p = LOT[k]; if (!p) continue; const on = d.sel === k, m = on ? finish("broom") : M.pale();
    if (k === "steps") { const s = group(); for (let i = 0; i < 3; i++) s.add(box(7, .55, 6 - i * 1.500, m, 0, i * .55, 17 - i * .75)); if (on) s.add(box(7.8, .3, 6.8, accent, 0, -.02, 17.2)); g.add(tag(s, k)); continue; }
    const s = group(slab(p[0], on ? .55 : .34, m, 0, .05));
    if (on) { const o = p[0], c = o.reduce((a, q) => [a[0] + q[0] / o.length, a[1] + q[1] / o.length], [0, 0]); s.add(slab(k === "sidewalk" ? [[-2.6, 19.4], [2.6, 19.4], [2.6, 25.400], [25, 25.400], [25, 30.6], [-2.6, 30.6]] : o.map((q) => [q[0] + Math.sign(q[0] - c[0]) * .7, q[1] + Math.sign(q[1] - c[1]) * .7]), .36, accent, -.02, .05)); }
    g.add(tag(s, k));
  }
  g.add(trees([[-44, 6, 15], [-38, 34, 13], [-14, 35, 9], [48, -20, 14], [8, -22.500, 10], [-20, -23, 12], [47.500, 30, 12]]));
  return { scene: "lot", root: g, frame: B3([-52, -2, -27], [52, 6, 60]), pad: .97, cam: { az: -24, el: 42, fov: 20 }, picks: true, swing: 40, labels: d.types.filter((k) => LOT[k]).map((k) => ({ p: LOT[k][1], text: LOTNAME[k], pick: k, dx: LOTLINE[k][0], dy: LOTLINE[k][1] })) };
}
function plan(d) {
  const gap = 3, tw = d.rects.reduce((a, r) => a + r.w, 0) + gap * (d.rects.length - 1), th = Math.max(...d.rects.map((r) => r.h)), m = Math.max(4.5, Math.max(tw, th) * .15), g = plinth(-tw / 2 - m, -th / 2 - m, tw / 2 + m, th / 2 + m, Math.max(1.6, tw * .045)), t = .42, dims = [], labels = [], fin = finish(d.finish, d.sealing), k = Math.max(tw, th);
  let x = -tw / 2, scaled = false;
  d.rects.forEach((r) => {
    const cx = x + r.w / 2; g.add(slab(rect(x, -r.h / 2, x + r.w, r.h / 2), t, fin, 0, .05));
    if (d.border) { const e = Math.min(1.3, r.h * .16), b = finish(d.finish === "stamped_colored" ? "stamped" : "stamped_colored"); for (const s of [-1, 1]) g.add(slab(rect(x + .02, s * (r.h / 2 - e / 2) - e / 2 + .02, x + r.w - .02, s * (r.h / 2 - e / 2) + e / 2 - .02), .05, b, t, .01), slab(rect(cx + s * (r.w / 2 - e / 2) - e / 2 + .02, -r.h / 2 + e, cx + s * (r.w / 2 - e / 2) + e / 2 - .02, r.h / 2 - e), .05, b, t, .01)); }
    const nx = Math.ceil(r.w / 10), ny = Math.ceil(r.h / 10), j = flat(d.saw_cut ? "#5d5f5b" : "#a9a8a1"), lw = d.saw_cut ? .16 : .07;
    if (d.saw_cut) { for (let i = 1; i < nx; i++) g.add(mesh(new T.BoxGeometry(lw, .02, r.h - .1), j, x + r.w * i / nx, t + .058, 0)); for (let i = 1; i < ny; i++) g.add(mesh(new T.BoxGeometry(r.w - .1, .02, lw), j, cx, t + .058, -r.h / 2 + r.h * i / ny)); }
    if (d.drainage) { g.add(box(.7, .04, r.h - .3, M.dark(), x + r.w - .6, t, 0, .01), many(new T.BoxGeometry(.62, .05, .1), M.steel(), Array.from({ length: Math.floor((r.h - .5) / .22) }, (_, i) => [x + r.w - .6, t + .05, -r.h / 2 + .35 + i * .22, 0]))); }
    if (!scaled && d.car && r.w > 20 && r.h > 8) { const c = pickup(); c.position.set(cx, t, 0); g.add(c); scaled = true; }
    if (!scaled && d.table && r.h > 9) { const c = table(); c.position.set(cx, t, 0); g.add(c); scaled = true; }
    const zf = r.h / 2 + m * .42; if (r.only) labels.push({ p: [cx, t, zf], text: r.only }); else { dims.push({ a: [x, .1, zf], b: [x + r.w, .1, zf], text: d.fmt(r.w) + " ft", side: 1 }); if (d.rects.length === 1) dims.push({ a: [x - m * .42, .1, -r.h / 2], b: [x - m * .42, .1, r.h / 2], text: d.fmt(r.h) + " ft", side: 1 }); else labels.push({ p: [x + .8, t, r.h / 2 - 1.6], text: d.fmt(r.h) + " ft", anchor: "start" }); }
    x += r.w + gap;
  });
  const q = k * .24 + 3; g.add(trees([[tw / 2 + m * .45, -th / 2 - m * .35, q], [-tw / 2 - m * .4, -th / 2 - m * .4, q * .8]]));
  return { scene: "plan", root: g, frame: B3([-tw / 2 - m, -1, -th / 2 - m], [tw / 2 + m, 4, th / 2 + m]), pad: .95, cam: { az: -27, el: 36, fov: 18 }, dims, labels };
}
function stairs(d) {
  const n = d.count, w = d.width, run = 11 / 12, rise = 7 / 12, land = 2.8, H = n * rise, L = land + (n - 1) * run, half = Math.max(w / 2 + 4, 6.5), wallH = H + 8.6, g = plinth(-half, -2.6, half, L + 3.2, 1.1), m = finish(d.finish);
  g.add(box(half * 2 - .5, wallH, 1.6, M.wall(), 0, 0, -1.150), box(Math.min(w, 4) + .7, 7.3, .2, M.trim(), 0, H, -.3), box(Math.min(w, 4), 6.9, .16, M.door(), 0, H, -.22));
  let z = L; for (let i = 0; i < n; i++) { const dz = z + .35; g.add(box(w, rise - .02, dz, m, 0, i * rise, dz / 2 - .35, .04)); z -= i === n - 1 ? 0 : run; }
  if (d.rebar) g.add(rod([w / 2 + .04, H - .3, .5], [w / 2 + .04, .3, L - .5], .05, M.rust()), rod([w / 2 + .04, .3, .3], [w / 2 + .04, .3, L - .4], .05, M.rust()));
  return { scene: "stairs", root: g, frame: B3([-half, -1, -2], [half, Math.min(wallH, H + 7.500), L + 3]), pad: .92, cam: { az: -36, el: 20, fov: 20 }, dims: [{ a: [-w / 2, .05, L + .6], b: [w / 2, .05, L + .6], text: d.fmt(w) + " ft wide", side: 1 }], labels: [] };
}
function cut(d) {
  const W = 7.4, D = 4.6, th = d.thickness / 12, gr = d.gravel ? .4 : 0, soil = 1.05, x0 = -W / 2, g = group(), y1 = soil, y2 = soil + gr, y3 = y2 + th, m = finish(d.finish), xc = .75, xr = 1.75, xg = 2.75, col = { colored: "#bf9a7c", stamped_colored: "#ad8568" }[d.finish] || "#bdbcb6";
  g.add(box(W, soil, D, M.soil(), 0, 0, 0, .04), box(W / 2 - xg - .04, .1, D - .04, M.lawn(), (W / 2 + xg) / 2, soil - .02, 0, .02));
  if (gr) g.add(box(xg - x0, gr, D - .02, M.gravel(), (x0 + xg) / 2, y1, 0, .04));
  g.add(box(xc - x0, th - .05, D - .04, tex("plain", col, 3), (x0 + xc) / 2, y2, 0, .02), box(xc - x0, .055, D - .02, m, (x0 + xc) / 2, y3 - .055, 0, .015));
  const y = y2 + th * .45, labels = [], r = rng(77);
  if (d.reinforcement === "rebar") { for (let i = 0; i < 4; i++) g.add(rod([x0 - .1, y, -D / 2 + .7 + i * 1.070], [xr + .3, y, -D / 2 + .7 + i * 1.070], .034, M.rust())); for (const x of [1.15, 1.75]) g.add(rod([x, y + .06, -D / 2 + .4], [x, y + .06, D / 2 - .4], .034, M.rust())); for (let i = 0; i < 3; i++) g.add(rod([-2.8 + i * 1.3, y + .06, D / 2 - .3], [-2.8 + i * 1.3, y + .06, D / 2 + .05], .036, M.rust())); }
  if (d.reinforcement === "wire_mesh") { for (let i = 0; i < 9; i++) g.add(rod([x0 - .05, y, -D / 2 + .3 + i * .5], [xr + .2, y, -D / 2 + .3 + i * .5], .015, M.steel())); for (let i = 0; i < 3; i++) g.add(rod([.98 + i * .45, y + .02, -D / 2 + .2], [.98 + i * .45, y + .02, D / 2 - .2], .015, M.steel())); }
  if (d.reinforcement === "fiber") { const l = []; for (let i = 0; i < 260; i++) { const f = i % 3 ? [x0 + .1 + r() * (xc - x0 - .2), y2 + .03 + r() * (th - .12), D / 2 - .015] : [xc + .005, y2 + .03 + r() * (th - .12), -D / 2 + .1 + r() * (D - .2)]; const q = [...f, i % 3 ? 0 : Math.PI / 2, 1, 1, 1]; q.rz = r() * 3.1; l.push(q); } g.add(many(new T.BoxGeometry(.13, .009, .012), flat("#f6f6f3"), l)); }
  labels.push({ p: [-1.6, y3, -.6], text: d.names.finish, dx: -34, dy: -96, anchor: "middle" }, { p: [-1.9, y2 + th * .5, D / 2], text: d.thickness + '" concrete', dx: -30, dy: 96, anchor: "middle" });
  if (d.names.reinforcement) labels.push(d.reinforcement === "fiber" ? { p: [xc, y2 + th * .6, .6], text: d.names.reinforcement, dx: 70, dy: -92, anchor: "middle" } : { p: [xr, y + .06, -.8], text: d.names.reinforcement, dx: 46, dy: -84, anchor: "middle" });
  if (gr) labels.push({ p: [xg - .6, y2, 1.2], text: "Gravel base", dx: 26, dy: 116, anchor: "middle" });
  return { scene: "cut", root: g, frame: B3([x0, .1, -D / 2], [W / 2, y3 + .3, D / 2]), pad: .84, cam: { az: 24, el: 30, fov: 18 }, labels, dims: [] };
}
export const concrete = (d) => ({ lot, plan, stairs, cut })[d.kind](d);

// ---------- fence ----------
const CEDAR = ["#c3a27d", "#b5936e", "#cfb08c", "#ab8762", "#c7a684", "#bb9a78"], STAIN = ["#7f5538", "#704829", "#8b6042", "#785033"], TAU = Math.PI * 2;
const post = (d) => d.mat === "vinyl" ? flat("#f8f7f4", { roughness: .4 }) : d.mat === "aluminum" || d.mat === "coated" ? flat("#24272a", { roughness: .45 }) : d.mat === "chain" ? M.steel() : tex("wood", d.stain ? "#7a4b2b" : "#b58a60", 2);
/** Straight fence along x from 0 to len, with posts every bay. gate: [start, width] leaves an opening. */
export function fence(d, len, o = {}) {
  const g = group(), h = d.h, r = rng(o.seed || 7), n = Math.max(1, Math.round(len / 8)), bay = len / n, wood = d.mat === "wood", tones = d.stain ? STAIN : CEDAR, B = [], rails = [], pm = post(d), bm = wood ? tex("wood", "#ffffff", 2) : pm, grade = o.grade || 0;
  const inGate = (x) => o.gate && x > o.gate[0] - .02 && x < o.gate[0] + o.gate[1] + .02, k = o.coarse || 1;
  for (let i = 0; i < n; i++) {
    const x0 = i * bay, y = i * grade; let from = x0, to = x0 + bay;
    if (o.gate && o.gate[0] >= x0 - .01 && o.gate[0] < to) { if (o.gate[0] - x0 < .1) from = Math.min(to, x0 + o.gate[1]); else to = o.gate[0]; }
    const w = to - from; if (w < .3) continue; const c = (from + to) / 2;
    if (d.style === "privacy") { const bw = (wood ? .46 : .58) * k, q = Math.max(1, Math.round(w / bw)), s = w / q; for (let j = 0; j < q; j++) { const e = wood ? r() * .05 : 0; B.push([from + (j + .5) * s, y + .12 + (h - .15 + e) / 2, .12, 0, s - .025, h - .15 + e, .075, wood ? tones[Math.floor(r() * tones.length)] : "#f8f7f4"]); } if (wood) for (const u of [.12, .5, .88]) rails.push([c, y + h * u, 0, 0, w, .3, .14]); else rails.push([c, y + h - .08, .1, 0, w, .3, .2], [c, y + .3, .1, 0, w, .4, .2]); }
    if (d.style === "picket") { const q = Math.round(w / (.52 * k)), s = w / q; for (let j = 0; j < q; j++) B.push([from + (j + .5) * s, y + .15, .1, 0, 1, h - .15, 1, wood ? tones[Math.floor(r() * tones.length)] : "#f8f7f4"]); for (const u of [.22, .78]) rails.push([c, y + h * u, 0, 0, w, .28, .13]); }
    if (d.style === "aluminum") { const q = Math.round(w / (.4 * k)), s = w / q; for (let j = 0; j < q; j++) B.push([from + (j + .5) * s, y + .15 + (h - .2) / 2, 0, 0, .06, h - .2, .06, "#24272a"]); for (const u of [.1, .86, .97]) rails.push([c, y + h * u, 0, 0, w, .12, .1]); }
    if (d.style === "chain") { const p = feet(new T.PlaneGeometry(w, h - .1)); p.translate(c, y + h / 2, .04); g.add(mesh(p, tex("mesh", "x", .42 * k, { transparent: false, alphaTest: .4, side: T.DoubleSide, color: d.mat === "coated" ? "#25282a" : "#c5cbcf", metalness: d.mat === "coated" ? .1 : .7, roughness: .45, envMapIntensity: 2.4 }))); g.add(rod([from, y + h, 0], [to, y + h, 0], .07, pm)); }
    if (d.style === "rail") for (const u of h < 3.5 ? [.42, .86] : [.24, .56, .9]) { const e = rod([from - .3, y + h * u + r() * .08, 0], [to + .3, y + h * u + r() * .08, 0], .17, tex("wood", tones[Math.floor(r() * tones.length)], 2)); e.scale.z = .72; g.add(e); }
  }
  if (B.length) { let q = new T.BoxGeometry(1, 1, 1); if (d.style === "picket") { const s = new T.Shape(); [[-.15, 0], [.15, 0], [.15, .945], [0, 1], [-.15, .945]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); q = new T.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false }); } g.add(many(wood ? feetScaled(q, d, h) : q, wood ? tex("wood", "#ece2d5", 2) : bm, B)); }
  if (rails.length) g.add(many(new T.BoxGeometry(1, 1, 1), pm, rails));
  const round = d.style === "chain", P = [], caps = [];
  for (let i = 0; i <= n; i++) if (!inGate(i * bay) || i === 0 || o.gate && Math.abs(i * bay - o.gate[0]) < .1) P.push([i * bay, i * grade]);
  if (o.gate) P.push([o.gate[0] + o.gate[1], Math.floor(o.gate[0] / bay) * grade]);
  for (const [x, y] of P) { const top = h + (d.style === "privacy" ? .28 : .16) + grade * .5; g.add(round ? rod([x, y - .4, 0], [x, y + top, 0], .1, pm) : box(d.mat === "aluminum" ? .2 : .33, top + .5, d.mat === "aluminum" ? .2 : .33, pm, x, y - .5, d.style === "privacy" && wood ? -.12 : 0, .02)); if (d.caps) caps.push([x, y + top + .12, d.style === "privacy" && wood ? -.12 : 0, Math.PI / 4]); }
  if (caps.length) g.add(many(new T.CylinderGeometry(.03, .32, .24, 4), flat("#2b2f32", { roughness: .4, metalness: .4 }), caps));
  if (d.guard) { const p = feet(new T.PlaneGeometry(len, 1)); p.translate(len / 2, .35, .22); g.add(mesh(p, tex("mesh", "x", .3, { alphaTest: .4, side: T.DoubleSide, color: "#7f878c" }))); }
  return g;
}
function feetScaled(g, d, h) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = p.getX(i) * (d.style === "picket" ? 1 : .46) + p.getZ(i) * .1; a[i * 2 + 1] = p.getY(i) * h; } q.setAttribute("uv", new T.BufferAttribute(a, 2)); return q; }
function stakes(len) { const n = Math.max(2, Math.round(len / 10)), l = []; for (let i = 0; i <= n; i++) l.push([len * i / n, 1.1, 0, 0]); return group(many(new T.BoxGeometry(.22, 2.2, .22), M.trim(), l), rod([0, 1.900, 0], [len, 1.900, 0], .035, M.trim())); }
function yard(d) {
  const W = d.back || Math.max(64, d.front + 40), D = Math.max(d.left, d.right) || Math.round(W * .62), hl = Math.max(20, Math.min(44, W - (d.front || 16))), hw = 26, g = plinth(-W / 2 - 9, -D - 9, W / 2 + 9, 26, Math.max(2, W * .03)), any = d.picked, c = Math.max(1, (W + D) / 170), side = (x, z, rot, len, on) => { const f = any && on ? fence(d, len, { seed: 7 + len, coarse: c }) : stakes(len); f.position.set(x, 0, z); f.rotation.y = rot; g.add(f); };
  const all = d.total > 0, gap = (W - hl) / 2;
  side(-W / 2, 0, Math.PI / 2, D, all || d.left); side(-W / 2, -D, 0, W, all || d.back); side(W / 2, 0, Math.PI / 2, D, all || d.right);
  if (gap > 1) { side(-W / 2, 0, 0, gap, all || d.front); side(hl / 2, 0, 0, gap, all || d.front); }
  const h = house({ l: hl, w: hw, h: 9.5, pitch: 6 }); h.position.z = 5; g.add(h);
  g.add(trees([[-W / 2 + 8, -D + 9, 15], [W / 2 - 10, -D + 13, 12], [W / 2 + 4, 17, 11], [-W / 2 - 3, 19, 10], [W * .1, -D * .62, 11]])); g.add(slab(rect(-2, 18, 2, 26), .16, M.pale(), 0, .02));
  const ft = (v, s) => (v ? s + ", " + d.fmt(v) + " ft" : s), y = d.h + 1.5;
  const labels = all ? [{ p: [0, y, -D], text: d.fmt(d.total) + " ft in all", dy: -30 }] : [{ p: [0, y, -D], text: ft(d.back, "Back"), dy: -26 }, { p: [-W / 2, y, -D / 2], text: ft(d.left, "Left"), dx: -18, dy: -24 }, { p: [W / 2, y, -D * .4], text: ft(d.right, "Right"), dx: 18, dy: -24 }, { p: [-W / 2 + gap / 2, y - 1, 0], text: ft(d.front, "Front"), dx: -10, dy: 60, anchor: "middle" }];
  return { scene: "yard", root: g, frame: B3([-W / 2 - 9, -1, -D - 9], [W / 2 + 9, 11, 26]), pad: .93, cam: { az: -28, el: 38, fov: 20 }, labels, dims: [] };
}
function bays(d) {
  const L = 24, grade = { flat: 0, some: .42, steep: 1.05 }[d.slope] || 0, g = group(), x0 = -13, x1 = 17.5, z1 = -11, deep = 3.7, gy = (x) => grade * (Math.max(-13, Math.min(17.5, x)) + 8) / 8;
  const pts = [[x0, -deep], [x1, -deep], [x1, gy(x1)], [x0, gy(x0)]]; g.add(profile(pts, -z1, M.soil(), z1, .04));
  const top = profile([[x0, gy(x0)], [x1, gy(x1)], [x1, gy(x1) + .16], [x0, gy(x0) + .16]], -z1 - .02, M.lawn(), z1, .02); g.add(top);
  const gate = d.gates ? [8, d.wide ? 8 : 4] : null, f = fence(d, L, { seed: 11, grade, gate }); f.position.set(-12, .16, -.42); g.add(f);
  if (gate) { const q = { ...d, caps: false, guard: false, h: d.h - .22 }, w = gate[1] - .3, l = fence(q, w, { seed: 23, gate: null }); l.children.filter((c) => c.geometry && c.geometry.type === "RoundedBoxGeometry").forEach((c) => { c.visible = false; }); l.position.set(-4 + .15, .16 + grade + .1, -.42); const dk = d.mat === "vinyl" ? M.steel() : flat("#2b2f32", { roughness: .4, metalness: .4 }), y = grade + .16, F = .22; g.add(l, rod([-3.8, y + .4, F - .42], [-4 + gate[1] - .2, y + d.h - .5, F - .42], .05, dk), box(.12, .9, .14, dk, -4 + gate[1] - .35, y + d.h * .5, F - .4, .02)); for (const u of [.18, .82]) g.add(box(1.1, .16, .1, dk, -3.5, y + d.h * u, F - .42, .02)); }
  const feetAt = [-12, -4, 4, 12]; if (gate) feetAt[2] = gate[1] === 8 ? 4 : 4, gate[1] === 4 && feetAt.push(0);
  for (const x of feetAt) { const y = gy(x) - .1; g.add(mesh(new T.CylinderGeometry(.62, .56, 2.7, 32), M.pale(), x, y - 1.35, -.12), box(.34, 2.2, .34, post(d), x, y - 2.200, .36, .02)); }
  const p = figure(); p.position.set(14.8, gy(14.8) + .16, -2); p.rotation.y = -.15; g.add(p); g.add(trees([[-9, -8.5, 11], [15, -9, 9.5]], gy(-9) + .1));
  const yR = gy(12) + .16;
  return { scene: "bays", root: g, frame: B3([x0, -deep, -4], [x1, Math.max(d.h, 5.8) + gy(12) + .6, .4]), pad: .93, cam: { az: -17, el: 11, fov: 18 }, key: [-.5, .72, .62], swing: 26, dims: [{ a: [13, yR, -.4], b: [13, yR + d.h - grade * .5, -.4], text: d.h + " ft", side: -1 }], labels: [{ p: [feetAt[1], gy(-4) - 1.6, .6], text: "Posts set in concrete", dx: 40, dy: 34, light: true }, ...(gate ? [{ p: [-4 + gate[1] / 2, grade + d.h + .2, -.3], text: "Gate", dy: -34 }] : [])] };
}
export const fenceModel = (d) => (d.kind === "yard" ? yard(d) : bays(d));

// ---------- roof ----------
function roofHouse(d) {
  const l = d.l, w = d.w, H = d.garage ? 9 : d.stories * 9 + .5, m = Math.max(7, l * .16), h = house({ l, w, h: H, pitch: d.pitch, roof: d.material, garage: d.garage, stories: d.stories }), g = group(plinth(-l / 2 - m, -w / 2 - m * .8, l / 2 + m, w / 2 + m * 1.1, Math.max(1.5, l * .035)), h), s = h.userData.slope, u = h.userData, on = (o, x, v) => { o.position.x = x; o.position.z = -u.run * v; o.position.y += u.t; s.add(o); };
  for (let i = 0; i < d.skylights; i++) on(group(box(2.6, .4, 4, M.dark(), 0, 0, 0, .05), box(2.2, .1, 3.6, M.glass(), 0, .36, 0, .02)), -l * .3 + i * l * .17, .55);
  for (let i = 0; i < d.chimneys; i++) { const x = l * (.27 - i * .5), y = u.top - 3; g.add(box(2.8, 7.4, 2.4, tex("plain", "#a9634b", 3, { bumpScale: 3 }), x, y, 2.3), box(3.4, .4, 3, M.pale(), x, y + 7.300, 2.3), box(1.2, .8, 1.2, flat("#b5795c"), x, y + 7.7, 2.3), box(3.3, .8, 2.9, M.steel(), x, y + .9, 2.3)); }
  if (d.ridgeVent) { const v = box(l + 1, .4, 1.5, M.dark(), 0, u.top + .32, 0, .12); g.add(v); }
  const ey = H - d.pitch / 12, ez = w / 2 + 1;
  if (d.gutters || d.guards) for (const z of [1, -1]) { g.add(box(l + 2.2, .5, .5, M.trim(), 0, ey - .3, z * (ez + .3), .06)); if (d.guards) g.add(box(l + 2, .06, .5, M.steel(), 0, ey + .2, z * (ez + .3), .01)); for (const x of [-1, 1]) g.add(tube([[x * (l / 2 - .5), ey - .2, z * (ez + .2)], [x * (l / 2 - .5), ey - 1, z * (w / 2 + .5)], [x * (l / 2 - .5), 1, z * (w / 2 + .35)], [x * (l / 2 - .5), .3, z * (w / 2 + 1.4)]], .17, M.trim())); }
  g.add(trees([[-l / 2 - m * .5, -w / 2 - m * .3, H + 5], [l / 2 + m * .5, w / 2 + m * .7, 7], [-l / 2 - m * .45, w / 2 + m * .6, 6]]));
  const dims = d.dims ? [{ a: [-l / 2, .1, w / 2 + m * .8], b: [l / 2, .1, w / 2 + m * .8], text: d.fmt(l) + " ft", side: 1 }, { a: [l / 2 + m * .6, .1, w / 2], b: [l / 2 + m * .6, .1, -w / 2], text: d.fmt(w) + " ft", side: 1 }] : [];
  return { scene: "roof", root: g, frame: B3([-l / 2 - m, -.5, -w / 2 - m * .8], [l / 2 + m, u.top + 1, w / 2 + m * 1.1]), pad: .95, cam: { az: 31, el: 23, fov: 18 }, dims, labels: [{ p: [l / 2 + 1, u.top + .3, 0], text: d.pitch + "/12 pitch", dx: 14, dy: -42, anchor: "middle" }] };
}
function roofLayers(d) {
  const l = 26, w = 24, H = 9.5, h = house({ l, w, h: H, pitch: Math.min(9, d.pitch) }), s = h.userData.slope, u = h.userData, run = u.run, t = u.t, L = l + 2, g = group(h), band = (x0, x1, z0, z1, th, m, y) => { let b = new T.BoxGeometry(x1 - x0, th, z1 - z0); b.translate((x0 + x1) / 2, y + th / 2, -(z0 + z1) / 2); s.add(mesh(feet(b), m)); };
  s.children[0].material = tex("deck", "x", 8, { bumpScale: 2 });
  if (d.bad) for (let i = 0; i < d.bad; i++) band(-L / 2 + .8 + i * 2.5, -L / 2 + 3 + i * 2.5, run * (.34 + (i % 2) * .25), run * (.62 + (i % 2) * .2), .03, tex("plain", "#5f4836", 3), t);
  const a = -L / 2 + L * .3, b = -L / 2 + L * .58; band(a, L / 2, 0, run, .06, tex("plain", "#8f9ca5", 9, { bumpScale: .6 }), t); for (const v of [.36, .68]) band(a, L / 2, run * v, run * v + .06, .08, flat("#b9c3c9"), t);
  if (d.ice) band(a + .02, L / 2, 0, 4.3, .1, flat("#2c3134", { roughness: .5 }), t);
  const rows = Math.floor(run / .84), m = ROOFS[d.material](); if (d.material === "metal") { band(b, L / 2, 0, run, .16, m, t + .06); for (let x = b + .05; x <= L / 2; x += 1.45) band(x, x + .1, 0, run, .32, m, t + .06); }
  else for (let i = 0; i < rows; i++) band(b + (i % 2) * .5 + (rows - i) * -.02, L / 2, i * .84, Math.min(run, i * .84 + .95), .12 + (i % 2) * .02, m, t + .06);
  const ca = Math.cos(u.ang), sa = Math.sin(u.ang), P = (x, v) => [x, H - Math.min(9, d.pitch) / 12 + v * run * sa + .8, w / 2 + 1 - v * run * ca], y0 = H - 1;
  const labels = [{ p: P(-L / 2 + L * .15, .5), text: "Wood deck", dx: -26, dy: -128, anchor: "middle" }, { p: P((a + b) / 2, .74), text: "Underlayment", dx: -4, dy: -118, anchor: "middle" }, { p: P((b + L / 2) / 2, .7), text: d.name, dx: 26, dy: -120, anchor: "middle" }]; if (d.ice) labels.push({ p: P((a + b) / 2, .12), text: "Ice barrier", dx: -96, dy: 196, anchor: "middle" });
  return { scene: "layers", root: g, frame: B3([-L / 2, y0 - 2, 0], [L / 2, u.top, w / 2 + 1]), pad: .92, cam: { az: 17, el: 33, fov: 18 }, key: [-.72, .66, .5], swing: 26, labels, dims: [] };
}
export const roof = (d) => (d.kind === "layers" ? roofLayers(d) : roofHouse(d));

// ---------- septic ----------
export function septic(d) {
  const tw = { 1000: 9, 1500: 11, 2000: 13 }[d.gal], th = 6, tx = -8, tr = tx + tw, x0 = -22, x1 = tr + 19, z0 = -15, deep = 11, up = d.riser ? 1.7 : d.deep, ty = -up, g = group(), hx = -15.6; // hx: middle of the house
  // The ground, cut straight through the tank
  const top = d.mound ? [[x0, 0], [tr + 3.5, 0], [tr + 7, 1.9], [tr + 9, 2.7], [x1 - 5, 2.7], [x1 - 2, 1.500], [x1, .7]] : [[x0, 0], [x1, 0]];
  const s = new T.Shape(); s.moveTo(x0, -deep); s.lineTo(x1, -deep); top.slice().reverse().forEach((p) => s.lineTo(...p)); s.closePath();
  const hole = (a, b, c, e) => { const p = new T.Path(); p.moveTo(a, b); p.lineTo(a, e); p.lineTo(c, e); p.lineTo(c, b); p.closePath(); s.holes.push(p); }; hole(tx, ty - th, tr, ty); hole(hx - 5.6, -7.6, hx + 5.6, -.01);
  const e = new T.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }); e.translate(0, 0, -6); g.add(mesh(feet(e), M.soil()));
  const back = profile([[x0, -deep], [x1, -deep], ...top.slice().reverse()], -z0 - 6, M.soil(), z0, 0); g.add(back);
  const sod = top.concat(top.slice().reverse().map((p) => [p[0], p[1] + .28])); g.add(profile(sod, -z0 + .04, M.lawn(), z0, .02));
  // House, with its basement open to the cut
  const h = house({ l: 11.6, w: 11.5, h: 9.4, pitch: 7, over: .8 }); h.position.set(hx, .2, -7.2); g.add(h, box(11.2, .4, 6, M.pale(), hx, -7.6, -3), box(.7, 7.6, 6, M.pale(), hx - 5.25, -7.6, -3), box(.7, 7.6, 6, M.pale(), hx + 5.25, -7.6, -3), box(11.2, 7.6, .4, M.plaster(), hx, -7.6, -5.8), box(11.2, .5, 6, M.pale(), hx, -.45, -3));
  const pp = M.pipe(), iy = ty - 1, oy = ty - 1.35, fy = d.mound ? .9 : -3.6; g.add(tube([[hx + 1.5, 0, -1], [hx + 1.5, iy + 1, -1], [hx + 1.9, iy + .66, -.9], [hx + 4.8, iy + .5, -.5], [hx + 5.9, iy + .42, .02], [tx + .1, iy, .02]], .24, pp));
  // Tank: walls, then what has settled inside
  const tm = tex("plain", "#c6c5bf", 5), W = .5; g.add(box(tw, W, 5.6, tm, (tx + tr) / 2, ty - th, -2.6, .05), box(tw, W, 5.6, tm, (tx + tr) / 2, ty - W, -2.6, .05), box(W, th - 2 * W, 5.6, tm, tx + W / 2, ty - th + W, -2.6, .03), box(W, th - 2 * W, 5.6, tm, tr - W / 2, ty - th + W, -2.6, .03), box(tw - .2, th - .4, .3, M.dark(), (tx + tr) / 2, ty - th + .2, -5.2, 0));
  const iw = tw - 2 * W, cx = (tx + tr) / 2, y0 = ty - th + W, full = 4.1, sl = Math.max(.25, d.sludge * 4.4), sc = .16 + sl * .16, water = flat("#7ea09b", { roughness: .16, envMapIntensity: 2.4 });
  g.add(box(iw, full - sl - sc, 4.9, water, cx, y0 + sl, -2.55, 0), box(iw, sl, 4.95, tex("soil", "x", 5, { color: "#6a5546", bumpScale: 6 }), cx, y0, -2.52, 0), box(iw, sc, 5, tex("plain", "#a88b55", 3, { bumpScale: 5 }), cx, y0 + full - sc, -2.5, 0));
  for (const x of [tx + W + .5, tr - W - .5]) g.add(tube([[x, ty - .9, -.4], [x, ty - 2.900, -.4]], .2, pp));
  if (d.aeration) { g.add(box(.3, th - 1, 5, tm, tx + tw * .56, y0, -2.5, .02), rod([tx + tw * .78, 1, -.3], [tx + tw * .78, ty - 3.4, -.3], .09, M.dark()), box(1.7, 1.1, 1.3, flat("#5c7a66"), tx + tw * .78, .2, -.9)); const r = rng(9); g.add(many(new T.SphereGeometry(.1, 10, 8), flat("#eef5f3", { roughness: .2 }), Array.from({ length: 24 }, () => { const k = .6 + r() * .9; return [tx + tw * (.62 + r() * .3), y0 + sl + .2 + r() * 1.800, .02, 0, k, k, k]; }))); }
  // Lids
  const L = d.aeration ? [.2, .42] : [.2, .8]; for (const u of L) { const x = tx + tw * u; if (d.riser) g.add(mesh(new T.CylinderGeometry(1, 1, up + .3, 32), flat("#5c7a66", { roughness: .6 }), x, -up / 2 + .15, -.9), mesh(new T.CylinderGeometry(1.2, 1.2, .26, 36), flat("#466351", { roughness: .5 }), x, .46, -.9)); else g.add(mesh(new T.CylinderGeometry(1, 1, .3, 32), M.pale(), x, ty + .14, -.9)); }
  // Drain field
  const fx = tr + (d.mound ? 6.8 : 3.2), xe = x1 - (d.mound ? 3.4 : .6); if (d.sand) g.add(box(xe - fx, 2.6, 5, tex("plain", "#cdb78c", 5, { bumpScale: 5 }), (fx + xe) / 2, fy - 3.75, -2.42, .05));
  g.add(box(xe - fx, 1.7, 5, M.gravel(), (fx + xe) / 2, fy - 1.1, -2.42, .05), tube([[tr - .1, oy, .02], [tr + 1.2, oy, .02], [fx - .4, fy + .02, .02], [fx + 1.5, fy, .02], [xe - .2, fy, .02]], .22, pp), many(new T.SphereGeometry(.075, 10, 8), M.dark(), Array.from({ length: Math.floor((xe - fx - 2.4) / .8) }, (_, i) => [fx + 1.9 + i * .8, fy - .03, .2, 0])));
  g.add(many(new T.SphereGeometry(.15, 14, 12), flat("#a9ccd6", { roughness: .15, envMapIntensity: 3 }), Array.from({ length: 18 }, (_, i) => [fx + 1.4 + (i % 9) * ((xe - fx - 2.4) / 9), fy - 1.75 - Math.floor(i / 9) * .75 - (i % 2) * .3, .08, 0, .8, 1.35, .8])));
  g.add(trees([[tr + 6, -11, 10], [x1 - 3, -12, 12]], d.mound ? .6 : .2));
  const labels = [{ p: [fx + (x1 - fx) * .45, fy - 3.400, 0], text: d.sand ? "Sand filter" : d.mound ? "Mound" : "Leach field", light: true }]; if (d.picked) labels.push({ p: [cx, ty - th - 1.15, 0], text: "Tank, " + d.gname, light: true }); if (sl > .8) labels.push({ p: [cx, y0 + sl / 2 - .18, 0], text: "Sludge", light: true });
  if (d.lost) labels.push({ p: [cx, ty + .3, 0], text: "Lid not found", dy: -76, dx: 0 });
  labels.push({ p: [hx, -4.6, -2], text: "House" });
  const dims = d.depthName ? [{ a: [cx, .1, .1], b: [cx, ty + .05, .1], text: d.depthName, light: true, side: -1 }] : [];
  return { scene: "septic", root: g, frame: B3([x0, -deep, z0], [x1, 9, 0]), pad: .95, cam: { az: -15, el: 17, fov: 18 }, key: [-.45, .74, .68], swing: 24, labels, dims };
}
