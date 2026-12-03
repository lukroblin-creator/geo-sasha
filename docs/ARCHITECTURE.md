# Architecture de World Atlas

**Dernière révision : 3 décembre 2026**

La structure décrite ci-dessous est celle du logiciel actuellement implémenté. La direction future d’Exploration temporelle et multi-échelle, qui doit préserver ce socle et lui ajouter des parcours, est décrite dans [`EXPLORATION-TEMPORELLE-MULTI-ECHELLE.md`](EXPLORATION-TEMPORELLE-MULTI-ECHELLE.md) ; ses choix techniques ne sont pas encore implémentés ni figés.

## Vue d’ensemble

World Atlas est une application Electron. Le processus principal est dans `src/main`, le pont sécurisé vers l’interface dans `src/preload`, et l’application React dans `src/renderer/src`.

Le point d’entrée du renderer installe quatre contextes globaux : langue, skin, raccourcis clavier et couche d’ambiance Matrix. `App.tsx` reste ensuite responsable de la composition des modes, mais ces contextes sont les sources de vérité de leurs préférences respectives.

Le renderer est organisé par domaine :

- `components/` contient les vues et les contrôles visibles : exploration, quiz, statistiques, comparateur et gestion des calques.
- `AppModeSwitcher.tsx` porte la navigation compacte commune, les commandes système et le titre de page ; dans certaines vues, sa barre reste visible et repliable, avec un menu qui gère séparément le survol et l’épinglage au clic.
- `WorldMapLoader.tsx` charge le moteur cartographique uniquement lorsqu'une vue qui contient une carte est affichée. Les contrôles de caméra et ses calculs d'orientation sont isolés dans `WorldMapCameraControls.tsx` et `worldMapCamera.ts` ; `worldMapCameraInteractions.ts` transforme les gestes de molette et modificateurs en intentions pures, `useWorldMapCameraWheel.ts` branche ces gestes sur MapLibre, `useWorldMapCameraCommands.ts` orchestre l’orbite, les réglages et le recentrage, et `worldMapCameraView.ts` prépare l’état d’une vue enregistrée restaurée. Les règles d’interprétation et d’orientation sont couvertes par `tests/map-camera.test.mts`.
- `MapCoordinateEdgeMarkers.tsx` suit les événements de mouvement et de zoom MapLibre sans recalculer la carte entière ; `worldMapCoordinateTicks.ts` choisit des pas d’échelle 1–2–5 testables pour garder des repères lisibles.
- `statisticsPeriod.ts` filtre l’historique selon les périodes locales jour/semaine/mois et reconstruit les statistiques par pays et catégorie avec les résultats détaillés enregistrés par question.
- La sélection cartographique est répartie entre `worldMapCountrySelection.ts`, `useWorldMapCountrySelection.ts` et `data/geography/countryHitTesting.ts`.
- `mapMagnifierUtils.ts` calcule le grossissement, le ralentissement du pointeur et les dimensions de la loupe ; `MapMagnifier.tsx` rend la vue cartographique agrandie partagée par les modes. `WorldMap.tsx` relie les gestes verticaux au zoom, les gestes horizontaux à la taille, traite le pincement du pavé tactile comme un zoom en caméra orbitale et utilise Pointer Lock pour garder un déplacement continu aux bords de fenêtre.
- Les masques utilisent `worldMapOpacityMasks.ts`, `worldMapMaskGeometry.ts` et `data/geography/opacityMaskLogic.ts`, tandis que `MapLayerManager.tsx` porte leur interface de pile.
- Le rendu polaire du globe est isolé dans `worldMapPolarTexture.ts`, `polarTextureBlend.ts` et `useWorldMapGlobeTexture.ts`.
- Le système de raccourcis est centralisé dans `data/keyboardShortcuts.tsx` et `data/shortcutKeys.ts`. `SettingsMenu.tsx` et `ShortcutKeyboardDialog.tsx` éditent le registre via le même fournisseur et le menu permet aussi de consulter ou effacer les raccourcis personnalisés. `ButtonShortcutEditor.tsx` permet d’attacher une combinaison à un bouton ou une case à cocher par sa signature accessible ; `data/buttonShortcutBindings.ts` calcule ces signatures et lit les associations locales, tandis que le fournisseur vérifie les conflits et déclenche les contrôles sans ajouter d’écouteur clavier aux vues. `data/shortcutPresets.ts` valide les presets JSON versionnés, enregistrés localement ou importés ; ceux-ci contiennent ensemble les raccourcis du registre et les associations des boutons et cases. Le clavier visuel affiche aussi ces raccourcis parmi les touches attribuées et dans leurs détails. `shortcutKeyboardLayout.ts` décrit le clavier visuel.
- `data/spatialKeyboardNavigation.ts` choisit le contrôle visible le plus proche dans une direction donnée ; `App.tsx` applique cette navigation spatiale aux flèches hors des champs et widgets qui en ont déjà leur propre navigation.
- `data/geography/` regroupe les entités, géométries, données physiques et règles de calques. `mapEntityIdentity.ts` complète les polygones Natural Earth par l’identité du pays issue du catalogue quand aucun lien géométrique explicite ne la fournit ; les liens de territoire par polygone gardent la priorité.
- `data/world.ts` conserve les identifiants d’entité des liens géométriques explicites ; pour les polygones Natural Earth sans lien particulier, il complète l’identité de pays depuis le catalogue hors ligne. Les identifiants territoriaux par polygone restent prioritaires afin que les entités partageant une géométrie source soient sélectionnées séparément.
- `data/sourceCatalog.ts` conserve les sources réellement utilisées par les données embarquées ; le menu Sources des paramètres les affiche hors ligne et ajoute à l’ouverture les citations individuelles des profils pays et territoires.
- `worldMapRiverLabels.ts` indexe les noms multilingues des cours d’eau et replace une ancre d’étiquette hors champ sur un point visible du cours d’eau correspondant.
- `worldMapQuizInteractions.ts` calcule le filtre de la mauvaise réponse et les images de son animation ; `useWorldMapWrongAnswerFeedback.ts` applique le fondu et le secouement aux couches MapLibre. Les règles déterministes sont couvertes dans `tests/map-interaction.test.mts`.
- `data/geography/perspectiveSelection.ts` gère la sélection temporaire, l’ajout des sélections rectangulaires, le regroupement géométrique, le facteur de déformation Mercator et la transformation de points ancrée au curseur du mode « Perspective corrigée » ; `WorldMap.tsx` reprend la sélection existante de la carte, interroge les géométries visibles dans le rectangle et orchestre le glissement et le rendu des aperçus sans modifier les géométries sources.
- `data/geography/mapMeasurement.ts` porte les calculs géodésiques, conversions d’unités, règles de sélection et insertion d’un point sur un segment ; `worldMapMeasurementData.ts` prépare les GeoJSON des lignes et points à rendre ; `MapMeasurementPanel.tsx` présente les coordonnées et mesures ; `WorldMap.tsx` connecte l’outil au pointeur et aux couches MapLibre en Exploration.
- `data/geography/marineLabels.json` fournit les géométries Natural Earth de secours hors ligne. `data/geography/ihoSeaAreas.json`, produit par `scripts/import-iho-sea-areas.py`, apporte des contours IHO Sea Areas v3 généralisés et appariés à 60 libellés existants ; les noms sans correspondance non ambiguë gardent Natural Earth. `marineRegions.ts` fusionne les entrées hémisphériques ayant le même nom localisé ; `marineLabelAnchors.ts`, appelé par `labelWorker.ts`, calcule leurs ancrages visibles ; `marineBoundaryAnimation.ts` produit le contour progressif survolé. `MapLayerControls.tsx` expose séparément les noms et le sous-calque des frontières marines ; `WorldMap.tsx` gère leur rendu MapLibre.
- `data/geography/timeZones.json` embarque les polygones Natural Earth 10m des fuseaux horaires. `mapReferenceLayers.ts` recoupe les zones avec la fenêtre visible et place une ancre UTC dans chaque fragment visible, trois grilles de méridiens/parallèles choisies selon le zoom et les lignes remarquables ; `ExplorationView.tsx` enregistre dans chaque vue l’état des limites, des valeurs UTC, des coordonnées et des parallèles. `WorldMap.tsx` rend les valeurs UTC comme un sous-calque facultatif et place les noms des parallèles le long des lignes pour qu’ils suivent la portion visible. Les limites de fuseaux et les lignes de référence sont insérées après les remplissages pays/territoires ; les étiquettes de fuseaux et de coordonnées passent aussi par le filtre de visibilité du globe.
- `data/geography/physical/waterFeatureFacts.ts` associe les mesures documentées aux mers, océans et grands fleuves ; `ihoMarineStatistics.json` contient les statistiques marines 2010, régénérées par `scripts/import-iho-marine-statistics.py` depuis le DBF IHO fourni ; les correspondances ambiguës restent exclues et les zones non couvertes gardent leur source antérieure ou leur estimation géométrique. `freshwaterFishByBasin.json`, extrait local du jeu mondial CC BY 4.0, donne des exemples de poissons par bassin pour les libellés fluviaux correspondants ; `scripts/import-freshwater-fish.py` le régénère depuis le classeur source téléchargé. `usgsRiverCenterlines.json` contient les 78 lignes centrales USGS et `usgsRiverCenterlines.ts` associe leurs noms et longueurs `Length_km` aux libellés sans ambiguïté ; `scripts/import-usgs-river-centerlines.py` régénère cet extrait depuis le Shapefile source CC0. Les lignes USGS remplacent les tracés de même nom à partir du zoom 5. `components/WaterFeatureDetails.tsx` présente les aperçus flottants et la fiche modale détaillée des mers et fleuves ; `WorldMap.tsx` conserve l’état de la fiche et relie ses coordonnées à la carte.
- `data/geography/explorationViews.ts` place la vue système « Global » devant les vues personnelles sans modifier leur stockage.
- `data/geography/countryComparatorTextQuery.ts` analyse et complète les requêtes textuelles du comparateur ; `data/geography/countryComparatorSorting.ts` applique le tri stable des résultats, avec les valeurs absentes en fin de liste ; `data/geography/languageNames.ts` fournit des noms localisés de repli pour les codes ISO 639-3 non reconnus par `Intl.DisplayNames` ; `ComparatorCategoryOrderEditor.tsx` recherche et réordonne les catégories sans allonger le menu de tri ; `CountryComparatorView.tsx` traduit les expressions et orchestre l’affichage du comparateur.
- `data/quiz/` regroupe les questions, les réponses, les presets, les sessions et les statistiques de quiz. `territoryQuiz.ts` construit le pool territorial depuis le registre géographique et ses géométries locales, filtre les formats compatibles et compare les cibles cartographiques par identité d’entité ; `countryContinents.ts` attribue ces cibles à leur région selon leur emplacement.
- `components/SimpleQuizSetup.tsx` présente le parcours Simple sans remplacer l’écran de configuration Curieux ; `data/quiz/simpleQuiz.ts` prépare les pools classés par superficie et les choix de réponse. `App.tsx` orchestre ces réglages et les rétablit après une partie Simple ; les ajouts cartographiques et de panneau ne s’activent qu’avec les propriétés de cette expérience. `WorldMap.tsx` colore les territoires et zones marines proposés lorsque le panneau Simple les révèle.
- `quizHistory.ts` conserve les réglages propres aux parties Simple terminées. `simpleQuizStatistics.ts` filtre ces entrées et calcule le résumé utilisé par l’onglet dédié de `StatisticsView.tsx`, sans les mélanger à l’évolution par preset.
- `components/QuizScoreHighlight.tsx` présente le score final de façon cohérente dans les écrans de fin de partie des différents modes.
- `data/quiz/simpleMarineQuiz.ts` prépare les étendues marines pour Simple, classe leurs superficies et identifie la zone réellement cliquée ; `SimpleMarineQuizView.tsx` gère cette session dédiée. `WorldMap.tsx` réutilise ses géométries hors ligne et n’intercepte les clics de zones marines que lorsque ce quiz est actif.
- `quizHistory.ts` conserve aussi les sommes et nombres d’échantillons de précision des clics faits frontières masquées ; `StatisticsView.tsx` en dérive la moyenne globale « Sans frontières ». Les anciens historiques restent valides sans ce champ facultatif.
- `data/quiz/quizRewards.ts` calcule les accomplissements depuis l’historique et expose les niveaux matériaux et leurs couleurs. `data/quiz/antimatterChallenge.ts` conserve séparément les parcours visités et contrôles découverts/utilisés, puis combine cette activité avec les modes de quiz et les identifiants pays de l’historique pour calculer l’unique défi Antimatière. `QuizRewardsPanel.tsx` présente les matériaux dans les statistiques, tandis que `QuizAchievementCelebration.tsx` affiche les prochaines étapes et célèbre les nouveaux déblocages.
- `data/quiz/regionalStatistics.ts` filtre les statistiques pays et attribue les sessions aux continents uniquement lorsque l’historique contient des réponses ou une configuration suffisamment précise.
- `data/quiz/quizTiming.ts` porte les réglages, calculs de durée, création du bilan temporel et clés stables de comparaison ; `quizPresetValidation.ts` valide les presets sans dépendre de leur interface de stockage.
- `workers/` contient le travail déporté, notamment celui des étiquettes cartographiques.
- `assets/map-layers/` contient les textures hors ligne de la carte.

