// Débris au sol : copeaux d'écorce, mottes, brindilles et cailloux sculptés (tools/debris.py), posés un par un. Purement visuel, sans collision.
// Chaque morceau ne pèse que 48 octets : sa forme est lue dans une image de nombres (uFo), en trois niveaux de détail.
import * as THREE from 'three'; import { fine, poser, encore, image } from './world.js';
import { NOIR, PLANCHER } from './world.js'; import { tlog } from './core.js'; import { FIXE } from './ombres.js';
const PAS = 12, NF = 17, VUE = { value: 170 };   // VUE : un débris rétrécit puis s'efface quand il ne fait plus que 2 points à l'écran, donc sans qu'on le voie
let FORMES = null, TX = null, uFo = null, BASE = null;
// un jeu par matière. Forme : part, tailles (mini, maxi), teintes (extrêmes), gris moyen de la texture, tailles des formes détaillée et moyenne, penchant
const G1 = .42, G2 = .72, JEUX = {
  terre: { loin: 34, t: [['motte', .50, .026, .118, [.046, .031, .021], [.165, .112, .072], G1, .060, .038, .5], ['ecorce', .28, .070, .30, [.14, .088, .054], [.42, .305, .200], G1, .13, .085, .30], ['brin', .12, .20, .85, [.085, .056, .031], [.24, .165, .095], G1, .27, .20, .22], ['sable', .10, .013, .050, [.42, .37, .29], [.78, .73, .64], G2, .032, .019, .4]] },
  jardin: { loin: 48, t: [['motte', .56, .04, .15, [.085, .052, .030], [.26, .165, .095], G1, .09, .055, .5], ['ecorce', .10, .08, .30, [.10, .062, .036], [.34, .24, .14], G1, .15, .10, .5], ['brin', .22, .18, .90, [.16, .13, .05], [.42, .36, .17], G1, .32, .22, .35], ['sable', .12, .02, .10, [.30, .27, .23], [.60, .55, .48], G2, .06, .03, .4]] },
  miettes: { loin: 40, t: [['motte', .44, .018, .125, [.42, .25, .11], [.86, .66, .40], G1, .060, .034, .8], ['ecorce', .10, .035, .15, [.30, .14, .05], [.60, .34, .14], G1, .09, .05, .9], ['sable', .46, .008, .028, [.80, .78, .74], [.95, .94, .92], G2, .040, .016, 1]] },
  gomme: { loin: 52, t: [['brin', .34, .045, .16, [.55, .50, .52], [.80, .72, .74], G1, .30, .09, .9], ['ecorce', .26, .05, .24, [.52, .34, .20], [.86, .64, .42], G1, .11, .07, 1.1], ['sable', .22, .008, .030, [.03, .03, .035], [.10, .10, .11], G2, .05, .018, 1], ['motte', .18, .012, .045, [.60, .56, .57], [.86, .80, .81], G1, .06, .026, 1]] },
  epices: { loin: 52, t: [['motte', .40, .012, .060, [.035, .028, .022], [.16, .12, .085], G1, .045, .026, 1], ['ecorce', .26, .03, .13, [.05, .13, .025], [.15, .30, .06], G1, .08, .045, .9], ['sable', .34, .010, .032, [.82, .80, .77], [.95, .94, .92], G2, .045, .016, 1]] },
  sel: { loin: 30, t: [['sable', 1, .012, .046, [1.2, 1.2, 1.2], [1.44, 1.44, 1.44], G2, .04, .022, 1]] },
  poivre: { loin: 34, t: [['motte', .55, .016, .060, [.020, .015, .011], [.13, .095, .06], G1, .055, .034, 1], ['sable', .25, .012, .042, [1.2, 1.2, 1.2], [1.44, 1.44, 1.44], G2, .05, .03, 1], ['ecorce', .20, .04, .12, [.04, .13, .02], [.13, .30, .05], G1, .09, .05, .9]] },
  poussiere: { loin: 52, t: [['sable', .40, .010, .045, [.40, .36, .30], [.75, .70, .62], G2, .06, .022, 1], ['brin', .38, .07, .34, [.25, .27, .32], [.70, .66, .62], G1, .40, .16, .5], ['motte', .22, .015, .060, [.30, .26, .22], [.58, .52, .45], G1, .08, .030, 1]] } };
