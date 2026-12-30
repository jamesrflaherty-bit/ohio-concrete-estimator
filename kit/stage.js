/* The model studio: one shared 3D renderer that photographs a small scale model under soft light.
   Each picture is the average of many quick renders with the lights moved a little, which gives real
   soft shadows and contact shading. It stops working as soon as the picture is finished.
   kit/draw.js loads this file only when the browser can show 3D; otherwise the flat drawing stays. */
import * as T from "./three.js";
import { paint, SMALL } from "./parts.js";

const BG = new T.Color("#dfe0dd"), INK = "#1b1e20";
const KEY = 2.7, DOME = 1.75, FILL = .3;
let gl = null, scene, cam, key, dome, floor, rtScene, rtA, rtB, quad, quadCam, mixMat, outMat, env, W = 0, H = 0;
const views = new Set();
let running = false, perFrame = 3, last = 0, slow = 0;

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
// crawl: if one pass keeps taking longer than this many ms, the machine has no real 3D and gets the flat drawing.
export const opts = { samples: 72, warm: 9, dpr: 2, crawl: 90 };
let drew = 0, ticks = 0, crawling = 0, off = false;

function init() {
  gl = new T.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  gl.domElement.addEventListener("webglcontextlost", () => window.dispatchEvent(new Event("model-off")));
  gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.NoToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  scene = new T.Scene(); scene.background = BG.clone();
  cam = new T.PerspectiveCamera(20, 1, 1, 3000);
  key = new T.DirectionalLight("#fff4e6", KEY); dome = new T.DirectionalLight("#eef3fb", DOME);
  const shade = SMALL ? 1024 : 2048;
  for (const l of [key, dome]) { l.castShadow = true; l.shadow.mapSize.set(shade, shade); l.shadow.radius = 1.5; l.shadow.bias = -.0004; scene.add(l, l.target); }
  scene.add(new T.HemisphereLight("#ffffff", "#cfc7ba", FILL));
  floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: "#d3d4d1", roughness: 1, envMapIntensity: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(50, 24, 12), new T.ShaderMaterial({ side: T.BackSide, vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec3 p;void main(){vec3 d=normalize(p);float s=smoothstep(.86,.95,dot(d,normalize(vec3(-.5,.62,.6))));gl_FragColor=vec4(mix(vec3(.34,.33,.31),vec3(.8,.84,.9),smoothstep(-.1,.7,d.y))+s*3.,1.);}" })));
  const pm = new T.PMREMGenerator(gl); env = pm.fromScene(e, .02).texture; scene.environment = env; scene.environmentIntensity = .22;
  const vs = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
  // A broken pixel in one render would otherwise stay in the average as a black dot, so it is skipped.
  mixMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: "varying vec2 u;uniform sampler2D a,b;uniform float k;bool ok(vec4 c){float s=c.r+c.g+c.b;return s>=0.&&s<1e4;}void main(){vec4 n=texture2D(b,u),o=texture2D(a,u);if(!ok(n))n=k<1.?o:texture2D(b,u+vec2(.004,.004));if(!ok(n))n=vec4(.6,.6,.6,1.);gl_FragColor=k<1.?mix(o,n,k):n;}" });
  outMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, e: { value: 1 } }, vertexShader: vs, fragmentShader: "varying vec2 u;uniform sampler2D a;uniform float e;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}vec3 s(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.0),vec3(1./2.4))-.055,step(.0031308,c));}void main(){vec3 c=texture2D(a,u).rgb*e;c*=vec3(.982,.996,1.03);c=c*(1.+c*.12)/(1.+c*.3);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.04);gl_FragColor=vec4(s(c)+(h(gl_FragCoord.xy)-.5)/190.,1.);}" });
  quad = new T.Mesh(new T.PlaneGeometry(2, 2), mixMat); quad.frustumCulled = false; quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
function size(w, h) {
  if (w === W && h === H) return;
  W = w; H = h; gl.setSize(w, h, false);
  [rtScene, rtA, rtB].forEach((r) => r && r.dispose());
  const type = gl.extensions.has("EXT_color_buffer_float") ? T.FloatType : T.HalfFloatType, o = { type, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false };
  rtScene = new T.WebGLRenderTarget(w, h, { ...o, type: T.HalfFloatType, depthBuffer: true }); rtA = new T.WebGLRenderTarget(w, h, o); rtB = new T.WebGLRenderTarget(w, h, o);
}

