// Les deux cordes qui tiennent la fourmi : une corde tressée dans chaque poing, accrochée de chaque côté de sa tête.
import * as THREE from 'three';
import { v3, clamp, lerp, damp, rad } from './core.js';
const N = 26, K = 8, X = v3(1, 0, 0), Y = v3(0, 1, 0);
let mat = null;
// brins tressés : dessin de couleur et de relief, répété le long de la corde
function matiere() {
  if (mat) return mat; const W = 64, H = 64, im = (f, srgb) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = ((x + y) / 32) % 1, fil = Math.sin((x * 3 - y * 2) * .55) * .5 + .5, h = Math.sqrt(Math.max(1 - (u * 2 - 1) ** 2, 0)); const [r, v, b] = f(h, fil, u); d.data.set([r, v, b, 255], (y * W + x) * 4); } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const map = im((h, f) => { const k = (.30 + .70 * h) * (.80 + .20 * f); return [214 * k, 178 * k, 122 * k]; }, true), rel = im((h, f, u) => { const p = (u * 2 - 1) * .85; return [128 + 90 * p + 18 * (f - .5), 128 + 90 * p, 215]; });
  return mat = new THREE.MeshStandardMaterial({ map, normalMap: rel, roughness: .92, metalness: 0 });
}
export class Corde {
  constructor(scene, r = .012, pas = .09) {
    this.r = r; this.pas = pas; const n = (N + 1) * (K + 1), g = this.g = new THREE.BufferGeometry(), I = []; for (const [k, m] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * m), m));
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const o = i * (K + 1) + j; I.push(o, o + K + 1, o + 1, o + 1, o + K + 1, o + K + 2); } g.setIndex(I); this.o = new THREE.Mesh(g, matiere()); this.o.frustumCulled = false; this.o.castShadow = this.o.receiveShadow = true; scene.add(this.o); this.P = Array.from({ length: N + 1 }, () => v3());
  }
  // de a (la main) à b (la fourmi) ; creux : la corde pend, onde : elle claque
  tend(a, b, creux, onde = 0, t = 0) {
    const P = this.P, d = v3().subVectors(b, a), L = d.length() || 1, l = v3().crossVectors(d, Y).normalize(); for (let i = 0; i <= N; i++) { const u = i / N, e = 4 * u * (1 - u); P[i].copy(a).addScaledVector(d, u); P[i].y -= creux * e; P[i].addScaledVector(l, onde * e * Math.sin(u * 9 - t * 34)); P[i].y += onde * e * .8 * Math.sin(u * 11 - t * 41); } this.dessine(L);
  }
  dessine(L) {
    const P = this.P, at = this.g.attributes, t = v3(), x = v3(), y = v3(); for (let i = 0; i <= N; i++) { t.subVectors(P[Math.min(i + 1, N)], P[Math.max(i - 1, 0)]).normalize(); x.crossVectors(t, Math.abs(t.y) > .95 ? X : Y).normalize(); y.crossVectors(x, t); for (let j = 0; j <= K; j++) { const a = j / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = i * (K + 1) + j, nx = x.x * c + y.x * s, ny = x.y * c + y.y * s, nz = x.z * c + y.z * s; at.position.setXYZ(o, P[i].x + nx * this.r, P[i].y + ny * this.r, P[i].z + nz * this.r); at.normal.setXYZ(o, nx, ny, nz); at.uv.setXY(o, j / K * 2, i / N * L / this.pas); } }
    at.position.needsUpdate = at.normal.needsUpdate = at.uv.needsUpdate = true;
  }
  remove() { this.o.removeFromParent(); this.g.dispose(); }
}
// attache sur la tête de la fourmi, dans le repère de son corps
export const attache = (b, s, o = v3()) => o.set(s * .122, .092, -.42).applyMatrix4(b.mb);
export const desarme = r => { for (const s of r.sets) s.body.visible = s.mag.visible = s.bolt.visible = false; r.glass.visible = r.vi.visible = false; for (const q of r.fl) q.visible = false; };
// vue à la première personne : deux poings fermés sur les cordes
export class Mains {
  constructor(V) {
    this.V = V; const r = V.rig; this.p0 = r.hr.position.clone(); this.w0 = r.wr.clone().sub(this.p0); r.hl.visible = false; const h = r.hr; this.g = [-1, 1].map(s => { const g = new THREE.Group(), c = h.clone(true); c.position.set(0, 0, 0); g.add(c); g.scale.x = s; V.scene.add(g); return g; }); h.visible = false;
    this.c = [0, 1].map(() => new Corde(V.scene, .0115, .07)); this.q = [0, 1].map(() => new Corde(V.scene, .0115, .07)); this.x = this.y = this.z = this.t = 0; this.cl = 0;
  }
  montre(v) { for (const o of [...this.g, ...this.V.arms]) o.visible = v; for (const c of [...this.c, ...this.q]) c.o.visible = v; }
  // o : { tour, saut, glisse, elan, pas, choc } ; cam : caméra du monde ; b : la fourmi
  pose(dt, o, cam, vcam, b) {
    desarme(this.V.rig); this.t += dt; const k = Math.tan(rad(vcam.fov / 2)) / Math.tan(rad(cam.fov / 2)), T = [-1, 1].map(s => { const p = cam.worldToLocal(attache(b, s)); p.x *= k; p.y *= k; return p; }); if (T[0].z > -.35 || !o.vu) { this.montre(false); return; } this.montre(true);
    this.x = lerp(this.x, o.tour, damp(9, dt)); this.y = lerp(this.y, o.glisse ? -1 : o.saut ? 1 : 0, damp(10, dt)); this.z = lerp(this.z, o.elan, damp(7, dt)); this.cl = Math.max(this.cl - dt * 1.6, o.choc, o.elan * .35);
    [-1, 1].forEach((s, i) => {
      const tire = clamp(this.x * s, -1, 1), f = this.t * 27 * (1 + .2 * i), b1 = Math.sin(o.pas * 12.57 + i * .7) * .011, P = v3(s * .165 + this.x * .035, -.185 + b1 + .045 * this.y + .010 * tire + .012 * this.z * Math.sin(f), -.43 + .075 * Math.max(tire, 0) - .05 * Math.max(-tire, 0) - .055 * this.z + .02 * Math.sin(f * .5 + i) * this.z + .03 * Math.max(this.y, 0)); P.y += this.V.dip * .8;
      const g = this.g[i]; g.position.copy(P); g.rotation.set(-.34 + .16 * this.y - .10 * this.z, s * (.28 + .10 * tire), s * -.10 + this.x * .10, 'YXZ');; g.updateMatrixWorld(true); const w = this.w0.clone().applyMatrix4(g.matrixWorld); this.V.arm(i, w, v3(s * .30, -.47, .02));
      const m = v3(.004, .012, -.012).applyMatrix4(g.matrixWorld), a = m.clone().add(v3(0, .008, -.02)), L = a.distanceTo(T[i]); this.c[i].tend(a, T[i], L * (.055 + .05 * Math.max(-tire, 0) - .035 * Math.max(tire, 0)), .012 * this.cl + .003, this.t + i);
      const q = this.q[i], bal = Math.sin(o.pas * 12.57 + i * 2) * .014; for (let j = 0; j <= N; j++) { const u = j / N; q.P[j].copy(m).add(v3(s * .035 * Math.sin(u * 3.1) + bal * u * u, .030 * Math.sin(u * 5) - .15 * u * u - .01 * u, .045 * u)); } q.dessine(.18);
    });
  }
  remove() { for (const c of [...this.c, ...this.q]) c.remove(); }
}
