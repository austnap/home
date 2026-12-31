// The toys and beach props. Parts that never move on their own are merged into one mesh with painted-on colors, to keep the page fast.
import * as T from 'three';
import { RoundedBoxGeometry as RB } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const toyMat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, clearcoat: .55, clearcoatRoughness: .25, side: T.DoubleSide });
export const mattMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
const box = (w, h, d, r = .08) => new RB(w, h, d, 4, r), ball = (r, n = 28) => new T.SphereGeometry(r, n, n * .7 | 0), pill = (r, l) => new T.CapsuleGeometry(r, l, 8, 18), rod = (a, b, h) => new T.CylinderGeometry(a, b, h, 28);
const puck = (r, h, b = .08) => { const p = [new T.Vector2(0, -h / 2)]; for (let k = 0; k < 2; k++) for (let i = 0; i <= 6; i++) { const a = (k - 1 + i / 6) * Math.PI / 2; p.push(new T.Vector2(r - b + Math.cos(a) * b, (k ? h / 2 - b : b - h / 2) + Math.sin(a) * b)); } p.push(new T.Vector2(0, h / 2)); return new T.LatheGeometry(p, 48); };

// Collects shapes, then merges them
class Kit {
  parts = [];
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.parts.push([geo, new T.Color(color), new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s))]); return this; }
  mesh(mat = toyMat, shadow = true) {
    const P = [], N = [], C = [], I = []; let base = 0; const v = new T.Vector3(), nm = new T.Matrix3();
    for (const [g, c, m] of this.parts) {
      const p = g.attributes.position, n = g.attributes.normal; nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
      if (g.index) for (const i of g.index.array) I.push(i + base); else for (let i = 0; i < p.count; i++) I.push(i + base);
      base += p.count;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = shadow; return o;
  }
}
const kit = () => new Kit(), group = (...k) => { const g = new T.Group(); g.add(...k); return g; };
const star = (a, b, d = .08) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const t = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? a : b; s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r); } return new T.ExtrudeGeometry(s, { depth: d, bevelSize: .05, bevelThickness: .05, bevelSegments: 4 }); };
const ease = (a, b, t) => a + (b - a) * t;

// Each toy returns { g: the model, tick(on, t, dt, crab) }, where "on" runs from 0 to 1 as the crab arrives
export function games(meepleGeo) {
  const g = new T.Group(), boxes = [];
  [['#12808f', 1.9, 0, .16], ['#ffb81f', 1.75, .47, -.2], ['#e8382b', 1.6, .94, .12]].forEach(([c, w, y, r]) => {
    const b = kit().add(box(w, .3, w, .05), c, 0, .32).add(box(w - .07, .32, w - .07, .05), '#fff3dc', 0, .14).add(box(w * .5, .13, .04, .02), '#fff3dc', 0, .33, w / 2).mesh(); b.position.y = y; b.rotation.y = r; g.add(b); boxes.push([b, y, r]);
  });
  const m = new T.Mesh(meepleGeo, new T.MeshPhysicalMaterial({ color: '#8a3fe8', roughness: .4, clearcoat: .6 })); m.scale.setScalar(.56); m.castShadow = true; g.add(m);
  const D = .42, k = kit().add(box(D, D, D, .08), '#fff8ea'), dot = ball(.04, 10), q = .11, s = D / 2 - .01, ink = '#2a1233';
  [[-q, q], [q, -q], [-q, -q], [q, q], [0, 0]].forEach(([a, b]) => k.add(dot, ink, a, b, s)); [[-q, -q], [q, q]].forEach(([a, b]) => k.add(dot, ink, a, s, b)); k.add(ball(.06, 12), '#e8382b', s, 0, 0); [[-q, -q], [0, 0], [q, q]].forEach(([a, b]) => k.add(dot, ink, -s, a, b)); [[-q, -q], [q, q], [-q, q], [q, -q]].forEach(([a, b]) => k.add(dot, ink, a, -s, b)); [[-q, -q], [q, q], [-q, q], [q, -q], [-q, 0], [q, 0]].forEach(([a, b]) => k.add(dot, ink, a, b, -s));
  const die = k.mesh(); g.add(die);
  return { g, tick(on, t) {
    const h = Math.abs(Math.sin(t * 5)) * on; m.position.set(-.3, 1.42 + h * .55, .15); m.rotation.y = .2 + on * Math.sin(t * 2.5) * .8;
    const d = Math.abs(Math.sin(t * 3.2 + 1)) * on; die.position.set(.42, 1.64 + d * 1.1, .3); die.rotation.set(on * t * 5 % 6.283 * on, -.3 + on * t * 3, 0);
    boxes.forEach(([b, y, r], i) => { b.position.y = y + on * i * .1 * (1 + Math.sin(t * 5) * .5); b.rotation.y = r + on * Math.sin(t * 2.5 + i * 2) * .14; });
  } };
}

