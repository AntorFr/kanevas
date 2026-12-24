# Inventory of the components and of the real data

The proof that the model carries **every** component of the real catalogue, not only the rules of [regles.md](regles.md): 104 components (12 hulls, 6 drives, 40 fittings, 9 defences, 19 weapons, 18 modifications) read one by one, and every key of the real data placed in a table of [format-catalogue.md](format-catalogue.md). The real data live in the private repository; this page keeps the classification, never their figures or text.

## Method

1. **Rules**: the ledger of [regles.md](regles.md), the book rule by rule with a verdict.
2. **Fields**: every key of the real data, table by table, with its place in the model; a key with no place would be a gap, none is left.
3. **Components**: one row per component with what it does, what it aims at, what it changes, **when its target is chosen** and how it stacks.
4. **Model**: the model must carry every cell of step 3; a cell it cannot carry becomes a decision of the model, never « to see at conversion ».
5. **Replay**: the ten examples and the four campaign ships are computed from the inventory and stand as the expected values of the construction tests.

Columns of step 3:

- **Effects**: `stat` = only the element's numbers (cost, power, mass, hash flags, class, limit), carried by the calculation; an effect code of the closed list; `text` = shown by `effet_jeu`, computed by nobody.
- **Aims at**: the whole ship, a chosen element (weapon or fitting), a category (a class, every ammunition weapon), another effect or a derived figure (maximum crew, free mass, drive rank), or nothing.
- **Changes**: cost, free mass, free power, a statistic (AC, HP, armour, speed), a count limit, a capacity, another effect.
- **Target chosen**: at the design (the line itself), at installation (one per installation, `cibles`), or none.
- **Stacks**: no, `+` (each installation adds), `×2` (each doubles), `limite n` (blocked beyond `n`).

## Per nature

**Hulls (12).** All carry `stat`, aim at the whole ship, stack no (one hull per design). The class gives the three factors. Two stations have no Spike drive and no speed (`moteur_spike` 0, `vitesse` null); two bulk hulls have speed 0, which is not `null`: a bonus of −1 gives −1. A carrier's ship bays are fittings with text effects.

**Drives (6).** `stat`; each replaces the hull's rank-1 drive; they change cost, power, mass, jump range and the minimum class. Only the final rank is bought (`moteur_multiple`). Rank 1 is free and in the hull price; ranks 2 and 3 have class 0, ranks 4 and 5 class 1, rank 6 class 2.

**Fittings (40).** 24 carry only an effect line (text). The others carry a computed rule: cargo (per class), hidden cargo, system drive, extended life support, extended stores, hydroponics, cold sleep, exodus bay, lifeboats, luxury cabins, colony core, automation support, auto-targeting (count tied to weapons), amphibious and atmospheric (a maximum class). Capacities are written by the conversion in `capacite` from this row-by-row reading. Fittings that are bought several times carry `limite` 0, the others 1.

**Defences (9).** `stat` plus AC, HP or a speed bonus (one is −1); the countermeasures, ECM, drones and overlays are text.

**Weapons (19).** `stat` plus hardpoints, minimum class (a requirement), tech level, damage, penetration and qualities; five are ammunition weapons (`munitions`, `cout_munition`) and may carry extra magazines. A weapon is not scaled by the hull: its three hash flags are false. The glossary of weapon qualities is rules text in the generated rule sheet: `qualites` names them, the sheet explains them.

**Modifications (18).**

