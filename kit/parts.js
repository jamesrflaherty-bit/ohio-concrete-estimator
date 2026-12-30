/* Materials and building blocks for the scale models. One unit is one foot.
   The model itself is pale, like an architect's; the customer's own part is the only real material. */
import * as T from "./three.js";

export function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
const TAU = Math.PI * 2, cache = {};

// ---------- textures, painted once on a canvas ----------
/** A phone's picture is small, so it gets smaller textures and shadows and is ready sooner. */
export const SMALL = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 700;
function hex(c) { return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); }
function tone(c, k) { return "rgb(" + hex(c).map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join() + ")"; }
// Fine grain from one shared table of random numbers: each row starts at a random spot in it, so nothing repeats.
let grain = null;
function speckle(g, n, amt, seed) {
  if (!grain) { const r = rng(77); grain = new Float32Array(1 << 16); for (let i = 0; i < grain.length; i++) grain[i] = r() - .5; }
  const add = new Int16Array(grain.length); for (let i = 0; i < add.length; i++) add[i] = Math.round(grain[i] * amt);
  const d = g.getImageData(0, 0, n, n), p = d.data, r = rng(seed);
  for (let y = 0, i = 0; y < n; y++) { let j = Math.floor(r() * 65536); for (let x = 0; x < n; x++, i += 4) { const k = add[j++ & 65535]; p[i] += k; p[i + 1] += k; p[i + 2] += k; } }
  g.putImageData(d, 0, 0);
}
/** Soft cloudy variation that repeats at the edges. */
function cloud(g, n, c, seed, count, size, alpha) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) { const x = r() * n, y = r() * n, s = size * (.4 + r()), k = r() > .5 ? c[0] : c[1];
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox + s < 0 || x + ox - s > n || y + oy + s < 0 || y + oy - s > n) continue; const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); q.addColorStop(0, k + alpha + ")"); q.addColorStop(1, k + "0)"); g.fillStyle = q; g.fillRect(x + ox - s, y + oy - s, 2 * s, 2 * s); } }
}
function stones(g, b, n, seed, count, colors, lo, hi) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) { const x = r() * n, y = r() * n, a = lo + r() * (hi - lo), e = .62 + r() * .35, rot = r() * TAU, c = colors[Math.floor(r() * colors.length)], k = .9 + r() * .2;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox + a < 0 || x + ox - a > n || y + oy + a < 0 || y + oy - a > n) continue;
      g.fillStyle = tone(c, k); g.beginPath(); g.ellipse(x + ox, y + oy, a, a * e, rot, 0, TAU); g.fill();
      const q = b.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, a); q.addColorStop(0, "#fff"); q.addColorStop(.7, "#aaa"); q.addColorStop(1, "#444"); b.fillStyle = q; b.beginPath(); b.ellipse(x + ox, y + oy, a, a * e, rot, 0, TAU); b.fill(); } }
}
const ASHLAR = [[0, 0, .6, .4], [.6, 0, .4, .7], [0, .4, .35, .6], [.35, .4, .25, .3], [.35, .7, .65, .3]];
function ashlar(g, b, n, base, seed) {
  const r = rng(seed), c = n / 2; b.fillStyle = "#000"; b.fillRect(0, 0, n, n); g.fillStyle = tone(base, .62); g.fillRect(0, 0, n, n);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) for (const q of ASHLAR) { const x = (tx + q[0]) * c + 3, y = (ty + q[1]) * c + 3, w = q[2] * c - 6, h = q[3] * c - 6; g.fillStyle = tone(base, .9 + r() * .2); g.beginPath(); g.roundRect(x, y, w, h, 9); g.fill(); b.fillStyle = "#c8c8c8"; b.beginPath(); b.roundRect(x, y, w, h, 12); b.fill(); }
}
const PAINT = {
  broom(g, b, n, c) { const r = rng(5); g.fillStyle = c; g.fillRect(0, 0, n, n); cloud(g, n, ["rgba(255,255,255,", "rgba(90,86,78,"], 9, 60, n * .16, .022); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 2) { const k = r(); b.fillStyle = `rgba(${k > .5 ? "255,255,255" : "0,0,0"},${.15 + r() * .5})`; b.fillRect(0, y, n, 1 + r() * 2); g.fillStyle = `rgba(60,58,52,${r() * .07})`; g.fillRect(0, y, n, 1 + r()); } speckle(g, n, 9, 3); },
  plain(g, b, n, c) { g.fillStyle = c; g.fillRect(0, 0, n, n); cloud(g, n, ["rgba(255,255,255,", "rgba(80,76,70,"], 12, 60, n * .16, .018); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); speckle(b, n, 60, 8); speckle(g, n, 12, 3); },
  aggregate(g, b, n) { g.fillStyle = "#a89a82"; g.fillRect(0, 0, n, n); b.fillStyle = "#222"; b.fillRect(0, 0, n, n); stones(g, b, n, 21, 5200, ["#8f7d66", "#b59d7c", "#ddd2bd", "#6f665b", "#a98f73", "#c9b795", "#857a6c"], n * .006, n * .017); speckle(g, n, 10, 4); },
  stamped(g, b, n, c) { ashlar(g, b, n, c, 7); cloud(g, n, ["rgba(255,250,240,", "rgba(40,30,22,"], 15, 90, n * .1, .05); speckle(b, n, 70, 9); speckle(g, n, 14, 3); },
  gravel(g, b, n) { g.fillStyle = "#77726a"; g.fillRect(0, 0, n, n); b.fillStyle = "#000"; b.fillRect(0, 0, n, n); stones(g, b, n, 31, 1500, ["#bab6ab", "#a5a097", "#8f8a80", "#cdc9bf", "#989286"], n * .014, n * .036); speckle(g, n, 12, 4); },
  soil(g, b, n) { g.fillStyle = "#7d6048"; g.fillRect(0, 0, n, n); b.fillStyle = "#777"; b.fillRect(0, 0, n, n); cloud(g, n, ["rgba(158,124,92,", "rgba(62,44,30,"], 17, 160, n * .12, .16); stones(g, b, n, 37, 150, ["#8f745a", "#6b5039", "#9f8568"], n * .003, n * .012); speckle(g, n, 26, 4); speckle(b, n, 120, 6); },
  lawn(g, b, n) { g.fillStyle = "#9aa58a"; g.fillRect(0, 0, n, n); cloud(g, n, ["rgba(182,192,160,", "rgba(112,124,96,"], 19, 120, n * .13, .1); speckle(g, n, 34, 4); b.fillStyle = "#777"; b.fillRect(0, 0, n, n); speckle(b, n, 200, 6); },
  road(g, b, n) { g.fillStyle = "#8d9092"; g.fillRect(0, 0, n, n); speckle(g, n, 26, 4); b.fillStyle = "#777"; b.fillRect(0, 0, n, n); speckle(b, n, 130, 6); },
  siding(g, b, n, c) { g.fillStyle = c; g.fillRect(0, 0, n, n); const q = n / 8; for (let i = 0; i < 8; i++) { const y = i * q, k = b.createLinearGradient(0, y, 0, y + q); k.addColorStop(0, "#333"); k.addColorStop(.9, "#fff"); k.addColorStop(1, "#000"); b.fillStyle = k; b.fillRect(0, y, n, q); g.fillStyle = "rgba(50,46,40,.34)"; g.fillRect(0, y + q - 5, n, 5); } },
  shingle(g, b, n, c) { const r = rng(43), rows = 24, q = n / rows; g.fillStyle = c; g.fillRect(0, 0, n, n); b.fillStyle = "#555"; b.fillRect(0, 0, n, n);
    for (let i = 0; i < rows; i++) { let x = -r() * q * 2; while (x < n) { const w = q * (1 + r() * 1.5), lam = r() > .45, k = .76 + r() * .5; g.fillStyle = tone(c, k); g.fillRect(x, i * q, w, q); const m = b.createLinearGradient(0, i * q, 0, i * q + q); m.addColorStop(0, "#222"); m.addColorStop(1, lam ? "#fff" : "#a5a5a5"); b.fillStyle = m; b.fillRect(x, i * q, w, q); if (lam) { g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x + w - 2, i * q, 3, q); } x += w; } g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(0, i * q + q - 3, n, 3); } speckle(g, n, 40, 8); },
  slate(g, b, n, c) { const r = rng(47), rows = 16, q = n / rows, cols = 14, w = n / cols; g.fillStyle = tone(c, .4); g.fillRect(0, 0, n, n); b.fillStyle = "#111"; b.fillRect(0, 0, n, n); for (let i = 0; i < rows; i++) for (let j = -1; j < cols; j++) { const x = (j + (i % 2) * .5) * w, h = q * (.86 + r() * .12); g.fillStyle = tone(c, .74 + r() * .56); g.fillRect(x + 2, i * q, w - 4, h); const m = b.createLinearGradient(0, i * q, 0, i * q + q); m.addColorStop(0, "#333"); m.addColorStop(1, "#fff"); b.fillStyle = m; b.fillRect(x + 2, i * q, w - 4, h); } speckle(g, n, 24, 8); },
  wood(g, b, n, c) { const r = rng(53); g.fillStyle = c; g.fillRect(0, 0, n, n); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); for (let i = 0; i < 420; i++) { const x = r() * n, w = .6 + r() * 2.6, a = r() * .16; g.fillStyle = r() > .4 ? `rgba(70,42,18,${a})` : `rgba(255,232,196,${a})`; g.fillRect(x, 0, w, n); b.fillStyle = `rgba(0,0,0,${r() * .4})`; b.fillRect(x, 0, w, n); } for (let i = 0; i < 9; i++) { const x = r() * n, y = r() * n, s = 4 + r() * 7; g.fillStyle = "rgba(70,38,14,.5)"; g.beginPath(); g.ellipse(x, y, s * .6, s, 0, 0, TAU); g.fill(); } speckle(g, n, 12, 5); },
  deck(g, b, n) { const r = rng(59), C = ["#c79f6c", "#b98f5c", "#d5b182", "#ad8450", "#dcbd92"]; g.fillStyle = C[0]; g.fillRect(0, 0, n, n); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); for (let i = 0; i < 3600; i++) { g.save(); g.translate(r() * n, r() * n); g.rotate(r() * TAU); g.fillStyle = tone(C[Math.floor(r() * 5)], .9 + r() * .2); g.globalAlpha = .75; g.fillRect(-n * .02, -n * .006, n * .04 * r(), n * .012); g.restore(); } g.fillStyle = "rgba(60,38,16,.75)"; g.fillRect(0, 0, n, 4); g.fillRect(0, n / 2, n, 4); g.fillRect(n * .25, 0, 4, n / 2); g.fillRect(n * .75, n / 2, 4, n / 2); },
  // Indoors: 4 x 4 square tiles, brick-pattern wall tile, floor boards running left to right, stone counters, carpet and cloth
  tile(g, b, n, c) { const r = rng(61), q = n / 4; g.fillStyle = tone(c, .8); g.fillRect(0, 0, n, n); b.fillStyle = "#000"; b.fillRect(0, 0, n, n); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = tone(c, .97 + r() * .06); g.fillRect(i * q + 2, j * q + 2, q - 4, q - 4); b.fillStyle = "#bbb"; b.fillRect(i * q + 3, j * q + 3, q - 6, q - 6); } cloud(g, n, ["rgba(255,255,255,", "rgba(110,104,96,"], 13, 90, n * .1, .05); speckle(g, n, 7, 3); },
  subway(g, b, n, c) { const r = rng(67), h = n / 8, w = n / 4; g.fillStyle = tone(c, .84); g.fillRect(0, 0, n, n); b.fillStyle = "#000"; b.fillRect(0, 0, n, n); for (let i = 0; i < 8; i++) for (let j = -1; j < 4; j++) { const x = (j + (i % 2) * .5) * w; g.fillStyle = tone(c, .97 + r() * .05); g.fillRect(x + 2, i * h + 2, w - 4, h - 4); b.fillStyle = "#ccc"; b.fillRect(x + 3, i * h + 3, w - 6, h - 6); } },
  boards(g, b, n, c) { const r = rng(83), rows = 8, q = n / rows; b.fillStyle = "#888"; b.fillRect(0, 0, n, n); for (let i = 0; i < rows; i++) { const cut = r() * n; for (const [x, w, k] of [[0, cut, .86 + r() * .26], [cut, n - cut, .86 + r() * .26]]) { g.fillStyle = tone(c, k); g.fillRect(x, i * q, w, q); for (let j = 0; j < 46; j++) { const y = i * q + r() * q, a = r() * .13; g.fillStyle = r() > .45 ? `rgba(70,40,16,${a})` : `rgba(255,236,206,${a})`; g.fillRect(x, y, w, .6 + r() * 2.2); } g.fillStyle = "rgba(40,24,10,.5)"; g.fillRect(x, i * q, 2, q); b.fillStyle = "#000"; b.fillRect(x, i * q, 3, q); } g.fillStyle = "rgba(40,24,10,.5)"; g.fillRect(0, i * q, n, 2); b.fillStyle = "#000"; b.fillRect(0, i * q, n, 3); } speckle(g, n, 8, 5); },
  granite(g, b, n, c) { g.fillStyle = c; g.fillRect(0, 0, n, n); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); stones(g, b, n, 89, 5200, ["#2f2e2e", "#6a6562", "#8d8580", "#46413f", "#b3a89e", "#57504c"], n * .003, n * .011); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); },
  marble(g, b, n, c) { const r = rng(97); g.fillStyle = c; g.fillRect(0, 0, n, n); b.fillStyle = "#888"; b.fillRect(0, 0, n, n); cloud(g, n, ["rgba(255,255,255,", "rgba(150,150,152,"], 23, 60, n * .16, .05); for (let i = 0; i < 9; i++) { let x = r() * n, y = r() * n; g.strokeStyle = `rgba(140,138,138,${.12 + r() * .2})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += n * .09 * (.5 + r()); y += n * .1 * (r() - .35); g.lineTo(x, y); } g.stroke(); } },
  cloth(g, b, n, c) { g.fillStyle = c; g.fillRect(0, 0, n, n); cloud(g, n, ["rgba(255,255,255,", "rgba(60,54,48,"], 27, 90, n * .09, .05); speckle(g, n, 34, 6); b.fillStyle = "#777"; b.fillRect(0, 0, n, n); speckle(b, n, 230, 9); },
  mesh(g, b, n) { g.clearRect(0, 0, n, n); g.lineWidth = n * .05; g.lineCap = "square"; g.strokeStyle = "#fff"; const q = n / 2; for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) { g.beginPath(); g.moveTo(i * q + q / 2, j * q); g.lineTo(i * q + q, j * q + q / 2); g.lineTo(i * q + q / 2, j * q + q); g.lineTo(i * q, j * q + q / 2); g.closePath(); g.stroke(); } }
};
// Painting is queued so the page stays responsive: the studio does a little per frame, then takes its picture.
const todo = [];
/** Paint queued textures for about ms milliseconds. True when none are left. */
export function paint(ms) { const end = performance.now() + ms; while (todo.length) { todo.shift()(); if (performance.now() > end) break; } return !todo.length; }
/** A material with real texture. tile is how many feet one repeat covers. */
export function tex(kind, color, tile, o = {}) {
  const id = [kind, color, tile, JSON.stringify(o)].join("|"); if (cache[id]) return cache[id];
  const pid = kind + "|" + color; let p = cache[pid];
  if (!p) {
    const n = kind === "mesh" ? 128 : SMALL ? 512 : 1024, a = document.createElement("canvas"), c = document.createElement("canvas"); a.width = a.height = c.width = c.height = n;
    todo.push(() => PAINT[kind](a.getContext("2d", { willReadFrequently: true }), c.getContext("2d", { willReadFrequently: true }), n, color)); p = cache[pid] = [a, c];
  }
  const mk = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.repeat.set(1 / tile, 1 / tile); return t; };
  const m = new T.MeshStandardMaterial({ map: mk(p[0], true), roughness: .92, ...o }); if (kind !== "mesh") { m.bumpMap = mk(p[1]); m.bumpScale = o.bumpScale == null ? 1.4 : o.bumpScale; }
  return (cache[id] = m);
}
export function flat(color, o = {}) { const id = "f" + color + JSON.stringify(o); return cache[id] || (cache[id] = new T.MeshStandardMaterial({ color, roughness: .86, ...o })); }

export const M = {
  plaster: () => flat("#efeeea"), wall: () => tex("siding", "#efeeea", 5.4, { bumpScale: 2.4 }), trim: () => flat("#f7f6f3"), base: () => flat("#d9d8d2"), dark: () => flat("#24282b", { roughness: .6 }),
  glass: () => flat("#5b6a73", { roughness: .12, metalness: .35, envMapIntensity: 3.4 }), lawn: () => tex("lawn", "x", 26, { roughness: 1, bumpScale: 3 }), road: () => tex("road", "x", 12), soil: () => tex("soil", "x", 9, { roughness: 1, bumpScale: 4 }), gravel: () => tex("gravel", "x", 2.6, { bumpScale: 7 }),
  pale: () => tex("plain", "#d3d2cd", 9), steel: () => flat("#a9afb3", { metalness: .75, roughness: .38, envMapIntensity: 2.2 }), pipe: () => flat("#f4f3ee", { roughness: .45 }), rust: () => flat("#a05a38", { roughness: .7 }), door: () => flat("#3c4246", { roughness: .5 })
};
const FIN = { broom: () => tex("broom", "#c9c8c1", 4), exposed_aggregate: () => tex("aggregate", "x", 3, { bumpScale: 4 }), stamped: () => tex("stamped", "#bdbdb6", 5, { bumpScale: 5 }), colored: () => tex("broom", "#c39c7c", 4), stamped_colored: () => tex("stamped", "#ab7f5e", 5, { bumpScale: 5 }) };
export function finish(k, sealed) { const m = (FIN[k] || FIN.broom)(); if (!sealed) return m; const id = "seal" + k; if (!cache[id]) { const s = m.clone(); s.roughness = .34; s.envMapIntensity = 2.4; s.color.set("#e9e6e2"); cache[id] = s; } return cache[id]; }

// ---------- geometry ----------
/** Lay textures out in feet, by which way each face points. */
export function feet(g) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, a = new Float32Array(p.count * 2), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), N = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2); N.copy(C).sub(B).cross(A.clone().sub(B)); const x = Math.abs(N.x), y = Math.abs(N.y), z = Math.abs(N.z);
    [A, B, C].forEach((v, k) => { const u = y >= x && y >= z ? [v.x, -v.z] : x >= z ? [v.z, v.y] : [v.x, v.y]; a[(i + k) * 2] = u[0]; a[(i + k) * 2 + 1] = u[1]; }); }
  g.setAttribute("uv", new T.BufferAttribute(a, 2)); return g;
}
export function mesh(g, m, x = 0, y = 0, z = 0) { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; }
/** Box standing on y, centered on x and z, with a fine bevel that catches the light. */
export function box(w, h, d, m, x = 0, y = 0, z = 0, r = .05) { const k = Math.min(r, w / 3, h / 3, d / 3); return mesh(feet(k > .004 ? new T.RoundedBoxGeometry(w, h, d, 2, k) : new T.BoxGeometry(w, h, d)), m, x, y + h / 2, z); }
/** A flat outline in x/z, pushed up from y by h. */
export function slab(points, h, m, y = 0, bevel = .05) {
  const s = new T.Shape(); points.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])));
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.translate(0, y + bevel, 0); return mesh(feet(g), m);
}
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** An outline in x/y, pushed back along z. */
export function profile(points, d, m, z = 0, bevel = .03) { const s = new T.Shape(); points.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); const g = new T.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 }); g.translate(0, 0, z + bevel); return mesh(feet(g), m); }
export function tube(pts, r, m, closed) { const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), !!closed, "catmullrom", .02); return mesh(new T.TubeGeometry(c, pts.length * 14, r, 12, !!closed), m); }
export function rod(a, b, r, m) { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), o = mesh(new T.CylinderGeometry(r, r, L, 14), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); return o; }
export function group(...o) { const g = new T.Group(); o.flat().filter(Boolean).forEach((x) => g.add(x)); return g; }
/** Many copies of one shape: [x, y, z, ry, sx, sy, sz, color]. */
export function many(g, m, list) { const o = new T.InstancedMesh(g, m, list.length), M4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(); list.forEach((l, i) => { q.setFromEuler(e.set(l.rx || 0, l[3] || 0, l.rz || 0)); o.setMatrixAt(i, M4.compose(new T.Vector3(l[0], l[1], l[2]), q, new T.Vector3(l[4] == null ? 1 : l[4], l[5] == null ? 1 : l[5], l[6] == null ? 1 : l[6]))); if (l[7]) o.setColorAt(i, c.set(l[7])); }); o.computeBoundingSphere(); return o; }

/** Model-maker's trees: a thin trunk and an airy crown of small pieces. [x, z, height] */
export function trees(list, y = 0) {
  const r = rng(71), leaf = [], trunk = [], C = ["#a9b398", "#b7c0a6", "#98a386", "#c3cab4"];
  for (const [x, z, h] of list) {
    trunk.push([x, y + h * .22, z, 0, h * .022, h * .44, h * .022]);
    const n = Math.round(230 + h * 26), lobes = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.05) * h * .13, h * (.5 + r() * .26), Math.sin(i * 1.05) * h * .13, h * (.15 + r() * .07)]);
    for (let i = 0; i < n; i++) { const l = lobes[i % 6], a = r() * TAU, b = Math.acos(2 * r() - 1), k = l[3] * (.72 + r() * .34), s = h * (.026 + r() * .022); const q = [x + l[0] + k * Math.sin(b) * Math.cos(a), y + l[1] + k * Math.cos(b), z + l[2] + k * Math.sin(b) * Math.sin(a), r() * 6, s, s * .7, s, C[Math.floor(r() * 4)]]; q.rx = r() * 3; q.rz = r() * 3; leaf.push(q); }
  }
  return group(many(new T.CylinderGeometry(.5, .8, 1, 8), flat("#b9b0a2"), trunk), many(new T.IcosahedronGeometry(1, 0), flat("#ffffff", { roughness: 1 }), leaf));
}
/** Pickup, 19 x 6.6 ft, nose toward +x. */
export function pickup(color = "#e8e8e5") {
  const paint = flat(color, { roughness: .32, metalness: .1, envMapIntensity: 1.8 }), g = group();
  const body = [[-9.5, 1.5], [-9.5, 3.55], [-9.35, 3.75], [-2.7, 3.8], [-2.4, 3.9], [3.6, 3.95], [8.4, 3.65], [9.2, 3.35], [9.5, 2.6], [9.45, 1.55], [8.1, 1.4], [7.9, 1.9], [7.3, 2.55], [6.4, 2.75], [5.5, 2.55], [4.9, 1.9], [4.7, 1.4], [-4.5, 1.4], [-4.7, 1.9], [-5.3, 2.55], [-6.2, 2.75], [-7.1, 2.55], [-7.7, 1.9], [-7.9, 1.45]];
  g.add(profile(body, 6.4, paint, -3.2, .14)); const cab = [[-2.6, 3.8], [-2.45, 5.9], [-2.1, 6.2], [1.5, 6.25], [1.95, 6.05], [3.75, 3.85]]; g.add(profile(cab, 5.6, paint, -2.8, .22));
  const win = M.glass(); for (const s of [-1, 1]) { g.add(profile([[-2, 4.05], [-1.9, 5.7], [.1, 5.75], [.1, 4.05]], .12, win, s * 2.8 - .06, .02), profile([[.35, 4.05], [.35, 5.75], [1.55, 5.75], [2.75, 4.05]], .12, win, s * 2.8 - .06, .02)); }
  const ws = mesh(new T.BoxGeometry(.1, 2.35, 4.7), win, 2.93, 5, 0); ws.rotation.z = .69; g.add(ws, mesh(new T.BoxGeometry(.1, 1.5, 4.5), win, -2.6, 4.95, 0));
  g.add(box(6.2, .1, 5.3, flat("#4a4f52"), -6.05, 3.76, 0, 0));
  for (const x of [-6.2, 6.4]) for (const z of [-2.75, 2.75]) { const t = mesh(new T.CylinderGeometry(1.28, 1.28, .85, 32), flat("#2c2f31", { roughness: .95 }), x, 1.28, z), h = mesh(new T.CylinderGeometry(.75, .75, .9, 24), M.steel(), x, 1.28, z); t.rotation.x = h.rotation.x = Math.PI / 2; g.add(t, h); }
  g.add(box(.12, .5, 1.1, flat("#fdfdfb"), 9.38, 2.75, 2.2, .02), box(.12, .5, 1.1, flat("#fdfdfb"), 9.38, 2.75, -2.2, .02), box(.12, .7, 2.9, M.dark(), 9.42, 2.6, 0, .02)); return g;
}
/** Table with four chairs. */
export function table() {
  const w = flat("#e9e6df"), g = group(mesh(new T.CylinderGeometry(2, 2, .14, 48), w, 0, 2.4, 0), mesh(new T.CylinderGeometry(.12, .12, 2.4, 16), w, 0, 1.2, 0), mesh(new T.CylinderGeometry(.9, .95, .1, 32), w, 0, .05, 0));
  for (let i = 0; i < 4; i++) { const c = group(box(1.5, .12, 1.5, w, 0, 1.4, 0), box(1.5, 1.4, .1, w, 0, 1.5, .72)); for (const x of [-.65, .65]) for (const z of [-.65, .65]) c.add(box(.1, 1.4, .1, w, x, 0, z, 0)); c.position.set(Math.sin(i * TAU / 4 + .5) * 3, 0, Math.cos(i * TAU / 4 + .5) * 3); c.rotation.y = i * TAU / 4 + .5; g.add(c); } return g;
}
/** Flat cut-out figure, the way architects show scale. 5 ft 9 in. */
export function figure() {
  const s = new T.Shape(), P = [[-.44, 0], [-.4, 1.5], [-.5, 2.9], [-.62, 2.5], [-.9, 2.55], [-.78, 3.6], [-.7, 4.6], [-.25, 4.85], [-.16, 5], [.16, 5], [.25, 4.85], [.7, 4.6], [.78, 3.6], [.9, 2.55], [.62, 2.5], [.5, 2.9], [.4, 1.5], [.44, 0], [.08, 0], [0, 2.4], [-.08, 0]]; P.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  const m = flat("#fbfaf7"), g = group(mesh(new T.ExtrudeGeometry(s, { depth: .1, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), m), mesh(new T.CylinderGeometry(.4, .4, .14, 32), m, 0, 5.36, .05)); g.children[1].rotation.x = Math.PI / 2; g.children[1].scale.z = 1.12; return g;
}

// ---------- the house ----------
export const ROOFS = { pale: () => tex("plain", "#dddcd7", 12), architectural: () => tex("shingle", "#5b5d61", 10, { bumpScale: 5 }), designer: () => tex("slate", "#735c4b", 12, { bumpScale: 7 }), metal: () => flat("#586f7c", { metalness: .55, roughness: .4, envMapIntensity: 1.5 }) };
function windowAt(w, h, face) { const g = group(box(w + .5, h + .5, .16, M.trim(), 0, -.25, 0), box(w, h, .1, M.glass(), 0, 0, .07, 0), box(.1, h, .08, M.trim(), 0, 0, .12, 0), box(w, .1, .08, M.trim(), 0, h / 2, .12, 0)); g.rotation.y = face; return g; }
/** One roof plane, lying from the eave (z = 0) up to the ridge. Textures run up the slope. */
export function plane(len, run, t, m, off = 0) { const g = feet(new T.BoxGeometry(len, t, run)); g.translate(0, t / 2 + off, -run / 2); return mesh(g, m); }
export function seams(len, run, t) { const l = []; for (let x = -len / 2 + .05; x <= len / 2; x += len / Math.round(len / 1.5)) l.push([x, t + .07, -run / 2, 0, .09, .16, run]); return many(new T.BoxGeometry(1, 1, 1), ROOFS.metal(), l); }
export function house(o) {
  const { l, w, h, pitch = 6, over = 1, roof = "pale", garage, stories = 1 } = o, g = group(), rise = w / 2 * pitch / 12, ang = Math.atan(pitch / 12), run = (w / 2 + over) / Math.cos(ang), t = .45, drop = over * pitch / 12;
  g.add(profile([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + rise], [-w / 2, h]], l, M.wall(), -l / 2, .02)); g.children[0].rotation.y = Math.PI / 2;
  g.add(box(l + .3, .9, w + .3, M.pale(), 0, 0, 0));
  for (const s of [1, -1]) { const p = group(plane(l + 2 * over, run, t, ROOFS[roof]())); if (roof === "metal") p.add(seams(l + 2 * over, run, t)); p.add(box(l + 2 * over + .06, .62, .16, M.trim(), 0, -.12, .06, .02)); for (const x of [-1, 1]) p.add(box(.18, .72, run, M.trim(), x * (l / 2 + over + .06), -.2, -run / 2, .02)); const q = group(p); p.rotation.x = ang; p.position.set(0, h - drop, w / 2 + over); q.rotation.y = s > 0 ? 0 : Math.PI; g.add(q); if (s > 0) g.userData.slope = p; }
  const f = w / 2 + .04;
  if (garage) { g.add(box(l * .7, 7.2, .2, M.trim(), 0, 0, f)); for (let i = 0; i < 4; i++) g.add(box(l * .7 - .5, 1.6, .1, M.plaster(), 0, .12 + i * 1.76, f + .1, .04)); }
  else {
    g.add(box(3.9, 7.4, .2, M.trim(), 0, .4, f), box(3, 6.8, .16, M.door(), 0, .5, f + .08), box(5.6, .5, 3.4, M.pale(), 0, 0, f + 1.7));
    for (let k = 0; k < stories; k++) { for (const u of l < 18 ? [-.35, .35] : [-.38, -.2, .2, .38]) { const q = windowAt(2.7, 4.2, 0); q.position.set(l * u, k * 9 + 3, f); g.add(q); } if (k) { const q = windowAt(2.7, 4.2, 0); q.position.set(0, k * 9 + 3, f); g.add(q); } for (const u of [-.25, .25]) for (const s of [1, -1]) { const q = windowAt(2.7, 4.2, s * Math.PI / 2); q.position.set(s * (l / 2 + .04), k * 9 + 3, w * u); g.add(q); } }
  }
  Object.assign(g.userData, { rise, run, ang, top: h + rise, t }); return g;
}
/** The base the model stands on, with its lawn. */
export function plinth(x0, z0, x1, z1, deep = 2.2) { return group(slab(rect(x0, z0, x1, z1), deep, M.base(), -deep - .1, .12), slab(rect(x0 + .35, z0 + .35, x1 - .35, z1 - .35), .2, M.lawn(), -.2, .03)); }
export { T };
