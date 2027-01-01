// Traçantes, impacts, douilles, fumée : tout est réutilisé pour éviter les à-coups.
import * as THREE from 'three';
import { tex } from './world.js'; import { Sang } from './sang.js'; import { casingGeo, gunMat } from './actors.js'; import { sfx } from './sfx.js';
import { MOBILE } from './ombres.js'; import { v3, rnd, lerp, R, COLORS } from './core.js';
const Z = v3(0, 0, 1), HID = new THREE.Matrix4().makeScale(0, 0, 0);
class Parts {
  constructor(scene, n, map, add) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ t: 1, l: 0 })); const g = this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.sz = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1));
    this.m = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, h: { value: 500 } }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'attribute vec4 color;attribute float size;uniform float h;varying vec4 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*h/max(-p.z,.05);}', fragmentShader: 'uniform sampler2D map;varying vec4 c;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(c.rgb,c.a*t.a*max(t.r,.0));\n#include <colorspace_fragment>\n}' });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o);
  }
  emit(k, p, n, o) { for (let i = 0; i < k; i++) { const q = this.d[this.i]; this.i = (this.i + 1) % this.n; const v = v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(o.sp).add(n).normalize().multiplyScalar(rnd(o.v0, o.v1)); Object.assign(q, { t: 0, l: o.life * rnd(.7, 1.2), p: p.clone(), v, o, s: rnd(.7, 1.3) }); } }
  tick(dt) { let live = 0; for (let i = 0; i < this.n; i++) { const q = this.d[i]; if (q.t >= q.l) { this.sz[i] = 0; this.pos[i * 3 + 1] = -999; continue; } live++; q.t += dt; const k = Math.min(q.t / q.l, 1); q.v.multiplyScalar(1 - 2 * dt); q.v.y += q.o.g * dt; q.p.addScaledVector(q.v, dt); q.p.toArray(this.pos, i * 3); this.sz[i] = lerp(q.o.s0, q.o.s1, k) * q.s; const c = q.o.c; this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = c[3] * (1 - k); } this.o.visible = live > 0; if (live) for (const a of ['position', 'color', 'size']) this.g.attributes[a].needsUpdate = true; }
}
// poussière et éclats selon la matière touchée
const K = {
  dust: { c: [.62, .57, .5, .4], s0: .09, s1: .42, life: .7, v0: 1.5, v1: 2.2, g: -.4, sp: .6 }, dirt: { c: [.10, .07, .045, .6], s0: .08, s1: .3, life: .6, v0: 1.6, v1: 3.2, g: -5, sp: .7 },
  chips: { c: [.35, .33, .3, 1], s0: .02, s1: .012, life: .55, v0: 2.2, v1: 4.5, g: -13, sp: .9 }, wood: { c: [.5, .38, .24, 1], s0: .03, s1: .02, life: .6, v0: 1.8, v1: 4, g: -13, sp: .9 }, clod: { c: [.06, .04, .025, 1], s0: .05, s1: .03, life: .7, v0: 2, v1: 4.5, g: -13, sp: .8 },
  blood: { c: [.22, .012, .008, .75], s0: .06, s1: .25, life: .4, v0: .6, v1: 1.8, g: -3, sp: 3 }, puff: { c: [.75, .73, .7, .12], s0: .06, s1: .38, life: .55, v0: .4, v1: 1.6, g: .5, sp: .2 }, spark: { c: [9, 5, 1.8, 1], s0: .035, s1: .012, life: .28, v0: 3, v1: 8, g: -11, sp: .9 }
};
// étincelles et confettis à la couleur de la cible
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, CK = COLORS.map(h => { const [r, g, b] = lin(h); return {
  spark: { c: [r * 7 + .6, g * 7 + .6, b * 7 + .6, 1], s0: .2, s1: .03, life: .42, v0: 3, v1: 9, g: -9, sp: 1.6 }, conf: { c: [r, g, b, 1], s0: .2, s1: .13, life: 1.15, v0: 3, v1: 8.5, g: -8, sp: 1.8 }, glow: { c: [r * 2.2, g * 2.2, b * 2.2, .55], s0: 1.1, s1: 2.8, life: .34, v0: .2, v1: 1.4, g: 0, sp: 3 } }; });
