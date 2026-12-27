// Lumière du laboratoire : la salle est éclairée par ses propres projecteurs, jamais par le soleil de la map.
import * as THREE from 'three';
import { mobile } from './ombres.js';
// voile lumineux (faisceaux, hologramme) : plus dense vu par la tranche, il s'efface aux deux bouts
export function voile(col, dens = 1, lignes = 0) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { c: { value: new THREE.Color(...col) }, k: { value: dens }, l: { value: lignes }, t: { value: 0 } },
    vertexShader: 'varying vec2 q;varying vec3 n,v;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);v=-normalize(p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 c;uniform float k,l,t;varying vec2 q;varying vec3 n,v;void main(){float e=abs(dot(normalize(n),normalize(v)));float a=mix(e*e,1.-e*.75,l)*pow(max(q.y,.001),mix(1.6,.0,l))*smoothstep(1.,.9,q.y);a*=mix(1.,pow(max(1.-q.y,.001),1.2)*(.72+.28*step(.5,fract(q.y*46.-t*.6))),l);gl_FragColor=vec4(c*a*k,1.);}'
  });
}
let env = null;
// reflets : une petite salle noire avec quelques néons, calculée une seule fois
function reflets(r) {
  if (env) return env; const s = new THREE.Scene(), b = (x, y, z, w, h, d, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  // une vraie loge de tournage : grande toile froide d'un côté, toile chaude de l'autre, néons au plafond, le reste presque noir pour garder du contraste
  b(0, 0, 0, 20, 12, 20, [.040, .048, .056], 1); b(0, -5.8, 0, 19, .1, 19, [.045, .048, .052], 1); for (const x of [-6, 0, 6]) b(x, 5.4, 0, .8, .1, 14, [.75, .9, 1], 8); b(-9.4, 2.2, -2, .1, 3.6, 5, [.55, .80, 1], 3.4); b(9.4, 2.6, 3, .1, 3.2, 3.6, [1, .70, .42], 4.6); b(0, 1.6, 9.4, 7, 1.8, .1, [.42, .78, 1], 1.5); b(3, 1.2, -9.4, 5, 1.6, .1, [.9, .85, .8], 1.0);
  const p = new THREE.PMREMGenerator(r); env = p.fromScene(s, .03).texture; p.dispose(); return env;
}
export class Lumiere {
  constructor(g, r) {
    this.g = g; this.on = false; const S = this.S = [], add = (p, a, col, i, ang, pen, sh) => { const l = new THREE.SpotLight(new THREE.Color(...col), i, 0, ang, pen, 0); l.position.set(...p); l.target.position.set(...a); l.userData.i = i; if (sh) { l.castShadow = true; l.shadow.mapSize.setScalar(S.length === 2 ? 2048 : 1024); l.shadow.bias = -.0007; l.shadow.normalBias = .16; l.shadow.radius = 4; l.shadow.camera.near = 20; l.shadow.camera.far = 420; } l.visible = false; r.add(l, l.target); S.push(l); return l; };
    add([.45, 5.6, -11.2], [.45, .7, -6.6], [.62, .86, 1], 7.5, .62, .75, true);      // au-dessus de l'hologramme, vers les visages
    add([-5.2, 5.4, -1.6], [.3, .7, -5.6], [1, .80, .58], 5.2, .52, .8, true);       // contre-jour chaud
    add([1.9, 5.3, -4.4], [0, .9, .1], [.82, .92, 1], 5.5, .50, .8, true);          // devant la cabine
    add([.45, 5.4, -14.6], [.45, 1.6, -16.6], [.45, .75, 1], 2.6, .95, 1, false);    // mur du fond
  }
  mettre(on) {
    if (this.on === on) return; this.on = on; const g = this.g, s = g.scene; g.world.group.visible = !on; for (const l of this.S) l.visible = on;
    if (on) { this.o = { env: s.environment, ei: s.environmentIntensity, bg: s.background, sun: g.sun.intensity, ex: g.r.toneMappingExposure }; s.environment = reflets(g.r); s.background = null; g.r.toneMappingExposure = 1; } else if (this.o) { s.environment = this.o.env; s.environmentIntensity = this.o.ei; s.background = this.o.bg; g.sun.intensity = this.o.sun; g.r.toneMappingExposure = this.o.ex; }
    this.tick();
  }
  // la mission de nuit règle aussi la lumière à chaque image : ici, c'est la salle qui a le dernier mot
  tick() { if (!this.on) return; const g = this.g; g.scene.environmentIntensity = .62; g.sun.intensity = 0; }
}
// tout ce qui est dur dans la salle porte et reçoit des ombres
export const solide = o => { o.traverse(m => { if (m.isMesh && !m.material.transparent && !m.material.isMeshBasicMaterial) m.castShadow = m.receiveShadow = true; }); mobile(o); };
