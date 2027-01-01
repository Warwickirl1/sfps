// Surface visible du décor : là où l'on marche n'est pas toujours là où l'on voit (jusqu'à 0,3 u d'écart sur les touches d'un clavier, une nappe, de la purée).
// Les objets proches sont rangés en cases, un petit peu à chaque image ; ensuite une question ne regarde que quelques triangles.
import * as THREE from 'three';
const CA = .7, GROS = 60, LOIN = 26, a = new THREE.Vector3(), B3 = new THREE.Box3(), f = Math.floor, cle = (x, y, z) => Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
// range les triangles d'un objet ; s'interrompt souvent pour ne jamais retenir l'image
function* range(o) {
  const g = o.geometry, p = g.attributes.position, I = g.index, n = I ? I.count : p.count, nt = n / 3 | 0, P = new Float32Array(p.count * 3), T = new Uint32Array(n), gros = []; o.updateWorldMatrix(true, false); const M = o.matrixWorld.clone();
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, i * 3); if (!(i & 2047)) yield; } for (let i = 0; i < n; i++) T[i] = (I ? I.getX(i) : i) * 3; yield;
  let mk = 64; while (mk < nt) mk *= 2; mk--; const D = new Uint32Array(mk + 2), G = new Uint8Array(nt); let L = null;
  // deux passages : compter, puis ranger
  for (let pas = 0; pas < 2; pas++) {
    for (let q = 0; q < nt; q++) {
      if (!(q & 1023)) yield; if (G[q]) continue; const i = q * 3, A = T[i], B = T[i + 1], C = T[i + 2], ax = P[A], bx = P[B], cx = P[C], ay = P[A + 1], by = P[B + 1], cy = P[C + 1], az = P[A + 2], bz = P[B + 2], cz = P[C + 2];
      const x0 = f(Math.min(ax, bx, cx) / CA), x1 = f(Math.max(ax, bx, cx) / CA), y0 = f(Math.min(ay, by, cy) / CA), y1 = f(Math.max(ay, by, cy) / CA), z0 = f(Math.min(az, bz, cz) / CA), z1 = f(Math.max(az, bz, cz) / CA);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > GROS) { G[q] = 1; gros.push(i); continue; }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const k = cle(x, y, z) & mk; if (pas) L[--D[k]] = i; else D[k]++; }
    }
    if (!pas) { let s = 0; for (let k = 0; k <= mk; k++) { s += D[k]; D[k] = s; } D[mk + 1] = s; L = new Uint32Array(s); }
  }
  return { P, T, D, L, mk, gros };
}
export class Relief {
  constructor() { this.R = new WeakMap(); this.L = []; this.W = this.k = null; this.u = []; this.en = null; this.c = new THREE.Vector3(); }
  // objets visibles et pleins ; la liste est relue quand une carte charge ou retire un morceau
  liste(W) {
    const k = (W.group?.children.length || 0) + (W.sect?.map(s => s.g ? 1 : 0).join('') || ''); if (W === this.W && k === this.k) return; if (W !== this.W) { this.en = null; this.u.length = 0; } this.W = W; this.k = k; this.L = [];
    for (const o of W.surfs?.() || []) { if (!o.visible || !o.geometry.attributes.position) continue; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.updateWorldMatrix(true, false); this.L.push({ o, b: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) }); } this.tri = true;
  }
  // un peu de rangement à chaque image, du plus proche au plus loin de c ; ce qu'une tache attend passe d'abord
  tick(W, c) {
    this.liste(W); if (this.tri || c.distanceToSquared(this.c) > 25) { this.tri = false; this.c.copy(c); this.F = this.L.filter(q => !this.R.has(q.o) && (q.k = q.b.distanceToPoint(c)) < LOIN).sort((x, y) => y.k - x.k); }
    const fin = performance.now() + (this.u.length ? 2 : .6); do {
      if (!this.en) { let o = this.u.pop(); while (!o && this.F.length) { const q = this.F.pop(); if (!this.R.has(q.o)) o = q.o; } if (!o) return; if (this.R.has(o)) continue; this.en = { o, g: range(o) }; }
      const r = this.en.g.next(); if (r.done) { this.R.set(this.en.o, r.value); this.en = null; }
    } while (performance.now() < fin);
  }
  // objets rangés qui touchent une boule ; manque passe à vrai s'il en reste à ranger
  pres(W, c, r) { this.liste(W); this.manque = false; B3.min.copy(c).addScalar(-r); B3.max.copy(c).addScalar(r); const S = []; for (const q of this.L) if (q.b.intersectsBox(B3)) { const g = this.R.get(q.o); if (g) S.push(g); else { this.manque = true; if (this.en?.o !== q.o && !this.u.includes(q.o)) this.u.push(q.o); } } return S; }
  // hauteur, le long de n, de la surface la plus haute entre p - bas et p + haut ; null s'il n'y en a pas
  haut(S, p, n, bas = .2, haut = .32) {
    const e = (u, s) => f((u + s) / CA), x = n.x, y = n.y, z = n.z, px = p.x, py = p.y, pz = p.z; let m = -1e9;
    const ax = e(px, Math.min(-bas * x, haut * x)), bx = e(px, Math.max(-bas * x, haut * x)), ay = e(py, Math.min(-bas * y, haut * y)), by = e(py, Math.max(-bas * y, haut * y)), az = e(pz, Math.min(-bas * z, haut * z)), bz = e(pz, Math.max(-bas * z, haut * z));
    for (const { P, T, D, L, mk, gros } of S) {
      const voir = (L, d0, d1) => { for (let r = d0; r < d1; r++) {
        const i = L[r], A = T[i], B = T[i + 1], C = T[i + 2], ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, d = nx * x + ny * y + nz * z, N = nx * nx + ny * ny + nz * nz; if (d * d <= .06 * N) continue;
        const wx = P[A] - px, wy = P[A + 1] - py, wz = P[A + 2] - pz, h = (nx * wx + ny * wy + nz * wz) / d; if (h < -bas || h > haut || h <= m) continue;
        // le point d'impact est-il dans le triangle ?
        const qx = x * h - wx, qy = y * h - wy, qz = z * h - wz, s = ((qy * vz - qz * vy) * nx + (qz * vx - qx * vz) * ny + (qx * vy - qy * vx) * nz) / N, t = ((uy * qz - uz * qy) * nx + (uz * qx - ux * qz) * ny + (ux * qy - uy * qx) * nz) / N; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0001) m = h; } };
      if (gros.length) voir(gros, 0, gros.length); for (let i = ax; i <= bx; i++) for (let j = ay; j <= by; j++) for (let k = az; k <= bz; k++) { const q = cle(i, j, k) & mk; voir(L, D[q], D[q + 1]); }
    }
    return m > -1e8 ? m : null;
  }
}
