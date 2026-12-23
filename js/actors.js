// Fusil, vue à la première personne et soldat animé.
import * as THREE from 'three';
import { colis, tex } from './world.js';
import { R, WEAPONS, v3, lerp, clamp, smooth, toward, wrap, rnd, damp, key, rad, COLORS } from './core.js';
import { bake, skinMat } from './skins.js'; import { mobile, MOBILE } from './ombres.js'; import { Q } from './core.js'; import { CLASSES, figGeo, handCol, bx, bl, fuse, PLAST, Shatter, pieces } from './classes.js'; import { toySets } from './guns.js';
const E = (x, y, z) => new THREE.Euler(x, y, z, 'YXZ'), qE = (x, y, z) => new THREE.Quaternion().setFromEuler(E(x, y, z));
const X = v3(1, 0, 0), Y = v3(0, 1, 0), BACK = v3(0, 0, 1);
let G = {}, M = {};
const GH = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export async function loadActors() {
  const [s, r, l, a, b, a2, b2] = await Promise.all(['soldier', 'rifle', 'rifle_lo', 'arms', 'arms_lo', 'arms2', 'arms2_lo'].map(n => colis(`assets/models/${n}.bin`)));
  G = { soldier: s.scene, rifle: r.scene, lo: l.scene, arms: a.scene, armslo: b.scene, arms2: a2.scene, arms2lo: b2.scene }; for (const k of ['rifle', 'lo', 'arms', 'armslo', 'arms2', 'arms2lo']) bake(G[k]);
  for (const t of ['gun', 'soldier', 'arms', 'arms2']) { const orm = tex(t + '_orm.webp'); M[t] = new THREE.MeshStandardMaterial({ map: tex(t + '_albedo.webp', true), normalMap: tex(t + '_normal.webp'), roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1 }); }
  // plastique vert d'un seul bloc : le relief du modèle reste, les couleurs disparaissent
  const VERT = 0x3f7d2c; M.vert = new THREE.MeshStandardMaterial({ color: VERT, normalMap: M.soldier.normalMap, roughness: .42, metalness: 0 }); M.vertM = new THREE.MeshStandardMaterial({ color: VERT, normalMap: M.gun.normalMap, roughness: .42, metalness: 0 }); M.toile = new THREE.MeshStandardMaterial({ color: 0x5f9c3f, roughness: .7, side: THREE.DoubleSide });
  M.lens = new THREE.MeshStandardMaterial({ color: 0x030405, roughness: .06 });
  M.flash = new THREE.SpriteMaterial({ map: tex('flash.png', true), fog: false, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(5, 3.4, 1.7), transparent: true });
  // point rouge collimaté : il reste sur l'axe du canon quelle que soit la position de l'œil
  M.reticle = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 ax,vp;void main(){ax=normalize((modelViewMatrix*vec4(0.,0.,-1.,0.)).xyz);vec4 p=modelViewMatrix*vec4(position,1.);vp=p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 ax,vp;void main(){float a=length(normalize(vp)-normalize(ax)),px=fwidth(a)+1e-6;float d=1.-smoothstep(.0018-px,.0018+px,a),r=1.-smoothstep(.0005,.0005+px*1.5,abs(a-.021)),g=exp(-a*a/.00003)*.35;float k=clamp(d+r*.75+g,0.,1.);gl_FragColor=vec4(mix(vec3(.05,.12,.14),vec3(1.,.10,.06),k),max(k,.06));}'
  });
}
export const casingGeo = () => { let g; G.rifle.traverse(o => { if (o.name === 'Casing') g = (o.isMesh ? o : o.children[0]).geometry; }); return g; };
export const gunMat = () => M.gun;
const meshes = o => { const a = []; o.traverse(m => m.isMesh && a.push(m)); return a; };

