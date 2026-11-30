import * as THREE from 'three';

/* ====================================================================
   addClickForMore(model, options)

   Crea attorno al modello 3D due scritte "CLICK ME" rosso sangue, appoggiate su un cerchio invisibile
   (orizzontale, come un'aureola) che circonda il modello.

   - il diametro del cerchio è il 70% della dimensione maggiore del modello (options.sizeRatio)
   - la rotazione del cerchio è esattamente l'INVERSA di quella del modello, su ogni asse
   - funziona con qualunque Object3D (modelli procedurali o .glb)

   Restituisce { ring }: chi chiama lo aggiunge alla scena (accanto al modello, non dentro, perché non deve ruotare con lui).
   ==================================================================== */
export function addClickForMore(model, options = {}) {
  const {
    text = 'CLICK ME',
    color = '#b30000',        // rosso sangue pieno
    sizeRatio = 0.7,          // diametro del cerchio rispetto al modello
    arc = Math.PI * 0.72,     // ampiezza di ciascuna scritta sul cerchio
    aspect = 6,               // larghezza / altezza della scritta
  } = options;

  // dimensioni del modello "a riposo"
  const saved = { p: model.position.clone(), q: model.quaternion.clone(), s: model.scale.clone() };
  model.quaternion.identity(); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.copy(saved.p); model.quaternion.copy(saved.q); model.scale.copy(saved.s); model.updateMatrixWorld(true);
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const radius = (Math.max(size.x, size.y, size.z) * sizeRatio) / 2;
  const height = (radius * arc) / aspect;

  const ring = new THREE.Group();
  ring.position.copy(center);
  const texture = makeTextTexture(text, color, aspect);
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, side: THREE.FrontSide, toneMapped: false,
    depthTest: false, depthWrite: false,                                   // la scritta si legge sempre, anche davanti al modello
  });
  for (let k = 0; k < 2; k++) {                                            // due scritte, una di fronte all'altra
    const start = k * Math.PI - arc / 2;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 64, 1, true, start, arc), material);
    seg.renderOrder = 5;
    ring.add(seg);
  }
  // rotazione = inverso della rotazione del modello (si aggiorna a ogni disegno, quindi segue anche transizioni e Reset)
  const base = ring.updateMatrixWorld.bind(ring);
  ring.updateMatrixWorld = function (force) {
    this.quaternion.copy(model.quaternion).invert();
    base(force);
  };
  return { ring, radius };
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

