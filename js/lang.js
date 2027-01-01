// Langue du jeu. Le français est écrit dans le code, les autres langues sont des dictionnaires (js/en.js), chargés seulement si on les choisit.
// _t('Lancer la partie') pour un texte fixe ; _t`Vague ${n} sur ${m}` pour un texte à trous : sa clé est « Vague {0} sur {1} ».
// Un texte absent du dictionnaire reste en français. Jamais de texte traduit dans un message du réseau : chacun traduit chez lui.
// Ajouter une langue : js/xx.js sur le modèle de en.js, une ligne dans LANGUES ici et dans index.html. Contrôle : outils/langue/controle.py
export const LANGUES = { fr: 'Français', en: 'English' };
export const LANG = Object.hasOwn(LANGUES, window.LANGUE) ? window.LANGUE : 'fr';
const DIC = LANG === 'fr' ? null : (await import(`./${LANG}.js`).catch(() => ({}))).default, CLE = new WeakMap();
// {0} : valeur ; {0|life|lives} : mot choisi selon que la valeur est 1 ou non
const pose = (s, a) => s.replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, un, des) => un === undefined ? a[i] : +a[i] === 1 ? un : des);
export function _t(s, ...a) {
  if (typeof s === 'string') return DIC?.[s] ?? s;
  if (!DIC) { let r = s[0]; for (let i = 0; i < a.length; i++) r += a[i] + s[i + 1]; return r; }
  let k = CLE.get(s); if (k === undefined) CLE.set(s, k = s.reduce((r, x, i) => `${r}{${i - 1}}${x}`)); return pose(DIC[k] ?? k, a);
}
// mot français qui a deux sens : la seconde clé, propre à ce sens, sert aux autres langues
export const deux = (fr, cle) => DIC?.[cle] ?? fr;
// signe des décimales
export const VIRG = LANG === 'fr' ? ',' : '.';
// textes écrits dans index.html
if (DIC) { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; n = w.nextNode();) { const k = n.data.trim(); if (k && DIC[k]) n.data = n.data.replace(k, () => DIC[k]); } for (const e of document.querySelectorAll('[aria-label],[placeholder],[title]')) for (const a of ['aria-label', 'placeholder', 'title']) { const k = e.getAttribute(a); if (k && DIC[k]) e.setAttribute(a, DIC[k]); } }
// réglage : la page se recharge dans la nouvelle langue ; pendant une partie, elle attend le retour au menu
let voulue = LANG;
export const langueChangee = () => voulue !== LANG;
export function initLangue(auMenu) {
  const s = document.getElementById('langue'), i = document.getElementById('langi'); document.getElementById('langl').hidden = false;
  s.replaceChildren(...Object.entries(LANGUES).map(([k, n]) => { const o = document.createElement('option'); o.value = k; o.lang = k; o.textContent = n; return o; })); s.value = LANG;
  s.onchange = () => {
    voulue = s.value; try { localStorage.setItem('mini.langue', JSON.stringify(voulue)); } catch {}
    if (langueChangee() && auMenu()) { try { sessionStorage.setItem('reglages', '1'); } catch {} relance(); return; }
    i.textContent = langueChangee() ? _t('La langue changera à ton retour au menu principal.') : '';
  };
  try { if (sessionStorage.getItem('reglages')) { sessionStorage.removeItem('reglages'); document.getElementById('opt').click(); s.focus(); } } catch {}
}
export function relance() { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u); } else location.reload(); }