export class GunRig extends THREE.Group {
  constructor(fp, w = 0, kit) {
    super(); this.fp = fp; const s = (fp ? G.rifle : G.lo).clone(true); this.add(s); const f = n => s.getObjectByName(n);
    for (const m of meshes(s)) { const gl = m.name === 'Glass' || m.parent.name === 'Glass'; m.material = gl ? M.reticle : m.material.name.includes('lens') ? M.lens : M.gun; m.castShadow = !fp && !gl; m.receiveShadow = !fp; m.frustumCulled = !fp; if (gl) m.renderOrder = 3; }
    f('Casing').visible = false; this.glass = f('Glass'); this.hl = f('HandL'); this.hr = f('HandR'); this.hl.rotation.order = 'YXZ'; this.H0 = this.hl.position.clone(); this.g0 = this.glass.position.clone(); this.wr = f('WristR').position.clone(); this.wl0 = f('WristL').position.clone();
    // les quatre armes partagent les mains et la lentille du fusil ; une seule est visible
    const q = (fp ? G.arms : G.armslo).clone(true); this.add(q); const g = n => q.getObjectByName(n); for (const m of meshes(q)) { m.material = m.material.name.includes('lens') ? M.lens : M.arms; m.castShadow = !fp; m.receiveShadow = !fp; m.frustumCulled = !fp; }
    const q2 = (fp ? G.arms2 : G.arms2lo).clone(true); this.add(q2); const g2 = n => q2.getObjectByName(n); for (const m of meshes(q2)) { m.material = M.arms2; m.castShadow = m.receiveShadow = !fp; m.frustumCulled = !fp; }
    for (const h of [this.hl, this.hr]) h.traverse(m => { if (m.isMesh) m.userData.hand = 1; });
    const P = (body, mag, bolt, mz, st, ej, gr) => ({ body, mag, bolt, m0: mag.position.clone(), b0: bolt.position.clone(), muzzle: mz.position.clone(), sight: st.position.clone(), eject: ej.position.clone(), grip: gr ? gr.position.clone() : v3() });
    this.sets = [P(f('Rifle'), f('Mag'), f('Bolt'), f('Muzzle'), f('Sight'), f('Eject')), ...['Smg', 'Pump', 'Snipe'].map(n => P(g(n), g(n + 'Mag'), g(n + 'Bolt'), g(n + 'Muzzle'), g(n + 'Sight'), g(n + 'Eject'), g(n + 'Grip'))), ...toySets(fp), ...['Raf', 'Duo', 'Lev', 'Arb', 'Gat', 'Pet'].map(n => P(g2(n), g2(n + 'Mag'), g2(n + 'Bolt'), g2(n + 'Muzzle'), g2(n + 'Sight'), g2(n + 'Eject'), g2(n + 'Grip')))]; for (const s of this.sets.slice(4, 8)) this.add(s.body, s.mag, s.bolt); for (const s of this.sets) s.mag.rotation.order = 'YXZ'; this.muzzle = v3(); this.cy = 9; this.cyk = 0; this.sp = 0; this.vide = false;
    this.fl = [.2, .13].map((z, i) => { const q = new THREE.Sprite(M.flash); q.position.copy(this.muzzle).add(v3(0, 0, i ? -.10 : -.045)); q.userData.s = z; q.visible = false; this.add(q); return q; });
    this.boltT = 1; this.flashT = 0; this.flash = 0; this.setW(w); if (kit) this.setKit(kit);
  }
  setKit(k) { this.hands(k.c); this.sets.forEach((_, i) => { const j = k.g.indexOf(i); this.skin(i, j < 0 ? 'origine' : k.s[j]); }); }
  // mains : vertes pour le soldat, en blocs pour les autres
  hands(c) {
    if (this.hc === c) return; this.hc = c; this.updateMatrixWorld(true); const col = handCol[c];
    for (const [h, w] of [[this.hl, this.wl0], [this.hr, this.wr]]) {
      let b = h.userData.b; if (!b) { b = new THREE.Box3(); const inv = h.matrixWorld.clone().invert(); for (const m of meshes(h)) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv)); } h.userData.b = b; }
      if (h.userData.x) { h.userData.x.removeFromParent(); h.userData.x = null; } for (const m of meshes(h)) { if (!m.userData.hand) continue; m.visible = !col; if (m.material !== GH) m.material = M.vertM; if (m.userData.m) m.userData.m = M.vertM; }
      if (col) { const s = b.getSize(v3()), o = b.getCenter(v3()), k = Math.min(s.x, s.y, s.z), g = c === 'briko' ? bx(.085, .085, .095, o.x, o.y, o.z, col, .012) : bl(.06, o.x, o.y, o.z, col, 1, .9, 1.15), x = new THREE.Mesh(g, PLAST); x.castShadow = !this.fp; x.frustumCulled = !this.fp; h.add(x); h.userData.x = x; }
    }
  }
  // la cartouche du fusil à pompe et les verres gardent leur matière
  skin(w, id) { if (WEAPONS[w].toy) return; const s = this.sets[w]; for (const o of WEAPONS[w].cart ? [s.body, s.bolt] : [s.body, s.mag, s.bolt]) for (const m of meshes(o)) { const b = !w ? M.gun : w < 4 ? M.arms : M.arms2, c = m.userData.m || m.material; if (c === M.lens || c === M.reticle) continue; const n = skinMat(b, id, w); if (m.material !== GH) m.material = n; if (m.userData.m) m.userData.m = n; } }
  setW(w) {
    this.w = w; this.W = WEAPONS[w]; this.cy = 9; this.cyk = 0; this.vide = false; this.sets.forEach((s, i) => { for (const o of [s.body, s.mag, s.bolt]) o.visible = i === w; }); const s = this.sets[w]; Object.assign(this, { mag: s.mag, bolt: s.bolt, m0: s.m0, b0: s.b0, sight: s.sight, eject: s.eject }); this.muzzle.copy(s.muzzle); this.h0 = this.H0.clone().add(s.grip);
    this.glass.position.copy(this.g0); this.glass.position.z += s.sight.z - this.sets[0].sight.z; this.glass.scale.setScalar(w === 3 || this.W.toy ? 0 : 1); this.fl?.forEach((q, i) => { q.position.copy(this.muzzle).add(v3(0, 0, i ? -.10 : -.045)); }); this.bolt.position.copy(this.b0); this.reload(-1);
  }
  fire(size = 1) { this.boltT = 0; this.cy = 0; const W = this.W; if (W.melee) return; this.sp = 1; if (W.fleche) { this.vide = true; return; } this.flashT = W.sh > .4 ? .065 : .045; const s = rnd(.8, 1.2) * size * (W.fl ?? 1); M.flash.rotation = rnd(6.28); for (const q of this.fl) { q.visible = true; q.scale.setScalar(q.userData.s * s * rnd(.85, 1.15)); } this.flash = 1; }
  tick(dt) { this.boltT = Math.min(this.boltT + dt / .075, 1); const W = this.W, cyc = W.cyc; this.cy += dt; this.cyk = 0; this.sp = Math.max(this.sp - dt / .8, 0); if (W.spin) { this.bolt.rotation.z -= this.sp * 30 * dt; this.bolt.position.z = this.b0.z; } else if (W.fleche || W.casse) this.bolt.position.z = this.b0.z; else if (W.levier) { const [a, b] = cyc, m = (a + b) / 2; this.cyk = key(this.cy, [[a, 0], [m - .03, 1], [m + .03, 1], [b, 0]]); this.bolt.rotation.x = .95 * this.cyk; } else if (cyc) { const [a, b] = cyc, m = (a + b) / 2; this.cyk = key(this.cy, [[a, 0], [m - .05, 1], [m + .05, 1], [b, 0]]); this.bolt.position.z = this.b0.z + (this.w === 2 ? .085 : .075) * this.cyk; if (this.w === 2 && this.cy < b + .1) this.hl.position.z = this.h0.z + .085 * this.cyk; } else this.bolt.position.z = this.b0.z + .045 * Math.sin(this.boltT * Math.PI); this.flashT -= dt; if (this.flashT <= 0) for (const q of this.fl) q.visible = false; this.flash = Math.max(this.flash - dt * 15, 0); }
  reload(t) {
    const { hl, mag } = this;
    if (t < 0) { hl.position.copy(this.h0); hl.rotation.set(0, 0, 0); mag.position.copy(this.m0); mag.rotation.set(0, 0, 0); mag.visible = this.W.fleche ? !this.vide : !this.W.cart; if (this.W.casse) this.bolt.rotation.x = 0; if (this.W.fleche) this.bolt.scale.z = this.vide ? .12 : 1; return; }
    if (this.W.casse) this.bolt.rotation.x = -.62 * key(t, [[.08, 0], [.3, 1], [1.45, 1], [1.65, 0]]); if (this.W.fleche) { this.bolt.scale.z = key(t, [[.15, .12], [.55, 1]]); if (t > 1) this.vide = false; }
    const H = this.H0, h0 = this.h0;
    const d = key(t, [[.28, 0], [.52, 1], [.7, 1], [1.02, 0]]); mag.position.copy(this.m0).add(v3(-.05 * d, -.34 * d, .1 * d)); mag.rotation.set(-.5 * d, 0, .25 * d); mag.visible = this.W.fleche ? t > .64 : this.W.cart ? t > .64 && t < 1.02 : !(t > .56 && t < .66);
    const a = key(t, [[0, 0], [.26, 1], [1.12, 1], [1.4, 0]]), b = key(t, [[1.12, 0], [1.48, 1], [1.7, 1], [2.05, 0]]), p = key(t, [[1.52, 0], [1.6, 1], [1.68, 0]]);
    hl.position.copy(h0).add(v3(-.05 * d, -.135 - .34 * d, .235 + .1 * d).add(H).sub(h0).multiplyScalar(a)).add(v3(-.035, .055, .345 + .05 * p).add(H).sub(h0).multiplyScalar(b)); hl.rotation.set(-.35 * a + .2 * b, -.25 * a, .35 * a - .7 * b);
  }
  wl(o) { return o.copy(this.wl0).sub(this.H0).applyQuaternion(this.hl.quaternion).add(this.hl.position); }
}

