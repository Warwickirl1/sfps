// Onde de choc de « Dans le sang » : une explosion bleutée autour du joueur repousse les bactéries à quelques mètres, toutes les 5 secondes.
import { _t } from './lang.js';
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, rnd } from './core.js'; import { sfx } from './sfx.js'; import { touche } from './touches.js';
export const ATTENTE = 5, PORTEE = 17, SONS_ONDE = ['sang_onde', 'sang_ondep'];
export const CSS_ONDE = `#sa .oc{position:absolute;left:30px;bottom:224px;width:190px;font-size:17px;font-weight:650;text-shadow:0 1px 4px #000d;opacity:0;display:grid;grid-template-columns:auto 1fr auto;gap:6px 9px;align-items:center}#sa .oc b{font-variant-numeric:tabular-nums}#sa .oc div{grid-column:1/4;height:6px;background:#0009;outline:1px solid #efeadd99}#sa .oc i{display:block;height:100%;background:#4f9fe0;transform-origin:0 50%}#sa .oc.pret span{color:#a6e2ff}#sa .oc.pret i{background:#7fd6ff;box-shadow:0 0 10px #38b4ff}#sa .oc.pop{animation:onp .4s}@keyframes onp{0%{filter:brightness(2.4)}}#sa .oc.non div{animation:gbn .3s}#sa .ob2{position:absolute;inset:0;background:radial-gradient(ellipse at center,#0000 38%,#2aa4ffb0 100%);opacity:0}#hud.sorti .oc{display:none}`;
const DUR = .62, ECLAT = { c: [.5, 1.7, 3.6, .9], s0: .26, s1: .03, life: .55, v0: 16, v1: 34, g: 0, sp: 30 }, VOILE = { c: [.25, .9, 2.2, .35], s0: .7, s1: 1.7, life: .5, v0: 8, v1: 20, g: 0, sp: 30 }, CHOC = { c: [.5, 1.6, 3.2, .8], s0: .2, s1: .03, life: .45, v0: 4, v1: 13, g: 0, sp: .8 }, D = v3();
const BRUIT = 'float br(vec3 p) { return sin(p.x + 1.7 * sin(p.y * .9 + uP)) * sin(p.y * 1.1 + 1.4 * sin(p.z * 1.2 - uP)) * sin(p.z * .9 + 1.5 * sin(p.x * 1.1)); }';
const mat = (v, f) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uP: { value: 0 } }, vertexShader: v, fragmentShader: 'uniform float uK, uP;\n' + BRUIT + f });
export class Onde {
  constructor(J, h) {
    this.J = J; this.att = 0; this.vu = 0; this.ht = 0; this.doux = matchMedia('(prefers-reduced-motion:reduce)').matches;
    // la bulle qui grandit, et l'anneau de choc qui balaie autour du corps
    this.gb = new THREE.IcosahedronGeometry(1, 12); this.ga = new THREE.RingGeometry(.35, 1, 96, 1);
    this.S = Array.from({ length: 4 }, () => { const g = new THREE.Group(), b = new THREE.Mesh(this.gb, mat('varying vec3 vP, vN, vV; void main() { vP = position; vec4 q = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', 'varying vec3 vP, vN, vV; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vV))), n = br(vP * 7.) + .5 * br(vP * 15.), l = pow(1. - min(abs(n) * 2.6, 1.), 5.), a = (1. - uK) * (1. - uK); gl_FragColor = vec4(vec3(.12, .62, 1.7) * (.10 + .9 * pow(f, 2.2)) + vec3(.5, 1.5, 2.8) * l * .55, a); }')),
      a = [0, 1].map(() => new THREE.Mesh(this.ga, mat('varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'varying vec2 vP; void main() { float r = length(vP), n = br(vec3(vP * 9., uP)), e = smoothstep(.35, .97, r + n * .05), t = pow(e, 5.) * smoothstep(1., .965, r); gl_FragColor = vec4(vec3(.22, .95, 2.4) * t * 1.5 + vec3(1.2, 1.9, 2.4) * pow(t, 6.), (1. - uK)); }'))); for (const m of [b, ...a]) { m.frustumCulled = false; m.renderOrder = 5; } g.add(b, ...a); g.visible = false; J.sc.add(g); return { g, b, a, t: -1, c: v3() }; });
    const e = this.e = document.createElement('div'); e.className = 'oc'; e.innerHTML = `<kbd>${touche('lampe')}</kbd><span>${_t('Onde de choc')}</span><b></b><div><i></i></div>`; this.v = document.createElement('div'); this.v.className = 'ob2'; h.prepend(this.v); h.append(e); this.bl = 0;
  }
  chauffe(on) { this.S[0].g.visible = on; }
  refus() { sfx.play('mag_in', -16); this.e.classList.remove('non'); void this.e.offsetWidth; this.e.classList.add('non'); }
  // l'explosion, vue par tout le monde ; moi : c'est la mienne
  eclate(c, haut, moi) {
    const J = this.J, s = this.S.find(q => q.t < 0) || this.S[0]; s.t = 0; s.c.copy(c); s.g.position.copy(c); s.g.visible = true; const ph = rnd(6.28); s.a.forEach((m, i) => { m.quaternion.setFromUnitVectors(D.set(0, 0, 1), v3(rnd(-.14, .14), rnd(-.14, .14), rnd(-.14, .14)).add(haut).normalize()); m.position.copy(haut).multiplyScalar(i ? -4.6 : -2); m.material.uniforms.uP.value = ph + i; }); s.b.material.uniforms.uP.value = ph;
    J.fx.b.emit(moi ? 90 : 60, c, v3(), ECLAT); J.fx.b.emit(18, c, v3(), VOILE); J.flash.color.setHex(0x4fb4ff); J.flash.position.copy(c); J.flash.intensity = 190; this.fl = .5;
    if (moi) { this.att = ATTENTE; this.fait = 1; if (this.rap === 1) { this.rap = 2; J.alT = .01; } this.bl = this.doux ? .35 : 1; sfx.play('sang_onde', -3, .03); } else sfx.at('sang_onde', c, 2, 14, .03);
  }
  choc(p, d) { this.J.fx.b.emit(7, p, d, CHOC); }
  // pousse aussi les globules rouges pendant que l'onde passe
  gens(L) { for (const s of this.S) if (s.t >= 0 && s.t < .4) L.push({ x: s.c.x, y: s.c.y, z: s.c.z, r: 11 * this.f(s.t) }); }
  f(t) { const k = clamp(t / DUR, 0, 1); return 1 - (1 - k) ** 3; }
  tick(dt) {
    for (const s of this.S) { if (s.t < 0) continue; s.t += dt; const k = s.t / DUR; if (k >= 1) { s.t = -1; s.g.visible = false; continue; } const r = PORTEE * (.06 + .94 * this.f(s.t)); s.b.scale.setScalar(r * .9); s.a.forEach((m, i) => m.scale.setScalar(r * (i ? .82 : 1.05))); for (const m of [s.b, ...s.a]) m.material.uniforms.uK.value = k; }
    if (this.fl > 0 && (this.fl -= dt) <= 0) this.J.flash.color.setHex(0xffb060);
  }
  hud(dt, on) {
    const e = this.e; e.style.opacity = on ? 1 : 0; if (this.bl > 0) { this.bl = Math.max(this.bl - dt * 2.6, 0); this.v.style.opacity = (this.bl * this.bl * .8).toFixed(3); }
    if (this.att > 0 && (this.att -= dt) <= 0) { this.att = 0; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (on) sfx.play('sang_ondep', -15); }
    const n = Math.ceil(this.att), k = n ? n + ' s' : ''; if (k !== this.k) { this.k = k; e.children[2].textContent = k; e.classList.toggle('pret', !n); } e.lastChild.firstChild.style.transform = `scaleX(${(1 - this.att / ATTENTE).toFixed(3)})`;
    // rappel de la touche la première fois qu'on est encerclé
    if (on && !this.fait && !this.rap && (this.ht -= dt) < 0) { this.ht = .4; const J = this.J; if (J.t > 9 && !(J.alT > 0) && J.mi.nombre(b => !b.Z.fixe && b.vis.distanceTo(J.moi.c) < 12) >= 4) { this.rap = 1; J.dit(_t('Onde de choc'), _t`${touche('lampe')} : repousser les bactéries`, 2.6); } }
  }
  remove() { for (const s of this.S) { s.g.removeFromParent(); for (const m of [s.b, ...s.a]) m.material.dispose(); } this.gb.dispose(); this.ga.dispose(); this.e.remove(); this.v.remove(); }
}
