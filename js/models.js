import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ============ Modelli procedurali (placeholder) ============ */
export function buildBanana() {
  const along = 80, around = 40;
  const R = 1.7;
  const arc = THREE.MathUtils.degToRad(75);
  const positions = [], colors = [], indices = [];
  const yellow = new THREE.Color(0xf6d12b);
  const green = new THREE.Color(0x8a8d2a);
  const brown = new THREE.Color(0x3b2a14);
  const c = new THREE.Color();

  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const a = THREE.MathUtils.lerp(-arc, arc, t);
    const cx = R * Math.sin(a), cy = R * Math.cos(a) - R * 0.75;
    const N = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
    const B = new THREE.Vector3(0, 0, 1);

    const body = 0.46 * Math.pow(Math.sin(Math.PI * t), 0.3);
    let r = t < 0.5 ? THREE.MathUtils.lerp(0.12, body, THREE.MathUtils.smoothstep(t, 0.04, 0.24)) : body;
    if (i === 0 || i === along) r = 0;

    if (t < 0.07) c.copy(green);
    else if (t < 0.2) c.copy(green).lerp(yellow, (t - 0.07) / 0.13);
    else if (t > 0.965) c.copy(brown);
    else c.copy(yellow);

    for (let j = 0; j < around; j++) {
      const th = (j / around) * Math.PI * 2;
      const rr = r * (1 - 0.09 * Math.cos(5 * th));
      const p = new THREE.Vector3(cx, cy, 0)
        .addScaledVector(N, rr * Math.cos(th))
        .addScaledVector(B, rr * Math.sin(th));
      positions.push(p.x, p.y, p.z);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + (j + 1) % around;
      const c2 = (i + 1) * around + j;
      const d = (i + 1) * around + (j + 1) % around;
      indices.push(a, c2, b, b, c2, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }));
}

export function buildApple() {
  const group = new THREE.Group();

  // Corpo: sfera deformata (più larga in alto, con le fossette del picciolo e della base)
  const g = new THREE.SphereGeometry(1, 72, 54);
  const pos = g.attributes.position;
  const colors = [];
  const red = new THREE.Color(0xc8141c);
  const lightRed = new THREE.Color(0xe2492f);
  const gold = new THREE.Color(0xd9b03a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r2 = x * x + z * z;
    const phi = Math.atan2(z, x);
    const rad = (1 + 0.12 * y) * (1 + 0.035 * Math.cos(5 * phi) * (1 - Math.abs(y)));
    let ny = y * 0.88;
    if (y > 0) ny -= 0.34 * Math.exp(-r2 / 0.1);   // fossetta in alto
    else ny += 0.18 * Math.exp(-r2 / 0.08);        // fossetta in basso
    pos.setXYZ(i, x * rad, ny, z * rad);

    c.copy(red).lerp(lightRed, THREE.MathUtils.clamp(0.5 + 0.5 * Math.sin(phi * 3 + y * 2), 0, 1) * 0.5);
    if (y > 0.75) c.lerp(gold, (y - 0.75) / 0.25 * 0.6);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0 })));

  // Picciolo
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.05, 0.6, 12),
    new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 0.8 })
  );
  stem.position.set(0.04, 0.82, 0);
  stem.rotation.z = -0.18;
  group.add(stem);

  // Foglia
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x3f8f2e, roughness: 0.6 })
  );
  leaf.scale.set(0.3, 0.03, 0.13);
  leaf.position.set(0.28, 0.98, 0);
  leaf.rotation.z = 0.35;
  group.add(leaf);

  group.scale.setScalar(1.45);
  group.position.y = -0.1;
  return group;
}



/* Modelli "builtin" disponibili per nome */
export const BUILTIN = { banana: buildBanana, apple: buildApple };

/* ============ Caricamento di un modello da una specifica del content.json ============
   { kind: 'builtin', name: 'banana' }  oppure  { kind: 'glb', src: 'assets/models/file.glb' }
   Restituisce sempre un Object3D centrato in (0,0,0) e di dimensioni confrontabili (max ~3.2 unità). */

/* ====================================================================
   Logo PNG -> modello 3D estruso in profondità.
   La sagoma è l'area opaca dell'immagine; fronte e retro mostrano il logo, i bordi sono estrusi con il colore del bordo.
   ==================================================================== */