const HIP = v3(.105, -.185, -.33);
export class ViewModel {
  constructor(f) {
    this.f = f; this.scene = new THREE.Scene(); this.rig = new GunRig(true, f.w, f.kit); this.rig.rotation.order = 'YXZ'; this.scene.add(this.rig);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.scene.add(this.sun, this.sun.target); this.pl = new THREE.PointLight(0xffb060, 0, 4); this.scene.add(this.pl); this.lit = 1; this.arms = []; this.body(f.kit.c);
    this.reset();
  }
  // avant-bras du personnage choisi
  body(c) { if (this.bc === c + this.f.slot) return; this.bc = c + this.f.slot; for (const a of this.arms) a.removeFromParent(); if (handCol[c]) { const g = figGeo(c, this.f.slot).ForeArm; this.arms = [0, 1].map(() => { const m = new THREE.Mesh(g, PLAST), a = new THREE.Group(); m.frustumCulled = false; a.add(m); this.scene.add(a); return a; }); } else { const s = G.soldier.clone(true); this.arms = ['ForeArmL', 'ForeArmR'].map(n => { const a = s.getObjectByName(n); a.removeFromParent(); for (const m of meshes(a)) { m.material = M.vert; m.frustumCulled = false; } this.scene.add(a); return a; }); } }
  reset() { Object.assign(this, { sway: [0, 0], lv: [0, 0], bt: 0, ba: 0, k: v3(), kv: v3(), r: v3(), rv: v3(), dip: 0, dv: 0, tx: 0, tz: 0, air: 0, sl: 0 }); }
  climb() { this.dv -= .9; this.rv.x -= 2.2; this.rv.z += 1.2; }
  slid() { this.dv -= .5; this.rv.z += 1.4; }
  look(x, y) { this.lv[0] += x; this.lv[1] += y; }
  land(s) { this.dv -= clamp(s, 0, 10) * .1; }
  jump() { this.dv -= .25; }
  fired() { const a = this.f.ads, K = this.f.W.kick; this.kv.add(v3(rnd(-.06, .06) * (1 - a * .7), lerp(.12, .03, a), lerp(1.55, 1.15, a)).multiplyScalar(K)); this.rv.add(v3(lerp(2.1, .3, a), rnd(-.9, .9) * lerp(1, .22, a), rnd(-2.2, 2.2) * lerp(1, .5, a)).multiplyScalar(K)); this.rig.fire(lerp(1, .38, a)); }
  update(dt, now) {
    dt = Math.min(dt, .05); const f = this.f, a = smooth(0, 1, f.ads), hip = 1 - a, s = this.sway;
    for (const i of [0, 1]) { const t = clamp(this.lv[i] / Math.max(dt, .001) * .006, -1, 1); this.lv[i] = 0; s[i] = lerp(s[i], t, damp(11, dt)); }
    const sp = f.speed(); this.sl = lerp(this.sl, f.slide > 0 ? 1 : 0, damp(12, dt)); this.ba = lerp(this.ba, f.grounded && !(f.slide > 0) ? clamp(sp / R.RUN, 0, 1) * (1 + f.sprint * 1.1) : 0, damp(9, dt)); this.bt += dt * lerp(5.2, 9.3, Math.min(this.ba, 1.35)) * (sp > .3 ? 1 : .25);
    const bx = Math.sin(this.bt) * .011 * this.ba * lerp(1, .16, a), by = -Math.abs(Math.cos(this.bt)) * .01 * this.ba * lerp(1, .16, a), br = lerp(1, .22, a);
    const lv = f.v.clone().applyAxisAngle(Y, -f.yaw); this.tx = lerp(this.tx, lv.x / R.RUN, damp(8, dt)); this.tz = lerp(this.tz, lv.z / R.RUN, damp(8, dt)); this.air = lerp(this.air, f.grounded ? 0 : clamp(-f.v.y * .006, -.03, .04), damp(8, dt));
    const n = Math.ceil(dt / .004), h = dt / n;
    for (let i = 0; i < n; i++) { this.kv.addScaledVector(this.k, -420 * h).multiplyScalar(1 - 30 * h); this.k.addScaledVector(this.kv, h); this.rv.addScaledVector(this.r, -340 * h).multiplyScalar(1 - 24 * h); this.r.addScaledVector(this.rv, h); this.dv += (-this.dip * 150 - this.dv * 17) * h; this.dip += this.dv * h; }
    const g = this.rig; if (f.W.spin) g.sp = Math.max(g.sp, f.spin); const p = HIP.clone().lerp(v3(0, -g.sight.y, -.165), a), q = Math.sin(a * Math.PI);
    p.x += bx + Math.sin(now * .9) * .001 * br - s[0] * .022 * lerp(1, .12, a) + this.k.x - this.tx * .01 * hip;
    p.y += -.02 * q + by + Math.sin(now * 1.7) * .0016 * br + s[1] * .018 * lerp(1, .12, a) + this.k.y + this.dip * lerp(1, .35, a) + this.air * hip - (.006 * Math.abs(this.tz) + .012 * f.crouch) * hip;
    p.z += .015 * q + this.k.z + (this.tz * .01 + .01 * f.crouch) * hip;
    const w = lerp(1, .1, a), r = v3(.012 * hip + s[1] * .05 * w + this.r.x + by * 1.2 + this.air * 1.5 * hip, .035 * hip - s[0] * .07 * w + this.r.y + bx, -s[0] * .06 * w + this.r.z - this.tx * .045 * lerp(1, .25, a) + bx * 1.6 - .1 * f.crouch * hip), t = f.reload < 0 ? -1 : f.reload * 2.15 / f.W.rl;
    { const s = smooth(0, 1, f.sprint) * (t >= 0 ? .3 : 1), w = (f.sw / R.SWAP) ** 2, c = g.cyk, l = this.sl * hip; p.x += -.03 * s - .02 * l; p.y -= .045 * s + .34 * w - .012 * c + .01 * l; p.z += .05 * s + .02 * c; r.x += -.10 * s - 1.0 * w + .05 * c; r.y += .62 * s + .3 * w; r.z += .16 * s + .42 * l - .09 * c - .5 * w; }
    { const q = Math.sin(clamp(f.prone, 0, 1) * Math.PI) * hip, c = f.prone * Math.min(sp / R.PRONE, 1) * hip * Math.sin(now * 5.5); p.y -= .09 * q + .006 * Math.abs(c); p.x += .012 * c; r.x -= .30 * q; r.z += .38 * q + .07 * c; r.y += .05 * c; }
    if (t >= 0) { const k = key(t, [[0, 0], [.25, 1], [1.15, 1], [1.45, .55], [1.72, .55], [2.1, 0]]), b = key(t, [[.98, 0], [1.03, 1], [1.16, 0]]) + key(t, [[1.58, 0], [1.63, .8], [1.76, 0]]); p.x -= .035 * k; p.y += .055 * k + .012 * b; p.z += .02 * k + .006 * b; r.x += .3 * k + .05 * b; r.y += .16 * k; r.z -= .42 * k; }
    g.position.copy(p); g.rotation.set(r.x, r.y, r.z); g.reload(t); g.tick(dt); g.updateMatrix();
    this.pl.intensity = g.flash * 1.6; this.pl.position.copy(g.muzzle).applyMatrix4(g.matrix).add(v3(0, .06, .1));
    this.arm(1, g.wr.clone().applyMatrix4(g.matrix), v3(.27, -.42, .05)); this.arm(0, g.wl(v3()).applyMatrix4(g.matrix), v3(-.21, -.47, -.12));
  }
  arm(i, w, e) { const o = this.arms[i], y = e.sub(w).normalize(), x = y.clone().cross(BACK).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); o.position.copy(w).addScaledVector(y, .235); }
}

