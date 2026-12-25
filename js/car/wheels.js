// Tyres (705 x 280 mm front, 710 x 375 mm rear), 18-inch rims, brakes, suspension.
import * as THREE from 'three';
import { lathe, merge, box, cyl, rod, blade, both, range, skin, lerp } from '../geo.js';

export const WB = 3.4;
export const WHEELS = {
  front: { x: 0, y: 0.770, z: 0.3175, R: 0.3525, W: 0.280, disc: 0.1725 },
  rear: { x: WB, y: 0.735, z: 0.320, R: 0.355, W: 0.375, disc: 0.140 },
};

function tyre({ R, W }) {
  const h = W / 2, r = 0.2335, p = [[r, -h * 0.90]];
  // Inner sidewall, shoulder, nearly flat tread, and back down
  const side = s => [[0.250, 0.955], [0.285, 1.0], [0.315, 0.992], [R - 0.018, 0.955], [R - 0.006, 0.90], [R - 0.0015, 0.80], [R, 0.55]].map(([a, b]) => [a, s * b * h]);
  p.push(...side(-1), [R + 0.0004, 0], ...side(1).reverse(), [r, h * 0.90]);
  const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], q[1], 0)), false, 'centripetal').getPoints(90);
  return lathe(c.map(q => [q.x, q.y]), 112);
}
function sideBand({ W }) {
  const h = W / 2, arcs = [];
  for (const a of [0.25, 0.25 + Math.PI]) {
    const at = (r, t) => { const q = a + t * 2.35, bulge = h * (r < 0.29 ? lerp(0.962, 1.0, (r - 0.253) / 0.034) : 1.0) + 0.0016; return [r * Math.cos(q), bulge, r * Math.sin(q)]; };
    arcs.push(skin(range(0, 1, 50).map(t => range(0.292, 0.309, 3).map(r => at(r, t)))));
  }
  return merge(arcs);
}
function rim({ W }) {
  const h = W / 2, out = [];
  out.push(lathe([[0.231, -h * 0.93], [0.247, -h * 0.95], [0.247, -h * 0.90], [0.228, -h * 0.85], [0.212, -h * 0.5], [0.206, 0], [0.212, h * 0.60], [0.226, h * 0.86], [0.247, h * 0.90], [0.248, h * 0.95], [0.238, h * 0.965], [0.226, h * 0.93], [0.216, h * 0.80]], 80));
  out.push(lathe([[0.030, h * 0.52], [0.062, h * 0.56], [0.072, h * 0.50], [0.066, h * 0.36], [0.030, h * 0.34]], 48));
  for (let i = 0; i < 10; i++) for (const d of [-0.085, 0.085]) {
    const a = i / 10 * Math.PI * 2, b = a + d, k = new THREE.Vector3(Math.cos(a) * 0.060, h * 0.50, Math.sin(a) * 0.060), e = new THREE.Vector3(Math.cos(b) * 0.219, h * 0.80, Math.sin(b) * 0.219);
    const t = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), n = new THREE.Vector3(0, 1, 0), rings = [];
    for (const u of range(0, 1, 5)) {
      const c = k.clone().lerp(e, u); c.y += -0.012 * Math.sin(u * Math.PI);
      const w = lerp(0.0075, 0.0058, u), q = lerp(0.012, 0.008, u);
      rings.push([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, v]) => { const g = c.clone().addScaledVector(t, s * w).addScaledVector(n, v * q); return [g.x, g.y, g.z]; }));
    }
    out.push(skin(rings, { closed: true }).toNonIndexed());
    out[out.length - 1].computeVertexNormals();
  }
  return merge(out);
}
function nut(h) {
  const parts = [lathe([[0, h * 0.70], [0.018, h * 0.70], [0.030, h * 0.64], [0.034, h * 0.50]], 6), lathe([[0.034, h * 0.54], [0.050, h * 0.53], [0.050, h * 0.50]], 40)];
  return merge(parts);
}
function disc(r) {
  return lathe([[0.075, -0.017], [r - 0.002, -0.017], [r, -0.015], [r, 0.015], [r - 0.002, 0.017], [0.075, 0.017], [0.075, -0.017]], 96);
}
function discHoles(r) {
  const g = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0022, 8), new THREE.MeshBasicMaterial({ color: 0x050505 }), 90 * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0;
  for (let i = 0; i < 90; i++) for (let j = 0; j < 4; j++) {
    const a = (i + (j % 2) / 2) / 90 * Math.PI * 2, n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    g.setMatrixAt(k++, m.compose(n.clone().multiplyScalar(r + 0.0004).setY(-0.0105 + j * 0.007), q, new THREE.Vector3(1, 1, 1)));
  }
  return g;
}
function caliper(r, at) {
  const rings = range(-0.55, 0.55, 16).map(a => { const t = at + a, c = Math.cos(t), s = Math.sin(t), w = 0.036;
    return [[r - 0.062, -w], [r + 0.012, -w], [r + 0.020, -w * 0.6], [r + 0.020, w * 0.6], [r + 0.012, w], [r - 0.062, w], [r - 0.062, 0.020], [r + 0.002, 0.020], [r + 0.002, -0.020], [r - 0.062, -0.020]].map(([q, y]) => [q * c, y, q * s]); });
  const g = skin(rings, { closed: true, caps: false }).toNonIndexed(); g.computeVertexNormals();
  const pistons = []; for (const a of [-0.34, 0, 0.34]) for (const s of [1, -1]) pistons.push(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 20).translate((r - 0.028) * Math.cos(at + a), s * 0.038, (r - 0.028) * Math.sin(at + a)));
  return merge([g, ...pistons]);
}

