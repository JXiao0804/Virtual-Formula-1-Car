// Bodywork: nose, survival cell, sidepods, engine cover, floor, diffuser, halo.
// Limits quoted as RV-/RS- are the legality volumes in the FIA 2026 technical regulations.
import * as THREE from 'three';
import { table, range, skin, ring, loft, merge, both, mirror, sheet, plate, symmetric, tube, box, ball, cyl, rod, blade, smooth, lerp, V } from '../geo.js';
import { decal } from '../materials.js';

// x, half width, bottom, top, squareness. Top line stays under the RV-BODY-FRONT arc.
const TUB = [
  [-1.200, 0.004, 0.196, 0.204, 2.2], [-1.194, 0.040, 0.180, 0.220, 2.2], [-1.170, 0.066, 0.170, 0.238, 2.3], [-1.050, 0.090, 0.163, 0.292, 2.6],
  [-0.750, 0.116, 0.172, 0.398, 2.9], [-0.420, 0.140, 0.196, 0.482, 3.2], [-0.100, 0.166, 0.205, 0.552, 3.6],
  [0.350, 0.196, 0.190, 0.612, 4.0], [0.700, 0.228, 0.140, 0.638, 4.2], [1.000, 0.268, 0.085, 0.646, 4.6],
  [1.300, 0.318, 0.060, 0.664, 5.0], [1.600, 0.345, 0.055, 0.690, 5.0], [1.850, 0.342, 0.055, 0.700, 4.6], [2.250, 0.300, 0.055, 0.640, 4.0]];
const tub = table(TUB);
const opening = table([[1.02, 0.004], [1.035, 0.07], [1.08, 0.125], [1.18, 0.178], [1.35, 0.215], [1.55, 0.232], [1.70, 0.225], [1.80, 0.185], [1.835, 0.10], [1.845, 0.004]]);

const tubRing = (x, grow = 0) => { const [w, b, t, n] = tub(x); return ring(x, w + grow, b - grow, t + grow, n); };
export const deckHeight = x => tub(x)[2];

function cockpitShell() {
  const xs = [...range(1.02, 1.08, 6), ...range(1.1, 1.78, 22), ...range(1.79, 1.845, 8)];
  const outer = [], inner = [], rim = [];
  for (const x of xs) {
    const [w, b, t, n] = tub(x), g = opening(x)[0], zc = (b + t) / 2, h = (t - b) / 2, e = 2 / n;
    const a0 = Math.asin(Math.min(1, (g / w)) ** (n / 2)), r = [];
    for (let i = 0; i <= 52; i++) {
      const a = lerp(a0, 2 * Math.PI - a0, i / 52), s = Math.sin(a), c = Math.cos(a);
      r.push([x, w * Math.sign(s) * Math.abs(s) ** e, zc + h * Math.sign(c) * Math.abs(c) ** e]);
    }
    outer.push(r);
    const zr = r[0][2], k = smooth(0, 0.12, g);
    const half = [[g, zr], [g * 0.99, zr - 0.05], [g * 0.97, lerp(zr - 0.02, 0.35, k)], [g * 0.9, lerp(zr - 0.03, 0.16, k)], [g * 0.5, lerp(zr - 0.04, 0.10, k)], [0, lerp(zr - 0.04, 0.10, k)]];
    inner.push([...half, ...half.slice(0, 5).reverse().map(p => [-p[0], p[1]])].map(p => [x, ...p]));
    rim.push([x, g, zr]);
  }
  const loop = [...rim, ...rim.slice(1, -1).reverse().map(p => [p[0], -p[1], p[2]])];
  const curve = new THREE.CatmullRomCurve3(loop.map(p => V(...p)), true, 'centripetal');
  return { outer: skin(outer, { flip: true }), inner: skin(inner), rim: new THREE.TubeGeometry(curve, 160, 0.011, 10, true) };
}

// Half-section control points: x, spine z, then y/z pairs down the car's flank.
const COVER = table([
  [1.90, 0.968, 0.112, 0.905, 0.158, 0.790, 0.285, 0.640], [2.15, 0.958, 0.108, 0.880, 0.160, 0.730, 0.280, 0.605],
  [2.50, 0.850, 0.086, 0.765, 0.142, 0.620, 0.225, 0.530], [2.90, 0.672, 0.072, 0.600, 0.112, 0.500, 0.165, 0.445],
  [3.20, 0.545, 0.060, 0.485, 0.090, 0.425, 0.125, 0.385], [3.36, 0.490, 0.056, 0.440, 0.082, 0.390, 0.108, 0.355]]);
