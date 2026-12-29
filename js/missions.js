// Mode Mission : des missions indépendantes, sans histoire qui les relie. Une entrée ici = une mission de plus dans le salon.
import { store } from './core.js'; import { touche } from './touches.js';
export const COURSES = { fourmilier: { n: 'Course à dos de fourmi', ou: 'Forêt', d: 'À cheval sur une fourmi, traverse la forêt et rentre au nid avant que le fourmilier ne t\'attrape. Contourne, saute, glisse sous les branches, et fuis les panneaux, là où sa langue va frapper.' },
  sang: { n: 'Dans le sang', ou: 'Vaisseaux sanguins', eq: 'Nageurs', d: 'La machine à rétrécir s\'emballe. Réduit à quatre millièmes de millimètre, tu es avalé avec un verre d\'eau. Nage dans le sang, détruis les trois foyers d\'infection, puis la souche mère. Tire sur les bulles des globules rouges pour respirer, et achète des armes avec tes golds.' },
  geant: { n: 'Le géant', ou: 'Au-dessus des nuages', eq: 'Géants', d: 'La machine s\'emballe dans l\'autre sens : tu mesures cinquante kilomètres de haut. Au même moment, une pluie d\'astéroïdes fonce sur la Terre. Abats-les avant qu\'ils touchent le sol, ils tombent de plus en plus vite et de plus en plus fort.' } };
export const estCourse = k => Object.hasOwn(COURSES, k);
const NIV = ['Normal', 'Difficile', 'Cauchemar'];
export const lancer = async (G, m) => m.co === 'sang' ? new (await import('./avale.js')).Avale(G, m) : m.co === 'geant' ? new (await import('./geant.js')).Geant(G, m) : new (await import('./course.js')).Course(G, m);
// réglages du salon quand le mode Mission est choisi
export function salon(G, $, el) {
  const L = G.lob, H = G.isHost, D = store.get('cou', {}); if (!L.co) return; $('missions').hidden = false; const M = COURSES[L.co];
  $('quand').textContent = 'Mission'; $('mdesc').textContent = M.d; $('ah').textContent = M.n; $('lt').textContent = M.eq || 'Cavaliers'; $('arenas').hidden = true; $('lvlt').textContent = 'Difficulté'; [...$('lvl').options].forEach((o, i) => o.textContent = NIV[i]);
  $('fait').textContent = D[L.co] ? `Réussie en ${NIV[D[L.co][0]].toLowerCase()}, record ${temps(D[L.co][1])}` : ''; $('bots').parentElement.hidden = true;
  $('missions').replaceChildren(...Object.entries(COURSES).map(([k, m]) => { const b = el('button', k === L.co ? 'on' : ''), i = el('img'), t = el('div'); i.src = `assets/ui/course_${k}.webp`; i.alt = ''; t.append(el('span', '', m.ou), el('b', '', m.n)); if (D[k]) b.classList.add('ok'); b.append(i, t); b.disabled = !H; b.onclick = () => { L.co = k; G.pushLobby(); }; return b; }));
  $('go').disabled = false; $('go').textContent = 'Lancer la mission'; if (H) $('wait').textContent = L.code && L.pl.length < 2 ? 'Donne le code à tes amis, ou pars seul.' : '';
}
export const temps = t => `${Math.floor(t / 60)} min ${String(Math.floor(t % 60)).padStart(2, '0')} s`;
// écran de chargement : les touches de la course à la place de celles du combat à pied ; renvoie de quoi tout remettre
export function aide(k) {
  const h = document.querySelector('#load .keys'); if (!h) return () => {}; const old = [...h.childNodes]; h.replaceChildren(...(k === 'sang' ? [[['av', 'ga', 're', 'dr'].map(touche).join(' '), 'nager vers où tu regardes'], [touche('saut'), 'monter'], [touche('acc'), 'descendre'], [touche('course'), 'nager vite'], [touche('tir'), 'tirer'], [touche('rech'), 'recharger'], [touche('shop'), 'acheter des armes']] : k === 'geant' ? [[['av', 'ga', 're', 'dr'].map(touche).join(' '), 'marcher'], [touche('course'), 'courir'], [touche('saut'), 'sauter, deux fois, puis planer'], [touche('tir'), 'tirer'], [touche('vise'), 'viser'], [touche('rech'), 'recharger'], [touche('shop'), 'acheter des armes']] : [[touche('ga') + ' ' + touche('dr'), 'diriger la fourmi'], [touche('saut') + ' ou ' + touche('av'), 'sauter'], [touche('re') + ' ou ' + touche('acc'), 'glisser'], [touche('course'), 'élan'], [touche('use'), 'regarder derrière'], ['V', 'changer de vue']]).flatMap(([k, t]) => { const s = document.createElement('span'), b = document.createElement('kbd'); b.textContent = k; s.append(b, ' ' + t); return [s, ' ']; }));
  return () => h.replaceChildren(...old);
}