## Sécurité et distribution

La fenêtre Electron active explicitement l'isolation de contexte et le bac à sable, et désactive l'intégration Node dans le renderer. Le preload n'expose que la lecture des versions utilisées dans l'écran de diagnostic et l'IPC nécessaire aux textures locales. Les liens externes sont limités à HTTPS.

La compilation de l'application ne constitue pas encore une préparation complète à la distribution macOS : la notarisation est désactivée dans `electron-builder.yml` et dépendra des certificats et identifiants de signature du propriétaire du projet.

## Circulation de l’état

`App.tsx` orchestre les modes de l’application et conserve encore une grande partie de l’état partagé : quiz actif, sélection cartographique, presets, progression, historique et affichage des vues. Il transmet cet état aux composants par propriétés et reçoit les actions par callbacks.

`KeyboardShortcutProvider` conserve les associations clavier, résout les conflits par contexte et distribue les gestionnaires enregistrés par identifiant d’action. Le registre `keyboardShortcutActions` alimente automatiquement le menu de raccourcis et le clavier visuel ; tout raccourci configurable doit y être déclaré puis relié au fournisseur, y compris les actions maintenues qui ont un déclenchement et une libération. L’action de sélection de points par Option peut partager cette touche avec le parcours des petits territoires : elles sont mutuellement exclusives au runtime, l’action de mesure étant prioritaire seulement quand la règle est active. Les composants ne doivent pas écouter globalement les mêmes touches en parallèle, sauf pour un comportement volontairement standard et protégé, comme l’avancement par Entrée lorsqu’aucun champ ni raccourci actif ne la consomme.

