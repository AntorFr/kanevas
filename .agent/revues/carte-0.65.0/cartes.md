# Relecture de qualité — les deux cartes à l'écran (`kanevas-carte-normes-cartes`)

Zone : `frontend/src/outils/swn/galaxie/` (hors `vue-3d.ts`, `vue-3d-gl.ts`, `Vue3D.tsx`), `frontend/src/ui/commandes-carte.tsx`,
`frontend/src/ui/ligne-etat-carte.tsx`. Fichiers de la plage : `git diff --name-only v0.64.0 v0.65.0 -- <zone>`.

## Constats écartés « change le rendu » (à décider par le mandataire)

Aucun : aucune correction trouvée ne déplace un pixel.

## Constats

- **Q-cartes-1** — exports sans appelant, fichiers de la plage. Angle : code mort. Méthode : pour chaque `export` d'un fichier de la zone touché par
  la plage, recherche du mot dans `frontend/src` et `src` hors tests et hors son propre fichier. **Corrigé** (commit `d89e77b7`) pour les
  73 symboles que nul test n'importe non plus : le mot `export` est retiré (ils servent encore dans leur fichier) :
  - `Carte.tsx` : `PropsCarte`
  - `CarteSysteme.tsx` : `CroquisCarte`
  - `CommandesModes.tsx` : `InterrupteurModes` `ZoneMenu`
  - `PanneauCorps.tsx` : `COTE_APERCU`
  - `Panneaux.tsx` : `ChampSysteme` `GestesSysteme`
  - `carte-cadrage.ts` : `MARGE_CADRAGE` `VueCadree` `boiteDeHexagones`
  - `carte-geometrie.ts` : `rayonAutourEtoile` `DISTANCE_LUNE_0` `Materiaux` `RepereHeure` `CometeGeo` `AnneauOrbite` `RAYON_ETOILE_MIN` `RAYON_ETOILE_MAX` `PointDeSaut`
  - `carte-portrait.ts` : `PORTRAIT_CENTRE_Y` `PORTRAIT_X0` `PORTRAIT_X1` `PORTRAIT_SERRE` `TAILLE_CLASSE` `TAILLE_TYPE` `TAILLE_AUTRE` `CorpsPortrait` `CeinturePortrait` `EtoileCiel`
  - `carte-rochers.ts` : `DessineurRochers`
  - `carte-sprites.ts` : `COTE_FLOU` `Dessineur`
  - `chargement-blocs.ts` : `Tuile`
  - `ciel-dessin.ts` : `JetonsCiel`
  - `ciel-galaxie.ts` : `HEX` `TEINTES_ZONE` `ZoneDessin` `RouteDessin` `EtoileDessin`
  - `ciel-systeme.ts` : `QueueTracee` `CometeTracee` `CIBLE_COMETE` `PARALLAXE_FOND` `EtoileFond` `BilanFondSysteme` `GRAIN` `RepereZone` `NuageDessin`
  - `commandes-carte.tsx` : `PlacesCommandes`
  - `elements-geometrie.ts` : `MarquePlacee`
  - `etiquettes.ts` : `VueEtiquettes` `ZOOM_LUNES` `ZOOM_ZONES`
  - `geo.ts` : `TAILLE_MIN` `abregerType`
  - `illustration-formation.ts` : `Primitive` `VOILE_FORCE_DEFAUT` `LENTILLE_FORCE_DEFAUT` `LENTILLE_COULEUR_DEFAUT` `K_LENTILLE` `GRAINS_ILLUSTRATION` `NAPPES_ILLUSTRATION` `ETOILES_ILLUSTRATION` `COULEUR_GRAIN` `COULEUR_ETOILE_PARTIELLE` `COULEUR_CENTRE_ANOMALIE` `COULEUR_ETOILE_FOND` `GenrePhoto`
  - `panneau-logique.ts` : `LieuNotable` `VOISINS_MAX` `VoisinDefini`
  - `vue-retour.ts` : `VueRetour`
  - `zones-affichage.ts` : `ZoneChoix`
- **Q-cartes-2** — `geo.ts` `abregerType` : aucun appelant, aucun test, plus aucune mention dans le code. Angle : code mort. **Corrigé** (même commit) : supprimée.
- **Q-cartes-3** — exports sans appelant hors tests mais importés par un test : `entreeScene`, `BLOCS_FENETRE_MAX`, `bornesDeZone`, `boiteGrille`, `ajustement`, `zoomMinimal`, `cadrerZoneConnue`, `rayonAutourCompagne`, `K_CORPS`, `ETOILE_FACTEUR`, `PAS_LUNE`, `rayonAstre`, `ZonePlacee`, `ecartsOrbites`, `ECART_FLECHE_PX`, `PlanchesRochers`, `MARGE_BLOCS_MAX`, `tuileDe`, `UT`, `loupe`, `RAYON_MIN_ETOILE`, `RAYON_MIN_CORPS`, `RAYON_MIN_LUNE`, `rayonEcran`, `COULEUR_CLASSE`, `TUILE_FOND`, `ETOILES_FOND`, `etoilesDuFond`, `decalageFond`, `gauss`, `MARGE_ROCHER`, `tailleRoc`, `elementDessine`, `Mesureur`, `placerEtiquetteType`, `COULEUR_VOILE_NEUTRE`, `genrePhoto`, `deplacementLentille`, `DUREE_VUE_RETOUR_MS`, `cleVueRetour`, `reprendreVueRetour`, `rectDansZone`, ``. Angle : code mort. **Écarté** : un test les
  importe (je ne modifie pas un test existant) et ils portent le comportement que ce test nomme ; en retirer l'`export` casserait le test.