const POD = table([
  [1.20, 0.292, 0.610, 0.500, 0.606, 0.668, 0.560, 0.640, 0.430, 0.400, 0.385, 0.312, 0.070], [1.24, 0.296, 0.612, 0.505, 0.609, 0.692, 0.556, 0.655, 0.420, 0.410, 0.365, 0.318, 0.065],
  [1.45, 0.318, 0.622, 0.530, 0.606, 0.708, 0.535, 0.672, 0.395, 0.450, 0.290, 0.365, 0.058], [1.85, 0.300, 0.640, 0.525, 0.575, 0.706, 0.485, 0.676, 0.350, 0.535, 0.215, 0.465, 0.058],
  [2.30, 0.255, 0.570, 0.480, 0.500, 0.645, 0.395, 0.625, 0.290, 0.545, 0.175, 0.500, 0.058], [2.70, 0.195, 0.487, 0.375, 0.400, 0.510, 0.300, 0.500, 0.230, 0.455, 0.150, 0.430, 0.062],
  [3.00, 0.150, 0.420, 0.268, 0.330, 0.355, 0.250, 0.352, 0.200, 0.335, 0.150, 0.325, 0.085], [3.36, 0.108, 0.355, 0.175, 0.295, 0.215, 0.230, 0.215, 0.195, 0.208, 0.165, 0.200, 0.140]]);
const smoothLine = (pts, x, n) => new THREE.CatmullRomCurve3(pts.map(p => V(x, p[0], p[1])), false, 'centripetal').getPoints(n).map(p => [p.x, p.y, p.z]);
const coverRing = x => {
  const [zs, a, b, c, d, e, f] = COVER(x), h = smoothLine([[0, zs], [a * 0.62, lerp(zs, b, 0.22)], [a, b], [c, d], [e, f]], x, 26);
  return [...h.slice(1).reverse().map(p => [p[0], -p[1], p[2]]), ...h];
};
const podRing = x => { const p = POD(x), q = []; for (let i = 0; i < 12; i += 2) q.push([p[i], p[i + 1]]); return smoothLine(q, x, 40); };
export const podTop = (x, k = 0.28) => podRing(x)[Math.round(k * 40)];

