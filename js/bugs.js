// Insectes : pièces modélisées dans Blender, pattes posées au sol par calcul, dessin groupé par pièce.
// Repère d'un insecte : avant = -Z, haut = +Y, origine au sol sous le corps.
import { MOBILE } from './ombres.js'; import * as THREE from 'three';
import { colis, fine, tex } from './world.js'; import { Vers, hitVer } from './ver.js';
import { v3, lerp, clamp, smooth, damp, rnd, toward, R } from './core.js';
const SP = ['fourmi', 'cafard', 'araignee', 'guepe'], X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);
const MAX = { femur: 420, tibia: 420, tarsus: 420, scape: 120, funicle: 120, antenne: 240, mandR: 70, mandL: 70, aile: 120, ailb: 120 };

// H : hauteur du corps, hips / feet : attaches et appuis d'un côté (x, y, z), L : longueurs, k : taille de chaque paire, hit : ellipsoïdes touchables
export const RIG = {
  ver: { H: 1.5 },
  fourmi: { H: .44, stride: .55, lift: .16, head: [0, .04, -.26], abd: [0, -.01, .37], mand: [.045, -.05, -.345], mdir: 0, ant: [.055, .07, -.29], L: [.42, .38, .36], hips: [[.135, -.145, -.13], [.135, -.145, .02], [.135, -.145, .14]], feet: [[.50, 0, -.56], [.68, 0, .06], [.56, 0, .72]], k: [.92, .98, 1.22],
    hit: [['head', 0, .03, -.44, .19, .17, .24], ['torso', 0, .03, -.02, .15, .17, .32], ['torso', 0, .02, .67, .23, .22, .34]] },
  cafard: { H: 1.22, stride: 2.3, lift: .55, head: [0, .14, -1.62], abd: null, mand: [.14, -.98, -1.41], mdir: -1.08, ant: [.30, -.10, -1.36], L: [1.68, 2.0, 1.64], hips: [[1.28, -.56, -1.35], [1.34, -.56, -.35], [1.36, -.56, .65]], feet: [[2.35, 0, -3.1], [3.25, 0, .1], [2.75, 0, 3.5]], k: [.80, .98, 1.28], wing: [.10, .36, -1.45],
    hit: [['head', 0, .12, -2.3, 1.35, .62, 1.15], ['torso', 0, .05, .2, 1.5, .55, 2.0], ['torso', 0, .05, 2.4, 1.15, .45, 1.9]] },
  araignee: { H: 1.5, stride: 3.0, lift: .9, legs: 4, head: null, abd: [0, .15, 1.12], mand: [.24, .10, -1.08], mdir: 0, L: [2.6, 2.6, 2.5], hips: [[.93, -.12, -.75], [1.17, -.12, -.17], [1.12, -.12, .35], [.79, -.12, .88]], feet: [[3.5, 0, -4.4], [4.9, 0, -1.7], [4.8, 0, 1.5], [3.4, 0, 4.7]], k: [1.06, .97, .88, 1.14],
    hit: [['head', 0, .15, -.55, .95, .75, .85], ['torso', 0, .1, .5, 1.0, .6, .8], ['torso', 0, .15, 2.5, 1.35, 1.25, 1.6]] },
  guepe: { H: .8, stride: .8, lift: .2, fly: true, head: [0, -.02, -.60], abd: [0, -.08, .80], mand: [.10, -.30, -.30], mdir: -1.2, ant: [.095, .07, -.35], L: [.72, .74, .80], hips: [[.36, -.50, -.28], [.36, -.50, .05], [.36, -.50, .32]], feet: [[.55, -.95, -.45], [.75, -1.0, .35], [.55, -1.0, 1.15]], k: [.85, .95, 1.25], wing: [.34, .30, -.18],
    hit: [['head', 0, -.02, -.80, .48, .46, .34], ['torso', 0, 0, 0, .5, .46, .68], ['torso', 0, -.15, 1.6, .52, .48, .98]] }
};
// c : teinte, s : taille, hs / as : grosseur de la tête et de l'abdomen, nw : sans ailes
const G = {};
// ailes transparentes : nervures dessinées, reflets irisés
function wingTex(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), fan = kind === 'cafard'; g.clearRect(0, 0, 512, 256);
  const P = new Path2D(fan ? 'M4 40 C120 4 380 0 500 50 C516 110 400 250 230 252 C120 250 30 120 4 40Z' : 'M4 60 C120 30 380 10 480 50 C520 80 505 130 440 165 C330 215 160 190 90 130 C50 96 20 84 4 60Z');
  g.fillStyle = fan ? 'rgba(190,120,60,.34)' : 'rgba(200,150,80,.26)'; g.fill(P); g.save(); g.clip(P); g.strokeStyle = fan ? 'rgba(70,30,10,.85)' : 'rgba(45,25,10,.95)'; g.lineCap = 'round';
  if (fan) { for (let i = 0; i < 17; i++) { const a = -.08 + i * .105; g.lineWidth = i % 2 ? 1.6 : 3; g.beginPath(); g.moveTo(4, 40); g.quadraticCurveTo(4 + Math.cos(a) * 260, 40 + Math.sin(a) * 230, 4 + Math.cos(a * 1.05) * 540, 40 + Math.sin(a * 1.05) * 540); g.stroke(); } g.lineWidth = 1; for (let r = 40; r < 520; r += 26) { g.beginPath(); g.arc(4, 40, r, -.1, 1.6); g.stroke(); } }
  else { g.lineWidth = 7; g.beginPath(); g.moveTo(4, 58); g.bezierCurveTo(120, 32, 380, 14, 480, 52); g.stroke(); g.lineWidth = 4; for (const q of [[4, 60, 120, 60, 260, 62, 420, 60], [4, 62, 100, 80, 220, 110, 330, 178], [60, 72, 160, 76, 260, 110, 470, 118], [140, 62, 180, 100, 160, 130, 210, 185], [260, 62, 262, 90, 250, 110, 246, 132], [340, 58, 342, 84, 336, 100, 330, 112], [390, 60, 400, 90, 402, 110, 398, 160], [320, 112, 330, 130, 350, 150, 360, 180]]) { g.beginPath(); g.moveTo(q[0], q[1]); g.bezierCurveTo(...q.slice(2)); g.stroke(); } }
  g.restore(); g.lineWidth = 3; g.stroke(P); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function wingGeo(l, w, y0) { const g = new THREE.PlaneGeometry(1, 1, 8, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = .5 - p.getY(i); p.setXYZ(i, u * l, Math.sin(u * 3) * l * .03 - v * v * w * .12, (v - y0) * w); } g.computeVertexNormals(); return g; }
