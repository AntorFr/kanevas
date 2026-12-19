# Ship catalogue format

What a catalogue of the tool `swn/vaisseaux` says: seven natures, their fields, the closed list of effects the calculation knows, the cross rules the import checks, storage and the text of the rule sheets. The calculation that reads it is in [concepteur.md](concepteur.md); the rules of the book it carries are in [regles.md](regles.md).

## Principles

- **Optional by default.** Every field added after the first six natures is optional and nullable: a catalogue that states none of them gives a result equal key for key to one that never knew them, and a design or result stored without a key reads it as `null`.
- **The data say, the code knows.** Effects and capacities are chosen among **closed lists** in code (`EFFETS` in `src/outils/swn/regles/effets.ts`, `CODES_CAPACITE` in `regles/capacites.ts`); a catalogue picks one and gives its numbers, never a formula or code. Adding an effect is a code change with its test, never a data change.
- **No book text in the repository.** Names, figures and expected values of the trial catalogue are invented; the real data enter through the import API only.
- **A file is the truth.** A replay that drops a field modifies the element (the field goes back to `null`, the catalogue version moves). The import refuses a mis-typed value with `champ` set to the field; the other rows pass.
- **Strict schemas.** A field outside its nature is refused like any unknown field.

## The seven natures

Key `swn/vaisseaux`; two levels, system then universe (the catalogue service resolves them, see `docs/systemes/outils.md`). `cle` is not in the schema.

| Nature | Fields beyond `nom` |
|---|---|
| `coques` | `classe` 1–4, `cout`, `pv`, `ca`, `puissance`, `emports` integers ≥ 0, `masse` (a multiple of 0.5 ≥ 0), `facteur_cout`, `facteur_puissance`, `facteur_masse` integers ≥ 1; optional `vitesse`, `armure` 0–99, `equipage_min`, `equipage_max` 0–100 000 (min ≤ max, else `champ: 'equipage_max'`), `moteur_spike` (0/1, default 1; 0 for a station) |
| `moteurs` | `niveau` 1–6, then the element fields |
| `amenagements`, `defenses`, `modifications` | the element fields |
| `armes` | `emport`, `munitions`, `cout_munition` integers ≥ 0, `classe_min` 1–4 (1 when absent), then the element fields |
| `exemples` | `coque` (a hull `cle`), `choix` (at most 100 `{ nature, cle, quantite, magasins? }`), optional `equipage` 0–100 000; each pair must resolve at import among the valid elements of the same file and the catalogue visible at the target level, else the example is refused with `champ: 'choix'`, « élément inconnu : <nature>/<cle> » |

