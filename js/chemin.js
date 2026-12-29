// Flèches lumineuses qui coulent dans les vaisseaux jusqu'au but : la souche mère, puis l'aiguille.
import * as THREE from 'three';
import { v3, clamp, smooth } from './core.js'; import { champ, trajet, garde, voit, T } from './veines.js';
const N = 16, PAS = 6.5, M4 = new THREE.Matrix4(), A = v3(), B = v3(), S = v3(), Q = new THREE.Quaternion(), D = v3();
export class Chemin {
  constructor(scene) {
    const s = new THREE.Shape(); [[0, 1.5], [1.35, -.1], [1.35, -1.1], [0, .5], [-1.35, -1.1], [-1.35, -.1]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const g = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 1 }).translate(0, 0, -.11).rotateX(Math.PI / 2 - .8); g.setAttribute('aO', this.a = new THREE.InstancedBufferAttribute(new Float32Array(N), 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'attribute float aO; varying float vO; varying vec3 vN; void main() { vO = aO; vN = normalize(mat3(modelViewMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; varying float vO; varying vec3 vN; void main() { gl_FragColor = vec4(c * (.65 + .6 * abs(vN.z)), vO); }' });
    this.o = new THREE.InstancedMesh(g, this.m, N); this.o.frustumCulled = false; this.o.renderOrder = 6; this.o.count = 0; scene.add(this.o); this.k = 0;
  }
  // but : un point ; null éteint les flèches
  vise(but, coul) { if (this.but === but) return; this.but = but; this.P = null; if (but) { this.D = champ(but, null, true); this.m.uniforms.c.value.setRGB(...coul); } }
  trace(p) { const L = trajet(p, this.D); if (!L.length) { this.P = null; return; } L[0] = p; L.push(this.but);
    // on coupe au plus droit entre les cases qui se voient, puis on arrondit
    let R = [p.clone()]; for (let i = 0; i < L.length - 1;) { let j = Math.min(i + 12, L.length - 1); while (j > i + 1 && !voit(L[i], L[j])) j--; const n = Math.max(1, Math.round(L[i].distanceTo(L[j]) / 5)); for (let k = 1; k <= n; k++) R.push(L[i].clone().lerp(L[j], k / n)); i = j; }
    for (let e = 0; e < 5; e++) R = R.map((q, i) => i && i < R.length - 1 ? q.clone().multiplyScalar(2).add(R[i - 1]).add(R[i + 1]).multiplyScalar(.25) : q); for (const q of R) garde(q, 3); this.P = R; const l = this.l = new Float32Array(R.length); for (let i = R.length - 2; i >= 0; i--) l[i] = l[i + 1] + R[i].distanceTo(R[i + 1]); this.i = 0; }
  tick(dt, p, voir) {
    this.k = clamp(this.k + (this.but && voir ? dt : -dt) * 2.5, 0, 1); if (!this.but || !this.k) { this.o.count = 0; return; }
    if (!this.P || (this.t = (this.t || 0) - dt) < 0) { this.t = .3; if (this.P) { let m = 1e9; for (let i = Math.max(this.i - 6, 0); i < Math.min(this.i + 14, this.P.length); i++) { const d = this.P[i].distanceTo(p); if (d < m) { m = d; this.i = i; } } if (m > 9) this.trace(p); } else this.trace(p); if (!this.P) { this.o.count = 0; return; } }
    // rangées par distance restante : elles avancent sans jamais sauter quand on bouge
    const l = this.l, dep = l[this.i] - 9, ph = T.value * 11 % PAS; let n = 0, i = this.i; for (let k = 0; k < N; k++) { const r = Math.floor((dep + ph) / PAS) * PAS - ph - k * PAS; if (r < 5) break; while (i < l.length - 2 && l[i + 1] > r) i++; A.copy(this.P[i]).lerp(this.P[i + 1], clamp((l[i] - r) / (l[i] - l[i + 1] || 1), 0, 1)); D.subVectors(this.P[Math.min(i + 2, l.length - 1)], this.P[Math.max(i - 1, 0)]).normalize(); A.y -= 2.6; M4.lookAt(D, B.set(0, 0, 0), S.set(0, 1, 0)); Q.setFromRotationMatrix(M4); const e = l[this.i] - r; this.a.setX(n, this.k * .85 * smooth(11, 20, e) * (1 - smooth(70, 104, e))); M4.compose(A, Q, S.setScalar(1.05)); this.o.setMatrixAt(n++, M4); }
    this.o.count = n; this.a.needsUpdate = this.o.instanceMatrix.needsUpdate = true;
  }
  remove() { this.o.removeFromParent(); this.o.geometry.dispose(); this.m.dispose(); this.o.dispose(); }
}
