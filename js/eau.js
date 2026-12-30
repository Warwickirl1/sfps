// Le lavabo : surface de l'eau, ronds, éclaboussures, goutte du robinet. La place où l'on nage est un sol invisible, juste sous la surface.
import * as THREE from 'three';
import { v3, rnd, clamp } from './core.js'; import { sfx } from './sfx.js';
const NR = 14, HAUT = v3(0, 1, 0), M4 = new THREE.Matrix4(), JET = { c: [.80, .90, .95, .75], s0: .05, s1: .03, life: .55, v0: 2, v1: 5, g: -13, sp: .8 }, BRUME = { c: [.85, .93, .97, .22], s0: .10, s1: .42, life: .45, v0: .6, v1: 1.8, g: -2, sp: 1 };
export class Eau {
  constructor(W) {
    const c = this.c = W.cfg.eau, n = 96, P = [0, 0, 0], I = []; this.y = c.y; this.r = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -99, 0)); this.i = 0; this.t = { value: 0 }; this.f = new Map(); this.gt = 1; this.go = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, C = Math.cos(a), S = Math.sin(a); P.push(c.a * 1.004 * Math.sign(C) * Math.abs(C) ** (2 / c.n), 0, c.b * 1.004 * Math.sign(S) * Math.abs(S) ** (2 / c.n)); I.push(0, 1 + (i + 1) % n, 1 + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const m = this.m = new THREE.MeshStandardMaterial({ color: 0x0a2a2c, roughness: .045, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.25, premultipliedAlpha: true });
    m.onBeforeCompile = s => {
      s.uniforms.uT = this.t; s.uniforms.uR = { value: this.r };
      s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = position + vec3(0., 0., float(' + c.z + '));');
      s.fragmentShader = `uniform float uT; uniform vec4 uR[${NR}]; varying vec3 vE;\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `
 vec2 e = vE.xz, q = vec2(0.), dv = vec2(1., .3); float fq = .62, ap = .030; for (int i = 0; i < 5; i++) { float f = dot(e, dv) * fq + uT * (.8 + float(i) * .33) + float(i) * 2.1; q += dv * cos(f + sin(dot(e, dv.yx) * fq * .7)) * ap; dv = mat2(.60, .80, -.80, .60) * dv; fq *= 1.7; ap *= .74; }
 for (int i = 0; i < ${NR}; i++) { float a = uT - uR[i].z; if (a > 3.2 || uR[i].w <= 0.) continue; vec2 d = e - uR[i].xy; float r = length(d) + .001, w = r - a * 4.2; q += d / r * cos(w * 4.6) * exp(-w * w * 1.1 - a * 1.25) * uR[i].w * .42 / (1. + r * .16); }
 q *= 1. - smoothstep(35., 120., length(vViewPosition)); normal = normalize(normal - (viewMatrix * vec4(q.x, 0., q.y, 0.)).xyz);`)
        .replace('#include <premultiplied_alpha_fragment>', '{ float fr = .02 + .98 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 5.); gl_FragColor.a = clamp(.10 + fr * .9, 0., 1.); }');
    }; m.customProgramCacheKey = () => 'eau';
    const o = this.o = new THREE.Mesh(g, m); o.position.set(0, c.y, c.z); o.receiveShadow = true; o.renderOrder = 3; o.updateMatrix(); o.matrixAutoUpdate = false; W.group.add(o);
    // mousse : des bulles qui flottent, éclatent au passage d'un joueur puis se reforment
    if (c.mousse) {
      const N = c.mousse.reduce((a, q) => a + q[4] * 3, 0), bm = this.bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .04, transparent: true, depthWrite: false, envMapIntensity: 1.5 }); let s = 7; const r = (a, b) => { s = s * 16807 % 2147483647; return a + s / 2147483647 * (b - a); };
      bm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n { float fr = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.); gl_FragColor.rgb += .10 * fr * (.5 + .5 * cos(6.283 * (fr * 1.6 + vec3(0., .33, .67)))); gl_FragColor.a = .06 + .80 * pow(fr, 3.2) + .65 * smoothstep(.85, 1.6, dot(gl_FragColor.rgb, vec3(.333))); gl_FragColor.a = min(gl_FragColor.a, .95); }'); }; bm.customProgramCacheKey = () => 'bulle';
      this.b = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), bm, N); this.b.frustumCulled = false; this.b.renderOrder = 4; this.bl = [];
      for (const [x, z, rx, rz, n] of c.mousse) for (let i = 0; i < n * 3; i++) { const a = r(0, 6.283), q = r(0, 1) ** .6, R = (i % 9 ? .10 + .42 * r(0, 1) ** 2 : r(.6, 1.15)) * (1.2 - .5 * q); this.bl.push({ x: x + q * rx * Math.cos(a), y: c.y + R * .3 + (1 - q) * r(0, 1) ** 2 * 1.5, z: z + q * rz * Math.sin(a), R, k: 1, a }); }
      this.bl.forEach((q, i) => this.bulle(q, i)); W.group.add(this.b);
    }
    // goutte qui tombe du robinet
    if (c.goutte) { this.gg = new THREE.Mesh(new THREE.SphereGeometry(.26, 14, 10).scale(1, 1.35, 1), new THREE.MeshStandardMaterial({ color: 0xdff2f4, roughness: .03, transparent: true, opacity: .75, envMapIntensity: 1.6 })); this.gp = v3(...c.goutte); this.gg.visible = false; W.group.add(this.gg); }
  }
  bulle(q, i) { this.b.setMatrixAt(i, M4.makeScale(q.R * q.k, q.R * q.k * .92, q.R * q.k).setPosition(q.x, q.y + Math.sin(this.t.value * .9 + q.a) * .035, q.z)); }
  dans(x, z) { const c = this.c; return (Math.abs(x) / c.a) ** c.n + (Math.abs(z - c.z) / c.b) ** c.n < 1; }
  rond(x, z, k) { this.r[this.i].set(x, z, this.t.value, k); this.i = (this.i + 1) % NR; }
  // k : force, de la petite éclaboussure au plongeon
  plouf(fx, p, k, muet) { const q = v3(p.x, this.y + .04, p.z); this.rond(p.x, p.z, clamp(k, .15, 1.3)); fx.a.emit(Math.round(5 + k * 22), q, HAUT, JET); fx.a.emit(Math.round(2 + k * 8), q, HAUT, BRUME); if (!muet) sfx.at(k > .7 ? 'plouf' : 'clapot', q, k > .7 ? -5 : -14 + k * 8, 5, .12); }
  tick(g, dt) {
    this.t.value += dt; const fx = g.fx, c = this.c;
    const vus = (id, p, sp, gros) => { const d = p.y < this.y - .25 && this.dans(p.x, p.z), a = this.f.get(id) || { d, l: 0 }; if (d && !a.d) this.plouf(fx, p, gros || 1); else if (!d && a.d && this.dans(p.x, p.z)) this.plouf(fx, p, .45); else if (d) { a.l += Math.max(sp, .5) * dt; if (a.l > 1.7) { a.l = 0; sp > 1 ? this.plouf(fx, p, .22 + Math.min(sp, 8) * .03) : this.rond(p.x, p.z, .12); } } a.d = d; this.f.set(id, a); };
    if (g.my) for (const f of g.fighters.values()) if (f.alive) vus(f.id, f.vis, f.speed());
    if (this.b) { const F = g.my ? [...g.fighters.values()].filter(f => f.alive && f.vis.y < 2.5) : [];
      this.bl.forEach((q, i) => { let p = 0; for (const f of F) { const d = (f.vis.x - q.x) ** 2 + (f.vis.z - q.z) ** 2; if (d < (q.R + .55) ** 2 && q.y + q.R > f.vis.y) { p = 1; break; } } if (p) { if (q.k > .5 && rnd() < .5) fx.a.emit(2, v3(q.x, q.y, q.z), HAUT, BRUME); q.k = 0; q.w = rnd(2.5, 6); } else if ((q.w = (q.w || 0) - dt) < 0 && q.k < 1) q.k = Math.min(1, q.k + dt * .8); this.bulle(q, i); }); this.b.instanceMatrix.needsUpdate = true; }
    if (this.gp) { const q = this.gg; if ((this.gt -= dt) < 0) { if (!q.visible) { q.visible = true; q.position.copy(this.gp); q.scale.setScalar(.2); this.v = 0; this.gt = .55; } else { this.v += 19 * dt; q.scale.setScalar(1); q.position.y -= this.v * dt; if (q.position.y < this.y) { q.visible = false; this.gt = rnd(1.1, 2.6); this.rond(this.gp.x, this.gp.z, .5); if (g.my) { fx.a.emit(5, v3(this.gp.x, this.y + .03, this.gp.z), HAUT, JET); sfx.at('goutte', q.position, -13, 7, .15); } } } } else if (q.visible) q.scale.setScalar(Math.min(1, .2 + (.55 - this.gt) * 1.5)); }
  }
  dispose() { if (this.b) { this.b.geometry.dispose(); this.bm.dispose(); this.b.dispose(); } this.o.geometry.dispose(); this.m.dispose(); if (this.gg) { this.gg.geometry.dispose(); this.gg.material.dispose(); } }
}
