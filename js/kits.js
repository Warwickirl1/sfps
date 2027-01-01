// Écran « Armes et skins » : quatre sets de deux armes, un skin par arme, et l'arme choisie qui tourne à l'écran.
import { _t } from './lang.js';
import * as THREE from 'three';
import { WEAPONS, lerp, damp, v3 } from './core.js';
import { GunRig, armes, armesPretes } from './actors.js'; import { SKINS, peaux, kits, saveKits, art } from './skins.js';
const $ = i => document.getElementById(i), btn = (on, f, ...kids) => { const b = document.createElement('button'); b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); b.append(...kids); b.onclick = f; return b; };
const tx = (t, s) => { const e = document.createElement(t); e.textContent = s; return e; };
import { montre } from './vestiaire.js';
let G, slot = 0, pv = null, drag = null;
const SW = [-.038, -.003, -.038, .017]; // début du morceau montré en vignette
function swatch(id, w) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 132; c.height = 88;
  if (id === 'origine') { const l = g.createLinearGradient(0, 0, 0, 88); l.addColorStop(0, '#4a4e53'); l.addColorStop(.35, '#2b2e32'); l.addColorStop(1, '#17191b'); g.fillStyle = l; g.fillRect(0, 0, 132, 88); }
  else if (id === 'france') ['#10309a', '#f3f4f2', '#e02436'].forEach((k, i) => { g.fillStyle = k; g.fillRect(i * 44, 0, 44, 88); });
  else { const s = 1700, f = SW[w] ?? -.038, h = .078, wd = h * 1.5; g.drawImage(art(id, w).cv, (f + .34) * s, (.17 - .076) * s, wd * s, h * s, 0, 0, 132, 88); }
  return c;
}
let ong = 'a'; export const onglet = o => { if (o) { ong = o; $('kperso').hidden = o !== 'p'; $('karmes').hidden = o !== 'a'; $('kacc').hidden = o !== 'x'; if (o === 'x') montre(); for (const [b, k] of [['ongp', 'p'], ['onga', 'a'], ['ongx', 'x']]) { $(b).className = k === o ? 'on' : ''; $(b).setAttribute('aria-pressed', k === o); } } return ong; };
export function showKits() {
  const K = kits.list[kits.cur], w = K.g[slot], put = (id, a) => { const i = [...$(id).children].indexOf(document.activeElement); $(id).replaceChildren(...a); if (i >= 0) $(id).children[i]?.focus(); }, done = () => { saveKits(); showKits(); };
  put('ksets', kits.list.map((k, i) => btn(i === kits.cur, () => { kits.cur = i; done(); }, k.n)));
  put('kslots', K.g.map((g, i) => btn(i === slot, () => { slot = i; showKits(); }, tx('small', i ? _t('Arme secondaire') : _t('Arme principale')), tx('span', WEAPONS[g].n), tx('small', SKINS[K.s[i]].n))));
  $('kt1').textContent = slot ? _t('Changer l\'arme secondaire') : _t('Changer l\'arme principale');
  // prendre l'arme de l'autre emplacement échange les deux
  put('kguns', WEAPONS.map((a, i) => btn(i === w, () => { if (i === w) return; if (K.g[1 - slot] === i) { K.g.reverse(); K.s.reverse(); } else { K.g[slot] = i; } done(); }, a.n)));
  $('kt2').textContent = _t`Skin : ${WEAPONS[w].n}`;
  put('kskins', (WEAPONS[w].toy ? ['origine'] : Object.keys(SKINS)).map(id => btn(K.s[slot] === id, () => { K.s[slot] = id; peaux[w] = id; done(); }, swatch(id, w), tx('span', SKINS[id].n))));
  $('kinfo').textContent = G.my ? _t('Ton nouveau set sera en main à ta prochaine apparition.') : '';
  if (pv) { pv.rig.setKit(K); pv.rig.setW(w); }
}
export function initKits(g) { G = g; $('ongp').onclick = () => onglet('p'); $('onga').onclick = () => onglet('a'); $('ongx').onclick = () => onglet('x'); const c = $('c'); c.addEventListener('pointerdown', e => { if (!$('kits').hidden && ong === 'a') drag = e.clientX; }); addEventListener('pointermove', e => { if (drag !== null && pv) { pv.a += (e.clientX - drag) * .01; pv.hold = 2.5; drag = e.clientX; } }); addEventListener('pointerup', () => drag = null); }
// fond de studio : une lumière douce derrière l'arme, le reste dans l'ombre
let fond; const studio = () => { if (fond) return fond; const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const x = c.getContext('2d'), d = x.createRadialGradient(680, 250, 20, 680, 270, 620); d.addColorStop(0, '#6d7069'); d.addColorStop(.35, '#474a45'); d.addColorStop(.7, '#232623'); d.addColorStop(1, '#111311'); x.fillStyle = d; x.fillRect(0, 0, 1024, 576); const i = x.getImageData(0, 0, 1024, 576), q = i.data; for (let k = 0; k < q.length; k += 4) { const n = (Math.random() - .5) * 3; q[k] += n; q[k + 1] += n; q[k + 2] += n; } x.putImageData(i, 0, 0); fond = new THREE.CanvasTexture(c); fond.colorSpace = THREE.SRGBColorSpace; return fond; };
export function drawPreview(g, dt) {
  if (!pv) {
    if (!armesPretes()) { armes().catch(() => {}); return; }   // les armes vues de près finissent d'arriver : la figurine reste à l'écran
    const scene = new THREE.Scene(), rig = new GunRig(true, 0), cam = new THREE.PerspectiveCamera(30, 1, .05, 10), key = new THREE.DirectionalLight(0xfff1dc, 3.4), rim = new THREE.DirectionalLight(0xbfd6ff, 4.2), piv = new THREE.Group(); key.position.set(.6, 1.2, 1.5); rim.position.set(-1.2, .8, -1.4);
    for (const h of [rig.hl, rig.hr]) h.visible = false; piv.add(rig); scene.add(piv, key, rim); pv = { scene, rig, cam, piv, a: 0, t: 0, hold: 0 }; showKits();
  }
  const { rig, cam, piv } = pv, w = innerWidth, h = innerHeight, s = rig.sets[rig.w], len = s.muzzle.z; pv.t += dt; if ((pv.hold -= dt) < 0 && drag === null) pv.a = lerp(pv.a, Math.sin(pv.t * .5) * .55, damp(2, dt));
  pv.scene.environment = g.world.hdr; pv.scene.environmentIntensity = 1.05; pv.scene.background = studio(); rig.position.lerp(v3(0, -.01, -(len + .31) / 2), damp(12, dt)); rig.glass.visible = false; piv.rotation.set(.10, Math.PI / 2 * -1 + pv.a, 0, 'XYZ');
  // l'arme occupe la partie de l'écran laissée libre par le menu
  const L = w > 900 ? 520 : 0; cam.aspect = w / h; const span = (Math.abs(len) + .34) * 1.12, free = Math.max(w - L, 300) / h; cam.position.set(0, 0, Math.max(span / free, .42) / 2 / Math.tan(Math.PI / 12)); cam.setViewOffset(w, h, -L / 2, w > 900 ? 0 : h * .32, w, h); cam.updateProjectionMatrix();
  g.r.clear(); g.r.render(pv.scene, cam);
}
