# Règles fonctionnelles à préserver

**Dernière révision : 30 novembre 2026**

Ce document rassemble les comportements explicitement demandés pendant la conception. Il sert de référence lors des corrections et refactorisations. Une demande explicite plus récente de Lucas peut modifier une règle ; le document doit alors être corrigé dans la même tâche.

Le fichier `IDEES-POUR-PLUS-TARD.txt` ne crée aucune règle fonctionnelle. Une idée ne rejoint ce document qu’après décision de l’implémenter.

- Le dossier local qui contient les profils, l’historique et les préférences reste stable d’une version à l’autre ; il ne doit pas dépendre du nom de présentation de l’application.

## Navigation, clavier et panneaux

- Le logiciel vise une utilisation complète sans souris. Tabulation déplace le focus, les flèches parcourent les listes et menus, Entrée ou Espace active l’élément ciblé, et Échap ferme ou annule lorsque le contexte le permet.
- Les raccourcis configurables sont définis dans un registre central ; chaque action déclarée y apparaît automatiquement dans le gestionnaire et le clavier visuel. Une action ne doit pas conserver en parallèle un gestionnaire de touches codé en dur qui ignore les préférences du joueur. Les commandes maintenues, comme la loupe, sont déclarées comme telles afin de s’activer à l’appui et de se terminer au relâchement de la touche configurée.
- Tous les modificateurs, y compris une touche de modification seule, peuvent être assignés. Une nouvelle attribution déplace proprement un conflit dans le même contexte au lieu d’exécuter deux commandes.
- Les raccourcis ordinaires ne doivent pas intercepter la saisie dans `input`, `textarea`, `select` ou un élément éditable. Les actions explicitement liées au champ actif constituent l’exception.
- Un bouton qui possède un raccourci affiche dans son infobulle la combinaison actuellement configurée, pas une ancienne combinaison écrite dans son libellé.
- Les panneaux contextuels se ferment lors d’un clic extérieur lorsque cette fermeture ne détruit pas un travail en cours. Les boîtes de dialogue rendent ensuite le focus au contrôle qui les a ouvertes.

## Carte et calques

- Le zoom de la carte fonctionne au défilement de la molette et au pincement à deux doigts du pavé tactile, y compris en mode caméra orbitale.
- L’ordre montré dans le gestionnaire doit être le même que l’ordre réellement rendu sur la carte.
- Désactiver un calque doit le retirer visuellement, sans délai perceptible ni résidu de rendu.
- La surbrillance de présélection et de sélection se dessine au-dessus de la couche visible la plus haute.
- Les réglages de densité, d’opacité et de visibilité modifient uniquement les sources ou couches concernées ; ils ne doivent pas reconstruire toute la carte.
- Les menus de densité et autres panneaux similaires se ferment lorsqu’un clic est effectué ailleurs.
- Un masque activé agit uniquement sur son calque cible. Il rend cette zone transparente pour laisser apparaître le calque situé dessous.
- Un masque non attribué reste indépendant. Il peut être lié au calque cible par son menu ou en le déposant à droite de ce calque.
- « Placer sur la carte » ferme le panneau pour laisser voir toute la carte. La forme du masque reste visible comme curseur pendant le placement, puis le panneau se rouvre.
- Les calques classiques et les masques doivent rester déplaçables. Le panneau doit garder l’accès aux réglages habituels après réorganisation.
- Un masque assigné partage la ligne de sa couche cible et se réorganise pour conserver l’accès aux paramètres ; il n’existe pas de colonne réservée en permanence aux masques.
- Déposer un masque à droite d’un calque l’assigne ; le déposer au-dessus de la pile ou à gauche le désassigne et le replace parmi les masques indépendants.
- Le type d’un masque peut être changé depuis sa propre ligne. Les masques pays et continent acceptent plusieurs sélections depuis la liste ou la carte.
- Le bouton activé/désactivé d’un masque contrôle son effet sans supprimer sa forme ni ses réglages.
- Les cercles et rectangles utilisent une géométrie géographique stable : leur forme et leurs poignées ne se déforment pas lorsqu’on les déplace en latitude.
- Maintenir Option au-dessus d’un masque dont les poignées sont cachées les affiche temporairement et permet réellement de déplacer ou redimensionner la forme.
- Le contrôle « Mer/Océans », placé après les noms de pays, ouvre ses options au clic. Il affiche les étiquettes hors ligne et propose une sous-case « Contours » indépendante pour afficher les contours des zones marines. Les parties nord et sud portant le même nom localisé sont fusionnées, sans frontière artificielle à l’équateur. Les géométries IHO Sea Areas v3 remplacent celles de Natural Earth uniquement pour les noms appariés sans ambiguïté ; les autres gardent leur source actuelle. Ces contours scientifiques ne constituent pas des délimitations juridiques ou de navigation. L’ancrage des étiquettes est recalculé dans la portion visible de chaque zone, comme pour les pays. Après 0,5 seconde de survol d’une étiquette, le contour de la zone apparaît en pointillé ; son tracé dure 1,5 seconde quelle que soit la longueur du contour. La visibilité des noms et contours marins fait partie des vues d’exploration enregistrées.

