// What lives under the skin: power unit, battery, gearbox, fuel, cooling, electronics, driver.
import * as THREE from 'three';
import { merge, box, cyl, rod, tube, both, mirror, loft, ball, skin, range, lerp, V, plate } from '../geo.js';
import { SENSORS } from '../data.js';

const PU = 2.33;   // engine mounting face (XPU = 0)
const I = { layer: 'inside' };

export function buildInternals(M, add, movers) {
  // Fuel cell: flexible bag behind the driver, shaped to the space
  add('fuel-tank', loft([[1.885, 0.17, 0.40, 0.60, 3], [1.92, 0.27, 0.385, 0.635, 4], [2.10, 0.275, 0.385, 0.630, 4.5], [2.24, 0.255, 0.385, 0.600, 4], [2.275, 0.17, 0.40, 0.58, 3]], { steps: 26 }), M.fuel, I);
  add('fuel-tank', merge([cyl([2.08, 0, 0.640], 0.055, 0.020, 'z'), both(box([2.08, 0.18, 0.50], [0.03, 0.205, 0.27], 0.008))]), M.dark, I);

  // Energy store and electronics share the FIA ERS volume under the fuel cell
  const cells = [];
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) cells.push(box([1.885 + i * 0.034, s * 0.105, 0.205], [0.028, 0.19, 0.24], 0.004));
  add('battery', merge(cells), M.battery, I);
  add('battery', merge([box([1.985, 0, 0.070], [0.27, 0.43, 0.018], 0.005), both(box([1.985, 0.212, 0.205], [0.27, 0.010, 0.26], 0.003)), box([1.985, 0, 0.342], [0.27, 0.43, 0.016], 0.005)]), M.dark, I);
  add('battery', merge([box([1.985, 0, 0.352], [0.05, 0.30, 0.008], 0.002)]), M.citron, I);
  const fin = []; for (let i = 0; i < 9; i++) fin.push(box([2.195, -0.17 + i * 0.042, 0.303], [0.13, 0.008, 0.05], 0.002));
  add('power-electronics', merge([box([2.195, 0, 0.180], [0.135, 0.39, 0.20], 0.012), ...fin]), M.alu, I);
  add('power-electronics', merge([box([2.195, 0.10, 0.285], [0.05, 0.03, 0.012], 0.002), both(cyl([2.27, 0.12, 0.18], 0.018, 0.03))]), M.copper, I);

  // MGU-K: parallel to the crankshaft, geared to it at the front of the engine
  add('mgu-k', merge([cyl([PU + 0.115, -0.205, 0.130], 0.068, 0.190), ...range(0, 1, 6).map(t => cyl([PU + 0.035 + t * 0.16, -0.205, 0.130], 0.074, 0.007))]), M.copper, I);
  add('mgu-k', merge([cyl([PU + 0.008, -0.205, 0.130], 0.050, 0.022), cyl([PU + 0.008, -0.095, 0.115], 0.066, 0.016), cyl([PU + 0.008, 0, 0.100], 0.040, 0.018)]), M.steel, I);
  add('mgu-k', merge([cyl([PU + 0.225, -0.205, 0.130], 0.046, 0.02), tube([[PU + 0.10, -0.24, 0.19], [PU - 0.03, -0.22, 0.24], [2.235, -0.13, 0.20]], 0.011, 24)]), M.citron, I);

  // 1.6 litre V6, 90 degrees between the banks
  const EX = [PU + 0.115, PU + 0.235, PU + 0.355];
  add('engine', loft([[PU, 0.120, 0.035, 0.225, 5], [PU + 0.02, 0.135, 0.025, 0.240, 6], [PU + 0.45, 0.135, 0.025, 0.240, 6], [PU + 0.475, 0.115, 0.04, 0.22, 5]], { steps: 14 }), M.alu, I);
  const bank = [box([PU + 0.235, 0, 0.150], [0.385, 0.135, 0.150], 0.010), box([PU + 0.235, 0, 0.262], [0.395, 0.165, 0.075], 0.012)];
  const lid = [box([PU + 0.235, 0, 0.312], [0.380, 0.150, 0.034], 0.013)];
  for (const x of EX) lid.push(cyl([x, 0, 0.334], 0.017, 0.022, 'z'));
  for (const x of range(PU + 0.07, PU + 0.40, 4)) for (const y of [-0.066, 0.066]) lid.push(cyl([x, y, 0.332], 0.005, 0.008, 'z', 0.005, 8));
  const tilt = (g, s) => g.rotateX(-s * Math.PI / 4).translate(0, 0, 0.100);
  for (const s of [1, -1]) {
    add('engine', tilt(merge(bank), s), M.alu, I);
    add('engine', tilt(merge(lid), s), M.violet, I);
  }
  // Intake plenum and trumpets in the V
  add('intake', loft([[PU + 0.03, 0.05, 0.42, 0.50, 3], [PU + 0.07, 0.088, 0.40, 0.525, 3.4], [PU + 0.40, 0.088, 0.40, 0.525, 3.4], [PU + 0.44, 0.05, 0.42, 0.50, 3]], { steps: 18 }), M.carbon, I);
  add('intake', both(merge(EX.map(x => rod([x, 0.045, 0.42], [x, 0.110, 0.325], 0.018)))), M.alu, I);
  // Airbox duct down to the compressor
  add('intake', skin([[2.10, 0.058, 0.040, 0.865], [2.35, 0.055, 0.045, 0.790], [2.60, 0.052, 0.048, 0.670], [2.80, 0.050, 0.050, 0.560], [2.875, 0.045, 0.045, 0.480]].map(([x, a, b, z]) => range(0, 1, 28).slice(0, 28).map(t => [x, a * Math.sin(t * 6.2832), z + b * Math.cos(t * 6.2832)])), { closed: true }), M.carbon, I);

  // Exhaust: three pipes into one on each side, then the turbine and tailpipe
  const pipes = [];
  EX.forEach((x, i) => pipes.push(tube([[x, 0.292, 0.262], [x + 0.03, 0.335, 0.235], [x + 0.10, 0.345, 0.225 + i * 0.012], [PU + 0.46, 0.300, 0.240], [PU + 0.52, 0.235, 0.275]], 0.0155, 40)));
  pipes.push(tube([[PU + 0.505, 0.245, 0.268], [PU + 0.57, 0.170, 0.320], [PU + 0.625, 0.085, 0.375], [PU + 0.640, 0.040, 0.395]], 0.027, 34, 14));
  add('exhaust', both(merge(pipes)), M.exhaust, I);
  add('exhaust', tube([[PU + 0.680, 0, 0.415], [3.12, 0, 0.440], [3.35, 0, 0.455], [3.62, 0, 0.462]], 0.046, 50, 24), M.exhaust, { layer: 'solid' });
  add('exhaust', tube([[PU + 0.690, 0, 0.415], [3.12, 0, 0.440], [3.35, 0, 0.455], [3.6205, 0, 0.462]], 0.0425, 50, 24), M.dark, { layer: 'solid' });
  // Turbocharger: compressor (cold) and turbine (hot) on one shaft
  const volute = (x, r, R) => { const c = range(0, 1, 40).map(t => { const a = t * 5.6; return V(x, Math.cos(a) * R, 0.405 + Math.sin(a) * R); }); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 60, r, 14, false); };
  add('turbo', merge([volute(PU + 0.555, 0.028, 0.058), cyl([PU + 0.535, 0, 0.405], 0.050, 0.05), cyl([PU + 0.605, 0, 0.405], 0.026, 0.05)]), M.metal, I);
  add('turbo', merge([volute(PU + 0.660, 0.026, 0.052), cyl([PU + 0.675, 0, 0.405], 0.046, 0.05)]), M.exhaust, I);

  // Eight-speed gearbox, clutch, differential
  add('gearbox', loft([[2.945, 0.130, 0.045, 0.300, 4], [2.96, 0.150, 0.040, 0.325, 4.5], [3.10, 0.128, 0.050, 0.395, 4.5], [3.30, 0.105, 0.120, 0.415, 4.5], [3.44, 0.082, 0.170, 0.400, 4]], { steps: 24 }), M.titanium, I);
  add('gearbox', merge([box([3.03, 0, 0.415], [0.12, 0.11, 0.045], 0.010), ...range(3.0, 3.36, 6).map(x => box([x, 0, lerp(0.335, 0.420, (x - 3) / 0.36)], [0.010, 0.20, 0.02], 0.003))]), M.steel, I);
  add('clutch', merge([cyl([2.862, 0, 0.115], 0.055, 0.07), cyl([2.835, 0, 0.115], 0.066, 0.012), cyl([2.915, 0, 0.115], 0.020, 0.06)]), M.citron, I);
  add('differential', merge([cyl([3.38, 0, 0.300], 0.082, 0.085, 'y'), cyl([3.38, 0, 0.300], 0.060, 0.155, 'y')]), M.metal, I);
  // Rear crash structure and rain light
  add('rear-crash', loft([[3.44, 0.075, 0.205, 0.390, 4], [3.70, 0.062, 0.235, 0.365, 4], [3.95, 0.050, 0.258, 0.345, 4], [4.112, 0.042, 0.268, 0.335, 4]], { steps: 18 }), M.carbon, { layer: 'solid' });
  add('rear-light', box([4.118, 0, 0.301], [0.012, 0.070, 0.050], 0.003), M.lamp, { layer: 'solid' });

  // Coolers: different fluids left and right
  const core = (s) => { const g = new THREE.BoxGeometry(0.60, 0.050, 0.300); g.rotateX(0.5).rotateZ(0.16); return g.translate(1.79, 0.525, 0.330); };
  const tanks = () => merge([box([1.488, 0.476, 0.325], [0.036, 0.075, 0.300], 0.012, [0.5, 0, 0.16]), box([2.090, 0.573, 0.330], [0.036, 0.075, 0.300], 0.012, [0.5, 0, 0.16])]);
  for (const s of [1, -1]) {
    const f = g => s > 0 ? g : mirror(g), id = s > 0 ? 'radiator' : 'intercooler';
    add(id, f(core()), M.radiator, I); add(id, f(tanks()), M.alu, I);
  }
  add('radiator', merge([tube([[2.09, 0.52, 0.42], [2.22, 0.40, 0.40], [PU + 0.02, 0.17, 0.20]], 0.017, 34), tube([[1.52, 0.46, 0.20], [1.85, 0.36, 0.09], [2.2, 0.30, 0.08], [PU + 0.03, 0.13, 0.09]], 0.017, 44)]), M.battery, I);
  add('intercooler', merge([tube([[PU + 0.555, -0.075, 0.440], [2.75, -0.22, 0.480], [2.40, -0.38, 0.440], [2.10, -0.50, 0.420]], 0.026, 44, 14), tube([[2.09, -0.50, 0.300], [2.24, -0.36, 0.420], [2.34, -0.13, 0.470], [PU + 0.05, 0, 0.465]], 0.026, 44, 14)]), M.metal, I);
  add('oil-tank', merge([cyl([2.302, 0.185, 0.43], 0.036, 0.20, 'z'), cyl([2.302, 0.185, 0.54], 0.024, 0.03, 'z')]), M.metal, I);
  add('hydraulics', merge([box([2.90, 0.165, 0.150], [0.10, 0.045, 0.10], 0.008), cyl([2.90, 0.165, 0.225], 0.020, 0.05, 'z'), tube([[2.92, 0.165, 0.20], [3.05, 0.14, 0.36], [3.10, 0.05, 0.43]], 0.006, 24)]), M.steel, I);

  // Electronics
  add('ecu', box([2.005, 0.470, 0.110], [0.190, 0.125, 0.045], 0.007), M.violet, I);
  add('ecu', merge([...range(0, 1, 3).map(t => cyl([1.900, 0.425 + t * 0.09, 0.110], 0.014, 0.022)), box([2.005, 0.470, 0.134], [0.14, 0.085, 0.004], 0.001)]), M.citron, I);
  add('black-box', box([1.835, 0, 0.360], [0.055, 0.100, 0.070], 0.008), M.lamp, I);
  add('antenna', merge([box([2.36, 0, 0.900], [0.120, 0.050, 0.016], 0.005), cyl([2.36, 0, 0.925], 0.007, 0.05, 'z', 0.004)]), M.sensor, I);

  // Pedals, master cylinders, steering
  const pedal = y => merge([box([0.245, y, 0.360], [0.012, 0.075, 0.110], 0.004, [0, -0.25, 0]), rod([0.235, y, 0.315], [0.215, y, 0.225], 0.009)]);
  add('pedals', merge([pedal(0.058), pedal(-0.058)]), M.citron, I);
  add('pedals', merge([box([0.215, 0, 0.222], [0.07, 0.20, 0.012], 0.003), ...[-0.075, -0.040].map(y => cyl([0.150, y, 0.320], 0.014, 0.10))]), M.alu, I);
  add('steering', merge([cyl([-0.130, 0, 0.352], 0.022, 0.24, 'y'), rod([-0.100, 0, 0.365], [0.55, 0, 0.500], 0.011), rod([0.55, 0, 0.500], [1.075, 0, 0.560], 0.013), box([-0.130, 0, 0.365], [0.07, 0.07, 0.05], 0.010)]), M.steel, I);
  add('extinguisher', merge([cyl([0.74, 0.115, 0.190], 0.038, 0.20), ball([0.64, 0.115, 0.190], 0.038), cyl([0.86, 0.115, 0.190], 0.014, 0.05)]), M.lamp, I);

  buildDriver(M, add);
  buildWheelOfDriver(M, add, movers);
  buildSensors(M, add);
}

