# Relecture de qualité — la vue 3D (`kanevas-carte-normes-vue3d`)

Zone : `frontend/src/outils/swn/galaxie/vue-3d.ts`, `vue-3d-gl.ts`, `Vue3D.tsx`, `contexte-3d.ts`, et ce que la plage ajoute pour la vue 3D dans `PanneauCorps.tsx` et `galaxie.css`.
Les lignes des lunes (poses, échelle) sont hors tranche. Fichiers de la plage : `git diff --name-only v0.64.0 v0.65.0 -- <zone>`.

## Constats écartés « change le rendu » (à décider par le mandataire)

Aucun : aucune correction ne déplace un pixel.

## Constats

- **Q-vue3d-1** — `vue-3d-gl.ts` : la transposition des rangées du cœur en colonnes de `mat3` est écrite deux fois (`chargerLunes`, `lierCorps`). Angle : réemploi. **Corrigé** : `colonnes` (`vue-3d.ts`, pure, donc testée en Node).
- **Q-vue3d-2** — `vue-3d-gl.ts` : la libération des trois cibles flottantes est écrite deux fois (`preparerCibles`, `detruire`). Angle : réemploi. **Corrigé** : `libererCibles`.
- **Q-vue3d-3** — `vue-3d-gl.ts` `cible` : un tampon d'image incomplet levait l'erreur en laissant sa texture et son tampon créés (ressources GL non libérées ; les cibles déjà faites de la même série restaient aussi dans `this.cibles` jusqu'à la remise à nul du `catch`). Angle : altitude (ressources libérées). **Corrigé** : la cible incomplète se libère avant de lever ; `libererCibles` remet `cibles` à nul.
- **Q-vue3d-4** — `Vue3D.tsx` : `petit ? 512 : 1024` écrit trois fois. Angle : réemploi. **Corrigé** : `coteCiel`.
- **Q-vue3d-5** — `Vue3D.tsx` : la promesse du ciel est lancée avant la scène d'une lune ; si cette branche sort tôt ou lève, sa propre rejection n'a plus d'attente (rejet non géré). Angle : altitude. **Corrigé** : `ciel.catch(() => {})` ; le `await ciel` plus loin lève toujours comme avant.
- **Q-vue3d-6** — doc du code : `camera` et `DISTANCE_MIN` sans commentaire. **Corrigé**.
- **Q-vue3d-7** — code mort : chaque export de `vue-3d.ts`, `vue-3d-gl.ts`, `contexte-3d.ts` cherché dans `frontend/src` (hors test). **Écarté** : tous servent (les constantes exportées servent au shader ou aux tests des bornes ; `SCENE` à la source lue par les tests). Aucun avertissement `tsc`.
- **Q-vue3d-8** — altitude, WebGL et calcul de pose séparés. **Écarté** : déjà tenu — `vue-3d.ts` n'importe aucun WebGL (testé en Node), `vue-3d-gl.ts` n'a que des appels GL et lit les constantes du calcul ; `contexte-3d.ts` porte l'unique contexte. Découper `dessiner` (≈ 100 lignes) en passes obligerait à passer l'état GL entre méthodes sans second usage.
- **Q-vue3d-9** — ressources GL à la fermeture. **Écarté** (déjà juste) : `detruire` libère cubes, tableaux de lunes, corps, ciel, anneau, cibles, programmes, VAO, puis `WEBGL_lose_context` ; `Systeme.tsx` l'appelle au démontage ; un contexte perdu est jeté par `contexte-3d.ts` (`perdu`). Une vue qui se ferme rend le canevas (`rendre`) sans détruire : il sert à la suivante (AD-vue3d-1).
- **Q-vue3d-10** — `PanneauCorps.tsx` : le type des propriétés de la vue 3D. **Écarté** : une seule `Vue3DProps`, déjà partagée par `Cadre` et `FenetreImage`.
- **Q-vue3d-11** — `galaxie.css` : règles `.cs-3d canvas` et `.cs-3d-panneau canvas` qui se ressemblent (bordure, curseur, focus). **Écarté** : elles diffèrent (hauteur, opacité, `touch-action: pan-y` du panneau) ; les fondre change la cascade sans rien gagner.
- **Q-vue3d-12** — `Vue3D.tsx` : `let retire` local qui masque le `retire` d'état. **Écarté** : lisible dans sa portée, le renommer ne change rien ; hors du souci de la tâche.

## Tests ajoutés

`frontend/src/outils/swn/galaxie/vue-3d-calculs.test.ts` (10 tests, sans le cœur Wasm). Chacun a été cassé puis restauré :

| Besoin | Test | Casse si… |
|---|---|---|
| Le ciel d'un corps est le même d'une version à l'autre | `la graine du ciel est le FNV-1a…` | la constante ou l'algorithme de `graineCiel` change |
| La pose en colonnes de WebGL | `les rangées du cœur deviennent les colonnes…` | `colonnes` ne transpose plus |
| Lecture d'un tampon décalé, sans copie, chaque face à sa place | `un tampon qui ne commence pas à zéro…` | les offsets de carte/face/anneau bougent |
| Une réponse trop longue ou trop courte est refusée | `un octet de trop est refusé…` | la longueur n'est plus exigée exacte |
| Le sens du geste, distance et centre tenus, hauteur nulle | trois tests de `le geste de la main` | le signe du lacet ou du tangage, ou la division par `hauteur` |
| Distance de départ bornée ; borne d'une lune ≥ `DISTANCE_MIN` et ≤ 30 ; `approcher` borné | trois tests de `les distances` | une borne bouge |

Cassés puis restaurés : la constante FNV `0x01000193`, l'ordre de `colonnes`, le signe du lacet, `4 * 6` des faces lues, le `30` de `distanceMaxLune`.

## Preuve du rendu inchangé

« Avant » = `git merge-base HEAD origin/main` (018b8a46) dans un worktree jeté, « après » = la branche à son dernier commit de code, chacun avec `npm ci && npm run build:wasm && npm run build`, puis `planche-carte.mjs images` (deux séries) et `comparer --page /tmp/pl-page.md` (page hors du dépôt).

- Premier passage : 50 vues, **toutes les vues de carte (galaxie, systèmes, 390 px) identiques au pixel près** ; 3 vues 3D hors borne, toutes à 29 ou 24 niveaux pour 20 permis, de 10 à 34 px pour 100 permis :
  `clair-3d-gazeuse-anneau-ouvert-1280x800 : 10 px (29 niveaux)`, `sombre-3d-gazeuse-anneau-ouvert-1280x800 : 34 px (29)`, `sombre-3d-tellurique-une-lune-1280x800 : 33 px (24)`.
- Les trois vues rejouées (deux nouvelles séries, `--vues`) : deux rentrent dans la tolérance ; reste `clair-3d-gazeuse-anneau-ouvert-1280x800` : 12 px, 29 niveaux.
- **Témoin** : cette même vue, « avant » contre « avant » (aucun code de la tâche, les deux séries prises sur le worktree d'origine) : 22 px, 29 niveaux. Le bruit de SwiftShader sur cette vue dépasse la borne des niveaux sans aucun changement de code — même constat que la relecture du moteur. Les pixels sont dans la borne (≤ 100) ; seuls les niveaux la passent, à l'identique avant/avant.
- `comparer` sort donc 1, pour cette seule vue 3D, et pour une cause qui n'est pas le code : **rouge d'ailleurs** (instabilité de l'outil, non corrigée ici : le script n'est pas à la tâche). Les 49 autres vues sont dans leur tolérance.

`npm run typecheck` vert ; `node --import tsx --test` des deux fichiers de la vue 3D : 51 verts.
