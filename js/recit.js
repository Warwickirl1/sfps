// Le récit du mode survie. Une ligne par plan : le lieu vu de haut, la menace, le chef ; puis trois ordres au laboratoire, et le bilan.
// Ton : compte rendu d'opération. Phrases courtes, des faits, pas de plaisanterie.
export const UNITE = 'Section 9';
export const RECIT = {
  fourmis: { quand: 'Jour 1, 8 h 40', lieu: 'Rebord de fenêtre, pot n° 3', plans: [
    'Onze pays ont évacué des villes entières le même jour. La raison officielle est une fuite de gaz.',
    'Les colonies de fourmis ont cessé de se battre entre elles, partout, à la même seconde.',
    'Le nid le plus proche est ici. Sa reine y pond quatre cents œufs par jour.'], ordres: [
    'Le commandement refuse d\'en parler. Cette mission n\'existe donc pas.',
    'Aucun tissu vivant ne supporte la réduction. Le procédé remplace la chair par du polymère, puis réduit l\'ensemble à neuf millimètres.',
    'Vous serez les premiers à entrer. Trouvez la reine. Rapportez une preuve.'], fin: 'La reine est morte. Un numéro de série était gravé sous son ventre.' },
  cafard: { quand: 'Jour 4, 16 h 15', lieu: 'Cuisine, plan de travail', plans: [
    'Le numéro de la reine désigne un site. Il en existe quarante-sept, sur tous les continents.',
    'Ce sont des élevages. Le poison n\'agit plus sur ce qui en sort.',
    'Un seul mâle domine le mur entier. Quelqu\'un l\'a voulu ainsi.'], ordres: [
    'L\'accès de la commandante aux archives a été supprimé.',
    'Vous serez déposés sur la table. Ils viendront à vous.',
    'Attendez qu\'il se montre, puis visez la tête. Rapportez ce qu\'elle contient.'], fin: 'Le mâle est mort. Une antenne était greffée dans sa tête.' },
  araignee: { quand: 'Jour 6, 9 h 50', lieu: 'Bureau, premier étage', plans: [
    'L\'équipe Deux a trouvé un émetteur dans cette pièce, hier soir. Quatre hommes.',
    'Leur dernier message parle de soldats, de leur taille.',
    'Le rapport officiel parle d\'une araignée.'], ordres: [
    'Nous n\'avons plus aucun signal vivant de l\'équipe Deux.',
    'L\'araignée existe. Elle garde l\'émetteur avec sa portée.',
    'La mère reviendra pour ses petits. C\'est là que vous l\'aurez.'], fin: 'Quatre plaques ont été ramenées. L\'équipe Deux a été tuée par balles.' },
  guepes: { quand: 'Jour 9, 12 h 30', lieu: 'Salle à manger', plans: [
    'Tous les vols sont annulés, sur quatre continents.',
    'Elles ne défendent pas un nid. Elles tiennent une position.',
    'La reine des frelons relaie le signal depuis les airs.'], ordres: [
    'Tant qu\'elles tiennent le ciel, personne ne peut partir, ni venir voir.',
    'Restez à couvert. Elles piquent toujours au même moment : quand vous rechargez.',
    'Abattez la reine et le ciel est à nous.'], fin: 'Le ciel est ouvert. Au fond du jardin, une colline est éclairée de l\'intérieur.' },
  ver: { quand: 'Jour 11, 10 h 05', lieu: 'Rebord de fenêtre, pot n° 3', plans: [
    'Quarante-sept séismes ont eu lieu ce matin, à la même minute.',
    'Aucun n\'est naturel. L\'un d\'eux est sous nos pieds.',
    'Ce qui creuse là-dessous mesure trente fois votre taille.'], ordres: [
    'Le Conseil ne veut tuer personne. Il veut réduire l\'humanité entière.',
    'Il ne voit rien. Il sent vos pas. Quand la terre se soulève, bougez.',
    'Il doit mourir ici, avant d\'avoir fini.'], fin: 'Sous la galerie, on a trouvé des milliers de lits. À notre taille.' },
  invasion: { quand: 'Jour 13, 18 h 30', lieu: 'Bureau, poste avancé', plans: [
    'Le Conseil sait que nous avons vu les lits.',
    'Quatre espèces qui se dévorent depuis toujours avancent ensemble.',
    'Chacune a son chef. Tous les quatre sont ici ce soir.'], ordres: [
    'Les journaux n\'ont pas répondu à nos preuves.',
    'Il faut une heure pour copier les fichiers du Conseil. Il n\'y a pas de position de repli.',
    'Tenez dix vagues. Personne ne passe cette porte.'], fin: 'La ligne a tenu. Nous avons les noms, les sites et la date : demain, à l\'aube.' },
  jardin: { quand: 'Jour 14, 19 h 20', lieu: 'Fond du jardin', plans: [
    'Sur tous les écrans du monde, le Conseil promet un abri.',
    'À l\'aube, quarante-sept machines s\'ouvriront.',
    'Un seul signal commande tout. L\'impératrice le porte.'], ordres: [
    'Si elle meurt, tout s\'arrête, partout.',
    'Le Conseil coupera alors le courant. Personne ne pourra vous rendre votre taille.',
    'On ne vous en donne pas l\'ordre. On vous demande d\'y aller.'], fin: 'L\'impératrice est morte à 5 h 52. Les preuves sont sur tous les écrans du monde.' }
};
