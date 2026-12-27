import { sfx } from './sfx.js';
// Répliques et plans des films parlés. Les temps viennent de outils/film/caler.py (durée réelle des voix) : t = début, d = durée, en secondes depuis le début du film.
export const FILMS = {
 "fourmis": {
  "son": "film_fourmis",
  "fin": "film_fourmis_fin",
  "duree": 71.1,
  "finale": 20.71,
  "cri": 3.29,
  "leve": 1.0,
  "baisse": 2.2,
  "oui": 0.6,
  "plans": {"eclaireuse": 0.0, "face": 6.42, "colonne": 12.07, "reine": 17.84, "titre": 23.03, "salle": 26.03, "vasseur": 32.35, "morel": 36.35, "neuf": 40.05, "aubry": 43.64, "retour": 53.16, "silence": 55.1, "ordre": 60.41, "va": 63.72, "marche": 66.8},
  "dit": [
   {"t": 2.3, "d": 3.37, "q": "vasseur", "x": "Pendant cent millions d'années, les fourmis se sont fait la guerre."},
   {"t": 8.02, "d": 2.1, "q": "vasseur", "x": "Il y a neuf jours, elles ont arrêté."},
   {"t": 12.77, "d": 4.47, "q": "vasseur", "x": "Depuis, elles avancent ensemble. Trois maisons évacuées en une semaine."},
   {"t": 18.84, "d": 1.84, "q": "vasseur", "x": "Quelque chose leur donne des ordres."},
   {"t": 28.53, "d": 3.37, "q": "vasseur", "x": "La reine est ici. Vingt centimètres sous la terre."},
   {"t": 32.8, "d": 3.0, "q": "vasseur", "x": "On a envoyé trois sondes. Aucune n'est remontée."},
   {"t": 37.05, "d": 2.45, "q": "morel", "x": "Et vous voulez qu'on y descende. À pied."},
   {"t": 40.85, "d": 1.89, "q": "vasseur", "x": "À neuf millimètres. Oui."},
   {"t": 45.34, "d": 7.37, "q": "aubry", "x": "La chair ne supporte pas la réduction. Alors la machine la remplace. Du polymère, jusqu'à l'os."},
   {"t": 53.71, "d": 0.84, "q": "morel", "x": "Et pour revenir ?"},
   {"t": 57.8, "d": 1.31, "q": "aubry", "x": "On n'a jamais essayé."},
   {"t": 61.61, "d": 1.46, "q": "vasseur", "x": "Je ne peux pas vous en donner l'ordre."},
   {"t": 65.42, "d": 0.58, "q": "morel", "x": "On y va."},
   {"t": 73.05, "d": 0.93, "q": "aubry", "x": "Conversion."},
   {"t": 74.9, "d": 2.4, "q": "aubry", "x": "Matière stable. Je réduis."},
   {"t": 79.85, "d": 1.65, "q": "vasseur", "x": "Trouvez la reine. Tuez-la."},
   {"t": 82.05, "d": 0.71, "q": "vasseur", "x": "Et revenez."},
   {"t": 1.3, "d": 2.09, "q": "morel", "x": "Commandante. La reine est morte.", "fin": 1},
   {"t": 4.29, "d": 3.23, "q": "morel", "x": "Il y a de la terre, ici. Elle ne vient pas du pot.", "fin": 1},
   {"t": 8.63, "d": 1.28, "q": "vasseur", "x": "Répétez, sergent.", "fin": 1}
  ]
 }
};
export const film = k => Object.hasOwn(FILMS, k) ? FILMS[k] : undefined;
// le code du film, les gestes et la bande-son ne sont chargés que pour une mission qui a un film ; la bande-son arrive pendant que la partie se prépare, sans la retarder
export const SCENE = {}; let pret = null;
export function chargeFilm(k) { const F = film(k); if (!F) return null; sfx.film(F.son); sfx.film(F.fin); return pret ||= import('./film.js').then(async m => { await m.gestes(); SCENE.Film = m.Film; SCENE.FilmFin = m.FilmFin; }).catch(() => { pret = null; }); }
// film indisponible (réseau coupé) : la mission garde son prologue habituel
export const filme = k => SCENE.Film && film(k);
