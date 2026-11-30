# Référence du chantier — Exploration temporelle et multi-échelle

**Vision validée le 30 novembre 2026 — mise en œuvre à planifier après stabilisation du socle**

Cette page fixe la direction retenue pour faire évoluer Exploration vers la consultation de données historiques, géologiques et astronomiques. Elle complète le [guide du projet](GUIDE-DU-PROJET.md), les [décisions fonctionnelles](DECISIONS.md) et l’[architecture actuelle](ARCHITECTURE.md). Les demandes explicites ultérieures de Lucas peuvent la faire évoluer.

## Principe non négociable : le logiciel actuel reste le socle

World Atlas doit continuer à fonctionner comme aujourd’hui : mêmes parcours existants, mêmes données présentes, mêmes règles cartographiques et de quiz, mêmes profils, statistiques, réglages et fonctionnement hors ligne. Le chantier ajoute des données, des commandes et des parcours d’exploration ; il ne remplace pas l’application actuelle et ne doit pas en dégrader les usages.

L’Exploration actuelle demeure l’entrée et l’état de base. Les fonctions temporelles, géologiques et astronomiques s’intègrent progressivement à cet espace. Elles partagent autant que possible les entités, la sélection, les fiches et les habitudes de navigation déjà établies. Les spécialisations nécessaires aux données et aux rendus ne doivent pas concentrer toute la logique dans `WorldMap.tsx` ni imposer un nouveau moteur aux quiz existants.

## Parcours envisagés

### Explorer le monde à une date donnée

- Une commande de date permet de saisir une année ou de la choisir avec un slider. Sa plage va de la date la plus ancienne réellement couverte par les données installées jusqu’à aujourd’hui.
- La carte met à jour les frontières et les entités visibles selon les états documentés pour la date choisie. Le déplacement du slider donne un retour visuel direct ; une animation peut accompagner le passage d’un état documenté à un autre, sans inventer une évolution continue lorsqu’aucune source ne la décrit.
- La fiche du pays ou territoire sélectionné présente les informations disponibles pour cette période : autorité et régime politique, conflits, événements marquants, arts, sports et vie sociale.
- Les informations sur les mœurs et pratiques sociales doivent être situées dans le temps, la région et les groupes concernés, notamment les classes sociales lorsque les sources le permettent. Elles ne sont pas généralisées à toute une population sans justification.
- Le comparateur doit pouvoir comparer une même entité à plusieurs dates, en conservant les valeurs, sources et incertitudes propres à chaque période.
- Les dates et la couverture varient selon les champs et les régions. Une valeur manquante à une date donnée reste inconnue ; elle n’est pas interpolée ni remplacée par une valeur actuelle.

### Explorer l’intérieur de la Terre

- Un contrôle de profondeur révèle progressivement les couches extérieures et les structures situées dessous.
- Une coupe 3D de la Terre expose séparément les couches et permet de contrôler leur visibilité.
- Les fiches pédagogiques expliquent les structures, matériaux et phénomènes avec des visuels cohérents avec les connaissances scientifiques retenues et les données réellement disponibles.
- La résolution affichée doit suivre celle des sources. Un curseur pouvant se déplacer au mètre ne signifie pas qu’une donnée fiable existe à chaque mètre ; la couverture, la résolution, l’incertitude et les éventuelles exagérations visuelles doivent être explicites.
- Les cartes géologiques locales, les mesures de surface et les modèles de l’intérieur profond sont des types de données distincts. Aucun relief illustratif ne doit être présenté comme une mesure géologique.

### Dézoomer jusqu’au système solaire

- Depuis l’Exploration terrestre, le joueur peut dézoomer sans activer un mode séparé et rejoindre une représentation tridimensionnelle du système solaire.
- Les planètes, lunes, petits corps et ensembles d’objets disposent de fiches pédagogiques et de niveaux de détail adaptés.
- Les tailles et distances doivent être distinguées. Toute exagération de taille ou de distance destinée à la lisibilité est signalée ; les sélections restent accessibles même lorsque les tailles réelles rendent les corps difficiles à voir.
- Les positions et mouvements ne sont montrés que pour les objets et périodes couverts par les données embarquées ou installées.

## Données, sources et fonctionnement hors ligne

- Les packs Histoire, Géologie et Astronomie sont installables, actualisables et supprimables indépendamment du socle et les uns des autres. Le joueur peut reporter son choix après l’installation, puis gérer les packs dans les paramètres ; une option permet aussi de tout télécharger.
- Avant chaque téléchargement, l’application indique la taille estimée, l’espace disque nécessaire, le contenu couvert et sa période. Le découpage complémentaire par région, résolution ou sous-catalogue sera décidé après l’inventaire des jeux de données réels.
- Une fois installé, chaque ensemble fonctionne hors ligne. Aucune fonction déjà disponible ne dépend du téléchargement d’un pack ou d’un service distant.
- Chaque fait conserve une source vérifiable, une date ou période, une couverture, des unités, une licence et des limites pertinentes. Mesures documentées, estimations et valeurs calculées sont distinguées.
- Les lacunes sont présentées comme telles (`ND` ou indicateur de couverture) ; l’absence d’information ne devient pas une affirmation d’absence du phénomène.
- Les identifiants existants des pays et territoires restent stables. Les nouvelles entités et relations temporelles ne doivent pas fusionner les catégories pays, territoire et entité souveraine ni trancher silencieusement un statut contesté.

## Ordre de travail envisagé

1. Stabiliser et vérifier le fonctionnement actuel ; préserver celui-ci comme référence de comportement.
2. Définir le registre des jeux de données, leurs métadonnées, leurs formats installables et leur validation avant d’importer un grand volume de données.
3. Réaliser une tranche historique complète, de l’import sourcé à la carte datée, la fiche et la comparaison d’une entité dans le temps.
4. Ajouter une première coupe terrestre validée, puis étendre sa couverture sans prétendre à une précision uniforme.
5. Concevoir et vérifier le passage continu de l’échelle terrestre au système solaire, puis enrichir les corps et ensembles célestes par niveaux de détail.

Cet ordre est une orientation de planification, pas une autorisation d’import massif ni une obligation de commencer immédiatement. Chaque étape doit avoir un périmètre, des données disponibles, des critères de qualité et des vérifications propres avant de passer à la suivante.

## Ce qui reste à décider

La liste des sources, des périodes historiques, des contenus de fiches, des formats techniques, des tailles de packs, des moteurs de rendu et des critères de transition d’échelle sera étudiée au fil des étapes. Cette page fixe la vision et ses invariants ; elle ne prétend pas que ces fonctions ou données sont déjà présentes dans le logiciel.