function aim(v) {
  // Stand far enough back that the framed part of the model fills the picture, then center it.
  const c = v.spec.cam, w = v.w, h = v.h, box = v.spec.frame, az = (c.az + v.turn) * Math.PI / 180, el = c.el * Math.PI / 180, pad = v.spec.pad || .9, low = v.low / h, free = 1 - low;
  cam.fov = c.fov || 20; cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
  const dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), t = box.getCenter(new T.Vector3());
  const pts = []; for (let i = 0; i < 8; i++) pts.push(new T.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
  const ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect; let d = 10;
  for (let k = 0; k < 6; k++) {
    const x = new T.Vector3(0, 1, 0).cross(dir).normalize(), y = dir.clone().cross(x);
    d = 1; for (const p of pts) { const q = p.clone().sub(t); d = Math.max(d, Math.abs(q.dot(x)) / (tx * pad) + q.dot(dir), Math.abs(q.dot(y)) / (ty * pad * free) + q.dot(dir)); }
    let a = [9, -9, 9, -9]; for (const p of pts) { const q = p.clone().sub(t), z = d - q.dot(dir), sx = q.dot(x) / z / tx, sy = q.dot(y) / z / ty; a = [Math.min(a[0], sx), Math.max(a[1], sx), Math.min(a[2], sy), Math.max(a[3], sy)]; }
    t.addScaledVector(x, (a[0] + a[1]) / 2 * tx * d).addScaledVector(y, ((a[2] + a[3]) / 2 - low) * ty * d);
  }
  cam.position.copy(t).addScaledVector(dir, d); cam.lookAt(t); cam.near = Math.max(.5, d / 20); cam.far = d * 6; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  scene.fog = scene.fog || new T.Fog(BG, 1, 2); scene.fog.near = d * 1.25; scene.fog.far = d * 2.7;
  v.pose = { p: cam.position.clone(), q: cam.quaternion.clone(), pr: cam.projectionMatrix.clone(), fov: cam.fov, near: cam.near, far: cam.far, fn: scene.fog.near, ff: scene.fog.far };
}
function pose(v) { const p = v.pose; cam.fov = p.fov; cam.aspect = v.w / v.h; cam.near = p.near; cam.far = p.far; cam.position.copy(p.p); cam.quaternion.copy(p.q); cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); scene.fog.near = p.fn; scene.fog.far = p.ff; }

function light(v, i) {
  const s = v.sphere, R = s.radius, put = (l, x, y, z) => {
    l.target.position.copy(s.center); l.position.set(x, y, z).normalize().multiplyScalar(R * 2.2).add(s.center); l.target.updateMatrixWorld();
    const c = l.shadow.camera; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = R * .8; c.far = R * 3.6; c.updateProjectionMatrix(); l.shadow.normalBias = R / 1400; }
  };
  const k = v.spec.key || [-.62, .74, .52], a = halton(i, 2) * 6.2832, r = Math.sqrt(halton(i, 3)) * .15;
  put(key, k[0] + Math.cos(a) * r, k[1] + Math.sin(a) * r * .7, k[2] + Math.sin(a) * r);
  const y = .1 + .9 * halton(i, 5), b = halton(i, 7) * 6.2832, q = Math.sqrt(1 - y * y); put(dome, Math.cos(b) * q, y, Math.sin(b) * q);
}
function sample(v) {
  const i = v.n + 1; pose(v); light(v, i); floor.position.y = v.base;
  cam.setViewOffset(v.pw, v.ph, halton(i, 2) - .5, halton(i, 3) - .5, v.pw, v.ph);
  v.root.visible = true; gl.setRenderTarget(rtScene); gl.render(scene, cam); v.root.visible = false;
  quad.material = mixMat; mixMat.uniforms.a.value = rtA.texture; mixMat.uniforms.b.value = rtScene.texture; mixMat.uniforms.k.value = 1 / i;
  gl.shadowMap.enabled = false; gl.setRenderTarget(rtB); gl.render(quad, quadCam); gl.shadowMap.enabled = true; [rtA, rtB] = [rtB, rtA]; v.n = i;
}
function present(v) {
  quad.material = outMat; outMat.uniforms.a.value = rtA.texture; outMat.uniforms.e.value = 1.2; gl.setRenderTarget(null); gl.render(quad, quadCam);
  v.ctx.globalAlpha = v.n < opts.samples && v.fade > 0 && v.fade-- ? .34 : 1; v.ctx.drawImage(gl.domElement, 0, 0, v.pw, v.ph, 0, 0, v.pw, v.ph);
}