## Sélection des territoires

- Une grande zone de clic ne doit pas empêcher la sélection d’un petit territoire voisin. À l’intérieur du polygone réel d’un grand pays, le clic sur ce pays garde la priorité sur toute hitzone voisine ; au moins 80 % de sa surface doit rester cliquable.
- Les très petits territoires gardent une cible fantôme de même forme et orientation, agrandie de 1,5 fois. Le Liechtenstein utilise une cible quatre fois plus grande. Pour un archipel, la taille de chaque île visible détermine son aide au clic, même si la superficie totale du territoire est grande. Une île minuscule entourée par la mer peut être atteinte depuis l’eau qui l’entoure ; les géométries détaillées priment sur les contours côtiers généralisés pour éviter qu’un voisin ne bloque cette sélection.
- La marge des petites hitzones terrestres dépend de la taille des pays voisins : elle est plus généreuse près de grands pays et se réduit près de petits voisins. Un clic dans le polygone réel garde toujours la priorité. Les îles conservent leur règle de hitzone maritime.
- Le survol préselectionne le territoire sous le pointeur. Les flèches déplacent la présélection dans une direction ; Ctrl seul parcourt les territoires partageant une frontière avec le territoire courant ; chaque appui sur Option parcourt tous les territoires de moins de 40 000 km² dans une zone circulaire centrée sur le territoire présélectionné et dont la surface équivaut à la moitié de celle de l’Europe ; maintenir Maj active la loupe sur la carte ; Entrée valide la présélection courante. Ces raccourcis restent configurables depuis les paramètres.
- La loupe est disponible dans tous les modes qui affichent la carte. Elle remplace le curseur par un rectangle à bords arrondis d’environ 1,5 fois le bouton Preset de référence, commence par grossir le fond cartographique par huit et ralentit le déplacement de son point de visée selon le rapport de zoom de la loupe (au huitième au grossissement initial). Le verrouillage du pointeur permet de poursuivre ce déplacement au-delà des bords de la fenêtre. Avec Maj, un geste vertical règle le grossissement et un geste horizontal règle la taille sans changer les proportions ; les gestes diagonaux ambigus sont ignorés pour éviter de mélanger les deux commandes. Le sens naturel, identique au comportement actuel, est sélectionné par défaut ; le sens inversé, mémorisé dans les préférences, inverse les gestes de réglage et le déplacement de la carte sous le viseur.
- Un réticule carré très discret et son point central indiquent le point géographique utilisé pour le survol et la sélection. Ses côtés se prolongent en traits plus fins jusqu’aux bords de la loupe, sans renforcer visiblement les intersections. Tant que Maj est tenue, le pointeur est verrouillé au viseur et les mouvements relatifs déplacent la carte sous celui-ci ; le point au centre reste celui utilisé pour le survol et le clic. Un clic avec Maj sélectionne directement le territoire préselectionné au viseur, y compris lorsque son ciblage repose sur une hitzone élargie. En mode sphère, la loupe reprend la projection et l’orientation du globe. Les contrôles visuels sous le pointeur ne sont pas activés. La diffraction augmente progressivement près des bords sans opacifier ni colorer le contour ; seules quelques petites franges chromatiques fluides peuvent apparaître localement. Le centre de la carte reste net et le viseur n’est pas déformé.
- Tant que Maj est maintenue, le centre de la loupe sert de point de survol et de clic ; relâcher Maj restaure le pointeur et les interactions standard.
- Les contrôles clavier doivent fonctionner quand le focus est sur la carte et ne pas intercepter la saisie dans un champ texte.
- En Exploration, la règle de mesure permet de poser et déplacer des points géographiques, d’afficher en direct les coordonnées du curseur et de mesurer la longueur cumulée du tracé. Un clic proche d’un segment insère un point à sa position projetée, entre ses deux extrémités, y compris sur le segment de fermeture d’un polygone fermé. Dès que trois points sont posés, le premier point s’aimante au curseur ; le cliquer ferme le polygone, ajoute le segment de fermeture à la longueur et affiche l’aire. Un clic simple sur un point existant le sélectionne seul ; Option-clic ajoute ou retire un point de la sélection. Deux points sélectionnés mesurent la distance directe entre eux, et trois points ou plus mesurent le périmètre des points sélectionnés dans leur ordre de tracé et affichent l’aire de ce polygone de sélection. Ctrl+Option étend la sélection du dernier point sélectionné au point cliqué. Commande maintenue pendant un glissement dessine un rectangle et sélectionne les points qu’il contient. Supprimer/Delete efface les points sélectionnés. Les raccourcis de règle, de sélection et d’effacement sont inscrits au gestionnaire de raccourcis et restent configurables ; M active ou désactive la règle par défaut. Ces interactions s’appliquent uniquement lorsque la mesure est active et ne remplacent pas les raccourcis de navigation dans les autres modes. Les mesures et conversions restent disponibles hors ligne.
- Tant que le pointeur reste immobile après un déplacement de présélection au clavier, un clic agit sur l’entité présélectionnée. Dès que le pointeur recommence à bouger, le ciblage normal reprend.
- Les repères d’aide bleus ne concernent que les entités trop petites pour être identifiables. Ils restent visibles jusqu’à un zoom utile puis disparaissent ; un territoire de taille courante ne doit jamais en recevoir. Les territoires insulaires trop petits pour être identifiés gardent ce repère même si leurs données de superficie détaillées sont absentes.
- Lorsqu’un quiz montre un microterritoire comme indice ou comme solution, le cadrage doit le rendre visible tout en conservant des pays voisins pour l’orientation.
- Le Vatican et les autres micro-États présents dans les données doivent être visibles ou ciblables même lorsque leur géométrie source est trop petite pour produire un polygone exploitable au niveau de zoom courant.
- Dans « Perspective corrigée », une sélection multiple de pays préparée avec Commande-clic (ou Contrôle-clic) sur la carte est reprise à l’activation du mode. À l’intérieur du mode, le même geste ajoute ou retire un pays ou territoire de la sélection de déplacement, sans l’envoyer au comparateur. Un glissement depuis le fond vide dessine un rectangle semi-transparent et sélectionne les territoires visibles qu’il recouvre ; Commande/Contrôle-glisser ajoute ces territoires à la sélection. Un glissement simple sur un élément sélectionné déplace avec lui les autres éléments sélectionnés dont les géométries se touchent ; les éléments séparés se déplacent indépendamment. Un clic simple sur un autre élément remplace la sélection et un clic simple sur le fond vide l’efface. La déformation suit le facteur local de Mercator, symétrique entre les hémisphères. La forme corrigée reste temporaire et ne modifie ni les géométries ni les superficies de référence.

