// Geometry toolkit. Everything is built in the FIA car coordinate system, in metres:
//   X runs rearwards from the front axle, Y runs to the car's right, Z runs up from the reference plane.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/three/addons/BufferGeometryUtils.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Smooth, overshoot-free interpolation through table rows [x, v1, v2, ...].
export function table(rows) {
  const n = rows.length, cols = rows[0].length - 1, tangents = [];
  for (let c = 1; c <= cols; c++) {
    const d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    tangents.push(m);
  }
  return x => {
    let i = 0;
    while (i < n - 2 && x > rows[i + 1][0]) i++;
    const h = rows[i + 1][0] - rows[i][0], t = clamp((x - rows[i][0]) / h), t2 = t * t, t3 = t2 * t;
    return tangents.map((m, c) => (2 * t3 - 3 * t2 + 1) * rows[i][c + 1] + (t3 - 2 * t2 + t) * h * m[i]
      + (3 * t2 - 2 * t3) * rows[i + 1][c + 1] + (t3 - t2) * h * m[i + 1]);
  };
}

export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

function build(pos, idx, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || new Array(pos.length / 3 * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Skin a list of rings (arrays of [x,y,z] with equal length). closed joins each ring's end to its start.
export function skin(rings, { closed = false, flip = false, caps = false } = {}) {
  const m = rings[0].length, pos = [], uv = [], idx = [];
  rings.forEach((r, i) => r.forEach((p, j) => { pos.push(p[0], p[1], p[2]); uv.push(i / (rings.length - 1), j / (m - 1)); }));
  const last = closed ? m : m - 1;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < last; j++) {
    const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m;
    flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  }
  const parts = [build(pos, idx, uv)];
  if (caps) for (const end of [0, rings.length - 1]) {
    const r = rings[end], c = [0, 1, 2].map(k => r.reduce((s, p) => s + p[k], 0) / m), cp = [...c], ci = [];
    r.forEach(p => cp.push(...p));
    for (let j = 0; j < m; j++) {
      const a = 1 + j, b = 1 + (j + 1) % m;
      ((end === 0) !== flip) ? ci.push(0, b, a) : ci.push(0, a, b);
    }
    parts.push(build(cp, ci));
  }
  return parts.length > 1 ? merge(parts) : parts[0];
}

export const merge = list => mergeGeometries(list.map(g => {
  const c = g.index ? g : g.clone().setIndex([...Array(g.attributes.position.count).keys()]);
  for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k);
  return c;
}));

// A sheet with real thickness: fn(u,v) gives a point; the back face is offset along the surface normal.
export function sheet(nu, nv, fn, t = 0.008) {
  const P = range(0, 1, nu).map(u => range(0, 1, nv).map(v => fn(u, v)));
  const front = skin(P), n = front.attributes.normal, w = nv + 1;
  const Q = P.map((r, i) => r.map((p, j) => { const k = i * w + j; return [p[0] - n.getX(k) * t, p[1] - n.getY(k) * t, p[2] - n.getZ(k) * t]; }));
  const strip = (a, b, flip) => skin([a, b], { flip });
  const col = (G, j) => G.map(r => r[j]);
  return merge([front, skin(Q, { flip: true }),
    strip(P[0], Q[0], true), strip(P[nu], Q[nu], false),
    strip(col(P, 0), col(Q, 0), false), strip(col(P, nv), col(Q, nv), true)]);
}

// Rounded-box cross-section (superellipse) in the Y-Z plane.
export function ring(x, w, zb, zt, n = 3, seg = 44, yc = 0) {
  const zc = (zb + zt) / 2, h = (zt - zb) / 2, out = [];
  for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = 2 / n;
    out.push([x, yc + w * Math.sign(s) * Math.abs(s) ** e, zc + h * Math.sign(c) * Math.abs(c) ** e]);
  }
  return out;
}

export function loft(rows, { n = 3, seg = 44, steps = 24, yc = 0, xs } = {}) {
  const f = table(rows), a = rows[0][0], b = rows[rows.length - 1][0];
  return skin((xs || range(a, b, steps)).map(x => { const [w, zb, zt, e] = f(x); return ring(x, w, zb, zt, e || n, seg, yc); }), { closed: true, flip: true, caps: true });
}