async function buildLogo(src) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('Logo non trovato: ' + src)); i.src = src; });
  const GRID = 320;                                             // risoluzione della sagoma (lato maggiore, in celle)
  const k = Math.min(1, GRID / Math.max(img.width, img.height));
  const W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k));

  // maschera: celle con trasparenza < 50% = vuote
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H;
  const mx = mc.getContext('2d', { willReadFrequently: true }); mx.drawImage(img, 0, 0, W, H);
  const md = mx.getImageData(0, 0, W, H).data;
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = md[i * 4 + 3] >= 128 ? 1 : 0;
  const filled = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;

  // texture: il logo a piena risoluzione (max 1024), con i pixel trasparenti riempiti del colore medio per non avere aloni ai bordi
  const tk = Math.min(1, 1024 / Math.max(img.width, img.height));
  const tc = document.createElement('canvas'); tc.width = Math.max(1, Math.round(img.width * tk)); tc.height = Math.max(1, Math.round(img.height * tk));
  const tx = tc.getContext('2d', { willReadFrequently: true }); tx.drawImage(img, 0, 0, tc.width, tc.height);
  const td = tx.getImageData(0, 0, tc.width, tc.height);
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < td.data.length; i += 4) if (td.data[i + 3] >= 128) { r += td.data[i]; g += td.data[i + 1]; b += td.data[i + 2]; n++; }
  if (n) { r /= n; g /= n; b /= n; } else { r = g = b = 255; }
  for (let i = 0; i < td.data.length; i += 4) {
    const a = td.data[i + 3] / 255;                              // sfumo: i pixel semi-trasparenti si mescolano col colore medio
    td.data[i] = td.data[i] * a + r * (1 - a); td.data[i + 1] = td.data[i + 1] * a + g * (1 - a); td.data[i + 2] = td.data[i + 2] * a + b * (1 - a); td.data[i + 3] = 255;
  }
  tx.putImageData(td, 0, 0);
  const tex = new THREE.CanvasTexture(tc);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  // geometria
  const SIZE = 3.2, unit = SIZE / Math.max(W, H), depth = SIZE * 0.1, zf = depth / 2, zb = -depth / 2;
  const X = (x) => (x - W / 2) * unit, Y = (y) => (H / 2 - y) * unit;
  const pos = [], nor = [], uv = [], idx = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  function quad(p, uvs, normal) {                                // p: 4 vertici in ordine attorno al quadrilatero
    A.fromArray(p[0]); B.fromArray(p[1]); C.fromArray(p[2]);
    const flip = B.sub(A).cross(C.sub(A)).dot(N.set(normal[0], normal[1], normal[2])) < 0;
    const o = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(...normal); uv.push(...uvs[i]); }
    if (!flip) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (!filled(x, y)) { x++; continue; }
      let x1 = x; while (filled(x1, y)) x1++;                    // tratto continuo di celle piene: un solo quadrilatero
      const u0 = x / W, u1 = x1 / W, vt = 1 - y / H, vb = 1 - (y + 1) / H;
      quad([[X(x), Y(y + 1), zf], [X(x1), Y(y + 1), zf], [X(x1), Y(y), zf], [X(x), Y(y), zf]], [[u0, vb], [u1, vb], [u1, vt], [u0, vt]], [0, 0, 1]);
      quad([[X(x), Y(y + 1), zb], [X(x1), Y(y + 1), zb], [X(x1), Y(y), zb], [X(x), Y(y), zb]], [[u0, vb], [u1, vb], [u1, vt], [u0, vt]], [0, 0, -1]);
      x = x1;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!filled(x, y)) continue;
    const c = [(x + 0.5) / W, 1 - (y + 0.5) / H], u4 = [c, c, c, c];
    if (!filled(x - 1, y)) quad([[X(x), Y(y), zf], [X(x), Y(y + 1), zf], [X(x), Y(y + 1), zb], [X(x), Y(y), zb]], u4, [-1, 0, 0]);
    if (!filled(x + 1, y)) quad([[X(x + 1), Y(y), zf], [X(x + 1), Y(y + 1), zf], [X(x + 1), Y(y + 1), zb], [X(x + 1), Y(y), zb]], u4, [1, 0, 0]);
    if (!filled(x, y - 1)) quad([[X(x), Y(y), zf], [X(x + 1), Y(y), zf], [X(x + 1), Y(y), zb], [X(x), Y(y), zb]], u4, [0, 1, 0]);
    if (!filled(x, y + 1)) quad([[X(x), Y(y + 1), zf], [X(x + 1), Y(y + 1), zf], [X(x + 1), Y(y + 1), zb], [X(x), Y(y + 1), zb]], u4, [0, -1, 0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.08 }));
  const root = new THREE.Group();
  root.add(mesh);
  return root;
}

export async function loadModel(spec) {
  if (spec && spec.kind === 'logo' && spec.src) return buildLogo(spec.src);
  if (spec && spec.kind === 'glb' && spec.src) {
    // Supporta .glb (texture incluse) e .gltf con .bin e texture esterne caricati nella stessa cartella
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    loader.setDRACOLoader(draco);
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(spec.src);
    const inner = gltf.scene;
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const k = 3.2 / Math.max(size.x, size.y, size.z || 1, 1e-6);
    inner.position.sub(center);                 // centra
    const holder = new THREE.Group();
    holder.add(inner);
    holder.scale.setScalar(k);                   // scala
    const root = new THREE.Group();
    root.add(holder);
    return root;
  }
  const name = (spec && spec.name) || 'banana';
  return (BUILTIN[name] || buildBanana)();
}

/* Illuminazione d'ambiente per i modelli .glb con materiali PBR (senza, i materiali metallici risultano neri) */
export function makeEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return tex;
}
