// The 3D journey of one commit. Exports start(canvas, hooks); everything is built from simple shapes in code.
import * as T from "./vendor/three.module.min.js";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";

const GAP = 20;                       // distance between stations
const C = { coral: "#ff4f2e", sun: "#ffb800", blue: "#1463ff", teal: "#00a99d", pink: "#ff7fb2", navy: "#17346b", sky: "#7fd0ff", white: "#fffaf4", ink: "#14223f", green: "#1fbf6b", red: "#ff2a3c", grey: "#c9d3e6" };
// Background colour and light level at each station: dawn, day, night at the incident, dawn again
const SKY = ["#ffc7ab", "#a9dcff", "#ffd257", "#9fe6d8", "#3f7dff", "#bfe3ff", "#0d1433", "#ffbfcf"].map(c => new T.Color(c));
const LIGHT = [1, 1, 1, 1, .95, 1, .3, 1];
const WHITE = new T.Color("#ffffff");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const pop = t => { t = clamp(t); return t === 0 ? 0.001 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; };

export function start(canvas, hooks) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = SKY[0].clone();
  scene.fog = new T.Fog(SKY[0].clone(), 34, 62);
  const cam = new T.PerspectiveCamera(32, 1, .1, 120);
  const hemi = new T.HemisphereLight("#ffffff", "#d9c7bd", 1.9);
  const sun = new T.DirectionalLight("#fff1dd", 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -10, near: 1, far: 50 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5;
  scene.add(hemi, sun, sun.target);

  // ---- helpers
  const mats = {};
  const M = (c, o = {}) => mats[c + JSON.stringify(o)] ??= new T.MeshStandardMaterial({ color: c, roughness: .5, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = scene) => {
    const o = new T.Mesh(g, typeof m === "string" ? M(m) : m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  };
  const box = (w, h, d, m, x, y, z, parent, r = .12) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, parent);
  const cyl = (r1, r2, h, m, x, y, z, parent, n = 40) => mesh(new T.CylinderGeometry(r1, r2, h, n), m, x, y, z, parent);
  const ball = (r, m, x, y, z, parent) => mesh(new T.SphereGeometry(r, 32, 24), m, x, y, z, parent);
  const group = (x = 0, y = 0, z = 0, parent = scene) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const tube = (pts, r, m, parent = scene, n = 120) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, "catmullrom", .3), n, r, 12), m, 0, 0, 0, parent);
  // A drawn panel: paint(ctx, w, h, state) is called again on every set()
  const panel = (w, h, paint, x, y, z, parent = scene, px = 128) => {
    const cv = document.createElement("canvas"); cv.width = w * px; cv.height = h * px;
    const g = cv.getContext("2d"), tx = new T.CanvasTexture(cv);
    tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
    const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx, transparent: true, fog: false }));
    o.position.set(x, y, z); parent.add(o);
    let last;
    o.set = s => { const k = JSON.stringify(s); if (k === last) return; last = k; g.clearRect(0, 0, cv.width, cv.height); g.save(); g.scale(px, px); paint(g, w, h, s); g.restore(); tx.needsUpdate = true; };
    return o;
  };
  const F = (s, w = 750) => `${w} ${s}px Archivo, Arial, sans-serif`;
  const CODE = s => `500 ${s}px ui-monospace, Menlo, Consolas, monospace`;
  const round = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const tag = (text, bg, fg, x, y, z, parent, s = .5) => {
    const w = Math.ceil((text.length * s * .64 + s * 1.3) * 8) / 8, h = Math.ceil(s * 1.75 * 8) / 8;
    const p = panel(w, h, (g, w, h, t) => { round(g, 0, 0, w, h, h / 2, bg); g.fillStyle = fg; g.font = F(s); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, w / 2, h / 2 + s * .05, w - s * .6); }, x, y, z, parent);
    p.set(text); return p;
  };
  const tmp = new T.Object3D();
  const inst = (geo, m, n, parent = scene) => { const o = new T.InstancedMesh(geo, typeof m === "string" ? M(m) : m, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; parent.add(o); return o; };
  const place = (o, i, x, y, z, s = 1, ry = 0) => { tmp.position.set(x, y, z); tmp.rotation.set(0, ry, 0); tmp.scale.setScalar(s); tmp.updateMatrix(); o.setMatrixAt(i, tmp.matrix); };

  const ground = new T.Mesh(new T.PlaneGeometry(400, 160), new T.ShadowMaterial({ color: "#101a3a", opacity: .2 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.position.x = 70; scene.add(ground);

  const makeContainer = (color, parent) => {
    const g = group(0, 0, 0, parent), m = M(color, { roughness: .42 });
    box(2.5, 1.1, 1.1, m, 0, 0, 0, g, .04);
    const ribs = inst(new T.BoxGeometry(.07, .9, 1.17), m, 15, g);
    for (let i = 0; i < 15; i++) place(ribs, i, -1.08 + i * .154, 0, 0);
    for (const x of [-1.22, 1.22]) for (const z of [-.53, .53]) box(.12, 1.16, .12, m, x, 0, z, g, .02);
    for (const y of [-.53, .53]) for (const z of [-.53, .53]) box(2.5, .11, .12, m, 0, y, z, g, .02);
    return g;
  };

  const S = [];                       // one update(q, time, p) per station; q is 0 when the station is centred
  const at = i => group(i * GAP, 0, 0);

  // ---- main: the rail the commit travels on
  mesh(new T.CapsuleGeometry(.16, GAP * 7 + 8, 8, 16), C.navy, GAP * 3.5 + 2, .17, 0).rotation.z = Math.PI / 2;

  // ---- 0. Laptop
  {
    const g = at(0), l = group(0, 0, -2.6, g);
    box(7.4, .34, 4.6, "#dfe6f2", 0, .2, .4, l, .16);
    const keys = inst(new RoundedBoxGeometry(.43, .12, .43, 2, .04), C.ink, 48, l);
    for (let i = 0; i < 48; i++) place(keys, i, -2.9 + (i % 12) * .527, .41, -.75 + Math.floor(i / 12) * .52);
    const enter = box(.98, .16, .43, C.coral, 2.63, .42, .29, l, .05);
    box(2.2, .03, .95, "#c6d0e2", 0, .38, 1.95, l, .01);
    const lid = group(0, .3, -1.85, l); lid.rotation.x = -.2;
    box(7.4, 4.8, .22, C.ink, 0, 2.45, 0, lid, .16);
    const lines = ["$ git add .", "$ git commit -m \"fix checkout\"", "[main a1b9f3c] fix checkout", "$ git push"];
    const scr = panel(7, 4.4, (c, w, h, n) => {
      round(c, 0, 0, w, h, .1, "#101b36");
      ["#ff5f57", "#febc2e", "#28c840"].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(.32 + i * .3, .32, .09, 0, 7); c.fill(); });
      let left = n; c.font = CODE(.37);
      lines.forEach((s, i) => { const out = s[0] === "["; c.fillStyle = out ? "#7fe0a8" : "#fff"; const t = s.slice(0, Math.max(0, left)); c.fillText(t, .3, 1.15 + i * .72); left -= s.length; if (left <= 0 && left > -s.length) { c.fillStyle = C.coral; c.fillRect(.34 + t.length * .223, .84 + i * .72, .2, .4); left = -999; } });
    }, 0, 2.45, .125, lid);
    const total = lines.join("").length;
    // mug
    const mug = group(3.5, 0, 1.7, g);
    cyl(.72, .66, 1.45, C.coral, 0, .74, 0, mug); cyl(.6, .6, .04, "#4a2413", 0, 1.47, 0, mug);
    mesh(new T.TorusGeometry(.4, .11, 12, 30), C.coral, .78, .78, 0, mug);
    const ops = panel(1.1, .5, (c, w, h) => { c.fillStyle = "#fff"; c.font = F(.36); c.textAlign = "center"; c.fillText("YAML", w / 2, .37); }, 0, .78, .73, mug); ops.set(1);
    const steam = [0, 1, 2].map(() => { const s = ball(.16, new T.MeshBasicMaterial({ color: "#fff", transparent: true }), 0, 2, 0, mug); s.castShadow = false; return s; });
    // rubber duck
    const duck = group(-3.5, 0, 1.5, g), y = M("#ffc91f", { roughness: .35 });
    const b = ball(.8, y, 0, .62, 0, duck); b.scale.set(1.15, .78, .95);
    ball(.52, y, .38, 1.5, 0, duck); const tail = mesh(new T.ConeGeometry(.3, .6, 20), y, -.95, .95, 0, duck); tail.rotation.z = .9;
    const beak = ball(.22, C.coral, .9, 1.42, 0, duck); beak.scale.set(1.1, .5, .9);
    for (const z of [-.24, .24]) ball(.075, C.ink, .8, 1.68, z, duck);
    duck.rotation.y = -.75;
    // sticky note
    const note = panel(1.7, 1.5, (c, w, h) => { c.fillStyle = "#ffe45c"; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; c.font = F(.31, 650); c.textAlign = "center"; ["works", "on my", "machine"].forEach((s, i) => c.fillText(s, w / 2, .46 + i * .38)); }, 3.15, 4.15, .16, lid); note.set(1); note.rotation.z = -.12;
    S.push((q, t) => {
      const cycle = still ? total : (t * 15) % (total + 45);
      scr.set(Math.floor(q > .12 ? total : Math.min(cycle, total)));
      enter.position.y = .42 - (q > .1 && q < .2 || (q <= .1 && cycle > total && cycle < total + 4) ? .07 : 0);
      steam.forEach((s, i) => { const k = (t * .35 + i / 3) % 1; s.position.set(Math.sin(k * 5 + i) * .16, 1.6 + k * 1.7, 0); s.scale.setScalar(.6 + k); s.material.opacity = .7 * (1 - k); });
      duck.rotation.z = Math.sin(t * 2) * .05;
    });
  }

  // ---- 1. Git: branch and merge
  const branchY = x => 3.5 * ease((x + 6.4) / 3.4) * (1 - ease((x - 2.9) / 3.4));
  {
    const g = at(1), pts = [];
    for (let x = -6.4; x <= 6.31; x += .5) pts.push([x, .17 + branchY(x), 0]);
    tube(pts, .15, C.coral, g);
    for (const x of [-2.4, 0, 2.4]) ball(.34, C.coral, x, .17 + branchY(x), 0, g);
    for (const x of [-7.6, -3.4, 0, 3.4, 7.4]) ball(.34, C.navy, x, .17, 0, g);
    const t2 = []; for (let x = -3; x <= 9; x += .5) t2.push([x, .17 + 1.9 * ease((x + 3) / 3) * (1 - ease((x - 5) / 3)), -1.6]);
    tube(t2, .12, C.teal, g); for (const x of [.6, 3]) ball(.28, C.teal, x, 2.07, -1.6, g);
    tag("main", C.navy, "#fff", -3.1, 1.15, .5, g, .46);
    tag("fix/checkout", C.coral, "#fff", .1, 2.95, .7, g, .5);
    const pr = panel(3.5, 1.9, (c, w, h, ok) => {
      round(c, 0, 0, w, h, .2, "#fff"); c.fillStyle = C.ink; c.font = F(.33); c.fillText("Pull request", .28, .56);
      c.font = F(.25, 500); c.fillStyle = "#4c5a78"; c.fillText("+12  −3   2 reviews", .28, .95);
      round(c, .28, 1.2, 2.2, .46, .23, ok ? C.green : "#8a96b0"); c.fillStyle = "#fff"; c.font = F(.25); c.fillText(ok ? "✓ Merged" : "In review", .55, 1.52);
    }, 2.2, 7.3, -.6, g);
    S.push((q, t) => { pr.set(q > .1); pr.position.y = 7.3 + Math.sin(t * 1.3) * .1; });
  }

  // ---- 2. Pipeline
  const lamps = [];
  {
    const g = at(2), names = ["build", "test", "package"], col = [C.blue, C.teal, C.coral];
    const parts = names.map((n, i) => {
      const x = (i - 1) * 3.7, m = group(x, 0, 0, g);
      for (const z of [-1.15, 1.15]) box(2.5, 2.5, .5, col[i], 0, 1.25, z, m, .1);
      box(2.7, 1.5, 2.9, col[i], 0, 3.1, 0, m, .2); box(2.9, .25, 3.1, C.white, 0, 2.38, 0, m, .08);
      const p = panel(2.3, .8, (c, w, h) => { c.fillStyle = "#fff"; c.font = F(.52); c.textAlign = "center"; c.fillText(n, w / 2, .58); }, 0, 3.15, 1.46, m); p.set(1);
      cyl(.12, .12, .5, C.ink, .8, 4.05, 0, m); const lamp = ball(.3, new T.MeshStandardMaterial({ color: "#fff" }), .8, 4.45, 0, m); lamps.push({ lamp, x });
      return m;
    });
    const gears = [[-.35, 4.3, 1.3, 1, C.sun], [.0, 4.2, -.4, .8, C.white]].map(([x, yy, z, r, c], i) => {
      const k = group(x + (i ? -3.9 : -.2), yy + .2, z - 1.2, g), d = cyl(r * .78, r * .78, .3, c, 0, 0, 0, k); d.rotation.x = Math.PI / 2;
      for (let j = 0; j < 10; j++) { const a = j / 10 * 6.283, b = box(.3 * r, .4 * r, .3, c, Math.cos(a) * r * .9, Math.sin(a) * r * .9, 0, k, .04); b.rotation.z = a + Math.PI / 2; }
      cyl(.2, .2, .36, C.ink, 0, 0, 0, k).rotation.x = Math.PI / 2; return k;
    });
    S.push((q, t) => {
      lamps.forEach(l => { const on = q * GAP > l.x + .6, busy = !on && q * GAP > l.x - 1.6; l.lamp.material.color.set(on ? C.green : busy ? C.sun : "#fff"); l.lamp.material.emissive.set(on ? C.green : busy && Math.sin(t * 12) > 0 ? C.sun : "#000"); l.lamp.material.emissiveIntensity = .5; });
      parts.forEach((m, i) => { const busy = Math.abs(q * GAP - (i - 1) * 3.7) < 1.5; m.scale.y = busy && !still ? 1 + Math.sin(t * 22) * .018 : 1; });
      gears[0].rotation.z = t; gears[1].rotation.z = -t * 1.25;
    });
  }

  // ---- 3. Security gate
  const bugs = [];
  {
    const g = at(3), ring = mesh(new T.TorusGeometry(2.5, .3, 20, 70), C.white, 0, 1.9, 0, g); ring.rotation.y = Math.PI / 2;
    const ring2 = mesh(new T.TorusGeometry(2.5, .12, 12, 70), new T.MeshStandardMaterial({ color: C.teal, emissive: C.teal, emissiveIntensity: .6 }), .3, 1.9, 0, g); ring2.rotation.y = Math.PI / 2;
    const beam = new T.Mesh(new T.CircleGeometry(2.3, 50), new T.MeshBasicMaterial({ color: "#00c9b4", transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false })); beam.position.set(0, 1.9, 0); beam.rotation.y = Math.PI / 2; g.add(beam);
    const sh = new T.Shape(); sh.moveTo(0, 2); sh.bezierCurveTo(.7, 1.5, 1.2, 1.4, 1.7, 1.35); sh.bezierCurveTo(1.75, -.3, 1.2, -1.4, 0, -2.1); sh.bezierCurveTo(-1.2, -1.4, -1.75, -.3, -1.7, 1.35); sh.bezierCurveTo(-1.2, 1.4, -.7, 1.5, 0, 2);
    const shield = group(2.9, 3.6, -3.2, g), eo = { depth: .4, bevelSize: .12, bevelThickness: .12, bevelSegments: 4, curveSegments: 20 };
    mesh(new T.ExtrudeGeometry(sh, eo), C.blue, 0, 0, 0, shield);
    const ck = new T.Shape([[-.95, 0], [-.6, .36], [-.2, -.06], [.72, .9], [1.06, .55], [-.2, -.75]].map(p => new T.Vector2(...p)));
    const tick = mesh(new T.ExtrudeGeometry(ck, { depth: .2, bevelSize: .04, bevelThickness: .04 }), C.white, 0, 0, .5, shield);
    const list = panel(3.6, 2.5, (c, w, h, n) => {
      round(c, 0, 0, w, h, .2, "#fff"); c.font = F(.32); c.fillStyle = C.ink; c.fillText(n > 3 ? "Signed and safe" : "Scanning image", .28, .56);
      ["leaked secret", "old OpenSSL", "runs as root"].forEach((s, i) => { c.font = F(.27, 550); c.fillStyle = i < n ? C.green : C.red; c.fillText(i < n ? "✓" : "✕", .3, 1.1 + i * .46); c.fillStyle = "#33415f"; c.fillText(s + (i < n ? " fixed" : ""), .72, 1.1 + i * .46); });
    }, -1.9, 5.9, -1.6, g);
    for (let i = 0; i < 3; i++) { const b = group(); const core = mesh(new T.IcosahedronGeometry(.3, 0), new T.MeshStandardMaterial({ color: C.red, emissive: C.red, emissiveIntensity: .35, flatShading: true }), 0, 0, 0, b); for (let j = 0; j < 8; j++) { const s = mesh(new T.ConeGeometry(.07, .34, 6), core.material, 0, 0, 0, b); const v = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (j + .5) / 8), j * 2.4); s.position.copy(v).multiplyScalar(.36); s.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); } b.visible = false; bugs.push(b); }
    S.push((q, t, p, token) => {
      const d = q * GAP;
      beam.position.x = Math.sin(t * 3) * .5; beam.material.opacity = .2 + .25 * (Math.abs(d) < 2.5 ? 1 : 0);
      list.set(clamp(Math.floor((d + 1.6) / .9), 0, 4)); shield.rotation.y = Math.sin(t) * .25; tick.scale.setScalar(pop((d - 1.3) / 1.5));
      bugs.forEach((b, i) => {
        const out = clamp((d + 1.2 - i * .9) / 2), a = t * .9 + i * 2.1;
        b.visible = q > -.75 && out < 1;
        b.position.set(token.x + Math.cos(a) * 1.45 * (1 + out * 2), token.y + .25 + Math.sin(a * 1.3) * .8 + out * 2.5, token.z + Math.sin(a) * 1.2 + out * 3);
        b.scale.setScalar(Math.max(.001, ease((q + .75) * 6) * (1 - out))); b.rotation.set(t, t * 1.3, 0);
      });
    });
  }

  // ---- 4. Infrastructure as code
  {
    const g = at(4), racks = [];
    const grid = new T.GridHelper(15, 15, "#9dbdff", "#86abff"); grid.position.set(0, .02, -2.5); g.add(grid);
    const hs = [3.4, 4.6, 5.6, 4.2, 3];
    hs.forEach((h, i) => {
      const x = (i - 2) * 2.15, r = group(x, 0, -3, g);
      const e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.7, h, 1.9)), new T.LineDashedMaterial({ color: "#fff", dashSize: .16, gapSize: .1 })); e.computeLineDistances(); e.position.y = h / 2; r.add(e);
      const s = group(0, 0, 0, r); box(1.7, h, 1.9, i % 2 ? C.white : C.navy, 0, h / 2, 0, s, .1);
      const leds = [];
      for (let y = .5; y < h - .3; y += .52) { box(1.36, .34, .08, i % 2 ? C.navy : "#2c5299", 0, y, .95, s, .03); const l = new T.Mesh(new T.CircleGeometry(.065, 14), new T.MeshBasicMaterial({ color: C.green })); l.position.set(.48, y, 1.0); s.add(l); leds.push(l); }
      racks.push({ s, leds });
    });
    const plan = panel(4.9, 2.1, (c, w, h, n) => {
      round(c, 0, 0, w, h, .18, "#101b36"); c.font = CODE(.3); c.fillStyle = "#fff"; c.fillText("$ terraform apply", .3, .56);
      c.fillStyle = "#8ff0b6"; c.fillText(n < 5 ? `+ creating node ${n + 1} of 5` : "Apply complete!", .3, 1.08); c.fillStyle = "#b9c8ea"; c.fillText(n < 5 ? "0 to destroy" : "5 added, 0 destroyed", .3, 1.6);
    }, -.3, 7.2, -2.6, g);
    S.push((q, t) => {
      let n = 0;
      racks.forEach((r, i) => { const k = clamp((q * GAP + 4.4 - i * 1.5) / 1.3); r.s.scale.y = Math.max(.001, pop(k)); r.s.visible = k > 0; if (k >= 1) n++; r.leds.forEach((l, j) => l.material.color.set(Math.sin(t * (3 + j % 3) + i * 2 + j * 1.7) > -.3 ? "#4dffa0" : "#1c5a44")); });
      plan.set(n);
    });
  }

  // ---- cluster builder, used for the cluster and the incident
  const cluster = (g, nodes) => {
    const pods = [], geo = new RoundedBoxGeometry(.74, .74, .74, 3, .13);
    nodes.forEach(([x, z, label], n) => {
      const b = cyl(2.15, 2.3, .5, C.white, x, .25, z, g, 6); b.rotation.y = Math.PI / 6;
      tag(label, C.ink, "#fff", x, .36, z + 2.2, g, .3);
      for (let i = 0; i < 7; i++) { const a = i / 6 * 6.283, r = i === 6 ? 0 : 1.25, m = mesh(geo, new T.MeshStandardMaterial({ color: C.blue, roughness: .4 }), x + Math.cos(a) * r, .88, z + Math.sin(a) * r, g); m.userData = { dead: -9, i: n * 7 + i }; pods.push(m); }
    });
    return pods;
  };
  const tappable = [];

  // ---- 5. Kubernetes cluster
  {
    const g = at(5), pods = cluster(g, [[-4.1, -1.4, "node-1"], [0, -3.2, "node-2"], [4.1, -1.4, "node-3"]]);
    tappable.push(...pods);
    const wheel = group(0, 5.9, -5.6, g), wm = M(C.blue, { roughness: .35 });
    mesh(new T.TorusGeometry(1.7, .2, 16, 60), wm, 0, 0, 0, wheel); cyl(.45, .45, .5, wm, 0, 0, 0, wheel).rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, s = mesh(new T.CapsuleGeometry(.11, 2, 6, 12), wm, Math.sin(a) * 1.35, Math.cos(a) * 1.35, 0, wheel); s.rotation.z = -a; }
    const rep = tag("replicas: 00", "#fff", C.ink, 0, 3.05, -1.2, g, .5), rep2 = panel(4, .9, (c, w, h, n) => { round(c, 0, 0, w, h, h / 2, "#fff"); c.fillStyle = C.ink; c.font = F(.46); c.textAlign = "center"; c.fillText(`replicas: ${n} / 21`, w / 2, .61); }, 0, 3.05, -1, g); rep.visible = false;
    const req = inst(new T.SphereGeometry(.13, 14, 10), new T.MeshStandardMaterial({ color: C.coral, emissive: C.coral, emissiveIntensity: .4 }), 36, g);
    S.push((q, t) => {
      const want = clamp(Math.floor((q + .38) * 42), 3, 21); let live = 0;
      pods.forEach(m => {
        const order = (m.userData.i % 7) * 3 + Math.floor(m.userData.i / 7), since = t - m.userData.dead, up = order < want && since > 1.3;
        m.userData.k = mix(m.userData.k ?? 0, up ? 1 : 0, .16); m.scale.setScalar(Math.max(.001, pop(m.userData.k))); if (up) live++;
        m.material.color.set(since < 2.6 ? C.green : [C.blue, C.teal, C.coral][order % 3]);
        m.position.y = .88 + Math.sin(t * 2 + m.userData.i) * .03;
      });
      rep2.set(live); wheel.rotation.z = -t * .35;
      for (let i = 0; i < 36; i++) { const k = (t * .33 + i / 36) % 1, to = pods[(i * 5) % 21].position, x0 = -9 + (i % 4) * .3; place(req, i, mix(x0, to.x, k), .5 + Math.sin(k * Math.PI) * 2.5, mix(3.4, to.z, k), k > .96 ? .01 : 1); }
      req.instanceMatrix.needsUpdate = true;
    });
  }

  // ---- 6. The 03:07 page
  const alarm = new T.PointLight(C.red, 0, 30, 1.2); alarm.position.set(6 * GAP, 5, 3); scene.add(alarm);
  let fixedAt = null;
  {
    const g = at(6), pods = cluster(g, [[2.3, -1.5, "node-1"]]); tappable.push(...pods); pods.forEach(p => p.userData.incident = true);
    const ph = group(-2.5, 2.9, -.9, g); box(2.9, 5.5, .34, "#05081a", 0, 0, 0, ph, .3);
    const scr = panel(2.6, 5.2, (c, w, h, ok) => {
      round(c, 0, 0, w, h, .25, ok ? "#0f7a4a" : "#d0142a"); c.textAlign = "center"; c.fillStyle = "#fff"; c.font = F(.78); c.fillText(ok ? "03:11" : "03:07", w / 2, 1.45);
      c.font = F(.27, 600); c.fillText(ok ? "Resolved" : "You are on call", w / 2, 1.95);
      round(c, .16, 2.45, w - .32, 1.75, .16, "#fff"); c.textAlign = "left"; c.fillStyle = C.ink; c.font = F(.23); c.fillText(ok ? "Rolled back" : "checkout is down", .32, 2.86); c.font = F(.22, 500); (ok ? ["Errors back to 0.1%", "Back to sleep"] : ["Error rate 38%", "CrashLoopBackOff"]).forEach((s, i) => c.fillText(s, .32, 3.25 + i * .36));
    }, 0, 0, .18, ph);
    const chart = panel(6, 2.9, (c, w, h, [k, ok]) => {
      round(c, 0, 0, w, h, .2, "#1b2554"); c.fillStyle = "#c8d2f5"; c.font = F(.28, 600); c.fillText("Errors per minute", .3, .5);
      c.strokeStyle = "#35427c"; c.lineWidth = .02; for (let y = .9; y < h; y += .5) { c.beginPath(); c.moveTo(.3, y); c.lineTo(w - .3, y); c.stroke(); }
      c.strokeStyle = ok ? "#4dffa0" : "#ff4a5c"; c.lineWidth = .08; c.lineJoin = "round"; c.beginPath();
      for (let i = 0; i <= 60; i++) { const u = i / 60, n = Math.sin(i * 1.7 + k) * .05 + Math.sin(i * .6 + k) * .04, v = .1 + n + (ok ? .75 * Math.exp(-(((u - .45) / .12) ** 2)) : .75 * ease((u - .5) / .18)); c.lineTo(.3 + u * (w - .6), h - .3 - v * (h - 1)); } c.stroke();
    }, 1.6, 7.1, -3, g);
    S.push((q, t) => {
      const ok = fixedAt !== null;
      scr.set(ok); chart.set([still ? 0 : Math.floor(t * 8) % 60, ok]);
      ph.rotation.set(0, .3, ok || still ? 0 : Math.sin(t * 50) * .022 * (Math.sin(t * 3) > 0 ? 1 : 0));
      pods.forEach(m => {
        const bad = m.userData.i % 2 === 0 && !ok, since = t - m.userData.dead;
        m.material.color.set(bad ? C.red : C.green); m.material.emissive.set(bad ? C.red : C.green); m.material.emissiveIntensity = bad ? .5 + .4 * Math.sin(t * 7 + m.userData.i) : .25;
        m.scale.setScalar(since < 1 ? Math.max(.01, since) : bad && !still ? 1 - .5 * Math.max(0, Math.sin(t * 2 + m.userData.i)) ** 6 : 1);
      });
      alarm.intensity = Math.abs(q) < .6 ? ok ? 25 : 70 + 60 * Math.sin(t * 5) : 0; alarm.color.set(ok ? C.green : C.red);
      if (q > .36 && !ok) fix(t);
      if (q < -.6) fixedAt = null;
    });
  }
  const fix = t => { if (fixedAt === null) { fixedAt = t; hooks.fixed?.(true); } };

  // ---- 7. AI operations
  {
    const g = at(7), core = group(0, 3.5, -2.2, g), nodes = [], N = 46;
    for (let i = 0; i < N; i++) nodes.push(new T.Vector3().setFromSphericalCoords(2.05, Math.acos(1 - 2 * (i + .5) / N), i * 2.39996));
    const dots = inst(new T.SphereGeometry(.15, 16, 12), new T.MeshStandardMaterial({ color: "#fff", roughness: .4 }), N, core); const cs = [C.blue, C.coral, C.teal].map(c => new T.Color(c));
    nodes.forEach((v, i) => { place(dots, i, v.x, v.y, v.z, 1 + (i % 3) * .25); dots.setColorAt(i, cs[i % 3]); });
    const seg = []; nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && a.distanceTo(b) < 1.15) seg.push(a, b); }));
    core.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(seg), new T.LineBasicMaterial({ color: C.navy })));
    const heart = ball(1.05, new T.MeshStandardMaterial({ color: C.coral, emissive: C.coral, emissiveIntensity: .35, roughness: .3 }), 0, 0, 0, core);
    cyl(1.5, 1.9, .6, C.navy, 0, .3, -2.2, g); cyl(1.2, 1.4, .4, C.white, 0, .78, -2.2, g);
    const al = inst(new RoundedBoxGeometry(.5, .5, .5, 2, .1), new T.MeshStandardMaterial({ color: C.red, emissive: C.red, emissiveIntensity: .2 }), 26, g);
    const card = panel(4, 2, (c, w, h) => { round(c, 0, 0, w, h, .2, "#fff"); c.fillStyle = C.green; c.font = F(.29); c.fillText("1 root cause", .28, .56); c.fillStyle = C.ink; c.font = F(.33); c.fillText("Bad config in release", .28, 1.05, w - .5); c.font = F(.26, 500); c.fillStyle = "#4c5a78"; c.fillText("26 alerts grouped", .28, 1.5); }, 1.5, 6.75, -.9, g); card.set(1);
    [["MLOps", C.pink, C.ink, -3.3], ["LLMOps", C.navy, "#fff", 0], ["AIOps", C.sky, C.ink, 3.3]].forEach(([n, b, f, x]) => tag(n, b, f, x, .95, .8, g, .52));
    S.push((q, t) => {
      core.rotation.y = t * .3; heart.scale.setScalar(1 + Math.sin(t * 3) * .05);
      for (let i = 0; i < 26; i++) { const k = clamp((q + .42) * 3.2 - i * .018), e = ease(k), a = i * 2.4, r = mix(4.2 + (i % 5) * .5, .2, e); place(al, i, -3.2 * (1 - e) + Math.cos(a) * r * .6, 3.6 + Math.sin(a + t * .3) * r * .62, -2.2 + Math.sin(a * 1.7) * r * .4, Math.max(.001, 1 - e * 1.05), t + i); }
      al.instanceMatrix.needsUpdate = true; card.scale.setScalar(pop((q + .18) * 5));
    });
  }

  // ---- background clouds
  const cl = inst(new T.SphereGeometry(1, 24, 18), new T.MeshStandardMaterial({ color: "#fff", roughness: 1, emissive: "#ffffff", emissiveIntensity: .12 }), 95); cl.castShadow = false;
  for (let i = 0; i < 19; i++) for (let j = 0; j < 5; j++) { tmp.position.set(13 + i * 8 + (j - 2) * 1.25, 9 + (i * 37 % 5) * .9 + (j % 2) * .3, -15 - (i * 53 % 7)); tmp.rotation.set(0, 0, 0); const s = [.7, 1.1, 1.5, 1.15, .75][j]; tmp.scale.set(s * 1.15, s * .8, s); tmp.updateMatrix(); cl.setMatrixAt(i * 5 + j, tmp.matrix); }

  // ---- the commit
  const token = group(), cube = box(.95, .95, .95, new T.MeshStandardMaterial({ color: C.coral, emissive: C.coral, emissiveIntensity: .25, roughness: .3 }), 0, 0, 0, token, .2);
  const hash = tag("a1b9f3c", "#fff", C.ink, -1.75, .1, .2, token, .36), ship = makeContainer(C.coral, token);

  // ---- the DevOps ninja, who rides along
  const ninja = group(), suit = M("#262f4f", { roughness: .7 }), skin = M("#f6c7a0"), cloth = M("#e3202f", { roughness: .6 }), steel = M("#e8eef8", { roughness: .2, metalness: .35 });
  const nb = group(0, 0, 0, ninja), head = group(0, 1.12, 0, nb), arm = group(.34, .74, .1, nb), tails = [];
  ball(.52, suit, 0, 0, 0, head).scale.set(1, .93, .96);
  mesh(new T.SphereGeometry(.53, 30, 12, Math.PI / 2 - .85, 1.7, 1.3, .48), skin, 0, .0, 0, head).scale.set(1, .93, .97);
  for (const k of [-1, 1]) {
    ball(.105, M("#fff"), k * .17, .06, .47, head).scale.set(1, 1, .45); ball(.055, M("#0a0f22"), k * .15, .05, .52, head).scale.set(1, 1.2, .5);
    const brow = box(.24, .055, .05, "#0a0f22", k * .17, .17, .5, head, .02); brow.rotation.z = k * .38;
    const leg = mesh(new T.CapsuleGeometry(.13, .14, 6, 14), suit, k * .17, .2, 0, nb); leg.rotation.z = k * .12; ball(.15, suit, k * .2, .1, .06, nb).scale.set(.9, .65, 1.35);
  }
  const band = mesh(new T.TorusGeometry(.49, .06, 10, 40), cloth, 0, .24, 0, head); band.rotation.x = Math.PI / 2; band.scale.set(.96, .94, 1.5);
  for (const k of [0, 1]) { const g = group(-.1, .24, -.46, head), m = box(.13, .05, .75, cloth, 0, 0, -.36, g, .02); m.castShadow = false; tails.push(g); g.rotation.y = .5 + k * .35; }
  mesh(new T.CapsuleGeometry(.27, .2, 8, 20), suit, 0, .52, 0, nb); const belt = mesh(new T.TorusGeometry(.26, .06, 10, 30), cloth, 0, .44, 0, nb); belt.rotation.x = Math.PI / 2;
  const off = mesh(new T.CapsuleGeometry(.1, .24, 6, 12), suit, -.36, .6, .12, nb); off.rotation.set(-.6, 0, -.5);
  mesh(new T.CapsuleGeometry(.1, .24, 6, 12), suit, .1, -.06, .1, arm).rotation.set(-.9, 0, .7); ball(.11, skin, .22, -.02, .26, arm);
  const sword = group(.22, -.02, .28, arm); cyl(.045, .045, .34, "#0a0f22", 0, 0, 0, sword, 12); cyl(.11, .11, .03, C.sun, 0, .19, 0, sword, 20); box(.075, 1.15, .025, steel, 0, .78, 0, sword, .01); sword.rotation.set(.35, 0, -.55);
  ninja.scale.setScalar(1.18);
  const side = [0, 0, 0, 0, 0, 2, -.2, 1.5];
  let way = 1;                        // 1 facing forward, -1 when the visitor scrolls back
  const moveNinja = (t, dt, tx, ty, boxed) => {
    const i = Math.min(7, Math.floor(p)), sx = mix(side[i], side[Math.min(7, i + 1)], ease((p - i - .3) / .4));
    let y = ty + (boxed ? .57 : .48), z = 0, hop = 0;
    const d = (p - 2) * GAP, k = ease((d + 7) / 1.5) * (1 - ease((d - 5.4) / 1.5));         // leaps across the pipeline machines
    y = mix(y, 3.87, k); z = .75 * k; hop = k * Math.abs(Math.sin(Math.PI * d / 3.7)) * 1.1;
    const land = ease((p - 4.5) / .3); y = mix(y, 0, land); z = mix(z, 1.8, land); hop += Math.sin(Math.PI * clamp((p - 4.5) / .3)) * 1.6;
    const perch = ease((p - 6.62) / .22); y = mix(y, 7.74, perch); z = mix(z, -.9, perch); hop += Math.sin(Math.PI * perch) * 1.2;  // ends on the root-cause card
    if (p > 4.8 && p < 6.6) hop += Math.abs(Math.sin(p * GAP * .9)) * .7 * clamp(Math.abs(p - Math.round(p)) * 12 - 1);
    const start = ease(p / .22); let x = tx + sx; x = mix(-1.5, x, start); y = mix(5.07, y, start); z = mix(-5.3, z, start); hop += Math.sin(Math.PI * clamp(p / .22)) * 1.8;  // starts on top of the laptop
    ninja.position.set(x, y + hop, z);
    const cut = fixedAt === null ? 9 : t - fixedAt, air = clamp(hop);
    if (Math.abs(target - p) > .004) way = mix(way, Math.sign(target - p), 1 - Math.exp(-dt * 9)); else if (p < .05 || p > 6.95) way = mix(way, 1, 1 - Math.exp(-dt * 6));
    nb.rotation.set(0, way * mix(.35, .75, start) * (p > 4.8 ? .5 : 1) + (cut < .7 ? ease(cut / .7) * 6.283 : 0), 0); nb.scale.y = 1 + Math.sin(t * 3.4) * .018;
    arm.rotation.z = Math.sin(t * 1.7) * .08 + air * .7; head.rotation.z = Math.sin(t * 1.1) * .05;
    tails.forEach((g, j) => { g.rotation.x = .25 + Math.sin(t * 5 + j) * .2; });
  };
  const trail = inst(new T.SphereGeometry(.11, 10, 8), new T.MeshBasicMaterial({ color: "#fff" }), 14); trail.castShadow = false;

  // ---- camera, size and loop
  let w = 1, h = 1, target = 0, p = 0, tall = false, seen = true, raf = 0, last = 0, dpr = Math.min(devicePixelRatio, 2);
  const size = () => {
    w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return;
    tall = w / h < .9; gl.setPixelRatio(Math.min(dpr, tall ? 2 : 1.75)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  const view = [[0, 2.5, 5.6], [0, 3.7, 5.6], [0, 2.3, 5.7], [0, 3.1, 5.7], [0, 3.7, 6], [0, 2.9, 6.2], [0, 2.9, 5.9], [0, 4, 5.9]]; // look x, look y, half width to fit
  const swing = [.1, -.22, .2, -.3, .2, 0, .08, -.1];
  const frame = ms => {
    raf = 0;
    const t = still ? 2 : ms / 1000, dt = Math.min(.25, (ms - last) / 1000); last = ms; p = still ? target : mix(p, target, 1 - Math.exp(-dt * 7));  // same pace at any frame rate
    if (Math.abs(p - target) < .0004) p = target;
    const i = Math.min(7, Math.floor(p)), f = p - i, j = Math.min(7, i + 1), e = ease((f - .24) / .52), L = k => mix(view[i][k], view[j][k], e);
    const near = Math.round(p), tx = p * GAP, q1 = p - 1;
    // commit
    const isBox = p > 2.19;
    token.position.set(tx, .95 + (isBox ? .15 : 0) + branchY(q1 * GAP), 0);
    const show = p < .1 ? ease(p / .1) : p > 4.55 ? 1 - ease((p - 4.55) / .25) : 1; token.visible = show > .01; token.scale.setScalar(Math.max(.001, show));
    cube.visible = hash.visible = !isBox; ship.visible = isBox; cube.rotation.set(0, 0, Math.sin(t * 2.2) * .04);
    for (let k = 0; k < 14; k++) { const x = tx - .9 - k * .42; place(trail, k, x, .95 + branchY(x - GAP), 0, token.visible && !isBox ? (1 - k / 14) * show : .001); } trail.instanceMatrix.needsUpdate = true;
    moveNinja(t, dt, tx, token.position.y, isBox);
    S.forEach((u, k) => { if (Math.abs(p - k) < 1.1) u(p - k, t, p, token.position); });
    // colour and light
    scene.background.copy(SKY[i]).lerp(SKY[j], e).lerp(WHITE, i < 5 ? .5 * Math.sin(Math.PI * e) : 0); scene.fog.color.copy(scene.background);
    const li = mix(LIGHT[i], LIGHT[j], e) + (near === 6 && fixedAt !== null ? .15 : 0); hemi.intensity = 1.9 * li; sun.intensity = 2.3 * li; cl.material.emissiveIntensity = .12 * li;
    hooks.sky?.(scene.background.getHexString(), li);
    // camera
    let cx = (i + e) * GAP + L(0); if (tall) cx = mix(cx, tx, .25);
    const half = L(2) * (tall ? .9 : 1.18), tan = Math.tan(cam.fov * Math.PI / 360), d = Math.max(half / (tan * Math.min(cam.aspect, 1.15)), 16), sw = mix(swing[i], swing[j], e) + (still ? 0 : Math.sin(t * .4) * .03), ly = L(1);
    cam.position.set(cx + Math.sin(sw) * d, ly + d * .2, Math.cos(sw) * d); cam.lookAt(cx, ly, -.8);
    scene.fog.near = d + 12; scene.fog.far = d + 34;
    const hero = 1 - ease(p / .35); cam.setViewOffset(w, h, tall ? 0 : -w * .17, tall ? h * mix(.17, -.13, hero) : 0, w, h);
    sun.position.set(cx - 7, 15, 11); sun.target.position.set(cx, 0, 0);
    gl.render(scene, cam); hooks.progress?.(p);
    if (seen && (!still || p !== target)) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(canvas);
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }); io.observe(canvas);

  // ---- tap a pod
  const ray = new T.Raycaster();
  const hit = e => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); return ray.intersectObjects(tappable)[0]?.object; };
  canvas.addEventListener("click", e => { const m = hit(e); if (!m) return; const t = still ? 2 : performance.now() / 1000; if (m.userData.incident) { fix(t); wake(); } else if (!still) { m.userData.dead = t; hooks.killed?.(); } });
  canvas.addEventListener("pointermove", e => { if (e.pointerType === "mouse") canvas.style.cursor = hit(e) ? "pointer" : ""; });
  size(); wake();
  return { go(v) { target = v; wake(); }, jump(v) { target = p = v; wake(); }, fix() { fix(still ? 2 : performance.now() / 1000); wake(); }, killOne() { const t = performance.now() / 1000, a = tappable.filter(m => !m.userData.incident && m.scale.x > .9); if (a.length && !still) { a[Math.floor(Math.random() * a.length)].userData.dead = t; } } };
}