`WorldMap.tsx` est encore le moteur d'interaction cartographique côté interface. Il relie MapLibre aux données géographiques, aux calques visuels, aux masques, à la caméra, à la sélection de territoires et aux interactions propres aux quiz. Les règles de sélection et de hitzone, de masques, et les calculs mathématiques de caméra sont extraits dans des modules dédiés et testables. Les composants de vue consomment ces fonctions et affichent les contrôles associés. En Quiz monde, l’orchestration transmet les identifiants des entités appartenant au pool de la partie ; l’option territoriale n’élargit donc pas la sélection aux autres objets ni aux seules correspondances d’identifiant source. Les points d’aide des microentités résolvent leur identité vers leur polygone local embarqué.

Le modèle d’ordre et d’opacité des calques est défini dans `data/geography/mapLayerManager.ts`. Le panneau de gestion se trouve dans `components/MapLayerManager.tsx`, tandis que leur rendu effectif est coordonné par `WorldMap.tsx`. Ces trois endroits doivent rester cohérents.

`ExplorationView.tsx` orchestre les calques, masques et vues enregistrées. Une vue sérialise également la caméra, la projection, les comparaisons et la sélection courante. `WorldMap.tsx` fournit l’état de caméra et reçoit une demande de restauration ; le stockage ne doit donc pas être déplacé dans la carte sans redéfinir cette interface.

