import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/OrbitControls.js';
import { makeMaterials, makeGlass, makeHighlight } from './materials.js';
import { buildBody } from './car/body.js';
import { buildWings } from './car/wings.js';
import { buildWheels } from './car/wheels.js';
import { buildInternals, WHEEL_AT } from './car/internals.js';
import { buildFlows, buildNetwork } from './flows.js';
import { PARTS, byId, FLOWS, MODES, TOUR, SOURCES } from './data.js';
import { clamp, lerp, V, cyl } from './geo.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MID = 1.5, RIDE = 0.035; // car centre, and height of the reference plane above the road
const toWorld = ([x, y, z]) => V(x - MID, z + RIDE, -y);
const dirWorld = ([x, y, z]) => V(x, z, -y).normalize();

// ------------------------------------------------------------------ scene
const stage = $('stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) {
  $('load').innerHTML = '<p>This device can’t show 3D</p>';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
stage.append(renderer.domElement);

const scene = new THREE.Scene(), BG = new THREE.Color(0x1b1823);
scene.background = BG;
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 80);
scene.environment = studio();
scene.environmentIntensity = 0.85;
const sun = new THREE.DirectionalLight(0xfff4e2, 2.1);
sun.position.set(-3.5, 7, 4); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
scene.add(sun);
const under = new THREE.DirectionalLight(0xe4dcff, 0); under.position.set(-2, -6, 2); scene.add(under); // only when you look from below
sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;

const car = new THREE.Group(); // FIA axes in, screen axes out
car.rotation.x = -Math.PI / 2; car.position.set(-MID, RIDE, 0);
scene.add(car);
const road = makeRoad(); scene.add(road.mesh);