// Closed wing section: chord from s0 to s1 along a rising arc. Racing wings are upside-down aeroplane wings.
export function wingSection(y, le, te, zle, zte, thick, camber, seg = 14) {
  const out = [], dx = te - le, dz = zte - zle, c = Math.hypot(dx, dz), ux = dx / c, uz = dz / c;
  const at = (t, side) => {
    const h = 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4) + 0.0012 / c;
    const m = -4 * camber * t * (1 - t), k = (m + side * h) * c;
    return [le + ux * t * c - uz * k, y, zle + uz * t * c + ux * k];
  };
  for (let i = 0; i <= seg; i++) out.push(at(0.5 - 0.5 * Math.cos(Math.PI * i / seg), 1));
  for (let i = seg; i > 0; i--) out.push(at(0.5 - 0.5 * Math.cos(Math.PI * i / seg), -1));
  return out;
}
export const wing = (ys, fn) => skin(ys.map(y => wingSection(y, ...fn(y))), { closed: true, caps: true, flip: true });

export function tube(points, r = 0.01, seg = 40, radial = 10) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal'), seg, r, radial, false);
}

// Suspension arm with a wing-shaped section so it slips through the air.
export function blade(a, b, chord = 0.05, thick = 0.016) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize();
  const cx = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), n = d.clone().cross(cx), rings = [];
  for (const t of range(0, 1, 6)) {
    const p = A.clone().lerp(B, t), r = [];
    for (let i = 0; i < 16; i++) {
      const g = i / 16 * Math.PI * 2;
      const q = p.clone().addScaledVector(cx, Math.cos(g) * chord / 2).addScaledVector(n, Math.sin(g) * thick / 2);
      r.push([q.x, q.y, q.z]);
    }
    rings.push(r);
  }
  return skin(rings, { closed: true, caps: true });
}
export const rod = (a, b, r = 0.008, seg = 12) => {
  const A = V(...a), B = V(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
};

// Rounded box centred at c with size s.
export function box(c, s, r = 0.008, rot) {
  const sh = new THREE.Shape(), [w, d] = [s[0] / 2 - r, s[1] / 2 - r], R = Math.min(r * 1.5, w, d);
  sh.moveTo(-w + R, -d); sh.lineTo(w - R, -d); sh.quadraticCurveTo(w, -d, w, -d + R); sh.lineTo(w, d - R); sh.quadraticCurveTo(w, d, w - R, d);
  sh.lineTo(-w + R, d); sh.quadraticCurveTo(-w, d, -w, d - R); sh.lineTo(-w, -d + R); sh.quadraticCurveTo(-w, -d, -w + R, -d);
  const h = Math.max(0.0005, s[2] - 2 * r);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -h / 2);
  if (rot) g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
  return g.translate(...c);
}

// Flat plate from an outline. plane 'xy' is horizontal, 'xz' is upright along the car, 'yz' faces forward.
export function plate(points, plane, at, t = 0.01, bevel = 0.002, holes = []) {
  const sh = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  for (const h of holes) sh.holes.push(h);
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, -t / 2);
  if (plane === 'xz') g.rotateX(Math.PI / 2).translate(0, at, 0);
  else if (plane === 'yz') g.rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(at, 0, 0);
  else g.translate(0, 0, at);
  return g;
}
export const symmetric = half => [...half, ...half.filter(p => p[1] > 1e-6).reverse().map(p => [p[0], -p[1]])];

// Solid of revolution around the wheel axle (Y).
export const lathe = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
// Cylinder along any axis.
export function cyl(c, r, len, axis = 'x', r2 = r, seg = 28) {
  const g = new THREE.CylinderGeometry(r2, r, len, seg);
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(...c);
}
export const ball = (c, r, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 32, 22).scale(...s).translate(...c);
export function mirror(g) {
  const m = g.clone().scale(1, -1, 1), i = m.index;
  if (i) for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
  else for (const at of Object.values(m.attributes)) for (let k = 0; k < at.count; k += 3) for (let c = 0; c < at.itemSize; c++) {
    const p = k * at.itemSize + c, q = p + at.itemSize, a = at.array[p]; at.array[p] = at.array[q]; at.array[q] = a;
  }
  return m;
}
export const both = g => merge([g, mirror(g)]);