| Modification | Effect carried | Aims at | Target chosen | Stacks |
|---|---|---|---|---|
| Cargo efficiency bays | `soutes_optimisees_livre` | the free mass and the cargo | none | no |
| Compact magazines | `magasins_doubles` | every ammunition weapon | none | no |
| Drill velocity upgrade | `moteur_niveau` | the drive rank | none | no |
| Engine optimisation | `vitesse` +1 | the ship | none | no |
| Extended mass support, power trunk streamlining | `echange` (rounded per installation for the first) | the ship | none (the points are the installation's) | `+` |
| Regenerative armour | `armure` +5 | the ship | none | no |
| Reinforced armour | `blindage_renforce` | the ship | none | no |
| Oversized mountings | `surdimensionne` | one weapon or fitting | at installation | `+` |
| Specialised mountings | `montages_specialises` | one weapon or fitting | at installation | `+` |
| Weapon overcharge | `surcharge_cumulable` | one weapon | at installation | `+` |
| Emergency drill activation, emergency thruster boost, eternal reactor, low emissions, Nemesis tracker, Q-ship cladding, volley capacitors | text | — | none | no |

The model carries several effects per modification where the book states several (a repair requirement beside a number).

## What the walk made explicit

1. **Derived figures chain.** Maximum crew is raised by extended life support; cold sleep, lifeboats, cabins, colony, hydroponics and robots read the raised maximum. The calculation therefore has a fixed order (see [concepteur.md](concepteur.md)).
2. **Two modifications on one element.** Specialised mountings and overcharge on the same weapon: the halving applies to the unit first, the overcharge to the result; the book does not order them and the designer fixes it.
3. **Same target twice.** Two specialised mountings on one element would halve it twice: the second is refused (`cible_deja_visee`, whether on one line or two). Overcharges add up on one weapon.
4. **An effect with nothing to act on** (drill velocity on a system drive or a station, oversized mountings on an element that needs no bigger hull) raises the non-blocking watch alert `effet_sans_objet`; the line stays saved.
5. **Targets are weapons and fittings only**; drives and defences are not targets, and the overcharge aims at weapons only.

## Fields of the real data

Every key has a place in `swn_catalogue_*`:

| Key of the real data | Place |
|---|---|
| `id`, `nom`, `en`, `desc` | `cle`, `nom`, `nom_en`, `description` |
| `cout`, `pv`, `ca`, `puissance`, `masse`, `…X` flags | same names, `x_cout`, `x_puissance`, `x_masse` |
| hull `vitesse`, `armure`, `eqMin`, `eqMax`, `points` | `vitesse`, `armure`, `equipage_min`, `equipage_max`, `emports` |
| hull `classe` | `classe` and the three factors (the conversion writes them on each hull from the top-level class multipliers) |
| drive `niveau`, `classe` | `niveau`, `classe_min` (the data has no id or name: the conversion writes a key and a name per rank) |
| fitting / defence / weapon `classe`, `maxClasse` | `classe_min`, `classe_max` |
| `effet` | `effet_jeu`; the capacities it names in words are written in `capacite` by the conversion |
| fitting `multi` | `limite`: 0 when true, 1 when absent |
| fitting `unique` | `limite` 1 and the effect `moteur_systeme` |
| fitting `special` | `cout` and `condition`; cargo by `soute` / `soute_par_classe`; system drive by `reduction_cout_pct`, `reduction_base` |
| defence `bonusCA`, `bonusPV`, `bonusVitesse` | `ca`, `pv`, `bonus_vitesse` (−9 to 9) |
| weapon `points`, `nt`, `degats`, `perf`, `qualites`, `coutMun`, `munitions` | `emport`, `niveau_tech`, `degats`, `perforation`, `qualites`, `cout_munition`, `munitions` |
| modification `coutPct`, `fix`, `composants`, `parClasse`, `multi` | `cout_pct`, `reparation_min` (a stat of every row), `composants`, `composants_par_classe`, `limite` |
| modification `vitesse`, `armure`, `puissance` / `masse` / `variable` | effects `vitesse`, `armure`, `echange` with `sens`, `points_max`, `echange_puissance`, `echange_masse`, `echange_arrondi` |
| modification `armureFix` | effect `blindage_renforce`, row `puissance` 0 and `masse` 0 |
| example `coque`, `moteur`, `amenagements`, `defenses`, `armes`, `equipage`, `extraMagasins` | `coque`, `choix`, `equipage`, `magasins` of the weapon line |
| ship name, image, story, note, crew skills | the ship sheet's text, not the catalogue |

Three values are written by the conversion without the data stating them: the drive names, the capacities and the code of the six effects the data states only in words.

## Replay

The ten examples and the four campaign ships of the real data are checked against the rules of [regles.md](regles.md); their figures are the book's, copied by hand on the private side, and replayed by the tests of the conversion (CE-5 below). The checks, one by one:

1. Every weapon's minimum class is at most its hull's class: no refusal.
2. Every crew lies within its hull's bounds; the two one-person ships raise the existing advice alert on a Spike drill and nothing else.
3. No example is a station and no speed is negative (the lowest is 0).
4. **None of the ten examples carries a modification**, so none exercises a target: the construction tests carry their own constructed designs for the targeted effects, and the modification rules (components, installation days, Maintenance, refit) are read on the four campaign designs that carry some.
5. Installation days and upkeep follow the settings of the tool.
6. A campaign ship matches its sheet to the credit where the sheet is exact; a difference of the sheet's own notes is reported, never absorbed.

The zones and the galaxy are not ships: their values belong to the format of the galaxy tool.

## The conversion script

The real data enter the product through a script of the private repository (`_outils/kanevas/`), which writes what this page states and pushes it through the import API (P-22, step 1). It keeps one door between the prototype's data and the catalogue, and makes the report of what was not converted a test, not a promise. Its decisions, `CE-n`:

- **CE-1 — One script, extended, never forked.** `convertir.py` writes the catalogue, the designs and the report `non-converti.md`; `pousser.py` pushes them. The galaxy goes through the same two scripts, by its own format. The output is tracked by git and byte-identical on a second run.
- **CE-2 — The three values the data do not state live in one table of the script** (`valeurs_de_conversion`), keyed by component: the key and name of each drive, the capacities, the codes of the six effects stated only in words. Each entry names the ledger row it comes from; a component that needs a row and has none stops the script (code 2), named. The drives keep the keys and names already in production (`moteur-n`, « Moteur n »): renaming them would create six more drives.
- **CE-3 — « Non converti » is computed, not written.** The script checks every key of every row of the data against the table « Fields of the real data » above, mirrored in the script. A key without a place, or a field the catalogue refuses, is one line of `non-converti.md` and exit code 1. The expected content is « Rien : tout a été converti. », and the tests assert the number of components of each nature.
- **CE-4 — Campaign ships are designs like the examples, and only they go to production as designs.** Both have the same shape (`cle`, `titre`, `coque`, `choix`, `equipage`, `reparation`, and `pj`, `robots`, `mod_int_con` at 0). A campaign ship is written to `conceptions.json` under the key of the ship sheet that carries it, whose title the import never rewrites; one with no sheet declared in the script stops it. The ten examples stay in the catalogue; their designs go to `conceptions-exemples.json`, for the trial on a stub instance only. A targeted modification found in the data stops the script (code 2): the data do not say the target, and it is never invented. The text of a ship's sheet stays the sheet's.
- **CE-5 — The proof is the book, not the prototype.** The expected figures are copied by hand from the book's rules into a reference file, never computed by the script nor by the prototype, and compared with what the **instance** answers (`GET conceptions/:fid`). Any difference is a failure; one caused by a rule of the book is a gap in the ledger of [regles.md](regles.md).
- **CE-6 — Idempotence is proved on a fresh base.** On a fresh stub instance, a second push creates nothing and moves no `version`; after one price is changed in a copy of the data, a push moves the version of that element alone.
- **CE-7 — Pushing to production is the GM's gesture**, with their own token and the same `pousser.py`. The script's trial never targets production.