export function shows() {
  const red = '#d01a30', gold = '#ffb52e', k = kit().add(box(2.5, .24, 1.2, .08), '#a8602f', 0, .12, .12).add(box(2.1, .14, .4, .06), '#c97b40', 0, .07, .85).add(box(2.2, 1.8, .12, .05), '#3a0d2b', 0, 1.1, -.4).add(box(2.62, .34, .46, .12), gold, 0, 2.06, -.05);
  for (const s of [-1, 1]) k.add(box(.24, 1.95, .42, .1), gold, s * 1.16, 1.18, -.05).add(ball(.17), gold, s * 1.16, 2.28, -.05);
  for (let i = 0; i < 6; i++) k.add(ball(.225), red, -.88 + i * .352, 1.84, .03, 0, 0, 0, [.9, .75, .6]);
  k.add(pill(.022, .62), '#2a1233', 0, .58, .3).add(puck(.15, .06, .025), '#2a1233', 0, .27, .3).add(ball(.085), '#dfe3ec', 0, .96, .3);
  const g = group(k.mesh()), folds = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const f = kit().add(pill(.125, 1.32), red, 0, -.75, 0).mesh(); g.add(f); folds.push([f, s, i]); }
  const st = kit().add(star(.17, .34), '#fff3dc', 0, 0, -.04).mesh(); st.position.set(0, 2.42, -.05); g.add(st);
  const cone = new T.Mesh(new T.ConeGeometry(.62, 1.7, 32, 1, true), new T.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); cone.position.set(0, 1.08, .3); g.add(cone);
  return { g, tick(on, t) {
    folds.forEach(([f, s, i]) => { const shut = .1 + i * .21, open = .62 + i * .085; f.position.set(s * ease(shut, open, ease(.35, 1, on)), 1.83, .0 - (i % 2) * .05); f.rotation.z = s * (ease(.02, .1, on) + Math.sin(t * 1.6 + i) * .012); });
    st.rotation.y = on * t * 3; st.scale.setScalar(1 + on * .25); cone.material.opacity = on * .5;
  } };
}

