// Moving light: air, electricity, fuel and data packets, plus the pit wall and factory.
import * as THREE from 'three';
import { V, merge, box, cyl, range, both } from './geo.js';
import { SENSORS, FLOWS } from './data.js';

const VERT = `
  attribute float aLen; attribute float aPhase; attribute vec3 aCentre; attribute float aDir;
  uniform float swell, time, gap, speed, bead, thick, dir; varying float vP; varying float vEnd;
  void main(){
    float s = uv.x*aLen; vEnd = min(uv.x, 1.-uv.x)*aLen;
    float d = aDir > 0.5 ? dir : 1.;
    float c = fract((s - d*time*speed)/gap + aPhase);
    float k = d > 0. ? c : 1.-c;
    vP = smoothstep(1.-bead, 1., k);
    vec3 p = aCentre + (position - aCentre)*(thick + swell*smoothstep(1.-bead*.5, 1.-bead*.12, k)*(1.-smoothstep(1.-bead*.12,1.,k)));
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const FRAG = `
  uniform vec3 color; uniform float alpha, base; varying float vP, vEnd;
  void main(){ float e = smoothstep(0., .25, vEnd + .12);
    gl_FragColor = vec4(mix(color, vec3(1.), .55*vP*vP), alpha*e*(base + (1.-base)*vP)); }`;

// paths: [{ p: points, r: radius, two: true if direction can flip }]
function stream(paths, color, { gap = 0.5, speed = 1, bead = 0.35, thick = 1, base = 0.12, seg = 26, through = true, swell = 2.4 } = {}) {
  const parts = { position: [], uv: [], aLen: [], aPhase: [], aCentre: [], aDir: [] }, index = [];
  let off = 0;
  paths.forEach(({ p, r = 0.004, two = false }, n) => {
    const curve = new THREE.CatmullRomCurve3(p.map(q => V(...q)), false, 'centripetal'), len = curve.getLength();
    const N = Math.max(8, Math.round(len * seg)), g = new THREE.TubeGeometry(curve, N, r, 8, false);
    const pos = g.attributes.position, uv = g.attributes.uv, c = new THREE.Vector3(), centres = range(0, 1, N).map(t => curve.getPointAt(t));
    for (let i = 0; i < pos.count; i++) {
      parts.position.push(pos.getX(i), pos.getY(i), pos.getZ(i)); parts.uv.push(uv.getX(i), uv.getY(i));
      c.copy(centres[Math.min(N, Math.floor(i / 9))]);
      parts.aCentre.push(c.x, c.y, c.z); parts.aLen.push(len); parts.aPhase.push((n * 0.618) % 1); parts.aDir.push(two ? 1 : 0);
    }
    for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + off);
    off += pos.count; g.dispose();
  });
  const geo = new THREE.BufferGeometry(), size = { position: 3, uv: 2, aLen: 1, aPhase: 1, aCentre: 3, aDir: 1 };
  for (const k in parts) geo.setAttribute(k, new THREE.Float32BufferAttribute(parts[k], size[k]));
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: !through, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, gap: { value: gap }, speed: { value: speed }, bead: { value: bead }, thick: { value: thick }, dir: { value: 1 }, color: { value: new THREE.Color(color) }, alpha: { value: 0 }, base: { value: base }, swell: { value: swell } } });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; m.visible = false;
  return m;
}

const mir = l => [...l, ...l.map(o => ({ ...o, p: o.p.map(([x, y, z]) => [x, -y, z]) }))];
const ECU = [2.005, 0.470, 0.135], ANT = [2.36, 0, 0.935], WALL = [1.9, 4.45, 1.35], FACT = [4.4, 5.6, 1.75];

export function buildFlows(root) {
  const sets = {};
  const put = (name, ...list) => { sets[name] = list; list.forEach(m => root.add(m)); };

  // ---- air
  const air = [], out = [];
  for (let i = 0; i < 7; i++) {
    const y = 0.10 + i * 0.085, k = i / 6;
    air.push({ p: [[-2.6, y, 0.20 + 0.10 * k], [-1.35, y, 0.17 + 0.05 * k], [-0.95, y, 0.22 + 0.06 * k], [-0.6, y + 0.02, 0.38 + 0.05 * k], [0.1, 0.24 + y * 0.45, 0.62], [1.0, 0.36 + y * 0.45, 0.70], [2.0, 0.34 + y * 0.42, 0.72 - 0.1 * k], [3.0, 0.16 + y * 0.42, 0.62], [3.7, y * 0.8, 0.70], [5.0, y * 0.9, 1.05]] });
  }
  for (const y of [0.12, 0.22, 0.32]) air.push({ p: [[-2.4, y, 0.10], [-1.1, y, 0.045], [0.2, y + 0.05, 0.07], [1.0, y + 0.10, 0.05], [2.0, y + 0.08, 0.018], [2.9, y * 0.9, 0.020], [3.4, y * 0.85, 0.075], [3.8, y * 0.85, 0.20], [5.0, y, 0.62]] });
  // Wheel wake turned inwards by the boards
  for (const z of [0.16, 0.26, 0.36]) air.push({ p: [[-2.3, 1.02, z + 0.1], [-0.6, 0.99, z + 0.12], [0.1, 1.0, z + 0.1], [0.62, 0.96, z], [1.0, 0.84, z], [1.4, 0.72, z - 0.03], [2.0, 0.74, z - 0.05], [2.7, 0.60, z], [3.3, 0.42, z + 0.05], [4.6, 0.45, z + 0.3]] });
  // Over the rear wing
  for (const y of [0.0, 0.2, 0.4]) air.push({ p: [[-2.4, y, 1.15], [0.2, y, 1.12], [2.0, y, 1.13 - (y > 0.3 ? 0.1 : 0)], [3.4, y, 0.94], [3.9, y, 0.99], [5.2, y, 1.45]] });
  // Into the sidepod, through the radiator, out of the louvres
  for (const y of [0.42, 0.52, 0.60]) out.push({ p: [[-0.3, y + 0.15, 0.66], [0.7, y + 0.04, 0.58], [1.22, y, 0.50], [1.55, y, 0.42], [1.85, y - 0.02, 0.34], [2.3, y - 0.10, 0.36], [2.7, y * 0.55, 0.34], [3.3, y * 0.28, 0.33], [4.4, y * 0.4, 0.55]] });
  out.push({ p: [[-0.2, 0.05, 1.02], [1.2, 0.03, 0.96], [1.88, 0.02, 0.885], [2.35, 0, 0.790], [2.65, 0, 0.650], [2.86, 0, 0.47]] });
  put('air', stream(mir(air), FLOWS.air.color, { gap: 1.5, speed: 2.6, bead: 0.62, thick: 0.8, base: 0.05, seg: 12, through: false }), stream(mir(out), '#c9b8ff', { gap: 1.0, speed: 1.8, bead: 0.55, thick: 0.9, base: 0.08, seg: 16 }));

  // ---- electricity: battery <> electronics <> motor <> crank > gearbox > wheels
  const pw = [];
  for (const y of [-0.10, -0.06, -0.02]) pw.push({ two: true, r: 0.006, p: [[1.90, y - 0.02, 0.24], [2.05, y, 0.24], [2.19, y - 0.03, 0.22], [2.28, -0.17 + y * 0.3, 0.22], [2.36, -0.215, 0.18], [2.44, -0.205, 0.13]] });
  const drive = [];
  drive.push({ two: true, r: 0.008, p: [[2.44, -0.205, 0.130], [2.338, -0.205, 0.130], [2.338, -0.10, 0.115], [2.338, 0, 0.100], [2.5, 0, 0.100], [2.85, 0, 0.115], [3.05, 0, 0.20], [3.38, 0, 0.300]] });
  drive.push(...mir([{ two: true, r: 0.008, p: [[3.38, 0, 0.300], [3.385, 0.25, 0.306], [3.40, 0.60, 0.320], [3.40, 0.80, 0.320]] }]));
  put('power', stream(pw, FLOWS.power.color, { gap: 0.13, speed: 0.5, bead: 0.5, base: 0.35, seg: 110 }), stream(drive, '#ffd76a', { gap: 0.22, speed: 0.8, bead: 0.45, base: 0.3, seg: 70 }));

  // ---- fuel in, exhaust out
  const fl = [{ r: 0.006, p: [[2.05, 0.05, 0.48], [2.20, 0.06, 0.435], [2.30, 0.06, 0.40], [2.36, 0.13, 0.41], [2.46, 0.18, 0.40]] }];
  fl.push(...mir([2.445, 2.565, 2.685].map(x => ({ r: 0.005, p: [[2.30, 0.06, 0.41], [2.38, 0.14, 0.42], [x - 0.02, 0.17, 0.40], [x, 0.20, 0.325]] }))));
  const ex = mir([2.445, 2.565, 2.685].map(x => ({ r: 0.013, p: [[x, 0.28, 0.265], [x + 0.03, 0.335, 0.235], [x + 0.10, 0.345, 0.235], [2.79, 0.300, 0.240], [2.85, 0.235, 0.275], [2.95, 0.085, 0.375], [2.99, 0, 0.41]] })));
  ex.push(...[0, 1, 2].map(i => ({ r: 0.016, p: [[2.99, 0, 0.41], [3.12, 0, 0.44], [3.62, (i - 1) * 0.012, 0.462], [4.0, (i - 1) * 0.05, 0.50], [4.7, (i - 1) * 0.11, 0.62]] })));
  put('fuel', stream(fl, '#ffd05a', { gap: 0.09, speed: 0.22, bead: 0.5, base: 0.35, seg: 110 }), stream(ex, FLOWS.fuel.color, { gap: 0.30, speed: 1.3, bead: 0.6, base: 0.22, seg: 60, swell: 0.7 }));

  // ---- data: every sensor > loom > computer > antenna > pit wall > factory
  const wires = []; let n = 0;
  for (const s of SENSORS) for (const [x, y, z] of s.at) {
    const side = y < -0.01 ? -1 : 1, lane = 0.004 * (n++ % 7), yy = side * (x < 1 ? 0.150 : 0.300) + side * lane, zz = 0.300 + lane;
    const p = [[x, y, z]];
    if (x < 1.7) p.push([x + 0.04, yy, zz], [Math.max(x + 0.2, 0.9), side * (0.205 + lane), zz - 0.05], [1.45, side * (0.33 + lane), zz - 0.10]);
    else p.push([x - 0.05, side * (Math.min(0.30, Math.abs(y) + 0.05) + lane), 0.38 + lane], [2.55, side * (0.27 + lane), 0.46]);
    if (side < 0) p.push([2.28, -0.29, 0.10], [2.29, 0.10, 0.045 + lane]);
    p.push([2.02, 0.43, 0.10 + lane], ECU);
    wires.push({ r: 0.0026, p });
  }
  const up = [0, 1, 2].map(i => ({ r: 0.0045, p: [ECU, [2.12, 0.44 - i * 0.01, 0.35], [2.30, 0.24, 0.60 + i * 0.01], [2.36, 0.05 - i * 0.02, 0.80], ANT] }));
  const sky = [0, 1, 2, 3, 4].map(i => ({ r: 0.009, p: [ANT, [2.30, 0.8 + i * 0.05, 1.7 + i * 0.16], [2.1, 2.6, 2.3 + i * 0.22], [1.55 + i * 0.17, 4.45, 1.45]] }));
  const net = [0, 1, 2, 3].map(i => ({ r: 0.008, p: [[1.9 + i * 0.12, 4.75, 1.4], [2.6, 5.1 + i * 0.05, 2.0 + i * 0.12], [3.6, 5.5, 2.1 + i * 0.1], [4.0, 5.6, 1.0 + i * 0.3]] }));
  put('data', stream(wires, FLOWS.data.color, { gap: 0.42, speed: 0.75, bead: 0.22, base: 0.16, seg: 50 }), stream(up, FLOWS.data.color, { gap: 0.14, speed: 0.7, bead: 0.4, base: 0.3, seg: 100 }),
    stream([...sky, ...net], FLOWS.data.color, { gap: 0.7, speed: 1.9, bead: 0.25, base: 0.10, seg: 26, through: false }));
  return sets;
}

// Generic pit wall stand and factory server room, only shown with the data view.
export function buildNetwork() {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x2b2933, roughness: 0.6, metalness: 0.4 }), vio = new THREE.MeshStandardMaterial({ color: 0x3b1fa3, roughness: 0.5 });
  const [wx, wy] = WALL, scr = screens();
  const m = (geo, mat) => { const k = new THREE.Mesh(geo, mat); g.add(k); return k; };
  m(merge([box([wx, wy + 0.35, 0.10], [2.5, 1.0, 0.16], 0.02), box([wx, wy + 0.05, 0.88], [2.3, 0.45, 0.05], 0.015), ...[-1.1, 1.1].flatMap(d => [box([wx + d, wy + 0.10, 1.2], [0.06, 0.06, 2.1], 0.01), box([wx + d, wy + 0.10, 0.5], [0.05, 0.35, 0.8], 0.01)])]), dark);
  m(box([wx, wy + 0.35, 2.28], [2.7, 1.3, 0.07], 0.03), vio);
  m(merge(range(-1, 1, 3).map(t => box([wx + t * 0.82, wy + 0.12, 1.34], [0.52, 0.04, 0.62], 0.012))), dark);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    // Screens face the engineers, who sit on the far side, and repeat on the car side so you can see them
    const s = m(new THREE.PlaneGeometry(0.48, 0.27).rotateX(Math.PI / 2).translate(wx - 0.82 + i * 0.547, wy + 0.095, 1.19 + j * 0.30), scr.mat); s.userData.k = i + j;
  }
  for (let i = 0; i < 4; i++) {
    const x = wx - 0.82 + i * 0.547, y = wy + 0.72;
    m(merge([cyl([x, y, 0.45], 0.02, 0.55, 'z'), cyl([x, y, 0.72], 0.16, 0.05, 'z')]), dark);
    m(merge([cyl([x, y, 1.02], 0.13, 0.52, 'z', 0.17), cyl([x, y, 1.33], 0.05, 0.10, 'z'), both(box([0, 0.2, 0], [0.01, 0.01, 0.01], 0.001)).translate(x, y, 1)]), vio);
    m(new THREE.SphereGeometry(0.115, 24, 18).translate(x, y, 1.47), new THREE.MeshStandardMaterial({ color: [0xc98f6a, 0x7a4b32, 0xe3b594, 0x9c6845][i], roughness: 0.7 }));
    m(new THREE.TorusGeometry(0.122, 0.014, 8, 30, Math.PI).rotateX(Math.PI / 2).translate(x, y, 1.48), dark);
  }
  const [fx, fy] = FACT;
  m(box([fx, fy + 0.35, 0.06], [2.6, 1.7, 0.12], 0.02), dark);
  const leds = [];
  for (let i = 0; i < 5; i++) {
    m(box([fx - 0.96 + i * 0.48, fy + 0.35, 1.02], [0.42, 0.75, 1.8], 0.015), i % 2 ? vio : dark);
    for (let j = 0; j < 14; j++) leds.push(box([fx - 0.96 + i * 0.48 - 0.12 + (j * 37 % 5) * 0.05, fy - 0.03, 0.30 + j * 0.112], [0.05 + (j * 13 % 4) * 0.025, 0.006, 0.014], 0.001));
  }
  m(merge(leds), new THREE.MeshBasicMaterial({ color: 0xd9f24b, toneMapped: false }));
  g.visible = false;
  g.userData.draw = scr.draw;
  return g;
}

function screens() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const x = c.getContext('2d');
  const draw = time => {
    x.fillStyle = '#100c1f'; x.fillRect(0, 0, 512, 288);
    ['#d9f24b', '#8fc7ff', '#ff8a4a', '#f2ecdf'].forEach((col, i) => {
      x.strokeStyle = col; x.lineWidth = 4; x.beginPath();
      for (let k = 0; k <= 100; k++) {
        const u = k * 0.09 + time * 1.2 + i * 9, v = Math.sin(u) * 0.5 + Math.sin(u * 2.3 + i) * 0.35 + Math.sin(u * 0.6) * 0.3;
        x.lineTo(k * 5.12, 40 + i * 68 - v * 24);
      }
      x.stroke();
    });
    t.needsUpdate = true;
  };
  draw(0);
  return { mat: new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }), draw };
}