- **Q-cartes-4** — `ciel-dessin.ts` (réduit par la plage à `lireJetonsCiel`, 11 lignes). Angle : code mort / réemploi. **Écarté** : `lireJetonsCiel` a ses appelants
  (`Carte.tsx`, `CarteSysteme.tsx`) et le commentaire d'en-tête dit vrai ; rien de la partie supprimée ne reste référencé (`grep FondGalaxie|fond-etoile|fond-systeme|carte-noms` : aucune mention).
- **Q-cartes-5** — géométrie dupliquée entre `Carte.tsx`, `CarteSysteme.tsx`, `ciel-galaxie.ts`, `ciel-systeme.ts`, `carte-geometrie.ts`. Angle : réemploi.
  **Écarté** : `hash32`/`rng` n'existent que dans `ciel-galaxie.ts` (importés par les trois autres), `flux` de `carte-geometrie.ts` est le seul flux par graine
  de texte des zones ; l'hexagone (`geo.ts`), la portée (`portee-saut.ts`) et les rayons d'orbite (`carte-geometrie.ts`) ont une seule définition ; aucune seconde copie à fusionner.
- **Q-cartes-6** — `ciel-galaxie.ts` `FOND = '#04050c'` : couleur écrite en dur, jumelle de `--nuit-fond`. Angle : règle des couleurs. **Écarté** : c'est le fond d'un canvas qui ne
  lit pas de variable CSS, et le changer pour une lecture du style ajouterait un calcul de style à chaque image sans changer le rendu.
- **Q-cartes-7** — `carte-palette.css` déclare des couleurs en dur. Angle : règle « couleurs par `tokens.css` seulement ». **Écarté** : décision de Monsieur du 16/12 écrite en tête
  du fichier, et `ui/fondations.test.ts` (`PALETTE_CARTE`) l'autorise et vérifie qu'il ne déclare que des propriétés ; aucune autre couleur en dur dans les feuilles de la zone.
- **Q-cartes-8** — `.principal` seul en CSS. Angle : règle du `CLAUDE.md`. **Écarté** : `grep` des feuilles de la zone et de `ui/` : aucune occurrence hors `main.principal`.
- **Q-cartes-9** — doc du code (commentaires). Angle : commentaires périmés. **Écarté** : les mentions de modules supprimés par la plage (`FondGalaxie`, `fond-etoile`,
  `fond-systeme`, `carte-noms`) n'existent plus nulle part dans la zone ; `carte-allure` nomme la fonctionnalité d'origine et reste exact.
- **Q-cartes-10** — altitude : calcul de rendu dans un gestionnaire, composant faisant le travail d'un module pur. **Écarté** : le calcul de rendu est dans `ciel-*.ts`,
  `carte-geometrie.ts`, `carte-portrait.ts` ; les composants `Carte.tsx` / `CarteSysteme.tsx` ne font que les brancher (cadrage, geste, canvas). Aucun
  déplacement ne se justifiait sans risque de rendu : une extraction de 800 à 1 200 lignes déplacerait de la logique de dessin sans la prouver mieux que la planche.

## Tests ajoutés

`frontend/src/outils/swn/galaxie/carte-pures-besoin.test.ts` (10 tests). Chacun a été vérifié en cassant le code puis en restaurant (`sed` sur le module, `node --test`, 1 échec) :

| Besoin | Test | Cassé par |
|---|---|---|
| `versHex` rend l'hexagone visé, et pas de zéro négatif | `versHex` (2) | retrait de `+ 0` |
| `coteDemande` arrondit à 32, plancher, plafond | `coteDemande` | pas de 32 changé en 16 |
| `centresNuage` borne la taille et retombe sur un centre | `centresNuage` (2) | borne 0,1 retirée |
| `cleDeZone` : clé, sinon id | `cleDeZone` | clé ignorée |
| `dansPolygone` : bord compris, polygone concave | `dansPolygone` (2) | test de bord retiré |
| `centresDesRangs` : centre propre seulement si un corps tourne autour du couple | `centresDesRangs` (2) | condition forcée à faux |

## Preuve du rendu inchangé

« Avant » = \`git merge-base HEAD origin/main\` (671e3f52) construit dans un worktree jetable, « après » = la branche à \`d89e77b7\`, chacun avec \`npm ci && npm run build:wasm && npm run build\`, puis
\`planche-carte.mjs images\` (deux séries) et \`comparer --page /tmp/pl-page.md\` (page hors du dépôt).

- Premier passage : 50 vues, **toutes les vues de carte (galaxie, systèmes, 390 px) identiques au pixel près** ; 3 vues 3D hors borne (de 16 à 23 px, jusqu'à 27 niveaux pour 20 permis).
- Les trois vues 3D rejouées (deux séries) : 2 rentrent dans la tolérance ; reste \`sombre-3d-tellurique-une-lune-1280x800\` : 21 px, jusqu'à 24 niveaux.
- **Témoin** : cette même vue, rejouée sur l'« avant » contre l'« avant » (aucun code de la tâche), donne 11 px jusqu'à 28 niveaux — le bruit de SwiftShader dépasse la borne sans aucun
  changement de code. Les fichiers de la vue 3D (\`vue-3d.ts\`, \`vue-3d-gl.ts\`, \`Vue3D.tsx\`) ne sont pas touchés par la tâche et la tâche ne change de \`PanneauCorps.tsx\` que
  le mot \`export\` de deux constantes ; l'écart est donc du bruit de rendu, non un effet du changement. Code de sortie de \`comparer\` : 1 à cause de cette seule vue 3D (instable), pas d'une vue de carte.