## Quiz

- À la fin de toute partie, le score final est présenté dans un bloc visuellement mis en évidence, quel que soit le mode de jeu.
- Le quiz propose deux expériences sélectionnables dans la barre supérieure : « Curieux » conserve l’interface configurable existante ; « Simple » offre un parcours rapide séparé. Les réglages temporaires de Simple ne remplacent pas les réglages Curieux.
- Dans Simple, les catégories Pays, Capitales et Drapeaux affichent un indice puis attendent un clic sur le territoire correspondant. Les styles Trouver, Éliminer et Propositions sont propres à cette expérience ; les propositions peuvent apparaître dès le départ ou être révélées par le joueur.
- Dans Simple, lorsque le style Propositions attend une réponse sur la carte, les choix sont indiqués en vert sur les territoires ou zones marines ; le joueur répond en cliquant sur la carte, pas sur un bouton portant leur nom.
- Pour une réponse par drapeau, les filtres et les drapeaux proposés sont affichés en deux colonnes ; la grille des drapeaux utilise la hauteur disponible afin de limiter les défilements répétés.
- Le bouton « Voir la réponse » est rouge dans tous les modes de quiz et toutes les apparences.
- Le bouton de vérification des réponses s’intitule « Valider », apparaît en vert et reste fixe juste au-dessus de « Voir la réponse » pendant le défilement du panneau.
- La difficulté Simple classe les pays de la zone choisie par superficie : Facile retient les 20 % les plus grands, Moyen les 50 % les plus grands, Expert tous les pays. Les données de superficie absentes sont rangées après les superficies connues afin qu’Expert conserve tout le catalogue.
- Dans Simple, les mers et océans sont reconnus par clic dans leur géométrie marine hors ligne ; un clic sur leur seul libellé ne suffit pas. Lorsque mer et océan se chevauchent, la zone marine la plus petite est retenue. La difficulté applique la même proportion de superficies décroissantes à la zone choisie. Une bonne réponse fait apparaître immédiatement la zone suivante sur la carte et reste brièvement dans le panneau de droite, jusqu’à la réponse ou la révélation suivante.
- En Exploration, cliquer sur un libellé de mer ou d’océan dessine son contour hors ligne sur la carte. Ce clic de consultation ne change pas la règle de réponse du quiz Simple : seule la géométrie marine compte comme réponse.
- En Exploration, cliquer sur un libellé de mer ou d’océan ouvre aussi une fiche cartographique que le joueur peut rétracter ou fermer. Elle affiche la surface, le volume d’eau et des exemples de faune quand les données sont disponibles ; les statistiques IHO 2010 sont calculées depuis une grille bathymétrique à une minute d’arc et sont attribuées uniquement à un libellé marin non ambigu. Une surface calculée depuis les contours simplifiés de Natural Earth reste explicitement approximative. Une donnée non vérifiée reste « ND ». Les fiches des fleuves indiquent leur longueur et des exemples de faune lorsque ces faits sont documentés ; les espèces citées ne constituent pas un inventaire exhaustif.
- Depuis un aperçu flottant de mer, océan ou fleuve, l’action « Fiche détaillée » ouvre une fiche modale lisible sans quitter la carte. Elle rassemble les valeurs disponibles pour l’entité, les coordonnées, la portée des données, les méthodes, les sources et leurs limites ; elle conserve la distinction entre surface marine, surface du fond, volume, longueur approximative et exemples d’espèces par bassin.
- Les exemples de poissons issus d’une base par bassin versant sont explicitement présentés comme des poissons recensés dans le bassin ; ils ne doivent pas être décrits comme une liste vérifiée pour le tronçon précis du fleuve affiché. La fiche conserve l’attribution et le nombre total répertorié par la source.
- Les parties Simple terminées apparaissent dans un onglet Statistiques dédié, à côté de l’évolution par preset. Ses filtres catégorie, style de jeu, zone et difficulté se combinent et s’appliquent à la fois aux scores globaux et à l’historique affiché en dessous.
- Les cases de réponse de base conservent leur fonctionnement existant.
- Quand le drapeau sert d’indice et que le joueur doit saisir le nom du pays, les suggestions de pays n’affichent pas les drapeaux à côté des noms.
- La saisie d’une capitale propose les capitales du catalogue local correspondant au début du texte, en ignorant les accents et les espaces. Une lettre omise au milieu du nom peut être tolérée pour retrouver la suggestion.
- Une réponse textuelle ou choisie dans une autocomplétion n’est pas déclarée correcte dès la saisie. Le joueur doit déclencher une vérification afin qu’un mauvais essai puisse être compté et qu’il ne soit pas possible de tester gratuitement une suite de pays.
- Lorsque plusieurs champs sont présents, la vérification valide les champs renseignés sans forcer les champs encore vides. Le joueur peut donc répondre progressivement ou tout vérifier en une fois.
- Une réponse territoriale sur la carte se valide directement au clic lorsqu’il n’existe pas de moyen de tester sans conséquence : un mauvais territoire constitue immédiatement un mauvais essai.
- Lorsqu’une question n’attend qu’une réponse sur la carte, une bonne réponse enchaîne automatiquement sur la question suivante. Le panneau de droite conserve les détails de cette bonne réponse pendant la question suivante, jusqu’à la réponse correcte ou la révélation suivante ; le joueur peut cliquer directement sur le prochain territoire pendant que les nouveaux indices apparaissent en haut au centre de la carte. Une révélation affiche « Pas de réponse » avec les informations de la solution et remplace les détails précédents. Après une révélation, le passage manuel à la question suivante efface ces informations. Les questions avec d’autres réponses attendues conservent leur validation complète.
- Dans un quiz sur le Monde entier, chaque nouvelle question revient au cadrage mondial de base, dézoomé à la valeur 1. Les quiz limités à un continent gardent le cadrage de ce continent.
- Quand un territoire est donné comme indice (« Territoire sur la carte »), la carte cadre la cible et la place au centre de l’affichage, avec un zoom modéré qui conserve autant que possible des repères voisins. Cette cible prioritaire remplace le cadrage mondial ou continental pour la question.
- Pendant une partie, les réglages d’affichage cartographique sous la carte sont masqués afin d’agrandir la carte ; les indices restent visibles dans un encadré centré en haut de la carte.
- En quiz cartographique, chaque clic affiche brièvement au-dessus du point choisi la précision estimée par rapport au territoire cible lorsque les frontières sont masquées. Avec les frontières visibles, ce retour apparaît à partir du troisième essai de réponse. Il sert d’indice et ne modifie pas le score.
- Les statistiques affichent une moyenne « Sans frontières » calculée à partir des précisions de clic enregistrées pendant les quiz joués frontières masquées. Les anciens historiques sans ces mesures restent valides et ne reçoivent pas de valeur estimée.
- Dans une autocomplétion, Entrée sélectionne la première proposition active. Après validation ou passage à la question suivante, le premier champ encore attendu reprend le focus.
- Lorsque l’action « Question suivante » est disponible, son raccourci doit fonctionner ; l’Entrée simple peut également avancer si elle n’est pas utilisée par un champ, une boîte de dialogue ou une autre commande active.
- Les réponses multiples acceptent plusieurs lignes ou plusieurs territoires. Une réponse correcte rapporte une fraction du point ; une réponse erronée dans un groupe invalide ce groupe et rapporte zéro.
- Pour une même question, une réponse ne doit pas révéler directement une autre réponse encore attendue. En particulier, le retour vert d’une sélection cartographique peut rester visible, mais le nom du territoire doit attendre la vérification de la réponse « Nom du pays ».
- Quand les deux réponses liées ont été vérifiées, les valeurs masquées peuvent réapparaître, même si l’une des réponses est incorrecte.
- La révélation volontaire de la solution affiche toutes les réponses attendues.
- Une première bonne réponse d’un groupe multiple ne doit pas afficher les réponses manquantes avant la vérification finale du groupe. Après vérification, le panneau peut présenter la fraction gagnée, les réponses trouvées et celles qui manquent.
- « Voir la réponse » cadre toutes les entités attendues et les sélectionne ensemble lorsqu’une solution contient plusieurs pays.
- Les réponses partielles, leurs points et les réponses manquantes doivent rester cohérents entre le panneau, la carte, le score et l’historique.
- Le bilan de partie colore une ligne selon le nombre d’essais, avec une dégradation nette de la réussite parfaite vers l’erreur ; à partir de trois essais, la ligne est rouge.
- Une ligne du bilan peut ouvrir un cadrage moyen du pays et une fiche géographique flottante et rétractable.

