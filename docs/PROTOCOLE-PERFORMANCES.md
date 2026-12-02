# Protocole reproductible de mesure des performances

**Dernière révision : 30 novembre 2026**

Ce protocole sert à comparer les performances de World Atlas avant et après une optimisation, puis à préparer la version finale visée au **5 février 2027**. Il couvre la fluidité de la carte, le délai de réponse, la mémoire, les chargements et le coût de plusieurs couches actives. Il ne fixe pas de seuil arbitraire avant qu’une première mesure de référence existe.

## 1. Règle de comparaison

Une comparaison n’est valide que si elle utilise la même machine, la même version de macOS, la même résolution et fréquence d’écran, la même version de l’application, les mêmes données et le même scénario. Consigner toute différence. Comparer les résultats bruts ainsi que la médiane et le 95e percentile ; ne pas conclure depuis une seule mesure.

Le profil de référence est l’application de production construite localement. Mesurer la mémoire et les chargements sans DevTools ouverts ; la capture vidéo n’est activée que pour la série de latence, avec la même méthode et le même réglage sur toutes les versions comparées. Le FPS nécessite le compteur « FPS meter » du panneau Rendering de Chromium : cette mesure est profilée et peut ajouter une charge. L’utiliser de la même façon sur chaque version, la conserver séparément des mesures sans DevTools, et ne pas la présenter comme une mesure non instrumentée.

## 2. Conditions à consigner

Au début de chaque campagne, noter :

- modèle de Mac, puce, mémoire installée et espace disque libre ;
- version exacte de macOS, résolution et fréquence de rafraîchissement de l’écran ;
- branche et commit Git, version affichée par l’application, date et heure ;
- mode de lancement (application empaquetée ou `npm run dev`) et état de l’alimentation ;
- état du réseau ; les mesures principales sont réalisées réseau désactivé afin de représenter le fonctionnement hors ligne ;
- réglage de skin, langue, projection, zoom, région visible, densité des couches et taille de fenêtre ;
- outils actifs pendant la mesure, conditions de cache (démarrage froid ou chaud), et toute application notable en arrière-plan.

Effectuer les mesures principales sur la version empaquetée. Le mode développement est utile pour profiler et diagnostiquer, mais ses résultats ne doivent pas être mélangés à ceux de production.

## 3. Scénarios de référence

Utiliser les mêmes scénarios pour la référence initiale et chaque comparaison ultérieure :

| ID  | Vue et action                                                                                                             | Durée / répétitions                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| P1  | Carte mondiale en plan, couches de base seulement ; panoramique régulier puis zoom avant/arrière                          | 60 s, 3 répétitions                                        |
| P2  | France et Alpes à fort niveau de détail ; panoramique et zoom continu                                                     | 60 s, 3 répétitions                                        |
| P3  | Globe 3D ; rotation continue, passage des pôles et zoom                                                                   | 60 s, 3 répétitions                                        |
| P4  | Carte mondiale avec toutes les couches disponibles activées et densités au maximum ; panoramique et zoom                  | 60 s, 3 répétitions                                        |
| P5  | Quiz cartographique ; sélectionner des territoires, afficher le retour correct/incorrect et passer à la question suivante | 20 interactions par répétition, 3 répétitions              |
| P6  | Démarrage de l’application, ouverture de l’Exploration, puis activation successive des couches                            | 5 démarrages froids et 5 chauds ; 3 activations par couche |
| P7  | Exploration laissée ouverte avec toutes les couches activées                                                              | relever au repos, après 5 min, puis après 15 min           |

Pour P4, noter précisément les couches, sous-couches, densités, opacités et masques actifs. Le panier actuel inclut notamment frontières, noms des pays, libellés et contours marins, fleuves, chaînes et sommets, drapeaux et ressources, en plus de la texture, de la topographie et des territoires. Si une couche n’est pas disponible dans la version mesurée, le noter plutôt que de simuler son activation.

Le trajet de caméra doit être reproductible : partir de la vue « Global », garder la fenêtre à la même taille et utiliser un parcours noté (départ, direction, zoom final et durée). Éviter les clics aléatoires et les déplacements non comparables.

## 4. Mesures et méthode

