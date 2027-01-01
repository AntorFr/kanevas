# Characters: E-45 levelling

The level-up on the character sheet (E-45) and the rules mark of its header. The rest of the screen: [personnages-ecrans.md](personnages-ecrans.md); in play: [personnages-jeu.md](personnages-jeu.md). Decisions `AD-personnages-monter-1` to `9`: [personnages-tranches.md](personnages-tranches.md). Recipe and tests: « Recipe of a level » in [personnages-ecrans.md](personnages-ecrans.md). In the code, chiefly: `montee.tsx`, `action-niveau.ts`, `FournisseurEnNiveau.tsx`, `talents-niveau.tsx`, `pv-niveau.tsx`, `en-niveau.ts`, `bandeau-etapes.tsx`, `carte-talent.tsx`, `marque-regles.tsx` and `barre-xp.tsx` of `frontend/src/outils/swn/personnages/`; `actions.ts`, `options.ts`, `etapes.ts`, `problemes.ts`, `calcul.ts` (the replay) and `marcheur.ts` (the random walker) of `src/outils/swn/personnages/`; `agirPersonnage` of `src/services/swn/personnages.ts` behind `POST /:pid/actions` (`src/outils/swn/routes-personnages.ts`).

**What decides what.** The reference mockup `docs/maquettes/e45-fiche-personnage.html` (accepted by Monsieur on 2026-12-17) decides what one **sees**; this page decides what **exists and does what**. Its views of the level: `?montee=1` (a level in progress, a purchase made), `?montee=1&cas=a-lancer` (dice still to roll), `?montee=1&cas=psy&onglet=talents` (a free technique due), `?montee=1&qui=mj` (the GM), `?menu=regles` and `?regles=pb&menu=regles` (the mark); each with `&theme=light` or `dark`. Every option, reason, step and problem comes from the module: the screen computes none.

## Parts