export function buildWheels(M, add, movers) {
  for (const [end, w] of Object.entries(WHEELS)) {
    const T = tyre(w), B = sideBand(w), RM = rim(w), N = nut(w.W / 2);
    for (const s of [1, -1]) {
      // steer > spin: the left side is a mirrored copy
      const steer = new THREE.Group(), spin = new THREE.Group();
      steer.position.set(w.x, w.y * s, w.z); steer.scale.y = s; steer.add(spin);
      const side = s > 0 ? 'r' : 'l', o = { parent: spin, side };
      add('tyres', T, M.tyre, o); add('tyres', B, M.band, o);
      add('wheel-rims', RM, M.rim, o);
      add('wheel-rims', new THREE.TorusGeometry(0.2435, 0.0035, 8, 90).rotateX(Math.PI / 2).translate(0, w.W / 2 * 0.955, 0), M.citron, o);
      add('wheel-rims', N, s > 0 ? M.citron : M.violet, o);
      const bo = { parent: spin, side, layer: 'inside' }, dy = -w.W / 2 + 0.085;
      add('brakes', disc(w.disc).translate(0, dy, 0), M.disc, bo);
      const holes = discHoles(w.disc); holes.position.y = dy; add('brakes', holes, null, bo);
      add('brakes', cyl([0, dy + 0.02, 0], 0.076, 0.075, 'y'), M.titanium, bo);
      const so = { parent: steer, side, layer: 'inside' };
      add('brakes', caliper(w.disc, end === 'front' ? 0.15 : Math.PI - 0.2).translate(0, dy, 0), M.violet, so);
      add('uprights', merge([cyl([0, -w.W / 2 + 0.01, 0], 0.052, 0.09, 'y'), box([0, -w.W / 2 + 0.012, 0.005], [0.075, 0.034, 0.30], 0.012), cyl([0, w.W / 2 * 0.2, 0], 0.028, w.W * 0.45, 'y')]), M.alu, so);
      // Brake cooling scoop just inboard of the tyre
      const y0 = -w.W / 2 - 0.028;
      add('brake-ducts', merge([
        lathe([[0.055, -w.W / 2 + 0.022], [0.205, -w.W / 2 + 0.022], [0.212, -w.W / 2 + 0.030], [0.212, -w.W / 2 + 0.034], [0.055, -w.W / 2 + 0.030]], 64),
        skin([[-0.215, 0.026, 0.110], [-0.12, 0.028, 0.105], [-0.02, 0.022, 0.085], [0.05, 0.008, 0.05]].map(([x, a, b]) => range(0, 1, 24).slice(0, 24).map(t => { const c = Math.cos(t * 6.2832), n = Math.sin(t * 6.2832); return [x, y0 + a * Math.sign(c) * Math.abs(c) ** 0.6, 0.01 + b * Math.sign(n) * Math.abs(n) ** 0.6]; })), { closed: true }),
      ]), M.carbon, { parent: steer, side, layer: 'solid' });
      steer.userData.explodeSide = s; movers.wheels.push({ steer, spin, end, s, R: w.R, home: steer.position.clone() });
      add('tyres', steer, null, { mover: true });
    }
  }
  buildSuspension(M, add);
}