### Images par seconde et régularité des images

Pour chaque scénario animé, relever les FPS moyens, la médiane, le 95e percentile et le nombre ou pourcentage d’images dépassant le budget d’une image à la fréquence de l’écran (par exemple 16,7 ms à 60 Hz). La moyenne seule masque les saccades.

Mesure : dans Chromium DevTools, ouvrir **More tools → Rendering**, activer **Frame Rendering Stats / FPS meter**, puis exécuter le trajet de 60 secondes. Relever les FPS affichés ainsi que les chutes soutenues et saccades visibles. Faire une capture pour chaque répétition. Noter que cet indicateur est une lecture profilée, pas un enregistrement image par image ; garder DevTools, la fenêtre et le trajet identiques entre les versions. Pour diagnostiquer une anomalie, enregistrer en plus une trace Performance dans une autre répétition, car la trace ajoute encore de la charge.

En cas de saccades, enregistrer une trace de performance Chromium dans une session de diagnostic séparée. Repérer le coût du thread principal, du rendu/compositing et les tâches longues pendant le même trajet ; conserver la trace avec le relevé.

### Délai de réaction

Mesurer le temps entre l’action physique et le premier retour visuel correspondant : clic sur un territoire, apparition de la présélection, résultat de quiz, animation de mauvaise réponse ou changement d’état d’une couche. Filmer l’écran à fréquence fixe (idéalement 120 images/s ou plus), garder la fréquence identique pendant toute la comparaison, puis compter les images entre l’action et le premier changement visible. Convertir en millisecondes avec `images écoulées ÷ fréquence d’enregistrement × 1000`.

Faire 20 mesures par type d’interaction et par scénario, réparties sur les trois répétitions. Reporter médiane, 95e percentile et maximum. La latence de la capture vidéo limite la précision : indiquer sa fréquence et ne pas donner une précision supérieure à une image enregistrée.

### Mémoire

Dans Moniteur d’activité, relever l’empreinte mémoire de tous les processus de l’application (processus principal Electron, renderer, GPU et utilitaires), et non du seul renderer. Rapporter séparément : après lancement au repos, après chaque scénario, puis après 5 et 15 minutes avec les couches maximales actives. Noter également la pression mémoire du système. Ne pas additionner des valeurs déjà incluses dans un total de processus parent.

### Temps de chargement

Mesurer avec un chronomètre ou une vidéo à fréquence fixe, depuis l’action de lancement ou d’ouverture jusqu’au premier affichage stable et interactif. Définir les repères visuels avant de chronométrer :

- **Démarrage froid** : application complètement quittée ; premier affichage de la fenêtre, puis carte de base stable et interactive.
- **Démarrage chaud** : relancer après fermeture normale sans redémarrer le Mac ; mêmes repères.
- **Ouverture de l’Exploration** : clic sur Exploration jusqu’à ce que la carte accepte le panoramique et le zoom.
- **Activation d’une couche** : action sur son contrôle jusqu’à l’affichage stabilisé de son contenu.

Répéter chaque cas cinq fois et reporter médiane, 95e percentile et maximum. Ne pas vider les caches système entre les démarrages froids : décrire précisément comment l’application a été quittée et garder la même convention pour toutes les versions.

### Effet du nombre de couches

À partir de la même vue mondiale, mesurer successivement : couches de base seules ; couches de base plus chaque couche thématique séparément ; couches thématiques par groupes ; toutes les couches disponibles avec leurs densités maximales. Pour chaque palier, attendre 10 secondes après stabilisation, exécuter P1 pendant 60 secondes et relever FPS, latence, mémoire et temps de stabilisation après activation.

Cette série distingue le coût propre d’une couche de l’effet combiné de plusieurs couches. Réinitialiser la vue et le niveau de densité avant chaque série ; conserver le même ordre d’activation et le même ordre d’affichage des calques.

## 5. Déroulement d’une campagne

