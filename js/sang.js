// Sang jaune des insectes : gouttes qui giclent, retombent et s'écrasent en taches sur le décor.
import * as THREE from 'three';
import { v3, rnd, R } from './core.js';
const Z = v3(0, 0, 1), Y = v3(0, 1, 0), HID = new THREE.Matrix4().makeScale(0, 0, 0), ND = 220, NT = 70;
// deux taches dessinées ici : un cœur irrégulier, des bras et des gouttelettes autour ; le relief bombe les bords
function tache(seed) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let s = seed; const r = (a = 1, b) => { s = (s * 16807) % 2147483647; const u = s / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = '#fff'; x.translate(N / 2, N / 2); const disc = (a, d, q, k = 1) => { x.save(); x.rotate(a); x.translate(d, 0); x.scale(k, 1); x.beginPath(); x.arc(0, 0, q, 0, 7); x.fill(); x.restore(); };
  for (let i = 0; i < 16; i++) disc(r(6.28), r(20), r(18, 34)); for (let i = 0; i < 15; i++) { const a = r(6.28), l = r(42, 104); x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, -r(5, 11)); x.quadraticCurveTo(l * .6, -2, l, -1.5); x.lineTo(l, 1.5); x.quadraticCurveTo(l * .6, 2, 0, r(5, 11)); x.fill(); x.restore(); disc(a, l, r(3, 8), 1.4); } for (let i = 0; i < 34; i++) disc(r(6.28), r(50, 118), r(1.2, 5), r(1, 1.8));
  // hauteur floutée : elle donne le contour net et le bombé
  const im = x.getImageData(0, 0, N, N).data, A = new Float32Array(N * N), B = new Float32Array(N * N); for (let i = 0; i < N * N; i++) A[i] = im[i * 4] / 255; for (let p = 0; p < 3; p++) for (const d of [1, N]) { for (let i = 0; i < N * N; i++) { let q = 0; for (let k = -2; k <= 2; k++) q += A[(i + k * d + N * N) % (N * N)]; B[i] = q / 5; } A.set(B); }
  const col = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let u = 0; u < N; u++) { const i = y * N + u, h = q => Math.min(1, Math.max(0, A[(q + N * N) % (N * N)] * 1.5 - .35)), a = h(i), dx = (h(i - 1) - h(i + 1)) * 2.6, dy = (h(i - N) - h(i + N)) * 2.6, l = Math.hypot(dx, dy, 1); col.set([255, 255 - 40 * (1 - a), 255, Math.min(1, a * 5) * 255], i * 4); nor.set([(dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], i * 4); }
  const T = (d, g) => { const t = new THREE.DataTexture(d, N, N); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; if (g) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }; return { map: T(col, true), normalMap: T(nor) };
}
export class Sang {
  constructor(scene) {
    this.g = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffb400, roughness: .08, envMapIntensity: 1.4 }), ND); this.d = Array.from({ length: ND }, () => ({ on: false })); this.i = 0;
    this.t = [7, 4242].map(s => { const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ ...tache(s), color: 0xffaa00, roughness: .10, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, envMapIntensity: 1.2 }), NT); o.renderOrder = 1; o.receiveShadow = true; return { o, l: Array.from({ length: NT }, () => null), i: 0 }; });
    for (const o of [this.g, ...this.t.map(q => q.o)]) { o.frustumCulled = false; for (let i = 0; i < o.instanceMatrix.count; i++) o.setMatrixAt(i, HID); scene.add(o); }
    this.vif = 0;
  }
  clear() { this.d.forEach((q, i) => { q.on = false; this.g.setMatrixAt(i, HID); }); this.g.instanceMatrix.needsUpdate = true; for (const t of this.t) { t.l.fill(null); for (let i = 0; i < NT; i++) t.o.setMatrixAt(i, HID); t.o.instanceMatrix.needsUpdate = true; } }
  // n gouttes de taille s, lancées autour de la direction d
  gicle(p, d, n, s, v = 5, ouvert = .8) { for (let i = 0; i < n; i++) { const q = this.d[this.i]; this.i = (this.i + 1) % ND; const u = v3(rnd(-1, 1), rnd(-.4, 1.2), rnd(-1, 1)).multiplyScalar(ouvert).add(d).normalize().multiplyScalar(v * rnd(.35, 1.25)); Object.assign(q, { on: true, p: p.clone(), v: u, s: s * rnd(.45, 1.25) * (i % 5 ? 1 : 1.5), t: 0 }); } }
  flaque(p, n, s) { const t = this.t[rnd() < .5 ? 0 : 1]; t.l[t.i] = { p: p.clone().addScaledVector(n, .006 + rnd(.006)), q: new THREE.Quaternion().setFromUnitVectors(Z, n).multiply(new THREE.Quaternion().setFromAxisAngle(Z, rnd(6.28))), s, k: 0 }; t.i = (t.i + 1) % NT; }
  // tache sous un point, si le sol n'est pas loin
  sous(p, W, s) { const h = W.ray(p.clone().add(v3(0, .2, 0)), v3(0, -1, 0), 4); if (h && h.surf !== 'eau') this.flaque(h.p, h.n, s); }
  tick(dt, W) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), u = v3(); let any = false;
    this.d.forEach((o, i) => {
      if (!o.on) return; any = true; o.t += dt; o.v.y -= R.GRAVITY * .8 * dt; const l = o.v.length(), s = l * dt; u.copy(o.v).divideScalar(l || 1); const h = W.ray(o.p, u, s + .02);
      if (h || o.t > 3) { o.on = false; this.g.setMatrixAt(i, HID); if (h && h.surf !== 'eau' && o.s > .02) this.flaque(h.p, h.n, o.s * rnd(5, 9)); return; }
      o.p.addScaledVector(o.v, dt); const e = Math.min(1 + l * .16, 2.6); this.g.setMatrixAt(i, m.compose(o.p, q.setFromUnitVectors(Z, u), v3(o.s / Math.sqrt(e), o.s / Math.sqrt(e), o.s * e)));
    });
    this.g.visible = any; if (any) this.g.instanceMatrix.needsUpdate = true;
    for (const t of this.t) { let ch = false; t.l.forEach((o, i) => { if (!o || o.k >= 1) return; ch = true; o.k = Math.min(1, o.k + dt * 4.5); const z = o.s * (.35 + .65 * (1 - (1 - o.k) ** 3)); t.o.setMatrixAt(i, m.compose(o.p, o.q, v3(z, z, z))); }); if (ch) t.o.instanceMatrix.needsUpdate = true; }
  }
}