function buildSuspension(M, add) {
  const C = 0.058, T = 0.016;
  const front = [
    blade([0.015, 0.612, 0.462], [-0.235, 0.150, 0.497], C, T), blade([0.015, 0.612, 0.462], [0.300, 0.190, 0.515], C, T),
    blade([0.0, 0.622, 0.176], [-0.255, 0.150, 0.262], C, T), blade([0.0, 0.622, 0.176], [0.315, 0.185, 0.235], C, T),
    blade([0.02, 0.600, 0.205], [0.045, 0.165, 0.505], 0.045, 0.018)];
  const track = blade([-0.125, 0.600, 0.330], [-0.130, 0.152, 0.352], 0.045, 0.014);
  const X = WB, rear = [
    blade([X + 0.02, 0.545, 0.475], [X - 0.300, 0.112, 0.440], C, T), blade([X + 0.02, 0.545, 0.475], [X + 0.055, 0.082, 0.425], C, T),
    blade([X - 0.01, 0.555, 0.185], [X - 0.370, 0.128, 0.215], C, T), blade([X - 0.01, 0.555, 0.185], [X + 0.020, 0.100, 0.205], C, T),
    blade([X - 0.03, 0.530, 0.215], [X - 0.255, 0.112, 0.448], 0.045, 0.018), blade([X + 0.110, 0.540, 0.300], [X + 0.075, 0.075, 0.290], 0.045, 0.014)];
  add('suspension', both(merge([...front, ...rear])), M.carbon, { layer: 'solid' });
  add('steering', both(track), M.steel, { layer: 'solid' });
  add('driveshafts', both(merge([rod([X - 0.02, 0.09, 0.300], [X, 0.600, 0.320], 0.019, 20), cyl([X - 0.02, 0.105, 0.300], 0.045, 0.05, 'y'), cyl([X, 0.560, 0.320], 0.040, 0.05, 'y')])), M.steel, { layer: 'inside' });

  // Inboard springs and dampers: rockers, torsion bars, dampers, heave element
  const inboard = (x, y, z) => both(merge([
    box([x, y, z], [0.055, 0.016, 0.075], 0.006, [0.5, 0, 0]), rod([x, y - 0.01, z + 0.02], [x + 0.20, y - 0.02, z + 0.005], 0.009),
    rod([x, y - 0.025, z - 0.025], [x + 0.16, y - 0.035, z - 0.075], 0.013), rod([x + 0.06, y - 0.03, z - 0.045], [x + 0.17, y - 0.036, z - 0.080], 0.020)]));
  add('springs', inboard(0.045, 0.125, 0.495), M.metal, { layer: 'inside' });
  add('springs', rod([0.045, -0.085, 0.520], [0.045, 0.085, 0.520], 0.015), M.citron, { layer: 'inside' });
  add('springs', inboard(X - 0.25, 0.095, 0.455), M.metal, { layer: 'inside' });
  add('springs', rod([X - 0.25, -0.065, 0.485], [X - 0.25, 0.065, 0.485], 0.015), M.citron, { layer: 'inside' });
}
