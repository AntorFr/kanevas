# Ship designer

The ship designer of the Stars Without Number tool: hulls, fittings, defences, weapons, crew and costs, modifications, the rules of the game it carries and their inventory, its routes and the screen E-22.

## Pages

| Page | Covers |
|---|---|
| [atelier.md](vaisseaux/atelier.md) | E-22: the list, « Nouvelle conception », the workshop (choices, results, alerts, controls), the stale design and « Recalculer », « Générer les fiches de règles… », the section on E-9, roles, states, criteria |
| [concepteur.md](vaisseaux/concepteur.md) | The calculation, the design and its section, who does what, routes, import of designs, the assistant's door, the rule sheets, the trial catalogue, P-19, P-22 |
| [format-catalogue.md](vaisseaux/format-catalogue.md) | The seven natures, the closed lists of effects and capacities, cross rules, storage, the sheet columns, AD-blindage-1 |
| [regles.md](vaisseaux/regles.md) | The ledger of the book's rules and the verdict on each (L-1 to L-64) |
| [inventaire.md](vaisseaux/inventaire.md) | The 104 components walked one by one and the fields of the real data placed in the tables |
| [recipes.md](vaisseaux/recipes.md) | Hands-on checks in stub mode and by API: design import, catalogue fields and effects, rule sheets, capacities and ship settings |

## Needs

*The designer*

- **B-75** — The designer calculates a ship from construction choices (hull, engine, fittings, defences, weapons, modifications) taken from the system catalogue supplemented by the universe catalogue: power and mass budgets, class multipliers, ammunition, price, hit points, armour class, construction time and cost, maintenance, and **two levels of alerts** (blocking, watch). What the tool calculates cannot be manually edited anywhere else. *(P-19)*
- **B-76** — A design is attached to a ship **sheet**: its « Caractéristiques » section is managed by the designer, history and GM notes remain free; construction choices are tool data, with the version of the catalogue and settings that calculated them. The GM creates the sheet; the section's designer is its **author** (a player entrusted with it by the GM) or a GM. *(P-19)*
- **B-77** — The designer's **rule sheets** (one per kind of element) and **examples** sheet are managed sections generated from catalogue data by a GM action (« Générer les fiches de règles… », E-22) that creates missing sheets and updates the others, then regenerated on proposal when the catalogue changes, read-only elsewhere; anything absent from the catalogue is absent there too. Examples are a seventh kind in the catalogue (`exemples`, imported with it). *(P-19)*

*Migration and accuracy*

