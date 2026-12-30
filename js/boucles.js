// Boucles de coton des serviettes, boutons des brocolis et gouttes d'eau posées autour du lavabo. Purement visuel : dessiné en série par la carte graphique, rien à télécharger.
import * as THREE from 'three'; import { NOIR, PLANCHER } from './world.js'; import { tlog } from './core.js';
const CASE = 7, HAUT = new THREE.Vector3(0, 1, 0);
const TEINTE = { eponge: [.80, .74, .64], eponge_c: [.72, .27, .19], eponge_b: [.18, .38, .45], broc: [.062, .180, .021] };   // couleurs de mini_bain.py, en lumière linéaire
// une boucle de fil : départ et retour au même pied, un peu vrillée
function boucle(seg, cot) {
  const P = [], N = [], I = [], T = [], c = new THREE.CatmullRomCurve3([[.05, -.10, 0], [.20, .30, .05], [.17, .72, .10], [0, .92, .06], [-.18, .70, -.04], [-.19, .28, -.06], [-.05, -.10, 0]].map(q => new THREE.Vector3(...q))), F = c.computeFrenetFrames(seg), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const p = c.getPointAt(i / seg); for (let j = 0; j < cot; j++) { const a = j / cot * 6.2832; n.copy(F.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)); P.push(p.x + n.x * .12, p.y + n.y * .12, p.z + n.z * .12); N.push(n.x, n.y, n.z); T.push(i / seg * 9 + j / cot, 0); if (i < seg) { const k = (j + 1) % cot, A = i * cot + j, B = i * cot + k, C = A + cot, D = B + cot; I.push(A, B, C, B, D, C); } } }
  return { p: new THREE.Float32BufferAttribute(P, 3), n: new THREE.Float32BufferAttribute(N, 3), t: new THREE.Float32BufferAttribute(T, 2), i: new THREE.BufferAttribute(new Uint16Array(I), 1) };
}
// un bouton de brocoli : petite boule un peu pointue, tenue par le bas
function bouton(d) {
  const g = new THREE.IcosahedronGeometry(.5, d), P = g.attributes.position, m = new Map(), Q = [], I = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(4)).join(); if (!m.has(k)) { m.set(k, Q.length / 3); Q.push(P.getX(i), P.getY(i), P.getZ(i)); } I.push(m.get(k)); }
  const N = Q.map(v => v * 2), T = []; for (let i = 0; i < Q.length; i += 3) { Q[i + 1] = Q[i + 1] * 1.25 + .28; T.push(.0, 0); } return { p: new THREE.Float32BufferAttribute(Q, 3), n: new THREE.Float32BufferAttribute(N, 3), t: new THREE.Float32BufferAttribute(T, 2), i: new THREE.BufferAttribute(new Uint16Array(I), 1) };
}
export function boucles(L, lm, dens, dedans, bout = false) {
  const LOIN = bout ? 13 : 17, PEN = bout ? .5 : 1.5, VAR = bout ? .75 : .26, ECH = bout ? [.15, .10] : [.30, .13], BAS = bout ? -.8 : -.45;
  let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, t0 = performance.now(), S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(lm.image, 0, 0, S, S); const px = x.getImageData(0, 0, S, S).data;
  const [a, b, c, e, f, N, X] = Array.from({ length: 7 }, () => new THREE.Vector3()), q = new THREE.Quaternion(), q2 = q.clone(), eu = new THREE.Euler(), K = new Map(); let tot = 0;
  for (const m of L) {
    const T = TEINTE[m.material.name], P = m.geometry.attributes.position, U = m.geometry.attributes.uv1, ix = m.geometry.index.array; let re = 0;
    for (let i = 0; i < ix.length; i += 3) {
      a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]); c.fromBufferAttribute(P, ix[i + 2]); N.crossVectors(e.subVectors(b, a), f.subVectors(c, a)); const l = N.length(); if (l < 1e-7) continue; N.divideScalar(l); if (N.y < BAS || a.y < -.2) continue;
      for (re += l / 2 * dens; re >= 1; re--) {
        let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const k = 1 - u - v; X.set(0, 0, 0).addScaledVector(a, k).addScaledVector(b, u).addScaledVector(c, v); if (!dedans(X)) continue;
        const lu = U.getX(ix[i]) * k + U.getX(ix[i + 1]) * u + U.getX(ix[i + 2]) * v, lv = U.getY(ix[i]) * k + U.getY(ix[i + 1]) * u + U.getY(ix[i + 2]) * v, o = (Math.min(S - 1, lv * S | 0) * S + Math.min(S - 1, lu * S | 0)) * 4; if (px[o] + px[o + 1] + px[o + 2] < 150) continue;   // caché entre deux plis
        q.setFromUnitVectors(HAUT, N).multiply(q2.setFromEuler(eu.set((r() - .5) * PEN, r() * 6.283, (r() - .5) * PEN))); const key = Math.floor(X.x / CASE) + ',' + Math.floor(X.y / CASE) + ',' + Math.floor(X.z / CASE); let D = K.get(key); if (!D) K.set(key, D = { d: [], b: new THREE.Box3() }); D.b.expandByPoint(X); const g = bout ? .55 + VAR * r() + (r() < .12 ? .5 : 0) : .86 + VAR * r();
        D.d.push(X.x, X.y, X.z, ECH[0] + ECH[1] * r(), q.x, q.y, q.z, q.w, T[0] * g, T[1] * g, T[2] * g, 0, px[o] / 255, px[o + 1] / 255, px[o + 2] / 255, 0); tot++;
      }
    }
  }
  if (!tot) return null;
  const M = new THREE.MeshStandardMaterial({ roughness: bout ? .62 : .95, envMapIntensity: .3 }), uLm = M.userData.lm = { value: 1 };
  M.onBeforeCompile = s => {
    s.uniforms.uNoir = NOIR; s.uniforms.uLm = uLm; s.uniforms.uPl = PLANCHER;
    s.vertexShader = 'attribute vec4 iA,iB,iC,iD; varying vec4 vCol; varying vec3 vLm; attribute vec2 aT; varying float vT; vec3 tq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tq(iB,normal);').replace('#include <begin_vertex>', `float dQ=distance(iA.xyz,cameraPosition); vec3 transformed=iA.xyz+tq(iB,position)*iA.w*(1.-smoothstep(${(LOIN * .62).toFixed(1)},${LOIN.toFixed(1)},dQ)); vCol=vec4(iC.rgb,clamp(position.y*1.05+.18,0.,1.)); vLm=pow(iD.rgb,vec3(2.2)); vT=aT.x;`);
    s.fragmentShader = 'uniform float uNoir,uLm,uPl; varying vec4 vCol; varying vec3 vLm; varying float vT;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vCol.rgb*mix(.42,1.08,vCol.a)*(1.-.30*smoothstep(.55,1.,abs(sin(vT*6.2832)))*(1.-smoothstep(3.,9.,length(vViewPosition))));').replace('#include <lights_fragment_maps>', 'vec3 li=vLm*uLm; irradiance+=sqrt(li*li+vec3(1.,.9,.8)*uPl)*uNoir*mix(.45,1.,vCol.a);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=mix(.35,1.,vCol.a);');
  }; M.customProgramCacheKey = () => 'boucles' + LOIN;
  const G = bout ? [bouton(1), bouton(0)] : [boucle(11, 6), boucle(6, 3)], R = new THREE.Group(), cc = new THREE.Vector3(), cases = []; R.name = 'boucles'; R.updateMatrixWorld = () => {};
  for (const D of K.values()) {
    const B = new THREE.InstancedInterleavedBuffer(new Float32Array(D.d), 16, 1), sp = D.b.getBoundingSphere(new THREE.Sphere()); sp.radius += .4; const n = D.d.length / 16; D.d = null;
    const O = G.map(g => { const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', g.p); h.setAttribute('normal', g.n); h.setAttribute('aT', g.t); h.setIndex(g.i); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => h.setAttribute(k, new THREE.InterleavedBufferAttribute(B, 4, i * 4))); h.instanceCount = n; h.boundingSphere = sp; const o = new THREE.Mesh(h, M); o.receiveShadow = true; o.visible = false; o.updateMatrixWorld = () => {}; R.add(o); return o; });
    cases.push((p, q) => { const d = Math.max(p.distanceTo(sp.center) - sp.radius, 0); O[0].visible = q > 0 && d < 3; O[1].visible = q > 0 && d >= 3 && d < LOIN; });
  }
  R.userData.vu = (cam, q) => { cc.setFromMatrixPosition(cam.matrixWorld); for (const f of cases) f(cc, q); }; R.userData.mat = M; tlog('BOUCLES', tot, K.size, 'cases', Math.round(performance.now() - t0), 'ms'); return R;
}
// ---------- gouttes : dômes d'eau. Sombres du côté du soleil, éclairées à l'opposé, comme une petite loupe ----------
export function gouttes(W, c) {
  let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, sun = new THREE.Vector3(...W.cfg.sun_dir).normalize().negate(), o = new THREE.Vector3(), d = new THREE.Vector3(), G = [[], []], V = [], M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = q.clone(), e = new THREE.Vector3();
  const pose = (h, R, coule) => {
    for (const g of V) if (g.p.distanceToSquared(h.p) < ((g.R + R) * 1.06) ** 2) return; V.push({ p: h.p, R });
    q.setFromUnitVectors(HAUT, h.n); if (!coule) q.multiply(q2.setFromAxisAngle(HAUT, r() * 6.283)); G[R > .17 ? 0 : 1].push([M4.compose(h.p.addScaledVector(h.n, -.004), q, e.set(R, R * (.62 - .22 * Math.min(R, 1)), R)).clone(), r() * 6.283, coule || 0]);
  };
  for (let i = 0; i < 1500; i++) {   // autour de la vasque, de moins en moins loin du bord, et en plus grand nombre près du robinet
    const a = r() * 6.283, C = Math.cos(a), S = Math.sin(a), rob = i % 3 === 0, k = 1.09 + (-Math.log(1 - r() * .97)) * .13; o.set(rob ? (r() - .5) * 34 : c.a * k * Math.sign(C) * Math.abs(C) ** (2 / c.n), 3, rob ? -30 - r() * 14 : c.z + c.b * k * Math.sign(S) * Math.abs(S) ** (2 / c.n)); if (o.z > 35.5 || o.z < -47) continue;
    const h = W.ray(o, d.set(0, -1, 0), 4); if (h && h.n.y > .97 && h.p.y > .5 && h.p.y < 2.6 && h.surf !== 'wood') pose(h, .045 + .60 * r() ** 5);
  }
  for (let i = 0; i < 420; i++) { o.set((r() - .5) * 120 * r(), .9 + 30 * r() ** 2.2, -40); const h = W.ray(o, d.set(0, 0, -1), 9); if (h && h.p.z < -47.0) { h.p.z = -47.27; h.n.set(0, 0, 1); pose(h, .05 + .26 * r() ** 3, .3 + r()); } }
  const m = new THREE.MeshStandardMaterial({ color: 0, roughness: .03, transparent: true, depthWrite: false, premultipliedAlpha: true, envMapIntensity: 1.35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => {
    s.uniforms.uSo = { value: sun }; s.uniforms.uNoir = NOIR; s.vertexShader = 'attribute vec2 iG; varying vec3 vG, vM;\n' + s.vertexShader.replace('#include <begin_vertex>', `float an=atan(position.z,position.x), on=1.+.10*sin(an*2.+iG.x)+.06*sin(an*3.+iG.x*2.3)+.04*sin(an*5.+iG.x*4.); vec3 transformed=position*vec3(on,1.,on); if(iG.y>0.) { transformed.xz*=vec2(.82,1.); if(transformed.z<0.) transformed.xz*=vec2(1.+transformed.z*.35,1.+iG.y); }
 vG=position; vM=normalize(mat3(instanceMatrix)*(position/vec3(1.)));`);
    s.fragmentShader = 'uniform vec3 uSo; uniform float uNoir; varying vec3 vG, vM;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz); float bo=length(vG.xz), cS=dot(normalize(uSo.xz+1e-4),normalize(vM.xz+1e-4))*bo; float fr=.02+.98*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.);
 float so=smoothstep(.15,1.,cS)*.42+smoothstep(.90,1.,bo)*.16; float lu=smoothstep(.25,.80,-cS)*(1.-smoothstep(.86,1.,bo)); vec3 so3=vec3(0.); 
#if NUM_DIR_LIGHTS > 0
 so3=directionalLights[0].color*lu*.050;
#endif
 outgoingLight=outgoingLight+so3*uNoir; diffuseColor.a=clamp(so+fr*.85,0.,.95);
#include <opaque_fragment>`).replace('#include <premultiplied_alpha_fragment>', '');
  }; m.customProgramCacheKey = () => 'gouttes';
  const R = new THREE.Group(); R.name = 'gouttes'; [[20, 6], [9, 3]].forEach(([w, h], i) => { if (!G[i].length) return; const g = new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, Math.PI / 2), o = new THREE.InstancedMesh(g, m, G[i].length), a = new Float32Array(G[i].length * 2); G[i].forEach(([M, p, k], j) => { o.setMatrixAt(j, M); a[j * 2] = p; a[j * 2 + 1] = k; }); g.setAttribute('iG', new THREE.InstancedBufferAttribute(a, 2)); o.renderOrder = 2; o.receiveShadow = true; o.frustumCulled = false; R.add(o); });
  tlog('GOUTTES', G[0].length, G[1].length); return R;
}