| Part | What the person does |
|---|---|
| Header, rules mark | under the class line, for every reader of the sheet: « ✓ Conforme aux règles » (green outline) or « ⚠ N problèmes de règles » (« ⚠ 1 problème de règles »; red outline); a tap opens its text in place (« The rules mark » below); absent when the view's `problemes` is `null` |
| Header, experience | « N / M XP », M the total the next level asks, over a thin bar filled in proportion; beside it « encore K XP pour le niveau N+1 », or « niveau N+1 atteint ». At level 20 (the history's bound): « Niveau maximum », a full bar, never « Passer au niveau » |
| Header, buttons | « Passer au niveau N+1 » (primary) once the experience reaches it **or** while « Modification libre » is set — absent all the same on a broken level or with an entry missing from the catalogue (« States »); « Changer les choix du niveau N » (ghost, N the last level gained) when at least one level was gained. Both show side by side when both apply; both are hidden while the banner is open. While « Modification libre » is set, a neutral pill « Modification libre » shows to every reader |
| Level-up banner | between the header and the tabs, sticky under the stub banner and the frame's header (its banners included), in every tab. « Passage au niveau N »; the steps (below); one box per kind of points (below); « C'est fini »; « Annuler le passage au niveau N » |
| Attributes | under an attribute whose « +1 » is offered: « +1 · N pts » and what it changes (« le modificateur passe à +1 » in green, or « le modificateur ne change pas » in the third ink). Bought: its box on the « new » ground, « 13 → 14 » and « annuler » |
| Skills | on the row, before the dots: « +1 · N pts » (« apprendre · N pts » for a skill not learnt); its cost in detail in the row's « ? » (« passer au niveau 2 : 3 pts (1 Expert + 2 libres) »). Not takeable: the reason in italics in the third ink (« il faut 2 points, il en reste 1 »). Bought at this level: the whole row on the « new » ground, the dot just bought in the level-up colour, « annuler » |
| « Pouvoirs psy » tab (psychic only) | the disciplines and the techniques the module lists: « +1 · N pts » on a discipline, « Acheter · N pts » on a technique, the reason of a refused one (« en prendre une gratuite au lieu de l'acheter »), « annuler » on what was bought at this level. The disciplines are also rows of « Compétences », with the same button |
| « Talents et classe » tab | at a level that gives a talent, the block « Talents » (help « niveau N : un talent à prendre ») becomes a grid of **cards**; else it stays the socle's list. In both cases, the free techniques due sit under the talents (below) |
| Health (at a level) | the dashed amber box « Points de vie du niveau N » (« ✓ » once they are known): one field per die, « Lancer pour moi » while the dice have no value, « Saisir le maximum directement », the calculation written; the GM's « Relancer » once they have one, in the place of « Lancer pour moi »; neither when the module refuses any die (« The dice » below) |
| Tabs | the amber pill « à faire » on « Talents et classe » while the talent or a free technique is left |
| Journal | « Niveau N passé », « Niveau N annulé », « Achat : Visée-1 », « Achat annulé : Visée-1 », « Talent pris : Sportif », « Dés de PV du niveau N posés », « PV du niveau N saisis », « Dés de PV du niveau N relancés par le MJ », « Technique gratuite prise : … », « Technique gratuite retirée : … » |

**The steps**, in the mockup's order: « Points de vie », « Un talent » (only when the level gives one), « Les points de compétence », « Une technique gratuite » (« N techniques gratuites »; only when due). Each is a numbered amber pastille that turns green with « ✓ » once done. The talent and the free technique carry a link « choisir » while they are left, which opens « Talents et classe ». The module says what is done (`etapesNiveau`): the points are done once a purchase was made at this level or nothing is offered any more — points left are kept for the next level (rule 8); a step for which the module offers nothing is done, so that a level can be finished; « Points de vie » is the exception, done only once dice or a maximum are posed: on a broken level, or with an entry missing from the catalogue, a level that has neither keeps « C'est fini » inert: undoing the purchase that broke it, where « annuler » offers it (« Retirer » for a free technique), or undoing the level, gets out. A step left is **never red** and hides no option.

**The boxes of points**: « libres » (« toute compétence »), « Expert » (« compétence non psy, hors combat »), « psy » (« pouvoirs psy »), « <compétence> » (« posés par un talent »). A box exists when its kind exists for the character; at 0 it fades. Free points kept from an earlier level are in « libres ».

**The gestures of a level live with the banner**: while it is closed, the sheet reads as in play — no purchase, « annuler », card to take, « Prendre gratuitement », « Retirer », dice box nor « Relancer » —, and « Changer les choix du niveau N » brings them all back, for the GM's « Relancer » on a finished level too. **The banner opens** after « Passer au niveau N » or « Changer les choix du niveau N », and at the opening of the page when the last level has a step left. **« C'est fini »** (primary) shows from the start, inert while a step is left (its description says « Il reste des étapes », the pastilles still amber say which), and closes the banner in the page's memory: it writes nothing. **« Annuler le passage au niveau N »** asks « Annuler le niveau N ? Ses points de vie et ses achats seront effacés. »; the banner of level N−1 then opens, whatever its steps, so that one can go back level by level (B-194); after the first level gained, it closes.

**The talent cards.** Filters « Tous / Monter un talent / Combat / Hors combat »; one that leaves no card says « Aucun talent de ce genre à prendre. ». A card: name, one-line summary, « ? » (the whole text), « Prendre ». A repeatable talent (« Spécialiste ») and one with several bonus skills ask the skill on the card first. A card that cannot be taken is in the third ink with its reason; a talent at its highest level is not offered. The talents already held stay in the grid, outlined green, « ✓ pris au niveau N » (« ✓ pris » for an imported base). Once the level's talent is taken, the other offers leave: its card comes first with « ✓ pris au niveau N », the effect of its bonus skill (« +3 points vers Visée ») and « Choisir un autre talent ».

**The free techniques.** Under the talents: « Technique gratuite — une à prendre en <discipline> », the list the module offers, « Prendre gratuitement » on each until the due is met, then the chosen one on the « new » ground with « Retirer ». One is due when a **discipline gains a level** at this level, not because a level is passed; a wild psychic's power is offered the same way (« Pouvoir du Psychique sauvage »). Undoing the discipline's purchase removes the free technique it gave, and the step with it.

**The dice.** « Lancer pour moi » rolls in the page and sends the dice, as if typed; the calculation then reads « 5 + 2, CON +0 = 7 : le maximum passe de 7 à 11 (+2 par niveau : Guerrier) » or « … = 17 : pas plus que 18, le maximum gagne 1 → 19 ». The fields stay editable (sent, once all are filled, when the focus leaves the row of dice or on Enter), « Les dés restent modifiables ; chaque changement va au journal. ». « Saisir le maximum directement » replaces the dice by one field, and « Revenir aux dés » comes back; typing one drops the other. When the module refuses any die or maximum — a broken level (« The rules mark » below), or a history naming an entry missing from the catalogue —, « Lancer pour moi » and « Relancer » are absent, the fields are inert and the box gives the refusal's line (the problem's line on a broken level).

## The rules mark

Opened, it says one of two texts, in a small panel anchored under the mark (a tap outside, Escape or a second tap closes it):

- conforming: « **Conforme aux règles** — Chaque niveau tient sur le catalogue et les règles d'aujourd'hui. Les niveaux d'avant une base importée ne sont pas vérifiés. »;
- broken: one line per problem in the module's words (« Le niveau 3 achète Bagarre-0, qui n'est plus possible. »), then « Le catalogue ou la règle maison a changé depuis ce niveau. Annulez les niveaux jusqu'à celui-là (« Annuler le passage au niveau N »), ou demandez au MJ de rétablir la règle. Jouer à la table n'est pas touché. »; when the problem is a choice of the creation, the second sentence is « Changez ce choix dans l'onglet « Création », ou demandez au MJ de rétablir la règle. » ([personnages-creer.md](personnages-creer.md)).