const amas_ = (v, k) => { const t = Math.min(1, Math.max(0, (v - .42) / .3)); return 1 - k + k * t * t * (3 - 2 * t); };
let FIN; export const formesFines = () => FIN ||= Promise.all(TX.map(async (t, i) => poser([t], await fine(`assets/tex/debris_${['albedo', 'normal'][i]}.webp`))));
export async function formes(vite) {
  if (FORMES) return vite ? 0 : formesFines(); const j = await encore(async () => (await fetch('assets/models/debris.json')).json(), 'debris'), F = {}, mx = [0, 0, 0], rg = [0, 0, 0]; for (const f of j) mx[f.l] = Math.max(mx[f.l], f.i.length);
  const L = mx[0], H = NF * 6, D = new Float32Array(L * H * 4);
  for (const f of j) { const k = rg[f.l]++, y = (f.l * NF + k) * 2; if (!f.l) { let b = 0; for (let i = 1; i < f.p.length; i += 3) b = Math.min(b, f.p[i]); (F[f.t] ||= []).push([k, -b]); } for (let v = 0; v < L; v++) { const i = f.i[v] ?? f.i[0], A = (y * L + v) * 4, B = A + L * 4; for (let z = 0; z < 3; z++) { D[A + z] = f.p[i * 3 + z]; D[B + z] = f.n[i * 3 + z]; } D[A + 3] = f.u[i * 2]; D[B + 3] = f.u[i * 2 + 1]; } }
  const t = new THREE.DataTexture(D, L, H, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; uFo = { value: t };
  BASE = mx.map((n, l) => Float32Array.from({ length: n * 3 }, (_, i) => i % 3 ? i % 3 > 1 ? 0 : l * NF : i / 3));
  TX = await Promise.all(['albedo', 'normal'].map(k => image(`assets/${vite ? 'petit' : 'tex'}/debris_${k}.webp`))); TX[0].colorSpace = THREE.SRGBColorSpace; for (const t of TX) { t.flipY = false; t.anisotropy = 4; } if (!vite) FIN = Promise.resolve(); FORMES = F;
}
const LIRE = `#include <uv_vertex>
 int dY=int(iC.x+position.y+.5)*2; vec4 dA=texelFetch(uFo,ivec2(int(position.x+.5),dY),0), dB=texelFetch(uFo,ivec2(int(position.x+.5),dY+1),0);`, TETE = `uniform highp sampler2D uFo; attribute vec4 iA,iB,iC; vec3 tq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);} vec3 dep(float c){return vec3(mod(c,256.),mod(floor(c/256.),256.),floor(c/65536.))/255.;}\n`;
// L : les surfaces ; lm : carte de lumière ; n : nombre de débris ; amas : 0 partout pareil, 1 en petits tas
export function debris(L, lm, n, jeu = 'terre', amas = 0, bord = null, haut = null, graine = 5) {
  let s = graine; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, t0 = performance.now(), J = JEUX[jeu], LOIN = J.loin, CASE = amas ? 13 : 8, OD = [], base = BASE.map(b => new THREE.BufferAttribute(b, 3));
  const F = [], W = [], a = new THREE.Vector3(), b = a.clone(), c = a.clone(), e = a.clone(), f = a.clone(); let tot = 0;
  for (const m of L) { const P = m.geometry.attributes.position, ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]); c.fromBufferAttribute(P, ix[i + 2]); e.subVectors(b, a).cross(f.subVectors(c, a)); const l = e.length(); if (l < 1e-9 || e.y / l < (haut ? .9 : .5) || haut && (a.y < haut[0] || a.y > haut[1])) continue; if (bord && ![a, b, c].some(bord) && l < 60) continue; tot += l; F.push(m, i); W.push(tot); } }
  if (!W.length) return null; const H = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7 + graine) * 43758.5453; return x - Math.floor(x); }, bruit = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v); return (H(i, j) * (1 - k) + H(i + 1, j) * k) * (1 - l) + (H(i, j + 1) * (1 - k) + H(i + 1, j + 1) * k) * l; };
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(lm.image, 0, 0, S, S); const px = x.getImageData(0, 0, S, S).data;
  const K = new Map(), q = new THREE.Quaternion(), q2 = q.clone(), eu = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0), N = a.clone(), Ty = J.t, pack = (r, g, b) => (r | 0) + (g | 0) * 256 + (b | 0) * 65536;
  // du plus gros au plus petit à l'écran : au loin, on ne dessine que le début de chaque case
  const tas = Array.from({ length: n }, () => { let z = r(), y = Ty[0]; for (const w of Ty) { if (z < w[1]) { y = w; break; } z -= w[1]; } const sc = y[2] + (y[3] - y[2]) * r() ** 2.6; return [y, FORMES[y[0]], sc, sc > y[7] ? 0 : sc > y[8] ? 1 : 2]; }).sort((a, b) => a[3] - b[3] || b[2] - a[2]);
  for (const [T, G, sc, lod] of tas) {
    const t = r() * tot; let lo = 0, hi = W.length - 1; while (lo < hi) { const m = lo + hi >> 1; W[m] < t ? lo = m + 1 : hi = m; } const i = F[lo * 2 + 1], g = F[lo * 2].geometry, P = g.attributes.position, U = g.attributes.uv1, ix = g.index.array; let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const k = 1 - u - w, A = ix[i], B = ix[i + 1], C = ix[i + 2];
    a.fromBufferAttribute(P, A); b.fromBufferAttribute(P, B); c.fromBufferAttribute(P, C); N.subVectors(b, a).cross(f.subVectors(c, a)).normalize(); const [fo, bas] = G[r() * G.length | 0], en = bas * sc * .5, X = a.x * k + b.x * u + c.x * w, Y = a.y * k + b.y * u + c.y * w, Z = a.z * k + b.z * u + c.z * w;   // enfoncé d'un tiers
    if (bord && !bord(a.set(X, 0, Z))) continue;
    if (amas && r() > amas_(bruit(X * .35, Z * .35) * .65 + bruit(X * 1.3 + 9, Z * 1.3) * .35, amas)) continue;
    const lu = U.getX(A) * k + U.getX(B) * u + U.getX(C) * w, lv = U.getY(A) * k + U.getY(B) * u + U.getY(C) * w, l = (Math.min(S - 1, Math.max(0, lv * S | 0)) * S + Math.min(S - 1, Math.max(0, lu * S | 0))) * 4, m = r(), co = [0, 1, 2].map(j => Math.min(255, Math.sqrt((T[4][j] + (T[5][j] - T[4][j]) * m) / T[6] / 2) * 255));
    q.setFromUnitVectors(up, N).multiply(q2.setFromEuler(eu.set((r() - .5) * T[9], r() * 6.283, (r() - .5) * T[9])));
    const key = Math.floor(X / CASE) + ',' + Math.floor(Z / CASE); let D = K.get(key); if (!D) K.set(key, D = { d: [], s: [], k: [0, 0, 0], b: new THREE.Box3() }); D.k[lod]++; D.b.expandByPoint(a.set(X, Y, Z));
    const d = [X + N.x * en, Y + N.y * en, Z + N.z * en, sc, q.x, q.y, q.z, q.w, fo, pack(...co), pack(px[l], px[l + 1], px[l + 2]), 1 / bas]; D.d.push(...d); D.s.push(sc); if (sc * (T[0] === 'brin' ? .22 : 1) > .05) OD.push(...d);
  }
  const M = new THREE.MeshStandardMaterial({ roughness: .94, map: TX[0], normalMap: TX[1], normalScale: new THREE.Vector2(1.25, 1.25) }), uLm = M.userData.lm = { value: 1 };
  M.onBeforeCompile = s => {
    s.uniforms.uNoir = NOIR; s.uniforms.uLm = uLm; s.uniforms.uPl = PLANCHER; s.uniforms.uFo = uFo; s.uniforms.uK = VUE;
    s.vertexShader = TETE + 'uniform float uK; varying vec4 vCol; varying vec3 vLm;\n' + s.vertexShader.replace('#include <uv_vertex>', LIRE + ' vMapUv=vNormalMapUv=vec2(dA.w,dB.w);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tq(iB,dB.xyz);').replace('#include <begin_vertex>', `float dQ=distance(iA.xyz,cameraPosition),dM=min(iA.w*uK,${LOIN.toFixed(1)}); vec3 transformed=iA.xyz+tq(iB,dA.xyz)*iA.w*(1.-smoothstep(dM*.72,dM,dQ));
 vec3 dC=dep(iC.y); vCol=vec4(dC*dC*2.,.30+.70*clamp(dA.y*iC.w*.75+.45,0.,1.)); vLm=pow(dep(iC.z),vec3(2.2));`);
    s.fragmentShader = 'uniform float uNoir,uLm,uPl; varying vec4 vCol; varying vec3 vLm;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vCol.rgb;')
      .replace('#include <lights_fragment_maps>', 'vec3 li=vLm*uLm; irradiance+=sqrt(li*li+vec3(1.,.9,.8)*uPl)*uNoir*vCol.a;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=mix(.45,1.,vCol.a);');
  };
  M.customProgramCacheKey = () => 'debris' + LOIN;
  const OM = new THREE.MeshDepthMaterial(); OM.onBeforeCompile = s => { s.uniforms.uFo = uFo; s.vertexShader = TETE + s.vertexShader.replace('#include <uv_vertex>', LIRE).replace('#include <begin_vertex>', 'vec3 transformed=iA.xyz+tq(iB,dA.xyz)*iA.w;'); }; OM.customProgramCacheKey = () => 'debris_ombre';
  const R = new THREE.Group(); R.name = 'debris'; R.updateMatrixWorld = () => {}; const cc = new THREE.Vector3(), cases = [];
  const lot = (B, c, lod, de, n, m) => { const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', base[lod]); ['iA', 'iB', 'iC'].forEach((k, i) => h.setAttribute(k, new THREE.InterleavedBufferAttribute(B, 4, de * PAS + i * 4))); h.instanceCount = n; h.boundingSphere = c; const o = new THREE.Mesh(h, m); o.receiveShadow = m === M; o.visible = m === OM; return o; };
  // les plus gros projettent leur ombre, calculée une seule fois avec le décor
  if (OD.length) { const w = lot(new THREE.InstancedInterleavedBuffer(new Float32Array(OD), PAS, 1), new THREE.Sphere(cc.clone(), 1e4), 1, 0, OD.length / PAS, OM); w.customDepthMaterial = OM; w.castShadow = true; w.layers.set(FIXE); R.add(w); }
  for (const D of K.values()) {
    const B = new THREE.InstancedInterleavedBuffer(new Float32Array(D.d), PAS, 1), nb = D.d.length / PAS, k0 = D.k[0], k1 = k0 + D.k[1], c = D.b.getBoundingSphere(new THREE.Sphere()); c.radius += .4; D.d = null;
    // tout près : trois niveaux ; plus loin, les gros morceaux passent à la forme moyenne, puis à la plus simple
    const g = new THREE.Group(), pr = [lot(B, c, 0, 0, k0, M), lot(B, c, 1, k0, k1 - k0, M), lot(B, c, 2, k1, nb - k1, M)], mi = [lot(B, c, 1, 0, k1, M)], lo = [lot(B, c, 2, 0, nb, M)], tous = [...pr, mi[0], lo[0]]; g.add(...tous); g.visible = false; R.add(g);
    // nombre de débris encore visibles à cette distance, par niveau de forme (ils sont rangés du plus gros au plus petit dans chaque niveau)
    const sc = D.s, fin = (a, b, v) => { while (a < b) { const m = a + b >> 1; sc[m] >= v ? a = m + 1 : b = m; } return a; };
    cases.push((q, p) => { const d = Math.max(p.distanceTo(c.center) - c.radius, 0); if (!(g.visible = q > 0 && d < LOIN)) return; for (const o of tous) o.visible = false; const v = d / VUE.value, gros = fin(0, k0, v), moy = fin(k0, k1, v), pt = fin(k1, nb, v), va = (o, n) => { o.geometry.instanceCount = n; o.visible = n > 0; }; if (d < (q > 1 ? 6 : 2.5)) { va(pr[0], k0); va(pr[1], moy - k0); va(pr[2], pt - k1); } else if (d < 6) { va(mi[0], moy > k0 ? moy : gros); va(pr[2], pt - k1); } else va(lo[0], pt > k1 ? pt : moy > k0 ? moy : gros); });
  }
  R.userData.vu = (cam, q) => { VUE.value = q > 1 ? 340 : 170; cc.setFromMatrixPosition(cam.matrixWorld); for (const f of cases) f(q, cc); };
  tlog('DEBRIS', jeu, Math.round(performance.now() - t0), 'ms', K.size, 'cases'); R.userData.mat = M; return R;
}
// feuilles : le soleil passe au travers quand il est derrière
export function feuille(m, k, sd) {
  m.alphaToCoverage = true;
  m.onBeforeCompile = s => {
    // l'ombre est lue un peu plus près du soleil : une tige ou une feuille ne se fait plus d'ombre à elle-même
    s.uniforms.uFe = { value: k }; s.uniforms.uSo = { value: sd.clone().normalize().multiplyScalar(-.28) };
    s.vertexShader = 'uniform vec3 uSo; varying float vHa;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHa=position.y;').replace('#include <shadowmap_vertex>', 'worldPosition.xyz+=uSo;\n#include <shadowmap_vertex>');
    // une feuille à l'ombre d'une autre reçoit encore un peu de soleil à travers
    s.fragmentShader = 'uniform float uFe; varying float vHa;\n' + s.fragmentShader
      // une feuille vue par la tranche disparaît au lieu de se couper en pointillés
      .replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 fa=cross(dFdx(vViewPosition),dFdy(vViewPosition)); diffuseColor.a*=smoothstep(.015,.075,abs(dot(normalize(fa),normalize(vViewPosition)))); }').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ float ha=mix(.28,1.,smoothstep(.5,9.,vHa)); irradiance*=ha*vec3(.86,.84,.70); }').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap', '.15 + .85 * getShadow( directionalShadowMap')).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n // les tiges brunes ne laissent pas passer le soleil\n opaque=max(smoothstep(1.0,1.22,diffuseColor.g/max(diffuseColor.r,.004)),smoothstep(.30,.45,diffuseColor.r));').replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
float opaque=1.;
void RE_Direct_Feuille(const in IncidentLight L,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 cn,const in PhysicalMaterial ma,inout ReflectedLight rl){
 RE_Direct_Physical(L,gp,gn,gv,cn,ma,rl); vec3 c=ma.diffuseColor; float y=dot(c,vec3(.3,.6,.1)); c=max(mix(vec3(y),c,1.35),0.)*vec3(1.25,1.15,.55);
 rl.directDiffuse+=saturate(-dot(gn,L.direction)*.8+.2)*L.color*c*uFe*opaque*RECIPROCAL_PI+(1.-opaque)*.45*L.color*ma.diffuseColor*RECIPROCAL_PI; }
#undef RE_Direct
#define RE_Direct RE_Direct_Feuille`);
  };
  m.customProgramCacheKey = () => 'feuille';
}
