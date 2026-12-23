# Relevé de la doc (`kanevas-carte-normes-doc`)

Zone : `docs/systemes/carte-spatiale.md` et `docs/systemes/carte-spatiale/`, `ARCHITECTURE.md`, `README.md`, `docs/charte.md`, les ADR de la plage et ceux que ces pages citent.
Une ligne `D-n` par passage corrigé : page — ce qui était dit — ce qui est vrai — preuve dans le code.

## Commande de vérification

Les identifiants (constantes, fonctions, fichiers) cités entre accents graves par les pages et les ADR, comparés au code de la branche, et ceux que la plage a supprimés
(présents au tag `v0.64.0`, absents de la branche) cherchés dans les pages :

```
# identifiants du code à v0.64.0 absents de la branche, cités par la doc
git ls-tree -r --name-only v0.64.0 -- frontend/src src rust scripts | grep -E '\.(ts|tsx|rs|mjs|css)$' | grep -v '\.test\.ts$' \
  | while read f; do git show v0.64.0:"$f"; done | grep -oE '[A-Za-z_][A-Za-z0-9_]{5,}' | sort -u > /tmp/avant.txt
git ls-files frontend/src src rust scripts | grep -E '\.(ts|tsx|rs|mjs|css)$' | grep -v '\.test\.ts$' | xargs cat | grep -oE '[A-Za-z_][A-Za-z0-9_]{5,}' | sort -u > /tmp/apres.txt
cat docs/systemes/carte-spatiale.md docs/systemes/carte-spatiale/*.md ARCHITECTURE.md README.md docs/charte.md docs/adr/*.md | grep -oE '[A-Za-z_][A-Za-z0-9_]{5,}' | sort -u > /tmp/doc.txt
comm -23 /tmp/avant.txt /tmp/apres.txt | comm -12 - /tmp/doc.txt
# chemins cités
cat docs/systemes/carte-spatiale.md docs/systemes/carte-spatiale/*.md ARCHITECTURE.md README.md docs/charte.md docs/adr/*.md \
  | grep -oE '(frontend|src|rust|scripts)/[A-Za-z0-9_./-]+\.(ts|tsx|rs|mjs|css|sql)' | sort -u | while read p; do [ -e "$p" ] || echo "MANQUE $p"; done
```

Avant la correction : 78 identifiants supprimés cités (dont une cinquantaine de constantes et fonctions) ; après : ne restent que des mots anglais courants, `rendu_indisponible`
(dans AD-liens-4, remplacé, voir D-19) et les clés du format d'import d'Éneria (`force_atmo`, `couleur_anneaux`, `crepuscule`…, jamais du code) ; les chemins cités qui manquent sont
`scripts/x.mjs`, `scripts/y.mjs` (exemples), `scripts/socle.mjs`, `scripts/fixtures-generation.mjs`, `src/e2e/harnais-sans-delai.test.ts` (hors zone, autres systèmes) et `src/ui/canevas-*.tsx`
(écrit sans le préfixe `frontend/`).

## Passages corrigés