const UA = .29, FA = .25, TH = .43, SH = .415, m4 = new THREE.Matrix4();
const HB = [['Head', 'head', 's', .13, 0, .145, -.005], ['Torso', 'torso', 'b', .185, .22, .15, .20], ['Pelvis', 'torso', 'b', .175, .13, .135, 0], ...['L', 'R'].flatMap(s => [['UpperArm' + s, 'arm', 'c', .07, .02, -.29], ['ForeArm' + s, 'arm', 'c', .055, .02, -.26], ['Thigh' + s, 'leg', 'c', .095, 0, -.42], ['Shin' + s, 'leg', 'c', .072, 0, -.42]])];
export class Soldier {
  constructor(f, scene) {
    this.f = f; this.scene = scene; this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; scene.add(this.g); this.p = {}; this.c = f.cl; const K = this.K = CLASSES[this.c], S = this.s = K.s; this.g.scale.setScalar(S); const fig = !!handCol[this.c];
    const s = G.soldier.clone(true), all = []; s.traverse(o => { if (/^(Foot|Shin|Thigh|Head|ForeArm|Team|UpperArm|Torso|Pelvis)[LR]?$/.test(o.name)) all.push(o); });
    this.team = new THREE.MeshStandardMaterial({ color: COLORS[f.slot], emissive: COLORS[f.slot], emissiveIntensity: .5, roughness: .8 });
    if (fig) { const q = figGeo(this.c, f.slot); for (const o of all) if (!o.name.startsWith('Team')) { const n = o.name.replace(/[LR]$/, ''), a = new THREE.Group(), m = new THREE.Mesh(q[o.name] || q[n], PLAST); a.name = o.name; a.add(m); m.castShadow = m.receiveShadow = true; this.p[a.name] = a; } } else {
    for (const o of all) { o.removeFromParent(); this.p[o.name] = o; } for (const n in this.p) { const o = this.p[n]; for (const m of meshes(o)) { m.material = n.startsWith('Team') ? this.team : m.material.name.includes('lens') ? M.lens : M.vert; m.castShadow = m.receiveShadow = true; } }
    for (const c of ['L', 'R']) { const t = this.p['Team' + c]; t.position.set(0, 0, 0); t.quaternion.identity(); this.p['UpperArm' + c].add(t); delete this.p['Team' + c]; } }
    for (const n in this.p) this.g.add(this.p[n]);
    this.rig = new GunRig(false, f.w, f.kit); this.sl = 0; this.g.add(this.rig); this.ph = 0; this.mx = this.mz = 0; this.hy = 0; this.air = 0; this.fl = 0; this.rc = 0; this.dead = false; this.life = 9; this.pole = {};
    this.ghost(f.kind === 'local'); mobile(this.g);
    if (K.glide) { const c = this.toile = new THREE.Mesh(canopy(), [M.toile, this.team]); c.visible = false; c.castShadow = true; mobile(c); scene.add(c); this.tk = 0; }
  }
  // corps du joueur local : invisible, mais il garde son ombre
  ghost(on) { this.isGhost = on; this.g.traverse(o => { if (o.isMesh) { o.userData.m ??= o.material; o.material = on ? GH : o.userData.m; if (!Q.has('vieux')) o.layers.mask = on ? 1 << MOBILE : 1 | 1 << MOBILE; } }); this.rig.glass.traverse(o => { o.visible = !on; }); }
  shot() { this.rc = 1; if (!this.isGhost) this.rig.fire(); }
  pose(dt) {
    if (this.dead) return; const f = this.f, S = this.s; dt = Math.min(dt, .05); this.g.position.copy(f.vis); const yaw = f.aimYaw(), pit = f.aimPitch(); this.g.rotation.set(0, yaw, 0);
    const lv = f.v.clone().applyAxisAngle(Y, -yaw), k = damp(14, dt); this.mx = lerp(this.mx, lv.x, k); this.mz = lerp(this.mz, lv.z, k); const sp = Math.hypot(this.mx, this.mz) / S, run = clamp(sp / R.RUN, 0, 1);
    if (this.toile) { this.tk = toward(this.tk, f.glide ? 1 : 0, dt * 5); this.toile.visible = this.tk > .01; if (this.toile.visible) { const k = this.tk, w = Math.sin(performance.now() * .004) * .06; this.toile.position.set(f.vis.x, f.vis.y + 1.15, f.vis.z); this.toile.rotation.set(-lv.z * .02 + w, yaw, -lv.x * .02 + w * .7); this.toile.scale.set(k * k, .35 + .65 * k, k * k); } }
    this.air = toward(this.air, f.grounded ? 0 : 1, dt * 7); this.fl = toward(this.fl, 0, dt * 5); this.rc = toward(this.rc, 0, dt * 12);
    const slk = this.sl = lerp(this.sl, f.slide > 0 ? 1 : 0, damp(13, dt)); const st = lerp(.55, 1.02, run) * (1 + clamp(sp - R.RUN, 0, 3) * .1); this.ph = (this.ph + dt * sp / (2 * st)) % 1; const cr = smooth(0, 1, f.crouch), pr = smooth(0, 1, f.prone), T = Math.PI * 2, bob = Math.abs(Math.sin(this.ph * T)) * .035 * run;
    // allongé : le corps suit la pente du sol derrière, et replie les jambes contre un mur
    let gh = 0, gf = 0, room = 2; if (pr > .01) { const b = v3(Math.sin(yaw), 0, Math.cos(yaw)), W = f.g.world, at = d => { const h = W.ray(f.vis.clone().addScaledVector(b, d).add(v3(0, .8, 0)), v3(0, -1, 0), 1.6); return h ? clamp(h.p.y - f.vis.y, -.45, .45) : 0; }; gh = at(.6); gf = at(1.35); const h = W.ray(f.vis.clone().add(v3(0, .3 + gh * .5, 0)), b, 1.6); if (h) room = h.d; }
    this.gh = lerp(this.gh || 0, gh, k); this.gf = lerp(this.gf || 0, gf, k); this.room = lerp(this.room ?? 2, room, k);
    let lean = lerp(lerp(.1, .42, cr) + clamp(-this.mz / R.RUN, -.5, 1) * .1 + f.sprint * .22 - pit * .12, -.36, slk); lean = lerp(lean, Math.acos(clamp((.085 - this.gh * .85) / .48, -.7, .7)), pr); const neck = v3(0, f.eye / S - .115 - (.02 * run - bob) * (1 - pr), lerp(-.05 - .1 * cr, .02, pr)), tor = neck.clone().addScaledVector(v3(0, Math.cos(lean), -Math.sin(lean)), -.48), pl = -lean * lerp(.3, 1, pr), pel = tor.clone().add(v3(0, -.09, .015).applyAxisAngle(X, pl * pr));
    let hy = -.3; if (sp > .5) { let a = Math.atan2(-this.mx, -this.mz); if (Math.abs(a) > Math.PI / 2) a = wrap(a + Math.PI); hy = clamp(a, -.9, .9) * .75; } hy *= 1 - pr; this.hy += wrap(hy - this.hy) * damp(10, dt);
    this.put('Pelvis', pel, qE(pl, this.hy, Math.sin(this.ph * T) * lerp(.04 * run, .10 * Math.min(sp, 1), pr)));
    const tq = new THREE.Quaternion().setFromAxisAngle(X, -lean).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -.6 * (1 - .75 * pr))); this.put('Torso', tor, tq); this.put('Head', neck, qE(pit * .75 + this.fl * .25, 0, -.1 - this.fl * .15));
    const rt = f.reload < 0 ? -1 : f.reload * 2.15 / f.W.rl, low = rt >= 0 ? key(rt, [[0, 0], [.25, 1], [1.7, 1], [2.1, 0]]) : 0, rq = new THREE.Quaternion().setFromAxisAngle(X, pit + this.rc * .02), g = this.rig;
    g.position.copy(neck).add(v3(0, -.05, .02)).add(v3(.075, .015, -.27 + .11 * pr + this.rc * .025).applyQuaternion(rq)); g.quaternion.copy(rq).multiply(qE(.25 * low - .25 * f.sprint, .5 * f.sprint, -.35 * low)); g.reload(rt); g.tick(dt); g.updateMatrix();
    const hq = new THREE.Quaternion().setFromAxisAngle(Y, this.hy);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'R' : 'L', sh = v3(s * (.205 - .02 * pr), .355 + .05 * pr, 0).applyQuaternion(tq).add(tor), w = (s > 0 ? g.wr.clone() : g.wl(v3())).applyMatrix4(g.matrix); this.ik('UpperArm' + n, 'ForeArm' + n, sh, w, UA, FA, v3(s * lerp(.8, 1.5, pr), lerp(-1, -.35, pr), lerp(.35, .1, pr)), true);
      const hip = v3(s * .098, -.05, 0).applyAxisAngle(X, pl * pr).applyQuaternion(hq).add(pel), ph = (this.ph + (s > 0 ? 0 : .5)) % 1, S = .56; let k, lift = 0; if (ph < S) k = lerp(1, -1, ph / S); else { const u = (ph - S) / (1 - S); k = lerp(-1, 1, smooth(0, 1, u)); lift = Math.sin(u * Math.PI); }
      const mv = clamp(sp / 1.2, 0, 1), idle = 1 - mv, amp = st * .5 * mv * lerp(1, .7, cr), dx = sp > .3 ? this.mx / sp : 0, dz = sp > .3 ? this.mz / sp : 0;
      const ft = v3(s * lerp(.105, .15, idle), 0, (s < 0 ? -.13 : .15) * idle * (1 + .6 * cr)).applyQuaternion(hq); ft.x += dx * k * amp; ft.z += dz * k * amp + pel.z * .3; ft.y = .078 + lift * lerp(.1, .26, run) * mv;
      const toe = (ph >= S ? lift * .7 : 0) * run + (ph < S ? Math.max(-k - .5, 0) * .8 * run : 0); ft.lerp(hip.clone().add(v3(s * .03, s > 0 ? -.62 : -.7, s > 0 ? .16 : -.06)), smooth(0, 1, this.air)); // glissade : à genoux, tibias au sol, buste en arrière
      if (slk > .01) { const d = clamp(hip.y - .10, .02, TH * .98); ft.lerp(v3(s * .19, .085, hip.z - Math.sqrt(TH * TH - d * d) + SH * .985), slk); }
      // reptation : une jambe pousse pendant que l'autre remonte
      const cw = Math.max(Math.sin((this.ph + (s > 0 ? 0 : .5)) * T), 0) * Math.min(sp / 1.2, 1); if (pr > .01) ft.lerp(v3(s * (.15 + .10 * cw), .085 + this.gf, hip.z + clamp(this.room - hip.z - .12, .1, .80 - .30 * cw)), pr);
      this.ik('Thigh' + n, 'Shin' + n, hip, ft, TH, SH, v3(s * lerp(lerp(.18, .10, slk), 1.4, pr), -.15 * pr, lerp(-1, -.25, pr)).applyQuaternion(hq), false); const c = this.p['Shin' + n], an = v3(0, -SH, 0).applyQuaternion(c.quaternion).add(c.position);
      this.put('Foot' + n, an, new THREE.Quaternion().setFromAxisAngle(Y, this.hy - s * .12).multiply(new THREE.Quaternion().setFromAxisAngle(X, lerp(lerp(-toe - .4 * this.air * (1 - pr), -2.35, slk), -2.2, pr))));
    }
    this.g.updateMatrixWorld(true);
  }
  put(n, p, q) { const o = this.p[n]; o.position.copy(p); o.quaternion.copy(q); }
  ik(u, l, a, c, l1, l2, pole, arm) { const d = c.clone().sub(a), len = clamp(d.length(), .08, l1 + l2 - .004), n = d.normalize(), pr = pole.addScaledVector(n, -pole.dot(n)).normalize(), x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)), e = a.clone().addScaledVector(n, x).addScaledVector(pr, h), z = a.clone().addScaledVector(n, len); this.limb(u, a, e, pr, arm); this.limb(l, e, z, pr, arm); }
  limb(n, a, b, pole, arm) { const y = a.clone().sub(b).normalize(), z = pole.clone(); if (!arm) z.negate(); z.addScaledVector(y, -z.dot(y)).normalize(); const o = this.p[n]; o.position.copy(a); o.quaternion.setFromRotationMatrix(m4.makeBasis(y.clone().cross(z), y, z)); this.pole[n] = [z, arm]; }
  // impact d'un tir sur le corps
  hit(o, d, max) {
    let best = null; const l = v3(), e = v3(), inv = new THREE.Matrix4();
    if (v3().copy(this.f.vis).setY(this.f.vis.y + .9).sub(o).cross(d).length() > 1.5 + this.f.prone) return null;
    for (const h of HB) { const ob = this.p[h[0]]; inv.copy(ob.matrixWorld).invert(); l.copy(o).applyMatrix4(inv); e.copy(d).transformDirection(inv); let t = -1; if (h[2] === 's') t = sph(l, e, h[4], h[5], h[6], h[3]); else if (h[2] === 'b') t = box(l, e, h[3], h[4], h[5], h[6]); else t = cap(l, e, h[4], h[5], h[3]); t *= this.s; if (t > 0 && t < max && (!best || t < best.d)) best = { d: t, part: h[1] }; }
    return best;
  }
  // chute : points reliés par des distances fixes, posés sur le décor
  ragdoll(dir, part, vel, world) {
    this.dead = true; this.ghost(false); this.w = world; this.toile?.removeFromParent(); if (this.K.eclats) return this.burst(dir, part, vel, world); this.rig.fl.forEach(q => q.visible = false); this.g.updateMatrixWorld(true); const W = (n, p) => p.applyMatrix4(this.p[n].matrixWorld), P = this.pt = {}, add = (n, p, r) => P[n] = { p, o: p.clone(), r };
    add('neck', W('Head', v3(0, 0, 0)), .1); add('head', W('Head', v3(0, .17, 0)), .13); add('pel', W('Pelvis', v3(0, 0, 0)), .13);
    for (const s of ['L', 'R']) { const k = s === 'L' ? -1 : 1; add('sh' + s, W('UpperArm' + s, v3()), .08); add('el' + s, W('ForeArm' + s, v3()), .06); add('wr' + s, W('ForeArm' + s, v3(0, -FA, 0)), .05); add('hi' + s, W('Thigh' + s, v3()), .1); add('kn' + s, W('Shin' + s, v3()), .08); add('an' + s, W('Shin' + s, v3(0, -SH, 0)), .07); }
    this.st = []; const L = (a, b, k = 1) => this.st.push([P[a], P[b], P[a].p.distanceTo(P[b].p), k]), body = ['neck', 'pel', 'shL', 'shR', 'hiL', 'hiR']; for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) L(body[i], body[j]);
    L('neck', 'head'); L('head', 'shL', .5); L('head', 'shR', .5); for (const s of ['L', 'R']) { L('sh' + s, 'el' + s); L('el' + s, 'wr' + s); L('hi' + s, 'kn' + s); L('kn' + s, 'an' + s); }
    const h = 1 / 60; for (const n in P) { const v = vel.clone().multiplyScalar(.8), up = /neck|head|sh/.test(n); v.addScaledVector(dir, part === 'head' ? (n === 'head' ? 5 : up ? 2 : .5) : up ? 3 : 1); v.x += rnd(-.3, .3); v.z += rnd(-.3, .3); P[n].o.addScaledVector(v, -h); }
    this.gun = { p: this.rig.getWorldPosition(v3()), v: vel.clone().multiplyScalar(.7).addScaledVector(dir, 1.2).add(v3(0, 1, 0)), q: this.rig.getWorldQuaternion(new THREE.Quaternion()), w: v3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), on: true }; this.acc = 0; this.still = 0;
    for (const o of [...Object.values(this.p), this.rig]) { this.scene.attach(o); } for (const s of ['L', 'R']) { const hd = s === 'L' ? this.rig.hl : this.rig.hr; this.p['ForeArm' + s].attach(hd); this.p['Shin' + s].attach(this.p['Foot' + s]); }
    this.rag(0);
  }
  // Briko : chaque brique part de son côté
  burst(dir, part, vel, world) {
    this.g.updateMatrixWorld(true); const L = [], q = new THREE.Quaternion(), s = v3(); this.life = 5; this.bits = [];
    for (const n in this.p) { const h = this.p[n].children[0], k = part === 'head' && n === 'Head' ? 2 : 1; for (const c of pieces(h.geometry, n === 'Torso' ? 5 : n === 'Head' ? 3 : 2)) { const m = new THREE.Mesh(c.g, PLAST); m.position.copy(c.o).applyMatrix4(h.matrixWorld); h.matrixWorld.decompose(v3(), q, s); m.quaternion.copy(q); m.scale.setScalar(this.s); m.userData.s0 = this.s; m.castShadow = m.receiveShadow = true; mobile(m); this.scene.add(m); this.bits.push(m); L.push({ m, r: c.r * this.s * k }); } }
    this.rig.fl.forEach(q => q.visible = false); this.scene.attach(this.rig); L.push({ m: this.rig, r: .06 }); this.rig.userData.s0 = this.s; for (const h of [this.rig.hl, this.rig.hr]) h.visible = false; this.g.removeFromParent(); this.sh = new Shatter(world, L, vel, dir);
  }
  rag(dt) {
    if (this.sh) { this.life -= dt; this.sh.tick(Math.min(dt, .033), clamp(this.life / .6, 0, 1)); return this.life > 0; }
    const P = this.pt, h = 1 / 60; this.life -= dt; this.acc = Math.min(this.acc + dt, .05); const o = v3(), d = v3();
    while (this.acc >= h && this.still < 40) {
      this.acc -= h; let mv = 0;
      for (const n in P) { const q = P[n], v = q.p.clone().sub(q.o).multiplyScalar(.985); q.o.copy(q.p); v.y -= R.GRAVITY * h * h; q.p.add(v); mv = Math.max(mv, v.length()); }
      for (let it = 0; it < 8; it++) for (const [a, b, l, k] of this.st) { d.subVectors(b.p, a.p); const c = d.length() || 1e-4; d.multiplyScalar((c - l) / c * .5 * k); a.p.add(d); b.p.sub(d); }
      for (const n in P) { const q = P[n]; d.subVectors(q.p, q.o); const l = d.length(); o.copy(q.o); if (l > 1e-5) { const r = this.w.ray(o, d.clone().divideScalar(l), l + q.r); if (r) { const pen = l + q.r - r.d, c = -d.dot(r.n) / l; if (pen > 0 && c > .05) q.p.addScaledVector(r.n, pen * c); } } const g = this.w.ray(o.copy(q.p).setY(q.p.y + .3), v3(0, -1, 0), .3 + q.r); if (g) { q.p.y = g.p.y + q.r; q.o.x = lerp(q.o.x, q.p.x, .45); q.o.z = lerp(q.o.z, q.p.z, .45); q.o.y = q.p.y; } }
      this.still = mv < .004 ? this.still + 1 : 0;
      const g = this.gun; if (g.on) { g.v.y -= R.GRAVITY * h; const s = g.v.length() * h, r = this.w.ray(g.p, g.v.clone().normalize(), s + .06); if (r) { if (r.n.y > .5) { g.on = Math.abs(g.v.y) > 2; g.v.y *= -.25; g.v.x *= .5; g.v.z *= .5; g.w.multiplyScalar(.4); g.p.copy(r.p).addScaledVector(r.n, .05); if (!g.on) { const f = v3(0, 0, -1).applyQuaternion(g.q); f.addScaledVector(r.n, -f.dot(r.n)).normalize(); const y = r.n.clone().cross(f); g.q.setFromRotationMatrix(m4.makeBasis(r.n, f.clone().cross(r.n).negate(), f.negate())); } } else g.v.addScaledVector(r.n, -1.4 * g.v.dot(r.n)); } else g.p.addScaledVector(g.v, h); if (g.on) { const a = g.w.length() * h; if (a > 1e-5) g.q.premultiply(new THREE.Quaternion().setFromAxisAngle(g.w.clone().normalize(), a)); } if (g.p.y < -30) g.on = false; }
    }
    const x = P.shR.p.clone().sub(P.shL.p).normalize(), up = P.neck.p.clone().sub(P.pel.p).normalize(), z = x.clone().cross(up).normalize(); x.copy(up).cross(z); const B = (n, p, y, zz) => { const o = this.p[n]; const xx = y.clone().cross(zz).normalize(); o.position.copy(p); o.quaternion.setFromRotationMatrix(m4.makeBasis(xx, y, xx.clone().cross(y))); };
    B('Torso', P.neck.p.clone().addScaledVector(up, -.48 * this.s), up, z); const hx = P.hiR.p.clone().sub(P.hiL.p).normalize(), hz = hx.cross(up).normalize(); B('Pelvis', P.pel.p, up, hz); B('Head', P.neck.p, P.head.p.clone().sub(P.neck.p).normalize(), z);
    for (const s of ['L', 'R']) for (const [n, a, b, arm] of [['UpperArm', 'sh', 'el', 1], ['ForeArm', 'el', 'wr', 1], ['Thigh', 'hi', 'kn', 0], ['Shin', 'kn', 'an', 0]]) { const y = P[a + s].p.clone().sub(P[b + s].p).normalize(), zz = (arm ? z : hz).clone(); zz.addScaledVector(y, -zz.dot(y)); if (zz.lengthSq() < .02) zz.copy(up).addScaledVector(y, -up.dot(y)); B(n + s, P[a + s].p, y, zz.normalize()); }
    this.rig.position.copy(this.gun.p); this.rig.quaternion.copy(this.gun.q); return this.life > 0;
  }
  remove() { this.toile?.removeFromParent(); for (const b of this.bits || []) b.removeFromParent(); this.g.removeFromParent(); for (const n in this.p) this.p[n].removeFromParent(); this.rig.removeFromParent(); this.team.dispose(); }
}
// parachute : huit panneaux gonflés, liserés à la couleur du joueur, et ses suspentes
let _cano = null; function canopy() {
  if (_cano) return _cano; const N = 16, M = 6, P = [], I = [], J = [], r = 1.55, at = (i, j) => { const a = i / N * Math.PI * 2, t = j / M * 1.25, k = 1 + .05 * Math.abs(Math.sin(a * 4)) * (j / M); return [Math.cos(a) * Math.sin(t) * r * k, 1.35 + Math.cos(t) * r * .75, Math.sin(a) * Math.sin(t) * r * k]; };
  const quad = (L, a, b, c, d) => { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); L.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) quad(j === M - 1 || i % 4 === 0 && j > 0 ? J : I, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  for (let i = 0; i < N; i += 2) { const a = at(i, M), b = [.16 * (i < N / 4 || i > N * .75 ? 1 : -1), .05, 0], w = .012; quad(I, a, [a[0] + w, a[1], a[2] + w], [b[0] + w, b[1], b[2] + w], b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([...I, ...J]); g.addGroup(0, I.length, 0); g.addGroup(I.length, J.length, 1); g.computeVertexNormals(); return _cano = g;
}
function sph(o, d, x, y, z, r) { const a = o.x - x, b = o.y - y, c = o.z - z, q = a * d.x + b * d.y + c * d.z, k = q * q - (a * a + b * b + c * c - r * r); return k < 0 ? -1 : -q - Math.sqrt(k); }
function box(o, d, x, y, z, cy) { let a = -1e9, b = 1e9; for (const [p, q, h] of [[o.x, d.x, x], [o.y - cy, d.y, y], [o.z, d.z, z]]) { if (Math.abs(q) < 1e-7) { if (Math.abs(p) > h) return -1; continue; } let u = (-h - p) / q, w = (h - p) / q; if (u > w) [u, w] = [w, u]; a = Math.max(a, u); b = Math.min(b, w); } return a > b ? -1 : a; }
function cap(o, d, y0, y1, r) { let t = -1; const a = d.x * d.x + d.z * d.z, b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - r * r, k = b * b - a * c; if (a > 1e-8 && k >= 0) { const u = (-b - Math.sqrt(k)) / a, y = o.y + d.y * u; if (y <= y0 && y >= y1) return u; } for (const y of [y0, y1]) { const u = sph(o, d, 0, y, 0, r); if (u > 0 && (t < 0 || u < t)) t = u; } return t; }
