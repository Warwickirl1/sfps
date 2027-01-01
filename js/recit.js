// Le récit du mode survie. Une ligne par plan : le lieu vu de haut, la menace, le chef ; puis trois ordres au laboratoire, et le bilan.
// Ton : compte rendu d'opération. Phrases courtes, des faits, pas de plaisanterie.
import { _t } from './lang.js';
export const UNITE = 'Section 9';
export const RECIT = {
  fourmis: { quand: _t('Jour 1, 8 h 40'), lieu: _t('Rebord de fenêtre, pot n° 3'), plans: [
    _t('Onze pays ont évacué des villes entières le même jour. La raison officielle est une fuite de gaz.'),
    _t('Les colonies de fourmis ont cessé de se battre entre elles, partout, à la même seconde.'),
    _t('Le nid le plus proche est ici. Sa reine y pond quatre cents œufs par jour.')], ordres: [
    _t('Le commandement refuse d\'en parler. Cette mission n\'existe donc pas.'),
    _t('Aucun tissu vivant ne supporte la réduction. Le procédé remplace la chair par du polymère, puis réduit l\'ensemble à neuf millimètres.'),
    _t('Vous serez les premiers à entrer. Trouvez la reine. Rapportez une preuve.')], fin: _t('La reine est morte. Un numéro de série était gravé sous son ventre.') },
  cafard: { quand: _t('Jour 4, 16 h 15'), lieu: _t('Cuisine, plan de travail'), plans: [
    _t('Le numéro de la reine désigne un site. Il en existe quarante-sept, sur tous les continents.'),
    _t('Ce sont des élevages. Le poison n\'agit plus sur ce qui en sort.'),
    _t('Un seul mâle domine le mur entier. Quelqu\'un l\'a voulu ainsi.')], ordres: [
    _t('L\'accès de la commandante aux archives a été supprimé.'),
    _t('Vous serez déposés sur la table. Ils viendront à vous.'),
    _t('Attendez qu\'il se montre, puis visez la tête. Rapportez ce qu\'elle contient.')], fin: _t('Le mâle est mort. Une antenne était greffée dans sa tête.') },
  araignee: { quand: _t('Jour 6, 9 h 50'), lieu: _t('Bureau, premier étage'), plans: [
    _t('L\'équipe Deux a trouvé un émetteur dans cette pièce, hier soir. Quatre hommes.'),
    _t('Leur dernier message parle de soldats, de leur taille.'),
    _t('Le rapport officiel parle d\'une araignée.')], ordres: [
    _t('Nous n\'avons plus aucun signal vivant de l\'équipe Deux.'),
    _t('L\'araignée existe. Elle garde l\'émetteur avec sa portée.'),
    _t('La mère reviendra pour ses petits. C\'est là que vous l\'aurez.')], fin: _t('Quatre plaques ont été ramenées. L\'équipe Deux a été tuée par balles.') },
  guepes: { quand: _t('Jour 9, 12 h 30'), lieu: _t('Salle à manger'), plans: [
    _t('Tous les vols sont annulés, sur quatre continents.'),
    _t('Elles ne défendent pas un nid. Elles tiennent une position.'),
    _t('La reine des frelons relaie le signal depuis les airs.')], ordres: [
    _t('Tant qu\'elles tiennent le ciel, personne ne peut partir, ni venir voir.'),
    _t('Restez à couvert. Elles piquent toujours au même moment : quand vous rechargez.'),
    _t('Abattez la reine et le ciel est à nous.')], fin: _t('Le ciel est ouvert. Au fond du jardin, une colline est éclairée de l\'intérieur.') },
  ver: { quand: _t('Jour 11, 10 h 05'), lieu: _t('Rebord de fenêtre, pot n° 3'), plans: [
    _t('Quarante-sept séismes ont eu lieu ce matin, à la même minute.'),
    _t('Aucun n\'est naturel. L\'un d\'eux est sous nos pieds.'),
    _t('Ce qui creuse là-dessous mesure trente fois votre taille.')], ordres: [
    _t('Le Conseil ne veut tuer personne. Il veut réduire l\'humanité entière.'),
    _t('Il ne voit rien. Il sent vos pas. Quand la terre se soulève, bougez.'),
    _t('Il doit mourir ici, avant d\'avoir fini.')], fin: _t('Sous la galerie, on a trouvé des milliers de lits. À notre taille.') },
  invasion: { quand: _t('Jour 13, 18 h 30'), lieu: _t('Bureau, poste avancé'), plans: [
    _t('Le Conseil sait que nous avons vu les lits.'),
    _t('Quatre espèces qui se dévorent depuis toujours avancent ensemble.'),
    _t('Chacune a son chef. Tous les quatre sont ici ce soir.')], ordres: [
    _t('Les journaux n\'ont pas répondu à nos preuves.'),
    _t('Il faut une heure pour copier les fichiers du Conseil. Il n\'y a pas de position de repli.'),
    _t('Tenez dix vagues. Personne ne passe cette porte.')], fin: _t('La ligne a tenu. Nous avons les noms, les sites et la date : demain, à l\'aube.') },
  jardin: { quand: _t('Jour 14, 19 h 20'), lieu: _t('Fond du jardin'), plans: [
    _t('Sur tous les écrans du monde, le Conseil promet un abri.'),
    _t('À l\'aube, quarante-sept machines s\'ouvriront.'),
    _t('Un seul signal commande tout. L\'impératrice le porte.')], ordres: [
    _t('Si elle meurt, tout s\'arrête, partout.'),
    _t('Le Conseil coupera alors le courant. Personne ne pourra vous rendre votre taille.'),
    _t('On ne vous en donne pas l\'ordre. On vous demande d\'y aller.')], fin: _t('L\'impératrice est morte à 5 h 52. Les preuves sont sur tous les écrans du monde.') }
};