const CRIT = { c: [9, 6.4, 1.2, 1], s0: .27, s1: .04, life: .5, v0: 4, v1: 11, g: -9, sp: 1.6 }, SKID = { c: [.72, .67, .58, .3], s0: .14, s1: .6, life: .5, v0: .4, v1: 1.5, g: .6, sp: 1 };
export class Fx {
  constructor(scene) {
    this.s = scene; const sm = tex('smoke.png'); this.a = new Parts(scene, 500, sm, false); this.b = new Parts(scene, 700, tex('glow.png'), true);
    this.sang = new Sang(scene); this.dec = {}; for (const n of ['concrete', 'wood', 'metal']) { const m = new THREE.MeshStandardMaterial({ map: tex(`hole_${n}.png`, true), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, roughness: .9, envMapIntensity: .5 }), o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, 48); o.receiveShadow = true; o.frustumCulled = false; for (let i = 0; i < 48; i++) o.setMatrixAt(i, HID); o.userData.i = 0; scene.add(o); this.dec[n] = o; }
    const tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.4), transparent: true, opacity: .7, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }), tg = new THREE.BoxGeometry(.014, .014, 1); this.tr = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(tg, tm); m.visible = false; scene.add(m); return { m, t: -1 }; }); this.ti = 0;
    // anneaux de choc et traînées du fusil de précision
    const rg = new THREE.RingGeometry(.86, 1, 48), bg = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), mk = () => new THREE.MeshBasicMaterial({ transparent: true, fog: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(rg, mk()); m.visible = false; scene.add(m); return { m, t: 9 }; }); this.beams = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(bg, mk()); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 9 }; }); this.ri = this.bi = 0;
    this.cs = new THREE.InstancedMesh(casingGeo(), gunMat(), 24); this.cs.castShadow = true; this.cs.frustumCulled = false; this.cl = Array.from({ length: 24 }, (_, i) => { this.cs.setMatrixAt(i, HID); return { on: false }; }); this.ci = 0; this.cs.layers.enable(MOBILE); scene.add(this.cs);
  }
  clear() { this.sang.clear(); for (const n in this.dec) { const o = this.dec[n]; for (let i = 0; i < 48; i++) o.setMatrixAt(i, HID); o.instanceMatrix.needsUpdate = true; } this.cl.forEach((c, i) => { c.on = false; this.cs.setMatrixAt(i, HID); }); this.cs.instanceMatrix.needsUpdate = true; }
  impact(p, n, surf) {
    if (surf === 'none' || surf === 'flesh') return; if (surf === 'eau') { this.eau?.plouf(this, p, .3); return; } const t = surf === 'metal' ? 'metal' : surf === 'wood' ? 'wood' : 'concrete', o = this.dec[t], s = t === 'metal' ? .09 : .15;
    o.setMatrixAt(o.userData.i, new THREE.Matrix4().compose(p.clone().addScaledVector(n, .004), new THREE.Quaternion().setFromUnitVectors(Z, n).multiply(new THREE.Quaternion().setFromAxisAngle(Z, rnd(6.28))), v3(s, s, s))); o.userData.i = (o.userData.i + 1) % 48; o.instanceMatrix.needsUpdate = true;
    sfx.at('hit_' + t, p, -7, 4, .1); const q = p.clone().addScaledVector(n, .03);
    if (surf === 'metal') this.b.emit(14, q, n, K.spark); else if (surf === 'dirt') { this.a.emit(9, q, n, K.dirt); this.a.emit(9, q, n, K.clod); } else if (surf === 'wood') { this.a.emit(8, q, n, K.dust); this.a.emit(10, q, n, K.wood); } else { this.a.emit(11, q, n, K.dust); this.a.emit(8, q, n, K.chips); }
  }
  ring(p, size, col, face, life = .32) { const r = this.rings[this.ri]; this.ri = (this.ri + 1) % 10; r.t = 0; r.l = life; r.s = size; r.f = face; r.m.position.copy(p); if (!face) { r.m.rotation.set(-Math.PI / 2, 0, 0); r.m.position.y += .05; } r.c = col === undefined ? new THREE.Color(1.2, 1.2, 1.2) : new THREE.Color(...CK[col].spark.c.slice(0, 3)).multiplyScalar(.6); r.m.visible = true; }
  beam(a, b, col) { const q = this.beams[this.bi]; this.bi = (this.bi + 1) % 6; q.t = 0; q.m.position.copy(a).lerp(b, .5); q.m.quaternion.setFromUnitVectors(Z, b.clone().sub(a).normalize()); q.d = a.distanceTo(b); q.c = new THREE.Color(...CK[col].spark.c.slice(0, 3)); q.m.visible = true; }
  skid(p) { this.a.emit(2, v3(p.x + rnd(-.2, .2), p.y + .06, p.z + rnd(-.2, .2)), v3(0, .5, 0), SKID); }
  hit(p, slot, crit) { const u = v3(0, .5, 0); this.b.emit(crit ? 34 : 18, p, u, crit ? CRIT : CK[slot].spark); this.b.emit(1, p, u, CK[slot].glow); if (crit) this.ring(p, .9, slot, true, .25); }
  boom(p, slot, crit) { const u = v3(0, .9, 0), q = v3(p.x, p.y + 1, p.z); this.b.emit(70, q, u, CK[slot].spark); this.b.emit(3, q, u, CK[slot].glow); this.a.emit(60, q, u, CK[slot].conf); if (crit) this.b.emit(40, q, u, CRIT); this.ring(q, 2.6, slot, true, .42); this.ring(p, 3.4, slot, false, .55); }
  blood(p) { this.a.emit(12, p, v3(0, .2, 0), K.blood); }
  puff(p, d) { this.a.emit(3, p, d, K.puff); }
  tracer(a, b, local) { const d = a.distanceTo(b); if (d < 3) return; const t = this.tr[this.ti]; this.ti = (this.ti + 1) % 16; t.a = a.clone().lerp(b, local ? .06 : .02); t.b = b.clone(); t.d = t.a.distanceTo(b); t.n = b.clone().sub(a).normalize(); t.m.quaternion.setFromUnitVectors(Z, t.n); t.t = 0; }
  casing(p, q, v, local) { const c = this.cl[this.ci]; this.ci = (this.ci + 1) % 24; Object.assign(c, { on: true, p: p.clone(), q: q.clone(), v: v3(rnd(2, 2.9) + (local ? 1 : 0), rnd(1, 1.8), rnd(.1, .7)).applyQuaternion(q).add(v), w: v3(rnd(-6, 6), rnd(10, 28), rnd(-6, 6)).applyQuaternion(q), n: 0 }); }
  tick(dt, world, h, cam) {
    for (const r of this.rings) { if (!r.m.visible) continue; r.t += dt; const k = r.t / r.l; if (k >= 1) { r.m.visible = false; continue; } r.m.scale.setScalar(r.s * (.12 + .88 * (1 - (1 - k) ** 3))); r.m.material.color.copy(r.c); r.m.material.opacity = (1 - k) ** 1.5 * .8; if (r.f && cam) r.m.quaternion.copy(cam.quaternion); }
    for (const q of this.beams) { if (!q.m.visible) continue; q.t += dt; const k = q.t / .55; if (k >= 1) { q.m.visible = false; continue; } const w = .035 * (1 - k * .7); q.m.scale.set(w, w, q.d); q.m.material.color.copy(q.c); q.m.material.opacity = (1 - k) ** 2 * .7; }
    this.a.m.uniforms.h.value = this.b.m.uniforms.h.value = h; this.a.tick(dt); this.b.tick(dt); this.eau = world.eau; this.sang.tick(dt, world, cam?.position);
    for (const t of this.tr) { if (t.t < 0) continue; const k = t.t * 260; t.t += dt; if (k > t.d) { t.t = -1; t.m.visible = false; continue; } const l = Math.min(3.2, t.d - k); t.m.visible = true; t.m.scale.z = Math.max(l, .01); t.m.position.copy(t.a).addScaledVector(t.n, k + l / 2); }
    let any = false; this.cl.forEach((c, i) => { if (!c.on) return; any = true; c.v.y -= R.GRAVITY * dt; const s = c.v.length() * dt, r = world.ray(c.p, c.v.clone().normalize(), s + .01); if (r?.surf === 'eau') { c.on = false; this.eau?.rond(r.p.x, r.p.z, .15); } else if (r) { const k = c.v.dot(r.n); c.v.addScaledVector(r.n, -1.35 * k).multiplyScalar(.6); c.w.multiplyScalar(.5); c.p.copy(r.p).addScaledVector(r.n, .012); if (!c.n++) sfx.at('casing', c.p, -16, 2, .1); if (c.v.length() < .5 || c.n > 8) c.on = false; } else c.p.addScaledVector(c.v, dt); if (c.p.y < -30) c.on = false; const a = c.w.length() * dt; if (a > 1e-4) c.q.premultiply(new THREE.Quaternion().setFromAxisAngle(c.w.clone().normalize(), a)); this.cs.setMatrixAt(i, new THREE.Matrix4().compose(c.p, c.q, v3(1, 1, 1))); }); if (any) this.cs.instanceMatrix.needsUpdate = true;
  }
}