## Chrono et minuteur

- Le paramétrage d’une partie propose un seul mode temporel à la fois : aucun, Chrono ou Minuteur. Les choix et la durée sont enregistrés dans le preset.
- Le Chrono mesure la durée totale depuis le lancement jusqu’à la fin de la partie. Quitter volontairement une partie l’arrête sans créer de résultat chronométré.
- Le Minuteur peut s’appliquer à chaque question ou à toute la partie. Un minuteur par question démarre avec la question et s’arrête quand elle est résolue ou que sa réponse est révélée ; il repart au passage à la question suivante.
- À l’expiration d’un minuteur par question, la réponse est révélée, la question est verrouillée et le joueur peut ensuite passer à la suivante. Une réponse tardive ne peut pas être validée.
- À l’expiration du minuteur global, la partie se termine. Le bilan conserve les réponses déjà obtenues et distingue la question expirée des questions qui n’ont pas été atteintes.
- Le mode Estimation accepte le minuteur par question ou global ; le mode Dessine les frontières accepte le Chrono ou le minuteur global, car il ne comporte pas de questions séparées.
- Les statistiques conservent une clé stable de configuration. Les temps ne sont comparés qu’à configuration de quiz et réglages temporels identiques. Les parties expirées, incomplètes ou abandonnées ne sont pas classées parmi les meilleurs temps ; l’historique conserve toutefois leurs résultats lorsqu’ils ont atteint une fin par expiration.
- Dans l’évolution d’un preset, la courbe du temps peut être affichée ou masquée. Une page « Meilleurs temps » permet de retrouver les résultats par preset, type de chronométrage et configuration exacte ; chaque temps reste accompagné du score.
- Les presets et historiques antérieurs, sans réglage ni résultat temporel, restent lisibles et ne reçoivent aucune durée inventée.