| N° | Page | Ce qui était dit | Ce qui est vrai | Preuve |
|---|---|---|---|---|
| D-1 | `carte-spatiale/rendu.md`, « Background of the galaxy » | constantes de `fond-etoile.ts` (`TUILE_POUSSIERE_PX`, `GRAINS_PAR_TUILE`, `SEUIL_POUSSIERE_K` 0,15, `RAYON_HEX_PX` 28, `TEINTES_REGION`, `TEINTE_DE_ZONE`…), grains seulement au-dessus de `k` 0,15 | classe `Ciel` de `ciel-galaxie.ts` : `TUILE` 700, `GT` 3 200, 80 grains toujours dessinés (côté `max(1,6; 1,1/k)`), 3 voiles de détail (1/2/3 selon `k` 0,15 / 0,3), 3 grandes régions (rayon 900–2 000, opacité 0,10–0,18, ×1,3 chaud), 8 teintes `VOILES`, 6 `TEINTES_ZONE` de 4 teintes, `HEX` 64 | `ciel-galaxie.ts` : `TUILE`, `GT`, `Ciel.dessiner`, `tuile`, `tuileGrande`, `TEINTES_ZONE`, `VOILES` ; `Carte.tsx` : `new Ciel(hash32('galaxie-' + id), …)` |
| D-2 | `carte-spatiale/rendu.md`, B-117 et critères « Given the galaxy of a neutral fixture » | « eight tints » ; « under 0,15 only the veils remain » | huit teintes ; sous 0,15 reste un voile de détail par tuile **et** la poussière | `ciel-galaxie.ts` : `nb = k < 0.15 ? 1 …`, la poussière n'a pas de seuil |
| D-3 | `carte-spatiale/rendu-ciel.md`, « The sky of a system » (starfield, belt, cloud, hours, states, criteria) | ciel propre à chaque système (240 étoiles par tuile de 512 px, un tiers teinté), ceinture de 800 à 4 000 grains jamais vide, nuage gaz neutre sans `brume`, repères d'heure de longueurs 8/14 px, `GRAINS_CEINTURE_MAX`, `OPACITE_VOILE` | une tuile de 1 024 px à 900 étoiles (`rng(7)`), la même pour tous les systèmes, suivant le déplacement à 0,15 ; voile = dégradé radial à 0,14 ; ceinture = `rochersDeCeinture` (aucun plafond, aucune avec `rochers` 0) ; nuage = gaz seulement avec `brume`, poussière et pierres ; repères `reperesReference` (`T+0,55` à `T+0,68`, tous égaux, écartés des sorties à 0,45 h) | `ciel-systeme.ts` : `TUILE_FOND`, `ETOILES_FOND`, `PARALLAXE_FOND`, `dessinerFondSysteme`, `rochersDeCeinture`, `nuageDe` ; `carte-geometrie.ts` : `reperesReference` ; `CarteSysteme.tsx` : filtre `ecartHeures < 0.45`, attributs `data-*` |
| D-4 | `carte-spatiale/rendu-ciel.md`, preuves du ciel et des comètes | `etoilesDeTuile`, `grainsDeCeinture`, `gazDeNuage`, `asteroidesDeNuage`, `reperesDHeure`, `queueDeComete` | `etoilesDuFond`, `rochersDeCeinture`, `nuageDe`, `reperesReference`, `traceComete`, `echelleComete` ; tests `ciel-systeme.test.ts`, `ciel-fonctions-revue.test.ts`, `carte-queue.test.ts` | les noms existent dans ces fichiers (`grep -n` des `describe` / `it`) |
| D-5 | `README.md`, « Sky recipe » | ciel dessiné par `ciel-dessin.ts`, `fond-systeme.ts`, `grainsDeCeinture` | `CarteSysteme.tsx` avec `ciel-systeme.ts` ; `ciel-dessin.ts` ne lit plus que les six jetons (`lireJetonsCiel`) | `ciel-dessin.ts` (11 lignes) |
| D-6 | `README.md`, « Previews recipe » | test `carte-portrait-revue.test.ts` | `carte-portrait.test.ts` | `ls frontend/src/outils/swn/galaxie` |
| D-7 | `carte-spatiale/reglages.md`, « Illustrer la fiche » | rend le corps et l'ajoute à la médiathèque | pose l'illustration vivante de la fiche, ne rend ni n'écrit rien | `illustration.ts` : `illustrerFiche` → `poserIllustrationVivante` ; AD-image-astre-4 |
| D-8 | `carte-spatiale/systeme.md` (critère et parcours) | idem | idem | idem |
| D-9 | `carte-spatiale/rendu-modes.md` (« The legend »), `rendu.md` (3 passages), `galaxie.md` | légende de la carte, marque « MJ seul » sur les routes, tirets point-trait | pas de légende ni de marque ; routes à la couleur de leur famille (`COULEUR_ROUTE`), privée en pointillé, pirate plus épaisse | `ciel-galaxie.ts` : `COULEUR_ROUTE`, `dessinerGalaxie` ; aucune occurrence de « Légende » dans `Carte.tsx`, `CommandesModes.tsx`, `index.tsx` |
| D-10 | `elements.md`, `rendu.md`, `rendu-formations.md`, `rendu-modes.md`, `docs/charte.md` | halo de `--accent` et légende « Zone de transition » | cercle tireté `--nuit-transition`, lueur violette à 0,55 U et légende « zone de transition (sauts) » (`--nuit-transition-texte`) ; plus de halo `--accent` ni de légende « Zone de transition » | `CarteSysteme.tsx` (`cs-halo`, `cs-transition`, étiquette `zone:transition`), `galaxie.css` : `.cs-transition`, `.cs-etiquette[data-cle="zone:transition"]`, `carte-palette.css` |
| D-11 | `docs/charte.md`, « Comets », « Sky of a system », « System map » | trajectoire choisie 2 px `--ciel-or`, autres `--ciel-trait` ; grains et étoiles en px fixes ; repères `--ciel-trait` / `--texte-3` ; anneaux d'orbite `--ciel-trait` | 1 px `--nuit-orbite-choisie`, pointillés `--nuit-trajet-comete` ; étoiles 0,6–1,8 px, pierre croissant en `k^0,7` ; repères `--nuit-heure-trait` / `--nuit-heure` ; orbites `--nuit-orbite` | `CarteSysteme.tsx` : `lireTokens`, boucle des trajectoires ; `carte-palette.css` |
| D-12 | `adr/ad-fond-1`, `adr/ad-rendu-5` | `fond-etoile.ts`, `tuilesVisibles`, `fondDeLaGalaxie`, `preparerFond`, `rng_suite`, grains seulement dès 0,15 | `ciel-galaxie.ts` (`Ciel`, `dessinerGalaxie`), `CielGalaxie.tsx` ; tuile fixe de 1 024 px pour le système | voir D-1 ; `CielGalaxie.tsx` |
| D-13 | `adr/ad-ciel-1` (titre, décision, index de `carte-spatiale.md`) | fonction pure de la clé du système (`tuilesDuCiel`, `etoilesDeTuile`, `TUILE_CIEL_PX`, `PARALLAXE` 0,1, `OPACITE_VOILE`) | tuile unique, parallaxe 0,15, lavis 0,14 | `ciel-systeme.ts` : `dessinerFondSysteme`, `decalageFond` |
| D-14 | `adr/ad-ciel-2` (titre, décision, index) | `grainsDeCeinture`, `gazDeNuage`, `asteroidesDeNuage`, `dessinerCeinture`, `CarteCompacte`, constantes de comptes | `rochersDeCeinture`, `nuageDe`, `rochersDAmas`, `dessinerRocs`, `dessinerNuageReference` | `ciel-systeme.ts` |
| D-15 | `adr/ad-ciel-3` | `reperesDHeure(rayon)`, `REPERE_LONGUEUR_PX`, `DISTANCE_LIBELLE_PX` | `reperesReference(transitionU, echelle)` | `carte-geometrie.ts` |
| D-16 | `adr/ad-cometes-1`, `-2`, `-3` (titres, index) | `queueDeComete`, `queuesComete`, `EXCENTRICITE_COMETE` 0,96, `TRAJET_PAS_MAX` 192, `PERIHELIE_MIN_U`, jetons `--ciel-or` / `--ciel-trait`, coma `COTE_COURONNE_PX` | `traceComete`, `vignetteComete`, `aspectDessus`, `obstaclesDeTrace` ; ellipse d'aphélie `4 × transition`, 121 points jusqu'à `transition + 1,2` ; jetons `--nuit-*` ; trajectoire seulement avec `perihelie` | `ciel-systeme.ts`, `carte-geometrie.ts` : `ellipseComete`, `trajectoireDeComete` ; `CarteSysteme.tsx` |
| D-17 | `adr/ad-sorties-2`, `adr/ad-carte-4`, `adr/ad-rendu-1` | `RESERVE_TRANSITION_PX`, `NOM_SORTIE_MAX`, `DECALAGE_REPERE_SORTIE_PX`, `queuesComete`, `grainsDeCeinture` dans la liste de `carte-geometrie.ts` | cadrage `ajusteReference`, obstacle `obstaclesDeTrace`, fonctions du ciel dans `ciel-systeme.ts` | `ciel-systeme.ts` ; `CarteSysteme.tsx` : seul `RAYON_FLECHE` reste |
| D-18 | `adr/ad-apercus-1`, `adr/ad-pleinecran-1`, `adr/ad-galaxie-systemes-4` (titre, index) | portrait 3:2, `PORTRAIT_COTE_*`, `PORTRAIT_MAX` 8 et « + n astres » ; `tailleMaximaleGalaxie`, `FRACTION_DETAIL`, `zoomMaxSysteme`, `ZOOM_ABSOLU_MAX` ; `nomsVisibles` / `carte-noms.ts` | portrait 16:9 (`PORTRAIT_RATIO`, `PORTRAIT_HAUT`, rangée de `PORTRAIT_X0` à `PORTRAIT_X1`, sans plafond) ; zoom `ZOOM_REFERENCE_MIN` 0,08 / `ZOOM_GALAXIE_MAX` 3 et `ZOOM_REF_MIN` 0,12 / `ZOOM_REF_MAX` 6 ; seuls les systèmes définis portent un nom | `carte-portrait.ts`, `Carte.tsx`, `ciel-galaxie.ts`, `ciel-systeme.ts`, `CarteSysteme.tsx` ; `grep nomsVisibles` : aucun |
| D-19 | `adr/ad-liens-4` (statut, index), `adr/ad-carte-2`, `adr/ad-modifier-aspect-1` | rendu `rendu_indisponible` et ajout au volume (déjà « amendé » par AD-image-astre-4, encore « en vigueur ») ; file et cache d'illustration sans borne ; `photoValide` dans `elements-aspect.ts` | statut « remplacé » ; `ATTENTE_MAX` 32 (refus `indisponible` au-delà) et `CACHE_MAX` 2 000 (`elaguerCache`) ; `photoValide` dans `ecriture-elements.ts` | `illustration.ts` ; `ecriture-elements.ts` : `photoValide` |