L’outil de mesure de l’Exploration conserve ses points uniquement pendant la durée de vie de la vue. Les coordonnées restent dans le domaine géographique ; les longueurs utilisent des arcs de grand cercle et les aires une formule sphérique. `worldMapMeasurementData.ts` prépare les géométries GeoJSON à partir de ces coordonnées et coupe les lignes au passage de l’antiméridien. `WorldMap.tsx` projette les points pour les interactions et relie ces données aux couches MapLibre.

La vue système « Global » est construite dans `ExplorationView.tsx` à partir des réglages cartographiques par défaut et reste séparée des vues personnelles persistées. `MapFlagOverlay.tsx` masque les drapeaux pendant le déplacement, puis projette uniquement la résolution de territoires active avec les mêmes seuils de fondu que la carte ; aucune géométrie mondiale de secours n’est superposée. Les notifications de chargement d’images sont regroupées pour éviter de recalculer l’ensemble des couches SVG à chaque événement rapproché.

Pour les quiz, `data/quiz/` fournit les données et la logique de session. `QuizPanels.tsx` orchestre la saisie des réponses ; `CountryQuizGroupedAnswerField.tsx` isole les champs à réponses multiples ; `useGroupedQuizAnswers.ts` gère leur état, leurs actions et la progression des réponses ; `CountryQuizSimpleTextAnswers.tsx` isole les réponses textuelles simples et leurs suggestions ; `CountryQuizMapAnswerField.tsx` affiche les réponses cartographiques simples ou groupées et leur indice de proximité ; `CountryQuizFlagAnswerField.tsx` regroupe le choix d’un drapeau et ses filtres dans le champ de réponse ; `QuizReview.tsx` isole la révision et la sélection d’un pays depuis l’historique. `App.tsx` relie ces réponses à la carte, aux scores, aux statistiques et à l’historique ; il enchaîne automatiquement les questions dont la réponse cartographique est complète et garde le dernier résultat visible pendant l’affichage des prochains indices sur la carte.