## Récompenses et accomplissements

- Les accomplissements sont calculés à partir de l’historique des quiz existant, sans monnaie ni score secondaire. Ils sont classés en trois niveaux visibles : Débutant, Amateur et Expert.
- Les nouveaux historiques conservent des identifiants stables pour les indices, les réponses, la région et le mode de jeu. Ces métadonnées permettent d’encourager l’essai des différents modes et contenus sans dépendre des libellés traduits. Les historiques anciens restent valides ; ils ne reçoivent pas de configuration inventée.
- Les accomplissements proches sont présentés à côté du titre « Quizz monde » avec leur progression. Lorsqu’une partie débloque un accomplissement, cette zone le célèbre avec une barre animée pendant quatre secondes, puis revient aux accomplissements en cours. Le bilan de la partie conserve la liste des accomplissements nouvellement obtenus pour que la victoire reste visible après l’animation.
- Les accomplissements de découverte encouragent notamment les modes Simple, Drapeaux, Capitales, Estimation et Dessine les frontières, ainsi que l’essai d’indices et de réponses différents. Les maîtrises continentales et mondiales s’appuient sur les réponses justes et les identifiants pays réellement enregistrés : un pays manquant ou incorrect empêche la complétion.
- Les parties expirées, les questions expirées ou non atteintes, et les historiques de quiz classique dont le nombre de lignes ne correspond pas au nombre de questions ne comptent pas comme performances valides. Estimation et Dessine les frontières enregistrent volontairement un bilan sans lignes par question ; seule leur entrée de fin de partie sert aux récompenses de score et de découverte de mode.
- La précision demande au moins 90 % des points d’une partie valide. Un quiz long demande au moins 25 questions dans un mode où `total` désigne bien le nombre de questions. Une série demande cinq réponses consécutives correctes du premier coup, sans révéler la réponse.
- Un nouveau record compare les pourcentages de score uniquement avec une entrée précédente portant la même `comparisonKey`. Le défi de rapidité demande une partie chronométrée valide, au moins 85 % des points et une moyenne maximale de 15 secondes par question enregistrée.
- La progression est dérivée des 500 entrées d’historique actuellement conservées ; elle n’est pas stockée séparément. Les seuils évaluent des étapes d’apprentissage dans World Atlas, pas le niveau géographique global d’une personne.

