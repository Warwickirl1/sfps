// Sang des insectes : gouttes qui giclent, retombent et s'écrasent en taches. Chaque tache dépend de la bête (couleur, taille), de l'arme et de la direction du coup.
import * as THREE from 'three';
import { v3, rnd, clamp, R } from './core.js'; import { Relief } from './relief.js';
const Z = v3(0, 0, 1), HID = new THREE.Matrix4().makeScale(0, 0, 0), ND = 240, NP = 190, NG = 150, NT = NP + NG, CO = 4, LI = 5, N = 256, K = 9, K2 = K * K;
// dessins de la planche (numéro de la première case, nombre de variantes)
const F = { eclat: [0, 4], goutte: [4, 2], jet: [6, 4], gerbe: [10, 2], lame: [12, 2], etoile: [14, 2], mare: [16, 2], coule: [18, 2] };
// une seule planche de 20 formes, dessinée ici en niveaux de hauteur : rien à télécharger ; le relief et les contours sont calculés à l'affichage
let PL = null;
function planche() {
  if (PL) return PL; const W = N * CO, H = N * LI, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); let s = 7;
  const r = (a = 1, b) => { s = (s * 16807) % 2147483647; const u = s / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = 'round';
  const rond = (px, py, q, k = 1, a = 0) => { x.save(); x.translate(px, py); x.rotate(a); x.scale(k, 1); x.beginPath(); x.arc(0, 0, q, 0, 7); x.fill(); x.restore(); };
  // bras effilé partant d'un point, avec sa goutte au bout
  const bras = (ox, oy, a, l, e, g) => { x.save(); x.translate(ox, oy); x.rotate(a); x.beginPath(); x.moveTo(0, -e); x.quadraticCurveTo(l * .55, -e * .25, l, -1.3); x.lineTo(l, 1.3); x.quadraticCurveTo(l * .55, e * .25, 0, e); x.fill(); x.restore(); if (g) rond(ox + Math.cos(a) * l, oy + Math.sin(a) * l, g, 1.5, a); };
  const amas = (px, py, d, q, n) => { for (let i = 0; i < n; i++) { const a = r(6.28), l = r(d); rond(px + Math.cos(a) * l, py + Math.sin(a) * l, r(q * .55, q)); } };
  const D = {
    eclat(i) { const n = [15, 9, 22, 12][i], l = [104, 82, 108, 96][i], q = [32, 42, 22, 36][i]; amas(0, 0, 22, q, 15); for (let k = 0; k < n; k++) bras(0, 0, r(6.28), r(q + 8, l), r(5, 12), r(2.5, 8)); for (let k = 0; k < [34, 16, 52, 26][i]; k++) { const a = r(6.28), d = r(48, 114); rond(Math.cos(a) * d, Math.sin(a) * d, r(1.4, 5), r(1, 1.9), a); } },
    goutte(i) { rond(0, 0, i ? 66 : 76, 1.08, r(3)); const n = i ? 17 : 9; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r(-.12, .12); bras(0, 0, a, r(80, i ? 104 : 92), r(9, 15), r(3, 7)); } },
    // jet : cœur à gauche, tout part vers la droite, de plus en plus fin
    jet(i) { const o = [.20, .10, .34, .16][i]; amas(-76, 0, 14, [24, 17, 26, 20][i], 11); for (let k = 0; k < [13, 9, 15, 8][i]; k++) { const a = r(-o, o); bras(-76, r(-10, 10), a, r(70, i === 1 ? 192 : 172), r(4, 10), r(2, 6)); } for (let k = 0; k < [44, 26, 60, 34][i]; k++) { const d = 36 + 150 * r() ** .8, a = r(-o, o) * 1.25; rond(-76 + Math.cos(a) * d, Math.sin(a) * d, r(1.3, 6.5 - d * .022), r(1.6, 4), a); } if (i === 3) for (let k = 0; k < 3; k++) amas(-30 + k * 46, r(-16, 16), 7, 15 - k * 3, 6); },
    // gerbe de plombs : des dizaines d'impacts en éventail
    gerbe(i) { for (let k = 0; k < (i ? 30 : 22); k++) { const a = r(-.52, .52), d = r(18, 192), q = r(4, 14) * (1 - d / 330), px = -86 + Math.cos(a) * d, py = Math.sin(a) * d; rond(px, py, q, r(1.1, 1.7), a); for (let j = 0; j < 4; j++) bras(px, py, a + r(-.6, .6), q + r(4, 24) * (1 - d / 300), q * .45, r(1, 2.6)); } amas(-84, 0, 12, 19, 8); },
    // coup de lame : un long trait courbe et sa rangée de gouttes
    lame(i) { const q = i ? 26 : 40; for (let k = 0; k <= 60; k++) { const u = k / 60, px = -104 + 208 * u, py = q * 4 * u * (1 - u) - q * .8; rond(px, py, 2 + (i ? 12 : 17) * Math.sin(Math.PI * u ** .7) * r(.72, 1)); } for (let k = 0; k < 26; k++) { const u = r(), px = -100 + 200 * u, py = q * 4 * u * (1 - u) - q * .8; bras(px, py, 1.57 + (u - .5) * -1.1, r(16, 26 + 44 * Math.sin(Math.PI * u)), r(2, 5), r(1.6, 4.5)); } },
    // souffle : rayons droits dans tous les sens, centre déchiqueté
    etoile(i) { amas(0, 0, 30, 20, 16); const n = i ? 40 : 30; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r(-.09, .09); bras(0, 0, a, r(52, 117), r(3, 9)); } for (let k = 0; k < 70; k++) { const a = r(6.28), d = r(60, 116); rond(Math.cos(a) * d, Math.sin(a) * d, r(1.2, 4), r(2, 4.5), a); } },
    mare(i) { x.beginPath(); const p = [r(6), r(6), r(6), r(6)], gr = x.createRadialGradient(-10, 8, 8, 0, 0, 112); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(.55, '#a4a4a4'); gr.addColorStop(1, '#6c6c6c'); x.fillStyle = gr; for (let k = 0; k <= 90; k++) { const a = k / 90 * 6.2832, q = 84 + 11 * Math.sin(a * 2 + p[0]) + 9 * Math.sin(a * 3 + p[1]) + 6 * Math.sin(a * 5 + p[2]) + 4 * Math.sin(a * 9 + p[3]); x.lineTo(Math.cos(a) * q * (i ? 1.08 : 1), Math.sin(a) * q * (i ? .86 : 1)); } x.fill(); for (let k = 0; k < 5; k++) { const a = r(6.28); rond(Math.cos(a) * 106, Math.sin(a) * 106, r(3, 8)); } },
    // coulure sur un mur : descend vers la droite de la case
    coule(i) { amas(-88, 0, 16, 15, 8); for (let k = 0; k < (i ? 6 : 4); k++) { const y = r(-38, 38), l = r(70, 186), e = r(2.5, 5.5); x.lineWidth = e * 1.5; x.beginPath(); x.moveTo(-88, y * .6); x.quadraticCurveTo(-60, y, -88 + l, y + r(-4, 4)); x.stroke(); rond(-88 + l, y, e * 1.35, 1.5); } }
  };
  for (const f in F) for (let i = 0; i < F[f][1]; i++) { const t = F[f][0] + i; s = 4242 + t * 977; x.save(); x.beginPath(); x.rect((t % CO) * N + 6, (t / CO | 0) * N + 6, N - 12, N - 12); x.clip(); x.translate((t % CO + .5) * N, ((t / CO | 0) + .5) * N); D[f](i); x.restore(); }
  // hauteur floutée : elle donne le contour net et le bombé (moyenne glissante de 5 points, trois fois)
  const im = x.getImageData(0, 0, W, H).data, n = W * H; let A = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) A[i] = im[i * 4];
  for (let p = 0; p < 3; p++) for (const d of [1, W]) { const a = 2 * d, z = n - a; for (let i = a; i < z; i++) B[i] = (A[i - a] + A[i - d] + A[i] + A[i + d] + A[i + a]) * .2; [A, B] = [B, A]; }
  const t = PL = new THREE.DataTexture(Uint8Array.from(A), W, H, THREE.RedFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// couleur du sang de chaque bête : ambre pour les fourmis, vert acide, crème pour les cafards, bleu pour les araignées (leur vrai sang est bleu), orangé pour les guêpes
const TEINTE = { fourmi: 0xffc600, cafard: 0xeadb9c, araignee: 0x3aa0bc, guepe: 0xffc040, ver: 0x8a2a14,
  soldat: 0xf2a000, cracheuse: 0x96e000, reine: 0xe89000, capitaine: 0xe68a08, imperatrice: 0xd85c10, eclair: 0xffe22c, exploseuse: 0xff5a0c, nourrice: 0x7fd8c8, blinde: 0xa9ab3c, cuirasse: 0x9ba232, veuve: 0x1f7488, veuvenoire: 0x1b6078, fantome: 0x93c6dc, frelonne: 0xff8a1c, frelon: 0xff7c14, bourreau: 0xa85a14 };
const C = new THREE.Color(), HS = {};
// chaque bête garde sa propre nuance, du premier coup reçu jusqu'à la mort
export function teinte(b) { if (b.sg) return b.sg; const u = Math.sin(b.id * 91.7) * 43758.5, a = u - Math.floor(u), w = (a * 17) % 1; C.set(b.dor ? 0xffb21e : TEINTE[b.ty] ?? TEINTE[b.T.sp] ?? 0xffb000).getHSL(HS); C.setHSL((HS.h + (a - .5) * .03 + 1) % 1, HS.s, HS.l).multiplyScalar(.72 + w * .3); return b.sg = { c: C.clone(), or: b.dor ? 1 : 0, p: [C.r * .85, C.g * .85, C.b * .85, .8] }; }
const JAUNE = { c: new THREE.Color(0xffaa00), or: 0 };
// façon de tuer, d'après l'arme (-1 : explosion)
export const facon = W => !W || W.boum ? 'souffle' : W.melee ? 'lame' : W.pel ? 'pompe' : W.dmg.torso >= 60 ? 'perce' : W.rpm >= 600 ? 'rafale' : 'balle';
const GICLE = { balle: [20, 1, .62], rafale: [18, .9, .8], perce: [22, 1.5, .28], pompe: [36, 1.25, .95], lame: [20, .95, .5], souffle: [40, 1.55, 1.6] };
export class Sang {
  constructor(scene) {
    this.g = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: .08, envMapIntensity: 1.4 }), ND); this.d = Array.from({ length: ND }, () => ({ on: false })); this.i = 0;
    const m = new THREE.MeshStandardMaterial({ roughness: .1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, envMapIntensity: 1.2 }), U = this.u = { sgT: { value: 0 }, sgP: { value: planche() }, sgR: { value: null } };
    // relief sous chaque grande tache : hauteur, pente (2), 0 là où il n'y a pas de support
    this.vue = new Relief(); this.att = []; this.vif = false; this.re = new Float32Array(K2 * NG * 4); const rt = this.rt = U.sgR.value = new THREE.DataTexture(this.re, K2, NG, THREE.RGBAFormat, THREE.FloatType); rt.needsUpdate = true;
    // profondeur : la tache est comparée au décor comme si elle était 3 % plus près de l'œil, soit 0,05 u au-dessus du sol pour un joueur debout, quel que soit l'angle
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      // iA : case, hasard, naissance, durée d'étalement ; iB : effacement, départ sur le bord, or, brûlure
      s.vertexShader = 'attribute vec4 iA,iB;uniform float sgT;uniform highp sampler2D sgR;varying vec2 sgQ;varying vec3 sgX,sgY;varying vec4 sgV,sgW;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
 vec4 sgE=gl_InstanceID<${NP}?vec4(0.,0.,0.,1.):texelFetch(sgR,ivec2(gl_VertexID,gl_InstanceID-${NP}),0);objectNormal=vec3(sgE.yz,1.);`).replace('#include <begin_vertex>', `#include <begin_vertex>
 { transformed.z=sgE.x;float k=clamp((sgT-iA.z)/iA.w,0.,1.);k=1.-(1.-k)*(1.-k)*(1.-k);float mi=iA.y>.5?-1.:1.;
 sgQ=mix(.5+(uv-.5)/(.3+.7*k),vec2(.18,.5)+(uv-vec2(.18,.5))/vec2(.12+.88*k,.55+.45*k),iB.y);sgQ.y=.5+(sgQ.y-.5)*mi;
 sgV=vec4(mod(iA.x,${CO}.),floor(iA.x/${CO}.),iA.y,sgT-iA.z);sgW=vec4(1.-smoothstep(0.,1.5,sgT-iB.x),iB.z,iB.w,sgE.w);sgX=normalize(normalMatrix*mat3(instanceMatrix)*vec3(1.,0.,0.));sgY=mi*normalize(normalMatrix*mat3(instanceMatrix)*vec3(0.,1.,0.)); }`).replace('#include <project_vertex>', `#include <project_vertex>
 gl_Position.z+=projectionMatrix[3].z*.0309;`);
      s.fragmentShader = `uniform sampler2D sgP;varying vec2 sgQ;varying vec3 sgX,sgY;varying vec4 sgV,sgW;float sgH=0.,sgS=0.;vec2 sgG=vec2(0.);