export function buildBody(M, add) {
  // Nose and front crash structure
  const noseXs = [-1.2, -1.198, -1.194, -1.187, -1.175, -1.155, -1.12, -1.08, ...range(-1.03, -0.1, 24)];
  add('nose', skin(noseXs.map(x => tubRing(x)), { closed: true, flip: true, caps: true }), M.paint);
  const num = decal('26', 0.2, 0.13, { color: '#3b1fa3' });
  const nosePlate = skin(range(-0.62, -0.34, 10).map(x => range(-0.075, 0.075, 6).map(y => [x, y, tub(x)[2] + 0.0012 - 0.35 * Math.abs(y / 0.14) ** 4 * 0.03])));
  const uv = nosePlate.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
  add('nose', nosePlate, num);
  add('nose', both(tube([[-0.62, 0.114, 0.36], [-0.40, 0.134, 0.42], [-0.12, 0.158, 0.47]], 0.0025, 20, 6)), M.dark);

  // Survival cell
  add('survival-cell', skin(range(-0.100, 1.02, 34).map(x => tubRing(x)), { closed: true, flip: true, caps: true }), M.paint);
  const c = cockpitShell();
  add('survival-cell', c.outer, M.paint);
  add('survival-cell', skin(range(1.845, 2.2, 8).map(x => tubRing(x)), { closed: true, flip: true }), M.paint);
  add('survival-cell', c.inner, M.dark);
  add('cockpit', c.rim, M.carbon);
  // Headrest: energy-absorbing foam around the helmet
  const hr = [[1.42, 0.205, 0.672], [1.55, 0.212, 0.690], [1.68, 0.200, 0.715], [1.775, 0.145, 0.735], [1.80, 0.0, 0.740]];
  add('cockpit', tube([...hr, ...hr.slice(0, 4).reverse().map(p => [p[0], -p[1], p[2]])], 0.042, 80, 14), M.pad);
  // Small windscreen lip
  add('cockpit', sheet(16, 4, (u, v) => { const a = lerp(-1.15, 1.15, u); return [1.05 + 0.17 * (1 - Math.cos(a)) - 0.045 * v, 0.165 * Math.sin(a), 0.652 + 0.055 * v]; }, 0.003), M.carbon);

  // Sidepods
  const xs = [1.20, 1.21, 1.225, ...range(1.25, 3.36, 52)], pod = skin(xs.map(podRing));
  const lip = tube(podRing(1.2).slice(2, 34), 0.0085, 60, 10);
  const duct = skin(range(1.205, 1.52, 8).map(x => podRing(1.21).slice(0, 34).map(p => { const k = (x - 1.205) / 0.5; return [x, lerp(p[1], 0.49, k * 0.5) - 0.004, lerp(p[2], 0.47, k * 0.5) - 0.004]; })), { flip: true });
  const louvres = [];
  for (let i = 0; i < 7; i++) {
    const x = 2.02 + i * 0.085, a = podTop(x, 0.10), b = podTop(x + 0.03, 0.27);
    louvres.push(tube([[a[0], a[1], a[2] + 0.001], podTop(x + 0.015, 0.18), [b[0], b[1], b[2] + 0.001]], 0.0065, 12, 6));
  }
  for (const s of ['r', 'l']) {
    const f = g => s === 'r' ? g : mirror(g), o = { side: s };
    add('sidepods', f(pod), M.paint, o);
    add('sidepods', f(lip), M.carbon, o);
    add('sidepods', f(duct), M.dark, o);
    add('sidepods', f(merge(louvres)), M.dark, o);
  }

  // Engine cover, air intake and the mandatory shark fin (RS-EC sets its outline)
  add('engine-cover', skin(range(1.90, 3.36, 44).map(coverRing), { flip: true }), M.paint);
  const face = coverRing(1.90).map(p => [p[1], p[2]]), mouth = new THREE.Path();
  mouth.absellipse(0, 0.885, 0.078, 0.052, 0, Math.PI * 2, true);
  add('engine-cover', plate(face, 'yz', 1.90, 0.004, 0, [mouth]), M.paint);
  const oval = (x, a, b, z) => range(0, 1, 40).slice(0, 40).map(t => [x, a * Math.sin(t * Math.PI * 2), z + b * Math.cos(t * Math.PI * 2)]);
  add('engine-cover', skin([oval(1.875, 0.092, 0.066, 0.885), oval(1.868, 0.086, 0.060, 0.885), oval(1.875, 0.079, 0.053, 0.885), oval(2.0, 0.07, 0.048, 0.88), oval(2.15, 0.06, 0.045, 0.86)], { closed: true }), M.carbon);
  add('engine-cover', skin([oval(1.875, 0.092, 0.066, 0.885), oval(1.905, 0.094, 0.068, 0.885)], { closed: true }), M.carbon);
  const fin = [[2.2, 0.90], [2.2, 0.945], [2.4, 0.957], [2.925, 0.853], [3.25, 0.818], [3.325, 0.60], [3.34, 0.44], [2.9, 0.62]];
  add('engine-cover', plate(fin, 'xz', 0, 0.010, 0.003), M.paint);
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(0.26, 0.17); g.rotateX(Math.PI / 2); if (s > 0) g.rotateZ(Math.PI);
    add('engine-cover', g.translate(3.10, s * 0.0092, 0.73), decal('26', 0.26, 0.17));
  }

  // Tail: rear crash structure cover sits under the exhaust
  buildFloor(M, add);
  buildHalo(M, add);
}