let loadP = null;
// hologramme du briefing : une teinte d'instance très forte (jamais atteinte en jeu) change la bête en image lumineuse
// créature dorée : une teinte rouge très forte (jamais atteinte non plus) la change en or poli, qui renvoie le décor
const OR = 'if(vColor.r>20.&&vColor.b<1.)', dore = f => f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${OR}{float l=dot(diffuseColor.rgb/vColor.r,vec3(1.));diffuseColor.rgb=vec3(1.,.44,.045)*clamp(.45+l*2.2,.45,1.1);metalnessFactor=1.;roughnessFactor=clamp(roughnessFactor*.5,.13,.32);}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${OR}{float r=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);totalEmissiveRadiance+=vec3(1.,.42,.03)*(.05+.9*r+(vColor.r/30.-1.)*.35);}`);
export const holo = (m, tj) => { m.onBeforeCompile = s => { if (!tj) s.fragmentShader = dore(s.fragmentShader); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${tj ? '{' : 'if(vColor.b>20.){'}float hf=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.7),hl=fract(gl_FragCoord.y*.17);if(hl<.22)discard;outgoingLight=vec3(.05,.42,.85)*(.10+2.1*hf)+vec3(.02,.10,.18);}\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'holo' + !!tj; return m; };
// images décodées à côté du jeu ; on n'attend que celles des espèces de la mission
const IMG = {}; export const loadBugs = async (voulu = []) => { await (loadP ||= charge()); await Promise.all(voulu.flatMap(n => IMG[n] || [])); };
const charge = () => Promise.all(SP.map(async n => {
  const T = (k, s) => { const t = new THREE.Texture(); (IMG[n] ||= []).push(fine(`assets/bugs/${n}_${k}.webp`).then(b => { t.image = b; t.needsUpdate = true; }).catch(() => {})); t.flipY = false; if (s) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const s = (await colis(`assets/bugs/${n}.bin`)).scene, orm = T('orm'), o = { map: T('albedo', true), normalMap: T('normal'), roughnessMap: orm, aoMap: orm, roughness: 1, metalness: 0 }; s.updateMatrixWorld(true);
  const m = n === 'cafard' || n === 'fourmi' ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: n === 'cafard' ? .55 : .3, clearcoatRoughness: .22 }) : new THREE.MeshStandardMaterial(o); holo(m); const g = G[n] = { m, parts: {} };
  s.traverse(q => { if (q.isMesh) { q.geometry.applyMatrix4(q.matrixWorld); g.parts[q.name] = q.geometry; } });
  if (n === 'guepe' || n === 'cafard') { const w = new THREE.MeshPhysicalMaterial({ map: wingTex(n), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: .22, metalness: 0, iridescence: .9, iridescenceIOR: 1.5, iridescenceThicknessRange: [180, 420] }); g.wm = w; if (n === 'guepe') { g.parts.aile = wingGeo(2.5, 1.0, .25); g.parts.ailb = wingGeo(1.7, .8, .25); } else g.parts.aile = wingGeo(5.2, 3.6, .16); }
}));

const DORE = [30, 0, 0], _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _c = new THREE.Color(), ONE = v3(1, 1, 1), _s = v3();
// objets de calcul réutilisés d'un insecte à l'autre : rien n'est créé pendant le jeu (remis à zéro au début de draw, ne jamais en garder un après)
const VS = [], QS = [], MS = []; let iv = 0, iq = 0, im = 0;
const V = (x = 0, y = 0, z = 0) => (VS[iv] ||= new THREE.Vector3(), VS[iv++].set(x, y, z)), cv = a => V(a.x, a.y, a.z), Qn = () => (QS[iq] ||= new THREE.Quaternion(), QS[iq++].set(0, 0, 0, 1)), M4 = () => MS[im++] ||= new THREE.Matrix4(), mul = (a, b) => M4().multiplyMatrices(a, b), _e = new THREE.Euler();
const mk = (x, y, z, q, s = 1) => M4().compose(V(x, y, z), q || Qn(), typeof s === 'number' ? V(s, s, s) : s);
const eu = (x, y, z) => Qn().setFromEuler(_e.set(x, y, z, 'YXZ'));
// segment de a vers b, dos tourné vers « out »
function seg(a, b, out, sx, len) { const y = cv(a).sub(b), l = y.length() || 1e-4; y.divideScalar(l); const z = cv(out).addScaledVector(y, -out.dot(y)).normalize(), x = cv(y).cross(z); return M4().makeBasis(x.multiplyScalar(sx), y.multiplyScalar(l / len), z.multiplyScalar(sx)).setPosition(a); }

// yeux qui brillent la nuit : position sur la tête (ou le corps), taille
const YEUX = { fourmi: [.138, .045, -.168, .035], cafard: [.55, .10, -.55, .10], araignee: [.20, .42, -1.02, .14], guepe: [.30, .06, -.16, .11] };
export class Zoo {
  constructor(scene) { this.scene = scene; this.nuit = 0; this.pool = {}; const y = this.yeux = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a10, fog: false }), 180); y.frustumCulled = false; y.count = 0; scene.add(y); for (const n of SP) for (const k in G[n].parts) { const w = k.startsWith('ail'), o = new THREE.InstancedMesh(G[n].parts[k], w ? G[n].wm : G[n].m, MAX[k.replace('_lo', '')] || 70); o.layers.enable(MOBILE); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count * 3).fill(1), 3); o.frustumCulled = false; o.castShadow = !w && !/^(funicle|antenne)/.test(k); o.receiveShadow = !w; o.count = 0; o.visible = false; if (w) o.renderOrder = 4; scene.add(o); this.pool[n + k] = o; } this.f = 0;
    // repérage : silhouettes rouges visibles à travers les murs, et un point rouge pour celles qui sont loin
    this.rm = new THREE.MeshBasicMaterial({ color: new THREE.Color(.95, 0, 0), transparent: true, depthTest: false, depthWrite: false, fog: false }); this.rouge = {}; for (const n of SP) for (const k in G[n].parts) if (!k.startsWith('ail') && (k.endsWith('_lo') || !G[n].parts[k + '_lo'])) { const o = new THREE.InstancedMesh(G[n].parts[k], this.rm, MAX[k.replace('_lo', '')] || 70); o.frustumCulled = false; o.count = 0; o.visible = false; o.renderOrder = 8; scene.add(o); this.rouge[n + k] = o; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3)); this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: tex('glow.png', true), color: new THREE.Color(2, .02, .01), size: 34, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); this.pts.frustumCulled = false; this.pts.visible = false; this.pts.renderOrder = 8; scene.add(this.pts); }
  avecVer() { this.ver ||= new Vers(this.scene); }
  begin() { this.ver?.begin(); this.yeux.count = 0; for (const k in this.pool) this.pool[k].count = 0; for (const k in this.rouge) this.rouge[k].count = 0; this.np = 0; this.f++; }
  end() { this.ver?.end(); { const a = .5 + .5 * Math.sin(performance.now() * .0135), P = this.pts; this.rm.opacity = .08 + .72 * a; P.material.opacity = .15 + .85 * a; P.visible = this.np > 0; if (this.np) { P.geometry.setDrawRange(0, this.np); P.geometry.attributes.position.needsUpdate = true; } for (const k in this.rouge) { const o = this.rouge[k]; o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; } } const y = this.yeux; y.visible = y.count > 0; if (y.count) { y.instanceMatrix.clearUpdateRanges(); y.instanceMatrix.addUpdateRange(0, y.count * 16); y.instanceMatrix.needsUpdate = true; y.material.color.setRGB(1.9 * this.nuit, .07 * this.nuit, .01 * this.nuit); } for (const k in this.pool) { const o = this.pool[k]; o.visible = o.count > 0; if (o.count) { o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, o.count * 16); o.instanceMatrix.needsUpdate = true; o.instanceColor.clearUpdateRanges(); o.instanceColor.addUpdateRange(0, o.count * 3); o.instanceColor.needsUpdate = true; } } }
  remove() { this.ver?.remove(); this.yeux.removeFromParent(); this.yeux.dispose(); for (const k in this.pool) { this.pool[k].removeFromParent(); this.pool[k].dispose(); } for (const k in this.rouge) { this.rouge[k].removeFromParent(); this.rouge[k].dispose(); } this.pts.removeFromParent(); this.pts.geometry.dispose(); this.pts.material.dispose(); this.rm.dispose(); }
  put(n, k, m, c) { if (this.rg) { const r = this.rouge[n + k + '_lo'] || this.rouge[n + k]; if (r && r.count < r.instanceMatrix.count) r.setMatrixAt(r.count++, m); } const o = this.pool[n + k + (this.lo && !k.startsWith('ail') ? '_lo' : '')]; if (!o || o.count >= o.instanceMatrix.count) return; o.setMatrixAt(o.count, m); o.setColorAt(o.count, c); o.count++; }
  // b : { T (type), p, q, v, st, stT, k (croissance), dead, curl, fl, ph, look } ; les valeurs d'animation restent dans b.a
  draw(b, dt, world, near, lo) {
    this.rg = !!b.rg && !b.dead; if (this.rg && this.np < 64) { const c = b.c || b.p; this.pts.geometry.attributes.position.setXYZ(this.np++, c.x, c.y, c.z); }
    if (b.T.sp === 'ver') { (this.ver ||= new Vers(this.scene)).draw(b, dt); return; } this.lo = !!lo; iv = iq = im = 0;
    const T = b.T, r = RIG[T.sp], n = T.sp, A = b.a ||= { crouch: 0, rear: 0, mand: .15, head: 0, hy: 0, abd: 0, wing: 0, lunge: 0, fold: 0, up: 0 }, s = T.s * (b.k ?? 1), t = b.stT, N = r.legs || 3, now = b.t = (b.t || rnd(9)) + dt, big = T.s > (n === 'fourmi' ? 2 : .7);
    // poses visées selon l'état
    const g = { crouch: 0, rear: 0, mand: .12 + .06 * Math.sin(now * 3 + b.id), head: 0, abd: Math.sin(now * 1.7) * .04, wing: 0, lunge: 0, fold: r.fly ? 1 : 0, up: 0 }; let kq = 9;
    switch (b.st) {
      case 'bite': { const w = T.wind || .35; if (t < w) { g.mand = .75; g.rear = .16; g.lunge = -.14; g.head = .25; if (n === 'araignee') { g.up = 1; g.rear = .34; } } else { g.mand = -.05; g.lunge = .30; g.rear = -.10; kq = 30; } if (r.fly) { g.abd = t < w ? -1.0 : -1.5; } break; }
      case 'spit': g.head = .3; g.rear = .25; g.mand = .5; g.abd = n === 'fourmi' ? -1.75 : n === 'guepe' ? -1.5 : -.5; g.crouch = n === 'fourmi' ? -.35 : 0; break;
      case 'wind': g.crouch = .55; g.head = -.2; g.lunge = -.12; g.mand = .5; g.wing = n === 'cafard' ? .12 * (1 + Math.sin(now * 60)) : 0; g.shiver = 1; if (r.fly) g.abd = -.9; break;
      case 'charge': g.crouch = .22; g.head = -.1; g.mand = .7; if (r.fly) g.abd = -1.3; break;
      case 'rear': g.rear = .62; g.up = 1; g.mand = .8; g.crouch = -.2; kq = 11; break;
      case 'slam': g.rear = -.12; g.crouch = .5; kq = 34; break;
      case 'fly': g.wing = 1; g.fold = 1; g.rear = .22; break;
      case 'dive': g.wing = .8; g.fold = 1; g.rear = -.35; g.mand = .8; break;
      case 'leap': g.fold = .75; g.rear = .1; g.mand = .7; break;
      case 'glisse': g.crouch = 1.15; g.fold = .5; g.head = -.18; g.mand = .4; kq = 18; break;
      case 'stun': g.crouch = .62; g.head = Math.sin(now * 7) * .2; g.mand = .4; g.wob = 1; break;
      case 'roar': g.rear = .42; g.up = .6; g.mand = .9 + Math.sin(now * 40) * .1; g.head = .3; g.wing = n === 'cafard' ? .5 + .2 * Math.sin(now * 50) : 0; g.shiver = 1; break;
    }
    if (b.dead) Object.assign(g, { crouch: 0, rear: 0, mand: .5, head: -.3, abd: n === 'fourmi' ? -.5 : -.25, wing: n === 'cafard' ? .12 : 0, up: 0, lunge: 0 });
    const e = damp(kq, dt); for (const k in A) if (g[k] !== undefined) A[k] = lerp(A[k], g[k], e);
    let hy = 0, hp = 0; if (b.look && !b.dead) { const l = cv(b.look).sub(b.p).applyQuaternion(_q.copy(b.q).invert()); hy = clamp(Math.atan2(-l.x, -l.z), -.7, .7); hp = clamp(Math.atan2(l.y - r.H * s, Math.hypot(l.x, l.z)), -.4, .6); } A.hy = lerp(A.hy, hy, damp(7, dt)); A.hp = lerp(A.hp || 0, hp, damp(7, dt));
    // allure : deux groupes de pattes en alternance, rythmés par la distance parcourue
    const lv = cv(b.v).applyQuaternion(_q.copy(b.q).invert()).divideScalar(Math.max(s, .01)), sp = Math.hypot(lv.x, lv.z), mv = clamp(sp / (r.H * 1.2), 0, 1), st = r.stride * clamp(.6 + sp / (r.stride * 9), .6, 1.15); if (!b.dead) b.ph = ((b.ph || 0) + dt * sp / (st / .55) + (b.turn || 0) * dt * .5) % 1; const dx = sp > .01 ? lv.x / sp : 0, dz = sp > .01 ? lv.z / sp : -1;
    const root = M4().compose(b.p, b.q, _s.set(s, s, s)), bob = Math.sin(b.ph * 12.57) * .035 * r.H * mv, sh = g.shiver ? Math.sin(now * 90) * .012 * r.H : 0, hv = r.fly && !b.dead ? Math.sin(now * 5 + b.id) * .06 : 0;
    const H = r.H * (1 - A.crouch * .5) * (b.dead ? 1 : 1) + bob + sh + hv, wob = g.wob ? Math.sin(now * 5) * .12 : 0;
    // on se cabre autour des pattes arrière
    const bq = eu(A.rear, 0, Math.sin(b.ph * 6.283) * .03 * mv + wob), bz = r.feet[N - 1][2] * .45, bp = V(0, 0, -bz).applyQuaternion(bq).add(V(0, H, bz - A.lunge * r.stride)), B = mul(root, mk(bp.x, bp.y, bp.z, bq)); (b.mb ||= new THREE.Matrix4()).copy(B); (b.mi ||= new THREE.Matrix4()).copy(B).invert();
    const rgb = b.dor ? DORE : T.rgb, c = (rgb ? _c.setRGB(...rgb) : _c.set(T.c || 0xffffff)).multiplyScalar((1 + (b.fl || 0) * 7) * (T.lu || 1)), put = (k, m) => this.put(n, k, m, c), J = (o, q, z) => mul(B, mk(o[0], o[1], o[2], q, z)); if (b.fl > 0) c.r += b.fl * .8; if (world?.C && world.voute && !(T.lu > 1) && !rgb) { const h = b.ci ||= { v: 1 }; if ((this.f + b.id) % 3 === 0 && near) h.v += (.5 + .5 * world.voute(b.c || b.p, h) - h.v) * Math.min(dt * 15, .5); c.multiplyScalar(h.v); } // sous un meuble, l'insecte s'assombrit comme le décor
    put('body', B); let HM = B;
    if (r.head) { HM = J(r.head, eu(A.head * .8 + A.hp * (n === 'cafard' ? .3 : 1), A.hy * (n === 'cafard' ? .35 : 1), 0), T.hs || 1); put('head', HM); }
    if (this.nuit > .3 && !b.dead) for (const q of [1, -1]) if (this.yeux.count < 180) { const e = YEUX[n]; this.yeux.setMatrixAt(this.yeux.count++, mul(HM, mk(q * e[0], e[1], e[2], null, e[3]))); }
    if (r.abd) put('abdomen', J(r.abd, eu(-A.abd + (n === 'guepe' ? .35 : -.06), 0, 0), V(T.as || 1, T.as || 1, (T.as || 1) * (T.al || 1))));
    for (const q of [1, -1]) {
      const w = mul(HM, mk(q * r.mand[0], r.mand[1], r.mand[2], eu(r.mdir + (n === 'araignee' ? A.mand * .7 : 0), -q * A.mand * (n === 'araignee' ? .25 : .8), 0))); put(q > 0 ? 'mandR' : 'mandL', w);
      // antennes : elles tâtent l'air en permanence
      if (r.ant) { const an = Math.sin(now * 3.1 + q + b.id) * .18, ay = Math.sin(now * 2.3 + q * 2) * .2, o = V(q * r.ant[0], r.ant[1], r.ant[2]), bk = b.dead ? .5 : b.st === 'wind' || b.st === 'charge' ? .7 : 0;
        if (n === 'cafard') { let a = o, yaw = q * (.35 + ay * .8 + bk * 1.6), pit = .30 + an * .7 - bk * .2; for (let i = 0; i < 6; i++) { const d = V(-Math.sin(-yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)), e = cv(a).addScaledVector(d, 1.02), k = 1.25 - i * .17; put('antenne', mul(HM, seg(a, e, Y, k, 1))); a = e; yaw += q * (.13 + ay * .3); pit += -.13 + an * .35; } }
        else { const L1 = n === 'fourmi' ? .30 : .26, L2 = n === 'fourmi' ? .355 : .86, d = V(q * (.75 + ay), .75 + an - bk, -.75 + bk).normalize(), e = cv(o).addScaledVector(d, L1), d2 = V(q * (.25 + ay * 1.2 + bk * .4), -.45 + an * 1.4 + bk * .6, -.9 + bk * 1.5).normalize(); put('scape', mul(HM, seg(o, e, Y, 1, L1))); put('funicle', mul(HM, seg(e, cv(e).addScaledVector(d2, L2), Y, 1, L2))); } }
      if (r.wing && !T.nw) {
        const o = r.wing; if (n === 'cafard') { put(q > 0 ? 'wingR' : 'wingL', J([q * o[0], o[1], o[2]], eu(-A.wing * .25, q * A.wing * 1.15, q * A.wing * .55))); if (A.wing > .25) { const f = Math.sin(now * 95) * .5 * clamp(A.wing * 1.5 - .4, 0, 1), k = smooth(.25, .8, A.wing); put('aile', J([q * .3, o[1] - .06, o[2] + .3], Qn().setFromAxisAngle(Z, q * (.25 + f)).multiply(Qn().setFromAxisAngle(Y, q > 0 ? -.15 - (1 - k) * 1.2 : Math.PI + .15 + (1 - k) * 1.2)), V(k, q, q > 0 ? 1 : -1))); } }
        else { const f = b.dead ? -.2 : Math.sin(now * 130 + b.id) * .85; for (const [k, z, a] of [['aile', 0, .25], ['ailb', .35, -.12]]) put(k, J([q * o[0], o[1], o[2] + z], Qn().setFromAxisAngle(Z, q * (.12 + f)).multiply(Qn().setFromAxisAngle(Y, q > 0 ? a : Math.PI - a)), V(1, 1, q > 0 ? 1 : -1))); }
      }
    }
    // pattes
    b.fy ||= new Float32Array(N * 2); b.ft ||= new Float32Array(N * 2); const up = V(0, 1, 0).applyQuaternion(b.q), every = near ? big ? 3 : 1 : 0; for (let j = 0; j < every && !b.dead && !r.fly; j++) { const i = (b.li = ((b.li || 0) + 1) % (N * 2)), l = i % N, q = i < N ? 1 : -1, w = V(q * r.feet[l][0], r.H * 1.3, r.feet[l][2]).applyMatrix4(root), h = world?.ray(w, cv(up).negate(), r.H * 2.6 * s); b.ft[i] = h ? clamp(r.H * 1.3 - h.d / s, -r.H * 1.2, r.H * 1.0) : 0; }
    const rot = V(), O = V(), kl = damp(14, dt);
    for (let i = 0; i < N * 2; i++) {
      const l = i % N, q = i < N ? 1 : -1, hp = V(q * r.hips[l][0], r.hips[l][1], r.hips[l][2]).applyQuaternion(bq).add(bp), F = r.feet[l], ph = (b.ph + ((l + (q > 0 ? 0 : 1)) % 2) * .5 + (N === 4 ? l * .06 : 0)) % 1, SW = .55; b.fy[i] = lerp(b.fy[i], b.ft[i], kl); let k, up1 = 0; if (ph < SW) k = lerp(.5, -.5, ph / SW); else { const u = (ph - SW) / (1 - SW); k = lerp(-.5, .5, smooth(0, 1, u)); up1 = Math.sin(u * Math.PI); }
      const ft = V(q * F[0] + dx * k * st * mv, F[1] + b.fy[i] + up1 * r.lift * mv, F[2] + dz * k * st * mv); if (r.fly) ft.set(q * F[0] + Math.sin(now * 3 + i) * .04, H + F[1], F[2] + Math.sin(now * 2.6 + i * 2) * .06);
      // pattes avant levées, vol et mort : recroquevillées
      if (A.up > .02 && l < (N === 4 ? 2 : 1)) ft.lerp(V(q * F[0] * .75, H + r.H * (N === 4 ? 2.2 : .9) + Math.sin(now * 9 + i) * r.H * .15, F[2] * 1.05 - r.H * .5), A.up); if (A.fold > .02 && !r.fly) ft.lerp(V(q * F[0] * .72, H - r.H * .9, F[2] * .8 + r.H * .3), A.fold); const cu = b.curl || 0; if (cu > 0) ft.lerp(cv(hp).add(V(q * r.L[0] * .28 * Math.sin(i * 2.4 + 2), -r.L[0] * (.75 + .2 * Math.sin(i * 1.7)), (l - (N - 1) / 2) * r.L[0] * .3)), cu);
      const K = r.k[l], fe = r.L[0] * K, ti = r.L[1] * K, ta = r.L[2] * K, out = V(q * r.feet[l][0], 0, F[2] - r.hips[l][2]).normalize(), flat = cu > 0 || r.fly ? .4 : 1, an = cv(ft).addScaledVector(out, -ta * lerp(.35, n === 'araignee' ? .42 : .80, flat)).add(V(0, ta * (n === 'araignee' ? .85 : .42), 0)); if (cu > 0) an.lerp(cv(ft).addScaledVector(out, ta * .7).add(V(0, ta * .2, 0)), cu);
      const d = cv(an).sub(hp), len = clamp(d.length(), Math.abs(fe - ti) + .01, (fe + ti) * .995), nn = d.normalize(), po = V(out.x * .35, 1, out.z * .35); po.addScaledVector(nn, -po.dot(nn)).normalize(); const x = (fe * fe - ti * ti + len * len) / (2 * len), h = Math.sqrt(Math.max(fe * fe - x * x, 0)), kn = cv(hp).addScaledVector(nn, x).addScaledVector(po, h), a2 = cv(hp).addScaledVector(nn, len), td = cv(ft).sub(a2).normalize(), toe = cv(a2).addScaledVector(td, ta), kw = lerp(1, K, .5);
      const pf = cv(po); put('femur', mul(root, seg(hp, kn, pf, kw, r.L[0]))); put('tibia', mul(root, seg(kn, a2, pf, kw, r.L[1]))); put('tarsus', mul(root, seg(a2, toe, pf, kw, r.L[2])));
    }
  }
}
// tir contre un insecte : ellipsoïdes dans le repère du corps
export function hitBug(b, o, d, max) {
  if (b.T.sp === 'ver') return hitVer(b, o, d, max); if (!b.mb) return null; const r = RIG[b.T.sp], s = b.T.s * (b.k ?? 1), l = o.clone().applyMatrix4(b.mi), e = d.clone().transformDirection(b.mi); let best = null; const fat = b.T.fat || 1.12;
  for (const [z, x, y, w, a, h, c] of r.hit) { const hs = (z === 'head' ? b.T.hs || 1 : w > 0 && r.abd ? b.T.as || 1 : 1) * fat, k = v3(a * hs, h * hs, c * hs * (w > .3 && r.abd ? b.T.al || 1 : 1)), u = v3(l.x - x, l.y - y, l.z - w).divide(k), v = e.clone().divide(k), A = v.dot(v), B = u.dot(v), C = u.dot(u) - 1, D = B * B - A * C; if (D < 0) continue; const t = (-B - Math.sqrt(D)) / A * s; if (t > 0 && t < max && (!best || t < best.d)) best = { d: t, part: z }; }
  return best;
}
