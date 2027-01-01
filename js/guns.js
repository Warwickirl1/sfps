// Pistolet, revolver, mitrailleuse et cure-dent : pièces taillées par tools/poing.py. Même repère que le fusil : canon vers -Z, poignée près de l'origine.
import { _t } from './lang.js';
import * as THREE from 'three';
import { v3 } from './core.js';
const DEF = [
  { n: _t('Pistolet'), muzzle: v3(0, .052, -.17), sight: v3(0, .080, .05), eject: v3(.02, .058, -.033), grip: v3(.012, -.055, .245) },
  { n: 'Revolver', muzzle: v3(0, .05, -.29), sight: v3(0, .080, .02), eject: v3(.03, .04, -.04), grip: v3(.012, -.055, .245) },
  { n: _t('Mitrailleuse'), muzzle: v3(0, .047, -.56), sight: v3(0, .100, .02), eject: v3(.035, .043, -.056), grip: v3(0, -.005, -.02) },
  { n: 'Curedent', muzzle: v3(0, .01, -.77), sight: v3(0, .11, 0), eject: v3(0, 0, 0), grip: v3(0, -.01, .02) }   // le duel final du Gun Game
];
export function toySets(fp, root, mat) {
  return DEF.map(d => { const m = k => { const s = root.getObjectByName(d.n + k + (fp ? '' : 'Lo')); if (!s) return new THREE.Object3D(); const o = new THREE.Mesh((s.isMesh ? s : s.children[0]).geometry, mat); o.castShadow = o.receiveShadow = !fp; o.frustumCulled = !fp; return o; }; return { body: m('Corps'), mag: m('Chargeur'), bolt: m('Culasse'), m0: v3(), b0: v3(), muzzle: d.muzzle.clone(), sight: d.sight.clone(), eject: d.eject.clone(), grip: d.grip.clone() }; });
}