The panel is the mark's only explanation: no hover text (B-189). The mark is absent in creation mode (built by `creer`) and is never printed. While a problem stands, the module offers no purchase at the level: every option is greyed with the problem's line as its reason, no die is offered or typed (« The dice » above), « Passer au niveau » is hidden, and « Changer les choix du niveau N » and the undoing gestures stay.

## Roles

One guard (AD-personnages-5); a control is never shown greyed to whom has not the right.

| Account | Rules mark | « Passer au niveau », banner, purchases, talents, dice, « Lancer pour moi », undoing | « Relancer » |
|---|---|---|---|
| Linked player | reads | yes (with the experience, or while « Modification libre ») | absent |
| GM outside Player mode | reads | yes, on every character of the universe | yes |
| GM in Player mode, on a character linked to them | reads | as the linked player | absent |
| GM in Player mode, on another character | — (« Page introuvable. ») | — | — |
| Anyone else | — (« Page introuvable. ») | — | — |

« Donner de l'XP » and « Modification libre » are the GM's menu ([personnages-gerer.md](personnages-gerer.md)).

## States

| State | Text and behaviour |
|---|---|
| no progression in the catalogue | the sheet's error state, no header, banner nor mark; a level action refused for it (400 `progression_absente`) makes the page read the view again ([personnages-progression.md](personnages-progression.md)) |
| loading | the page's own (« Chargement du personnage… »); the banner comes with the view |
| saving | the button pressed is busy; the other writes of the level wait: one action at a time |
| server error (500) | at the top of the banner (under the sheet's header when it is closed): « Impossible d'enregistrer ce choix. » + « Réessayer », which sends the same action again; nothing written |
| refused by the module | the module's reason in the banner (« Il manque 2 XP pour le niveau 3. »); nothing written. Never met through an offered button (B-177) |
| conflict | « Cette fiche a changé » + « Recharger » at the top of the page; nothing written; the banner stays open on the new values |
| refusal | « Vous ne pouvez pas modifier ce personnage. » at the top of the page; the banner closes, the controls of a level disappear |
| offline | after a write with no answer, or when the application loses the connection (any request that does not reach the server, a read included, or the browser's `offline` event, ignored in the wrapping app): « Connexion perdue — rien n'a été enregistré. » + « Vérifier la connexion » (reads the view again) at the top of the banner (under the sheet's header when it is closed), and the line « Hors connexion : les choix du niveau attendent la connexion. »; every control of the level that writes is disabled (the play counters keep their own « Réessayer »; the button of an open confirmation of « Annuler le passage au niveau N » follows the application's state of the connection alone, so it is active again once that loss ends, even while the level's messages stay), and the messages stay, until the `online` event or a successful « Vérifier la connexion »; a loss that no write of the level met also ends as soon as another request reaches the server, the application's `/healthz` probe included; « C'est fini » stays. With the banner closed, such a loss with no write of the level left unanswered shows the page's « Connexion perdue. », and the header's level buttons that write are disabled. Nothing is kept to send later: this replaces, for a level, the « Réessayer » of play |
| step left | an amber numbered pastille, « C'est fini » inert; every option still shown |
| invalid die | « Un dé va de 1 à 6. » under the field; a maximum that is not a whole number of at least 1: « Saisissez un nombre entier. »; nothing sent |
| no talent at this level | no « Un talent » step, no pill for it, the socle's list of talents |
| nothing left to buy | no purchase button, each skill with its reason; the boxes say what is left, kept for the next level |
| broken level | no purchase, card or die offered: each gives the problem's line; « annuler », « Retirer » and « Annuler le passage au niveau N » stay (« annuler » and « Retirer » are inert with the problem's line when a fault would be left) |
| nothing gained yet | no « Changer les choix », no banner |
| long content | 40 cards: a grid that wraps; a name of 60 characters wraps in its card; 30 skills: one list; the banner never more than its two rows |
| catalogue entry missing | the sheet without the mark (`problemes` is `null`): nothing is said to conform. The route refuses every addition at the level: a refused skill or talent card gives the line « … absente du catalogue », no attribute is offered, « Passer au niveau » is absent and the dice box is as on a broken level (« The dice »); « Annuler le passage au niveau N » stays. For the two gestures the screen cannot read from `options`, the view carries `gestes_niveau: {passer, refus_pv}`, judged by `appliquerAction` (AD-personnages-2) whatever the cause of the refusal: `passer` says the route would pass a level, the experience aside (the screen adds the experience or « Modification libre »); `refus_pv` is the line that refuses the dice, or `null` when they are accepted or no level is in progress. An object of the equipment is no such entry ([personnages-equiper.md](personnages-equiper.md)) |

## Look and components

The colours, faces and shapes are the mockup's and `docs/charte.md` « Tokens and components of `kanevas-personnages-allure` »: the banner, the purchase buttons and the « new » ground are **amber and pale yellow by Monsieur's decision of 2026-12-17**; a GM control keeps `--mj` and says « MJ » (« Relancer » as « Menu du MJ »). Every file that reads `--pj-*` stays in `frontend/src/outils/swn/personnages/`; `frontend/src/ui/` never names one. The specs of `BandeauEtapes`, `CarteTalent`, `MarqueRegles`, `BarreXp`, the `achat` button and the « new » states are in the charter.

**Room and touch.** Tablet first: at 834 px the banner has two rows — title, steps and actions; then the boxes — and stays under 230 px high; at 700 px under 270 px. In a narrow skill list the name keeps its line: under 520 px of list, a row with a written reason puts its buttons and the reason under the name; under 390 px, any row with buttons does. Under `pointer: coarse` every command of the level is a target of at least 44 px. The banner never hides what has the focus: while it is shown, `scroll-padding-top` equals its height. Scrolled to its end, no command of the page is covered by the folded « Derniers jets », the assistant's button or the banner.

**Where the text goes past the mockup.** The words « annuler » (the mockup writes « retirer »), a card not takeable in the third ink rather than faded (contrast), the box « <compétence> » of a talent's points, « Revenir aux dés », « Choisir un autre talent » and the states above exist without being drawn: they take the look of what stands beside them. Four differences of behaviour or words are this page's: the points' step is ticked after a purchase even with points left (the mockup ticks it at 0; points are kept, rule 8, and « C'est fini » must not wait for them); the other offers leave once a talent is taken (the mockup keeps them without « Prendre »); the texts of the confirmation, of the « Expert » box and of a refused option; the button says « +1 · N pts » alone, the kind of points being in the « ? ». The mockup's credits typed in place belong to [personnages-equiper.md](personnages-equiper.md), « Imprimer… » to `imprimer`.

## Criteria

Characters: the seed's Marta Venn (Lame, level 1, 1 XP, linked to Léa) and invented ones placed by the test. Effects are proven at the route first (AD-personnages-monter-6).

- Given Marta at 2 XP, when Léa presses « Passer au niveau 2 », then the banner shows « Passage au niveau 2 », « 3 libres » and three amber pastilles, « C'est fini » is inert, « Talents et classe » carries « à faire », and nothing is red.
- Given the banner, when she buys Furtivité, then its row takes the « new » ground, its new dot the level-up colour, « libres » falls by the cost written on the button; « annuler » gives the points back.
- Given 1 point left, then a skill that costs 2 shows « il faut 2 points, il en reste 1 » and no button; given a purchase another depends on, then « annuler » is inert with « d'abord annuler … ».
- Given « Prendre » on Sportif, then its card says « ✓ pris au niveau 2 » with « Choisir un autre talent », the other offers leave, and the pill « à faire » goes.
- Given the dice with no value, when she presses « Lancer pour moi », then the two dice and the calculation show, the button is gone, the fields stay editable and « Journal » says « Dés de PV du niveau 2 posés »; Mira on the same sheet sees « Relancer », Léa does not.
- Given every pastille green, when she presses « C'est fini », then the banner closes, the header says « niveau 2 » and « Changer les choix du niveau 2 »; reloaded, the banner stays closed.
- Given « Annuler le passage au niveau 2 » confirmed, then the header says « niveau 1 », the level's dice and purchases are gone and the banner is closed; given a character at level 3, then the banner of level 2 opens instead.
- Given a psychic from an imported base at level 1 with Résonance-0, at level 2, then no free technique is due; when Résonance-1 is bought, then the step « Une technique gratuite » appears; « Prendre gratuitement » ticks it, « Retirer » unticks it; when the purchase of Résonance-1 is undone, then the technique and the step are gone.
- Given a level that gives no talent (level 3), then the banner has no « Un talent » step.
- Given the experience short and « Modification libre » off, then « Passer au niveau » is absent and « encore 1 XP pour le niveau 2 » shows; set by Mira, the button and the pill « Modification libre » show to Léa.
- Given level 20 (invented view), then « Niveau maximum » and no « Passer au niveau ».
- Given a talent with a bonus skill taken (invented view), then « +3 points vers <compétence> » shows on its card, and a box carries its name.
- Given the seed, then Marta's and Orlan's headers say « ✓ Conforme aux règles », for Léa on hers and for Mira on both; a tap opens the text, Escape closes it and gives the focus back.
- Given a character whose level 3 bought Bagarre and a catalogue that now makes Bagarre psychic, then the header says « ⚠ 1 problème de règles », its panel « Le niveau 3 achète Bagarre-0, qui n'est plus possible. »; current hit points still change in play; « Passer au niveau 4 » is hidden although « Modification libre » is set; when she presses « Changer les choix du niveau 3 », then no purchase is offered and each option gives that line as its reason; once she has pressed « Annuler le passage au niveau 3 » there, the mark is green and the banner of level 2 opens, complete; « C'est fini » pressed, « Passer au niveau 3 » is back.
- Given a catalogue that no longer has an entry the character names, then no mark shows.
- Given the server failing on « +1 », then « Impossible d'enregistrer ce choix. » and « Réessayer » show in the banner and nothing changes.
- Given the sheet changed meanwhile, when Léa presses « +1 », then « Cette fiche a changé » and « Recharger » show, and the banner is still open after it.
- Given Léa unlinked meanwhile, when she presses « +1 », then « Vous ne pouvez pas modifier ce personnage. » shows and the banner closes.
- Given a die typed 7, then « Un dé va de 1 à 6. » shows under it and nothing is sent.
- Given a write that waits, then its button is busy and no second write leaves.
- Given no level gained (the seed's Marta), then no banner and no « Changer les choix »; given nothing left to buy, then no purchase button shows and the points' step is ticked.
- Given a filter with no card, then « Aucun talent de ce genre à prendre. »; given 40 cards and a name of 60 characters (invented view), then nothing scrolls sideways at 834 px.
- Given a finished level, when the banner is closed, then no gesture of the level shows, « Relancer » included; Mira's « Changer les choix du niveau 2 » shows it.
- Given a maximum typed « 2,5 », then « Saisissez un nombre entier. » shows and nothing is sent.
- Given the connection lost during a write, then « Connexion perdue — rien n'a été enregistré. » shows; when it is back (the browser's `online` event), then the level unlocks, both messages go and nothing was sent by itself.
- Given a write whose answer never comes while the browser still believes it is online (the test cuts the action's route), when she presses « Vérifier la connexion » and the read succeeds, then the level unlocks and both messages go; if it fails, they stay.
- Given the connection lost, then « Hors connexion : les choix du niveau attendent la connexion. » shows, every control that writes is disabled and « C'est fini » stays.
- Given 834 px and 700 px, in light and dark, then the captures match the mockup's views, the banner keeps two rows; under a coarse pointer every command of the level is at least 44 px and none is covered.
