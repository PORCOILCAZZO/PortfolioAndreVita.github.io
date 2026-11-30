import * as THREE from 'three';

/* ====================================================================
   addClickForMore(model, options)

   Crea attorno al modello 3D due scritte "CLICK ME" rosso #ff0000, appoggiate su un cerchio invisibile
   (orizzontale, come un'aureola) che circonda il modello.

   - il cerchio ha raggio fisso e il modello si ridimensiona per restare dentro (la scritta ha sempre la stessa dimensione)
   - la rotazione del cerchio è esattamente l'INVERSA di quella del modello, su ogni asse
   - funziona con qualunque Object3D (modelli procedurali o .glb)

   Restituisce { ring }: chi chiama lo aggiunge alla scena (accanto al modello, non dentro, perché non deve ruotare con lui).
   ==================================================================== */
export function addClickForMore(model, options = {}) {
  const {
    text = 'CLICK ME',
    color = '#ff0000',        // rosso
        arc = Math.PI * 0.62,     // ampiezza di ciascuna scritta sul cerchio
    aspect = 6,               // larghezza / altezza della scritta
    margin = 1.12,            // il modello occupa 1/margin del raggio del cerchio
  } = options;

  // Il cerchio ha SEMPRE lo stesso raggio (e quindi le scritte hanno sempre la stessa dimensione): è il modello che si ridimensiona
  // per restare inscritto nel cerchio, calcolando la distanza massima dei suoi punti dal perno attorno a cui ruota.
  const saved = { q: model.quaternion.clone() };
  model.quaternion.identity(); model.updateMatrixWorld(true);
  const pivot = model.getWorldPosition(new THREE.Vector3());
  let maxDist = 0; const v = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); maxDist = Math.max(maxDist, v.distanceTo(pivot)); }
  });
  model.quaternion.copy(saved.q); model.updateMatrixWorld(true);
  if (maxDist <= 0) return null;
  const origScale = model.scale.clone();
  const k0 = 1 / (margin * maxDist);                              // scala (uniforme) che fa stare il modello nel cerchio di raggio 1
  const center = pivot.clone();
  const radius = 1;                                               // il cerchio si costruisce con raggio 1 e poi si scala con fit()
  const height = (radius * arc) / aspect;
  const thick = height * 0.07;                                    // spessore molto leggero, visibile di lato

  // maschera delle lettere (dal testo disegnato su canvas)
  const src = makeTextTexture(text, '#ffffff', aspect).image;
  const W = 640, H = Math.max(8, Math.round(W / aspect));
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H;
  const mx = mc.getContext('2d', { willReadFrequently: true }); mx.drawImage(src, 0, 0, W, H);
  const md = mx.getImageData(0, 0, W, H).data;
  const filled = (x, y) => x >= 0 && y >= 0 && x < W && y < H && md[(y * W + x) * 4 + 3] >= 128;

  const col = new THREE.Color(color), side = col.clone().multiplyScalar(0.55);
  const pos = [], nor = [], colr = [], idx = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  function quad(p, n, c) {
    A.fromArray(p[0]); B.fromArray(p[1]); C.fromArray(p[2]);
    const flip = B.sub(A).cross(C.sub(A)).dot(N.set(n[0], n[1], n[2])) < 0;
    const o = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(...n); colr.push(c.r, c.g, c.b); }
    if (!flip) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  const unit = height / H;
  const ang = (x) => -arc / 2 + (x / W) * arc;                    // angolo della colonna x
  const P = (x, y, r) => { const t = ang(x); return [r * Math.sin(t), (H / 2 - y) * unit, r * Math.cos(t)]; };
  const ro = radius + thick / 2, ri = radius - thick / 2;
  const nOut = (x0, x1) => { const t = (ang(x0) + ang(x1)) / 2; return [Math.sin(t), 0, Math.cos(t)]; };
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (!filled(x, y)) { x++; continue; }
      let x1 = x; while (filled(x1, y)) x1++;
      const n = nOut(x, x1), m = [-n[0], 0, -n[2]];
      quad([P(x, y + 1, ro), P(x1, y + 1, ro), P(x1, y, ro), P(x, y, ro)], n, col);          // faccia esterna (leggibile da fuori)
      quad([P(x, y + 1, ri), P(x1, y + 1, ri), P(x1, y, ri), P(x, y, ri)], m, side);        // faccia interna
      // bordi sopra e sotto del tratto continuo
      for (let xx = x; xx < x1; xx++) {
        if (!filled(xx, y - 1)) quad([P(xx, y, ro), P(xx + 1, y, ro), P(xx + 1, y, ri), P(xx, y, ri)], [0, 1, 0], side);
        if (!filled(xx, y + 1)) quad([P(xx, y + 1, ro), P(xx + 1, y + 1, ro), P(xx + 1, y + 1, ri), P(xx, y + 1, ri)], [0, -1, 0], side);
      }
      // bordi a sinistra e a destra
      quad([P(x, y, ro), P(x, y + 1, ro), P(x, y + 1, ri), P(x, y, ri)], [-Math.cos(ang(x)), 0, Math.sin(ang(x))], side);
      quad([P(x1, y, ro), P(x1, y + 1, ro), P(x1, y + 1, ri), P(x1, y, ri)], [Math.cos(ang(x1)), 0, -Math.sin(ang(x1))], side);
      x = x1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setIndex(idx);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthWrite: false });   // il modello la copre quando la scritta passa dietro
  const ring = new THREE.Group();
  ring.position.copy(center);
  for (let k = 0; k < 2; k++) {                                   // due scritte, una di fronte all'altra
    const m = new THREE.Mesh(geo, material);
    m.rotation.y = k * Math.PI;
    m.renderOrder = 5;
    ring.add(m);
  }
  // rotazione = inverso della rotazione del modello (si aggiorna a ogni disegno, quindi segue anche transizioni e Reset)
  const base = ring.updateMatrixWorld.bind(ring);
  ring.updateMatrixWorld = function (force) {
    this.quaternion.copy(model.quaternion).invert();
    base(force);
  };
  // fit(R): imposta il raggio del cerchio (e quindi la dimensione delle scritte) e ridimensiona il modello in modo UNIFORME (stessi fattori su x, y, z)
  function fit(R) {
    ring.scale.setScalar(R);
    model.scale.copy(origScale).multiplyScalar(R * k0);
    model.updateMatrixWorld(true);
  }
  fit(1);
  return { ring, radius, fit };
}

/* ---------- utilità ---------- */

function makeTextTexture(text, color, aspect) {
  const W = 1024, H = Math.round(W / aspect);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const family = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  let px = H * 0.78;
  ctx.font = `700 ${px}px ${family}`;
  const maxW = W * 0.92;
  const m = ctx.measureText(text).width;
  if (m > maxW) px *= maxW / m;
  ctx.font = `700 ${px}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + px * 0.04);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