*Element fields*: `cout`, `puissance`, `pv`, `ca` integers ≥ 0; `masse` a multiple of 0.5 ≥ 0; `x_cout`, `x_puissance`, `x_masse` booleans (multiplied by the hull's factor); `limite` integer ≥ 0 (greatest quantity per design, 0 = none). Optional on `moteurs`, `amenagements`, `defenses`: `classe_min`, `classe_max` 1–4 (min ≤ max, else `champ: 'classe_max'`), `condition` text 1–200 (free prose, never evaluated). Optional on **every nature but `exemples`**: `effet_jeu` text 1–200, the « Effect » line of the book, shown and never evaluated. `description`, `source`, `nom_en` are the foundation columns.

*Mass.* A `masse` is a multiple of 0.5 between 0 and 1 000 000 (`0.3`, `1.25`, a string, `null` or a negative are `invalide`, `champ: 'masse'`, « multiple de 0,5 attendu »). The columns are `REAL` with `CHECK (masse * 2 = CAST(masse * 2 AS INTEGER))`. A multiple of 0.5 times an integer and sums of such numbers are exact in binary floating point, so no decimal library is needed.

*Weapons.* Optional: `degats` text 1–40 (a dice expression is text, not parsed), `perforation` 0–99, `qualites` text 1–120, `niveau_tech` 0–9. A weapon has no `classe_max` and no `condition`. Munitions double per hull class above the weapon's `classe_min`.

*Defences.* Optional `bonus_vitesse`, an integer −9 to 9 (0 is valid and does nothing).

*Modifications.* Optional `cout_pct` 1–1 000 (percentage of the **hull's** `cout`), `effet` (list below) with its parameters, `reparation_min` 1–20, `composants` 0–99 and `composants_par_classe` 0/1 (pretech components, flat or per hull class).

*Fittings.* Optional `effet` (`moteur_systeme`, `support_automatisation`), `soute` 0–1 000 000, `soute_par_classe` (four integers 0–1 000 000, one per hull class; wins over `soute` when both are stated), `reduction_cout_pct` 1–100, `reduction_base` (`coque` or `amenagement`), `rend_puissance` and `rend_masse` (four numbers each, one per hull class; the mass a multiple of 0.5), `limite_par` (`NULL` or `armes`), `capacite` (code of the closed list below).

## Effects

A modification or fitting carries at most one `effet`. Each parameter is **required with its effect and refused without it** (`invalide`, `champ` = the parameter, « paramètre réservé à son effet » or « paramètre requis par l'effet »). An unknown code reads « effet inconnu : <code> ».

| Code | On | Parameters | What the calculation does |
|---|---|---|---|
| `vitesse`, `armure` | modification | `valeur` −9..9, not 0 | adds `valeur` × quantity to speed / armour |
| `echange` | modification | `points_max` 1–99, `sens` (`puissance_vers_masse`, `masse_vers_puissance`), `echange_puissance` 1–99, `echange_masse` 0.5–99 (multiple of 0.5), optional `echange_arrondi` (`installation`) | with `points` chosen on the design: one side loses `points × echange_puissance` power, the other gains `points × echange_masse` mass (or the reverse). With `echange_arrondi` the mass is `⌊points × echange_masse⌋` per installation and the effect may be taken several times |
| `soutes_doublees` | modification | — | targets a fitting line stating a cargo: its cargo counts twice. `limite` 1 |
| `magasins_doubles` | modification | — | every ammunition weapon's stored shots double; the magazines' mass is unchanged. No target |
| `reparation_min` | modification | `valeur` 1–20 | the design's repair skill must reach the greatest requirement of its lines, else a watch alert |
| `soutes_optimisees_livre` | modification | — (no `effet_pct`) | once per design, on the final free mass: free mass becomes `⌈free × 1.8⌉ / 2` (a 10 % reduction rounded up to the half unit) and the cargo doubles. `limite` 1 |
| `blindage_renforce` | modification | `valeur` 0–9 | once per design: armour grows by `valeur` plus the design's repair skill; free power and free mass each lose 1 (see below). `limite` 1 |
| `montages_specialises` | modification | — | repeatable; each installation aims at an element chosen on the design and halves its unit power and mass: `max(1, ⌊value / 2⌋)`, never raising a value |
| `surcharge_cumulable` | modification | `effet_pct` 1–1 000 | repeatable; each installation adds `⌊P × effet_pct / 100 + ½⌋` to the power of a weapon chosen on the design; installations add up, each computed on the same `P` |
| `surdimensionne` | modification | — | repeatable; an installation aimed at an element lifts its `classe_min` bar by one hull class (never `classe_max`) |
| `moteur_niveau` | modification | — | once per design; the drive counts one rank higher (cap 6) for jump range and speed; needs a drive |
| `moteur_systeme` | fitting | `rend_puissance`, `rend_masse` | the hull's own engine is replaced: free power and mass are given back for the hull's class; at most one per design |
| `support_automatisation` | fitting | — | allows robots in the crew; once per design |

`vitesse`, `armure`, `echange`, `soutes_doublees`, `magasins_doubles`, `soutes_optimisees_livre`, `blindage_renforce` need `limite` 1 in the file where the table above says so (`champ: 'limite'`, « limite 1 attendue »); `montages_specialises`, `surcharge_cumulable` and `surdimensionne` take any `limite`. A rounded `echange` may have `limite` above 1, an unrounded one may not. `vise` in a file is tolerated and ignored: **a catalogue never states a target**, the design does (see [concepteur.md](concepteur.md)).

Cross rules, checked by the import: a modification stating both the field `reparation_min` and the effect `reparation_min` is refused (« déjà dit par l'effet »); `reduction_cout_pct` belongs to `moteur_systeme` (« réduction du coût réservée au moteur système »); `reduction_base` belongs to `reduction_cout_pct` (« base réservée à la réduction du coût »); `effet_pct` belongs to `surcharge_cumulable`.

### Capacities of a fitting

`capacite` is a code of `CODES_CAPACITE`; a fitting with none is text only. The result carries `capacites: [{code, libelle, valeur, unite}]`, computed after the maximum crew. Values are per installation unless a code doubles; the quantities of all lines of a code add up to `n`.

| Code | Value |
|---|---|
| `fret_cache` | per hull class 0.2 / 2 / 20 / 200 t, summed |
| `equipage_max_pct` | +100 % of the hull's maximum crew per installation (raises `equipage.max`) |
| `provisions` | 2 months × 2^n |
| `hydroponie` | maximum crew × 2^(n−1) |
| `sommeil_froid` | maximum crew × n |
| `soute_exode` | class 3: 1 000, class 4: 5 000, × 2^(n−1) (0 gives no line) |
| `canots` | `⌈maximum crew / 20⌉` boats per installation |
| `cabines_luxe` | `⌈10 % × maximum crew⌉` per installation |
| `colonie` | 5 × maximum crew |

A hull that states no maximum crew gives the capacities that read it no line (never 0).

## Cost of the reinforced armour

The row of a `blindage_renforce` modification carries `puissance` 0 and `masse` 0 (absent = 0), at system and universe level. Its cost — 1 power and 1 mass, once per design — is the effect's own and is taken by the calculation, whatever the repair skill, `valeur`, hull class or `x_puissance` / `x_masse` flags; the import refuses any other value (`champ` `puissance` or `masse`, « paramètre réservé à son effet »). The decision is recorded in [AD-blindage-1](../../adr/ad-blindage-1-the-reinforced-armour-s-cost-is-the.md).

## Fixed rules of the calculation that the format implies

- *Speed.* `vitesse = coque.vitesse + Σ bonus_vitesse × q + effects`, `null` when the hull states none; it may be negative (a watch alert says the pilot gets a penalty). Armour floors at 0.
- *Percentage lines.* A modification costs `cout + ⌊(coque.cout × cout_pct + 50) / 100⌋` per installation, never multiplied by a class factor. Its cost stays on its own line and in the installation and refit totals; it never enters `prix`, `entretien` or `chantierJours`.
- *System engine.* The reduction is `⌊(base × pct + 50) / 100⌋` with `base` the fitting's gross cost (default) or the hull's cost (`reduction_base: coque`); the line costs at least 0 and the excess is lost. Cargo is `soute_par_classe[classe − 1]` when stated, else `soute`; `soutes` is `null` only when no chosen element states either.
- *Hash rounding.* An element with `x_puissance` / `x_masse` is `⌈base × factor⌉` **per installation**, then multiplied by the quantity.
- *Order of application.* Hash rounding → effects on elements (halving, then overcharge) → the sums → `moteur_systeme` → `echange` → `soutes_optimisees_livre` (on the final free mass) → maximum crew → capacities → crew costs → modification figures → alerts, which read the final figures.

## Import refusals

All name the element and the `champ`; the report applies the other rows. Examples of the texts: « champ `effet` : effet inconnu. », « champ `points_max` : nombre entier requis (échange de points). », « champ `cout_pct` : nombre entier de 1 à 1 000 attendu. », « champ `soute_par_classe` : quatre nombres entiers de 0 à 1 000 000 attendus (classes 1 à 4). », « champ `reduction_cout_pct` : nombre entier de 1 à 100 attendu. », « champ `bonus_vitesse` : nombre entier de −9 à 9 attendu. », « champ `valeur` : nombre entier de 0 à 9 attendu. », « champ `limite` : limite 1 attendue », « champ `masse` : multiple de 0,5 attendu ». A previous effect code is an unknown effect.

## Storage

Seven tables `swn_catalogue_<nature>` (`coques`, `moteurs`, `amenagements`, `defenses`, `armes`, `modifications`, `exemples`) and `swn_catalogue_retraits`; columns and rules are in `docs/systemes/vaisseaux.md`. The optional fields are nullable columns each with its `CHECK`; the rules **between** columns (a parameter belongs to its effect) are the import's. The `effet` `CHECK` lists the codes and cannot be widened by `ALTER`, so a change of the list **rebuilds** the table (first line `-- migrate: sans-cles-etrangeres`, new table, `INSERT … SELECT`, drop, rename, indexes recreated); a migration test checks that the rows survive and that `foreign_key_check` is empty. The columns are declared once in one column set, from which one statement set per nature is built. Adding a column or rebuilding a table never moves the catalogue version and rewrites no row.

## Rule sheets

The generated sheets (type Règle, one per nature plus the examples sheet, see [concepteur.md](concepteur.md)) print a table per nature. A column appears **only when at least one row states the value**, after the base columns, a row without it printing `—`; a catalogue stating none prints the tables as before.

| Table | Optional columns, in order |
|---|---|
| hulls | Vitesse, Armure, Équipage min, Équipage max |
| engines, fittings, defences | Classe min, Classe max, Condition; defences also Bonus de vitesse (a negative bonus with U+2212, a positive one without « + ») |
| weapons | Dégâts, Perforation, Qualités, Niveau tech. |
| modifications | Coût %, Effet, Valeur / points max, Réparation min., Pourcentage, Arrondi de l'échange |
| fittings (effects) | « Effet », « Soute », « Soute par classe », « Réduction du coût », « Base de la réduction » |

`Effet` prints the French label of the code from the one list. The sheet text states each rule in words as a rule of the game, with no figure of a real game (« Réduit de 10 % la masse libre et double le fret. », « Ajoute l'armure indiquée et la Réparation de l'ingénieur. », « Prend la moitié, au moins 1, de la puissance et de la masse de l'arme visée. »). Texts are plain: `|`, line breaks and backslashes are escaped or flattened, never Markdown. The sheet version `c=` is the catalogue version, which moves when an element is added or modified, so a new or changed field proposes the update of the sheets.

## Rights

Reads are those of the catalogue service: a masked element stays resolvable for a design that already carries it, a withdrawn system key resolves to nothing. `GET catalogue` rows carry the optional fields when stated (`null` omitted from the JSON); a GM reads `donnees` like a player does. The `condition` and `qualites` texts are catalogue content public to the tool's readers like the name.

## Rejected options

- One JSON column for the rules (the import and its checks per field would be written twice, and the compare-by-column of the replay would not see it); a free `notes` text (nothing for the calculation to read).
- An expression language, a formula string or an effect list declared by the data (a second interpreter and a security surface).
- Keeping an old effect code under a new meaning (a silent reinterpretation of a file written for the old one).
- A generic `effet` with free `cible` and `parametre` fields (the import could not check per field, the list must stay closed); several effects per element (a second would need an order).
- A `soute` shaped as `{ classe_1: … }` or one column per class (the four-number array is the shape of `rend_*`, one validator serves both); refusing `soute` and `soute_par_classe` together (a file stating both says nothing false).
- Applying the system engine's reduction to `prix` rather than to its line (the line, the sheet and the total would disagree).
- A « station » hull class (the book keeps the class by size).