`App.tsx` démarre et arrête les horloges des parties, transmet le temps aux modes spéciaux, et associe chaque résultat à un instantané de configuration. `useQuizSession.ts` applique les expirations au quiz classique ; les vues Estimation et Dessine les frontières traitent leurs propres résultats d’expiration. `StatisticsView.tsx` compare les durées par clé stable de configuration et exclut les parties expirées ou incomplètes du classement.

`StatisticsView.tsx` transmet l’historique conservé au calcul pur de `quizRewards.ts`. `QuizAchievementCelebration.tsx` présente une progression à la fois près du titre de Quizz monde, permet de faire défiler les succès proches et affiche leurs conditions au survol ; un nouveau déblocage prend cette place avec une animation de quatre secondes. L’activité d’interface d’Antimatière est stockée séparément de l’historique dans `antimatterChallenge.ts` ; les calculs des autres succès restent dérivés de l’historique de quiz. Les anciennes lignes sans métadonnées de quiz restent lisibles et contribuent uniquement aux règles qu’elles permettent de vérifier.

Les quiz de montagnes, fleuves et mers/océans sont définis par `data/quiz/geographicFeatureQuiz.ts`, puis orchestrés par `GeographicFeatureQuizView.tsx`. Le module construit des questions hors ligne, filtre par région et niveau, et partage la même règle de tolérance orthographique que le quiz des capitales via `quizAnswerMatching.ts`. Les clics de réponse réutilisent les repères physiques ou marins de `WorldMap.tsx`.