function buildDriver(M, add) {
  const o = { layer: 'solid' }, limb = (a, b, c, r, r2 = r) => {
    const p = new THREE.CatmullRomCurve3([V(...a), V(...b), V(...c)]).getPoints(16), rings = [];
    p.forEach((q, i) => { const rr = lerp(r, r2, i / 16); rings.push(range(0, 1, 16).slice(0, 16).map(t => [q.x, q.y + rr * Math.cos(t * 6.2832), q.z + rr * Math.sin(t * 6.2832)])); });
    return skin(rings, { closed: true, caps: true, flip: true });
  };
  add('driver', both(limb([1.60, 0.075, 0.185], [0.95, 0.105, 0.355], [0.34, 0.060, 0.305], 0.078, 0.042)), M.suit, o);
  add('driver', loft([[1.28, 0.15, 0.13, 0.34, 2.4], [1.45, 0.165, 0.17, 0.46, 2.4], [1.62, 0.185, 0.26, 0.575, 2.6], [1.735, 0.17, 0.38, 0.605, 2.6], [1.77, 0.10, 0.45, 0.58, 2.4]], { steps: 24 }), M.suit, o);
  const arm = tube([[1.66, 0.175, 0.545], [1.50, 0.195, 0.430], [1.32, 0.180, 0.460], [1.165, 0.140, 0.555]], 0.042, 40, 16);
  add('driver', both(arm), M.suit, o);
  add('driver', both(ball([1.135, 0.138, 0.560], 0.040, [1, 0.8, 1.15])), M.violet, o);
  add('driver', both(box([0.315, 0.060, 0.320], [0.05, 0.065, 0.16], 0.016, [0, -0.2, 0])), M.violet, o);
  add('driver', both(box([1.45, 0.070, 0.470], [0.36, 0.045, 0.008], 0.002, [0, 0.55, 0])), M.dark, o);
  // Helmet
  const hz = 0.715, hx = 1.615;
  add('driver', ball([hx, 0, hz], 0.128, [1.08, 0.94, 1.0]), M.violet, o);
  const vis = new THREE.SphereGeometry(0.1295, 40, 14, Math.PI - 1.15, 2.3, 1.22, 0.50).rotateX(Math.PI / 2).scale(1.08, 0.945, 1.0).translate(hx, 0, hz);
  add('driver', vis, M.visor, o);
  add('driver', new THREE.TorusGeometry(0.1285, 0.0055, 8, 70).rotateX(Math.PI / 2).scale(1.08, 0.94, 1).translate(hx, 0, hz), M.citron, o);
  add('driver', both(box([1.70, 0.115, 0.585], [0.10, 0.045, 0.03], 0.010, [0.3, 0, 0])), M.dark, o);
  // Moulded seat
  add('seat', skin(range(0, 1, 18).map(t => { const x = lerp(1.18, 1.80, t), z = 0.115 + 0.44 * t ** 2.1; return range(-1, 1, 14).map(k => [x, k * 0.205, z + 0.12 * Math.abs(k) ** 2.6 * (1 - 0.5 * t)]); })), M.carbon, o);
}

