// Front and rear wings with working "Corner" and "Straight" positions (Articles C3.10 and C3.11).
import * as THREE from 'three';
import { range, wing, merge, both, mirror, sheet, plate, blade, box, cyl, tube, smooth, lerp, table, V } from '../geo.js';

// Splits one rising arc into three elements with slots between them.
function element(le, te, z0, H, s0, s1, lift, thick, camber) {
  const X = s => lerp(le, te, s), Z = s => z0 + H * s ** 1.75;
  return [X(s0), X(s1), Z(s0) + lift, Z(s1) + lift * 0.5, thick, camber];
}

export function buildWings(M, add, movers) {
  // ---------- front wing: 3 elements, second and third move ----------
  const front = y => {
    const f = Math.abs(y) / 0.675;
    return { le: -1.215 + 0.20 * f ** 1.35, te: -0.785 + 0.185 * f ** 0.9, z: 0.078 + 0.045 * f ** 1.6 + 0.018 * (1 - smooth(0, 0.35, f)), H: 0.115 + 0.035 * smooth(0.1, 0.8, f) };
  };
  const fw = (s0, s1, lift, th, cam) => y => { const p = front(y); return element(p.le, p.te, p.z, p.H, s0, s1, lift, th, cam); };
  add('front-wing', wing(range(-0.655, 0.655, 60), fw(0, 0.44, 0, 0.085, 0.045)), M.carbon);
  const flap1 = fw(0.40, 0.735, 0.013, 0.075, 0.06), flap2 = fw(0.70, 1.0, 0.020, 0.075, 0.06);
  const ys = range(0.075, 0.652, 28);
  for (const s of [1, -1]) {
    const a = flap1(0.075), b = flap1(0.60);
    const A = V(a[0] + 0.02, 0.075 * s, a[2]), B = V(b[0] + 0.02, 0.60 * s, b[2]);
    const g = new THREE.Group(), axis = B.clone().sub(A).normalize().multiplyScalar(s);
    g.position.copy(A);
    const fix = q => (s > 0 ? q : mirror(q)).translate(-A.x, -A.y, -A.z);
    const w = wing(ys, flap2), band = wing(range(0.50, 0.652, 8), y => { const p = flap2(y); return [p[0] - 0.001, p[1] + 0.001, p[2] + 0.0012, p[3] + 0.0012, p[4], p[5]]; });
    add('front-wing', fix(wing(ys, flap1)), M.violet, { parent: g });
    add('front-wing', fix(w), M.violet, { parent: g });
    add('front-wing', fix(band), M.citron, { parent: g });
    add('front-wing', fix(merge([0.17, 0.33, 0.49].map(y => { const p = flap1(y), q = flap2(y); return box([(p[1] + q[0]) / 2, y, (p[3] + q[2]) / 2 + 0.014], [0.06, 0.005, 0.030], 0.001); }))), M.steel, { parent: g });
    add('front-wing', g);
    movers.front.push({ g, axis });
  }
  // Pylons that hang the wing from the nose
  add('front-wing', both(sheet(8, 6, (u, v) => [lerp(-1.13, -0.985, u), 0.062 + 0.006 * Math.sin(u * 3.14), lerp(0.090, 0.215, v)], 0.010)), M.carbon);
  add('front-wing', merge([box([-0.90, 0, 0.142], [0.20, 0.034, 0.045], 0.010), box([-0.90, 0, 0.17], [0.05, 0.02, 0.05], 0.004)]), M.carbon);

  // End plates with the wide 2026 footplate and dive plane
  const top = table([[-0.985, 0.178], [-0.90, 0.215], [-0.625, 0.352], [-0.470, 0.352]]);
  const ep = [];
  ep.push(sheet(26, 10, (u, v) => {
    const x0 = -1.005, x1 = lerp(-0.402, -0.470, v), x = lerp(x0, x1, u);
    return [x, 0.655 + 0.022 * u * u + 0.010 * v, lerp(0.082, top(Math.max(-0.985, x))[0], v)];
  }, 0.010));
  ep.push(sheet(26, 10, (u, v) => {
    const inner = 0.655, outer = lerp(0.800, 0.898, smooth(0.0, 0.35, u)), y = lerp(inner, outer, v);
    return [lerp(-0.995 + 0.10 * v, -0.400, u), y, 0.082 + 0.050 * Math.sin(v * Math.PI) * smooth(0.15, 0.9, u) + 0.012 * v];
  }, 0.007));
  ep.push(sheet(20, 3, (u, v) => [lerp(-0.86, -0.405, u), 0.896 - 0.004 * v, lerp(0.082, 0.128, v) + 0.012 * u], 0.006));
  ep.push(sheet(18, 8, (u, v) => [lerp(-0.86 + 0.07 * v, -0.60, u), lerp(0.665, 0.865, v), 0.205 + 0.095 * u ** 1.5 - 0.02 * v], 0.005));
  for (const s of [1, -1]) add('front-wing', s > 0 ? merge(ep) : mirror(merge(ep)), M.carbon);
  add('front-wing', both(sheet(20, 2, (u, v) => { const x = lerp(-0.94, -0.48, u); return [x, 0.6805 + 0.018 * ((x + 1.005) / 0.57) ** 2, top(x)[0] - 0.040 + 0.030 * v]; }, 0.001)), M.citron);
  add('front-wing', both(merge([sheet(16, 3, (u, v) => [lerp(-1.07, -0.62, u), 0.49 + 0.03 * u * u, lerp(0.078, 0.118, v) - 0.012 * (1 - v)], 0.004)])), M.carbon);

  // ---------- rear wing: 3 elements, upper two open together ----------
  const R = 3.4, rear = y => { const f = Math.abs(y) / 0.55, dip = 1 - smooth(0.25, 0.95, f); return { z: 0.786 - 0.036 * dip, H: 0.090 + 0.030 * dip }; };
  const rw = (s0, s1, lift, th, cam) => y => { const p = rear(y); return element(R + 0.180, R + 0.618, p.z, p.H, s0, s1, lift, th, cam); };
  const spanAll = range(-0.552, 0.552, 50), spanFlap = range(-0.531, 0.531, 48);
  add('rear-wing', wing(spanAll, rw(0, 0.50, 0, 0.095, 0.05)), M.carbon);
  const u1 = rw(0.475, 0.77, 0.012, 0.08, 0.05), u2 = rw(0.745, 1.0, 0.020, 0.08, 0.05), P = u2(0.3);
  // The pivot sits in the rear half of the flap, so the front edge lifts and air pours through
  const pivot = V(P[1] - 0.045, 0, P[3] - 0.012), g = new THREE.Group(); g.position.copy(pivot);
  const off = q => q.translate(-pivot.x, 0, -pivot.z);
  add('rear-wing', off(wing(spanFlap, u1)), M.violet, { parent: g });
  add('rear-wing', off(wing(spanFlap, u2)), M.violet, { parent: g });
  add('rear-wing', off(wing(range(-0.531, 0.531, 40), y => { const p = u2(y); return [lerp(p[0], p[1], 0.72), p[1] + 0.001, lerp(p[2], p[3], 0.68) + 0.0015, p[3] + 0.002, 0.10, 0.02]; })), M.citron, { parent: g });
  add('rear-wing', off(merge([-0.36, -0.12, 0.12, 0.36].map(y => { const p = u1(y), q = u2(y); return box([(p[1] + q[0]) / 2, y, (p[3] + q[2]) / 2 + 0.010], [0.07, 0.005, 0.030], 0.001); }))), M.steel, { parent: g });
  add('rear-wing', g);
  movers.rear.push({ g, axis: V(0, 1, 0) });
  // Actuator pod
  add('rear-wing', merge([box([R + 0.33, 0, 0.862], [0.26, 0.036, 0.042], 0.012), box([R + 0.24, 0, 0.815], [0.07, 0.022, 0.08], 0.006)]), M.carbon);

  // End plates curve from narrow at the floor to full width at the wing
  const yAt = table([[0.250, 0.362], [0.400, 0.372], [0.560, 0.470], [0.690, 0.550], [0.760, 0.560], [0.876, 0.562]]);
  const xf = table([[0.250, 3.788], [0.310, 3.775], [0.500, 3.680], [0.700, 3.565], [0.800, 3.565], [0.876, 3.640]]);
  const xr = table([[0.250, 4.012], [0.310, 4.025], [0.625, 4.100], [0.876, 4.142]]);
  const plateG = sheet(16, 34, (u, v) => { const z = lerp(0.268 + 0.03 * u, 0.876, v); return [lerp(xf(z)[0], xr(z)[0], u), yAt(z)[0], z]; }, 0.010);
  for (const s of [1, -1]) add('rear-wing', s > 0 ? plateG.clone() : mirror(plateG), M.paint);
  add('rear-wing', both(box([4.128, 0.558, 0.787], [0.014, 0.012, 0.155], 0.003)), M.lamp);
  // Swan pylons and lower brace. There is no beam wing in 2026
  const pyl = sheet(8, 22, (u, v) => { const z = lerp(0.335, 0.772, v), x0 = lerp(3.500, 3.612, v ** 1.2), w = lerp(0.150, 0.105, v); return [x0 + w * u, 0.082, z]; }, 0.012);
  add('rear-wing', both(pyl), M.carbon);
  add('rear-wing', blade([3.90, -0.366, 0.330], [3.90, 0.366, 0.330], 0.075, 0.016), M.carbon);
}
