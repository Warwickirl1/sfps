// Débris au sol : copeaux d'écorce, mottes, brindilles et grains de sable, posés un par un sur la terre. Purement visuel, sans collision.
import * as THREE from 'three';
import { NOIR } from './world.js'; import { tlog } from './core.js';
const CASE = 9, LOIN = 30;
// formes très légères ; le grain vient de la texture de relief de la terre
function boule(k, sx, sy, sz, r, e = 1) {   // octaèdre subdivisé, bosselé
  const g = new THREE.OctahedronGeometry(1, 1), p = g.attributes.position, V = [], I = [], M = new Map();
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(2)).join(); let j = M.get(key); if (j === undefined) { M.set(key, j = V.length / 3); const a = 1 + (r() - .5) * k; const E = x => Math.sign(x) * Math.abs(x) ** e; V.push(E(p.getX(i)) * a * sx, E(p.getY(i)) * a * sy, E(p.getZ(i)) * a * sz); } I.push(j); }
  return fini(V, I);
}
function tige(r) { const V = [], I = [], n = 5; for (let i = 0; i < 3; i++) { const y = (r() - .5) * .10, z = (r() - .5) * .14, e = i === 1 ? .055 : .032; for (let j = 0; j < n; j++) { const a = j / n * 6.283; V.push(i - 1, y + Math.sin(a) * e, z + Math.cos(a) * e); } } for (let i = 0; i < 2; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, b, a + n, b, b + n, a + n); } return fini(V, I); }
function fini(V, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return { p: V, n: g.attributes.normal.array, i: I, c: V.length / 3 }; }
const lin = c => c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
// mesh : le sol ; lm : carte de lumière ; n : nombre de débris
export function debris(mesh, lm, n, graine = 5) {
  let s = graine; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const t0 = performance.now(), T = [[.50, [0, 1, 2, 3].map(() => boule(.8, 1, .78, .86, r)), [.03, .125], [[.030, .018, .010], [.115, .070, .040]], 1], [.30, [0, 1, 2, 3].map(() => boule(.55, 1, .13, .5, r, .45)), [.07, .30], [[.14, .080, .042], [.42, .275, .155]], 2], [.09, [0, 1, 2].map(() => tige(r)), [.13, .55], [[.12, .075, .04], [.29, .20, .10]], 5], [.11, [0, 1].map(() => boule(.2, 1, .8, .85, r)), [.012, .036], [[.42, .36, .27], [.62, .57, .49]], 1]];
  const g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv1, ix = g.index.array, F = [], W = [], a = new THREE.Vector3(), b = a.clone(), c = a.clone(), e = a.clone(), f = a.clone(); let tot = 0;
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]); c.fromBufferAttribute(P, ix[i + 2]); e.subVectors(b, a).cross(f.subVectors(c, a)); const l = e.length(); if (l < 1e-9 || e.y / l < .5) continue; tot += l; F.push(i); W.push(tot); }
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(lm.image, 0, 0, S, S); const px = x.getImageData(0, 0, S, S).data;
  const K = new Map(), q = new THREE.Quaternion(), q2 = q.clone(), up = new THREE.Vector3(0, 1, 0), N = a.clone(), v = a.clone(), L = [0, 0, 0];
  // du plus gros au plus petit : au loin, on ne dessine que le début de chaque case
  const tas = Array.from({ length: n }, () => { let z = r(), ty = T[0]; for (const y of T) { if (z < y[0]) { ty = y; break; } z -= y[0]; } return [ty, ty[2][0] + (ty[2][1] - ty[2][0]) * r() ** 2.4]; }).sort((a, b) => b[1] - a[1]);
  for (const [ty, sc] of tas) {
    const t = r() * tot; let lo = 0, hi = W.length - 1; while (lo < hi) { const m = lo + hi >> 1; W[m] < t ? lo = m + 1 : hi = m; } const i = F[lo]; let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const A = ix[i], B = ix[i + 1], C = ix[i + 2]; a.fromBufferAttribute(P, A); b.fromBufferAttribute(P, B); c.fromBufferAttribute(P, C); N.subVectors(b, a).cross(f.subVectors(c, a)).normalize(); const o = f.set(0, 0, 0).addScaledVector(a, 1 - u - w).addScaledVector(b, u).addScaledVector(c, w);
    const lu = U.getX(A) * (1 - u - w) + U.getX(B) * u + U.getX(C) * w, lv = U.getY(A) * (1 - u - w) + U.getY(B) * u + U.getY(C) * w, pi = (Math.min(S - 1, Math.max(0, lv * S | 0)) * S + Math.min(S - 1, Math.max(0, lu * S | 0))) * 4; for (let j = 0; j < 3; j++) L[j] = px[pi + j];
    const G = ty[1][r() * ty[1].length | 0], m = r(), col = [0, 1, 2].map(j => (ty[3][0][j] + (ty[3][1][j] - ty[3][0][j]) * m));
    q.setFromUnitVectors(up, N).multiply(q2.setFromEuler(new THREE.Euler((r() - .5) * .5, r() * 6.283, (r() - .5) * .3)));
    const key = Math.floor(o.x / CASE) + ',' + Math.floor(o.z / CASE); let D = K.get(key); if (!D) K.set(key, D = { p: [], n: [], c: [], l: [], u: [], i: [], k: 0 });
    const du = r() * 7, dv = r() * 7; for (let j = 0; j < G.c; j++) {
      v.set(G.p[j * 3], G.p[j * 3 + 1], G.p[j * 3 + 2]); const gx = v.x, gy = v.y, gz = v.z; v.applyQuaternion(q).multiplyScalar(sc); const h = v.dot(N) / sc; D.p.push(o.x + v.x + N.x * sc * .12, o.y + v.y + N.y * sc * .12, o.z + v.z + N.z * sc * .12);
      v.set(G.n[j * 3], G.n[j * 3 + 1], G.n[j * 3 + 2]).applyQuaternion(q); D.n.push(v.x * 127, v.y * 127, v.z * 127, 0); const o2 = .35 + .65 * Math.min(1, Math.max(0, h * 1.6 + .55)); D.c.push(...col.map(y => Math.sqrt(y) * 255), o2 * 255); D.l.push(L[0], L[1], L[2], 255); D.u.push(du + (gx / ty[4] + gy * .7) * sc * 1.6, dv + (gz - gy * .7) * sc * 1.6); }
    for (const j of G.i) D.i.push(D.k + j); D.k += G.c;
  }
  const tm = mesh.material, M = new THREE.MeshStandardMaterial({ roughness: .92, normalMap: tm.normalMap, normalScale: new THREE.Vector2(1.5, 1.5) }), uLm = M.userData.lm = { value: 1 };
  M.onBeforeCompile = s => {
    s.uniforms.uNoir = NOIR; s.uniforms.uLm = uLm;
    s.vertexShader = 'attribute vec4 aCol, aLum; varying vec4 vCol; varying vec3 vLm;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 vCol=vec4(aCol.rgb*aCol.rgb,aCol.a); vLm=pow(aLum.rgb,vec3(2.2)); transformed.y-=.16*smoothstep(${LOIN - 12}.,${LOIN - 2}.,distance(position,cameraPosition));`);
    s.fragmentShader = 'uniform float uNoir,uLm; varying vec4 vCol; varying vec3 vLm;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vCol.rgb;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n diffuseColor.rgb*=1.;')
      .replace('#include <lights_fragment_maps>', 'vec3 li=vLm*uLm; irradiance+=sqrt(li*li+vec3(.30,.27,.24))*uNoir*vCol.a;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=mix(.45,1.,vCol.a);');
  };
  M.customProgramCacheKey = () => 'debris';
  const R = new THREE.Group(); R.name = 'debris';
  for (const D of K.values()) {
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); h.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(D.n), 4, true)); h.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(D.c), 4, true)); h.setAttribute('aLum', new THREE.BufferAttribute(new Uint8Array(D.l), 4, true)); h.setAttribute('uv', new THREE.Float32BufferAttribute(D.u, 2)); h.setIndex(new THREE.BufferAttribute(D.k > 65535 ? new Uint32Array(D.i) : new Uint16Array(D.i), 1));
    h.computeBoundingSphere(); const o = new THREE.Mesh(h, M); o.receiveShadow = true; o.matrixAutoUpdate = false; const nb = D.i.length, c = h.boundingSphere, cc = new THREE.Vector3(); o.userData.vu = (cam, q) => { cc.setFromMatrixPosition(cam.matrixWorld); const d = cc.distanceTo(c.center) - c.radius; o.visible = q > 0 && d < LOIN; if (o.visible) h.setDrawRange(0, Math.floor(nb / 3 * Math.min(1, Math.max(.16, 1.12 - d * .05)) * (q > 1 ? 1 : .55)) * 3); }; R.add(o);
  }
  tlog('DEBRIS', Math.round(performance.now() - t0), 'ms', K.size, 'cases'); R.userData.mat = M; return R;
}
// feuilles : le soleil passe au travers quand il est derrière
export function feuille(m, k, sd) {
  m.onBeforeCompile = s => {
    // l'ombre est lue un peu plus près du soleil : une tige ou une feuille ne se fait plus d'ombre à elle-même
    s.uniforms.uFe = { value: k }; s.uniforms.uSo = { value: sd.clone().normalize().multiplyScalar(-.28) };
    s.vertexShader = 'uniform vec3 uSo;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', 'worldPosition.xyz+=uSo;\n#include <shadowmap_vertex>');
    // une feuille à l'ombre d'une autre reçoit encore un peu de soleil à travers
    s.fragmentShader = 'uniform float uFe;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap', '.32 + .68 * getShadow( directionalShadowMap')).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Direct_Feuille(const in IncidentLight L,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 cn,const in PhysicalMaterial ma,inout ReflectedLight rl){
 RE_Direct_Physical(L,gp,gn,gv,cn,ma,rl); vec3 c=ma.diffuseColor; float y=dot(c,vec3(.3,.6,.1)); c=max(mix(vec3(y),c,1.35),0.)*vec3(1.25,1.15,.55);
 rl.directDiffuse+=saturate(-dot(gn,L.direction)*.8+.2)*L.color*c*uFe*RECIPROCAL_PI; }
#undef RE_Direct
#define RE_Direct RE_Direct_Feuille`);
  };
  m.customProgramCacheKey = () => 'feuille';
}
