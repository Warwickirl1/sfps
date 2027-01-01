// Décor léger des menus : une image très fine de la partie visible d'une carte, posée sur son relief ; seules les figurines sont en vraie 3D.
// Fabriqué par outils/menu/prise.py à partir de la vraie carte : à refaire quand l'aspect d'une carte change (puis augmenter V).
import * as THREE from 'three';
import { v3 } from './core.js'; import { encore, fine, V as VC } from './world.js';
const V = '?v=4', prend = (u, o) => encore(async i => { const r = await fetch(u, i ? { cache: 'reload' } : o || {}); if (!r.ok) throw new Error('Fichier introuvable : ' + u); return r; }, u);
export class Vue {
  static async load(n) {
    const [im, b] = await Promise.all([fine(`assets/menu/${n}.webp${V}`), prend(`assets/menu/${n}.vue${V}`).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
    return new Vue(n, im, b);
  }
  constructor(n, im, b) {
    const L = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), E = new Uint8Array(b, 4 + L, 128 * 64 * 4), [gw, gh] = J.g, N = (gw + 1) * (gh + 1), lo = new Uint8Array(b, 4 + L + E.length, N), hi = new Uint8Array(b, 4 + L + E.length + N, N);
    this.name = n; this.vue = true; this.x = J.x; this.t = J.t; this.sd = v3(...J.sd); this.cfg = { sun_dir: J.sd, sun_color: J.sc, sun: J.sun, sky: J.sky, spawns: [J.p[0]] }; this.mats = new Set(); this.P = J.p.map(p => v3(...p)); this.vit = { p: this.P[0], d: v3(...J.d) }; this.pos = v3(...J.cam);
    // la pièce autour, pour les reflets
    const h = new Uint16Array(128 * 64 * 4), H = THREE.DataUtils.toHalfFloat, un = H(1); for (let i = 0; i < h.length; i += 4) { const m = 2 ** (E[i + 3] - 128) / 255; h[i] = H(E[i] * m); h[i + 1] = H(E[i + 1] * m); h[i + 2] = H(E[i + 2] * m); h[i + 3] = un; }
    const e = this.hdr = new THREE.DataTexture(h, 128, 64, THREE.RGBAFormat, THREE.HalfFloatType); e.colorSpace = THREE.LinearSRGBColorSpace; e.minFilter = e.magFilter = THREE.LinearFilter; e.flipY = true; e.mapping = THREE.EquirectangularReflectionMapping; e.needsUpdate = true;
    // l'appareil photo de la prise de vue
    const [x0, x1] = J.x, T = J.t, c = new THREE.PerspectiveCamera(2 * Math.atan(T) * 180 / Math.PI, (x1 - x0) / 2 / T, .06, 900); c.position.copy(this.pos); c.lookAt(this.P[0].clone().add(v3(0, .98, 0))); { const w = 1e4, h = w * 2 * T / (x1 - x0); c.setViewOffset(w, h, (x0 + x1) / 2 / (x1 - x0) * w, 0, w, h); }; c.updateMatrixWorld(); this.but = c.quaternion.clone();
    const P = new Float32Array(N * 3), nm = new Float32Array(N * 3), I = new Uint32Array(gw * gh * 6), p = v3(), Z = new Uint16Array(N); for (let i = 0; i < N; i++) Z[i] = (lo[i] | hi[i] << 8) + (i % (gw + 1) ? Z[i - 1] : i ? Z[i - gw - 1] : 0);
    for (let j = 0, i = 0; j <= gh; j++) for (let k = 0; k <= gw; k++, i++) { const z = Math.min(32767.5 / Math.max(Z[i], 1), 700); p.set((x0 + (x1 - x0) * k / gw) * z, (-T + 2 * T * j / gh) * z, -z).applyMatrix4(c.matrixWorld).toArray(P, i * 3); nm[i * 3 + 1] = 1; }
    for (let j = 0, q = 0; j < gh; j++) for (let k = 0; k < gw; k++) { const a = j * (gw + 1) + k, d = a + gw + 1; I[q++] = a; I[q++] = a + 1; I[q++] = d; I[q++] = a + 1; I[q++] = d + 1; I[q++] = d; }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nm, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    // l'ombre ne se pose pas sur les pans étirés entre un objet et ce qu'il cache
    const D = i => Math.max(Z[i], 1), J2 = []; for (let i = 0; i < I.length; i += 3) { const a = D(I[i]), b = D(I[i + 1]), c = D(I[i + 2]); if (Math.max(a, b, c) < Math.min(a, b, c) * 1.12) J2.push(I[i], I[i + 1], I[i + 2]); }
    const g2 = this.g2 = new THREE.BufferGeometry(); g2.setAttribute('position', g.attributes.position); g2.setAttribute('normal', g.attributes.normal); g2.setIndex(new THREE.BufferAttribute(new Uint32Array(J2), 1));
    const t = this.im = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    // couleurs déjà finies : écrites telles quelles, transparence 0 pour que l'image finale (js/image.js) n'y retouche pas. En basse qualité il n'y a pas d'image finale : opaque, sinon la page noire se voit à travers
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ blending: THREE.NoBlending, side: THREE.DoubleSide, uniforms: { a: { value: 0 }, t: { value: t }, M: { value: new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse) } }, vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float a;uniform sampler2D t;uniform mat4 M;varying vec3 w;void main(){vec4 p=M*vec4(w,1.);gl_FragColor=vec4(texture2D(t,vec2(.5,.5)+vec2(.5,-.5)*p.xy/p.w).rgb,a);}' })); this.op = m.material.uniforms.a; m.renderOrder = -20; m.frustumCulled = false;
    // l'ombre des figurines tombe sur le relief
    const o = new THREE.Mesh(g2, new THREE.ShadowMaterial({ opacity: .52, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); o.receiveShadow = true; o.renderOrder = -19; o.frustumCulled = false; this.omb = o;
    this.group = new THREE.Group(); this.group.add(m, o); this.group.updateMatrixWorld(true);
  }
  vu() {}
  affine() { return Promise.resolve(); }
  dispose() { this.g.dispose(); this.g2.dispose(); this.group.traverse(o => o.material?.dispose()); this.im.dispose(); this.im.image?.close?.(); this.hdr.dispose(); }
}
// Téléchargements discrets, un par un : les autres vues pour changer de carte aussitôt, puis les fichiers de la vraie carte pour lancer vite. Rien n'est ouvert, tout attend dans le navigateur.
let tour = 0; const pris = new Set();
export async function avance(n, autres, attente = 400) {
  const moi = ++tour, prends = async u => { if (moi !== tour || pris.has(u)) return; try { const r = await fetch(u, { priority: 'low' }); if (r.ok) { await r.blob(); pris.add(u); } } catch {} };
  await new Promise(r => setTimeout(r, attente)); for (const k of autres) { await prends(`assets/menu/${k}.webp${V}`); await prends(`assets/menu/${k}.vue${V}`); }
  if (moi !== tour || !n) return; const b = 'assets/arenas/' + n; try { const c = await (await prend(b + '.json' + VC, { priority: 'low' })).json(); for (const u of [b + '.bin' + VC, ...c.secteurs ? [] : [b + '_light.webp'], `assets/${c.hdri}.hdr`, `assets/ciel/${c.hdri}.webp`, ...Object.values(c.tex || {}).map(f => `assets/arenas/tex/${f}.webp`)]) await prends(u); } catch {}
}
export const halte = () => { tour++; };
