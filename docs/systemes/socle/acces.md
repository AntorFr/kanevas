# Accounts, universes, members, administration

Sign-in and the first account, the sign-in page (E-connexion-1), « Mon compte » (E-connexion-2), the home page (E-1), creating a universe (E-2), the members page (E-4), universe settings (E-14), the instance administration (E-5), the suggestion of accounts in the three add forms, and deleting a universe. Rules shared with the rest of the product are in `../socle.md`; the shell around these screens is in [interface.md](interface.md). Three words: the **login** is the « identifiant de connexion » (`username`); the **identifier** is what a player gives their GM (login, else mail: `identifiant`); the **displayed name** is what names a person (pseudo, else login, else mail: `nom`, AD-connexion-4).

## Needs

- **B-1** — When a person signs in for the first time (Authelia, or the second provider), Kanevas creates an account with access to no universe. *(P-1)*
- **B-2** — When the instance admin (any account in stub mode) creates a universe from the home page (E-2), they become its GM; nobody else creates one (AD-connexion-6). *(P-1)*
- **B-3** — When a GM adds an account to their universe from the members page (E-4), as GM or Player, by typing its login, mail or displayed name (AD-connexion-7), that account sees the universe; a text that is one account's login and another's mail or displayed name, or a displayed name that several accounts share and none has as login or mail, adds nobody; the GM changes or removes the role there too. An account can be added only if it has signed in at least once; no list of the instance's accounts is shown (the suggestion of B-156 offers only a prefix match on logins and displayed names), and an account number alone designates nobody: it only tells apart the person picked in that suggestion, sent with their displayed name (AD-connexion-7). *(P-2)*
- **B-4** — If an account loses its last role in a universe, Kanevas responds as though the universe did not exist. *(P-2)*
- **B-5** — A universe that has a GM keeps at least one: removing or demoting the last is refused. *(P-2)*
- **B-6** — The instance admin sees every universe's name and members and manages the members from administration (E-5), without ever reading content; to read it, the admin adds themselves, visibly. *(P-2)*
- **B-41** — A GM deletes a universe from its settings (E-14), typing its name to confirm; all its content and tokens go, its members lose access, and its address responds like an unknown address. An attached game system remains. *(P-10, in `../fiches.md`)*
- **B-89** — The largest file the instance accepts is an instance setting the admin changes on E-5 (75 MB by default). It holds for a map background set on E-11, for a sound, for a media library file and for what the import sends. *(P-23)*
- **B-156** — In each of the three forms that add an account (E-4, the member list of E-5, the « Membres » page of a system on E-15), the field offers the existing accounts whose login or displayed name starts with what is typed, in a list under the field, chosen with the keyboard or the mouse; choosing one fills the field with its displayed name and « Ajouter » adds that account, by its id and that name together (an id alone adds nobody, AD-connexion-7). The entry stays free: a text no suggestion matches is typed and submitted as before, with the same refusals. Nothing is suggested for an empty field, a reader who may not add gets no suggestion (E-4: the GM of the universe; E-5 and the system page: the instance admin), and the list names nobody who already belongs to the target. *(P-42)*
- **B-connexion-8** — When someone writes, in « Mon compte », a login or a pseudo that is already another account's login, pseudo or mail, whatever the case, or a login or mail kept reserved for another account (B-connexion-9), Kanevas refuses it under the field; when a person signs in for the first time with a name already taken, they get in, displayed under a distinct name (« marie (2) »). *(AD-connexion-9)*
- **B-connexion-9** — When someone changes or clears, in « Mon compte », a login or a mail that has already signed them in, Kanevas keeps it for their account: a sign-in by it still opens their account, and no other account can take it, until 30 days have passed since it was last used to sign in and since it was left. *(P-1, AD-connexion-10)*
- **B-connexion-10** — When the instance admin releases a former login or mail from the administration (E-5), it is free at once; nothing else of the account changes. *(P-2, AD-connexion-10)*
- **B-connexion-11** — If someone writes a pseudo holding a line break or a control character, Kanevas refuses it under the field. *(AD-connexion-4)*

## Journeys

### P-1 — Get started (any new account, first visit)

1. The person opens Kanevas; Authelia, or the second provider they pick on `/connexion`, authenticates them; they arrive on the home page (E-1): « Aucun univers pour l'instant. ».
2. To run a game, the instance admin takes « Créer un univers » (E-2), with a name and a description; they arrive on its overview (E-3) as GM.
3. As a player: the home page shows their identifier (login, else mail) and tells them to give it to their GM; once added, the universe appears on the home page.
4. Anyone, from the account menu, opens « Mon compte » (E-connexion-2) to choose a pseudo, or to fill in the mail before a first sign-in by the second provider. *Failure*: a name or a mail another account already has is refused under its field, the entry kept.
5. Later, they change the login or the mail they sign in by. The page warns that the former one still works for 30 days; as long as they sign in by it, it leads them back to this account.