export function rushmore() {
  const c = '#aba5bd', d = '#8d86a3', k = kit();
  const rock = (r, x, y, z, a, b, e) => { const g = new T.SphereGeometry(r, 32, 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), w = p.getZ(i), n = 1 + .07 * Math.sin(u * 7 + x * 3) * Math.cos(v * 6) + .05 * Math.sin(w * 9 + v * 4); p.setXYZ(i, u * n, v * n, w * n); } g.computeVertexNormals(); k.add(g, d, x, y, z, 0, 0, 0, [a, b, e]); };
  rock(1, 0, .55, -.35, 1.45, .95, .7); rock(.6, -1, .3, .15, .9, .75, .9); rock(.6, 1, .28, .15, .9, .7, .9); rock(.6, 0, .2, .35, 1.4, .55, .8); rock(.55, -.45, 1.35, -.5, 1.1, .7, .8); rock(.5, .6, 1.25, -.5, 1.1, .65, .8);
  const g = group(k.mesh(mattMat)), heads = [];
  [[-.93, 1.0, .22], [-.32, 1.24, .3], [.3, 1.1, .34], [.92, .98, .24]].forEach(([x, y, z], t) => {
    const h = kit().add(ball(.34), c, 0, 0, 0, 0, 0, 0, [.88, 1.12, .9]).add(pill(.052, .13), c, 0, -.02, .32, -.25).add(ball(.075, 14), c, 0, -.1, .35).add(pill(.02, .13), '#5f5876', 0, -.21, .272, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) h.add(pill(.042, .13), t === 3 ? d : c, s * .12, .115, .29, 0, s * .3, Math.PI / 2 - s * .12).add(ball(.056, 14), '#fbf6ff', s * .12, .025, .27).add(ball(.03, 10), '#2a1233', s * .12, .025, .312);
    if (t === 0) { for (const s of [-1, 1]) h.add(ball(.13, 16), d, s * .29, -.03, -.02, 0, 0, 0, [.8, 1.6, 1]); h.add(ball(.32), d, 0, .13, -.07, 0, 0, 0, [1.02, 1, .95]); }
    if (t === 1) h.add(ball(.33), d, 0, .18, -.08, 0, 0, 0, [1, .95, .95]).add(pill(.055, .18), d, .02, .37, .13, 0, 0, 1.4);
    if (t === 2) { for (const s of [-1, 1]) h.add(pill(.045, .1), d, s * .08, -.155, .31, 0, 0, s * 1.15); h.add(ball(.32), d, 0, .15, -.08); }
    if (t === 3) h.add(ball(.2), d, 0, -.28, .12, 0, 0, 0, [1.15, .85, .85]).add(ball(.33), d, 0, .14, -.1);
    const m = h.mesh(mattMat); m.position.set(x, y, z); g.add(m); heads.push([m, y, x]);
  });
  const at = new T.Vector3();
  return { g, tick(on, t, dt, crab) { // the presidents watch the crab
    heads.forEach(([m, y, x], i) => { at.copy(crab); g.worldToLocal(at); const a = T.MathUtils.clamp(Math.atan2(at.x - x, Math.max(.8, at.z)), -1.05, 1.05); m.rotation.y += (a - m.rotation.y) * Math.min(1, dt * (4 + i)); m.rotation.x = .1 + on * Math.sin(t * 7 + i * 1.6) * .16; m.position.y = y + on * Math.max(0, Math.sin(t * 7 + i * 1.6)) * .2; });
  } };
}

export function football() {
  const rad = y => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y / 1.15), 1.75)), .8) * .68, prof = (a, b, n, o) => Array.from({ length: n + 1 }, (_, i) => { const y = a + (b - a) * i / n; return new T.Vector2(rad(y) + o, y); });
  const k = kit().add(new T.LatheGeometry(prof(-1.15, 1.15, 48, 0), 48), '#a34c20'); for (const s of [-.75, .62]) k.add(new T.LatheGeometry(prof(s, s + .13, 6, .014), 48), '#fff8ea');
  k.add(pill(.03, .62), '#fff8ea', 0, 0, .685); for (let i = 0; i < 6; i++) k.add(pill(.03, .17), '#fff8ea', 0, -.25 + i * .1, rad(-.25 + i * .1) + .02, 0, 0, Math.PI / 2);
  const b = k.mesh(), spin = group(b), g = group(kit().add(puck(.55, .16, .07), '#0b6fd0', 0, .08).add(rod(.24, .4, .34), '#0b6fd0', 0, .26).mesh(), spin); let clock = 0, was = 0;
  return { g, tick(on, t, dt) { // kicked straight up in a spiral, then lands back on the tee
    if (on > .5 && was <= .5 && !clock) clock = .001; was = on; if (clock) { clock += dt / 1.5; if (clock >= 1) clock = on > .5 ? .001 : 0; }
    const u = clock, h = 4 * u * (1 - u) * 3.1; spin.position.y = 1.42 + h; spin.rotation.set(.12 + Math.sin(u * Math.PI) * .25, 0, -.28 * (1 - Math.sin(u * Math.PI))); b.rotation.y = -.45 + u * Math.PI * 8;
  } };
}