## Persistance locale

La persistance passe actuellement par `localStorage`, avec des clés versionnées :

Le processus Electron fixe le dossier `userData` à `appData/world-atlas`, l’emplacement utilisé avant le changement du nom produit affiché. `src/main/userDataPath.ts` porte cette identité stable, couverte par `tests/user-data-path.test.mts` ; elle ne doit pas être dérivée du nom de présentation afin que les profils, l’historique et les préférences restent accessibles après les mises à jour.

- langue et skin dans leurs providers ;
- raccourcis dans `data/keyboardShortcuts.tsx` ;
- presets et preset par défaut dans `data/quiz/presets.ts` ;
- progression dans `data/quiz/progress.ts`, avec migration des anciennes versions ;
- historique dans `data/quiz/quizHistory.ts` ;
- copie en mémoire de l’historique de quiz de la session courante, utilisée si `localStorage` est indisponible ;
- accomplissements calculés à la demande depuis les 500 entrées d’historique conservées ;
- réglages temporels optionnels dans les presets et durée/configuration temporelles optionnelles dans l’historique de partie ; les enregistrements antérieurs restent valides sans migration destructive ;
- statistiques de quiz pays dans `data/quiz/countryQuizStats.ts` ;
- activité des parcours, menus et contrôles du défi Antimatière dans `data/quiz/antimatterChallenge.ts` ;
- vues enregistrées dans `ExplorationView.tsx` ;
- préférence de disposition du clavier visuel dans `ShortcutKeyboardDialog.tsx`.

Une évolution de schéma doit conserver la lecture des données antérieures lorsque cela est pertinent. L’échec du stockage reste non bloquant : la session courante continue à fonctionner.

## Zones sensibles

- `App.tsx` concentre l’orchestration de plusieurs modes et domaines.
- `WorldMap.tsx` concentre beaucoup de comportements cartographiques indépendants.
- `MapLayerManager.tsx` porte à la fois l’interface de piles et les interactions de déplacement des calques et masques.
- `QuizPanels.tsx` rassemble plusieurs formats de quiz et les réponses simples ou multiples.
- `ExplorationView.tsx` concentre l’état des calques, des masques, des vues enregistrées et de la fiche ; toute extraction doit préserver la restauration d’une vue complète.
- `SettingsMenu.tsx` combine préférences générales, registre consultable des sources, capture de raccourcis, conflits et ouverture du clavier visuel.
- Les textures de globe peuvent être recréées lors d’un changement de masque ou de projection. L’ordre d’ajout des sources et couches MapLibre est sensible et doit être vérifié en plan comme en globe.
- La distribution macOS doit encore être configurée et vérifiée avec la signature et la notarisation avant publication.
- `assets/map-layers/` contient des images volumineuses nécessaires au fonctionnement cartographique hors ligne. Leur taille disque ne mesure pas, à elle seule, la vitesse de rendu.

## Découpage progressif conseillé

