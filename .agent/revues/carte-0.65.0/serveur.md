# Relecture de qualité — le code serveur de la carte (`kanevas-carte-normes-serveur`)

Zone : `src/services/swn/` (`atlas.ts`, `ecriture-elements.ts`, `elements-aspect.ts`, `galaxies.ts`, `illustration.ts`, `illustration-worker.ts`, `interieur.ts`, `lecture-carte.ts`),
`src/outils/swn/assistant-ecriture.ts`, `src/routes/` et `src/db/migrations/0067-swn-elements-amas.sql`. Fichiers de la plage : `git diff --name-only v0.64.0 v0.65.0 -- src/services src/routes src/outils src/db/migrations`.
`src/routes/` : aucun fichier hors test n'a changé dans la plage.

## Constats écartés « change le rendu » (à décider par le mandataire)

Aucun : aucune correction n'agit sur un pixel (messages de refus, place d'une fonction, un `import`). Ni `illustration*.ts`, ni `lecture-carte.ts`, ni `interieur.ts` n'ont été touchés par cette tâche : `planche-carte.mjs comparer` n'a pas lieu d'être rejoué.

## Constats

- **Q-serveur-1** — `ecriture-elements.ts` : deux `import` du même module `elements-aspect.js` (dont `aspectLu`, ajouté à part). Angle : altitude. **Corrigé** : un seul `import`.
- **Q-serveur-2** — mêmes textes de refus (matières, photo « pour un champ d'astéroïdes seulement », « Valeur refusée : … ») écrits deux fois, dans `ecriture-elements.ts` (`aspectValide`) et `atlas.ts` (`lireElement`). Angle : réemploi. **Corrigé** : `REFUS_MATIERES`, `REFUS_MATIERES_AUTRE_GENRE`, `REFUS_PHOTO_AUTRE_GENRE` et `refusPhoto` dans `elements-aspect.ts`, mêmes mots.
- **Q-serveur-3** — `elements-aspect.ts` importait `leCoeur` de `ecriture-systeme.ts` (pour `photoValide`) : cycle `elements-aspect → ecriture-systeme → interieur → elements-aspect`, qui plante (`COULEURS` avant initialisation) quand `elements-aspect` est le premier module chargé. Angle : altitude. **Corrigé** : `photoValide` passe dans `ecriture-elements.ts` (qui importe déjà `leCoeur`, et que `atlas.ts` importe déjà), avec un mot qui dit pourquoi ; `elements-aspect.ts` ne dépend plus que de `ecriture-carte.ts`.
- **Q-serveur-4** — `illustration.ts` `PLANETES` : liste des six planètes du cœur écrite en dur. Angle : réemploi. **Écarté** : `types_astre('planete')` est celle du cœur, mais le serveur ne la lit qu'à l'écriture (`ecriture-systeme.ts`) ; la lire à chaque image ajouterait un appel Wasm au chemin chaud du cache pour une liste fermée que `aspects-reliefs-besoin.test.ts` épingle déjà côté cœur.
- **Q-serveur-5** — `FORMES_PLACE` et `RANG_MAX` (`ecriture-elements.ts`). Angle : code mort. **Écarté** : `FORMES_PLACE` sert encore à `placeDemandee`, `RANG_MAX` aux deux bornes du rang ; l'atlas borne le rang par `ORBITE_MAX` (1 000, même valeur, `ecriture-systeme.ts`).
- **Q-serveur-6** — règles du `CLAUDE.md`. Méthode : `lisibilite.test.ts` et le balayage de source de `swn_elements` rejoués ; lecture de la plage. **Écarté**, rien à corriger : `ecriture-elements.ts` reste seul écrivain de `swn_elements` (`importerElement` y est) ; `interieur.ts` lit `swn_elements` par `sqlElementLisible` (pas de `secret` à la main) ; `lecture-carte.ts` `disparues` ne lit que `swn_astres` sur des systèmes déjà filtrés par niveau ; aucune SQL dans `src/routes/` ni `src/outils/`.
- **Q-serveur-7** — `galaxies.ts` `referenceGalaxie` (`ORDER BY (q = 0 AND r = 0) DESC`). Angle : altitude. **Écarté** : la requête garde le filtre de lecture (`FILTRE_SYSTEMES[niveau]`), l'origine ne l'emporte que si le lecteur la lit ; commentaire en place, test `galaxies.test.ts` (cas `g2`, `g3`).
- **Q-serveur-8** — `illustration-worker.ts`, `illustration.ts` `tailleScene`, `interieur.ts` `autour`. Angle : doc du code. **Écarté** : chacun a sa phrase de doc ; le worker ne lit que `workerData` et poste un marqueur sans cause.
- **Q-serveur-9** — migration `0067-swn-elements-amas.sql`. **Écarté** (hors tranche : elle ne change pas) : lue, les contraintes disent les invariants du service (rang > 0 sur un corps, `orbite`/`heure` ensemble, heure < 12) ; `-- migrate: sans-cles-etrangeres` en tête, index recréés, lignes copiées avec leurs `id`.
- **Q-serveur-10** — `assistant-ecriture.ts`. **Écarté** : la plage ajoute `amas` aux deux `z.enum` et une phrase à la description ; la liste est celle de `GENRES_ELEMENT` mais le schéma zod d'un outil est un littéral que le catalogue d'outils épingle ; `elements-routes.test.ts` tient la liste des genres.

## Tests ajoutés

`src/services/swn/elements-amas-serveur.test.ts` (4 tests, service, sans écran). Chacun a été vérifié en cassant le comportement puis en restaurant :

| Besoin | Test | Casse si… |
|---|---|---|
| Les matières d'un champ : 1 à 16 paires, nom de 1 à 32 caractères, poids dans ]0 ; 100] | `matières d'un champ : 1 à 16 paires…` | la borne passe de 16 à 17 (vérifié), ou une autre borne bouge |
| Matières et photo ne s'écrivent que sur un champ ; une photo hors des bornes du cœur est refusée ; aucun refus n'écrit une ligne | `aspect d'un champ au service : …` | le refus de photo sur un autre genre est retiré (vérifié) |
| Le rang autour d'un corps : > 0 et ≤ 1 000, heure de 0 à < 12, l'un sans l'autre refusé, corps + plan refusé | `rang autour d'un corps : …` | `RANG_MAX` 1 000 → 2 000 (vérifié) |
| La photographie d'un corps : 4 de large pour 3 de haut, largeur ≤ 2 048 | `photographie d'un corps : …` | `tailleScene` change de rapport (vérifié, 4/3 → 5/3) |

Déjà couverts, donc non ajoutés : le champ autour d'un corps et son rejeu (`import-atlas-elements.test.ts`), le rang gardé / changé / effacé (`ecriture-elements.test.ts`), la photo d'une lune avec sa planète (`illustration.test.ts`), l'étoile disparue (`disparue-carte.test.ts`), `referenceGalaxie`.
