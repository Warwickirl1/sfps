// Ombres du soleil : le décor ne bouge pas, son ombre est calculée une fois puis recopiée ; seuls les soldats et les douilles sont redessinés à chaque image.
import * as THREE from 'three';
import { Q } from './core.js';
const LOT = +(Q.get('lot') ?? 4000);   // triangles par morceau de décor
export const FIXE = 2, MOBILE = 3;   // calques lus uniquement par la caméra du soleil
export function ombres(r, scene, sun) {
  const SM = r.shadowMap, full = SM.render, gl = r.getContext(), s = sun.shadow, none = () => {}; let keep = null, dirty = true, last = null;
  const pass = (layer, clear, a) => { const c = r.clear; if (!clear) r.clear = none; s.camera.layers.mask = 1 << layer; s.needsUpdate = true; try { full.apply(SM, a); } finally { r.clear = c; } };
  const fb = t => r.properties.get(t).__webglFramebuffer;
  const copy = (from, to) => { const rt = r.getRenderTarget(); r.setRenderTarget(to); r.state.buffers.depth.setMask(true); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from)); gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); r.setRenderTarget(rt); };
  SM.render = function (lights, sc, cam) {
    if (sc !== scene || !lights.includes(sun)) return full.call(SM, lights, sc, cam);
    const a = [[sun], sc, cam];
    if (dirty || !s.map || s.map !== last) {
      pass(FIXE, true, a); const w = s.map.width, h = s.map.height;
      if (!keep || keep.width !== w || keep.height !== h) { keep?.depthTexture.dispose(); keep?.dispose(); keep = new THREE.WebGLRenderTarget(w, h); keep.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); keep.depthTexture.format = THREE.DepthFormat; r.initRenderTarget(keep); }
      copy(s.map, keep); dirty = false; last = s.map;
    } else copy(keep, s.map);
    pass(MOBILE, false, a); if (lights.length > 1) { SM.needsUpdate = true; full.call(SM, lights.filter(l => l !== sun), sc, cam); }
  };
  return () => { dirty = true; };
}
// un objet mobile qui projette une ombre
export const mobile = o => o.traverse(m => { if (m.isMesh) m.layers.enable(MOBILE); });
// découpe un grand maillage en cases : ce qui est hors de l'écran n'est plus dessiné, et le plus proche passe en premier
export function morceaux(mesh, size) {
  const g = mesh.geometry, ix = g.index, p = g.attributes.position, I = ix?.array, n = I ? I.length / 3 : 0; if (Q.has('cases')) return cases(mesh, size); if (n <= LOT) return [mesh];
  // coupe en deux tant que le morceau est lourd et étendu : peu de morceaux pour une table presque vide, beaucoup là où il y a du détail
  const C = [0, 1, 2].map(() => new Float32Array(n)); for (let t = 0; t < n; t++) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; C[0][t] = (p.getX(a) + p.getX(b) + p.getX(c)) / 3; C[1][t] = (p.getY(a) + p.getY(b) + p.getY(c)) / 3; C[2][t] = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3; }
  const lots = [], coupe = T => {
    let ax = 0, e = 0, m = 0; if (T.length > LOT) for (const k of [0, 2, 1]) { let a = 1e9, b = -1e9; const c = C[k]; for (let i = 0; i < T.length; i++) { const x = c[T[i]]; if (x < a) a = x; if (x > b) b = x; } if (b - a > e) { e = b - a; ax = k; m = (a + b) / 2; } }
    if (e < size * .6) { lots.push(T); return; } const c = C[ax]; let na = 0; for (let i = 0; i < T.length; i++) if (c[T[i]] < m) na++; const A = new Uint32Array(na), B = new Uint32Array(T.length - na); let u = 0, v = 0; for (let i = 0; i < T.length; i++) if (c[T[i]] < m) A[u++] = T[i]; else B[v++] = T[i]; if (!u || !v) { lots.push(T); return; } coupe(A); coupe(B); };
  coupe(Uint32Array.from({ length: n }, (_, i) => i)); return poses(mesh, lots.map(T => { const l = new Uint32Array(T.length * 3); for (let i = 0; i < T.length; i++) { const t = T[i] * 3; l[i * 3] = I[t]; l[i * 3 + 1] = I[t + 1]; l[i * 3 + 2] = I[t + 2]; } return l; }));
}
// ancien découpage en cases égales, pour comparer : ?cases
function cases(mesh, size) {
  const g = mesh.geometry, ix = g.index, p = g.attributes.position; if (!ix || ix.count < 1500) return [mesh]; const cells = new Map(), I = ix.array;
  for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], k = Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / size) + ',' + Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / size); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(a, b, c); }
return poses(mesh, [...cells.values()]);
}
function poses(mesh, L) {
  const g = mesh.geometry, p = g.attributes.position;
  const v = new THREE.Vector3();
  return L.map(l => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(new THREE.BufferAttribute(p.count > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1)); const b = q.boundingBox = new THREE.Box3(); for (const i of l) b.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.matrixAutoUpdate = false; return m; });
}
