import * as THREE from 'three';

export const PALETTE = { ivory: 0xf2ecdf, violet: 0x5722b0, citron: 0xd9f24b, carbon: 0x131318 };

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// The livery is painted by position on the car, so stripes run unbroken from one panel to the next.
const LIVERY = `
  vec3 p = vCar;
  float q = p.x + 0.55*abs(p.y) - 0.95*p.z;
  float aa = max(fwidth(q), 0.0006);
  vec3 ivory = vec3(0.885,0.835,0.735), violet = vec3(0.095,0.014,0.360), citron = vec3(0.690,0.880,0.060), dark = vec3(0.010,0.010,0.013);
  #define BAND(a,b) (smoothstep(a-aa,a+aa,q)*(1.0-smoothstep(b-aa,b+aa,q)))
  vec3 col = ivory;
  col = mix(col, violet, smoothstep(1.62-aa,1.62+aa,q));
  col = mix(col, citron, BAND(1.50,1.57));
  col = mix(col, citron, BAND(2.42,2.45));
  col = mix(col, ivory, BAND(2.49,2.62));
  col = mix(col, violet, 1.0-smoothstep(-1.12-aa,-1.12+aa,q));
  col = mix(col, citron, BAND(-1.09,-1.055));
  float r = p.z - 0.10 - 0.10*smoothstep(0.9,2.6,p.x);
  float ra = max(fwidth(r), 0.0006);
  col = mix(dark, col, smoothstep(-ra, ra, r));
  diffuseColor.rgb = col;`;

export function makeMaterials() {
  const weave = canvasTexture(64, 64, (g, w) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 4 < 2 ? '#a8a8a8' : '#585858'; g.fillRect(x * 8, y * 8, 7.4, 7.4);
    }
  }, [60, 60]);
  const fins = canvasTexture(64, 64, (g, w) => {
    g.fillStyle = '#8f959c'; g.fillRect(0, 0, w, w); g.fillStyle = '#2b2e33';
    for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 4, w);
    g.fillStyle = '#b9bec4'; for (let y = 0; y < 64; y += 32) g.fillRect(0, y, w, 6);
  }, [14, 8]);

  const paint = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
  paint.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{' + LIVERY + '}');
  };
  const std = (color, roughness, metalness, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    paint,
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x17171b, roughness: 0.42, metalness: 0.25, roughnessMap: weave, bumpMap: weave, bumpScale: 0.25, clearcoat: 0.55, clearcoatRoughness: 0.25, side: THREE.DoubleSide }),
    // The floor blocks the sky here, so these get almost no reflections
    under: new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: 0.9, envMapIntensity: 0.15, side: THREE.DoubleSide }),
    violet: new THREE.MeshPhysicalMaterial({ color: PALETTE.violet, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
    citron: new THREE.MeshPhysicalMaterial({ color: PALETTE.citron, roughness: 0.4, clearcoat: 0.8 }),
    ivory: new THREE.MeshPhysicalMaterial({ color: PALETTE.ivory, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 }),
    dark: std(0x0b0b0e, 0.9, 0, { side: THREE.DoubleSide }),
    pad: std(0x1b1b20, 0.85, 0),
    tyre: std(0x17171a, 0.82, 0),
    band: std(0xf5c518, 0.6, 0),
    rim: std(0x33343b, 0.34, 0.85),
    metal: std(0xb4b8bf, 0.3, 0.95),
    alu: std(0x8e949c, 0.42, 0.8),
    steel: std(0x4d525a, 0.38, 0.9),
    titanium: std(0x8a8178, 0.35, 0.9),
    exhaust: std(0xa7683a, 0.36, 0.95),
    copper: std(0xd07a3a, 0.3, 0.95),
    battery: std(0x1e6fd9, 0.4, 0.25),
    fuel: std(0xc33a22, 0.55, 0.05),
    pcb: std(0x1f7a55, 0.5, 0.2),
    wood: std(0x7a5a3a, 0.8, 0),
    radiator: std(0xffffff, 0.5, 0.6, { map: fins }),
    suit: std(0xe9e3d6, 0.85, 0),
    visor: new THREE.MeshPhysicalMaterial({ color: 0x15101f, roughness: 0.08, metalness: 0.6, clearcoat: 1 }),
    disc: std(0x3a3a3e, 0.6, 0.2, { emissive: 0xff2c04, emissiveIntensity: 0 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0xff1a1a, emissiveIntensity: 1.6 }),
    glass: std(0xbfd0dd, 0.05, 1),
    sensor: new THREE.MeshStandardMaterial({ color: 0x2a3208, emissive: PALETTE.citron, emissiveIntensity: 1.5, roughness: 0.4 }),
  };
}

// Skin that turns to glowing glass behind the wipe line.
export function makeGlass(plane) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, clippingPlanes: [plane],
    uniforms: { color: { value: new THREE.Color(0x9fb4ff) }, strength: { value: 0.5 } },
    vertexShader: `#include <clipping_planes_pars_vertex>
      varying vec3 vN, vE;
      void main(){ vec4 mvPosition = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vE = -mvPosition.xyz;
        gl_Position = projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
      varying vec3 vN, vE; uniform vec3 color; uniform float strength;
      void main(){
        #include <clipping_planes_fragment>
        float f = 1. - abs(dot(normalize(vN), normalize(vE)));
        gl_FragColor = vec4(color, 0.018 + strength*pow(f, 3.2)); }`,
  });
}

export const makeHighlight = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
  uniforms: { color: { value: new THREE.Color(PALETTE.citron) }, time: { value: 0 }, gain: { value: 1 } },
  vertexShader: `varying vec3 vN, vE; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vE = -p.xyz; gl_Position = projectionMatrix*p; }`,
  fragmentShader: `varying vec3 vN, vE; uniform vec3 color; uniform float time, gain;
    void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vE)));
      gl_FragColor = vec4(color, gain*(0.12 + 0.05*sin(time*3.) + 0.75*pow(f, 2.2))); }`,
});

export function decal(text, w, h, { color = '#d9f24b', font = '800 italic 210px Saira, Arial', bg } = {}) {
  const tex = canvasTexture(512, Math.round(512 * h / w), (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 8);
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1, side: THREE.DoubleSide });
}
