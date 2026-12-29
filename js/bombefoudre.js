// Électricité de la bombe : arcs qui claquent, gerbes d'étincelles qui rebondissent, halos. Tout est réutilisé d'une image à l'autre.
import * as THREE from 'three';
import { v3, rnd } from './core.js'; import { tex } from './world.js';
const Y = v3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), D = v3(), P = v3(), E = v3(), S = v3(), A = v3(), B = v3(), C = v3();
// ---------- arcs ----------
export class Foudre {
  constructor(sc, n = 620) {
    this.n = n; const g = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), f = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), fog: false }); this.a = new THREE.InstancedMesh(g, f([7, 11, 16]), n); this.b = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(.22, .50, 1.3), fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .30 }), n); for (const m of [this.a, this.b]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sc.add(m); } this.i = 0; this.gr = 1; this.t = 0;
  }
  debut(dt) { this.i = 0; this.t += dt; this.gr = Math.floor(this.t * 26); }
  // un arc de p à q ; amp : écart, e : épaisseur, br : ramifications ; le tracé change vingt-six fois par seconde
  trait(p, q, o = {}) {
    let s = (this.gr * 7919 + (o.id || 0) * 104729 + 1) % 2147483647 || 1; const h = () => (s = (s * 16807) % 2147483647) / 2147483647 * 2 - 1; const l = p.distanceTo(q), n = Math.min(o.n || Math.max(4, Math.round(l / .85)), 16), am = (o.amp ?? .055) * l, e = o.e || .035; let sx = 0, sy = 0, sz = 0; h(); h(); A.copy(p);
    for (let j = 1; j <= n; j++) { B.lerpVectors(p, q, j / n); if (j < n) { sx = sx * .55 + h() * am; sy = sy * .55 + h() * am; sz = sz * .55 + h() * am; const k = Math.min(j, n - j, 3) / 3; B.x += sx * k; B.y += sy * k; B.z += sz * k; } this.seg(A, B, e); if (o.br && j < n && h() > .45) { C.copy(B).add(E.set(h(), h(), h()).multiplyScalar(l * .12)); this.seg(B, C, e * .5); } A.copy(B); }
  }
  seg(a, b, e) { if (this.i >= this.n) return; D.subVectors(b, a); const l = D.length() || 1e-4; Q.setFromUnitVectors(Y, D.divideScalar(l)); P.addVectors(a, b).multiplyScalar(.5); this.a.setMatrixAt(this.i, M.compose(P, Q, S.set(e, l * 1.03, e))); this.b.setMatrixAt(this.i++, M.compose(P, Q, S.set(e * 5, l * 1.03, e * 5))); }
  fin() { for (const m of [this.a, this.b]) { m.count = this.i; m.visible = this.i > 0; m.instanceMatrix.needsUpdate = true; } }
}
// ---------- étincelles : des traits brûlants, étirés par leur vitesse, qui rebondissent ----------
const GE = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export class Etincelles {
  constructor(sc, n = 900) {
    this.n = n; this.L = Array.from({ length: n }, () => ({ t: 9, d: 1, p: v3(), v: v3() })); this.i = 0; const g = GE(); this.p = new Float32Array(n * 4); this.v = new Float32Array(n * 4); g.setAttribute('ip', new THREE.InstancedBufferAttribute(this.p, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iv', new THREE.InstancedBufferAttribute(this.v, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; this.g = g;
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, vertexShader: 'attribute vec4 ip,iv;varying vec2 q;varying float c;void main(){q=position.xy;c=iv.w;vec4 a=viewMatrix*vec4(ip.xyz,1.),b=viewMatrix*vec4(ip.xyz-iv.xyz*.028,1.);vec2 d=a.xy/-a.z-b.xy/-b.z;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);float w=min(max(ip.w,.0011*-a.z),.0045*-a.z);vec4 m=q.x>0.?a:b;m.xy+=n*q.y*w+d*q.x*w;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 q;varying float c;void main(){float e=(1.-q.y*q.y)*(.25+.75*smoothstep(-1.,1.,q.x));vec3 k=mix(vec3(3.2,.55,.06),vec3(13.,8.5,4.),c);gl_FragColor=vec4(k*e*smoothstep(0.,.25,c),1.);}' })); this.o.frustumCulled = false; this.o.renderOrder = 4; sc.add(this.o);
  }
  // n étincelles depuis p, poussées vers d ; v : vitesse, e : éparpillement
  jet(n, p, d, v = 7, e = 1, dur = .8, r = .022) { for (let i = 0; i < n; i++) { const q = this.L[this.i]; this.i = (this.i + 1) % this.n; q.p.copy(p); q.v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(e).add(d).normalize().multiplyScalar(v * rnd(.3, 1.15)); q.t = 0; q.d = dur * rnd(.45, 1.3); q.r = r * rnd(.6, 1.4); q.b = 0; } }
  // sol(x, z, y) : hauteur du sol sous un point
  tick(dt, sol) {
    let k = 0; for (const q of this.L) { if (q.t >= q.d) continue; q.t += dt; if (q.t >= q.d) continue; q.v.y -= 21 * dt; q.v.multiplyScalar(1 - .7 * dt); q.p.addScaledVector(q.v, dt); if (q.v.y < 0 && q.b < 3) { const y = sol(q.p.x, q.p.z, q.p.y); if (q.p.y < y) { q.p.y = y; q.v.y *= -.42; q.v.x *= .7; q.v.z *= .7; q.b++; } } const c = 1 - q.t / q.d; this.p.set([q.p.x, q.p.y, q.p.z, q.r], k * 4); this.v.set([q.v.x, q.v.y, q.v.z, c], k * 4); k++; }
    this.g.instanceCount = k; this.o.visible = k > 0; if (k) { this.g.attributes.ip.needsUpdate = this.g.attributes.iv.needsUpdate = true; }
  }
}
// ---------- halos : boules d'énergie et lueurs, toujours face à l'œil ----------
export class Halos {
  constructor(sc, n = 160) {
    this.n = n; this.i = 0; const g = GE(); this.p = new Float32Array(n * 4); this.c = new Float32Array(n * 4); g.setAttribute('ip', new THREE.InstancedBufferAttribute(this.p, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; this.g = g;
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, vertexShader: 'attribute vec4 ip,ic;varying vec2 q;varying vec4 c;void main(){q=position.xy;c=ic;vec4 m=viewMatrix*vec4(ip.xyz,1.);m.xy+=q*ip.w;m.z+=min(ip.w*.35,-m.z*.3);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 q;varying vec4 c;void main(){float d=length(q);if(d>1.)discard;float a=pow(1.-d,2.4)*.5+exp(-d*d*90.)*3.*c.a;gl_FragColor=vec4(c.rgb*a,1.);}' })); this.o.frustumCulled = false; this.o.renderOrder = 5; sc.add(this.o);
  }
  debut() { this.i = 0; }
  // k : force du point brûlant au centre
  met(p, r, c, k = 1, f = 1) { if (this.i >= this.n) return; this.p.set([p.x, p.y, p.z, r], this.i * 4); this.c.set([c[0] * f, c[1] * f, c[2] * f, k], this.i * 4); this.i++; }
  fin() { this.g.instanceCount = this.i; this.o.visible = this.i > 0; this.g.attributes.ip.needsUpdate = this.g.attributes.ic.needsUpdate = true; }
}
// ---------- poussière en suspension autour de l'œil ----------
export class Poussiere {
  constructor(sc, n = 420, B = 26) {
    const p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([rnd(B), rnd(B), rnd(B)], i * 3); a[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { o: { value: v3() }, t: { value: 0 }, h: { value: 900 }, c: { value: new THREE.Color(1, .8, .6) } }, vertexShader: `attribute float a;uniform vec3 o;uniform float t,h;varying float k;void main(){vec3 p=position+vec3(sin(t*.2+a*40.)*.8,t*(.10+a*.18),cos(t*.17+a*70.)*.8);p=mod(p-o,${B.toFixed(1)})-${(B / 2).toFixed(1)}+o;vec4 m=viewMatrix*vec4(p,1.);k=(.3+.7*a)*smoothstep(${(B / 2).toFixed(1)},4.,-m.z)*smoothstep(.4,1.6,-m.z)*(.55+.45*sin(t*1.3+a*60.));gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*.022*(.4+a)/-m.z,1.,7.);}`, fragmentShader: 'uniform vec3 c;varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*k*.30*smoothstep(.5,.05,d),1.);}' })); this.o.frustumCulled = false; sc.add(this.o);
  }
  tick(t, cam, h, c) { const u = this.o.material.uniforms; u.t.value = t; u.o.value.copy(cam.position); u.h.value = h; if (c) u.c.value.lerp(c, .05); }
}