1. Garder dans `App.tsx` la composition des vues et déplacer les règles métier dans des modules dédiés.
2. Continuer à extraire de `WorldMap.tsx` les comportements par responsabilité. Les hitzones, la sélection et les masques sont déjà isolés ; poursuivre ensuite avec les effets et commandes de caméra, puis les interactions de quiz. Conserver une interface explicite entre ces modules et MapLibre.
3. Séparer dans `QuizPanels.tsx` les réponses simples, les groupes de réponses et les filtres de drapeaux, sans modifier leurs règles fonctionnelles.
4. Extraire de `ExplorationView.tsx` la sérialisation des vues et la coordination des calques lorsque cette logique dispose de tests dédiés.
5. Ajouter des contrôles automatisés pour les transitions d’état sensibles, puis mesurer les performances réelles de la carte avant d’optimiser son rendu, selon le [protocole reproductible de performances](PROTOCOLE-PERFORMANCES.md).

Chaque extraction doit rester petite et préserver les interfaces existantes tant que le comportement n’est pas couvert par des vérifications ciblées.

## Vérification locale

Lancer `npm run verify` avant de valider une modification. Cette commande vérifie les types des processus Node et de l'interface, vérifie les types des tests, exécute les tests, contrôle le format des fichiers maintenus, puis applique ESLint à tout le dépôt. Le workflow GitHub Actions exécute aussi `verify` et une compilation de production sur les changements poussés et les demandes de fusion.

`npm run coverage` mesure séparément la couverture globale avec `c8`. Contrairement au rapport natif de Node limité aux modules chargés, cette commande inclut tous les fichiers TypeScript et React du renderer et compte les fichiers non exécutés à zéro. Elle produit un résumé dans le terminal ainsi qu’un rapport HTML local dans `coverage/index.html`. Le workflow GitHub l’exécute pour rendre l’évolution visible, sans seuil bloquant tant que la base globale reste faible.

`npm run lint:map` reste disponible pour vérifier rapidement les règles de hitzone, les masques et leur hook sans lancer toute la suite.

- `tests/quiz.test.mts` couvre les règles de quiz, la progression, les expirations de session, les clés de configuration, les réglages temporels des presets et la lecture des historiques anciens.
- `tests/user-data-path.test.mts` vérifie que le dossier local des profils ne dépend pas du nom d’affichage de l’application.
- `tests/quiz-rewards.test.mts` couvre les seuils d’accomplissement, les points partiels, les séries, les entrées historiques incomplètes, les expirations, les records par configuration et les récompenses chronométrées.
- `tests/regional-statistics.test.mts` couvre la portée pays par continent et l’attribution prudente des sessions des modes spéciaux.
- `tests/data-integrity.test.mts` vérifie les liens entre catalogues, profils, territoires et les principales contraintes structurelles des données. Il ne remplace pas une vérification documentaire des faits.
- `tests/map-interaction.test.mts` couvre les règles déterministes de hitzone, de présélection clavier et de transparence des masques.
- `tests/map-measurement.test.mts` vérifie les calculs et la préparation des géométries de l’outil Règle ; `tests/map-physical-labels.test.mts` couvre le placement des étiquettes de cours d’eau hors écran.
- `tests/map-camera.test.mts` couvre les conversions d'orientation et les rotations composées de la caméra.
- `tests/quiz-timing-history.test.mts` vérifie la création du bilan de chrono et de minuteur enregistré dans l’historique.
- `tests/keyboard-shortcuts.test.mts` couvre les dispositions de clavier, notamment Option sur les claviers Mac français et américains, ainsi que les modificateurs utilisés seuls.

Quand un comportement cartographique change, ajouter ou ajuster d’abord un cas déterministe dans la suite de carte. La validation visuelle dans l’application reste nécessaire pour les gestes et le rendu MapLibre.

## État du travail en cours

Le dépôt peut contenir un lot important de fichiers modifiés et non suivis entre deux commits. Cet état n’est pas un défaut à corriger automatiquement. Au début de chaque discussion, utiliser `git status --short`, `git diff --stat` et les différences ciblées pour distinguer le dernier commit du travail courant. Ne jamais retirer un nouveau module simplement parce qu’il n’apparaît pas encore dans l’historique Git.
