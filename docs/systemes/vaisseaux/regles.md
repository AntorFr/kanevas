# Rules of the book carried by the designer

The ledger of the Stars Without Number construction and modification rules (hulls, fittings, defences, weapons, crew, modifications) and what the designer does with each. Every rule has a **verdict**; none is left « to see at conversion », and a rule of the book that is missing here is a gap of the ledger, added here first and then to the model. The format that carries them is in [format-catalogue.md](format-catalogue.md), the calculation in [concepteur.md](concepteur.md), the component-by-component walk in [inventaire.md](inventaire.md).

Verdicts: **carried** (the model computes or stores it as the book says) · **text** (a game effect no design number depends on: stated by the element's `effet_jeu` and shown, never computed — a decision, not an omission) · **outside** (a rule of play, not a property of a design; the generated rule sheets already carry the book text).

The wording of the book comes from a translation kept in the private repository; where the translation leaves a rule open, the ledger says which reading the designer takes. The English edition is in no repository, and **no book text enters this one**.

## 1. Hulls

| # | Rule | Verdict and carrier |
|---|---|---|
| L-1 | Four classes (fighter, frigate, cruiser, capital); a hull has price, speed, armour, HP, minimum and maximum crew, AC, free power, free mass, hardpoints | carried: `coques` columns |
| L-2 | A hull's price includes a rank-1 Spike drive | carried: the hull's power and mass are free values; a rank-1 drive costs 0 |
| L-3 | Speed adds to every Piloting test, armour is subtracted from damage; both may be absent (stations: « N/A ») | carried: `vitesse`, `armure` nullable, `null` stays `null` |
| L-4 | Stations have no Spike drive | carried: `coques.moteur_spike` 0 — no jump range, no `moteur_absent` alert, a drive or system drive on it is the blocking `moteur_sur_station` |
| L-5 | Crew: minimum for basic operation, maximum for two months of life support | carried: `equipage_insuffisant` / `equipage_excessif` watch alerts; the advice of three crew for a Spike drill is text |
| L-6 | Light weapons do nothing to a hull, heavy ones halve damage minus armour | outside (combat) |
| L-7 | Free power and mass are spent by fittings, weapons and defences; a negative balance is impossible | carried: `puissance_insuffisante`, `masse_insuffisante` (blocking) |
| L-8 | Class factors: cost ×1/10/25/100, power and mass ×1/2/3/4 | carried: three `facteur_*` columns per hull |

## 2. Fittings

| # | Rule | Verdict and carrier |
|---|---|---|
| L-9 | A `*` multiplies the cost by the hull factor, a `#` multiplies power or mass, **rounded up** to a whole unit per installation | carried: `x_cout`, `x_puissance`, `x_masse`; a hash is `⌈base × factor⌉` per installation, then times the quantity (three workshops of mass 0.5# on a cruiser weigh 6, not 4.5) |
| L-10 | A fitting may need a minimum class and a few a maximum | carried: `classe_min`, `classe_max`, blocking `classe_inadaptee` |
| L-11 | Bought once or several times | carried: `limite`, `limite_depassee` |
| L-12 | A count tied to another element (auto-targeting: once per gun) | carried: `limite_par = armes`; beyond the number of weapon installations the blocking `limite_depassee` names the weapons |
| L-13 | A cost « Special » | carried: `cout` states the book's figure where it gives one; the word goes to the element's text |
| L-14 | The « Effect » column | text: `effet_jeu` |
| L-15 | Cargo space: per point of free mass 2 / 20 / 200 / 2 000 t by class | carried: `soute_par_classe` |
| L-16 | Smuggler's hold: hidden cargo 0.2 / 2 / 20 / 200 t | carried: capacity `fret_cache` |
| L-17 | System drive: replaces the Spike drive, −10 % of the **hull's** cost, gives back power 1–4 and double that in mass, once | carried: effect `moteur_systeme`, `rend_*`, `reduction_cout_pct`, `reduction_base`, blocking `moteur_systeme_multiple` |
| L-18 | Spike upgrades (rank 2 to 6): only the final rank is bought | carried: `moteurs`, blocking `moteur_multiple` |
| L-19 to L-26 | Extended life support (+100 % maximum crew), extended stores (×2 duration), hydroponics, cold sleep, exodus bay, lifeboats, luxury cabins, colony core | carried: capacities `equipage_max_pct`, `provisions`, `hydroponie`, `sommeil_froid`, `soute_exode`, `canots`, `cabines_luxe`, `colonie` |
| L-27 | Automation support: robots replace crew at 1 000 cr each, unpaid, no life support, at least one living member | carried: effect `support_automatisation`, `robots` of the design |
| L-28 | Workshop at sizes below the hull's maximum | text: the catalogue carries one row per size, each with its class range |
| L-29 | Vehicle transport, tractor beams, teleportation pads, drop pods, armory, sensors, fuel and the like | carried for the numbers (cost, power, mass, class, limit); the play effect is text |

## 3. Defences

| # | Rule | Verdict and carrier |
|---|---|---|
| L-30 | Costs and factors as for fittings | carried, with the hash rounding of L-9 |
| L-31 | Ablative compartments: +1 AC, +20 HP | carried: `ca`, `pv` of the element, summed |
| L-32 | Augmented plating: +2 AC, −1 speed; speed may go below 0 | carried: `bonus_vitesse` signed; the result's `vitesse` is a plain sum with no floor and the watch alert `vitesse_negative` tells the table the pilot gets a penalty |
| L-33 | Countermeasures, ECM, drones, displacers, overlays, point defence | numbers carried; effect text |

## 4. Weapons

| # | Rule | Verdict and carrier |
|---|---|---|
| L-34 | Cost, damage, hardpoints, power, mass, minimum class, tech level, qualities | carried: `cout`, `degats`, `emport`, `puissance`, `masse`, `classe_min`, `niveau_tech`, `qualites`, `perforation` |
| L-35 | The minimum class is a requirement | carried: `classe_inadaptee` applies to weapons; oversized mountings lift it |
| L-36 | A weapon takes one or more hardpoints | carried: `emports_insuffisants` (blocking) |
| L-37 | Ammunition fits one unit of mass, **doubles per hull class above the weapon's minimum class**; the weapon includes one magazine, extra magazines cost mass and price | carried: `munitions`, `cout_munition`, `magasins` 1–9 |
| L-38 | « Cost a/b »: the weapon / each shot | carried: `cout`, `cout_munition` |
| L-39 | Qualities (armour-piercing, cloud, clumsy, flak) | `perforation` carried; the others are words of `qualites` (text: they act on a roll) |
| L-40 | Special damage | carried: `degats` is free text |
| L-41 | Ground weapons against ships, naval context | outside |

## 5. Crew, running costs, build time

| # | Rule | Verdict and carrier |
|---|---|---|
| L-42 | Merchants carry rarely more than twice the minimum crew, a warship leaves with at least 75 % of the maximum | carried as the two watch alerts at the hull's bounds; the 2× and 75 % are text |
| L-43 | A crew member costs 100 cr/day pay and 20 cr food; player characters eat but are unpaid | carried: `solde_jour`, `vivres_jour`, `pj`, `robots` of the design |
| L-44 | Maintenance every six months = 5 % of the cost excluding crew | carried: `entretien` is 5 % of the displayed price a year; the −1 per skipped period is outside |
| L-45 | Build speed 25 000 cr of work a day, doubled or quadrupled to hurry | carried: setting `cadence_chantier` |
| L-46 | Where ships are easy to get, divide prices by 2 or 4 | carried: setting `diviseur_prix` (1, 2, 4), applied last to the displayed price |
| L-47 | Jump range and speed depend on the drive rank | carried: range = setting × (rank + 1) |

## 6. Modifications

The book lists 18 modifications, and each is carried by the data. Every one has a **repair skill** needed, a **price as a percentage of the bare hull** and **pretech components** (a flat number or per hull class).

| # | Rule | Verdict and carrier |
|---|---|---|
| L-48 | Repair minimum, percentage price, components | carried: `reparation_min`, `cout_pct`, `composants`, `composants_par_classe` |
| L-49 | Cargo efficiency bays: free mass −10 % rounded up, cargo doubled | carried: `soutes_optimisees_livre` |
| L-50 | Compact magazines: twice the ammunition of **every** weapon | carried: `magasins_doubles`, no target |
| L-51 | Drill velocity upgrade: the Spike drive counts one rank higher, up to 6 | carried: `moteur_niveau` |
| L-52 | Emergency drill, thruster boost, eternal reactor, low emissions, tracker, Q-ship cladding, volley capacitors | text: `effet_jeu` |
| L-53 | Engine optimisation: speed +1 | carried: effect `vitesse` |
| L-54 | Extended mass support: lose up to 10 power, gain half in mass rounded down, per installation | carried: `echange`, `echange_arrondi` |
| L-55 | Power trunk streamlining: lose up to 5 mass, gain twice in power | carried: `echange` |
| L-56 | Regenerative armour: armour +5 | carried: effect `armure` |
| L-57 | Reinforced armour: armour plus the engineer's repair level, the ship loses 1 power and 1 mass, once | carried: `blindage_renforce` ([AD-blindage-1](../../adr/ad-blindage-1-the-reinforced-armour-s-cost-is-the.md)) |
| L-58 | Oversized mountings: one weapon or fitting requiring a hull class above the ship's may be mounted | carried: `surdimensionne`, one target per installation |
| L-59 | Specialised mountings: one weapon or fitting needs half its power and mass, rounded down, at least 1 | carried: `montages_specialises`, one target per installation |
| L-60 | Weapon overcharge: one weapon needs +50 % power per installation | carried: `surcharge_cumulable`, one weapon per installation |
| L-61 | An engineer maintains as many modifications as `Maintenance = Int mod + Con mod + 3 × Repair`; a neglected one breaks | carried: the score and the watch alert `maintenance_depassee`; the breakdown is outside |
| L-62 | Installation: one crew-day per 5 000 cr of modification, one per 25 000 cr with a yard; a lone engineer cannot modify a ship above a frigate | carried: `installation` days; the lone engineer is outside |
| L-63 | Refit: the modification becomes part of the hull, needs no Maintenance, costs 5× credits and 2× components, at most twice the Repair skill | carried: `integre` on a line, `refonte` in the result, watch alert `refonte_depassee` |
| L-64 | A component may be used for any modification | text: components are one stock |

## 7. What the designer does not carry

Space combat, ground weapons against ships, boarding and piracy, the navy of a world (L-6, L-41), the breakdown of a neglected modification (L-61), the lone engineer (L-62) and the −1 of an unpaid maintenance period (L-44). They are rules of play, already in the generated rule sheets.

## 8. Decisions on the shape of the model

The model keeps its shape: seven catalogue tables, one JSON line list per design, a closed list of effects in code.

1. **Hash rounding** per installation (L-9).
2. **Hulls without a Spike drive** (L-4).
3. **A count tied to another element** (`limite_par`, L-12).
4. **Capacities and the effect line**: `capacite` (closed list in code) and `effet_jeu` on every element.
5. **Crew costs and settings**: `pj` and `robots` of the design; `diviseur_prix`, `cadence_chantier`, `solde_jour`, `vivres_jour` as settings of the tool.
6. **Negative speed** (L-32).
7. **Weapons' minimum class enforced** (L-35).
8. **The target is the choice of the design.** The catalogue never states a target; a modification line of a design carries `cibles`, one target per installation. `montages_specialises` and `surcharge_cumulable` aim at an element chosen on the design, `surdimensionne` lifts a class bar, `magasins_doubles` has no target and `moteur_niveau` aims at the drive.
9. **Modifications as the book treats them**: components, Maintenance, installation days, refit.

The reasoning for the order of the calculation, a unit-by-unit halving and « one specialised mounting per element » is in [concepteur.md](concepteur.md).

## 9. Why the gaps escaped

A rule of the book once missed by the format fell into one of these causes; each has a counter-measure the ledger holds.

| Cause | Counter-measure |
|---|---|
| The format was derived from the labels of the elements, not from the book | the ledger is made from the book first, one row per rule |
| The effects of a component were never inventoried | every component of the real data is walked ([inventaire.md](inventaire.md)) and every effect named before the model |
| A chosen target was taken for a property of the catalogue | the inventory states, for each effect, **who chooses the target and when** |
| The tests ran on invented data only | the real data are replayed once on the private side and frozen; the public suite runs the invented fixture |
| Plan reviews had neither the book nor the data | the reference cases (the ten examples and four campaign ships) are the proof of the construction tasks |
| A field added on one door and forgotten on another | a new field is checked against **all** its writers and its fingerprint: catalogue import, design import, design storage, export |
| A value range sized on the cases seen | bounds are those of the book (a speed bonus is −9 to 9) |

The gaps found by the conversion are closed as: ammunition by class (L-37), extra magazines, a negative speed bonus (L-32), several effects per modification, cargo per class, cost reduction and its base (L-17), optimised holds (L-49), reinforced armour (L-57), specialised mountings (L-59), overcharge (L-60) and the target chosen on the design (L-58 to L-60). The zones and the galaxy are not ships and belong to the format of the galaxy tool.
