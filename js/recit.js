// Le récit du mode histoire. Une ligne par plan : le lieu vu de haut, la menace, le chef ; puis trois ordres au laboratoire, et le bilan.
// Ton : compte rendu d'opération. Phrases courtes, des faits, pas de plaisanterie.
export const UNITE = 'Section 9';
export const RECIT = {
  fourmis: { quand: 'Jour 1, 8 h 40', lieu: 'Rebord de fenêtre, pot n° 3', plans: [
    'Les colonies ont cessé de se battre entre elles. Personne ne sait pourquoi.',
    'Elles ont appris à éviter les pièges, puis à les retourner contre nous. Trois maisons ont été évacuées cette semaine.',
    'Le nid le plus proche est ici. Une reine y pond quatre cents œufs par jour.'], ordres: [
    'À notre échelle, on ne tue que ce qui sort. Le nid, lui, reste hors d\'atteinte.',
    'Aucun tissu vivant ne supporte la réduction. Le procédé remplace donc la chair par du polymère, puis réduit l\'ensemble à neuf millimètres.',
    'Vous serez les premiers à entrer. Trouvez la reine. Revenez.'], fin: 'La reine est morte. Dans ses galeries, on a trouvé de la terre qui ne vient pas du pot.' },
  cafard: { quand: 'Jour 4, 16 h 15', lieu: 'Cuisine, plan de travail', plans: [
    'La maison est vide depuis deux jours. La cuisine, elle, ne l\'est pas.',
    'Le poison n\'agit plus. Chaque génération naît plus résistante que la précédente.',
    'Un seul mâle domine le mur entier. Les caméras l\'ont filmé une fois. La caméra n\'a pas survécu.'], ordres: [
    'Le mur porteur est creux. S\'ils passent de l\'autre côté, on perd l\'immeuble.',
    'Vous serez déposés sur la table. Ils viendront à vous : ils sentent la chaleur des armes.',
    'Attendez qu\'il se montre, puis visez la tête. Le reste de sa carapace arrête nos balles.'], fin: 'Le mur est silencieux. L\'équipe a relevé des marques sur la carapace, comme si on l\'avait guidé.' },
  araignee: { quand: 'Jour 6, 9 h 50', lieu: 'Bureau, premier étage', plans: [
    'L\'équipe Deux est entrée dans cette pièce hier soir. Quatre hommes.',
    'Leur dernier message dure six secondes. On y entend marcher, au-dessus d\'eux.',
    'C\'est une araignée-loup. Elle ne tisse pas de toile. Elle chasse à vue.'], ordres: [
    'Nous n\'avons plus aucun signal de l\'équipe Deux. Ne vous attendez pas à les retrouver.',
    'La portée vient de naître. Elle attaque en groupe et saute sur plus de dix fois sa longueur.',
    'La mère reviendra pour ses petits. C\'est là que vous l\'aurez.'], fin: 'Le nid est détruit. Quatre plaques d\'identité ont été ramenées.' },
  guepes: { quand: 'Jour 9, 12 h 30', lieu: 'Salle à manger', plans: [
    'Le repas a été abandonné en pleine évacuation. Deux blessés graves.',
    'Elles ne défendent pas un nid. Elles tiennent une position.',
    'La reine des frelons dirige l\'attaque depuis les airs. Aucun drone n\'est revenu.'], ordres: [
    'Tant qu\'elles tiennent le ciel, aucun transport ne peut se poser plus loin.',
    'Restez à couvert et comptez vos munitions. Elles piquent toujours au même moment : quand vous rechargez.',
    'Abattez la reine et le couloir aérien est à nous.'], fin: 'Le couloir aérien est ouvert. On peut maintenant voir le jardin. Il a changé.' },
  ver: { quand: 'Jour 11, 10 h 05', lieu: 'Rebord de fenêtre, pot n° 3', plans: [
    'Retour au premier nid. Les capteurs enregistrent des secousses toutes les neuf minutes.',
    'Les insectes remontent à la surface. Ils ne nous attaquent pas. Ils fuient.',
    'Ce qui creuse là-dessous mesure trente fois votre taille.'], ordres: [
    'C\'est lui qui a apporté la terre étrangère. Il relie ce pot au jardin.',
    'Il ne voit rien. Il sent vos pas. Quand la terre se soulève, bougez.',
    'Il doit mourir ici. S\'il replonge, il recreusera ailleurs.'], fin: 'La galerie est effondrée. Elle descendait vers le jardin, sur quarante mètres.' },
  invasion: { quand: 'Jour 13, 18 h 30', lieu: 'Bureau, poste avancé', plans: [
    'Elles ont compris d\'où nous venons.',
    'Quatre espèces qui se dévorent depuis toujours avancent en ligne, côte à côte.',
    'Chacune a son chef. Tous les quatre sont ici ce soir.'], ordres: [
    'Le laboratoire est derrière cette pièce. Il n\'y a pas de position de repli.',
    'Pas de renfort avant l\'aube. Vous êtes tout ce qui reste de la section.',
    'Tenez dix vagues. Si la ligne cède, on détruit la machine, et vous restez à cette taille.'], fin: 'La ligne a tenu. Avant de mourir, elles se sont toutes tournées vers le jardin.' },
  jardin: { quand: 'Jour 14, 19 h 20', lieu: 'Fond du jardin', plans: [
    'Trois nuits sans un bruit. Plus un oiseau, plus un chat.',
    'Tout vient d\'ici : les ordres, la terre, les œufs. Elles sont des milliers.',
    'Une impératrice. Il n\'en existait pas, avant.'], ordres: [
    'Cent vingt mètres à vol d\'oiseau. Pour vous, une vingtaine de kilomètres, de nuit, à pied.',
    'La radio ne passera pas l\'herbe haute. Économisez vos lampes. Ne laissez personne derrière.',
    'On ne vous demande pas de tenir. On vous demande d\'y aller.'], fin: 'L\'impératrice est morte à 5 h 52. Au lever du jour, un oiseau a chanté.' }
};
