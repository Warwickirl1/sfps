// Vestiaire : l'onglet « Accessoires », la récompense affichée au salon et l'annonce en fin de mission.
import { ACC, IDS, acquis, deMission, portes, porte, neufs, vu, precharge } from './accessoires.js'; import { store } from './core.js'; import { okClass } from './classes.js'; import { TOUR } from './vitrine.js';
const $ = i => document.getElementById(i), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
const image = (id, or) => { const i = el('img'); i.src = `assets/ui/acc_${id}${or ? '_or' : ''}.webp`; i.alt = ''; i.width = i.height = 320; i.loading = 'lazy'; i.decoding = 'async'; return i; }, MAX = { cou: 'Cauchemar', mis: 'Impossible' };
let G = null, dits = new Set(), n = 0;
// change ce qui est porté dès que la forme est chargée, pour que la figurine ne reste jamais à moitié habillée
async function met(id, v) { const k = ++n; if (v) await precharge([{ c: okClass(store.get('classe', 'soldat')), x: { [id]: v } }]); if (k !== n) return; porte(id, v); G.equip(); if (v) TOUR.but = ACC[id].z[0] === 'dos' ? 2.5 : 0; montre(); }
export function montre() {
  if (!G) return; const x = portes(), g = $('axg'), f = [...g.querySelectorAll('button')].indexOf(document.activeElement), c = IDS.filter(acquis).length; for (const i of neufs()) { dits.add(i); vu(i); } pastille();
  $('axt').textContent = `${c} sur ${IDS.length} débloqués. Réussis une mission pour gagner son accessoire, au niveau maximum pour l'avoir en or.`;
  g.replaceChildren(...IDS.map(id => {
    const A = ACC[id], a = acquis(id), p = x[id] || 0, d = el('div', a ? p ? 'on' : '' : 'ferme'), b = el('button', 'c'), ou = `${A.de === 'cou' ? 'Mission' : 'Survie'} « ${A.m} »`; b.append(image(id, p ? p === 2 : a === 2), el('b', '', A.n), el('small', '', !a ? `À gagner : ${ou}` : p ? 'Porté' : a === 2 ? 'En or' : `En or au niveau ${MAX[A.de]}`)); d.append(b); if (dits.has(id)) d.append(el('span', 'n', 'Nouveau'));
    if (!a) { b.setAttribute('aria-disabled', true); b.onclick = () => $('axi').textContent = `${A.n} : réussis la mission ${A.de === 'cou' ? '' : 'de Survie '}« ${A.m} ».`; return d; }
    b.setAttribute('aria-pressed', !!p); b.title = p ? 'Enlever' : 'Porter'; b.onclick = () => { $('axi').textContent = ''; met(id, p ? 0 : a); };
    if (a === 2) { const m = el('div', 'm'); for (const [v, t] of [[1, 'Normal'], [2, 'Or']]) { const q = el('button', (v === 2 ? 'o' : '') + (p === v ? ' on' : ''), t); q.setAttribute('aria-pressed', p === v); q.setAttribute('aria-label', `${A.n}, ${t.toLowerCase()}`); q.onclick = () => met(id, p === v ? 0 : v); m.append(q); } d.append(m); } return d;
  })); if (f >= 0) g.querySelectorAll('button')[f]?.focus();
}
// ce qui n'a pas encore été vu se signale sur les boutons qui mènent au vestiaire
export function pastille() { const k = neufs().length; for (const i of ['kitb', 'kitb2', 'ongx']) { const b = $(i); b.classList.toggle('past', k > 0); b.dataset.n = i === 'ongx' ? k : k > 1 ? `${k} nouveaux` : 'Nouveau'; } }
export const nouveau = () => neufs().length > 0;
export function recompense(de, k) { const id = deMission(de, k), d = el('span', 'reco'); if (!id) return d; const a = acquis(id), t = el('span'); t.append(el('b', '', ACC[id].n), a === 2 ? 'Débloqué en or' : a ? `Débloqué, en or au niveau ${MAX[de]}` : 'Récompense de la mission'); d.append(image(id, a === 2), t); return d; }
// fin de mission réussie : ce qui vient d'être gagné, à porter tout de suite
export function annonce(g) {
  const F = $('facc'), M = g.mi || g.co, id = M?.gagne && deMission(g.co ? 'cou' : 'mis', M.key), w = id && neufs().includes(id); F.hidden = !w; if (!w) return; const a = acquis(id), b = el('button', 'q', 'Porter'); F.className = a === 2 ? 'or' : ''; vu(id); dits.add(id);
  b.onclick = () => { b.disabled = true; b.textContent = 'Porté'; porte(id, a); g.equip(); }; F.replaceChildren(image(id, a === 2), el('span', '', a === 2 ? 'Accessoire débloqué en or' : 'Accessoire débloqué'), el('b', '', ACC[id].n), b);
}
export function accs(g) {
  G = g; const ici = () => !$('kits').hidden && !$('kacc').hidden; addEventListener('pointerdown', e => { if (ici() && (e.target === $('ui') || e.target === $('c'))) TOUR.tire = e.clientX; }); addEventListener('pointermove', e => { if (TOUR.tire !== null) { TOUR.but += (e.clientX - TOUR.tire) * .01; TOUR.tire = e.clientX; } }); addEventListener('pointerup', () => TOUR.tire = null);
}
