// Panneaux « attention » plantés à l'endroit exact où la langue va frapper : ils clignotent de plus en plus vite et passent de l'orange au rouge.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth } from './core.js'; import { point, sol } from './foret.js';
const ORANGE = [2.1, .52, 0], ROUGE = [2.2, .012, .004], UP = v3(0, 1, 0);
// triangle au bord sombre ; sens : 0 rien, 1 saute (flèche en haut), -1 glisse (flèche en bas)
function dessin(sens) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d'), tri = (e, col) => { g.fillStyle = g.strokeStyle = col; g.lineJoin = 'round'; g.lineWidth = 36 - e; g.beginPath(); g.moveTo(128, 34 + e); g.lineTo(230 - e * .86, 206 - e * .5); g.lineTo(26 + e * .86, 206 - e * .5); g.closePath(); g.fill(); g.stroke(); };
  tri(0, '#0a0a0a'); tri(13, '#ffffff'); tri(32, '#0a0a0a'); tri(37, '#ffffff'); g.fillStyle = '#0a0a0a'; g.beginPath(); g.moveTo(113, 88); g.lineTo(143, 88); g.lineTo(136, 156); g.lineTo(120, 156); g.fill(); g.beginPath(); g.arc(128, 180, 13, 0, 7); g.fill();
  if (sens) for (const k of [0, 1]) { const y = 258 + k * 50, d = sens > 0 ? -1 : 1; for (const [w, col] of [[40, '#0a0a0a'], [22, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(70, y - d * 20); g.lineTo(128, y + d * 20); g.lineTo(186, y - d * 20); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export class Panneaux {
  constructor(scene) {
    this.sc = scene; this.g = new THREE.Group(); scene.add(this.g); this.T = { 0: dessin(0), 1: dessin(1), '-1': dessin(-1) }; const geo = this.geo = new THREE.PlaneGeometry(4.4, 6.6), an = this.an = new THREE.RingGeometry(1.75, 2.35, 40).rotateX(-Math.PI / 2), di = this.di = new THREE.CircleGeometry(1.75, 32).rotateX(-Math.PI / 2), po = this.po = new THREE.CylinderGeometry(.10, .13, 3, 8), ba = this.ba = new THREE.CylinderGeometry(.24, .24, 1, 10).rotateZ(Math.PI / 2);
    const m = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, ...o }); this.pm = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: .9 });
    this.L = Array.from({ length: 7 }, () => { const g = new THREE.Group(), f = new THREE.Mesh(geo, m({ map: this.T[0] })), x = new THREE.Mesh(geo, m({ map: this.T[0], depthTest: false })), a = new THREE.Mesh(an, m()), d = new THREE.Mesh(di, m()), p = new THREE.Mesh(po, this.pm); x.renderOrder = 7; f.renderOrder = 8; a.renderOrder = d.renderOrder = 6; p.castShadow = true; g.add(f, x, a, d, p); g.visible = false; this.g.add(g); return { g, f, x, a, d, p }; });
    this.barre = new THREE.Mesh(ba, m({ side: THREE.DoubleSide })); this.barre.renderOrder = 6; this.barre.visible = false; this.g.add(this.barre); this.ph = 0; this.bip = false;
  }
  // A : attaque en cours ; frappe(i) : instant où le coup i touche le sol. Renvoie vrai à chaque nouvel éclair.
  tick(dt, A, frappe, cam) {
    const L = this.L; for (const q of L) q.g.visible = false; this.barre.visible = false; if (!A || A.ty === 3 || !A.T) { this.ph = 0; this.on = false; return false; }
    const u0 = clamp(A.t / Math.max(frappe(0), .1), 0, 1); this.ph += dt * lerp(2.6, 15, u0 ** 1.6); const on = this.ph % 1 < .55, neuf = on && !this.on; this.on = on; const bal = A.ty === 2, l = bal ? [-2, -1, 0, 1, 2].map(i => [A.T[0][0], A.T[0][1] + i * 14 * .46]) : A.T, sens = bal ? A.h ? -1 : 1 : 0;
    l.forEach(([s, x], i) => {
      const q = L[i], tf = frappe(bal ? 0 : i), r = tf - A.t; if (!q || r < 0) return; const u = clamp(A.t / Math.max(tf, .1), 0, 1), c = ORANGE.map((o, j) => lerp(o, ROUGE[j], smooth(.25, .8, u))), k = on ? 1 : .30, y = sol(s, x), po = smooth(0, .12, A.t) * (1 + .18 * Math.max(1 - A.t * 5, 0)) * (on ? 1.06 : 1);
      point(s, x, y, q.g.position); const a = Math.atan2(cam.position.x - q.g.position.x, cam.position.z - q.g.position.z), haut = bal ? 6.6 : 3.7; for (const o of [q.f, q.x]) { if (o.material.map !== this.T[sens]) o.material.map = this.T[sens]; o.position.set(0, haut, 0); o.rotation.y = a; o.scale.setScalar(po * (bal ? .8 : 1)); o.material.color.setRGB(c[0] * k, c[1] * k, c[2] * k); } q.x.material.opacity = .34;
      for (const [o, op] of [[q.a, 1], [q.d, on ? .42 : .14]]) { o.visible = !bal; o.position.y = .28; o.scale.setScalar(lerp(1.5, 1, u)); o.material.color.setRGB(c[0] * k, c[1] * k, c[2] * k); o.material.opacity = op; } q.p.visible = !bal; q.p.position.y = 1.4; q.g.visible = true;
      if (bal && !i) { const b = this.barre, D = 14, x0 = A.T[0][1], y0 = sol(s, x0 - 9), y1 = sol(s, x0 + 9); point(s, x0, Math.max(sol(s, x0), (y0 + y1) / 2) + (A.h ? 3 : .8), b.position); b.rotation.order = 'YXZ'; b.rotation.z = Math.atan2(y1 - y0, 18); b.rotation.y = Math.atan2(-(point(s, 1).z - point(s, 0).z), point(s, 1).x - point(s, 0).x); b.scale.set(D * 2, 1, 1); b.material.color.setRGB(c[0] * k, c[1] * k, c[2] * k); b.material.opacity = on ? .95 : .4; b.visible = true; }
    }); return neuf;
  }
  remove() { this.g.removeFromParent(); for (const o of [this.geo, this.an, this.di, this.po, this.ba, this.pm, ...Object.values(this.T)]) o.dispose(); for (const q of this.L) for (const n of 'fxad') q[n].material.dispose(); this.barre.material.dispose(); }
}
// traits d'air qui filent autour du joueur : leur longueur suit la vitesse
export class Vent {
  constructor(scene, n = 54) { this.n = n; this.o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: .20, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), n); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o); this.L = Array.from({ length: n }, () => ({ s: -1e4 })); this.m = new THREE.Matrix4(); }
  tick(dt, s, v, y0, x0 = 0, pente = 0) {
    const k = smooth(24, 58, v); this.o.visible = k > .02; if (!this.o.visible) return; this.o.material.opacity = .05 + .20 * k; const a = v3(), b = v3(), z = v3(), x = v3(), y = v3(); this.L.forEach((q, i) => {
      if (q.s < s - 8 || q.s > s + 120) { const w = Math.random() * 6.283, r = 4 + Math.random() * 13; q.s = s + 30 + Math.random() * 85; q.x = x0 + pente * (q.s - s) + (q.dx = Math.cos(w) * r); q.y = .8 + Math.abs(Math.sin(w)) * r * .8; q.w = .02 + Math.random() * .035; q.v = 6 + Math.random() * 16; } q.s -= q.v * dt;
      point(q.s, q.x, y0 + q.y, a); const l = v * (.05 + .09 * k); point(q.s + l, q.x + l * pente, y0 + q.y, b); z.subVectors(a, b).normalize(); y.set(-q.dx, 5 - q.y, 0).normalize(); x.crossVectors(UP, z).normalize(); y.crossVectors(z, x); if (Math.abs(q.dx) > q.y) { const t = x.clone(); x.copy(y); y.copy(t).negate(); } this.m.makeBasis(x.multiplyScalar(q.w), y, z.multiplyScalar(l)).setPosition(a.add(b).multiplyScalar(.5)); this.o.setMatrixAt(i, this.m);
    }); this.o.instanceMatrix.needsUpdate = true;
  }
  remove() { this.o.removeFromParent(); this.o.geometry.dispose(); this.o.material.dispose(); this.o.dispose(); }
}
