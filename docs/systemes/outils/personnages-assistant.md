# Characters: the assistant and the MCP door

Every gesture of the character sheet (E-45) and of the creation (E-46), asked of the assistant (E-12) or made by an agent through the MCP door, with the rights of the account and nothing more (B-187, R-14, P-57). The assistant's panel: [membre.md](../assistant/membre.md); the MCP door: [mcp.md](../assistant/mcp.md); what each gesture does and refuses: [personnages-jeu.md](personnages-jeu.md), [personnages-monter.md](personnages-monter.md), [personnages-equiper.md](personnages-equiper.md), [personnages-creer.md](personnages-creer.md), [personnages-gerer.md](personnages-gerer.md); the level progression, and a catalogue without one: [personnages-progression.md](personnages-progression.md). The slice's decisions `AD-personnages-assistant-1` to `8` are at the end of this page.

## The tools

Twenty-two, the same at both doors, offered to every member of the universe who reaches the tool. `personnage` is a character's id, its key, or its name.

| Tool | Parameters | Route, guard |
|---|---|---|
| `swn_personnage_lister` | none | `GET /`: the characters the caller reads, and whether they have a draft |
| `swn_personnage_lire` | `personnage` | `GET /:pid`, `lire`: the view, with its counters, its options and their reasons |
| `swn_personnage_journal` | `personnage`, `avant?` | `GET /:pid/journal`, `lire` |
| `swn_personnage_catalogue` | `nature`, `cle?`, `personnage?`, `ligne?` | `GET /catalogue`; see below |
| `swn_personnage_calculer` | `personnage` or `editions`, `depuis?`, `actions?` | no route: computes, writes nothing |
| `swn_personnage_brouillon_lire` | `etape?` | `GET /brouillon`: the caller's own draft, what is left at each step, what the step offers |
| `swn_personnage_brouillon_journal` | `avant?` | `GET /brouillon/journal`: the caller's own lines |
| `swn_personnage_jouer` | `personnage`, `version_jeu`, `etat_jeu` (whole, as read) | `PUT /:pid/jeu`, `jouer` |
| `swn_personnage_monter` | `personnage`, `version`, `action`: `passer_niveau`, `annuler_niveau`, `acheter`, `annuler_achat`, `choisir_talent`, `poser_des_pv`, `poser_pv`, `prendre_technique_gratuite`, `retirer_technique_gratuite` | `POST /:pid/actions`, `monter` |
| `swn_personnage_equiper` | `personnage`, `version`, `action`: `ajouter_objet`, `retirer_ligne`, `changer_quantite`, `renommer_objet`, `ajouter_mod`, `retirer_mod`, `changer_credits` | `POST /:pid/actions`, `equiper` |
| `swn_personnage_changer_creation` | `personnage`, `version`, `edition`, `efface?` | `POST /:pid/actions`, `modifier_creation` |
| `swn_personnage_relancer` | `personnage`, `version`, `jet`: `pv_niveau`, `attributs`, `historique`, `gain`, `pv_depart`; `des?` | `POST /:pid/actions`, `relancer` |
| `swn_personnage_identite` | `personnage`, `version`, any of `nom`, `notes`, `portrait` (a file's id or `null`) | `PATCH /:pid/identite`, `identite` |
| `swn_personnage_supprimer` | `personnage`, `confirme?` | `DELETE /:pid`, `supprimer` |
| `swn_personnage_xp` | `personnage`, `version`, `ajout` | `POST /:pid/xp`, `xp` |
| `swn_personnage_lier_joueur` | `personnage`, `joueur` (a member's name or `null`) | `PUT /:pid/joueur`, `lier` |
| `swn_personnage_lier_fiche` | `personnage`, `fiche` (a sheet's key or id, or `null`) | `PUT /:pid/fiche`, `lier` |
| `swn_personnage_libre` | `personnage`, `version`, `libre` | `PUT /:pid/libre`, `libre` |
| `swn_personnage_base` | `personnage`, `version`, `base` | `PUT /:pid/base`, `importer` |
| `swn_personnage_creer` | `joueur?` | `POST /`, `creer`: makes the character of the caller's draft |
| `swn_personnage_brouillon_enregistrer` | `editions`, `etape?`, `recommencer?` | `PUT /brouillon`, `creer` |
| `swn_personnage_brouillon_abandonner` | none | `DELETE /brouillon`: the caller's own draft |

`supprimer`, `lier_joueur`, `lier_fiche`, `creer` and the draft take no counter, as their routes. A write that changes nothing answers `{inchange: true}`, without event.

**Reading the catalogue.** `nature` is one of the nine. Without `cle`, a line per entry: `{cle, nom, resume}`, with `prix` or the catalogue's price text for `equipement`; with `cle`, the whole entry, its text included. With `personnage` and `nature: 'equipement'`, each line gains `acheter` and `ajouter`, accepted or refused with the reason, as on the « Équipement » tab; with `ligne` besides, the answer is the mods that line can take. A hidden entry is left out for a player, the progression excepted (AD-personnages-progression-4). `progression` has one line, its `resume` the summary E-20 shows (« niveaux 1 à 10 · talents aux niveaux 2, 4, 6 et 9 »); with `cle: 'progression'`, its five fields: the table of experience, the costs, the levels that give a talent.

**Computing without writing.** `calculer` starts from a character (its history, experience, credits) or from a list of creation `editions` — from nothing, or from the caller's draft with `depuis: 'brouillon'` —, applies them, then `actions` of a level or of the equipment, and answers the sheet (`fiche`), `etapes` (what is left), `efface` (what an edition took off), `options` and `problemes`. From `editions`, levels pass without experience, as with « Modification libre ». At most 100 editions and 50 actions; the first one refused stops there, named by its rank, with its words.

**Building a character.** The draft takes `editions`, the closed list of the creation (AD-personnages-creer-1), applied one after the other on the draft as stored, then saved whole. The answer says what was taken off, what is left at each step, and what the step offers. `recommencer: true` starts from nothing. When nothing is left, `swn_personnage_creer` makes the character.

**Dice.** An agent never makes a die up: it passes the dice the person gives, or `lancer: true` in place of the dice, and the server rolls. As « Lancer pour moi » on the screen, a roll is only for dice that have no value yet: otherwise « Ces dés sont déjà posés. », except for who may « Relancer ». `calculer` rolls nothing.

**A catalogue without a progression** (B-217). Nothing that computes answers, and the cause is said in one sentence: « La progression n'est pas au catalogue. ».

| Tools | Answer |
|---|---|
| `lire` | the view as the route gives it: `manque: 'progression'`, `fiche: {}`; the name, the experience, the credits, the notes are there |
| `lister`, `journal`, `brouillon_journal` | unchanged; the list keeps the last level and class computed |
| `catalogue` | unchanged without `personnage` (no line for `progression`); with `personnage`, refused with the sentence, no offer being computed |
| `calculer` | refused with the sentence, before any edition or action |
| `brouillon_lire` | the choices as stored; each step not done, the sentence for all that is missing; no offer |
| `jouer`, `monter`, `equiper`, `changer_creation`, `relancer`, `identite`, `xp`, `libre`, `base`, `creer`, `brouillon_enregistrer` | refused with the sentence as the route refuses, after the right, the form and the counter; nothing written, no die given in the answer |
| `supprimer`, `lier_joueur`, `lier_fiche`, `brouillon_abandonner` | unchanged |

No tool loads a catalogue: it comes in by E-20 or by a script ([personnages-import.md](personnages-import.md)).

## Roles

The guard of the screen answers, once, whatever the door (AD-personnages-5); the assistant and the MCP door have no Player mode: a GM is a GM there.

| Tool | Linked player | GM | Another member |
|---|---|---|---|
| `lister`, `catalogue`, `calculer` from `editions` | yes (his characters) | yes (all) | yes (his own) |
| `lire`, `journal`, `calculer` and `catalogue` with a `personnage` | yes | yes | « Introuvable. » |
| `jouer`, `monter`, `equiper`, `changer_creation`, `identite`, `supprimer` | yes | yes | « Introuvable. » |
| `xp`, `lier_joueur`, `lier_fiche`, `libre`, `relancer`, `base` | refused | yes | « Introuvable. » |
| the four tools of the draft, `creer` for oneself | yes | yes | yes |
| `creer` for another member or for nobody (`joueur`) | refused | yes | refused |

*Refused*: « Vous ne pouvez pas modifier ce personnage. », as on the route. An account without a role in the universe, or a universe where the tool is off, has none of these tools. At the MCP door a `lecture` token lists the seven reads; a write called by its name answers « Introuvable. », as the other write tools of a game-system module.

## In the assistant (E-12)

No new screen. Below the answer, one « Écrit par l'assistant » block per write, in the order of the writes, with its words and « Ouvrir »:

| Write | Words after « Marta Venn : » | « Ouvrir » |
|---|---|---|
| `jouer` | « état de jeu modifié » | the character (E-45) |
| `monter` | « passage au niveau 3 », « niveau 3 annulé », else « niveau 3 modifié » | the character |
| `equiper` | the journal's words: « Objet acheté : Carabine d'essai (−300 cr) » | the character |
| `changer_creation`, `base` | « création modifiée », « base importée posée » | the character |
| `relancer` | « dés relancés par le MJ » | the character |
| `identite` | « identité modifiée » | the character |
| `xp` | « XP donnée (+3) », « XP donnée (−2) » | the character |
| `lier_joueur`, `lier_fiche` | « joué par Hugo » or « sans joueur »; « fiche reliée » or « fiche déliée » | the character |
| `libre` | « modification libre posée », « modification libre levée » | the character |
| `creer` | whole: « Personnage « Marta Venn » créé » | the character |
| `supprimer` | whole: « Personnage « Marta Venn » supprimé » | — |
| `brouillon_enregistrer` | whole: « Brouillon de personnage enregistré » | the creation (E-46), which asks « Reprendre votre personnage en cours ? » |
| `brouillon_abandonner` | whole: « Brouillon de personnage abandonné » | — |

| State | What shows |
|---|---|
| a read or a computation | no block: the answer is in words |
| a write refused | no block; the assistant repeats the refusal's words, those of the screen: « Vous ne pouvez pas modifier ce personnage. », « Il vous manque 250 crédits. », « Il reste à choisir : … » (`creer` before the end); without a draft, « Vous n'avez pas de brouillon de personnage. » |
| the catalogue has no progression | a computation, a question whose answer is a computed figure (« Combien de PV max a Marta ? »), or a write that computes: no block; the assistant says « La progression n'est pas au catalogue. », that nothing was written, and that a GM imports it in the settings of the universe, tab « Outils »; it gives no computed figure in its place. What is still read (name, experience, credits, journal) is told as usual; the level and the class may be told from the list, as the last ones computed; a write that computes nothing (`supprimer`, `lier_joueur`, `lier_fiche`, `brouillon_abandonner`) has its block as usual |
| a write that changes nothing | no block; the assistant says that nothing had to change |
| the character's page or the list is open behind the panel | it reads again as soon as the answer comes: the new figures show without a reload; a deleted character leaves « Page introuvable. ». A gesture of the page still being sent goes first. The page stays as it was, and usable, until the new reading is there; a text being typed and an open dialog stay, with the new counter; a reading that fails leaves the old content shown and usable, under that screen's own message + « Réessayer »: « Impossible de calculer ce personnage. » on the page, « Impossible de charger les personnages. » on the list, « Connexion perdue. » offline; a reading that finds no progression turns the page to that state ([personnages-progression.md](personnages-progression.md)) |
| the creation (E-46) is open behind the panel | the same: it shows the draft the assistant saved, at its step, without asking « Reprendre… »; a choice being saved goes first; draft abandoned or made into a character: « Ce brouillon n'existe plus : il a été créé ou abandonné ailleurs. » + « Tous les personnages » shows at once at the top of the tab, without waiting for « Créer »; the choices stay shown, and a new one writes the draft again (the message and its link then leave), as in [personnages-creer.md](personnages-creer.md) |
| the assistant fails after a write (« Je n'ai pas pu répondre — réessayer ») | no block, the panel's rule; what was written is written: the page behind reads again on a failure too, and « Journal » says it. « Réessayer » sends the question again: the assistant reads the journal before it writes a second time |
| the sheet changed since the assistant read it | refused « Cette fiche a changé »; the assistant reads again, then does it once more |
| two characters of the same name | « Plusieurs personnages portent ce nom. »: the assistant asks which one |
| « Ouvrir » on a character gone or taken away since, or with the tool turned off since | « Page introuvable. » |
| « Ouvrir » on a draft made or abandoned since | E-46 with nothing chosen, as without a draft; on E-46 already, nothing moves |
| long content | a name of 80 characters wraps in the block; the XP of a whole group is one block per character, in the thread that scrolls |
| loading, offline, failure of the assistant | the panel's own states, unchanged |

**A deletion is confirmed.** Without `confirme: true`, `supprimer` deletes nothing and answers the words of the screen's dialog (`confirmation_requise`): « Supprimer Marta Venn ? Le MJ pourra relire son contenu pendant 30 jours. La fiche de la base n'est pas touchée. ». The assistant asks them in the conversation; it passes `confirme` once the person has said yes, and does nothing on a no.

**A GM in Player mode** keeps a GM's assistant (AD-74): it may write a character that the page, in Player mode, answers « Page introuvable. »; the block shows, and « Ouvrir » gives that same answer until Player mode is left. **With the tool turned off**, the assistant has none of these tools and says it cannot; the blocks already in the thread stay.

## Criteria

Marta Venn is Léa's; Orlan Pike is « Sans joueur »; Mira is the GM, Roxane a player linked to neither. A refusal is proven on the tool's result, at its door; on the screen, by the absence of a block.

- Given Léa on Marta's page, when she asks « Enlève 4 PV à Marta », then the page shows four less, « Marta Venn : état de jeu modifié » + « Ouvrir » shows, and « Journal » says « assistant ».
- Given Léa, when she asks « Donne 3 XP à Marta », then no block shows and the result says « Vous ne pouvez pas modifier ce personnage. »; given Mira, then « Marta Venn : XP donnée (+3) ».
- Given Roxane asking about Marta, then the result is « Introuvable. », as for a name nobody has.
- Given « Calcule un Expert de niveau 2 », then the figures are the module's, no block shows, and neither a character, a draft nor a line of the journal is written.
- Given Léa with 350 credits asking to buy the rifle, then « Marta Venn : Objet acheté : Carabine d'essai (−300 cr) »; a second time, then no block and « Il vous manque 250 crédits. ».
- Given Léa asking for the hit points of a new level without giving dice, then the server rolls them once; asked again, then « Ces dés sont déjà posés. ».
- Given Léa who builds a character by the assistant, then « Brouillon de personnage enregistré » + « Ouvrir » leads to E-46 and « Reprendre » opens it with those choices; once complete, « Personnage « … » créé » leads to it; asked for Roxane, refused; asked by Mira for Roxane, created and Roxane's.
- Given two writes asked in one message, then two blocks, in their order.
- Given Léa asking to delete Marta, then nothing is deleted and « Supprimer Marta Venn ? … » is what the tool answers; confirmed, then a block without « Ouvrir », and her page behind says « Page introuvable. ».
- Given Léa on E-46 while the assistant saves a choice in her draft, then the tab shows it; given the draft abandoned by the assistant, then « Ce brouillon n'existe plus : il a été créé ou abandonné ailleurs. ».
- Given an answer that fails after four hit points were taken off, then the panel says its error without a block and the page behind shows the new figure.
- Given Mira in Player mode asking 3 XP for Orlan, then the block shows and « Ouvrir » says « Page introuvable. »; given the tool turned off, then the assistant has no `swn_personnage_*` tool.
- Given a catalogue without a progression, when Léa asks « Calcule un Expert de niveau 2 » or « Enlève 4 PV à Marta », then no block shows, the result says « La progression n'est pas au catalogue. » and Marta keeps her hit points; given the progression imported, the same questions are answered.
- Given an agent with a token of Léa, then every answer is the one Léa gets on the screen, and the journal names the token.

## Decisions

- **AD-personnages-assistant-1 — One tool per route, `POST /:pid/actions` in four, and the body of the route.** Binds: AD-personnages-11, 15, B-187. Prevents: a gesture missing at a door, a door with a gesture the screen has not, a second writer. Rule: `src/outils/swn/assistant-personnages.ts` (beside the pure module, never inside) exports `outilsPersonnages(ctx)`, the closed list above, the `outilsAssistant` of `swn/personnages`; the services are loaded at the call, as in `assistant-vaisseaux.ts`. A write tool calls the service function of its route with the route's body and the counter where the route takes one (jouer, the four action tools, `identite`, `xp`, `libre`, `base`); each of the four action tools accepts its own family alone (`action_inconnue`). The schemas are strict objects; an action, an edition or a roll is a union on its type, so that the agent reads the fields it takes. *Rejected:* one tool for the whole action route (thirty gestures in one description, a player offered « Relancer »); the draft's `choix` written whole by the agent (it would have to compose what `appliquerCreation` composes for the screen).
- **AD-personnages-assistant-2 — A character, a member, a sheet are named as the agent knows them, among what the caller reads.** Binds: AD-74, AD-personnages-socle-3, AD-146. Prevents: a hint that a hidden character exists. Rule: `personnage` in digits is an id, else a key, else a name folded (accents, case) **in the list of that caller**: none « Introuvable. », several « Plusieurs personnages portent ce nom. » (`plusieurs`). `joueur` is a name among `listerMembres`, `fiche` goes through `resoudreFiche`; unknown, the route's own refusal with its `champ`. Account, universe and role are never parameters.
- **AD-personnages-assistant-3 — `calculer`, the draft and the offers go through the module's functions, never a rule of the tool.** Binds: AD-personnages-1, 2, AD-personnages-creer-1, 2, 3, AD-personnages-equiper-2. Prevents: a rule written for the agent, a simulation that leaves a trace. Rule: `calculerPersonnage(db, acteur, universId, entree)` in `services/swn/personnages.ts` resolves catalogue and settings as the view does, and composes `appliquerCreation`, `appliquerAction` and `calculer` on a copy: no `ecrire`, no event; `peut(lire)` with a character, a role in the universe otherwise; an element hidden from the caller is an unknown one, as in AD-personnages-monter-9. `brouillon_enregistrer` runs `relireCreation` then `appliquerCreation` for each edition on the stored draft, and calls `enregistrerBrouillon` once with the result: an edition refused writes nothing. `offresCreation`, `etapesCreation`, `offresEquipement` and `offresMods` give the offers.
- **AD-personnages-assistant-4 — Every tool is offered, the guard alone refuses.** Binds: AD-personnages-5, 15, AD-mcp-2, AD-outils-5. Prevents: « Introuvable. » at a door for what the route refuses. Rule: `portes: ['assistant', 'mcp']` on the twenty-two, for a player as for a GM; at the MCP door the fifteen writes are listed for an `ecriture` token alone, `OUTILS_ECRITURE_MCP` unchanged. One adapter turns an `ErreurService` into `{ok: false, erreur, code, champ?}`: `introuvable` → « Introuvable. », any other → its message and `detail ?? code` (`personnage_modifie`, `action_refusee`, `credits_insuffisants`, `niveau_rompu`, `choix_retires`, `brouillon_absent`, `creation_incomplete`…); a schema failure is « Paramètres invalides. ».
- **AD-personnages-assistant-5 — The server rolls for the agent.** Binds: AD-personnages-8, AD-personnages-monter-5, R-10, B-196. Prevents: dice invented by a language model, a second « Lancer pour moi ». Rule: where a die is expected (`poser_des_pv`, the rolls of `relancer`, the editions `des_attributs`, `de_historique`, `gain`, `de_pv`, `paquetage`), `lancer: true` replaces it: the tool rolls with `lancer` of `des.ts` on a source given by `ctx` (tests fix it) and passes the dice to the service as if typed; the result gives them. With a value already there and without `peut(relancer)`: `des_deja_poses`, « Ces dés sont déjà posés. ». This is the door's « Lancer pour moi », offered once as the screen offers it; it locks nothing: a die given stays accepted at any time, as a typed one, and the journal says by which door (AD-personnages-8). `calculer` refuses `lancer` (`invalide`): a roll that no line keeps could be drawn until it pleases.
- **AD-personnages-assistant-6 — Events, blocks, and the page behind.** Binds: AD-76, E-12, AD-personnages-14, AD-personnages-equiper-5. Prevents: a second design of block, a page that shows the hit points of before. Rule: four events, `personnage_cree`, `personnage_modifie`, `personnage_supprime`, `brouillon_modifie`, with `cible: {type: 'personnage', personnageId, ouvrir: 0 | 1}` or `{type: 'brouillon', ouvrir: 0 | 1}`; the words are the server's, from one table of the tool's file, `resumerEquipement` for the equipment; none for a write that changed nothing. In the browser all four are `Ecriture`, and `lienDe` gains the two targets (none with `ouvrir: 0`: deleted, abandoned). `fil.ts` exports `surPersonnageEcrit(f)`, as `surDirectionEcrite`, called when an answer carries one of the four and when a request fails: the character's page, the list and E-46 read again. The door sets the journal's origin around the call (`sousOrigine`), never the tool.
- **AD-personnages-assistant-7 — The tool brings its skill; proof.** Binds: AD-agentique-2, R-14. Prevents: an instruction for one game system in the text of every universe. Rule: `elements-agentiques.ts` gains the skill `personnages` (scope `swn/personnages`): read before writing and pass the counter read, never invent a figure or a die, ask before a deletion, read the journal before doing again what a failed answer may have done, how a character is built step by step; the delivered instruction `base` does not change. **Proof**: one table written by hand from AD-personnages-5, played for every write tool by Léa, Mira and Roxane on Marta and on Orlan, through the route, `catalogueDe` and `POST /mcp/:univers`: the same outcome at the three; each accepted write read back in the journal with its door; `calculer` against the module on a creation of the invented Expert, every table counted before and after; a source scan holds the list of tools to the routes registered. On screen, on the stub, the page behind reads again.
- **AD-personnages-assistant-8 — Without a progression the tools say it as the routes do, and `calculer` refuses.** Binds: B-217, AD-personnages-17, AD-personnages-progression-2, 3, 4, AD-personnages-creer-10. Prevents: a figure given by the language model where the module gives none; an empty sheet taken for a character without skills; one absence under two codes, by the door. Rule: `lire` returns the route's view untouched, `manque` included. Wherever the tool would run the module itself, it reads `indexer(catalogue).progression` first and, when `null`, refuses with the module's constant and the code `progression_absente`: `calculerPersonnage` (after the reading of the character and the form), `catalogue` with a `personnage`, `brouillon_enregistrer` after the form and before the first edition: `appliquerCreation` alone would say `action_refusee` where `PUT /brouillon` says `progression_absente`. A `lancer: true` is then not judged « déjà posés »: it goes to the service, whose refusal comes back without the dice. The other writes pass the service's refusal through the adapter of AD-personnages-assistant-4. `brouillon_lire` adds nothing: `etapesCreation` carries the sentence at each step and `offresCreation` offers nothing. The skill says to repeat the cause, that a GM imports the progression in the settings of the universe, tab « Outils », and never to compute in its place. *Rejected:* `calculer` answering `ok` with `manque` (nothing was computed: an empty sheet under `ok` reads as a result).