- **B-78** — Accuracy is proven through **reference cases**: the example ships of the current tools (price, HP, AC, free power and mass, construction, maintenance, alerts) and named corrections against the book (the book's construction: 949 000 cr and 38 days, not 954 000 and 39; a buildable battleship carries a single laser and a single cargo hold); every route of the current map, exact (the counts of routes and ships are read in the source files by the tests, never copied); stability of generated systems; manually calculated durations (7 hexes with engine 2 = 4.5 days). The public repository runs the same tests on its **invented** fixture in CI; real expected values come from the current tools, calculated once and frozen on the private side, run in pods. *(P-20, P-18, P-19)*
- **B-79** — Éneria's current data (map, catalogues, ships) is converted to the module format by a replayable script of the private `AntorFr/eneria` repository and imported through the API; none of that data enters the public repository. **Nothing is left out of the conversion for want of a format**: when the data says something the format cannot, the format grows before the conversion, and the tool carries **all** the rules of the prototype it replaces. *(P-20)*
- **B-80** — A **mass** — a hull's or an element's, in the catalogue — is a number, not only an integer: a multiple of 0.5. Free mass, the sum of the lines and the alerts stay exact; the screens show the decimal with a comma. *(P-19, P-20)*

*What the catalogue says*

- **B-82** — A **hull** and an **element** of the ship catalogue say everything the book's tables say about them. A hull has a **speed**, an **armour** and a **minimum and a maximum crew**; an element (accommodation, defence, engine) may have a **smallest hull class** and a **largest hull class** it fits and a text **condition** on its cost or technology; a defence may add a speed bonus; a weapon has its **damage**, **armour piercing**, **qualities** and **technology level**; an example design carries its **crew**. The workshop shows them, alerts when a design leaves them (a hull too small for an element, a crew under the minimum or over the maximum) and keeps them in the rule sheets. A catalogue without these fields works as a plain one. *(P-19, P-20)*
- **B-83** — A **modification** may cost a **percentage of the hull** and carries an **effect in play** the workshop applies to the result: a change of speed or armour, an exchange between power and mass, a doubling of cargo or magazines, a minimum repair skill. The **system engine** is the same kind of rule: an accommodation that replaces the hull's engine and gives back power and mass according to the hull class. These effects are **data chosen among a closed list the module knows** — never a formula or code carried by the data. *(P-19, P-20)*
- **B-85** — Three more things the book's tables say: a **defence's speed bonus** may be negative (−9 to 9); a **modification's minimum repair skill** is a field of its own, apart from its effect; an **accommodation's cargo** may be stated **per hull class**, and the **system engine** states the **percentage by which it reduces its cost** (10 % in the book). *(P-19, P-20)*
- **B-86** — When a catalogue states them, the system takes the system engine's cost reduction on the cost it names — the accommodation that carries it (default) or the **cost of the hull** — and rounds an **exchange between power and mass** down to a whole number of mass per installation, instead of counting half a unit per point. *(P-19, P-20)*
- **B-87** — When a catalogue states them, the system applies the four rules of the book on optimised holds (free mass −10 % rounded up, cargo doubled), reinforced armour (the armour it states plus the engineer's repair skill, at the cost of 1 power and 1 mass), specialised mountings (half, at least 1, of the power and the mass of the weapon aimed at) and overloading a weapon (several installations add up). *(P-19, P-20)*

*The complete designer*

- **B-88** — The designer carries **every rule of the book** on hulls, fittings, defences, weapons and modifications: each rule has a row in the ledger with its verdict (carried, text, outside), and **no gap is left « to see at conversion »**. A rule the designer shows without computing (a game effect) is stated on the element, never silently dropped. *(P-19, P-22)*
- **B-89** — The **target of a modification is chosen on the design, at installation**, never stated by the catalogue: a catalogue row says what the modification does, a design line says which weapon or fitting each installation aims at. Several installations of one modification may aim at **different** elements; a modification that aims at nothing (compact magazines) is not asked for a target. Specialised mountings take **half, rounded down, at least 1, of the power and of the mass of the target, per installation**; a weapon overcharge adds 50 % of the target's power per installation; oversized mountings let the ship mount a weapon or fitting of the class above. *(P-19, P-22)*
- **B-90** — The designer enforces the structure of the hulls and fittings as the book states it: a **weapon's minimum class**; the **rounded-up** product of a hash multiplier; hulls **without a Spike drive** (stations); a fitting whose count depends on another (auto-targeting: once per gun); a **speed that goes below 0**. *(P-19)*
- **B-91** — The designer **computes the capacities** the book gives to fittings from the design (hidden cargo, maximum crew, life-support duration, hydroponic and cold-sleep people, exodus colonists, lifeboats, luxury cabins, colony) and **shows the effect line** of every element; both read from the catalogue, never typed on the design. *(P-19)*
- **B-92** — The designer gives the **running cost of the crew** (pay and food per day, robots at 1 000 cr each, player characters unpaid), a **build time** that follows the pace of the yard, and a **price divisor** (1, 2 or 4) for regions where ships are easy to get; the three are settings of the module, kept by system, then universe. *(P-19)*
- **B-93** — The designer carries the **modification rules of the book**: pretech components (flat or per hull class), the engineer's **Maintenance** score and the alert when more modifications are maintained than it allows, **installation days** (with or without a yard), and the **refit** (a modification made part of the hull: no Maintenance, 5 × the credits, 2 × the components, at most twice the Repair skill). *(P-19, P-22)*
- **B-94** — A **design or catalogue saved earlier** keeps working: a target stated for the whole line stays valid, a catalogue that says none of the optional fields reads as a plain one, and no saved result changes without a new save. *(P-19, P-22)*
- **B-95** — The **ships of Éneria** (the ten examples and the four ships of the campaign) are converted by a replayable script and pushed by the import API **without any difference left open**: the reference figures (prices, HP, AC, power, mass, hardpoints, build days, upkeep) are replayed on the real data, and the report of what was not converted is empty. *(P-22)*

## Journeys

P-19 (design a ship) and P-22 (put Éneria's ships through the designer) are in [concepteur.md](vaisseaux/concepteur.md). P-20 (take over Éneria's tools) is the catalogue and design import of the tools, in `docs/systemes/outils.md`.

## Screens

- **E-22 — Ship designer.** Reached from the « Outils » sidebar, from the banner link of a ship sheet's managed section (E-9) and from a shareable link; it shows the readable designs and a design's workshop: choices, budgets, warnings, save, recalculate. Content, states, roles, texts and criteria are in [atelier.md](vaisseaux/atelier.md). E-9 carries the section of a design; E-20 carries the tool's settings and the catalogue import report; E-12 carries the proposals to update the rule sheets.

| Role | E-22 |
|---|---|
| GM, outside Player mode | all the universe's designs; create, edit, recalculate; set the section's author; generate the rule sheets |
| Author of the section | edit and recalculate her own design; reads the designs and sheets she may read |
| Another reader, GM in Player mode on a design he does not author | read-only: « Enregistrer » and « Annuler » **absent**, not refused (the server refuses a forced write) |
| Player, the author included | « Nouvelle conception » **absent** |
| No role or unreadable design | « Page introuvable. » |

## Data

| Table | Columns | Rules |
|---|---|---|
| `swn_catalogue_<nature>` (`coques`, `moteurs`, `amenagements`, `defenses`, `armes`, `modifications`) | `proprietaire` (`systeme`/`univers`), `systeme_id` or `univers_id`, `cle`, `nom`, `nom_en`, `description`, `source`, the computation fields and optional fields of the nature ([format-catalogue.md](vaisseaux/format-catalogue.md)), `masque`, `version`, `version_catalogue` | `UNIQUE (proprietaire, owner id, cle)`; `CHECK` on every numeric value; the universe overrides by the same `cle`; `CHECK (proprietaire = 'univers' OR NOT masque)` — a system element is never masked |
| `swn_catalogue_exemples` | the same foundation columns, `coque`, `choix`, optional `equipage` | each `(nature, cle)` of `choix` must exist in the catalogue visible at the target level on import, else the example is refused with its field; an example has no computation of its own: it is replayed through the design computation |
| `swn_catalogue_retraits` | `univers_id`, `nature`, `cle`, `version` | primary key `(univers_id, nature, cle)`; → `univers` ON DELETE CASCADE; a withdrawal applies to the universe alone; deleting it restores the element |
| `swn_conceptions` | `fiche_id`, `section_id`, `coque_cle`, `choix` (JSON), `resultat` (JSON), `equipage`, `reparation`, `pj`, `robots`, `mod_int_con`, `version`, `version_reglages`, `version_catalogue` | one design per ship sheet; `resultat` is the calculation at the last save; `version` is the design's own counter, bumped by every write of its section, and is the one a save supplies; written only through the section hook |
| `swn_fiches_generees` | `univers_id`, `cle` (`regles-coques` … `exemples`), `fiche_id`, `section_id`, `source_version` | `UNIQUE (univers_id, cle)`, `UNIQUE (section_id)`; → `fiches`, `sections` ON DELETE CASCADE (deleting the sheet forgets it; « Générer » recreates it); written only by the section hook, so it follows every write of the section, including an applied proposal |

The columns of each nature, their ranges and the storage procedure are in [format-catalogue.md](vaisseaux/format-catalogue.md). The settings of the tool `swn/vaisseaux` (`diviseur_prix`, `cadence_chantier`, `solde_jour`, `vivres_jour`) live in the common settings of the tool, at system then universe level.

## Invariants

1. **One calculation.** `calculer` is pure; `POST calcul`, the section, the rule-sheet examples and the assistant all go through `calculerDepuisChoix`. The browser carries no rule: it displays what the server returns. One exception, outside this tool: in the app, the page runs the pure rules of a session of play, AD-seance-4 ([ad-seance-4](../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md)); a design is still computed by the server.
2. **Two rows, one truth.** The managed section and `swn_conceptions` are written together, in one transaction, by every write of the section; the state of a design (up to date, stale, disabled) is computed at each read, never stored.
3. **The catalogue states what an element does, the design states what it aims at.** No target in the catalogue; effects and capacities come from closed lists in code.
4. **Optional means absent-as-before.** A catalogue or a stored design without an optional field gives a result equal key for key to the plain one; nothing is rewritten before a save.
5. **A design reads its own masked elements.** Masked elements are resolvable for the design that carries them and absent from the choices and from the generated sheets; a withdrawn element blocks the save and never changes the section's text.
6. **Rule sheets show what a player sees**, are written only by the generator, and change on a GM's agreement (a proposal) unless he generates them himself.
7. **Reading is the sheet's.** An unreadable design, a disabled tool and an unknown address are the same 404; the list says nothing of what the account cannot read.
8. **No book text and no data of Éneria in the repository.**
9. **Settings change nothing silently.** Changing a setting or importing a catalogue makes the designs « Calculée avec d'anciens réglages »; nothing is recalculated without the gesture.

## Decisions

| Id | Decision | ADR | Status |
|---|---|---|---|
| AD-blindage-1 | The reinforced armour's cost is the effect's, not the catalogue's | [`adr/ad-blindage-1-the-reinforced-armour-s-cost-is-the.md`](../adr/ad-blindage-1-the-reinforced-armour-s-cost-is-the.md) | in force |