function buildFloor(M, add) {
  const edge = table([[1.10, 0.752], [1.18, 0.766], [3.065, 0.70]]);
  // Shallow tunnel mouth at the front, flat step plane, then up into the diffuser
  const z = (x, y) => {
    const k = Math.abs(y), rise = 1 - smooth(1.10, 1.75, x);
    return 0.052 + rise * lerp(0.112, 0.012, smooth(0.30, 0.77, k)) + 0.012 * smooth(0.66, 0.77, k) * smooth(1.4, 1.8, x);
  };
  for (const s of [1, -1]) {
    const main = sheet(48, 14, (u, v) => { const x = lerp(1.10, 3.065, u), y = lerp(0.0, edge(x)[0], v); return [x, y, z(x, y)]; }, 0.012);
    add('floor', s > 0 ? main : mirror(main), M.carbon);
  }
  const strip = [];
  strip.push(sheet(30, 3, (u, v) => { const x = lerp(1.55, 2.92, u), e = edge(x)[0]; return [x, e - 0.075 + 0.07 * v, 0.092 + 0.010 * v + 0.004 * Math.sin(u * 9)]; }, 0.004));
  for (let i = 0; i < 6; i++) strip.push(box([1.62 + i * 0.25, edge(1.62 + i * 0.25)[0] - 0.05, 0.078], [0.05, 0.004, 0.032], 0.001));
  // Turning vanes under the mouth
  for (const y of [0.42, 0.52, 0.62]) strip.push(sheet(14, 4, (u, v) => { const x = lerp(1.09, 1.55, u), yy = y + 0.05 * u * u; return [x, yy, lerp(0.02, z(x, yy) - 0.004, v)]; }, 0.004));
  add('floor', both(merge(strip)), M.under);
  // Front bib and its stay
  add('floor', plate(symmetric([[0.43, 0], [0.44, 0.075], [0.70, 0.155], [1.10, 0.292], [1.22, 0.30], [1.22, 0]]), 'xy', 0.026, 0.040, 0.004), M.carbon);
  add('floor', box([0.52, 0, 0.12], [0.05, 0.012, 0.17], 0.003), M.carbon);

  // Plank: 10 mm thick, outline from RV-PLANK, with titanium skids
  add('plank', plate(symmetric([[0.43, 0], [0.43, 0.06], [0.45, 0.079], [0.69, 0.122], [0.80, 0.125], [2.05, 0.125], [2.4, 0.105], [3.05, 0.05], [3.05, 0]]), 'xy', -0.005, 0.008, 0.001), M.wood);
  add('plank', merge([[0.60, 0.06], [0.60, -0.06], [1.75, 0.085], [1.75, -0.085], [2.75, 0], [0.60, 0]].map(p => box([p[0], p[1], -0.008], [0.13, 0.045, 0.006], 0.001))), M.titanium);

  // In-wash boards behind the front wheels (RV-FLOOR-BOARD), stacked vanes that push dirty air inwards
  const topAt = x => x < 1.0 ? lerp(0.375, 0.392, smooth(0.68, 0.8, x)) : lerp(0.392, 0.205, (x - 1.0) / 0.34), boards = [];
  const outer = x => lerp(0.880, 0.742, smooth(0.80, 1.36, x));
  for (let k = 0; k < 3; k++) boards.push(sheet(26, 6, (u, v) => {
    const x = lerp(0.685 + 0.025 * k, 1.335, u), lo = 0.085, H = topAt(x) - lo, a = lo + H * (k / 3) + 0.004, b = lo + H * ((k + 1) / 3) - 0.014 * (k < 2);
    return [x, outer(x) - 0.018 * v - 0.012 * k, lerp(a, b, v)];
  }, 0.006));
  boards.push(sheet(4, 16, (u, v) => [lerp(0.668, 0.700, u), 0.884 - 0.03 * v, lerp(0.075, 0.388, v)], 0.008));
  boards.push(plate([[0.66, 0.70], [0.66, 0.885], [0.82, 0.885], [1.345, 0.755], [1.345, 0.63], [1.15, 0.66]], 'xy', 0.070, 0.008, 0.002));
  boards.push(blade([0.74, 0.86, 0.30], [0.62, 0.20, 0.26], 0.04, 0.010), blade([1.30, 0.70, 0.075], [1.36, 0.40, 0.09], 0.05, 0.012));
  for (const s of [1, -1]) add('wake-boards', s > 0 ? merge(boards) : mirror(merge(boards)), M.carbon, { side: s > 0 ? 'r' : 'l' });
  const trim = both(sheet(20, 1, (u, v) => { const x = lerp(0.72, 1.32, u), H = topAt(x) - 0.085; return [x, outer(x) - 0.031 + 0.0012, 0.085 + H * (0.93 + 0.06 * v)]; }, 0.001));
  add('wake-boards', trim, M.citron, { side: 'r' });

  // Diffuser: roof climbs to the RV-FLOOR-BODY limit, with side walls and fences
  const roof = table([[2.86, 0.053], [3.0, 0.064], [3.25, 0.115], [3.5, 0.178], [3.70, 0.232]]), d = [];
  d.push(sheet(30, 20, (u, v) => { const x = lerp(2.87, 3.70, u), y = lerp(-0.345, 0.345, v); return [x, y, roof(x)[0] + 0.012 * (1 - (y / 0.345) ** 2) * u]; }, 0.010));
  const wall = (y0, x0, low) => both(sheet(18, 5, (u, v) => { const x = lerp(x0, 3.70, u); return [x, y0 * lerp(0.93, 1, u), lerp(low + 0.055 * smooth(3.45, 3.7, x), roof(x)[0] + 0.004, v)]; }, 0.006));
  d.push(wall(0.348, 3.06, 0.038), wall(0.235, 3.05, 0.035), wall(0.125, 3.12, 0.040));
  add('diffuser', merge(d), M.under);
  add('diffuser', both(box([3.69, 0.17, 0.252], [0.02, 0.33, 0.008], 0.002)), M.citron);
}

