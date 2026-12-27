# The designer

The tool `vaisseaux` of the module `swn`: how a ship is calculated, what a design stores, who may read and write it, its section on the ship sheet, the generated rule sheets, the routes and the assistant's door. The screen is [atelier.md](atelier.md); the catalogue it reads is [format-catalogue.md](format-catalogue.md); the book's rules are [regles.md](regles.md).

## Files and layers

- SQL and guards live in `src/services/swn/`: `catalogue-vaisseaux.ts` (the catalogue adapter of the seven natures, the only SQL on `swn_catalogue_*`), `conceptions.ts` (create, read, list, save), `calcul-vaisseau.ts` (resolves the choices of a design, then calls the pure rules), `section-vaisseaux.ts` (the hooks of the managed section), `fiches-regles.ts` and `regles-hooks.ts` (the rule sheets).
- The rules are **pure functions without SQL or clock** in `src/outils/swn/regles/`: `vaisseau.ts` (`calculer`), `texte-vaisseau.ts` (the Markdown text version), `texte-regles.ts`, `effets.ts`, `capacites.ts`.
- `src/outils/swn/index.ts` declares the tool `vaisseaux` (type `generateur`, reach `tous`, visible to GMs and players by default, usages `concevoir`, `creer` and `generer` — the last two GM only —, a section `caracteristiques` recalculated by gesture and a catalogue of seven natures).
- The browser is `frontend/src/outils/swn/vaisseaux/` (the list, the workshop, the E-9 component). It computes nothing: every figure and alert comes from the server.

## The calculation

`calculer(coque, lignes, reglages) → Resultat` is pure and takes **already resolved** elements. For a line of quantity `q` and an element `e`:

```
cout_ligne      = e.cout      × (e.x_cout      ? coque.facteur_cout      : 1) × q
puissance_ligne = e.puissance × (e.x_puissance ? coque.facteur_puissance : 1) × q     (hash rounded up per installation)
masse_ligne     = e.masse     × (e.x_masse     ? coque.facteur_masse     : 1) × q
munitions_ligne = e.munitions × e.cout_munition × 2^max(0, coque.classe − e.classe_min) × (1 + l.magasins) × q
masse_magasins  = 1 × l.magasins × q                   (weapons only, added to the mass used, never multiplied)
prix            = coque.cout + Σ cout_ligne + Σ munitions_ligne      (modifications excluded: their cost stays on their line)
pv, ca          = hull + Σ element × q
puissanceLibre  = coque.puissance − Σ puissance_ligne      masseLibre = coque.masse − Σ masse_ligne
emports         = { utilises: Σ e.emport × q, total: coque.emports }
chantierJours   = ⌈displayed price / cadence_chantier⌉ (at least 1)
entretien       = round(displayed price × 5 %) a year, half rounding up
porteeSaut      = setting portee_saut × (rank of the drive + 1) cases, null without a drive or on a hull without Spike drive
```

Amounts are integers; masses are multiples of 0.5, exact in binary floating point, so no float decides an alert. `5 %` and the 5 000 credits of one crew-day of installation are named constants of the rules; the yard pace is a setting.

**Order of the calculation**: hash rounding per installation → effects of the modifications on elements (halving, then overcharge) → the sums → system engine → exchange → optimised holds on the final free mass → statistics → maximum crew → capacities → crew costs → modification figures → alerts. A derived figure reads the figure after its own step; two equal designs never differ by the order of their lines.

### Effects on targets

A modification line stores `cibles: [{nature, cle, quantite}]` with `Σ quantite = quantite` of the line: one target per installation, chosen on the design among the weapons and fittings already on it.