## Statistiques par continent

- Le filtre Continent de la page Progression par pays applique la même portée au résumé, aux modes détaillés, aux classements, au tableau et aux données colorées sur la carte. La carte cadre le continent choisi ; Monde entier restaure la vue mondiale.
- Les statistiques par pays agrègent uniquement les données de quiz des pays attribués au continent sélectionné. Les sessions ne sont comptées régionalement que si les réponses ou la configuration historique permettent de les attribuer ; une session multirégionale peut apparaître dans chaque continent effectivement représenté.
- Les modes Estimation et Dessine les frontières ne sont ventilés que si la configuration enregistrée identifie un seul continent ou un ensemble de pays entièrement dans ce continent. Une configuration mixte ou insuffisante n’est pas présentée comme un résultat régional.

## Exploration et caméra

- L’Exploration actuelle reste le socle fonctionnel : les parcours, données, interactions et réglages existants doivent continuer à fonctionner comme avant. Les parcours temporel, géologique et astronomique s’ajoutent sans remplacer ni dégrader l’existant ; leur vision détaillée est définie dans [`EXPLORATION-TEMPORELLE-MULTI-ECHELLE.md`](EXPLORATION-TEMPORELLE-MULTI-ECHELLE.md).
- Les packs Histoire, Géologie et Astronomie sont facultatifs et gérés séparément : installation, mise à jour ou retrait indépendant, choix différable après l’installation, et affichage de la taille estimée, de l’espace requis et de la couverture avant téléchargement. Le fonctionnement hors ligne est assuré dès qu’un pack est installé.
- Les pages partagent une navigation compacte qui porte le titre courant, l’accès aux statistiques et aux réglages. Sur Exploration, Quiz pays et Comparateur, la barre reste visible et peut être repliée avec une flèche ; en mode replié, le bouton Navigation se place à l’autre extrémité de la barre.
- Le menu Navigation reste ouvert au survol tant que le pointeur est sur le bouton ou ses choix. Un clic sur Navigation l’épingle ouvert jusqu’à un clic extérieur ou la touche Échap.
- La vue mondiale de base apparaît dans les vues enregistrées sous le nom « Global ». C’est une vue système non supprimable ; les vues personnelles antérieures restent conservées.
- Le contrôle de mode caméra reste compact. Lorsqu’il est activé, une notice lisible apparaît en haut de la carte et reste visible tant que le mode est actif.