export function workout() {
  const l = '#c6f02c', b = '#22212b', k = kit().add(pill(.12, 2.2), '#c9ccd6', 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) k.add(puck(.72, .32, .1), l, s * .72, 0, 0, 0, 0, Math.PI / 2).add(puck(.54, .26, .09), b, s * 1.02, 0, 0, 0, 0, Math.PI / 2).add(puck(.2, .14, .05), l, s * 1.2, 0, 0, 0, 0, Math.PI / 2);
  const m = k.mesh(), g = group(m); let reps = 0;
  return { g, tick(on, t, dt) { reps = on > .02 ? reps + dt * 3.4 : 0; const u = (1 - Math.cos(reps)) / 2 * on; m.position.y = .72 + u * 1.25; m.rotation.set(-u * .5, -.5, Math.sin(reps * .5) * .1 * on); } };
}

/* Props */
export function palm(h = 6, lean = 1.2) {
  const k = kit(), n = 11; for (let i = 0; i < n; i++) { const u = i / n; k.add(rod(.2 - u * .07, .25 - u * .07, h / n * 1.06), i % 2 ? '#a9683a' : '#bd7a45', lean * u * u, h * (u + .5 / n), 0, 0, 0, -Math.atan2(2 * lean * u, h)); }
  const g = group(k.mesh(mattMat)), c = kit();
  for (let i = 0; i < 9; i++) { const f = new T.SphereGeometry(1, 22, 10), p = f.attributes.position; for (let j = 0; j < p.count; j++) { const u = (p.getX(j) + 1) / 2, w = Math.sin(Math.PI * Math.pow(u, .75)); p.setXYZ(j, u * 2.9, p.getY(j) * .09 + u * .75 - u * u * 2.3 - Math.abs(p.getZ(j)) * .16, p.getZ(j) * (.18 + w * .3)); } f.computeVertexNormals(); c.add(f, ['#1fa35c', '#27b868', '#178a50'][i % 3], 0, 0, 0, 0, i / 9 * 6.283 + .3, i % 2 ? .25 : 0); }
  for (let i = 0; i < 3; i++) c.add(ball(.22, 16), '#6b3d22', Math.cos(i * 2.1) * .24, -.2, Math.sin(i * 2.1) * .24);
  const crown = c.mesh(); crown.position.set(lean, h, 0); g.add(crown); g.userData = { crown, top: new T.Vector3(lean, h - .5, 0) }; return g;
}
export function umbrella() {
  const k = kit().add(pill(.05, 3), '#fff3dc', 0, 1.5, 0); for (let i = 0; i < 10; i++) k.add(new T.SphereGeometry(1.9, 6, 12, i * Math.PI / 5, Math.PI / 5 + .005, 0, 1.05), i % 2 ? '#fff6e6' : '#ff4d5e', 0, 1.35, 0); k.add(ball(.1, 14), '#ff4d5e', 0, 3.28, 0);
  const u = k.mesh(); u.rotation.z = .2; const w = kit(); for (let i = 0; i < 7; i++) w.add(box(.36, .07, 2.6, .03), i % 2 ? '#fff6e6' : '#14a3b3', -1.1 + i * .35, .05, 0); const m = w.mesh(mattMat); m.position.set(.5, .02, .8); m.rotation.y = .25; return group(u, m);
}
export function castle() {
  const s = '#e8ab52', k = kit().add(box(2, .7, 1.6, .1), s, 0, .35, 0).add(box(1.1, .7, .9, .08), s, 0, 1, 0); const tower = (x, z, h, r) => { k.add(rod(r * .9, r * 1.08, h), s, x, h / 2, z); for (let i = 0; i < 6; i++) k.add(box(.13, .16, .13, .03), s, x + Math.cos(i * 1.047) * r * .8, h + .05, z + Math.sin(i * 1.047) * r * .8); };
  tower(-1, .75, 1.2, .38); tower(1, .75, 1.2, .38); tower(-1, -.7, 1.3, .38); tower(1, -.7, 1.3, .38); tower(0, 0, 2.2, .42); k.add(box(.42, .5, .1, .1), '#8a5528', 0, .28, .8).add(pill(.025, .8), '#fff3dc', 0, 2.65, 0);
  const f = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, .22, 0, 0, -.22, 0, .7, 0, 0], 3)); f.computeVertexNormals(); const flag = kit().add(f, '#ff4d5e').mesh(); flag.position.set(.02, 2.85, 0); const g = group(k.mesh(mattMat), flag); g.userData.flag = flag; return g;
}
export function beachBall(r = .75) { const k = kit(), c = ['#ff4d5e', '#fff6e6', '#ffb81f', '#fff6e6', '#14a3b3', '#fff6e6']; c.forEach((q, i) => k.add(new T.SphereGeometry(r, 8, 20, i * Math.PI / 3, Math.PI / 3 + .01), q)); return k.add(puck(.17, .05, .02), '#fff6e6', 0, r - .005, 0).mesh(); }
export function boat() { const k = kit().add(new T.SphereGeometry(1.5, 24, 12, 0, 6.284, Math.PI / 2, Math.PI / 2), '#f4412f', 0, .55, 0, 0, 0, 0, [1.35, .62, .55]).add(rod(.82, .82, .1), '#fff3dc', 0, .55, 0, 0, 0, 0, [2.45, 1, 1]).add(pill(.06, 4), '#8a5528', 0, 2.6, 0); const sail = (a, b, h) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(a, 0); s.quadraticCurveTo(a * .75 + b, h * .5, 0, h); return new T.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }); }; return k.add(sail(1.7, .3, 3.5), '#fff8ea', .12, 1, 0).add(sail(-1.2, -.2, 2.8), '#ffb81f', -.12, 1, 0).mesh(); }
export function island(seed) { const k = kit(), r = i => Math.abs(Math.sin(seed * 9.7 + i * 5.3)); for (let i = 0; i < 6; i++) k.add(ball(3 + r(i) * 3, 20), ['#1c9a6c', '#27b07a', '#168a66'][i % 3], (i - 2.5) * 3.4, -.8, r(i + 9) * 2, 0, 0, 0, [1, .55 + r(i + 4) * .75, .7]); return k.mesh(mattMat, false); }
export function cloud(seed) { const k = kit(), r = i => Math.abs(Math.sin(seed * 3.7 + i * 7.1)); for (let i = 0; i < 7; i++) { const x = (i - 3) * 1.25; k.add(ball(1.15 + r(i) * .8, 16), '#ffffff', x, (1 - Math.abs(x) / 5) * r(i + 5) * 1.5, r(i + 2) - .5, 0, 0, 0, [1.15, .85, .9]); } return k; }
export function shells() { const k = kit(), put = (x, z, r, c) => k.add(star(.13, .34, .02), c, x, .06, z, -Math.PI / 2, 0, r); put(-5.4, 7.4, .4, '#ff6b4a'); put(6.6, 6.8, 1.2, '#ff8f3f'); put(1.8, 8.1, 2.2, '#e8558a'); put(8.8, 3.6, .9, '#ff6b4a'); return k; }
export function gull() { const w = s => { const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, .2, 0, 0, -.2, s, .1, -.12], 3)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); return new T.Mesh(g, new T.MeshBasicMaterial({ color: '#fff', side: T.DoubleSide })); }; const g = group(w(1), w(-1)); g.userData.flap = a => { g.children[0].rotation.z = a; g.children[1].rotation.z = -a; }; return g; }