export const WHEEL_AT = V(1.105, 0, 0.560);
function buildWheelOfDriver(M, add, movers) {
  const g = new THREE.Group(), o = { parent: g };
  g.position.copy(WHEEL_AT); g.rotation.y = -0.22;
  const out = []; // face outline in Y-Z, cut-off top and bottom like a real F1 wheel
  for (const [y, z] of [[0.070, 0.076], [0.110, 0.070], [0.124, 0.040], [0.120, -0.030], [0.104, -0.070], [0.060, -0.086]]) out.push([y, z]);
  const half = out, outline = [...half, ...half.slice().reverse().map(p => [-p[0], p[1]])];
  add('steering-wheel', plate(outline, 'yz', 0, 0.022, 0.005), M.carbon, o);
  add('steering-wheel', both(tube([[0, 0.112, 0.070], [0.004, 0.142, 0.045], [0.006, 0.146, -0.005], [0.004, 0.136, -0.060], [0, 0.108, -0.082]], 0.0165, 40, 14)), M.pad, o);
  // Live display
  const c = document.createElement('canvas'); c.width = 512; c.height = 300;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.PlaneGeometry(0.108, 0.063).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0.0172, 0, 0.022);
  add('steering-wheel', scr, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), o);
  add('steering-wheel', box([0.0135, 0, 0.022], [0.006, 0.118, 0.072], 0.002), M.dark, o);
  movers.screen = { canvas: c, tex };
  // Shift lights, coloured buttons, rotary dials, thumb wheels
  const led = [0x35d06a, 0x35d06a, 0x35d06a, 0xff3b30, 0xff3b30, 0xff3b30, 0x4a7dff, 0x4a7dff, 0x4a7dff];
  led.forEach((k, i) => add('steering-wheel', cyl([0.017, -0.052 + i * 0.013, 0.066], 0.0042, 0.006), new THREE.MeshBasicMaterial({ color: k }), o));
  const btn = [[0.084, 0.052, 0xf2f2f2], [0.098, 0.030, 0x35d06a], [0.086, 0.008, 0xf5c518], [0.100, -0.014, 0xff3b30], [0.072, -0.018, 0x4a7dff]];
  for (const [y, z, k] of btn) for (const s of [1, -1]) {
    const m = new THREE.MeshStandardMaterial({ color: s > 0 ? k : new THREE.Color(k).offsetHSL(0.12, 0, 0), roughness: 0.45 });
    add('steering-wheel', merge([cyl([0.021, y * s, z], 0.0072, 0.012)]), m, o);
  }
  for (const [y, z] of [[0.045, -0.050], [0, -0.040], [-0.045, -0.050]]) {
    add('steering-wheel', merge([cyl([0.021, y, z], 0.0135, 0.014, 'x', 0.0115, 20)]), M.steel, o);
    add('steering-wheel', box([0.0295, y, z + 0.004], [0.004, 0.003, 0.014], 0.0008), M.citron, o);
  }
  // Paddles behind
  add('steering-wheel', both(merge([box([-0.026, 0.088, 0.018], [0.005, 0.075, 0.034], 0.0015), box([-0.030, 0.070, -0.040], [0.005, 0.070, 0.026], 0.0015)])), M.metal, o);
  add('steering-wheel', cyl([-0.032, 0, 0], 0.030, 0.045), M.alu, o);
  add('steering-wheel', g, null, { mover: true });
  movers.wheel = g;
}

function buildSensors(M, add) {
  // Pitot tube: the little L-shaped probe on the nose
  add('s-pitot', merge([rod([-0.250, 0, 0.520], [-0.262, 0, 0.590], 0.005), rod([-0.256, 0, 0.588], [-0.345, 0, 0.588], 0.0038), cyl([-0.252, 0, 0.528], 0.013, 0.008, 'z')]), M.metal, { layer: 'sensor' });
  for (const s of SENSORS) for (const p of s.at) {
    const g = s.shape === 'puck' ? cyl(p, 0.016, 0.012, 'z') : s.shape === 'ring' ? new THREE.TorusGeometry(0.030, 0.006, 8, 30).rotateY(Math.PI / 2).translate(...p) : box(p, s.size || [0.034, 0.022, 0.020], 0.004);
    add(s.id, g, M.sensor, { layer: 'sensor' });
  }
}
