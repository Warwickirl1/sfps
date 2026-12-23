// Portraits des personnages : une image de chacun, calculée une seule fois.
import * as THREE from 'three';
import { FIGS, CLASSES } from './classes.js'; import { Soldier } from './actors.js'; import { v3, R } from './core.js';
export function atelier(g, W, H) {
  const r = g.r, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, .1, 30), k = new THREE.DirectionalLight(0xfff0dd, 2.6), b = new THREE.DirectionalLight(0xbcd4ff, 1.8), px = new Uint8Array(W * H * 4), old = r.getRenderTarget(), out2 = new THREE.WebGLRenderTarget(W, H);
  k.position.set(-1.4, 2, -2); b.position.set(2, 1, 2); sc.add(k, b, k.target, b.target); sc.environment = g.world.hdr; sc.environmentIntensity = .7; cam.position.set(-1.75, 1.4, -5.9); cam.lookAt(0, 1.1, 0);
  // passage par une image à l'écran : couleurs identiques à celles du jeu
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec4 c=texture2D(t,u);vec3 x=c.rgb*.9;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);gl_FragColor=vec4(pow(clamp(x,0.,1.),vec3(1./2.2)),c.a);}' })), qs = new THREE.Scene(), qc = new THREE.Camera(); q.frustumCulled = false; qs.add(q); const ca = r.getClearAlpha(); r.setClearAlpha(0);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H);
  return { sc, cam, k, b, photo() { r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.setRenderTarget(out2); r.clear(); r.render(qs, qc); r.readRenderTargetPixels(out2, 0, 0, W, H, px); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); r.setRenderTarget(old); return cv.toDataURL('image/png'); }, fin() { r.setRenderTarget(old); r.setClearAlpha(ca); rt.dispose(); out2.dispose(); } };
}
export function portraits(g) {
  const out = {}, A = atelier(g, 240, 300), sc = A.sc;
  for (const c of FIGS) {
    const S = CLASSES[c].s, f = { cl: c, slot: 0, kind: 'photo', w: 0, kit: { g: [0, 2], s: ['origine', 'origine'], c }, W: { rl: 2 }, vis: v3(), v: v3(), eye: R.EYE * S, crouch: 0, prone: 0, slide: 0, sprint: 0, ads: 0, reload: -1, grounded: true, glide: false, g, aimYaw: () => .45, aimPitch: () => -.02 }, m = new Soldier(f, sc); for (let i = 0; i < 4; i++) m.pose(.05);
    out[c] = A.photo(); m.remove();
  }
  A.fin(); return out;
}
