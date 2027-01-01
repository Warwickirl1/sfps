// Choix des touches : une touche du clavier ou un bouton de souris par action, gardé dans le navigateur.
import { _t, LANG } from './lang.js';
import { store, TEST } from './core.js';
// action, nom, touche d'origine, touche de secours (active tant qu'aucune action ne la prend)
export const ACTIONS = [
  ['av', _t('Avancer'), 'KeyW', 'ArrowUp'], ['re', _t('Reculer'), 'KeyS', 'ArrowDown'], ['ga', _t('Aller à gauche'), 'KeyA', 'ArrowLeft'], ['dr', _t('Aller à droite'), 'KeyD', 'ArrowRight'],
  ['saut', _t('Sauter'), 'Space'], ['course', _t('Courir'), 'ShiftLeft', 'ShiftRight'], ['acc', _t('S\'accroupir, glisser'), 'KeyC', 'ControlLeft'], ['all', _t('S\'allonger, plonger'), 'KeyX'],
  ['tir', _t('Tirer'), 'm0'], ['vise', _t('Viser'), 'm2'], ['rech', _t('Recharger'), 'KeyR'], ['a1', _t('Arme 1'), 'Digit1'], ['a2', _t('Arme 2'), 'Digit2'], ['prec', _t('Arme précédente'), 'KeyQ'], ['use', _t('Ouvrir un boîtier, appeler un globule blanc'), 'KeyE'], ['lampe', _t('Lampe torche, onde de choc (dans le sang)'), 'KeyF'], ['shop', _t('Boutique'), 'KeyB'], ['a3', _t('Troisième arme (mode histoire)'), 'Digit3'], ['tab', _t('Tableau des scores (maintenir)'), 'Tab'], ['spec', _t('Spectateur : changer de vue'), 'KeyV']
];
const def = () => Object.fromEntries(ACTIONS.map(a => [a[0], a[2]])), saved = TEST ? {} : store.get('touches', {}), seen = store.get('touchesNoms', {});
let map = def(); for (const k in map) if (typeof saved?.[k] === 'string') map[k] = saved[k];
// anciens réglages : les nouvelles touches évitent celles déjà choisies
if (saved) for (const a of ['lampe', 'shop', 'a3', 'tab', 'spec']) if (!(a in saved) && Object.values(map).filter(c => c === map[a]).length > 1) map[a] = ['KeyL', 'KeyT', 'KeyG', 'KeyB', 'KeyN', 'KeyK', 'KeyJ'].find(c => !Object.values(map).includes(c));
if (new Set(Object.values(map)).size < ACTIONS.length) map = def();   // réglage abîmé : retour à l'origine
const back = a => a[3] && !Object.values(map).includes(a[3]) ? a[3] : null, by = Object.fromEntries(ACTIONS.map(a => [a[0], a]));
export const held = (keys, id) => keys.has(map[id]) || !!back(by[id]) && keys.has(back(by[id]));
export const action = code => { for (const a of ACTIONS) if (map[a[0]] === code) return a[0]; for (const a of ACTIONS) if (back(a) === code) return a[0]; return null; };

// nom affiché : disposition réelle du clavier si le navigateur la donne, sinon AZERTY
const FR = { KeyW: 'Z', KeyA: 'Q', KeyQ: 'A', KeyZ: 'W', Semicolon: 'M', KeyM: ',', Comma: ';', Period: ':', Slash: '!', Backquote: '@', Minus: ')', Equal: '=', BracketLeft: '^', BracketRight: '$', Quote: 'ù', Backslash: '`', IntlBackslash: '<' };
const NOM = { Space: _t('Espace'), ShiftLeft: _t('Maj'), ShiftRight: _t('Maj droite'), ControlLeft: 'Ctrl', ControlRight: _t('Ctrl droite'), AltLeft: 'Alt', AltRight: _t('Alt droite'), MetaLeft: 'Cmd', MetaRight: _t('Cmd droite'), Tab: 'Tab', Enter: _t('Entrée'), Backspace: _t('Retour arrière'), Delete: _t('Suppr'), CapsLock: _t('Verr. maj'), ArrowUp: _t('Flèche haut'), ArrowDown: _t('Flèche bas'), ArrowLeft: _t('Flèche gauche'), ArrowRight: _t('Flèche droite'), m0: _t('Clic gauche'), m1: _t('Clic molette'), m2: _t('Clic droit'), m3: _t('Souris 4'), m4: _t('Souris 5') };
let lay = null; const subs = []; navigator.keyboard?.getLayoutMap?.().then(m => { lay = m; draw(); }).catch(() => {});
export const nom = c => { if (NOM[c]) return NOM[c]; let m = /^Digit(\d)$/.exec(c); if (m) return m[1]; m = /^Numpad(.+)$/.exec(c); if (m) return _t('Pavé ') + m[1]; const k = lay?.get(c) || seen[c] || (LANG === 'fr' ? FR[c] : 0); return k ? k.toUpperCase() : c.replace(/^Key/, ''); };
export const touche = id => nom(map[id]);