vec2 sgU(vec2 q){return (sgV.xy+clamp(q,.02,.98))/vec2(${CO}.,${LI}.);}
float sgR(float v){return clamp(v*1.5-.35,0.,1.);}
` + s.fragmentShader.replace('#include <map_fragment>', `
 { float z=sgV.z*6.283;vec2 q=sgQ+.022*sin(sgQ.yx*vec2(8.,9.5)+vec2(z,z*3.))+.009*sin(sgQ.yx*vec2(23.,19.)+vec2(z*5.,z*2.));vec2 u=sgU(q);
 float r=texture2D(sgP,u).r;sgH=sgR(r);float w=max(fwidth(r)*1.5,.05);float a=smoothstep(.235,.235+w,r)*sgW.x*smoothstep(.45,.8,sgW.w);if(a<.01)discard;
 sgG=vec2(sgR(texture2D(sgP,u+vec2(${1 / (N * CO)},0.)).r)-sgH,sgR(texture2D(sgP,u+vec2(0.,${1 / (N * LI)})).r)-sgH);sgS=smoothstep(6.,40.,sgV.w);
 diffuseColor.a*=a*mix(.70,.97,sqrt(sgH)); }`).replace('#include <color_fragment>', `#include <color_fragment>
 { float e=1.-sgH;diffuseColor.rgb=pow(max(diffuseColor.rgb,vec3(1e-3)),vec3(.92+.38*sgH))*mix(1.,.62-.15*e,sgS);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.16+vec3(.012,.009,.007),sgW.z*smoothstep(.42,.04,length(sgQ-.5)+.06*sin(sgQ.x*31.+sgV.z*9.)*sin(sgQ.y*27.))); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.09,.50,max(sgS,sgW.z*1.6));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=sgW.y;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal-(sgX*sgG.x+sgY*sgG.y)*2.6*(1.-.45*sgS));');
    }; m.customProgramCacheKey = () => 'sang';
    const geo = new THREE.PlaneGeometry(1, 1, K - 1, K - 1), at = () => new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', this.A = at()); geo.setAttribute('iB', this.B = at());
    // un seul dessin pour toutes les taches : d'abord les petites (NP), puis les grandes (NG)
    const t = this.t = new THREE.InstancedMesh(geo, m, NT); t.renderOrder = 1; t.receiveShadow = true; this.ip = this.ig = 0; this.file = []; C.set(0xffffff);
    for (const o of [this.g, t]) { o.frustumCulled = false; for (let i = 0; i < o.instanceMatrix.count; i++) { o.setMatrixAt(i, HID); o.setColorAt(i, C); } scene.add(o); }
  }
  clear() { this.file.length = this.att.length = 0; this.vif = false; this.d.forEach((q, i) => { q.on = false; this.g.setMatrixAt(i, HID); }); this.g.instanceMatrix.needsUpdate = true; for (let i = 0; i < NT; i++) this.t.setMatrixAt(i, HID); this.t.instanceMatrix.needsUpdate = true; }
  // n gouttes de taille s, lancées autour de la direction d
  gicle(p, d, n, s, v = 5, ouvert = .8, e = JAUNE) { for (let i = 0; i < n; i++) { const k = this.i, q = this.d[k]; this.i = (k + 1) % ND; const u = v3(rnd(-1, 1), rnd(-.4, 1.2), rnd(-1, 1)).multiplyScalar(ouvert).add(d).normalize().multiplyScalar(v * rnd(.35, 1.25)); Object.assign(q, { on: true, p: p.clone(), v: u, s: s * rnd(.45, 1.25) * (i % 5 ? 1 : 1.5), t: 0, e }); this.g.setColorAt(k, e.c); } this.g.instanceColor.needsUpdate = true; }
  // tache de la famille f, longue de l et large de w, orientée selon d. W : ne déborde pas du support
  pose(f, p, n, d, l, w, e, o = {}) {
    n = n.clone(); const x = d.clone().addScaledVector(n, -d.dot(n)); if (x.lengthSq() < 1e-4) x.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).addScaledVector(n, -x.dot(n)); x.addScaledVector(n, -x.dot(n)).normalize(); const y = n.clone().cross(x), c = p.clone(), bord = f === 'jet' || f === 'gerbe' || f === 'coule'; if (bord) c.addScaledVector(x, l * .32);
    const gr = !o.gt, i = gr ? NP + this.ig : this.ip; if (gr) this.ig = (this.ig + 1) % NG; else this.ip = (this.ip + 1) % NP; const T = this.u.sgT.value, v = F[f];
    // la plus ancienne s'efface doucement avant d'être remplacée
    this.B.array[(gr ? NP + (this.ig + 5) % NG : (this.ip + 8) % NP) * 4] = Math.min(this.B.array[(gr ? NP + (this.ig + 5) % NG : (this.ip + 8) % NP) * 4], T);
    this.A.setXYZW(i, v[0] + Math.floor(rnd(v[1] - .001)), rnd(), T, o.dur || .22); this.B.setXYZW(i, 1e9, bord ? 1 : 0, e.or, o.brule || 0); const ep = .005 + rnd(.007), m = new THREE.Matrix4(), q = { i, T: Math.fround(T), f: () => {
      const b = c.clone(), S = o.W ? this.vue.pres(o.W, c, gr ? Math.hypot(l, w) / 2 + clamp(Math.max(l, w) * .35, .25, .9) : .36) : [], k = o.W && this.vue.manque; let h = null; if (q.v && k) return true; q.v = true; if (gr) this.epouse(i - NP, c, x, y, n, l, w, o.W, S); else if (S.length) h = this.vue.haut(S, c, n);
      this.t.setMatrixAt(i, m.makeBasis(x.clone().multiplyScalar(l), y.clone().multiplyScalar(w), n).setPosition(b.addScaledVector(n, ep + (h || 0)))); this.sale = true; return k; } };
    // décor pas encore rangé à cet endroit : la tache est posée tout de suite, puis ajustée dès qu'il l'est
    if (q.f()) this.att.push(q); this.t.setColorAt(i, C.copy(e.c).multiplyScalar(rnd(.88, 1.1))); return true;
  }
  // la grande tache suit la surface : des rayons trouvent le support sous sa grille, puis js/relief.js donne la hauteur réellement visible à cet endroit
  epouse(li, c, x, y, n, l, w, W, S) {
    const E = this.re, o0 = li * K2 * 4, g = Math.max(l, w) > 1.8 ? 1 : 2, H = clamp(Math.max(l, w) * .35, .25, .9), a = v3(), d = n.clone().negate(), h = new Float32Array(K2), ok = new Uint8Array(K2);
    for (let j = 0; j < K; j += g) for (let i = 0; i < K; i += g) { a.copy(c).addScaledVector(x, (i / (K - 1) - .5) * l).addScaledVector(y, (.5 - j / (K - 1)) * w).addScaledVector(n, H); const q = W?.ray(a, d, H * 2), k = j * K + i; if (q && !q.back && q.surf !== 'eau' && q.n.dot(n) > .5) { ok[k] = 1; h[k] = H - q.d; const v = this.vue.haut(S, a.addScaledVector(n, h[k] - H), n); if (v !== null) h[k] += v; } }
    // points sans support : hauteur des voisins, pour ne pas tordre le bord
    for (let p = 0; p < K; p++) { let reste = false; for (let j = 0; j < K; j += g) for (let i = 0; i < K; i += g) { const k = j * K + i; if (ok[k]) continue; let t = 0, m = 0; for (const [u, v] of [[g, 0], [-g, 0], [0, g], [0, -g]]) if (i + u >= 0 && i + u < K && j + v >= 0 && j + v < K && ok[k + u + v * K] && ok[k + u + v * K] <= p + 1) { t += h[k + u + v * K]; m++; } if (m) { h[k] = t / m; ok[k] = p + 2; } else reste = true; } if (!reste) break; }
    if (g === 2) { for (let j = 0; j < K; j += 2) for (let i = 1; i < K; i += 2) { const k = j * K + i; h[k] = (h[k - 1] + h[k + 1]) / 2; ok[k] = Math.max(ok[k - 1], ok[k + 1]); } for (let j = 1; j < K; j += 2) for (let i = 0; i < K; i++) { const k = j * K + i; h[k] = (h[k - K] + h[k + K]) / 2; ok[k] = Math.max(ok[k - K], ok[k + K]); } }
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const k = j * K + i, i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, K - 1), j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, K - 1), q = o0 + k * 4; E[q] = h[k]; E[q + 1] = -(h[j * K + i1] - h[j * K + i0]) / (i1 - i0) * (K - 1); E[q + 2] = (h[j1 * K + i] - h[j0 * K + i]) / (j1 - j0) * (K - 1); const px = 1.3 * l / (K - 1), py = 1.3 * w / (K - 1), hx = Math.max(Math.abs(h[k] - h[j * K + i0]), Math.abs(h[k] - h[j * K + i1])), hy = Math.max(Math.abs(h[k] - h[j0 * K + i]), Math.abs(h[k] - h[j1 * K + i])); E[q + 3] = ok[k] === 1 && hx < px + .02 && hy < py + .02 ? 1 : 0; }
    this.rt.needsUpdate = true;
  }
  // goutte qui retombe : ronde si elle tombe droit, étirée si elle arrive de biais
  tombe(h, u, s, e, W) { const k = 1 - Math.abs(u.dot(h.n)); if (k > .45) this.pose('jet', h.p, h.n, u, s * (1.3 + k * 1.6), s * .95, e, { W, gt: 1 }); else this.pose(s > .3 && rnd() < .6 ? 'eclat' : 'goutte', h.p, h.n, v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), s, s * rnd(.8, 1), e, { W, gt: 1 }); }
  // coup non mortel : quelques gouttes dans le sens du tir
  touche(b, p, d) { if (rnd() < .6) this.gicle(p, v3(d.x, .4, d.z), 3, .034, 3.6, .8, teinte(b)); }
  // mort : p impact, d sens du coup, W arme (rien : explosion), tete, a dégâts du dernier coup
  mort(b, p, d, A, tete, a, w) {
    const e = teinte(b), f = facon(A), G = GICLE[f], z = clamp(b.T.rad / .32, .85, 4.6), fort = clamp(.85 + a / (b.max || 100) * .35, .85, 1.35), D = v3(d.x, clamp(d.y, -.5, .35), d.z).normalize(), bas = v3(0, -1, 0), q = Math.sqrt(z), S = (.72 + .42 * z) * fort;
    this.gicle(p, v3(D.x * .9, f === 'perce' ? .35 : .75, D.z * .9), Math.round(clamp(G[0] + z * 5, 16, 52)), .034 * q, (5.5 + z * .6) * G[1], G[2], e); if (tete) this.gicle(p, v3(D.x, .9, D.z), 14, .02 * q, 9, .5, e);
    // les taches arrivent un peu après le coup, le temps que le sang vole
    const vers = (u, l, g) => { const h = w.ray(p, u.clone().normalize(), l); if (h && h.surf !== 'eau') this.file.push({ t: .04 + h.d * .028, g: () => g(h, u) }); return h; }, sol = (av, l, g) => vers(v3(D.x * av, -1, D.z * av), l, g), cote = k => D.clone().applyAxisAngle(v3(0, 1, 0), k), o = { W: w };
    const mur = (h, u, s, fm, br) => { const mu = Math.abs(h.n.y) < .5; this.pose(fm, h.p, h.n, mu ? v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)) : u, s, s * rnd(.8, 1), e, { W: w, brule: br }); if (mu) for (let i = 0; i < 2; i++) this.pose('coule', h.p.clone().add(v3(rnd(-.2, .2), 0, rnd(-.2, .2)).multiplyScalar(s).projectOnPlane(h.n)), h.n, bas, s * rnd(.7, 1.3), s * rnd(.4, .7), e, { W: w, dur: rnd(2, 4.5) }); };
    const H = 3.5 + z;
    if (f === 'balle') { sol(.9, H, (h, u) => this.pose('jet', h.p, h.n, D, S * 1.7, S * 1.05, e, o)); vers(D, 5, (h, u) => mur(h, u, S * .9, 'eclat')); }
    else if (f === 'rafale') { for (let i = 0; i < 3; i++) { const c = cote(rnd(-.55, .55)); vers(v3(c.x * rnd(.3, 1.3), -1, c.z * rnd(.3, 1.3)), H, h => this.pose(i ? 'jet' : 'eclat', h.p, h.n, c, S * rnd(.8, 1.35), S * rnd(.6, .85), e, o)); } vers(D, 4, (h, u) => mur(h, u, S * .7, 'eclat')); }
    else if (f === 'perce') { sol(1.1, H + 1, h => this.pose('jet', h.p, h.n, D, S * 3, S * .85, e, o)); sol(.1, H, h => this.pose('eclat', h.p, h.n, D, S * .7, S * .6, e, o)); vers(D, 11, (h, u) => mur(h, u, S * 1.15, 'eclat')); }
    else if (f === 'pompe') { sol(.7, H, h => this.pose('gerbe', h.p, h.n, D, S * 2.3, S * 2, e, o)); for (const k of [-.5, .5]) { const c = cote(k + rnd(-.15, .15)); vers(v3(c.x * 1.4, -1, c.z * 1.4), H + 1, h => this.pose('gerbe', h.p, h.n, c, S * 1.3, S, e, o)); } vers(D, 6, (h, u) => mur(h, u, S * 1.5, 'gerbe')); }
    else if (f === 'lame') { const c = cote(1.571 + rnd(-.35, .35)); sol(.5, H, h => this.pose('lame', h.p, h.n, c, S * 2.1, S * 1.15, e, o)); vers(D, 3, (h, u) => this.pose('lame', h.p, h.n, c.clone().add(v3(0, rnd(-.7, .7), 0)), S * 1.7, S, e, o)); }
    else { sol(0, H + 1, h => this.pose('etoile', h.p, h.n, D, S * 2.5, S * 2.4, e, { W: w, brule: 1 })); for (let i = 0; i < 5; i++) { const c = cote(i * 1.257 + rnd(-.4, .4)); vers(v3(c.x, rnd(-.55, -.12), c.z), 6, (h, u) => { if (Math.abs(h.n.y) < .5) mur(h, u, S, 'eclat'); else this.pose('jet', h.p, h.n, c, S * rnd(1, 1.6), S * rnd(.5, .8), e, o); }); } }
    if (tete) vers(v3(D.x, .12, D.z), 7, (h, u) => mur(h, u, S * .8, 'etoile'));
  }
  // la bête ne bouge plus : une mare s'étale lentement sous elle
  mare(b, p, n, w) { p = p.clone(); n = n.clone(); const s = clamp(b.T.rad / .32, .85, 4.6) * rnd(.85, 1.15) + .2; this.pose('mare', p, n, b.d || v3(1, 0, 0), s, s * rnd(.75, 1), teinte(b), { W: w, dur: rnd(2.5, 4) }); }
  tick(dt, W, o) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), u = v3(); let any = false; this.u.sgT.value += dt;
    if (this.vif && o) this.vue.tick(W, o); if (this.att.length && !this.vue.u.length) { let n = 1; this.att = this.att.filter(q => n-- <= 0 || this.A.getZ(q.i) === q.T && q.f()); }
    if (this.file.length) { let n = 1; this.file = this.file.filter(o => (o.t -= dt) > 0 || n-- <= 0 || (o.g(), false)); }
    this.d.forEach((o, i) => {
      if (!o.on) return; any = true; o.t += dt; o.v.y -= R.GRAVITY * .8 * dt; const l = o.v.length(), s = l * dt; u.copy(o.v).divideScalar(l || 1); const h = W.ray(o.p, u, s + .02);
      if (h || o.t > 3) { o.on = false; this.g.setMatrixAt(i, HID); if (h && h.surf !== 'eau' && o.s > .016) this.tombe(h, u, o.s * rnd(5, 9), o.e, W); return; }
      o.p.addScaledVector(o.v, dt); const e = Math.min(1 + l * .16, 2.6); this.g.setMatrixAt(i, m.compose(o.p, q.setFromUnitVectors(Z, u), v3(o.s / Math.sqrt(e), o.s / Math.sqrt(e), o.s * e)));
    });
    this.g.visible = any; if (any) this.g.instanceMatrix.needsUpdate = true;
    if (this.sale) { this.sale = false; this.t.instanceMatrix.needsUpdate = this.t.instanceColor.needsUpdate = this.A.needsUpdate = this.B.needsUpdate = true; }
  }
}