- En rotation orbitale, le point d’ancrage reste au centre de la Terre ; la rotation continue au-delà des pôles sans blocage ni saut d’angle.
- Les gestes diagonaux ou circulaires du trackpad composent naturellement les deux axes ; ils ne sont pas réduits à quatre directions.
- La sensibilité reste stable après l’utilisation d’un slider de pitch, yaw ou roll. Aucun changement de réglage ne doit multiplier brutalement la rotation suivante.
- Le mode de déplacement et ses raccourcis restent distincts des commandes de rotation et de zoom.
- Pitch, yaw et roll appliqués en caméra libre font tourner la caméra autour de ses propres axes ; la Terre peut alors quitter le centre de l’écran. Cette liberté est volontaire et distincte du mode orbital.
- Une commande dédiée recentre toujours le point d’ancrage au centre de la Terre.
- Les textures du globe ne doivent pas créer de disque ou de trou uniforme visible au pôle Nord ou au pôle Sud.
- Les vues enregistrées restaurent l’état cartographique et la caméra comme un ensemble cohérent. Le champ de nom sert aussi à rechercher et charger les vues existantes sans ajouter une rangée permanente de boutons.

## Comparateur

- Le tableau peut être trié par nom ou par l’un des paramètres affichés. Les mesures et valeurs uniques proposent un ordre croissant ou décroissant ; les critères à plusieurs valeurs disposent d’un éditeur de priorités filtrable, qui permet de choisir et réordonner précisément les valeurs disponibles sans allonger le menu de tri. Les pays sont classés selon la valeur prioritaire la mieux placée qu’ils possèdent ; les catégories non classées suivent par ordre alphabétique, puis les égalités par nom de pays. Les données absentes restent en fin de liste.

