# Relecture de qualité — le moteur Rust de rendu et sa colle Wasm (`kanevas-carte-normes-moteur`)

Zone : `rust/modules/coeur/src/rendu/` (`corps.rs`, `formation.rs`, `rochers.rs`, `scene.rs`, `utile.rs`, `ciel.rs`, `etoile.rs`, `mod.rs`),
`rust/modules/coeur/src/edition/` (`formation.rs`, `aspect.rs`), `frontend/src/wasm/` (`coeur.ts`, `rendu-fond.ts`, `rendu-worker.ts`) et `src/wasm/`.
Fichiers de la plage : `git diff --name-only v0.64.0 v0.65.0 -- <zone>`.

## Constats écartés « change le rendu » (à décider par le mandataire)

Aucun : aucune correction trouvée ne déplace un pixel.

## Constats

- **Q-moteur-1** — `rendu/rochers.rs` `degrade` : copie exacte, ligne pour ligne, de `utile.rs` `degrade` (rampe par arrêts, tenue aux deux bouts), que `rochers.rs`
  importait déjà par `use super::utile::*` (la copie locale la masquait). Angle : réemploi. **Corrigé** (commit « Moteur de rendu : la rampe de couleurs des rochers… ») : copie supprimée, la fonction de `utile.rs` sert.
- **Q-moteur-2** — avertissements du compilateur. Angle : code mort. Méthode : `touch lib.rs && cargo build -p coeur` : **aucun** avertissement `dead_code` ni `unused`
  (ni avant ni après la tâche). **Écarté** : rien à corriger.
- **Q-moteur-3** — éléments `pub` du crate sans appelant (le crate est une `rlib`, `dead_code` ne les voit pas). Angle : code mort. Méthode : pour chaque `pub fn/const/struct/enum`
  des fichiers de la plage, recherche du mot dans `rust/modules/coeur/src`, `tests/`, `frontend/src`, `src`. **Écarté** : tous ont un appelant dans le crate, un test, ou sont des exports Wasm appelés
  par `frontend/src/wasm/coeur.ts` / `rendu-worker.ts` ; `rayon_max_crateres` (réexporté par `mod.rs`) sert à `corps.rs` et à ses tests.
- **Q-moteur-4** — exports Wasm sans appelant. Angle : code mort. Méthode : chaque `#[wasm_bindgen]` de `rendu/` et `edition/` cherché dans `frontend/src` et `src` hors tests.
  **Écarté** : `dessiner_astre`, `dessiner_scene`, `dessiner_formation`, `dessiner_cartes`, `dessiner_ciel_cube`, `dessiner_rochers`, `version_rendu`, `catalogue_aspects`, `graine_de`,
  `types_astre`, `valider_aspect`, `valider_formation`, `galactique_vers_orbite_heure` ont chacun un appelant de l'application ou du serveur (`src/services/swn/…`) ; `graine_de` et
  `rayon_max_crateres` n'ont d'appelant que des tests dans la colle du navigateur, mais leur export côté Rust est celui que le serveur et les tests de `src/wasm/` lisent : on les garde.
- **Q-moteur-5** — `frontend/src/wasm/coeur.ts` `trierAspect` : aucun appelant, aucun test. Angle : code mort. **Écarté** : la ligne n'est pas de la plage (`git blame` : commit `e2df5d47b`, antérieur à `v0.64.0`) ;
  l'export Wasm correspondant sert le serveur (`src/services/swn/atlas.ts`). Hors relecture.