// Softbox lighting reflected in the paint
function studio() {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  s.background = new THREE.Color(0x1a1722);
  const panel = (w, h, p, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  panel(14, 1.6, [0, 7, 2.6], 0xffffff, 7); panel(14, 1.6, [0, 7, -2.6], 0xffffff, 7);
  panel(9, 2.4, [0, 2.4, 9], 0xfff0dc, 2.4); panel(9, 2.4, [0, 2.4, -9], 0xdcd6ff, 2.2);
  panel(5, 3, [-9, 3, 0], 0xffffff, 2.6); panel(4, 3, [9, 3, 0], 0xb9a6ff, 2.4);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(20, 40).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: 0x6a6478 })); s.add(floor);
  const t = pm.fromScene(s, 0.02).texture; pm.dispose();
  return t;
}
// Track surface with a grid box, fading into the background. One-sided, so you can look up through it.
function makeRoad() {
  const m = new THREE.MeshStandardMaterial({ color: 0x34303f, roughness: 0.92, transparent: true });
  const u = { travel: { value: 0 } };
  m.onBeforeCompile = s => {
    s.uniforms.travel = u.travel;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vR; uniform float travel;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
      float box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p-c)-h; float e = max(d.x,d.y), w = max(fwidth(e), .001); return 1.-smoothstep(-w, w, e); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vec2(vR.x - travel, vR.y);
      float far = smoothstep(1.5, 6., length(vR));
      diffuseColor.rgb *= mix(.80 + .4*h2(floor(q*90.)), 1., far);
      vec2 g = vec2(mod(q.x + 8., 16.) - 8., q.y);
      float line = max(box(g, vec2(-2.95, 0.), vec2(.06, 1.35)), max(box(g, vec2(-2.45,1.32), vec2(.55,.04)), box(g, vec2(-2.45,-1.32), vec2(.55,.04))));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.69,.64), line*.85);
      diffuseColor.a = 1. - smoothstep(3.6, 9.5, length(vR*vec2(.85,1.)));`);
  };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(12, 64).rotateX(-Math.PI / 2), m);
  mesh.receiveShadow = true;
  return { mesh, u };
}

// ------------------------------------------------------------------ parts registry
const M = makeMaterials(), groups = {}, pickable = [], insides = [], skinPairs = [];
// The wipe line: painted skin in front of it, glass skin behind it
const keep = new THREE.Plane(V(1, 0, 0), 10), gone = new THREE.Plane(V(-1, 0, 0), -10);
const glass = makeGlass(gone);
for (const k of ['paint', 'carbon', 'violet', 'citron', 'dark', 'rim', 'tyre', 'band', 'wood', 'titanium', 'steel', 'glass', 'lamp', 'metal', 'pad']) {
  M[k].skin = M[k].clone();
  if (k === 'paint') M[k].skin.onBeforeCompile = M[k].onBeforeCompile;
  M[k].skin.clippingPlanes = [keep];
}
const SKIN = new Set(['nose', 'survival-cell', 'cockpit', 'sidepods', 'engine-cover', 'floor', 'plank', 'diffuser', 'tyres', 'wheel-rims', 'mirrors', 'cameras']);
const APART = { 'front-wing': [-1.0, 0, 0], nose: [-0.62, 0, 0.12], 'survival-cell': [0, 0, 0], cockpit: [0, 0, 0.45], halo: [0, 0, 0.72], mirrors: [0, 0, 0.6], cameras: [0, 0, 1.15], 'engine-cover': [0.15, 0, 0.95], floor: [0, 0, -0.42], plank: [0, 0, -0.62], diffuser: [0.35, 0, -0.42],
  'rear-wing': [1.05, 0, 0.35], 'rear-light': [0.75, 0, 0], 'rear-crash': [0.75, 0, 0], gearbox: [0.42, 0, 0], differential: [0.42, 0, 0], clutch: [0.24, 0, 0], hydraulics: [0.36, 0.2, 0], exhaust: [0.18, 0, 0.30], turbo: [0.18, 0, 0.42], intake: [0, 0, 0.55], engine: [0.12, 0, 0], 'mgu-k': [0.06, -0.25, 0],
  battery: [0, 0, -0.22], 'power-electronics': [0, 0, -0.18], 'fuel-tank': [0, 0, 0.30], 'steering-wheel': [0, 0, 0.42], driver: [0, 0, 0.52], seat: [0, 0, 0.34], antenna: [0.15, 0, 1.05], 'black-box': [0, 0, 0.16], 'oil-tank': [0, 0.2, 0.3], driveshafts: [0.42, 0, 0] };
const SIDE = { sidepods: 0.62, 'wake-boards': 0.55, radiator: 0.40, intercooler: 0.40, ecu: 0.42 };

const movers = { front: [], rear: [], wheels: [] };
function add(id, geo, mat, o = {}) {
  const obj = geo.isObject3D ? geo : new THREE.Mesh(geo, mat);
  const side = o.side || (id === 'radiator' || id === 'ecu' ? 'r' : id === 'intercooler' ? 'l' : ''), key = SIDE[id] ? id + side : id;
  const home = groups[key] ||= (() => {
    const g = new THREE.Group(), a = APART[id] || [0, 0, 0]; g.userData.id = id;
    g.userData.apart = SIDE[id] ? V(0, SIDE[id] * (side === 'l' ? -1 : 1), id === 'wake-boards' ? -0.1 : 0) : V(...a);
    car.add(g); return g;
  })();
  if (o.mover) { home.add(obj); return obj; }
  (o.parent || home).add(obj);
  obj.userData.part = id;
  const layer = o.layer || (SKIN.has(id) ? 'skin' : 'solid');
  obj.castShadow = layer !== 'sensor'; obj.receiveShadow = layer !== 'sensor';
  if (layer === 'skin' && mat?.skin) {
    obj.material = mat.skin;
    const g = new THREE.Mesh(obj.geometry, glass); g.renderOrder = 3; g.visible = false; g.raycast = () => {};
    obj.add(g); skinPairs.push({ obj, g });
  } else if (layer === 'skin' && mat) { mat.clippingPlanes = [keep]; }
  if (layer === 'inside' || layer === 'sensor') { insides.push(obj); obj.visible = false; }
  pickable.push(obj);
  return obj;
}

const pause = () => new Promise(r => setTimeout(r, 0));
const step = async (v, f) => { f(); $('bar').value = v; await pause(); };
await Promise.race([document.fonts?.load('800 40px Saira'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
await step(25, () => buildBody(M, add));
await step(40, () => buildWings(M, add, movers));
await step(58, () => buildWheels(M, add, movers));
await step(75, () => buildInternals(M, add, movers));
let flows, network;
await step(88, () => { flows = buildFlows(car); network = buildNetwork(); car.add(network); });
// Tyre pressure sensors spin with the wheels
for (const w of movers.wheels) add('s-tpms', cyl([0.236, 0, 0], 0.011, 0.03, 'x'), M.sensor, { parent: w.spin, layer: 'sensor' });

// ------------------------------------------------------------------ state
const S = { tab: 'outside', sel: null, flow: null, mode: 'park', open: 0, openTo: 0, apart: 0, apartTo: 0, aero: 0, speed: 0, brake: 0, steer: 0, net: 0, tour: -1 };

// ------------------------------------------------------------------ camera
const size = { w: innerWidth, h: innerHeight, ox: 0, oy: 0 };
const orbit = new OrbitControls(camera, renderer.domElement);
Object.assign(orbit, { enableDamping: true, dampingFactor: 0.07, minDistance: 0.35, maxDistance: 26, maxPolarAngle: Math.PI * 0.97, minPolarAngle: 0.03, zoomSpeed: 0.8, rotateSpeed: 0.75, panSpeed: 0.8 });
orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
const fit = () => clamp(1.42 * size.h / (size.w - (size.w > 980 ? 340 : 0)), 1, 3.1);
const HOME = { t: V(0.02, 0.42, 0), d: [-1, 1.05, 0.5], r: 6.6 };
let fly = null;
function flyTo(target, dir, dist, ms = 1300) {
  const o = camera.position.clone().sub(orbit.target), a = new THREE.Spherical().setFromVector3(o), b = new THREE.Spherical().setFromVector3(dir.clone().multiplyScalar(dist));
  let d = b.theta - a.theta; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  fly = { t0: performance.now(), ms: calm ? 1 : ms, from: orbit.target.clone(), to: target.clone(), a, b, d };
}
const goHome = ms => flyTo(HOME.t, dirWorld(HOME.d), HOME.r * fit(), ms);
const VIEWS = { front: [-1, 0.001, 0.16], side: [0.02, 1, 0.12], back: [1, 0.001, 0.22], top: [0.001, 0.02, 1], under: [-0.35, 0.45, -1] };
orbit.addEventListener('start', () => { fly = null; $('hint').hidden = true; });

// ------------------------------------------------------------------ dots
let onDot = null;
const dots = PARTS.map(p => {
  const b = document.createElement('button'); b.className = 'dot off'; b.type = 'button'; b.id = 'dot-' + p.id;
  b.append(document.createElement('i'), Object.assign(document.createElement('span'), { textContent: p.name }));
  b.onclick = () => select(p.id);
  // A drag or scroll that starts on a dot still moves the car; a tap opens the dot
  b.addEventListener('pointerdown', e => { onDot = p.id; renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', e)); });
  b.addEventListener('wheel', e => { e.preventDefault(); renderer.domElement.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });
  $('dots').append(b);
  return { p, b, dir: dirWorld(p.dir), at: V(...p.at), w: V(0, 0, 0) };
});
const groupOf = id => groups[id] || groups[id + 'r'] || groups[id + 'l'];
const vis = (el, c, on) => { if (el['_' + c] !== on) { el['_' + c] = on; el.classList.toggle(c, on); } };
function placeDots(w, h) {
  const v = V(0, 0, 0), look = V(0, 0, 0);
  for (const d of dots) {
    d.w.copy(d.at); const g = groupOf(d.p.id);
    if (g) d.w.add(g.position); else if (d.p.tab === 'sensors') vis(d.b, 'far', S.apart > 0.02);
    if (d.p.id === 'tyres' || d.p.id === 'wheel-rims' || d.p.id === 'brakes' || d.p.id === 's-tpms') d.w.y += S.apart * 0.5;
    d.w.applyMatrix4(car.matrixWorld); v.copy(d.w).project(camera);
    const shown = (d.p.tab === S.tab && !(S.flow === 'data' && S.net > 0.5 && !S.sel) || (d.p.tab === 'network' && S.net > 0.5) || d.p.id === S.sel) && v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
    vis(d.b, 'off', !shown);
    if (!shown) continue;
    const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
    d.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    vis(d.b, 'flip', x > w * 0.72 || (S.sel && x > w * 0.45));
    vis(d.b, 'on', d.p.id === S.sel);
    vis(d.b, 'far', d.p.id !== S.sel && look.copy(camera.position).sub(d.w).normalize().dot(d.dir) < -0.12);
  }
}

// ------------------------------------------------------------------ selecting a part
const glow = makeHighlight(); let halo = [];
function outline(id) {
  halo.forEach(m => m.removeFromParent()); halo = [];
  if (!id) return;
  for (const o of pickable) if (o.userData.part === id && o.isMesh && !o.isInstancedMesh) {
    const m = new THREE.Mesh(o.geometry, glow); m.raycast = () => {}; m.renderOrder = 6; o.add(m); halo.push(m);
  }
}
const order = tab => PARTS.filter(p => p.tab === tab);
function select(id, { move = true, tour = false } = {}) {
  if (!tour) endTour();
  hush();
  S.sel = id; const p = byId[id]; glow.uniforms.gain.value = 1.2;
  for (const k in groups) groups[k].visible = !p?.hide?.includes(groups[k].userData.id);
  document.body.classList.toggle('card', !!p); $('card').hidden = !p; outline(id);
  if (!p) return layout();
  if (p.tab === 'network') setFlow('data', false); else if (p.tab !== S.tab) setTab(p.tab, false);
  if ((p.tab === 'inside' || p.tab === 'sensors') && S.openTo < 60) setOpen(100);
  $('c-name').textContent = p.name; $('c-what').textContent = p.what; $('c-does').textContent = p.does; $('c-like').textContent = p.like;
  $('c-tech').textContent = p.tech; $('c-ref').textContent = /^C\d|^RV/.test(p.ref) ? 'FIA 2026 technical rules: ' + p.ref : p.ref === 'Typical fitting' ? 'Commonly used by teams. The exact place on each car is secret.' : 'Source: ' + p.ref;
  $('c-more').open = false;
  $('c-facts').replaceChildren(...p.facts.map(([k, v]) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })); return d; }));
  $('card').querySelector('.scroll').scrollTop = 0;
  $('c-prev').textContent = 'Back'; $('c-next').textContent = S.tour >= 0 && S.tour === TOUR.length - 1 ? 'Finish' : 'Next';
  layout(); $('hint').hidden = true;
  if (move) {
    const g = groupOf(id), t = V(...p.at); if (g) t.addScaledVector(g.userData.apart, S.apartTo);
    flyTo(t.applyMatrix4(car.matrixWorld), dirWorld(p.dir), p.dist * lerp(1, fit(), 0.55));
  }
  $('c-name').focus({ preventScroll: true });
}
function stepCard(n) {
  if (S.tour >= 0) return tourTo(S.tour + n);
  const p = byId[S.sel], l = order(p.tab); select(l[(l.indexOf(p) + n + l.length) % l.length].id);
}

// ------------------------------------------------------------------ controls
const press = (box, k, key) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === k));
function setTab(t, clear = true) {
  S.tab = t; press($('tabs'), t, 'tab');
  if (clear) select(null);
  setOpen(t === 'outside' ? 0 : 100);
}
function setOpen(v) { S.openTo = v; $('open').value = v; }
function setApart(v) { S.apartTo = v / 100; $('apart').value = v; if (v > 0 && S.flow) setFlow(null, false); }
function spread() { if (S.apartTo > 0 && !S.sel) flyTo(V(0.05, 0.95, 0), dirWorld([-0.8, 1.15, 0.5]), 9.6 * fit(), 900); }
function setFlow(f, move = true) {
  if (move && f === 'data' && S.sel) select(null);
  S.flow = f; press($('flow'), f, 'flow');
  if (f && move && !S.sel) { S.tab = { power: 'inside', fuel: 'inside', data: 'sensors', air: 'outside' }[f]; press($('tabs'), S.tab, 'tab'); }
  if (f) { setApart(0); if (f !== 'air') setOpen(100); else if (S.tab === 'outside') setOpen(0); }
  if (move && f === 'data') { flyTo(V(0.9, 1.0, -2.1), dirWorld([-0.75, -0.62, 0.42]), 12.4 * fit() ** 0.8, 1800); }
  else if (move && f && !S.sel) f === 'air' ? flyTo(HOME.t, dirWorld([-0.7, 1, 0.38]), 7.2 * fit()) : flyTo(V(1.15, 0.35, 0), dirWorld([-0.25, f === 'power' ? -1 : 1, 0.62]), 4.2 * fit() ** 0.7);
  else if (move && !f && S.net > 0.1) goHome();
  say();
}
function setMode(m) { S.mode = m; press($('drive'), m, 'mode'); if (m !== 'park') setApart(0); say(); }
function say() {
  let t = '';
  if (S.tour < 0 || !S.sel) t = S.flow ? FLOWS[S.flow].text : S.mode !== 'park' ? MODES[S.mode].note : '';
  if (S.flow === 'power' && S.mode === 'brake') t = 'The car is slowing down, so energy flows backwards: wheels, motor, then battery. Slowing down charges the car!';
  if (S.flow === 'power' && S.mode === 'straight') t = 'The battery is pushing hard. Energy flows from battery, to motor, to the back wheels.';
  if (S.tour === 0) t = TOUR[0].say;
  $('note').textContent = t;
}
const chips = (box, src, key, fn) => { for (const [k, v] of Object.entries(src)) { const b = Object.assign(document.createElement('button'), { textContent: v.name, type: 'button', id: key + '-' + k }); b.dataset[key] = k; b.setAttribute('aria-pressed', false); b.onclick = () => fn(k); box.append(b); } };
chips($('drive'), MODES, 'mode', setMode); press($('drive'), 'park', 'mode');
chips($('flow'), FLOWS, 'flow', k => { endTour(); setFlow(S.flow === k ? null : k); });
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { endTour(); setTab(t); } };
$('open').oninput = e => { S.openTo = +e.target.value; };
$('apart').oninput = e => { const was = S.apartTo; setApart(+e.target.value); if (!was) spread(); };
$('toggle-controls').onclick = e => { const o = $('controls').classList.toggle('open'); e.target.setAttribute('aria-expanded', o); };
$('c-close').onclick = () => select(null);
$('c-prev').onclick = () => stepCard(-1); $('c-next').onclick = () => stepCard(1);
$('hint-ok').onclick = () => { $('hint').hidden = true; };
$('views').onclick = e => { const v = VIEWS[e.target.dataset.view]; if (v) flyTo(HOME.t, dirWorld(v), HOME.r * fit() * 0.95); };
// Hold an arrow button to keep turning
let turning = null;
for (const b of $('pad').children) {
  const t = b.dataset.turn, stop = () => { turning = null; };
  b.onpointerdown = () => { if (t !== 'home') { fly = null; turning = t; } };
  b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
  b.onclick = e => { if (t === 'home') { endTour(); select(null); setFlow(null, false); setMode('park'); setApart(0); setTab('outside'); goHome(); } else if (!e.detail) nudge(t, 0.25); };
}
function nudge(t, k) {
  const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
  if (t === 'left') s.theta += k; if (t === 'right') s.theta -= k; if (t === 'up') s.phi -= k; if (t === 'down') s.phi += k;
  if (t === 'in') s.radius *= 1 - k * 0.8; if (t === 'out') s.radius *= 1 + k * 0.8;
  s.phi = clamp(s.phi, orbit.minPolarAngle, orbit.maxPolarAngle); s.radius = clamp(s.radius, orbit.minDistance, orbit.maxDistance);
  camera.position.copy(orbit.target).add(V(0, 0, 0).setFromSpherical(s));
}
addEventListener('keydown', e => {
  if (/INPUT|DIALOG/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'in', '=': 'in', '-': 'out' }[e.key];
  if (k) { fly = null; nudge(k, 0.08); e.preventDefault(); }
  if (e.key === 'Escape' && S.sel) select(null);
});

// Read aloud
const voice = window.speechSynthesis;
function hush() { try { voice?.cancel(); } catch {} $('c-read').textContent = 'Read to me'; }
if (!voice || !window.SpeechSynthesisUtterance) $('c-read').style.visibility = 'hidden';
$('c-read').onclick = () => {
  if ($('c-read').textContent !== 'Read to me') return hush();
  const p = byId[S.sel]; if (!p) return;
  hush(); const u = new SpeechSynthesisUtterance([p.name, p.what, p.does, p.like].join('. ')); u.lang = 'en'; u.rate = 0.95;
  u.onend = u.onerror = () => { $('c-read').textContent = 'Read to me'; }; $('c-read').textContent = 'Stop reading'; voice.speak(u);
};

// Tour
function tourTo(i) {
  if (i >= TOUR.length) { endTour(); select(null); setFlow(null, false); setMode('park'); setTab('outside'); goHome(); return; }
  if (i < 0) i = 0;
  S.tour = i; const t = TOUR[i];
  if (!t.id) { select(null, { tour: true }); setFlow(null, false); setMode('park'); setApart(0); setTab('outside', false); goHome(); $('open-tour').textContent = 'Next stop'; say(); return; }
  $('open-tour').textContent = 'Stop the tour';
  setApart(0); setMode(t.mode || 'park');
  if (byId[t.id].tab !== 'network') setTab(byId[t.id].tab, false);
  setFlow(t.flow || null, false); if (byId[t.id].tab === 'outside') setOpen(0);
  select(t.id, { tour: true }); say();
}
function endTour() { if (S.tour >= 0) { S.tour = -1; $('open-tour').textContent = 'Start the tour'; say(); } }
$('open-tour').onclick = () => { $('hint').hidden = true; if (S.tour < 0) tourTo(0); else if (S.tour === 0) tourTo(1); else { endTour(); select(null); setFlow(null, false); setMode('park'); setTab('outside'); goHome(); } };

// Find a part, About
const NAMES = { outside: 'Outside', inside: 'Inside', sensors: 'Sensors', network: 'Away from the car' };
function fill(q = '') {
  const out = [], s = q.trim().toLowerCase();
  for (const t in NAMES) {
    const l = order(t).filter(p => !s || (p.name + ' ' + p.what + ' ' + p.does).toLowerCase().includes(s)); if (!l.length) continue;
    out.push(Object.assign(document.createElement('h3'), { textContent: NAMES[t] }));
    for (const p of l) { const b = Object.assign(document.createElement('button'), { textContent: p.name, type: 'button' }); b.onclick = () => { $('list').close(); select(p.id); }; out.push(b); }
  }
  if (!out.length) out.push(Object.assign(document.createElement('p'), { textContent: 'Nothing matches. Try a shorter word, like “wing”.' }));
  $('found').replaceChildren(...out);
}
$('open-list').onclick = () => { $('find').value = ''; fill(); $('list').showModal(); };
$('find').oninput = e => fill(e.target.value);
$('open-about').onclick = () => $('about').showModal();
for (const d of document.querySelectorAll('dialog')) d.onclick = e => { if (e.target === d || e.target.hasAttribute('data-close')) d.close(); };
$('sources').replaceChildren(...SOURCES.map(([n, u, w]) => { const li = document.createElement('li'); li.append(Object.assign(document.createElement('a'), { href: u, target: '_blank', rel: 'noopener', textContent: n }), document.createTextNode('. ' + w + '.')); return li; }));

// Tap straight on the car
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; });
renderer.domElement.addEventListener('pointerup', e => {
  const dot = onDot; onDot = null;
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 500) return;
  if (dot) return select(dot);
  mouse.set(e.clientX / size.w * 2 - 1, 1 - e.clientY / size.h * 2);
  ray.setFromCamera(mouse, camera);
  const wipe = -keep.constant * keep.normal.x;
  const hit = ray.intersectObjects(pickable.filter(o => o.visible && o.isMesh), false).find(h => !(h.object.material.clippingPlanes?.length && h.point.x < wipe));
  if (hit && byId[hit.object.userData.part]) select(hit.object.userData.part);
});

// ------------------------------------------------------------------ size, with room for the card
function layout() {
  size.w = innerWidth; size.h = innerHeight;
  renderer.setSize(size.w, size.h);
  camera.aspect = size.w / size.h; camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
function shiftView() {
  const c = S.sel ? $('card').getBoundingClientRect() : null, sheet = size.w <= 640;
  const left = size.w > 980 ? 340 : 0, tx = c && !sheet ? (size.w - c.left - left) / 2 : -left / 2, ty = c && sheet ? (size.h - c.top) / 2 - 40 : sheet ? -24 : 0;
  size.ox = lerp(size.ox, tx, calm ? 1 : 0.09); size.oy = lerp(size.oy, ty, calm ? 1 : 0.09);
  camera.setViewOffset(size.w, size.h, size.ox, size.oy, size.w, size.h);
}

// ------------------------------------------------------------------ dashboard screen on the steering wheel
function dash() {
  const { canvas: c, tex } = movers.screen, x = c.getContext('2d'), m = MODES[S.mode];
  x.fillStyle = '#0c0a14'; x.fillRect(0, 0, 512, 300); x.textAlign = 'center';
  x.fillStyle = '#d9f24b'; x.font = '700 170px Saira, Arial'; x.fillText(m.gear, 256, 190);
  x.fillStyle = '#fff'; x.font = '700 62px Saira, Arial'; x.fillText(Math.round(S.speed), 92, 100); x.fillText(S.mode === 'brake' ? '+' : S.mode === 'straight' ? '−' : '=', 420, 100);
  x.fillStyle = '#b9b2c8'; x.font = '500 27px Saira, Arial'; x.fillText('km/h', 92, 138); x.fillText('battery', 420, 138);
  x.fillStyle = '#4a9bff'; x.fillRect(30, 232, 452 * dash.level, 36); x.strokeStyle = '#b9b2c8'; x.lineWidth = 3; x.strokeRect(30, 232, 452, 36);
  tex.needsUpdate = true;
}
dash.level = 0.7;

// ------------------------------------------------------------------ every frame
let last = performance.now(), tick = 0, slow = 0, ratio = renderer.getPixelRatio();
const q = new THREE.Quaternion();
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(raw, 0.05), t = now / 1000; last = now;
  const ease = (a, b, k) => calm ? b : a + (b - a) * (1 - Math.exp(-k * dt));
  // Drop sharpness on slow devices to stay smooth
  slow = raw > 0.034 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 45 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); renderer.setPixelRatio(ratio); layout(); slow = 0; }

  if (fly) {
    const k = clamp((now - fly.t0) / fly.ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    orbit.target.lerpVectors(fly.from, fly.to, e);
    camera.position.copy(orbit.target).add(V(0, 0, 0).setFromSphericalCoords(lerp(fly.a.radius, fly.b.radius, e), clamp(lerp(fly.a.phi, fly.b.phi, e), 0.03, 3.05), fly.a.theta + fly.d * e));
    if (k >= 1) fly = null;
  }
  if (turning) nudge(turning, dt * 1.3);
  orbit.target.clampLength(0, 9);
  orbit.update();

  // Skin wipe
  S.open = ease(S.open, S.openTo, 3.2); if (Math.abs(S.open - S.openTo) < 0.05) S.open = S.openTo;
  const o = S.open / 100, wipe = lerp(-3.3 - S.apart, 3.4 + S.apart, o), seen = o > 0.001, inner = seen || S.apart > 0.02;
  keep.constant = -wipe; gone.constant = wipe;
  if (frame.inner !== inner) { frame.inner = inner; insides.forEach(m => { m.visible = inner; }); }
  if (frame.seen !== seen) { frame.seen = seen; skinPairs.forEach(p => { p.g.visible = seen; }); }
  const full = o > 0.999; if (frame.full !== full) { frame.full = full; skinPairs.forEach(p => { p.obj.castShadow = !full; }); }
  glass.uniforms.strength.value = S.tab === 'sensors' || S.flow ? 0.30 : 0.42;

  // Take apart
  S.apart = ease(S.apart, S.apartTo, 5);
  for (const k in groups) { const g = groups[k]; g.position.copy(g.userData.apart).multiplyScalar(S.apart); }
  for (const w of movers.wheels) w.steer.position.set(w.home.x + (w.end === 'front' ? -0.12 : 0.25) * S.apart, w.home.y + w.s * 0.5 * S.apart, w.home.z);
  car.position.y = RIDE + S.apart * 0.62;

  // Driving
  const m = MODES[S.mode];
  S.speed = ease(S.speed, m.speed, 1.6); if (S.speed < 0.5 && !m.speed) S.speed = 0;
  S.aero = ease(S.aero, S.mode === 'straight' ? 1 : 0, 8);
  S.brake = ease(S.brake, S.mode === 'brake' ? 1 : 0, 1.8);
  S.steer = ease(S.steer, S.mode === 'corner' ? 1 : 0, 3);
  for (const f of movers.front) f.g.quaternion.copy(q.setFromAxisAngle(f.axis, S.aero * 0.34));
  for (const f of movers.rear) f.g.quaternion.copy(q.setFromAxisAngle(f.axis, S.aero * 0.62));
  if (!calm) { // Shown slower than real life, so the eye can follow
    const v = S.speed / 310 * 7;
    for (const w of movers.wheels) w.spin.rotation.y -= v / w.R * dt * 0.35;
    road.u.travel.value = (road.u.travel.value + v * dt) % 16;
    if (!S.speed) road.u.travel.value = ease(road.u.travel.value, road.u.travel.value > 8 ? 16 : 0, 3);
  }
  for (const w of movers.wheels) if (w.end === 'front') w.steer.rotation.z = S.steer * 0.15;
  movers.wheel.rotation.x = S.steer * 0.9;
  M.disc.emissiveIntensity = S.brake * 0.75;
  dash.level = clamp(dash.level + (S.mode === 'straight' ? -0.05 : S.mode === 'brake' ? 0.09 : 0) * dt, 0.08, 1);

  // Flows
  S.net = ease(S.net, S.flow === 'data' ? 1 : 0, 4);
  network.visible = S.net > 0.02; network.scale.setScalar(1);
  for (const k in flows) for (const s of flows[k]) {
    const u = s.material.uniforms; u.alpha.value = ease(u.alpha.value, S.flow === k ? 1 : 0, 5);
    s.visible = u.alpha.value > 0.01; u.time.value += calm ? 0 : dt * (k === 'air' ? 0.6 + S.speed / 310 : 1);
    if (k === 'power') u.dir.value = S.mode === 'brake' ? -1 : 1;
  }
  glow.uniforms.gain.value = ease(glow.uniforms.gain.value, 0.22, 1.1);
  glow.uniforms.time.value = calm ? 0 : t;

  if (tick++ % 6 === 0) { if (S.sel === 'steering-wheel' || S.speed) dash(); if (network.visible) network.userData.draw(calm ? 0 : t); }
  // Redraw shadows only while something moves
  const pose = S.apart + S.open * 7 + S.aero * 3 + S.steer * 5 + (S.sel ? S.sel.length : 0);
  if (S.speed > 0.5 || Math.abs(pose - (frame.pose ?? -1)) > 1e-4) { sun.shadow.needsUpdate = true; frame.pose = pose; }
  under.intensity = 2.2 * clamp(-camera.position.y / 1.5);
  shiftView();
  camera.updateMatrixWorld(); car.updateMatrixWorld();
  placeDots(size.w, size.h);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

layout(); dash();
orbit.target.copy(HOME.t);
camera.position.copy(HOME.t).add(dirWorld([-1, 0.35, 0.3]).multiplyScalar(HOME.r * fit() * 1.5));
renderer.compile(scene, camera);
$('bar').value = 100;
goHome(calm ? 1 : 2600);
requestAnimationFrame(frame);
$('load').classList.add('done'); setTimeout(() => $('load').remove(), 700);
window.f1 = { S, select, setTab, setOpen, setApart, setFlow, setMode, tourTo, goHome, flyTo, camera, orbit, dirWorld, HOME, fit, renderer, VIEWS, WHEEL_AT };
