// Trophées des missions : une coupe par difficulté, modelée ici et photographiée une seule fois.
import { _t } from './lang.js';
import * as THREE from 'three';
import { atelier } from './persos.js'; import { store } from './core.js';
const METAUX = [['bronze', 0x94532c, .32], ['argent', 0x8fa9de, .22], ['or', 0xffb52e, .18]];
let img = null;
export function coupes(g) {
  if (img) return img; if (!g.world?.hdr) return null; const A = atelier(g, 260, 300), L = (p, n = 72) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n), G = new THREE.Group(), or = new THREE.MeshStandardMaterial({ metalness: 1 }), pied = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: .28 }), M = (q, m) => { const o = new THREE.Mesh(q, m); G.add(o); return o; };
  const v = []; for (let i = 0; i <= 26; i++) { const t = i / 26; v.push([.10 + .47 * Math.pow(Math.sin(Math.min(t * 1.12, 1) * Math.PI / 2), .8) + .05 * t * t, .98 + t * .92]); } v.push([.655, 1.93], [.665, 1.96], [.64, 1.975], [.60, 1.95]); for (let i = 24; i >= 0; i--) { const t = i / 26; v.push([.06 + .46 * Math.pow(Math.sin(Math.min(t * 1.12, 1) * Math.PI / 2), .8) + .05 * t * t, 1.03 + t * .90]); } M(L(v), or).material.side = THREE.DoubleSide;
  M(L([[0, .36], [.33, .36], [.345, .39], [.33, .43], [.20, .47], [.095, .56], [.07, .70], [.075, .76], [.13, .79], [.145, .83], [.13, .87], [.08, .90], [.10, .98], [0, 1.0]]), or);
  M(L([[0, 0], [.47, 0], [.485, .02], [.485, .10], [.46, .125], [.41, .14], [.40, .33], [.375, .36], [0, .36]]), pied); const pl = M(new THREE.BoxGeometry(.34, .11, .03), or); pl.position.set(0, .235, -.395);
  for (const s of [1, -1]) { const c = new THREE.CatmullRomCurve3([[.55, 1.80], [.78, 1.86], [.94, 1.68], [.86, 1.42], [.62, 1.24], [.42, 1.18]].map(([x, y]) => new THREE.Vector3(x * s, y, 0))); M(new THREE.TubeGeometry(c, 48, .038, 14), or); }
  // une fourmi en relief sur la coupe
  const B = (x, y, r, sx = 1, sy = 1) => { const z = -Math.sqrt(Math.max(.01, (y > 1.55 ? .60 : .555) ** 2 - x * x)), o = M(new THREE.SphereGeometry(r, 24, 16), or); o.position.set(x, y, z); o.scale.set(sx, sy, .55); return z; }; B(0, 1.76, .075); B(0, 1.635, .062, 1, 1.2); B(0, 1.47, .105, 1, 1.25);
  const P = (a, b, c) => { const z = x => -Math.sqrt(.585 ** 2 - x * x) - .012; M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, c].map(([x, y]) => new THREE.Vector3(x, y, z(x)))), 14, .013, 8), or); }; for (const s of [1, -1]) { P([.03 * s, 1.67], [.17 * s, 1.74], [.24 * s, 1.85]); P([.04 * s, 1.635], [.18 * s, 1.63], [.29 * s, 1.60]); P([.03 * s, 1.60], [.17 * s, 1.52], [.24 * s, 1.40]); P([.03 * s, 1.81], [.06 * s, 1.87], [.14 * s, 1.90]); }
  A.sc.add(G); G.rotation.y = -.35; A.sc.environmentIntensity = 1.5; A.k.intensity = 3.4; A.cam.fov = 20; A.cam.aspect = 260 / 300; A.cam.position.set(0, 1.75, -6.6); A.cam.lookAt(0, .99, 0); A.cam.updateProjectionMatrix();
  img = METAUX.map(([, c, r]) => { or.color.set(c); or.roughness = r; return A.photo(); }); A.fin(); G.traverse(o => o.geometry?.dispose()); return img;
}
// les trois coupes d'une mission : celles qui sont gagnées brillent, les autres restent dans l'ombre. de : 'mis' pour la Survie, 'cou' pour le mode Mission
export const niveau = (k, de = 'mis') => { const v = store.get(de, {})[k]; return (Array.isArray(v) ? v[0] : v) ?? -1; };
export function rangee(g, k, noms, neuf = -1, de = 'mis') {
  const I = coupes(g), m = niveau(k, de), d = document.createElement('div'); d.className = 'tro'; if (!I) return d; d.setAttribute('role', 'img'); d.setAttribute('aria-label', m < 0 ? _t('Aucun trophée') : _t('Trophées gagnés : ') + noms.slice(0, m + 1).join(', '));
  I.forEach((s, i) => { const f = document.createElement('figure'), e = document.createElement('img'), c = document.createElement('figcaption'); e.src = s; e.alt = ''; c.textContent = noms[i]; f.className = (i <= m ? 'eu' : '') + (i === neuf ? ' neuf' : ''); f.title = _t`${noms[i]} : ${i <= m ? _t('gagné') : _t('à gagner')}`; f.append(e, c); d.append(f); }); return d;
}