let wait = null, box, info; const $ = id => document.getElementById(id);
const say = t => { info.textContent = t; };
function set(code, key) {
  const id = wait; wait = null; if (key && key.length === 1 && key !== ' ' && !/^Digit/.test(code)) { seen[code] = key; store.set('touchesNoms', seen); }
  const o = Object.keys(map).find(k => k !== id && map[k] === code), old = map[id]; map[id] = code; if (o) map[o] = old; store.set('touches', map); draw(id);
  say(o ? _t`${by[id][1]} : ${nom(code)}. ${by[o][1]} passe sur ${nom(old)}.` : _t`${by[id][1]} : ${nom(code)}.`);
}
function draw(focus) {
  if (box) { box.textContent = ''; for (const [id, n] of ACTIONS) { const r = document.createElement('div'), s = document.createElement('span'), b = document.createElement('button'); s.textContent = n; b.textContent = wait === id ? _t('Appuie…') : touche(id); b.className = wait === id ? 'on' : ''; b.setAttribute('aria-label', _t`${n} : ${touche(id)}. Changer`); b.onclick = () => { wait = id; draw(id); say(_t('Appuie sur une touche ou un bouton de la souris. Échap pour annuler.')); }; r.append(s, b); box.append(r); if (focus === id) b.focus(); } }
  for (const h of document.querySelectorAll('.keys')) { h.textContent = ''; const mv = ['av', 'ga', 're', 'dr'].map(touche); for (const [k, t] of [[mv.join(' '), _t('bouger')], [touche('saut'), _t('sauter, 2 fois en l\'air')], [touche('course'), _t('courir')], [touche('acc'), _t('s\'accroupir, glisser à genoux en courant')], [touche('all'), _t('s\'allonger, plonger en courant')], [touche('vise'), _t('viser')], [touche('rech'), _t('recharger')], [touche('a1') + ' ' + touche('a2'), _t('ou molette : arme')], [touche('lampe'), _t('lampe torche')], [touche('tab'), _t('tableau des scores')]]) { const s = document.createElement('span'), b = document.createElement('kbd'); b.textContent = k; s.append(b, ' ' + t); h.append(s, ' '); } }
}
export function initTouches() {
  box = $('tlist'); info = $('tinfo'); $('treset').onclick = () => { wait = null; map = def(); store.set('touches', map); draw(); say(_t('Touches d\'origine remises.')); };
  // en capture : la touche choisie ne doit rien déclencher d'autre
  addEventListener('keydown', e => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') { const i = wait; wait = null; draw(i); say(''); return; } if (/^F\d+$/.test(e.code) || !e.code) { say(_t('Cette touche est réservée au navigateur. Choisis-en une autre.')); return; } set(e.code, e.key); }, true);
  addEventListener('keyup', e => { if (e.target.closest?.('#tlist') && ['Space', 'Enter'].includes(e.code)) e.preventDefault(); }, true);
  addEventListener('mousedown', e => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); mute = performance.now(); set('m' + e.button); }, true);
  let mute = -1e9; for (const t of ['click', 'auxclick', 'contextmenu', 'mouseup']) addEventListener(t, e => { if (performance.now() - mute < 600) { e.preventDefault(); e.stopImmediatePropagation(); if (t === 'click' || t === 'auxclick') mute = -1e9; } }, true);
  draw();
}
export const cancelTouches = () => { if (wait) { wait = null; draw(); } if (info) say(''); };