- `montages_specialises`: for each target, per installation, the unit power `P` and unit mass `M` become `max(1, ⌊P/2⌋)` and `max(1, ⌊M/2⌋)` when that is lower (a halving never raises a value: a mass of 0.5 stays 0.5). Rounded down is the reading of the book retained, kept as one named constant. **One specialised mounting per element, per design**: aiming twice at the same `(nature, cle)` — on one line or two — is the blocking `cible_deja_visee`, raised on the line that comes second.
- `surcharge_cumulable`: per installation `⌊P × effet_pct / 100 + ½⌋` added to the target's power, each computed on the same unit `P'` read after the halving of that element (two overcharges of 50 % on power 4 add 2 + 2). Targets: weapons only.
- `surdimensionne`: lifts the minimum-class bar by one class for the aimed element (never the maximum); several installations on one element add nothing.
- `moteur_niveau`: once per design, the drive counts one rank higher (cap 6).
- Deltas never take a value below 0 and are returned in the line's `ajuste` (`{ masse?, puissance?, emports?, armure? }`): for targeted adjustments and the reinforced armour it counts what the line **takes** (+1 = one point of the free figure removed); for optimised holds it is the change of the free mass (negative).

A line whose effect has nothing to act on (`moteur_niveau` with a system drive or a hull without Spike drive, `surdimensionne` on an element the hull already accepts) raises the watch alert `effet_sans_objet`; the line stays saved.

### Modification figures

- **Components**: `composants` = `Σ composants × (hull class if par classe) × quantity` over the modification lines; the hull class 1–4 is the rank.
- **Installation**: `{ jours: ⌈Σ cost of the modifications / 5 000⌉, joursChantier: ⌈Σ cost / cadence_chantier⌉ }`, 0 without modification; the cost is the per-line cost before the price divisor.
- **Maintenance**: `maintenance = mod_int_con + 3 × reparation`, never below 0; the modifications kept up are `Σ (quantite − integre)`, one per installation; the watch alert `maintenance_depassee` when that number is above the score (equal passes, « 9 mods entretenus, Maintenance 7 »).
- **Refit**: `integre` (0..`quantite`) is the number of installations made part of the hull: they do not count for Maintenance; `refonte = { cout: 5 × Σ (cost of one installation × integre), composants: 2 × Σ (…) }`; the watch alert `refonte_depassee` when `Σ integre > 2 × reparation`. A refit changes neither the price nor the components.

### Crew costs and settings

`pj` (player characters aboard: fed, unpaid) and `robots` (needs a fitting with `support_automatisation`, 1 000 cr each, once, not divided) are inputs of the design. `fraisEquipage = { jour: solde_jour × (équipage − pj − robots) + vivres_jour × (équipage − robots), robots: 1 000 × robots }`; it is `null` and none of the crew checks runs when no crew is chosen. Blocking alerts of the crew (code `equipage_robots`): robots without automation, no living member, more player characters than living members.

The settings of the tool `swn/vaisseaux`, levels system then universe: `diviseur_prix` (choice 1, 2, 4; default 1), `cadence_chantier` (whole, 1 to 1 000 000; default 25 000), `solde_jour` (0 to 100 000; default 100), `vivres_jour` (0 to 100 000; default 20); `portee_saut` stays with the module. The divisor applies **last**: `prix = ⌈sum of the book / diviseur_prix⌉`, `entretien` is 5 % of that displayed price, the result carries `diviseurPrix`; part prices of lines are not divided. A change of a setting makes the designs « Calculée avec d'anciens réglages ».

### Inputs, result and alerts

A design stores `coque`, `choix` (`[{ nature, cle, quantite, magasins?, points?, cibles?, integre? }]`, `quantite` 1–99, `magasins` 1–9 on weapons, at most 100 lines, one per pair), `equipage` (0–100 000, **resolved at the save and stored**: the hull's minimum when none is given), `reparation` (0–20), `pj`, `robots`, `mod_int_con` (−10..10), `version`. A field of a line the element does not allow (`points` without `echange`, `cibles` on an effect that aims at nothing) is `invalide` with `champ` = the field.

`Resultat` carries `coque`, `lignes`, `prix`, `pv`, `ca`, `vitesse`, `armure`, `equipage: { choisi, min, max } | null`, `puissanceLibre`, `masseLibre`, `emports`, `chantierJours`, `entretien`, `porteeSaut`, `soutes`, `reparation: { choisie, min } | null`, `capacites`, `fraisEquipage`, `composants`, `installation`, `refonte`, `maintenance`, `effetsJeu`, `diviseurPrix`, `alertes`. Names are kept so that a withdrawn element still reads. A result stored before a field existed reads it as `null`.

Alerts are `{ niveau: 'bloquante' | 'a_surveiller', code, texte, ligne? }`, blocking first:

| Level | Codes |
|---|---|
| Blocking | `puissance_insuffisante`, `masse_insuffisante`, `emports_insuffisants`, `limite_depassee`, `moteur_multiple`, `moteur_sur_station`, `classe_inadaptee` (« « <name> » : classe de coque 3 au moins. » / « … au plus. » / « … seulement. », weapons included), `moteur_systeme_multiple`, `cible_invalide` (« choisissez l'élément visé » and its count when several installations lack one, « l'élément visé n'est pas dans cette conception », « cet élément ne peut pas être visé »), `cible_deja_visee`, `equipage_robots`, `element_retire`, `conception_bloquee` |
| Watch | `moteur_absent`, `reserve_nulle`, `equipage_insuffisant`, `equipage_excessif` (exactly at the bound passes), `reparation_insuffisante`, `vitesse_negative`, `effet_sans_objet`, `maintenance_depassee`, `refonte_depassee` |

`classe_inadaptee` and the target alerts are blocking because the element cannot be fitted or the modification would be meaningless; crew, repair and Maintenance are table choices (watch): a skeleton crew is legal play, and no stored design becomes unsaveable when a catalogue states a minimum later.

## The catalogue of a design

`calcul-vaisseau.ts` resolves the hull and every line by `resoudreElements` / `lireElement` at the actor's level, with one flag, `inclureMasques`, passed only for the keys the stored design already carries: a masked universe element stays resolvable for the design that carries it (the player already knows what is on her ship), and a new line cannot be a masked element (`invalide`, `champ: 'choix'`, `element_indisponible`, the same refusal as an unknown key for a player). A **withdrawn** system key or an absent key resolves to nothing: the line keeps the name stored at the last save and carries the blocking `element_retire` (« Élément retiré de cet univers : <name>. Remplacez-le pour enregistrer. »; `ligne` −1 for the hull); no result is invented, the screen shows the **stored** result beside the alert.

## The section of a design

A design is two rows that never disagree: the managed section « Caractéristiques » of the ship sheet (text, `source_version`) and `swn_conceptions` (choices, result, versions). Every write of the section — the designer's save, the GM's creation, the core recalculation and the application of an update proposal — also writes the row: the contract gives a managed section an `apresEcriture` hook run in the same transaction after the write, whose error rolls the write back.

- `versionSource(ctx)` = `vaisseaux:r=<module universe>.<module system>/<tool universe>.<tool system>;c=<catalogue system>.<catalogue universe>`.
- `produire(ctx)` reads the stored choices, recalculates them **now** against the current catalogue and settings, never writes, and returns the text version, the source version and the charge `{ coque, lignes, resultat, versionReglages, versionCatalogue }`. When a line cannot be resolved it refuses with `element_retire` (« Élément retiré de cet univers : <name>. Remplacez-le dans le concepteur. »): a recalculation never writes a partial number.
- `apresEcriture` writes `coque_cle`, `choix`, `resultat`, the two versions, bumps `version` and sets `section_id`.
- The state (`a_jour`, `perime`, `desactive`) is computed by the core at each read, never stored. A save also brings the design up to date, and the screen says so before the click.

**The text version** (`texteVaisseau`, Markdown, deterministic, no `:::` block, no link): `**<hull name>** — classe <n>`, a table `| Mesure | Valeur |` with `Prix`, `PV`, `CA`, `Chantier`, `Entretien`, `Portée de saut`, `Puissance libre`, `Masse libre`, `Emports`, then — each only when the value is not null — `Vitesse`, `Armure`, `Équipage`, `Soutes` and the rows of the modification figures; `**Choix**` with one item per line (`- <quantity> × <name>`, `(+2 magasins)`, `(→ Laser ×2 · Canon)`, `(<n> points)`, `— <cout> cr` on a percentage line or a reduction, the effect line as an indented line); `**Alertes**` with `- **Bloquante** : …` / `- **À surveiller** : …`. Credits print as `700 000 cr` (no-break spaces), `Entretien` as `35 000 cr / an`, `Chantier` as `28 jours` or `1 jour`, `Portée de saut` as `15 cases` or `—`, `Emports` as `2 / 3`, a negative number with U+2212, a mass with a decimal comma only when it has one (`7`, `1,5`, `−0,5`). It is what search, the assistant, the export and a sheet with the tool disabled read.

## Who does what

The tool is `accessible` (disabled, hidden from the role or unknown: everything is the same 404 as an unregistered path).

- **Reading** a design is reading its sheet and its section; the list returns the readable designs only and says nothing of the others. A GM in Player mode reads as a player.
- **Creating** (`creerConception`) is a GM gesture outside Player mode, on a sheet of type `vaisseau` with no design yet (`conflit`, `deja_concue`); it creates the section through the managed-section write with the audience `{ auteurId, auteurLit: true, auteurEcrit: true }`; the author is any member who reads the sheet, or none (then only GMs write).
- **Saving** (`enregistrerConception`) needs the usage `concevoir` and the right to write the section (the GM, or the author), checked on behalf of the account after the read check: an account that cannot read gets `introuvable`, one that reads without writing `refuse`. The body is `{ coque, choix, equipage?, reparation?, pj?, robots?, mod_int_con?, version }`; a blocking alert is 422 `conception_bloquee` with the alerts; a stale `version` is 409 `donnee_modifiee`.
- **Recalculating** goes through the core route of managed sections, with the section's version; it needs `concevoir` and the right to write; an element that does not resolve any more refuses it and nothing moves.

## Routes

Under `/api/univers/:id/outils/swn/vaisseaux/`, behind `garde('swn/vaisseaux')`, thin over the services. The catalogue is read by the common route `GET …/catalogue?nature=&curseur=`.

| Route | Gives |
|---|---|
| `GET conceptions` | the readable designs `[{ ficheId, titre, coque, prix, bloquantes, aSurveiller, auteur, peutEcrire, perime }]` by title; for a GM outside Player mode `peutCreer` and `fichesSansConception` |
| `GET conceptions/:fid` | `{ ficheId, titre, coque, lignes, resultat, alertes, version, peutEcrire, perime, peutRecalculer, sectionId, sectionVersion, lienFiche }`; `alertes` are the stored ones plus the `element_retire` ones computed now |
| `POST calcul` | `{ coque, choix, ficheId?, … }` → `{ resultat, alertes }`, nothing written; `ficheId` lets the masked elements of that readable design through |
| `POST conceptions` | GM: `{ ficheId, coque, auteurId? }` → the view (201) |
| `PUT conceptions/:fid` | save, as above |
| `GET fiches-regles`, `POST fiches-regles` | the state of the seven rule sheets; the generation (GM) |

`POST calcul` is the only calculation the screen uses: one set of numbers for the screen, the section and the assistant. The address of a design is `/univers/:id/outils/swn/vaisseaux?fiche=<ficheId>`.

### Import of designs

A token scoped `swn/vaisseaux` opens `PUT /api/v1/univers/:id/outils/swn/vaisseaux/conceptions?lot=` (alias `/api/import/v1`, the same guard as the catalogue route; a content token or another tool's token gets the usual 401 `jeton_invalide`). The body is `{ conceptions: [{ cle, titre, coque, choix, visibilite?, equipage?, reparation?, pj?, robots? }] }`, at most 500 items else the whole request is `invalide` before any write; `visibilite` is `joueurs` or `mj` (default `mj`).

For each item, in the file's order, in one transaction, on behalf of the token's account (still a GM outside Player mode, read at each use): the sheet is found by key or created (type `vaisseau`; a key naming a sheet of another type is refused `conceptions[i].cle`), then the design is made by `creerConception` or saved by `enregistrerConception` — the designer's own functions, so permission, the lock, the calculation and every validator are those of the screen; the import has no rule of its own about numbers. An item is checked, calculation included, **before** it creates anything. Refusals count `refusees`, each reported with `conceptions[i].<champ>` while the other items pass; counters per nature `conceptions`: `creees`, `mises_a_jour`, `inchangees`, `refusees` (refusals capped at 1 000); a closed batch is 409 `lot_clos`; without `?lot=` nothing is traced. The catalogue is pushed first.

A replay writes no duplicate: an item whose hull, lines (as a **set**: order does not matter) and inputs equal the stored design is `inchangees` (no write, no version bump, a stale design stays stale); a differing one is `mises_a_jour` and overwrites the design. The title of an existing sheet is changed by `renommerFiche` only. The fingerprint of a design covers every field of the import. Proof with invented data only: `src/outils/swn/exemples/conceptions-essai.json` (four designs, expected figures written by hand).

## The assistant's door

`swn_vaisseau_calculer({ conception?, coque?, choix? })`: either `conception` (the title of a readable design: its stored result, its current alerts and `perime`) or `coque` and `choix: [{ nature, nom, quantite?, points?, cibles? }]` by **names**, matched after folding case and accents among the elements the account reads (none: `{ ok: false, erreur: 'Introuvable.' }`; several: « Plusieurs éléments portent ce nom. », saying nothing of hidden ones); both or neither: « Précisez une conception, ou une coque et des choix. ». It takes the optional `equipage`, `reparation`, `pj`, `robots`; actor `{compteId}`, no Player mode, never an `evenement`, present in `catalogueDe` only when the tool is `accessible`. It calls `calculerDepuisChoix`, the function behind `POST calcul`, so that the screen and the assistant agree.

## Rule sheets

Seven sheets of type Règle, one managed section each, are generated by a GM gesture: `regles-coques`, `regles-moteurs`, `regles-amenagements`, `regles-defenses`, `regles-armes`, `regles-modifications` (« Règles — Coques » … « Règles — Modifications ») and `exemples` (« Exemples de vaisseaux »); the section type is the `cle` of `swn_fiches_generees`, built by one loop over the seven natures. The usage `generer` is GM only.

- **Produced at a player's level**, never the actor's: masked elements and withdrawn keys are absent, with no placeholder and no count; an example appears only if its hull and **every** element of its `choix` resolve at that level, else it is omitted whole; its figures are those of `calculerDepuisChoix`, the same pure rules as a design. A GM who wants to see the masked elements reads the catalogue.
- **Text** (`texteRegles(nature, elements)`): `**<nature, plural>** — <n> éléments` (`1 élément`; for 0 the line, then « Aucun élément dans le catalogue. » and no table), then one table `| Nom | … |` ordered by name then key, credits as in the text version, a flag column printed `× coque` or `—`, `limite` `—` when 0; a local element is marked `(Univers)`. Columns by nature: hulls Classe, Coût, PV, CA, Puissance, Masse, Emports, Facteur de coût / puissance / masse; engines Niveau then the element columns; weapons Emport, Munitions, « Coût d'une munition » then the element columns; element columns Coût, Puissance, Masse, PV, CA, Limite and the three `× coque` flags. The optional columns are in [format-catalogue.md](format-catalogue.md). `texteExemples` gives `**Exemples** — <n>` (0: « Aucun exemple. ») then, per example, `### <name>`, `<hull> — classe <n>`, its choices and the same measures table as a design.
- **Version** `regles:c=<catalogue system>.<catalogue universe>;m=<fingerprint>` (`;r=<settings>` added for `exemples` only); the fingerprint is the first 12 hex digits of the SHA-1 of the sorted `<nature>/<cle>` a player does not see (of the sheet's own nature, or every nature for the examples), `-` when none: a mask changes what a player reads without moving the catalogue version, so without it a sheet would stay up to date while holding a hidden element.
- **`swn_fiches_generees`** is written only by the hook (`regles-hooks.ts`) and read by `fiches-regles.ts` (`ligneGeneree`): the row and the section never disagree, whoever wrote.
- **« Générer… »** (`genererFichesRegles`, GM, one transaction): for each key, a sheet that exists is rewritten **unless** the text equals the stored one and the source version is current (counted « inchangée », nothing moves); a missing one is created (type `regle`, section created with `joueursLisent: true`, no author). A GM's click is the consent, so an existing sheet is rewritten directly; the automatic paths only **propose** an update: a catalogue import at universe level, a mask or withdrawal of an element, a setting write at universe level. A system-level write files nothing: each attached universe shows « Calculée avec d'anciens réglages » and its GM files the proposal with « Proposer un recalcul ». `appliquerProposition` re-checks the source version, so an element masked between filing and applying makes the proposal `perimee`. Between a mask and the acceptance the sheet still shows the element: a sheet changes only on the GM's agreement.
- A sheet deleted is forgotten by the cascade and recreated by the next generation; a section removed while the sheet stays is recreated as a new sheet.

## Journeys

### P-19 — Design a ship (Antor, GM; Léa, Player, section author)

*Léa wants the « Vent d'Orak »; Antor creates its sheet and entrusts her with the design.*

1. Antor creates the **« Vaisseau »** sheet « Vent d'Orak » (E-8/E-9) with free sections « Histoire » and « Notes MJ »; in **E-22**, « Nouvelle conception » on that sheet, hull chosen; the section « Caractéristiques » is created, managed by the designer, and he makes **Léa** its author.
2. Léa opens the designer from the sheet (the banner link) or the « Outils » bar, where she first sees the **list** of the designs she may read, then « Vent d'Orak ». She chooses an engine, a hold, a laser and a test lance; free power and mass, price, HP and AC recalculate with each choice. A second test lance raises the blocking alert « Puissance insuffisante : −2 » which disappears when she removes it.
   - When the catalogue states the rules of the hull she sets the **crew** (prefilled with the hull's minimum), reads the speed and the armour, and sees that a fitting of too low a class for her hull raises « classe de coque 3 au moins » while a crew of 5 on a hull needing 6 only raises a watch alert and does not stop the save. A test element of mass 0,5 taken three times lowers the free mass by 1,5; a half unit too many reads « Masse insuffisante : −0,5 ».
   - A modification at a percentage of the hull reads « Ligne : 30 000 cr » and its armour change; she sets the **points exchanged** within the modification's maximum, picks the **target** of a doubling, enters her **repair skill**, and reads the watch alert « réparation 2 au moins (1 choisie) », which does not stop the save, while a doubling with no target raises a blocking alert.
   - A defence with a negative speed bonus lowers the speed by that number; a cargo per class reads the chosen hull's class; the system engine reads its reduction in the line's cost; an optimised hold lowers the free mass by a tenth (rounded up) and doubles the cargo; reinforced armour adds its value and her repair skill and takes 1 power and 1 mass; a specialised mounting takes half the power and mass of its weapon (at least 1 each); an overload taken several times adds up.
   - If an imported file states one of these fields wrongly the import report names the field with its refusal text (E-20) and applies the other rows, as in P-20.
3. She saves: the sheet (**E-9**) shows « Caractéristiques » under the « Générée par le concepteur de vaisseaux » banner linking to the tool; Léa cannot edit the text by hand.
4. Later Antor changes the jump range of the universe setting (or imports a catalogue of the universe): the design is « Calculée avec d'anciens réglages » on E-22 and E-9, its text has not moved. Léa opens it: the workshop shows the **stored** result, the banner and « Recalculer »; she confirms and the text and figures take the new calculation together. Until she does, nothing is rewritten; Roxane, who only reads, sees the banner and no button. An « Enregistrer » after an edit also brings the design up to date.
5. Antor chooses « Générer les fiches de règles… »: seven sheets of type Règle appear (« Règles — Armes », « Règles — Moteurs »…, « Exemples de vaisseaux »), each with one managed section, readable and uneditable. Run again, it updates without a duplicate. When Antor masks an element or reimports the universe catalogue with a changed weapon, the sheets it concerns **propose** their update (E-9, E-12), which he accepts or ignores. Players read these sheets with what *they* may see: a masked element is absent, and so is any example that uses it. Léa shares the ship link with Roxane, a player with no design of her own on it: Roxane reads « Étoile du soir » (Léa's second design, on a hull she may read) read-only, with « Enregistrer » and « Annuler » absent, and « Vent d'Orak » is « Page introuvable. » for her.
6. **A design saved earlier stays valid.** A line of specialised mountings carrying one target for the whole line opens without error: each installation shows that target in its own « Visée » row, totals are those shown before, nothing is rewritten until she saves; a design whose line had no target opens with the blocking alert « Choisissez l'élément visé » (« (1 installation sur 3) » when the line has several). Léa puts a weapon of class 3 on a hull of class 2: « Classe de coque inadaptée » refuses the save; she chooses a lighter weapon. She sets « dont joueurs » and « dont robots » and reads the crew cost per day and the robots' one-off cost (a robot without an automation fitting raises « Des robots exigent un système d'automatisation. »; more players than living crew, or a crew of robots only, raise the two other blocking alerts); the results show the capacities and each element's effect line. On a station there is no Spike drive to choose and the speed reads « N/A »; on another hull a speed malus reads « −1 » with « Vitesse négative : malus aux jets de Pilotage »; an auto-targeting system beyond her number of weapons is refused with « Limite dépassée : … », and an element whose mass follows the hull factor weighs a whole number per installation, rounded up. She adds a specialised mounting and chooses, in its « Visée » row, which weapon it aims at (a second row for a second installation; a second specialised mounting on the same weapon is refused with « Cet élément est déjà visé par un montage spécialisé », an overcharge may aim at it again); she adds a pretech modification, reads the components, the installation days and the Maintenance alert, makes one modification part of the hull (refit) and reads its cost. Antor changes the price divisor, the yard pace, the daily pay or the daily food on E-20 (a cadence of 0 is refused with « Valeur hors limites. »): her design is « Calculée avec d'anciens réglages »; after « Recalculer » she reads « Chantier : N jours » (`⌈price / pace⌉`) and the price « (÷2) » for a divisor of 2.

*Highlight*: budgets recalculate before her eyes, and the sheet's section stays consistent with what is calculated.

*Failure*: a recalculation that fails — « Le recalcul n'a pas abouti. Réessayez. », the text unchanged; the usage removed meanwhile — « Vous ne pouvez plus recalculer cette section. »; connection lost — « Connexion perdue. », the buttons disabled. Antor disables the designer — the sheet shows « Caractéristiques » as text with « Outil désactivé », without editing; Roxane opens Léa's « Vent d'Orak », which she cannot read — « Page introuvable. »; two concurrent writes — the second refused with « Recharger »; an invalid design — blocking alerts, « Enregistrer » refuses and explains why; Antor withdraws the hull of « Étoile du soir » from the universe or masks « Lance d'essai » — the design keeps its text, the line says « Élément retiré de cet univers » and « Enregistrer » stays disabled, or Léa still sees the masked element on her design but does not find it in her choices; a save that fails reads « L'action n'a pas abouti. Réessayez. » and keeps every value typed (a forced « Intégrées à la coque » or « Modificateurs Int + Con » out of bounds is refused by the server the same way); on a phone the catalogue is browsed in one column.

### P-22 — Put Éneria's ships through the complete designer (Antor, GM, after the build)

1. At the Mac, **the conversion script** of the private `eneria` repository reads the prototype's data and writes the catalogue (12 hulls, 6 drives, 40 fittings, 9 defences, 19 weapons, 18 modifications, 10 examples) and the 14 designs; it states for each modification what it does, never which element it aims at. It pushes them through the import API with an API token of the GM's account that reaches the universe and carries the tool `swn/vaisseaux` (E-23; P-20 steps 1 to 3: the script, the token and the report are P-20's).
2. **E-22** of « Éneria »: Antor opens a converted design and sees the reference price, HP, AC, power and mass of the prototype, the capacities and the crew costs, and the sheet's section in step. The campaign's ships are opened and checked against their sheets.
3. The ten examples carry no modification, so the book's rules of modification (components, installation days, Maintenance, refit) are read on the four campaign designs that carry some: Antor opens one, reads « Composants prétech », « Installation » and « Maintenance » and checks them against the ledger. Only if a converted design carries a specialised mounting or an overcharge does **E-22** ask which weapon each installation aims at: the choice is on the design line and the section shows it. Otherwise the step is empty, and the rule is proved on constructed designs by the construction tests.
4. The report of the conversion says « 0 non converti »; the figures replayed on the real data are the proof of B-95.

*Failure*: a rule of the book that the catalogue cannot state stops the conversion with the rule named (the ledger's row): this is what B-88 forbids to remain.

## Reference cases and the trial catalogue

The proof of the calculation is a set of **reference cases** (B-78), hand-calculated and written literally in the tests: a mismatch is a bug of the code or of the table, never a reason to adjust the test.

- The trial catalogue `src/outils/swn/exemples/catalogue-essai.json` is **invented** (three hulls: scout class 1, frigate class 2 cost 300 000, cruiser class 3 cost 1 000 000; two drives; a hold with `limite` 1; cabins; a defence; a laser; a light cannon with `classe_min` 3; a reinforcing modification; seven example designs); the universe file `catalogue-essai-univers.json` adds one weapon. Tests that need other fields write their catalogue in memory, absent from the seed, so the counts of the data-removal dialog stay true.
- The stub seed « Éneria d'essai » enables the tool for GMs and players, imports both catalogues and creates three ship sheets: « Vent d'Orak » (frigate, drive 2, hold, laser, test lance: 685 000 cr, 28 days, upkeep 34 250, free power 4, free mass 7; author Léa; its section readable by Léa and the GMs only), « Étoile du soir » (scout, drive 1, laser: 50 000 cr, 2 days; author Léa; readable by players) and « Aube de Sel » (no design yet, for « Nouvelle conception »). Roxane reads « Étoile du soir » and gets « Page introuvable. » on « Vent d'Orak ».
- Named cases: a frigate with two holds (`limite` 1) is refused with `limite_depassee`; « Vent d'Orak » plus a second test lance has free power 4 − 6 = −2. The book's own construction: 949 000 cr and 38 days (5 % of 949 000 is 47 450).
- The counts of routes and ships of the real data are read in the source files by the tests, never copied. The public repository runs the same tests on the invented fixture in CI; the real expected values are calculated once from the current tools, frozen on the private side and run in pods. None of that data — catalogues, rule sheets, expected values — enters the public repository.

## Rights and rejected options

Nothing here widens a read: the new fields are columns of the same catalogue rows under the same guards; a masked element keeps resolving for the design that carries it; a hidden element's absence from the rule sheets leaves no trace.

Rejected: rounding the hash on the line's total (the book speaks of the fitting); a « station » hull class; a free expression for a count tied to another element; one capacity field per fitting (nine columns); a stored « default crew » flag (the stored result would change under the player's feet); producing the rule sheets at the GM's level and hiding them by audience (the text would still hold the secret in `contenu` and the search index); keeping `version_importee` on the import of designs (the replay writes what it carries, as every import does).