function buildHalo(M, add) {
  // Grade 5 titanium hoop with a thin aerodynamic fairing; one front pillar, two rear mounts
  const arm = s => [[1.045, 0, 0.822], [1.075, 0.035 * s, 0.832], [1.14, 0.105 * s, 0.846], [1.26, 0.185 * s, 0.858], [1.42, 0.232 * s, 0.862], [1.60, 0.245 * s, 0.842], [1.75, 0.250 * s, 0.790], [1.87, 0.255 * s, 0.700]];
  const mk = s => { const g = tube(arm(s), 0.026, 70, 16); return g; };
  add('halo', merge([mk(1), mk(-1)]), M.carbon);
  add('halo', skin(range(0, 1, 10).map(t => { const x = lerp(0.90, 1.055, t ** 0.9), z = lerp(0.630, 0.828, t), c = lerp(0.075, 0.036, t); return range(0, 1, 20).slice(0, 20).map(a => [x + c * Math.cos(a * 6.2832), 0.012 * Math.sin(a * 6.2832), z - 0.2 * c * Math.cos(a * 6.2832)]); }), { closed: true, caps: true }), M.carbon);
  add('halo', both(tube([[1.16, 0.123, 0.873], [1.26, 0.186, 0.884], [1.42, 0.233, 0.888], [1.58, 0.246, 0.870]], 0.0045, 40, 8)), M.citron);

  // Mirrors inside RV-MIRROR-BODY
  const shell = skin([[1.005, 0.4, 0.55], [1.02, 0.8, 0.85], [1.06, 1, 1], [1.12, 1, 1]].map(([x, a, b]) => ring(x, 0.088 * a, 0.682 - 0.034 * b, 0.682 + 0.034 * b, 5, 32, 0.578).map(p => [p[0] + (p[1] - 0.49) * 0.36, p[1], p[2]])), { closed: true, caps: true, flip: true });
  add('mirrors', both(shell), M.violet);
  const glass = plate(ring(0, 0.078, 0.655, 0.709, 5, 32, 0.578).map(p => [p[1], p[2]]), 'yz', 0, 0.002, 0);
  const gp = glass.attributes.position; for (let i = 0; i < gp.count; i++) gp.setX(i, gp.getX(i) + 1.122 + (gp.getY(i) - 0.49) * 0.36);
  add('mirrors', both(glass), M.glass);
  add('mirrors', both(merge([blade([1.06, 0.27, 0.625], [1.07, 0.50, 0.668], 0.05, 0.007), blade([1.17, 0.60, 0.652], [1.30, 0.585, 0.590], 0.035, 0.007)])), M.carbon);
  add('mirrors', both(box([1.075, 0.668, 0.682], [0.05, 0.004, 0.035], 0.001)), M.lamp);

  // Cameras: roll-hoop pod and nose sides
  add('cameras', merge([box([1.985, 0, 0.992], [0.13, 0.055, 0.042], 0.010), both(box([1.99, 0.145, 0.885], [0.12, 0.045, 0.040], 0.010)), both(rod([1.99, 0.09, 0.89], [1.99, 0.135, 0.885], 0.010))]), M.dark);
  add('cameras', both(merge([box([-0.30, 0.215, 0.44], [0.12, 0.045, 0.040], 0.010), blade([-0.30, 0.135, 0.44], [-0.30, 0.205, 0.44], 0.05, 0.010)])), M.dark);
  add('cameras', merge([cyl([1.918, 0, 0.992], 0.013, 0.006), both(cyl([1.929, 0.145, 0.885], 0.013, 0.006)), both(cyl([-0.361, 0.215, 0.44], 0.013, 0.006)), ball([0.72, 0, 0.645], 0.018)]), M.glass);
}
