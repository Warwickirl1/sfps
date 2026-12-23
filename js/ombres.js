// Ombres du soleil : le décor ne bouge pas, son ombre est calculée une fois puis recopiée ; seuls les soldats et les douilles sont redessinés à chaque image.
import * as THREE from 'three';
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
  const g = mesh.geometry, ix = g.index, p = g.attributes.position; if (!ix || ix.count < 1500) return [mesh]; const cells = new Map(), I = ix.array;
  for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], k = Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / size) + ',' + Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / size); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(a, b, c); }
  const v = new THREE.Vector3();
  return [...cells.values()].map(l => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(new THREE.BufferAttribute(p.count > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1)); const b = q.boundingBox = new THREE.Box3(); for (const i of l) b.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.matrixAutoUpdate = false; return m; });
}
