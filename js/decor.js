// Le laboratoire des films : sol qui reflète, baies de serveurs, établis, grand écran, câbles, poussière dans la lumière. Tout est calculé, rien à télécharger.
import * as THREE from 'three';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), alea = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// plusieurs formes en une seule, avec leur couleur
function fond(L) {
  const P = [], N = [], C = [], U = [], c = new THREE.Color(); for (const [g0, m, col] of L) { const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); c.set(...col); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); return g;
}
const T = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(1, 1, 1)), B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// façade d'une baie : tiroirs, grilles, poignées ; les voyants sont dans une seconde image
function facade(lum) {
  return toile(256, 640, (x, w, h) => {
    const r = alea(77); x.fillStyle = lum ? '#000' : '#15191c'; x.fillRect(0, 0, w, h); let y = 14; while (y < h - 30) { const e = [22, 22, 44, 66][Math.floor(r() * 4)], t = r(); if (y + e > h - 12) break;
      if (!lum) { x.fillStyle = t < .3 ? '#262c30' : t < .6 ? '#1c2124' : '#30373b'; x.fillRect(16, y, w - 32, e - 3); x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(16, y, w - 32, 1); x.fillStyle = 'rgba(0,0,0,.55)'; if (t < .62) for (let i = 40; i < w - 44; i += 6) for (let j = y + 5; j < y + e - 7; j += 5) x.fillRect(i, j, 3, 3); x.fillStyle = '#6b7478'; x.fillRect(20, y + 4, 5, e - 11); x.fillRect(w - 25, y + 4, 5, e - 11); }
      else { const n = 2 + Math.floor(r() * 7); for (let i = 0; i < n; i++) { x.fillStyle = r() < .60 ? '#39d8ff' : r() < .6 ? '#5dff9a' : '#ffae3a'; if (r() < .8) x.fillRect(w - 60 - i * 9, y + e / 2 - 3, 4, 3); } if (t > .86 && e > 40) { x.fillStyle = '#0c4256'; x.fillRect(40, y + 8, 84, e - 20); x.fillStyle = '#5fd2f0'; for (let i = 0; i < 9; i++) x.fillRect(46 + i * 8, y + e - 16 - r() * (e - 32), 4, 3); } }
      y += e; }
  });
}
// grand mur d'images : plan du terrain, courbes et compteurs
const mur = () => toile(1536, 640, (x, w, h) => {
  const r = alea(41); x.fillStyle = '#02090e'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(70,160,195,.16)'; for (let i = 0; i < w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let i = 0; i < h; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
  for (let k = 0; k < 13; k++) { x.strokeStyle = `rgba(95,205,240,${.16 + .05 * (k % 3)})`; x.lineWidth = k % 4 ? 1.5 : 3; x.beginPath(); for (let a = 0; a <= 6.30; a += .05) { const q = 26 + k * 21 + 15 * Math.sin(a * 3 + k * .35) + 11 * Math.sin(a * 5 - k * .2), X = 520 + Math.cos(a) * q * 1.6, Y = 320 + Math.sin(a) * q; a ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); }
  for (let i = 0; i < 42; i++) { x.fillStyle = r() < .3 ? '#ff7a3c' : '#8fe8ff'; const X = 220 + r() * 620, Y = 80 + r() * 480; x.fillRect(X, Y, 5, 5); } x.strokeStyle = '#ff9a4a'; x.lineWidth = 3; x.beginPath(); x.arc(610, 270, 46, 0, 7); x.moveTo(545, 270); x.lineTo(675, 270); x.moveTo(610, 205); x.lineTo(610, 335); x.stroke();
  for (let q = 0; q < 3; q++) { const Y = 40 + q * 196; x.fillStyle = 'rgba(40,120,150,.20)'; x.fillRect(1010, Y, 480, 172); x.strokeStyle = q === 1 ? '#ffb45a' : '#7fdcf5'; x.lineWidth = 3; x.beginPath(); let y = 90; for (let i = 0; i < 470; i += 6) { y += (r() - .5) * 26 + (90 - y) * .08; i ? x.lineTo(1015 + i, Y + y) : x.moveTo(1015, Y + y); } x.stroke(); for (let i = 0; i < 22; i++) { x.fillStyle = 'rgba(127,220,245,.5)'; const e = 8 + r() * 34; x.fillRect(1020 + i * 21, Y + 166 - e, 12, e); } }
  for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(143,232,255,.55)'; x.fillRect(36, 60 + i * 28, 40 + r() * 110, 7); }
});
export const faisceau = (col, dens) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { c: { value: new THREE.Color(...col) }, k: { value: dens }, t: { value: 0 } },
  vertexShader: 'varying vec2 q;varying vec3 n,v,p;void main(){q=uv;p=position;vec4 m=modelViewMatrix*vec4(position,1.);v=-normalize(m.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*m;}',
  // l'épaisseur traversée est nulle au bord du cône : aucun contour visible ; de lentes nappes de poussière le traversent
  fragmentShader: 'uniform vec3 c;uniform float k,t;varying vec2 q;varying vec3 n,v,p;float h(vec3 a){return fract(sin(dot(a,vec3(12.99,78.23,37.72)))*43758.5);}float b(vec3 a){vec3 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float e=abs(dot(normalize(n),normalize(v)));float a=e*e*e*pow(max(q.y,.001),2.2)*smoothstep(1.,.93,q.y);vec3 u=p*vec3(1.7,.8,1.7)+vec3(t*.05,t*.03,0.);a*=.35+.9*b(u);gl_FragColor=vec4(c*a*k*1.8,1.);}'
});
// sol poli : la salle est redessinée à l'envers en demi-définition, puis floutée selon l'état du sol
class Sol extends THREE.Mesh {
  constructor(caches) {
    const rt = new THREE.WebGLRenderTarget(480, 270, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), M = new THREE.Matrix4();
    super(new THREE.PlaneGeometry(40, 19.9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { r: { value: rt.texture }, M: { value: M } },
      vertexShader: 'uniform mat4 M;varying vec4 s;varying vec3 w,v;void main(){vec4 p=modelMatrix*vec4(position,1.);w=position;v=cameraPosition-p.xyz;s=M*p;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D r;varying vec4 s;varying vec3 w,v;float h(vec2 a){return fract(sin(dot(a,vec2(12.99,78.23)))*43758.5);}float b(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=s.xy/s.w;float us=b(w.xz*1.3)*.6+b(w.xz*5.1)*.3+b(w.xz*17.)*.1,ce=normalize(v).y,F=.055+.80*pow(1.-ce,4.);float l=1.0+2.4*us;vec2 e=vec2(.0045,.010)*(1.+2.*us);
 vec3 c=textureLod(r,p,l).rgb*.4+(textureLod(r,p+vec2(e.x,e.y),l).rgb+textureLod(r,p+vec2(-e.x,e.y),l).rgb+textureLod(r,p+vec2(0.,-e.y*1.6),l).rgb)*.2;F*=1.25-.75*us;gl_FragColor=vec4(min(c,vec3(9.))*F,F*.55);}`
    }));
    this.renderOrder = 1; this.position.set(0, .016, -6.4); const vc = new THREE.PerspectiveCamera(), n = v3(0, 1, 0), P = v3(), C = v3(), R = new THREE.Matrix4(), A = v3(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(); let dans = false, im = 0; const der = v3(); this.rt = rt;
    // dessiné avant l'image principale (l'interrompre coûterait très cher), une image sur deux sauf si la caméra a sauté
    this.avant = (r, scene, cam) => {
      if (dans) return; P.setFromMatrixPosition(this.matrixWorld); C.setFromMatrixPosition(cam.matrixWorld); if (C.y <= P.y || (++im & 1 && C.distanceTo(der) < 1.5)) return; der.copy(C); dans = true; const moi = this.visible; this.visible = false;
      const V = P.clone().sub(C).reflect(n).negate().add(P); R.extractRotation(cam.matrixWorld); A.set(0, 0, -1).applyMatrix4(R).add(C); const t = P.clone().sub(A).reflect(n).negate().add(P); vc.position.copy(V); vc.up.set(0, 1, 0).applyMatrix4(R).reflect(n); vc.lookAt(t); vc.near = cam.near; vc.far = cam.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix); vc.layers.mask = cam.layers.mask;
      M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      // rien de ce qui est sous le sol n'entre dans le reflet
      pl.setFromNormalAndCoplanarPoint(n, P).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const m = vc.projectionMatrix, E = m.elements; q.set((Math.sign(cp.x) + E[8]) / E[0], (Math.sign(cp.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); cp.multiplyScalar(2 / cp.dot(q)); E[2] = cp.x; E[6] = cp.y; E[10] = cp.z + 1; E[14] = cp.w; vc.projectionMatrixInverse.copy(m).invert();
      const av = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, vi = caches.map(o => o.visible), cc = r.autoClear; caches.forEach(o => { o.visible = false; }); r.shadowMap.autoUpdate = false; r.autoClear = true; r.setRenderTarget(rt); r.state.buffers.depth.setMask(true); r.clear(); r.render(scene, vc); caches.forEach((o, i) => { o.visible = vi[i]; }); r.shadowMap.autoUpdate = sh; r.autoClear = cc; r.setRenderTarget(av); this.visible = moi; dans = false;
    };
  }
}
export function poussiere() {
  const n = 420, r = alea(9), p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([-6 + r() * 13, .3 + r() * 4.2, -12 + r() * 13], i * 3); a[i] = r(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { t: { value: 0 }, h: { value: 1080 } }, vertexShader: 'attribute float a;uniform float t,h;varying float k;void main(){vec3 p=position;p.x+=.35*sin(t*.11+a*40.);p.y+=.25*sin(t*.09+a*70.);p.z+=.35*cos(t*.07+a*90.);vec4 m=modelViewMatrix*vec4(p,1.);k=(.25+.75*a)*smoothstep(6.,24.,-m.z)*(.6+.4*sin(t*.8+a*60.));gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*.085*(.4+a)/-m.z,1.,9.);}', fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.62,.74,.86)*k*.20*smoothstep(.5,.05,d),1.);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}
export class Decor {
  constructor(r, faisceaux) {
    const g = this.g = new THREE.Group(), al = alea(5), L = [], K = [], E = [], F = [.055, .062, .068], M_ = [.34, .37, .39], N = [.018, .020, .022], J = [.62, .34, .03];
    // baies le long des murs, établis avec leurs écrans, tabourets, caisses
    const baie = (x, z, y) => { L.push([B(.98, 2.42, .86), T(x, 1.21, z, y), F], [B(1.04, .06, .92), T(x, 2.45, z, y), M_]); const m = T(x, 1.21, z, y).multiply(T(0, 0, -.434, Math.PI)); K.push([new THREE.PlaneGeometry(.92, 2.34), m, [1, 1, 1]]); };
    for (let i = 0; i < 17; i++) if (i < 5 || i > 11) baie(-8.6 + i * 1.07 + .2, -15.75, Math.PI); for (const x of [-10.9, -6.6, -2.2, 2.35, 6.6, 10.9]) baie(x, 2.98, 0);
    const ecran = (x, y, z, ry, w = .62) => { L.push([B(w + .04, w * .6 + .04, .035), T(x, y, z, ry), N], [Cy(.02, .02, .22, 10), T(x, y - w * .3 - .1, z, ry), M_]); E.push([new THREE.PlaneGeometry(w, w * .6), T(x, y, z, ry).multiply(T(0, 0, .022)), [1, 1, 1]]); };
    const etabli = (x, z, ry, l = 2.4) => { const b = T(x, 0, z, ry), a = (q, X, Y_, Z, c, r_ = 0) => L.push([q, b.clone().multiply(T(X, Y_, Z, r_)), c]); a(B(l, .06, .86), 0, .92, 0, M_); a(B(l, .03, .80), 0, .30, 0, F); for (const s of [-1, 1]) for (const k of [-1, 1]) a(B(.06, .90, .06), s * (l / 2 - .06), .45, k * .37, F); a(B(.46, .56, .70), l / 2 - .34, .60, 0, F); for (let k = 0; k < 3; k++) a(B(.30, .02, .02), l / 2 - .34, .45 + k * .17, .36, M_); a(B(.44, .03, .16), -.3, .965, .22, N); a(Cy(.045, .05, .13, 16), .55, 1.02, .16, [.5, .5, .48]); a(B(.26, .10, .34), .95, 1.0, -.05, J); a(Cy(.07, .10, .05, 18), .30, .97, -.1, N); a(Cy(.03, .03, .34, 12), .30, 1.14, -.1, M_); a(Cy(.045, .03, .18, 14), .30, 1.26, .0, M_); a(Cy(.19, .19, .05, 24), -.2, .56, .85, N); a(Cy(.025, .025, .54, 10), -.2, .28, .85, M_); a(Cy(.20, .24, .03, 20), -.2, .02, .85, F);
      for (const [X, r_] of [[-.68, .18], [0.02, -.12]]) { const p = v3(X, 1.33, -.18).applyMatrix4(b); ecran(p.x, p.y, p.z, ry + r_, .64); } };
    etabli(-6.4, -11.9, .25); etabli(6.9, -11.6, -.3); etabli(-7.4, -4.4, 1.25); etabli(7.9, -6.0, -1.4); etabli(-3.6, -13.6, 0); etabli(4.6, -13.7, 0);
    for (const [x, z, s, y] of [[-4.9, 2.7, .7, .2], [-4.95, 2.65, .45, .5], [4.6, 2.75, .62, -.2], [9.3, -9.5, .8, .4], [-9.4, -8.2, .8, -.3], [-9.2, -7.2, .55, .2]]) { const h = s === .45 ? .7 + .225 : s / 2; L.push([B(s * 1.3, s, s), T(x, h, z, y), al() < .5 ? [.12, .14, .10] : F]); for (const k of [-1, 1]) L.push([B(.05, s * 1.02, s * 1.02), T(x, h, z, y).multiply(T(k * s * .42, 0, 0)), M_]); }
    // câbles tendus sous les poutres et le long des murs, chemin de câbles
    const cable = (a, b, f, e, c) => { const m = a.clone().lerp(b, .5); m.y -= f; L.push([new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 22, e, 7), new THREE.Matrix4(), c]); };
    for (let i = 0; i < 34; i++) { const x = -10 + al() * 20, z = -14.8 + al() * 15, dx = (al() - .5) * 7; cable(v3(x, 6.1, z), v3(x + dx, 6.1, z + (al() - .5) * 4), .3 + al() * .9, .014 + al() * .022, al() < .75 ? N : al() < .5 ? [.30, .05, .02] : J); }
    for (let i = 0; i < 9; i++) cable(v3(-8 + i * 2, 5.9, -15.6), v3(-7.6 + i * 2, 2.5, -15.7), -.1, .03, N); for (const z of [-11.2, -2.2]) { L.push([B(24, .03, .46), T(0, 5.62, z), F]); for (const s of [-1, 1]) L.push([B(24, .10, .02), T(0, 5.66, z + s * .23), M_]); for (let i = 0; i < 6; i++) L.push([Cy(.028, .028, 24, 8), T(0, 5.67, z - .16 + i * .062, 0, 0, Math.PI / 2), i % 3 ? N : [.24, .11, .03]]); }
    // cadre du mur d'images
    L.push([B(6.9, 3.0, .16), T(.45, 3.15, -16.2), N]); for (const s of [-1, 1]) L.push([B(.10, 3.1, .2), T(.45 + s * 3.45, 3.15, -16.18), M_]);
    const m1 = new THREE.Mesh(fond(L), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .35, envMapIntensity: 1 })), fa = facade(0), fl = facade(1), m2 = new THREE.Mesh(fond(K), new THREE.MeshStandardMaterial({ map: fa, emissiveMap: fl, emissive: 0xffffff, emissiveIntensity: 5, roughness: .5, metalness: .4 }));
    const im = mur(), m3 = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 2.8), new THREE.MeshBasicMaterial({ map: im, fog: false, color: new THREE.Color(1.15, 1.25, 1.35) })), pe = im.clone(); pe.repeat.set(.36, .5); pe.offset.set(.62, .2); const m4 = new THREE.Mesh(fond(E), new THREE.MeshBasicMaterial({ map: pe, fog: false, color: new THREE.Color(1.5, 1.7, 1.8), vertexColors: true })); m3.position.set(.45, 3.15, -16.11);
    // points lumineux : lampes d'établi chaudes, balises ; ils deviennent de beaux disques flous
    const pt = (c, P, e) => { const o = new THREE.InstancedMesh(new THREE.SphereGeometry(e, 10, 8), new THREE.MeshBasicMaterial({ fog: false, color: new THREE.Color(...c) }), P.length); P.forEach((p, i) => o.setMatrixAt(i, T(...p))); o.frustumCulled = false; return o; }, W = [], R_ = []; for (const [x, z] of [[-6.1, -12.2], [6.5, -11.9], [-7.7, -4.9], [8.2, -5.6], [-3.2, -13.9], [5.0, -14.0]]) W.push([x, 1.62, z]); for (let i = 0; i < 9; i++) W.push([-9.2 + i * 2.35, 4.1 + (i % 2) * .25, -16.2]); for (let i = 0; i < 10; i++) R_.push([-9.9 + i * 2.2, 5.45, i % 2 ? -11.2 : -2.2]);
    this.po = poussiere(); m1.castShadow = false; m1.receiveShadow = m2.receiveShadow = true; g.add(m1, m2, m3, m4, pt([9, 5.2, 2.2], W, .05), pt([7, .7, .3], R_, .028), this.po); r.add(g);
    this.sol = new Sol([this.po, ...faisceaux]); r.add(this.sol); this.f = faisceaux[0]?.material;
  }
  tick(t, h) { this.po.material.uniforms.t.value = t; this.po.material.uniforms.h.value = h; if (this.f?.uniforms.t) this.f.uniforms.t.value = t; }
  remove() { this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); } }); this.sol.rt.dispose(); this.sol.geometry.dispose(); this.sol.material.dispose(); this.g.removeFromParent(); this.sol.removeFromParent(); }
}