*Failure*: the provider refuses (Authelia, or the second provider), and Kanevas shows only « La connexion a été refusée. » with a « Réessayer » link and no content; the provider is unreachable: « Authelia ne répond pas pour l'instant. Réessayez dans un moment. » (« Le service de connexion ne répond pas… » for the second); every page has a « Réessayer » link that restarts sign-in.

### P-2 — Gather the table (GM; admin as a last resort)

1. The GM opens « Membres » (E-4) from the universe navigation.
2. They add an account by login, mail or displayed name, choose GM or Player, change a role, remove a member.
3. As a last resort the admin opens administration (E-5), chooses the universe and does the same. *Example*: a universe's only GM has left the table; the admin adds a GM who has already opened Kanevas. The admin still reads none of the content; to read it they add themselves, and that addition appears in the member list the universe's GM sees.
4. Once a member, the admin opens the universe from E-5: its overview (E-3).
5. When someone needs a login or a mail that another account left and that is still reserved for it (a relative whose first sign-in landed in someone else's account, a mail handed over), the admin releases it on E-5, under « Anciens identifiants et adresses ». *Failure*: already free (released meanwhile, by the admin or by itself), « Cette valeur est déjà libre. ».

*Failure*: a text that names no account (login, mail or displayed name) is refused with « Ce compte ne s'est jamais connecté. »; removing the last GM is refused with the reason; a non-admin account opening the administration address gets « Page introuvable. ».

### P-42 — Add someone without remembering their identifier (a GM, the admin, the system's GM)

1. On E-4 the GM types « te » in « Identifiant du compte »: `teo` appears under the field (« le » offers nothing when `lea` is already a member). The arrow keys move, Enter picks, the field reads `teo`, and « Ajouter » adds the account with the role chosen.
2. On E-5, once a universe is selected, the admin does the same in the member list. Without a selected universe there is no field.
3. On the « Membres » page of a system (E-15), the admin types the first letters of the future GM (« le »): `lea` is offered, never an account that is already a GM of the system; clicking a suggestion fills the field and « Ajouter » makes that account a GM of the system. The suggestion is the admin's alone: a GM of the system who is not the admin has no such page.
4. Someone who has never signed in is typed in full and refused as before (« Ce compte ne s'est jamais connecté. » or « Aucun compte ne porte cet identifiant. »): no account is created and nobody is invited.
5. If only the suggestion call fails (a server error; a lost connection disables « Ajouter » as on every write), nothing shows under the field and « Ajouter » works as in step 4.

The strong moment is the pick: the field takes the displayed name at once, so the person sees whom « Ajouter » will add. Out of scope: creating accounts, inviting someone who has no account, a suggestion anywhere else than these three forms (sheet links, relations, search), listing all accounts on a screen.

## Sign-in and the session

- The OIDC callback authenticates an identity and nothing more: it creates the account on the first sign-in (AD-13), opens the signed session cookie (AD-56) with the account, the groups and the provider, and never reads a universe role (AD-9). Without the four `OIDC_*` variables (or with only some), login and callback answer 404; an empty or invalid value, or a complete `OIDC_SECOND_*` set without them, stops the startup.
- **A second provider (guests).** With the four `OIDC_SECOND_*` variables and the main provider, a second OIDC provider has its own `/api/auth/oidc/second/login` and `/callback`; the main one keeps its paths. Each provider has a key: a claim and the account field it matches, `login` or `mail` (`OIDC_CLE`, default `preferred_username:login`; `OIDC_SECOND_CLE`, default `email:mail`). The claim is read in userinfo, else in the ID token; a mail is ignored as soon as userinfo or the ID token sets `email_verified` to `false`, boolean or text, whichever of the two the address is read from; a source naming another address (compared ignoring case) does not speak of this one; a flag absent from both is accepted, and the `login` key is not concerned. An account is found by that field alone (a login exactly, else as `plierNom` compares names, AD-connexion-9), or by a former value of that field still reserved for it (AD-connexion-10; the order is in AD-connexion-3), else created with that field alone, plus a numbered pseudo (« marie (2) ») when its name is already another account's login, pseudo or mail, or reserved for one (AD-connexion-9); nothing else of an existing account is written. A sign-in without the key's claim (or with an ignored mail) is refused. Because each provider matches its own field only, one person may get two accounts, which no screen merges: before a first sign-in by the second provider, someone who already has an account fills in « Mon compte » the field that provider matches (the mail by default). The OIDC transaction cookie names its provider and a callback of the other one is refused.
- **Admin and groups.** Groups are read from the provider's userinfo (not the ID token), and only a session of the main provider carries them: the instance admin is the main provider's `parents` group (`estAdminSession`), a second-provider session has no group, is never admin and never touches the admin stamp `admin_vu_le`.
- **Sign-in page.** With both providers, `/connexion` is a server page with one button per provider (its `*_LIBELLE`), the main one first, and is the sign-in address; with one provider, sign-in goes straight to its login. « Connexion indisponible » names « Le service de connexion » for the second provider.
- `GET /api/moi` returns `{username (login or null), mail, pseudo, nom, identifiant, groups, fournisseur, connexion, limites, mjQuelquePart, peutCreerUnivers}` for the signed-in account: `nom` is the displayed name (pseudo, else login, else mail), `identifiant` what a player gives their GM (login, else mail), `connexion` the label of the provider that opened the session (« Mode bouchon » in stub mode). `PATCH /api/moi {pseudo?, login?, mail?}` changes the account's own names and answers like `GET`; a refusal is a 400 or 409 carrying the `champ`. An absent field is untouched, null or blank clears it; login and mail cannot both be cleared (« Gardez au moins un identifiant ou une adresse email. »). `limites.contenuSection` (100,000) is the limit a section's text reads from. `GET /api/auth/config` (`{oidcEnabled}`) is public; `POST /api/auth/logout` ends the session.
- **Mon compte** (`/compte`, from the account menu): the account's pseudo, login (« identifiant de connexion ») and email, saved through `PATCH /api/moi`, with the provider of the session. Changing or clearing a login or a mail that is already set warns under the field (filling an empty field does not): « Votre ancien identifiant, s’il vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par lui. Ensuite il redevient libre, et vous risquez de ne plus retrouver ce compte. », and for the mail « Votre ancienne adresse, si elle vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par elle. Ensuite elle redevient libre, et vous risquez de ne plus retrouver ce compte. »; a taken value is refused in the field: « Cette adresse email est déjà prise. » (another account's mail), « Cet identifiant est déjà pris. » and « Ce pseudo est déjà pris. » (another account's login, pseudo or mail, ignoring case, AD-connexion-9); a value reserved for another account (AD-connexion-10) is refused with the same words. Without a pseudo, a change that would display a name already taken is refused under « Pseudo »: « Sans pseudo, votre nom affiché serait celui d’un autre compte : choisissez un pseudo. ». The displayed name shown wherever a person is named (menu, member lists, history, tokens' owner) is the pseudo, else the login, else the mail (AD-connexion-4). A login has at most 80 characters and no space; a mail at most 254, with one `@` and no space; a pseudo at most 40; none of the three holds a line break or a control character (AD-connexion-4). A former value that signed the account in stays reserved for it until 30 days have passed since it was left and since it last signed the account in (AD-connexion-10).
- Adding a member (E-4, E-5, systems): the text typed is a login, else a mail, else a displayed name (ignoring case, accented letters included). It is refused, adding nobody, when it is the login of one account and the login, mail or displayed name of another, or a displayed name shared by several and nobody's login or mail: « Plusieurs comptes portent ce nom : saisissez son adresse email. », or, for a text containing « @ », « Plusieurs comptes correspondent à cette adresse : demandez à la personne de choisir un pseudo dans « Mon compte », puis ajoutez-la par ce pseudo. ». A mail wins over an equal displayed name (AD-connexion-7). A suggestion row carries an account id and the displayed name, never a mail unless that mail is the displayed name (an account with no pseudo nor login). The add from a suggestion sends both, and is refused, adding nobody and returning nothing of the account, when the name is missing or is not that account's displayed name, exactly as when no account has the id (« Ce compte ne s'est jamais connecté. »; for the GMs of a system « Aucun compte ne porte cet identifiant. »).
- The server's own pages: « Connexion refusée » (« La connexion a été refusée. » and « Réessayer ») and « Connexion indisponible » (« Authelia ne répond pas pour l'instant. Réessayez dans un moment. », or « Le service de connexion ne répond pas… » for the second provider, and « Réessayer »). In stub mode, `/connexion-bouchon` lists the test accounts (see `exploitation.md`).
- The session expires after 7 days; « Se déconnecter » in the account menu clears it and leads to sign-in. A section's text in progress on E-9 is kept in the browser (`sessionStorage`) across an expiry and restored on returning to that section; the forms of E-2, E-4 and E-8 are not kept.
- The OIDC client is `kanevas`, issuer `https://auth.<domaine>`, callback `https://kanevas.<domaine>/api/auth/oidc/callback`; these values are shared with the client declaration of `k8s-home-lab` and change on both sides together.

## Screens

States use the vocabulary of B-29: empty, loading, error, connection lost, refusal, long content. The shared texts are in [interface.md](interface.md).

### E-connexion-1 Sign-in page

A server page titled « Connexion à Kanevas », « Choisissez comment vous connecter. », then one link per provider, the main one first; a long label wraps inside its button. It has no loading, empty, error or connection-lost state of its own (nothing is fetched), and no refusal: it shows with or without a session. With one provider or none the address does not exist. The refusal and unavailability pages are those of « Sign-in and the session ».

### E-connexion-2 Mon compte

Under the title, « Ce qui vous désigne dans Kanevas. Votre pseudo est affiché partout à la place de votre identifiant. », then the three fields, each with its help (« Pseudo », with a « n/40 » counter: « Affiché à la place de votre identifiant. »; « Identifiant de connexion »: « Le nom par lequel la connexion principale vous reconnaît. »; « Adresse email »: « L’adresse par laquelle la connexion invité vous reconnaît. »), « Connecté par : <provider label> », « Enregistrer » and « Annuler ». Both buttons are inactive while nothing has changed; « Annuler » puts the saved values back. The page is the same with one provider or two: the helps name the role of each connection (main, guests), not the label an instance gives it. They are fixed texts written for the default keys (login for the main provider, mail for the guests'): an instance that sets other keys (`OIDC_CLE`, `OIDC_SECOND_CLE`) keeps them, an accepted limit; « Connecté par : » shows the label of the session's provider, which is « Compte de la maison » or « Compte invité » when none is configured.

| State | What it shows |
|---|---|
| loading | placeholder fields |
| error | « Impossible de charger votre compte. » and a retry |
| empty field | a login, mail or pseudo not set; filling it raises no warning |
| refusal | « Erreur : » and the server's reason under the field concerned, the entry kept: the names already taken (« Sign-in and the session », Mon compte), « Cet identifiant n’est pas valide. », « Cette adresse email n’est pas valide. », « Ce pseudo doit faire de 1 à 40 caractères. » (a pseudo of invisible characters only); « Ce pseudo doit tenir sur une ligne, sans caractère de contrôle. »; past 40 characters the pseudo's counter turns to error and « Enregistrer » is inactive; « Gardez au moins un identifiant ou une adresse email. », or a reason naming no field, above the buttons; a server error shows its message there (« Erreur interne. »), a failure without a message « Impossible d’enregistrer. » |
| success | toast « Compte enregistré » |
| connection lost | saving is disabled |
| session missing or expired | the person is taken to sign-in ([interface.md](interface.md)); an entry in progress is lost |
| long content | a value longer than its field scrolls inside it; the displayed name truncates with « … » and a tooltip in the account menu; at 360 px the actions stack, « Enregistrer » first |

### E-1 Home

The account's universes as a grid of cards, by name: name, the start of the description, a role badge (« MJ », « Joueur »); a click leads to E-3. A « Créer un univers » button, offered to who may create (`peutCreerUnivers`), leads to E-2 (the mockup `e01-accueil.html` draws it for every account: this page prevails). The displayed name is at the top: « Connecté en tant que lea ». The card illustration follows `../mediatheque/illustrations.md`.

| State | What is shown | Available actions |
|---|---|---|
| empty | « Aucun univers pour l'instant. »; « Vous menez une partie ? Créez un univers. » (only for who may create); « Vous êtes joueur ? Donnez votre identifiant à votre MJ : **lea** » (the identifier) | « Créer un univers », for who may create |
| loading | « Chargement de vos univers… » | — |
| error | « Impossible de charger vos univers. » | « Réessayer » |
| connection lost | the banner; the loaded list stays; « Créer un univers » is disabled | open a listed universe |
| refusal | not applicable: the page shows only the account's universes | — |
| long content | 100 universes scroll; an 80-character name truncates with « … » and a tooltip; the description fits on two lines; in the empty state a long identifier (a mail) truncates with « … » inside its card at every width from 360 px, its copy button visible and copying the whole value; a long displayed name in « Connecté en tant que » wraps | same |

*Criterion.* A new account (never added) sees « Aucun univers pour l'instant. », its identifier, and no universe name.

### E-2 Create a universe

A form: « Nom » (required, at most 80 characters), « Description » (optional, at most 500), « Créer l'univers » and « Annuler » (to E-1). Creating leads to the universe's E-3, the creator being its GM (B-2). As soon as a name is entered, the universe seal (its initial) shows as a preview above the title.

| State | What is shown | Available actions |
|---|---|---|
| empty | blank form, no preview | fill in |
| loading | while the right to create is not yet read, or if that read fails, the form shows and the server decides at « Créer l'univers » (refusal) | fill in |
| writing | the button shows « … » and is disabled | — |
| error | « Erreur : le nom est obligatoire. » below the field; a failed creation shows « L'action n'a pas abouti. Réessayez. » above the form, input kept | correct, retry |
| connection lost | the banner; « Créer l'univers » is disabled, input kept | wait |
| refusal | only the instance admin creates a universe (everyone in stub mode): another account sees « Seul l’administrateur peut créer un univers. » and « Retour à mes univers » (the server answers 403), and E-1 shows no creation entry | back |
| long content | « Erreur : 80 caractères au plus. » from the 81st character (500 for the description) | correct |

### E-4 Members (GM)

A list: displayed name, role (« MJ » / « Joueur »), « Retirer ». At the top an « Identifiant du compte » field, the role (Player by default) and « Ajouter ». « Retirer » asks an inline confirmation: « Retirer lea de Lame d'Ébène ? Elle ne verra plus l'univers. » with « Retirer lea » and « Annuler ». A GM who removes themselves while another GM remains returns to E-1.

Refusals, in these words: « Ce compte ne s'est jamais connecté. »; « Ce compte est déjà membre. »; the two refusals of a text that names several accounts (« Sign-in and the session », adding a member); « Impossible : l'univers doit garder au moins un MJ. » (removing or demoting the only GM).

| State | What is shown | Available actions |
|---|---|---|
| empty | not applicable: there is always one GM | — |
| loading | « Chargement des membres… » | — |
| error | « Impossible de charger les membres. »; a write error shows above the list, which stays | « Réessayer » |
| connection lost | the banner; « Ajouter », the role change and « Retirer » are disabled | — |
| refusal | for a Player the « Membres » item is absent and the address shows « Page introuvable. » | « Mes univers » |
| long content | 200 members scroll; a name truncates with « … » and a tooltip | same |
| suggestion | an empty field shows no panel; while typing, the previous panel stays until the answer to the latest input arrives (an older answer is dropped); at most 8 rows and no sign of further matches; no match, a failed call or an empty field shows no panel and no message | ↓ / ↑, Enter, click, Esc; typing and « Ajouter » unchanged |

*Criterion.* Antor, sole GM of Lame d'Ébène, tries to remove Antor and sees « Impossible : l'univers doit garder au moins un MJ. »; the list is unchanged.

### The account field (B-156)

The field « Identifiant du compte » of E-4, of the member list of E-5 and of the « Membres » page of a system is a combobox (`ChampCompte`, AD-suggestion-comptes-4): from the first character, a list under the field offers at most 8 existing accounts whose login or displayed name starts with the input (case-insensitive for unaccented letters only: « élo » does not offer « Élodie »; never the mail, unless it is the displayed name), ordered by displayed name, without the target's current members. ↓ / ↑ move; Enter or a click picks (the field takes the displayed name and the add sends the account id with that name; Enter with nothing highlighted submits the typed text); Esc closes; no row is highlighted when the panel opens. The list is a listbox named « Comptes proposés »; a row is the displayed name and nothing else, and a long name truncates with « … » and its full text in the row's title. No match: no list, no message. A failed suggestion call shows nothing and the field keeps working as a free field. Same field, same words, in the three places. The help « Identifiant, adresse email ou nom affiché. » sits right under the field; at 760 px and narrower, down to 360 px, the field and its help take the whole width, and « Rôle » and « Ajouter » share the line below, aligned; « Ajouter » never stands alone on a line. Nothing is shown while an answer is awaited (no spinner). On E-5 changing the selected universe closes the panel and drops any pending answer, the typed text staying; at 760 px and narrower the panel opens in the flow and never covers « Ajouter ».

Criteria, one per screen (stub accounts `antor`, `lea`, `teo`, `mira`; `lea` is a player of Lame d'Ébène, `teo` is in no universe and GM of no system):

- **E-4**: Antor types « te », sees `teo`, picks it with ↓ and Enter, and « Ajouter » adds Téo with the role chosen. « zz » offers nothing and « Ajouter » answers « Ce compte ne s'est jamais connecté. ».
- **E-5**: the admin selects Lame d'Ébène, types « te », picks `teo` with a click and « Ajouter » adds Téo; « le » offers nothing.
- **System « Membres » page**: the admin types « te », sees `teo`, picks it and « Ajouter » designates Téo; the accounts already GMs of that system are never offered.
- **Who gets the list**: a player of the universe has no E-4 form; an account that is not the instance admin has no E-5 and no GM list on the system page; a Player calling the admin's route gets « Page introuvable. ».

### E-5 Administration

*Who is an instance admin.* The account whose session carries the Authelia `parents` group (AD-56, read at sign-in; in stub mode, `admin`). The guard of the `/api/instance` routes judges the route the router retained, so encoding a letter of `instance` does not pass it. The session guard and the unknown-address handler read the raw address: with an encoded `api`, a non-admin's GET gets the application page instead (another method a 404 page), and a request without a session is redirected to the sign-in instead of answered 401. An account removed from the group keeps the right until its session expires (7 days, the accepted risk of AD-86). *What the admin sees*: each universe's name, member count and members (displayed name, role). *What membership administration never shows them*: the description, a sheet, a section, a session report, a map or a file of a universe: for these they are an account without a role (« Page introuvable. ») until they add themselves as a member. The panels below have their own reads and writes (systems, sounds, the agentic library), each described by the subsystem that owns it.

The entry « Administration » is in the sidebar of an instance admin only: outside a universe it is below « Mes univers »; within a universe they belong to, it is a line of the instance block of the universe menu (E-42). For any other account it does not exist. Addresses: `/administration` (no selection: « Choisissez un univers pour voir ses membres. ») and `/administration/univers/:id`.

The top bar carries the « Instance / Administration » breadcrumb; below the title and the subtitle « Les membres se gèrent ici ; le contenu (fiches, comptes-rendus, cartes) n'est jamais affiché. » come two areas and then the panels below.

- **« Univers de l'instance »** (left): all universes by name (case-insensitive), each with « N membres » (« 1 membre » in the singular), the selected one bearing the « Sélectionné » badge; one hundred at a time, then « Charger la suite ».
- **« Membres — <nom de l'univers> »** (right; below the list on phones): the list (displayed name, in the column still headed « Identifiant »; « MJ » / « Joueur », « Retirer <nom> » on each row, revealed on hover and focus on desktop and always visible without hover), then the « Identifiant du compte » field, the role (Player by default) and « Ajouter »: the same action, refusals and removal confirmation as E-4. Adding themselves as GM is how the admin reads content, and a note below the field says so: « Pour lire le contenu, l'admin s'ajoute lui-même comme membre : l'ajout apparaît dans la liste des membres que voit le MJ de l'univers. » An admin member who removes themselves stays on E-5; the universe stays selected. Once a member, an « Ouvrir » link beside the name leads to E-3 (clicking the name only selects). No action on the universe itself (name, description): those belong to the GM.
- **Panels below the list**, each owned by the subsystem that explains it: « Jeton de l'assistant » (`../assistant.md`), « Moteur d'images » (`../mediatheque/moteur-image.md`), the API tokens of every account (`../api.md`), the sound tags and purge (`../sons.md`), the link « Bibliothèque agentique » (`../assistant.md`), the systems list (`../systemes-jeu.md`), and « Limites » and « Anciens identifiants et adresses » below.
- **« Limites »** (under « Moteur d'images »): « Taille maximale d'un fichier (Mo) », a number from 1 to 500, 75 by default, and « Enregistrer ». The note reads « S'applique aux prochains envois de sons, de fichiers et de fonds de carte ; les fichiers déjà posés restent. » Out of range: « Entre 1 et 500 Mo. » (the field cannot be empty). It is seen by the instance admin only (AD-143).
- **« Anciens identifiants et adresses »** (last panel, after the API tokens; B-connexion-10): the logins and mails that people left and that stay reserved for their account. The note reads « Un identifiant ou une adresse qui a servi à se connecter reste réservé à son compte quand la personne le change. Il se libère seul 30 jours après ce changement, ou après la dernière connexion par lui si elle est plus récente. » A data table (`TableauDonnees`, in its form without selection), the next value to be released first: « Ancienne valeur » (the login or the mail, with the badge « Identifiant » or « Adresse email »), « Compte » (its displayed name), « Dernière connexion » (by that value: a date, « inconnue » when no sign-in was dated), « Libre le » (a date), and « Libérer » on each row (a small bordered button with the `KeyRound` icon, taking the whole width of the row below 760 px). « Libérer » asks in a dialog « Libérer cette ancienne valeur ? »: « « marie » ne mènera plus au compte de Marie-Lou, et un autre compte pourra la prendre. Si la connexion de cette personne envoie encore « marie », elle arrivera dans un compte neuf, ou dans celui qui l’aura prise. Le compte, ses univers et ses rôles ne changent pas. », with « Libérer la valeur » and « Annuler » (`BoiteDialogue`, primary action: nothing is destroyed). The panel shows no current login nor mail.

| State | What is shown | Available actions |
|---|---|---|
| empty | no universe on the instance: « Aucun univers sur l'instance pour l'instant. »; no selection: « Choisissez un univers pour voir ses membres. »; a member list is never empty (B-5) | — |
| loading | « Chargement des univers… »; for members « Chargement des membres… » | — |
| error | « Impossible de charger les univers. » or « Impossible de charger les membres. » with « Réessayer »; a failed write: « L'action n'a pas abouti. Réessayez. » above the member list | « Réessayer » |
| connection lost | the banner; « Ajouter », the role change and « Retirer » are disabled; loaded lists remain | read |
| refusal | any account outside the group, a nonexistent universe, a group removed when the session expires: « Page introuvable. » | « Mes univers » |
| long content | 300 universes: « Charger la suite »; 200 members scroll; long names truncate with « … » and a tooltip | same |
| suggestion | the account field of E-4, calling the admin's route for the selected universe; the list never offers a member of the selected universe | as E-4 |

« Limites » states: loading « Chargement… » with « Enregistrer » inactive; read failed « Impossible de charger les limites. » with « Réessayer »; saved « Limite enregistrée. » beside the button; save failed « L'action n'a pas abouti. Réessayez. » under the field with the entry kept; connection lost: the banner, « Enregistrer » inactive.

« Anciens identifiants et adresses » states: empty « Aucun ancien identifiant ni adresse réservé. »; loading « Chargement des anciens identifiants et adresses… »; read failed « Impossible de charger les anciens identifiants et adresses. » with « Réessayer »; released: the dialog closes, the row goes, toast « Ancienne valeur libérée. »; already free: the dialog closes, the list reloads, toast « Cette valeur est déjà libre. »; release failed: the dialog stays with « L’action n’a pas abouti. Réessayez. »; connection lost: the banner, « Libérer » inactive; long content: every row shows, the page scrolling, with no « Charger la suite » (a row leaves by itself once 30 days have passed since its value was left and since it was last used); a value wraps inside its cell, a displayed name truncates with « … » and a tooltip; at 760 px and narrower, down to 360 px, each row is a block, each cell under its header, « Libérer » on the whole width.

*Criteria.*

- « Admin » without a role in « Lame d'Ébène » opens administration and selects it: « 2 membres », the list antor (GM) and lea (Player), neither the description nor any sheet.
- The same admin adds « mira » as GM (she appears in the list), then opens the overview address of « Lame d'Ébène » and sees « Page introuvable. »; once they add themselves as GM the overview opens and Antor, on E-4, sees « admin » in the member list.
- Léa, a Player, opens `/administration` and sees « Page introuvable. », with no « Administration » entry.
- The sole GM of « Les Landes grises » is « mira »; Admin tries to remove her and sees « Impossible : l'univers doit garder au moins un MJ. »; the list is unchanged.
- Admin, a GM member of « Les Cendres de Vaëlis », sees an « Ouvrir » link there and none on « Lame d'Ébène ».
- Admin tries to add « nadia », who has never signed in, and sees « Ce compte ne s'est jamais connecté. ».
- Admin selects « Lame d'Ébène » (members `antor`, `lea`) and types « te »: `teo` is offered and picked with the keyboard, and « Ajouter » adds Téo; « le » offers nothing.
- Marie-Lou signed in by « marie » and changed it to « marie-lou »: Admin sees « marie », « Identifiant », Marie-Lou and the day it will be free, releases it, and the row is gone; Marie-Lou's account and universes are unchanged.

### E-14 Universe settings (GM)

Panels, each bearing the « MJ seul » badge (padlock); on phones the bleed is 12 px. The panels of the game system and of the sheet types are described in `../systemes-jeu.md` and `../fiches.md`; this page owns the identity panel and the deletion.

1. **« Identité »**: « Nom » (required, at most 80 characters), « Description » (at most 500), « Enregistrer »; a toast « Enregistré. » follows.
2. **« Système de jeu »**: attach, detach or create a system (`../systemes-jeu.md`).
3. **« Supprimer l'univers »** (see below), the last panel, separated by a danger rule.

| State | What is shown | Available actions |
|---|---|---|
| loading | « Chargement des paramètres… » | — |
| error | « Impossible de charger cette page. »; an empty name: « Erreur : le nom est obligatoire. » below the field; a failed write: « L'action n'a pas abouti. Réessayez. » above the affected panel, input kept | « Réessayer » |
| connection lost | the banner; every write button is disabled, input kept | read |
| refusal | a Player: the « Paramètres » item is absent and the address shows « Page introuvable. »; an account without a role and an instance admin without a role: likewise; a role removed while the page is open: « Vous ne pouvez plus modifier ces paramètres. » on the next write | « Mes univers » |
| long content | « Erreur : 80 caractères au plus. » from the 81st character (500 for the description) | correct |

### Deleting a universe (E-14, any GM outside player mode)

The panel « Supprimer l'univers » opens a dialog: « Supprimer « Lame d'Ébène » ? Tout son contenu — fiches, sections, fichiers de la médiathèque, campagnes, cartes, jetons — sera effacé, pour tous ses membres. Le système de jeu reste. » A field « Tapez le nom de l'univers pour confirmer » compares the typed name to the universe's exactly, case and spaces included (a stray trailing space leaves the button inactive); « Supprimer l'univers » (danger) activates only on an exact match. The server compares again: `DELETE /api/univers/:id` takes `{nom}` and answers 400 `nom_different` otherwise (the screen shows « Le nom ne correspond pas. »). During the deletion the button reads « Suppression… ». Afterwards the person is on E-1 with the toast « Univers supprimé. »; other members see « Page introuvable. » at their next action. A failure keeps the dialog open with « L'action n'a pas abouti. Réessayez. » and the universe intact; with the connection lost the button is inactive. The deletion is one function, `supprimerUnivers` (`services/univers.ts`), which also erases the data of the tools (`../outils.md`). The volume backup is the only way back, and any GM of a universe may delete it (GMs are equal): both are accepted risks.

## Routes

All routes are guarded by the session unless said otherwise (AD-15).

| Route | Role |
|---|---|
| `GET /api/moi`, `POST /api/auth/logout` | account identity, groups and limits; end the session |
| `PATCH /api/moi` | the account's own pseudo, login and mail |
| `GET /api/auth/config`, `GET /api/auth/oidc/login`, `…/callback` | OIDC (public) |
| `GET /api/auth/oidc/second/login`, `…/second/callback`, `GET /connexion` | the second provider and the sign-in page (public; only when it is configured) |
| `GET\|POST /api/univers`, `GET /api/univers/:id` | the account's universes with its role, `systeme: {id, nom}` or `null` and, in the list, `nbMembres` for the cards; creation |
| `PATCH /api/univers/:id` | name and description (GM) |
| `DELETE /api/univers/:id` | delete the universe (GM, outside player mode): body `{nom}`; 400 `nom_different`; 204 |
| `GET\|POST /api/univers/:id/membres`, `PATCH\|DELETE …/membres/:compteId` | members (GM); body `{username, role}` (the typed text) or `{compteId, nom, role}` (a picked suggestion, `nom` as it was offered) with `role` `mj` or `joueur`, `{role}` for a change |
| `GET /api/univers/:id/comptes?q=` | suggestion for E-4 (GM) |
| `GET /api/instance/univers`, `GET\|POST /api/instance/univers/:id/membres`, `PATCH\|DELETE …/membres/:compteId` | instance admin: `{id, nom, nbMembres}`; members, add (201), role, remove (204); outside the group, 404 like an unknown address |
| `GET /api/instance/univers/:id/comptes?q=`, `GET /api/instance/systemes/:sid/comptes?q=` | suggestions for E-5 and for the system's GMs (admin); `{comptes: [{compteId, nom}]}`, at most 8, without the members |
| `GET /api/instance/cles-connexion`, `DELETE …/cles-connexion/:id` | instance admin: the former logins and mails still reserved, `{cles: [{id, champ, valeur, compte: {id, nom}, vueLe, libreLe}]}`, `libreLe` ascending; release one (204); a current value, a free one and an unknown id are the same 404 |
| `GET\|PUT /api/instance/reglages` | instance admin: `{fichiersMaxMo}`; `PUT` answers 400 `invalide` with `champ: fichiersMaxMo` outside 1 to 500 |

The instance routes of the assistant token, the image engine and the API tokens are described by their subsystems. Service errors are `introuvable` 404, `refuse` 403, `invalide` 400 and `conflit` 409; removing the last GM answers `invalide` 400 with the reason; an `/api/…` address with no route answers 404 with the « Page introuvable. » HTML page.