1. Construire la version à comparer, relever son commit et vérifier que l’application démarre.
2. Fermer les applications non nécessaires, brancher ou débrancher le Mac selon la condition de référence consignée, puis laisser le système se stabiliser.
3. Exécuter un passage d’échauffement non comptabilisé de chaque scénario.
4. Réaliser les répétitions prévues dans l’ordre P1 à P7 ; conserver les réglages et parcours identiques.
5. Reporter les résultats immédiatement dans le tableau ci-dessous. Joindre les traces de diagnostic ou vidéos si elles expliquent un résultat.
6. Après une optimisation, rejouer les mêmes scénarios sur la même machine et avec les mêmes outils. Une amélioration doit être visible dans les mesures répétées et ne pas dégrader les autres métriques ou interactions.

## 6. Feuille de résultats

Créer une copie de ce tableau par version mesurée. Indiquer `ND` lorsqu’une mesure n’a pas été faite.

| Version / commit   | Scénario | Couches / densités         | FPS médian / p95 | Images lentes (%) | Réaction médiane / p95 / max (ms) | RAM au début / fin (Mo) | Chargement médian / p95 (s) | Notes / artefacts |
| ------------------ | -------- | -------------------------- | ---------------- | ----------------- | --------------------------------- | ----------------------- | --------------------------- | ----------------- |
| Référence initiale | P1       | Base                       | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |
| Référence initiale | P2       | Base + détails visibles    | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |
| Référence initiale | P3       | Base, globe                | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |
| Référence initiale | P4       | Toutes, densités maximales | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |
| Référence initiale | P5       | Quiz cartographique        | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |
| Référence initiale | P6       | Chargements                | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |
| Référence initiale | P7       | Toutes, densités maximales | ND               | ND                | ND                                | ND                      | ND                          | À mesurer         |

## 7. Optimisation pour la version du 5 février 2027

La première campagne établit le point de départ ; elle ne constitue pas un seuil de qualité. Toute optimisation décidée à partir d’elle doit être vérifiée par une nouvelle campagne comparable. Avant la livraison du 5 février 2027, rejouer au minimum P1 à P7 sur la version candidate empaquetée, vérifier le jeu avec les couches usuelles et maximales, puis conserver le relevé avec le commit évalué. Prioriser les défauts répétés de fluidité, de délai de réponse, de croissance mémoire ou de chargement ; ne pas échanger la précision, les interactions ou le fonctionnement hors ligne contre un gain isolé de FPS.

## 8. Repère statique du build empaqueté

Ce relevé caractérise le paquet produit pour préparer la première campagne. Il complète les scénarios P1 à P7, mais ne constitue pas une mesure de fluidité, de mémoire en fonctionnement ou de temps de chargement.

| Date       | Application / commit                                          | Machine et système                             | Paquet                      |
| ---------- | ------------------------------------------------------------- | ---------------------------------------------- | --------------------------- |
| 2026-12-01 | World Atlas 2.1.0, `ef2f8b5` + modifications locales en cours | MacBook Pro M3 Max, 36 Go, macOS 26.6.2, arm64 | Electron 44.10.2, non signé |

| Mesure statique                  | Taille                    | Méthode / notes                                             |
| -------------------------------- | ------------------------- | ----------------------------------------------------------- |
| Répertoire `out/renderer/assets` | 84 784 Kio (≈ 82,8 Mio)   | Build de production, fichiers avant empaquetage             |
| Application `.app` empaquetée    | 677 408 Kio (≈ 661,5 Mio) | Paquet arm64 créé dans `/tmp`, signature macOS indisponible |
| Texture nuages                   | 21,0 Mo                   | `earth-clouds-mercator`                                     |
| Bundle principal du renderer     | 19,6 Mo                   | `index-*.js`                                                |
| Bundle de la carte               | 16,5 Mo                   | `WorldMap-*.js`                                             |
| Texture topographique            | 10,9 Mo                   | `earth-topography-mercator`                                 |
| Texture terrestre jour           | 8,2 Mo                    | `earth-day-mercator`                                        |
| Texture terrestre nuit           | 4,4 Mo                    | `earth-night-mercator`                                      |

Le lancement fonctionnel du paquet a été vérifié sur cette machine. Les valeurs dynamiques P1 à P7 restent `ND` : les parcours chronométrés et leurs répétitions n’ont pas encore été mesurés. La résolution et la fréquence de l’écran n’ont pas été consignées pour ce repère ; elles devront l’être avant la première comparaison instrumentée.