- Les filtres du comparateur sont éditables en mode « Bloc » ou en mode « Texte » ; les deux modes utilisent les mêmes critères actifs.
- Le mode texte propose d’abord les champs, puis leurs opérateurs et valeurs. Il accepte les comparaisons positives et négatives (`est`, `n’est pas`, `contient`, `ne contient pas`), les filtres numériques et de drapeau, les relations `et` / `ou`, la négation (`non (...)`), les résultats constants (`tous les pays`, `aucun pays`) et les parenthèses saisies directement ou proposées par l’autocomplétion. Les critères négatifs ne doivent pas inclure les fiches sans donnée comparable.
- Les filtres numériques dérivés d’un champ descriptif restent distincts et proches de ce champ dans la liste : par exemple, le nom du point culminant et son altitude, ou la population et sa densité. Un seuil numérique ne mélange pas des mesures de nature ou d’unité différentes ; les classements et pourcentages musicaux sont filtrés séparément.
- Une requête incomplète ou inconnue affiche une erreur et conserve les derniers critères valides jusqu’à la saisie d’une expression complète. Les critères visuels ou relations avancées impossibles à sérialiser sont signalés lors du passage au mode texte.

## Performance et données

- Les paramètres donnent accès à un menu « Sources » disponible hors ligne. Toute source réellement utilisée par une donnée embarquée ou un fait présenté doit être ajoutée au catalogue central avec son usage, son lien et, lorsqu’elle est connue, sa licence et ses limites. Les sources seulement envisagées ou non importées ne sont pas présentées comme utilisées ; les citations propres à un pays ou territoire restent détaillées dans sa fiche et sont également consultables dans ce menu.
- Les ajustements de calques et de masques doivent modifier le rendu concerné sans reconstruire inutilement toute la carte.
- Les faits utilisés par les quiz et les fiches pays doivent venir des mêmes données de référence afin d’éviter des réponses divergentes.
- Toute optimisation doit préserver les interactions cartographiques, les réponses partielles et le fonctionnement hors ligne.
- Un drapeau local documenté est utilisé pour un territoire lorsque celui-ci en possède un ; le drapeau de la métropole n’est qu’un repli explicite, pas la valeur par défaut silencieuse.
- Les descriptions de ressources ou d’industries sont rédigées à partir de sources fiables dans un texte court et spécifique au territoire. Elles ne doivent pas être un copier-coller imposé ni se réduire à une catégorie vague.
- Une valeur `ND` signifie qu’aucune donnée comparable et suffisamment fiable n’a été intégrée. Elle ne doit pas être remplacée par une estimation inventée.
- Les faits géographiques, économiques ou politiques conservent leur source, leur date et leur portée lorsque ces éléments influencent leur interprétation.
- Les lignes centrales USGS sont utilisées pour les fleuves appariés sans ambiguïté dès le zoom 5 ; les autres fleuves gardent leurs tracés existants. Les longueurs USGS `Length_km` complètent les fiches, mais ne remplacent pas les références déjà retenues pour l’Amazone, le Mississippi et le Mékong lorsqu’elles divergent.
- Les données sauvegardées localement doivent rester lisibles après évolution du schéma lorsque des migrations existent déjà. Une préférence illisible revient à une valeur sûre sans bloquer l’application.

## État persistant et historique

- Les presets, raccourcis, skins, langue, progression, statistiques, historique et vues enregistrées utilisent un stockage local versionné.
- Une nouvelle version ne doit pas écraser silencieusement les raccourcis personnalisés ni fabriquer des résultats inexistants lors d’une migration.
- L’historique conserve les paramètres, le score, les réponses, les essais et les points utiles à la révision.
- Les récompenses et le chronomètre enrichissent les événements et sessions existants ; ils ne créent pas une seconde source de scores ou de progression.