let active = null;
function tick(now) {
  const dt = now - last; last = now;
  let v = active && views.has(active) && active.on && active.n < opts.samples ? active : null;
  if (!v) for (const x of views) if (x.on && x.w > 8 && x.spec && x.n < opts.samples) { v = x; break; }
  if (!v) { running = false; return; }
  if (v !== active) { active = v; v.n = 0; }
  size(v.pw, v.ph);
  // Get ready a little at a time, so taps and scrolling never wait: paint the textures, then build the shaders in the background.
  if (v.ready !== v.rev) {
    drew = 0;
    if (!paint(8)) return requestAnimationFrame(tick);
    const rev = v.rev, go = () => { if (v.rev === rev) v.ready = rev; wake(); };
    pose(v); light(v, 1); gl.setRenderTarget(rtScene); running = false; gl.compileAsync(v.root, cam, scene).then(go, go); return;
  }
  // Do more or less per frame depending on how the device keeps up.
  if (v.n > 3) perFrame = Math.max(1, Math.min(8, perFrame + (dt < 22 ? .5 : dt > 40 ? -1 : 0)));
  // A device that struggles gets a simpler picture instead of a long wait.
  if (v.n > 9 && dt > 110 && perFrame <= 1 && ++slow === 4) opts.samples = Math.min(opts.samples, 28);
  // The first pass also loads textures, so it doesn't count.
  if (drew && ++ticks > 1) { crawling = dt / drew > opts.crawl ? crawling + 1 : 0; if (crawling === 2) { off = true; running = false; window.dispatchEvent(new Event("model-off")); return; } }
  const goal = v.n === 0 ? (ticks ? opts.warm : Math.min(3, opts.warm)) : Math.floor(perFrame);
  for (drew = 0; drew < goal && v.n < opts.samples; drew++) sample(v);
  present(v);
  if (!v.shown) { v.shown = true; v.el.classList.add("ready"); }
  if (v.n >= opts.samples) { v.el.setAttribute("data-done", v.rev); active = null; }
  requestAnimationFrame(tick);
}
function wake() { if (!running && !off) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
function restart(v) { v.n = 0; v.el.removeAttribute("data-done"); wake(); }

// ---------- labels: hairlines and small type over the picture ----------
const NS = "http://www.w3.org/2000/svg", P3 = new T.Vector3();
function at(v, p) { P3.set(p[0], p[1], p[2]).project(cam); return [(P3.x + 1) / 2 * v.w, (1 - P3.y) / 2 * v.h]; }
function escape(s) { return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]); }
function overlay(v) {
  pose(v); let h = ""; const fs = v.w < 480 ? 13 : 15, r = (n) => Math.round(n * 10) / 10;
  const text = (x, y, s, o) => {
    const half = String(s).length * fs * .27, a = o.anchor || "middle", lo = a === "start" ? 0 : a === "end" ? 2 * half : half; x = Math.max(10 + lo, Math.min(v.w - 10 - (2 * half - lo), x)); y = Math.max(fs + 6, Math.min(v.h - 8, y));
    return `<text x="${r(x)}" y="${r(y)}" text-anchor="${a}" font-size="${fs}" class="${o.light ? "lt" : ""}${o.pick ? " pk" : ""}"${o.pick ? ` data-pick="${o.pick}"` : ""}>${escape(s)}</text>`;
  };
  for (const d of v.spec.dims || []) {
    const a = at(v, d.a), b = at(v, d.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, c = d.light ? ' class="lt"' : "";
    const e = (p) => `M${r(p[0] - nx * 5)} ${r(p[1] - ny * 5)}L${r(p[0] + nx * 5)} ${r(p[1] + ny * 5)}`, side = d.side || 1, m = [(a[0] + b[0]) / 2 + nx * 16 * side, (a[1] + b[1]) / 2 + ny * 16 * side + 5], ang = Math.abs(nx) > .8 ? (nx * side > 0 ? "start" : "end") : "middle";
    h += `<path d="M${r(a[0])} ${r(a[1])}L${r(b[0])} ${r(b[1])}${e(a)}${e(b)}"${c}/>` + text(m[0] - (ang === "start" ? 6 : ang === "end" ? -6 : 0), m[1], d.text, { anchor: ang, light: d.light });
  }
  for (const l of v.spec.labels || []) {
    const p = at(v, l.p), q = [p[0] + (l.dx || 0) * v.w / 600, p[1] + (l.dy || 0) * v.w / 600];
    q[1] = Math.max(fs + 14, Math.min(v.h - Math.max(14, v.spec.clear ? v.low * 1.25 + 12 : 0), q[1]));
    if (l.dx || l.dy) h += `<path d="M${r(p[0])} ${r(p[1])}L${r(q[0])} ${r(q[1])}"${l.light ? ' class="lt"' : ""}/><circle cx="${r(p[0])}" cy="${r(p[1])}" r="2.6"${l.light ? ' class="lt"' : ""}/>`;
    const an = l.anchor || (l.dx > 0 ? "start" : l.dx < 0 ? "end" : "middle"); h += text(q[0] + (an === "start" ? 6 : an === "end" ? -6 : 0), q[1] + (an !== "middle" || !l.dy ? 5 : l.dy < 0 ? -7 : fs + 1), l.text, { anchor: an, light: l.light, pick: l.pick });
  }
  v.svg.setAttribute("viewBox", `0 0 ${v.w} ${v.h}`); v.svg.innerHTML = h;
}

// ---------- a place on the page that shows a model ----------
function measure(v) {
  const b = v.el.getBoundingClientRect(), d = Math.min(opts.dpr, window.devicePixelRatio || 1), w = Math.round(b.width), h = Math.round(b.height);
  if (w < 9 || h < 9) { v.w = 0; return; }
  if (w === v.w && h === v.h) return;
  v.w = w; v.h = h; v.pw = Math.round(w * d); v.ph = Math.round(h * d); v.canvas.width = v.pw; v.canvas.height = v.ph;
  v.low = below(v); if (v.spec) { aim(v); overlay(v); restart(v); }
}
function below(v) { const c = v.el.parentElement && v.el.parentElement.querySelector(".cap"); return c && getComputedStyle(c).position === "absolute" ? Math.min(v.h * .4, c.offsetHeight * .8) : 0; }
function free(root) { root.traverse((o) => { if (o.geometry && !o.geometry.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); scene.remove(root); }

/** Show a model inside el. spec: { root, frame, cam, labels, dims, picks }. Same el again swaps the model. */
export function show(el, spec, onPick) {
  if (!gl) init();
  let v = el.__view;
  if (!v) {
    v = { el, on: true, n: 0, turn: 0, w: 0, h: 0, rev: 0, canvas: document.createElement("canvas"), svg: document.createElementNS(NS, "svg") };
    v.ctx = v.canvas.getContext("2d"); v.svg.setAttribute("aria-hidden", "true"); el.append(v.canvas, v.svg); el.__view = v; views.add(v);
    v.ro = new ResizeObserver(() => { if (!el.isConnected) return drop(v); measure(v); }); v.ro.observe(el);
    v.io = new IntersectionObserver((e) => { v.on = e[e.length - 1].isIntersecting; if (v.on && v.n < opts.samples) wake(); }, { rootMargin: "400px" }); v.io.observe(el);
    gestures(v);
  }
  if (v.root) free(v.root);
  if (v.scene !== spec.scene) v.turn = 0;
  v.fade = v.shown ? 7 : 0; v.scene = spec.scene; v.spec = spec; v.root = spec.root; v.onPick = onPick; v.rev++;
  v.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.userData.shadow !== false; o.receiveShadow = true; } });
  v.root.visible = false; scene.add(v.root); v.root.updateMatrixWorld(true);
  const s = new T.Box3().setFromObject(v.root), c = s.getCenter(new T.Vector3()); v.base = s.min.y - .02; v.sphere = { center: c, radius: s.getSize(new T.Vector3()).length() / 2 * 1.02 };
  el.classList.toggle("pickable", !!spec.picks);
  measure(v); if (v.w) { v.low = below(v); aim(v); overlay(v); restart(v); }
  return v;
}
function drop(v) { v.el.__view = null; v.el.textContent = ""; v.el.classList.remove("ready"); if (active === v) active = null; v.ro.disconnect(); v.io.disconnect(); if (v.root) free(v.root); views.delete(v); }

