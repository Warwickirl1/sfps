// L'oxygène de la mission « Dans le sang » : des globules rouges portent des bulles, qu'on crève d'une balle pour respirer. Chaque joueur a les siennes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { v3, clamp, rnd } from './core.js'; import { T, voit } from './veines.js';
const M4 = new THREE.Matrix4(), S = v3(), D = v3(), RB = 1.75;   // RB : rayon qui compte pour le tir, plus large que la bulle
export class Bulles {
  constructor(scene, glo, n = 14) {
    this.glo = glo; this.B = Array.from({ length: n }, (_, i) => ({ g: null, t: i * .12, s: 0, p: v3(), ph: Math.random() }));
    const g = mergeGeometries([[0, 0, 0, 1.15, 4], [.98, -.42, .42, .5, 3], [-.55, -.38, -.92, .42, 3], [-.62, -.5, .8, .28, 2]].map(q => new THREE.IcosahedronGeometry(q[3], q[4]).translate(q[0], q[1], q[2]))); g.setAttribute('aB', this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: T, uM: { value: 0 } }, vertexShader: 'attribute vec2 aB; uniform float uT; varying vec3 vN, vP; varying float vB; void main() { vec3 q = position * (1. + .035 * sin(uT * 3.4 + aB.x * 40. + position.y * 3.) + .025 * sin(uT * 5.1 + position.x * 4. + aB.x * 17.)); mat4 k = modelViewMatrix * instanceMatrix; vec4 p = k * vec4(q, 1.); vN = normalize(mat3(k) * normal); vP = p.xyz; vB = aB.x; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uT, uM; varying vec3 vN, vP; varying float vB; void main() { vec3 n = normalize(vN), v = normalize(-vP); float c = abs(dot(n, v)), f = pow(1. - c, 2.6); vec3 r = reflect(-v, n); float s = pow(max(dot(r, normalize(vec3(.35, .8, .45))), 0.), 60.), s2 = pow(max(dot(r, normalize(vec3(-.5, -.6, .5))), 0.), 24.); vec3 ir = .5 + .5 * cos(6.2832 * (vec3(0., .33, .62) + c * 1.3 + vB + uT * .05)); float b = 1. + uM * (.55 + .45 * sin(uT * 7. + vB * 6.)); vec3 q = mix(vec3(.30, .72, 1.05), vec3(.75, 1.25, 1.45), f) * (.20 + 1.35 * f) + ir * f * .28; gl_FragColor = vec4(q * b + vec3(4.) * s + vec3(.7, 1.1, 1.3) * s2, clamp(.20 + .80 * f + s + .5 * s2 + uM * .12, 0., 1.)); }' });
    this.o = new THREE.InstancedMesh(g, this.m, n); this.o.frustumCulled = false; this.o.count = n; this.o.renderOrder = 3; scene.add(this.o); this.pr = null;
  }
  // un globule proche et visible ; quand l'air manque, plutôt devant le joueur
  choix(c, av, manque) { const L = this.glo.L, n = this.glo.N; for (let i = 0; i < 14; i++) { const g = L[Math.random() * n | 0]; if (g.k < 1 || g.bu) continue; D.subVectors(g.p, c); const l = D.length(); if (l < 13 || l > (manque ? 44 : 62) || D.dot(av) < l * (manque ? .25 : -.35) || !voit(c, g.p)) continue; return g; } return null; }
  lache(b, t) { if (b.g) b.g.bu = false; b.g = null; b.t = t; b.s = 0; }
  tick(dt, c, av, ox) {
    const manque = ox < .4; this.m.uniforms.uM.value = clamp((.45 - ox) / .3, 0, 1); this.pr = null; let m = 1e9; this.B.forEach((b, i) => {
      if (!b.g) { b.t -= dt * (manque ? 2 : 1); if (b.t <= 0) { b.t = .25; const g = this.choix(c, av, manque); if (g) { b.g = g; g.bu = true; b.s = 0; } } }
      else { const g = b.g, l = g.p.distanceTo(c); b.s = Math.min(b.s + dt * 1.8, 1); b.p.copy(S.set(0, 1.45, 0).multiplyScalar(g.s).applyQuaternion(g.q)).add(g.p); if (l > 85 || g.k < .5) this.lache(b, .2); else if (l < m && D.subVectors(b.p, c).dot(av) > 0) { m = l; this.pr = b; } }
      if (b.g) { M4.compose(b.p, b.g.q, S.setScalar(b.s * b.g.s)); this.a.setXY(i, b.ph, 0); } else M4.makeScale(0, 0, 0); this.o.setMatrixAt(i, M4);
    }); this.o.instanceMatrix.needsUpdate = this.a.needsUpdate = true;
  }
  // toutes les bulles sur le trajet de la balle, jusqu'à max
  touche(o, d, max) { return this.B.filter(b => { if (!b.g || b.s < .4) return false; D.subVectors(b.p, o); const t = D.dot(d); return t > 0 && t < max + 1 && D.lengthSq() - t * t < RB * RB; }); }
  pres(p, r) { return this.B.filter(b => b.g && b.p.distanceTo(p) < r + RB); }
  remove() { this.o.removeFromParent(); this.o.geometry.dispose(); this.m.dispose(); this.o.dispose(); }
}