- **Q-moteur-6** — réemploi : fonctions locales qui refont `utile.rs`. Angle : réemploi. Méthode : lecture des `fn` privées de chaque fichier de la plage contre les 34 fonctions de `utile.rs`
  (`borne`, `lerp`, `lisse`, `melange`, `rampe`, `hex`, `srgb_hex`, `degrade`, `hache`…). **Écarté** sauf Q-moteur-1 : `corps.rs` `interp` est une rampe de scalaires (`utile` n'en a que de couleurs) ;
  `croix`, `colonne`, `longueur` de `corps.rs` n'ont d'appelant que dans `corps.rs` et `utile.rs` n'a pas leur équivalent ; `rochers.rs` `srgb(u32)` lit un entier `0xRRGGBB`, `utile::srgb_hex` un texte ;
  `mod.rs` `utile_hash` n'est qu'un nom court pour `generation::hash32` (appelé 6 fois), le supprimer ne change rien de mieux.
- **Q-moteur-7** — doc du code : éléments `pub` sans commentaire de doc. Angle : doc du code. **Corrigé** (même commit) : `rx`, `ry`, `rz`, `mm`, `calque_sous`, `COTE_CUBE_MAX` (`corps.rs`), `etoile::rendre`,
  `COTE_MIN` / `COTE_MAX` (`mod.rs`), `CASE_MIN` / `CASE_MAX` (`rochers.rs`), `COULEURS` (`edition/aspect.rs`) reçoivent une phrase ; `TAILLE_ROCHER` suit la phrase de `CASE_ROCHER`.
- **Q-moteur-8** — `#[allow(clippy::too_many_arguments)]` ×4 dans `scene.rs`. Angle : altitude. **Écarté** : ce sont des fonctions de pose (centre, rayon, tailles du plan) dont regrouper les arguments
  dans une structure ajouterait un type sans second usage ; l'exception est ciblée sur chaque fonction.
- **Q-moteur-9** — `utile.rs` : `eprintln!` dans un test. Angle : doc / hygiène. **Écarté** : c'est le journal d'un test de calibration de la plage (valeurs mesurées), sans effet sur le moteur ; je ne modifie pas un test existant.
- **Q-moteur-10** — colle Wasm (`rendu-fond.ts`, `rendu-worker.ts`, `coeur.ts`) : cohérence des six genres de travail. Angle : altitude / réemploi. **Écarté** : chaque genre de `Travail` a son cas dans `ici()` (thread principal) et dans
  le worker, avec le même nom côté `coeur.ts` ; la chaîne de conditionnelles du worker et celle de `ici()` sont deux transports du même appel, jamais un calcul dupliqué (le cœur décide, AD-139) ;
  l'abandon du worker rejoue ce qu'il devait (`abandonner`). Rien à factoriser sans changer la forme des messages.

## Tests ajoutés

`rust/modules/coeur/tests/moteur_bornes.rs` (6 tests, sans image de référence). Chacun a été vérifié en cassant le comportement puis en restaurant (le test du ciel : `graine.wrapping_add(face · 7919)` remplacé par `graine`) :

| Besoin | Test | Casse si… |
|---|---|---|
| Les six faces du ciel de la vue 3D ne sont pas une même face ; côté 16 à 1 024, autre version refusée | `les_six_faces_du_ciel_se_distinguent_et_les_bornes_du_cote_sont_tenues` | le décalage de graine par face disparaît, ou une borne bouge |
| Chaque type du catalogue se dessine à la taille demandée, aux mêmes octets, sans image vide ; un type inconnu est refusé | `chaque_type_du_catalogue_se_dessine_a_la_taille_demandee_et_a_l_identique` | un type devient indessinable, non déterministe ou vide |
| La clé d'une formation (sa graine) : 1 à 200 *caractères* (pas octets), la clé entière est la graine | `la_cle_d_une_formation_tient_en_un_a_deux_cents_caracteres` | la borne passe en octets, ou la clé est tronquée |
| Une photo de corps carrée est permise, opaque ; plus haute que large refusée | `une_photo_carree_est_permise_et_garde_ses_octets_opaques` | la comparaison `hauteur > largeur` devient `>=`, ou un octet perd son opacité |
| Chaque matériau a sa planche (seize pierres sur fond clair), propre, stable ; la plus grande case est dessinée, une de plus refusée | `chaque_materiau_a_sa_planche_et_elle_ne_change_pas` | deux matériaux se confondent (rampe de couleurs, qui sert maintenant de `utile.rs`), un bord de case bouge |
| Le plus grand cratère reste dans [0,07 ; 0,30] du diamètre pour toute taille (absente, NaN, négative, infinie comprises) et ne décroît pas quand le corps rapetisse | `le_plus_grand_cratere_reste_dans_ses_bornes_et_grandit_quand_le_corps_rapetisse` | une borne ou la monotonie de la table change |

Les six ont été cassés puis restaurés, chacun avec un échec : bornes de clé (`1..=200` → `1..=201`), `hauteur > largeur` → `>=`, `CASE_MAX` 256 → 200, plafond de cratère 0,30 → 0,5 et exposant 0,9 → −0,9, `COTE_MIN` 16 → 40 (pour le test des types).

## Preuve du rendu inchangé

« Avant » = `git merge-base HEAD origin/main` (671e3f52), « après » = la branche, chacun avec `npm ci && npm run build:wasm && npm run build`, puis `planche-carte.mjs images` (deux séries) et `comparer`.
`cargo build -p coeur` sans avertissement ; `cargo test -p coeur` vert ; `npm run typecheck` vert.

Résumé de `comparer` (50 vues) : **toutes les vues de carte (galaxie, systèmes, 390 px) identiques au pixel près** ; une seule vue hors borne, une vue 3D :
`clair-3d-gazeuse-anneau-ouvert-1280x800 : 18 px (jusqu'à 29 niveaux)` pour 100 px et 20 niveaux permis par AD-normes-1 sur les pixels, mais 29 niveaux au-dessus des 20.

- Rejeu de cette vue seule (« avant » contre « après ») : 38 px, jusqu'à 32 niveaux.
- **Témoin** : la même vue, « avant » contre « avant » (aucun code de la tâche, même arbre construit, deux prises) : **37 px, jusqu'à 29 niveaux** — le bruit de SwiftShader donne le même écart
  sans aucun changement de code. La tâche ne touche pas à cette vue : la seule ligne de code qui bouge côté rendu est la suppression d'une copie identique de `degrade` dans `rochers.rs`
  (rampe des rochers, absente d'une planète gazeuse à anneau), le reste est de la doc et des tests. L'écart est du bruit de rendu, non un effet du changement.
  Code de sortie de `comparer` : 1 à cause de cette seule vue 3D (instable), non d'une vue de carte.