const ray = new T.Raycaster();
function hit(v, e) {
  if (!v.spec || !v.spec.picks) return null;
  const b = v.el.getBoundingClientRect(); pose(v);
  ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  v.root.visible = true; const h = ray.intersectObject(v.root, true); v.root.visible = false;
  for (const x of h) { let o = x.object; while (o && !o.userData.pick) o = o.parent; return o ? o.userData.pick : null; }
  return null;
}
function gestures(v) {
  let x0 = null, t0 = 0, moved = false;
  const el = v.el;
  el.addEventListener("pointerdown", (e) => { x0 = e.clientX; t0 = v.turn; moved = false; });
  el.addEventListener("pointermove", (e) => {
    if (x0 === null) { if (v.spec && v.spec.picks && e.pointerType === "mouse") el.style.cursor = hit(v, e) ? "pointer" : ""; return; }
    if (e.buttons === 0) { x0 = null; return; }
    const dx = e.clientX - x0; if (!moved && Math.abs(dx) < 6) return;
    if (!moved) { moved = true; try { el.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } }
    const lim = v.spec.swing || 34; v.turn = Math.max(-lim, Math.min(lim, t0 - dx * .22)); aim(v); overlay(v); restart(v);
  });
  const up = (e) => { if (x0 !== null && !moved && e.type === "pointerup" && v.onPick) { const l = e.target.closest && e.target.closest("[data-pick]"), k = l ? l.getAttribute("data-pick") : hit(v, e); if (k) v.onPick(k); } x0 = null; };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}
export { T, INK };