## Constats écartés

- **AD-echelle-1, AD-aspects-reliefs-1 à 3** : relus, les identifiants qu'ils citent (`ecartsOrbites`, `ajuste`, `dimensionsCorps`, `trier_aspect`, clés d'aspect) existent ; la décision tient au code, rien corrigé.
- **Références à Éneria** (`carte-interactive/systeme.html`, `generateur.js`, `astres.py`, `blocSys`, `tropProche`, `lettreDe`) : fichiers d'un autre projet, jamais du code de la branche ; laissés.
- **Clés du format d'import d'Éneria** (`force_atmo`, `couleur_anneaux`, `opacite_anneaux`, `crepuscule`, `vueRoute`) : noms d'entrée de la table de correspondance, pas des identifiants du code ; laissés.
- **Maquettes** (`docs/maquettes/e21-*`, `e23-*`) : hors livrable, elles disent « direction only ; le texte prime ».
- **Docs de tests d'écran** (`docs/guides/tests-ecran/lot-cartes-4.md` cite encore `galaxie-fond-calque-ecran.test.ts`) : hors zone ; les tests sont ceux de la plage, leur inventaire n'est pas ici.
- **Commentaire de `Carte.tsx`** (prop `noms` : « the names of the systems and of the drawn stars ») : faux, seuls les systèmes définis portent un nom (voir AD-galaxie-systemes-4) ; non corrigé, pour qu'aucun fichier d'écran ne soit touché par cette tâche de doc — à reprendre avec la prochaine retouche de ce fichier.
