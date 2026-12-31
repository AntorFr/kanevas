# AD-connexion-9 — A login or a pseudo designates one account, whatever its case

## Status

In force. Amends AD-connexion-4 (a pseudo was free of duplicates).

## Context

A GM adds an account by its name, and the added account reads the universe. Two accounts named « marie » and « Marie », or two rows « Max » in the suggestions, let the wrong one in.

## Decision

Two names are the same when `plierNom` gives the same text: Unicode NFKC, invisible characters removed, runs of spaces reduced to one, ends trimmed, lowercase. Accents count (« Lea » is not « Léa »). `plierNom` lives in `src/services/nom-plie.ts` and is the comparison of names. The one exception is the uniqueness of the mail, checked by plain equality of the trimmed, lowercased address (AD-connexion-4): two mails that differ only by an invisible character or a compatibility form can both be written, and the add by that text is then refused.

- **In « Mon compte »** (`modifierCompte`), a new login or a new pseudo equal to another account's login, pseudo or mail, or to a value reserved for another account (AD-connexion-10), is refused: « Cet identifiant est déjà pris. », « Ce pseudo est déjà pris. ». A new mail is refused only when it is another account's mail, or a mail reserved for it (AD-connexion-4). An account may give its own login, mail and pseudo the same text. An unchanged field is never refused.
- **Without a pseudo**, a change that would display a login or a mail equal to another account's login, pseudo or mail is refused under the pseudo: « Sans pseudo, votre nom affiché serait celui d’un autre compte : choisissez un pseudo. ».
- **At sign-in**, a login is found exactly, else as `plierNom` compares names (« Marie » signs in to the account « marie »; the oldest one if an upgrade kept several; reserved logins come in as AD-connexion-3 orders them). A first sign-in is never refused for its name: when the new account's login or mail is already another account's login, pseudo or mail, or a value reserved for one, the account is created with the pseudo `<name> (2)`, or the first free number from 2, the name being cut so that the pseudo has at most 40 characters. The other account is untouched.
- **At the upgrade**, logins that differ only by case are kept, since each is a sign-in key; every one but the oldest account's receives the pseudo `<first 30 characters of the login> (<account id>)`.

The database holds `pseudo` unique (ignoring ASCII case); the rest of the rule is held by the service, the only writer, in its write transaction.

## Rejected options

Refusing at the add rather than at the writing (two real « Max » could no longer be picked in the list). Telling two same names apart in the list (a guest has no login and their mail is not shown). A unique index on the folded name (an index calling an application function makes the file unreadable for any other SQLite tool). Merging or renaming the logins that differ only by case at the upgrade (someone would lose their sign-in).

## Consequences

A name copied before its owner's first sign-in stays with the one who took it: the owner arrives as « marie (2) », and typing « marie » in the add form is refused (AD-connexion-7). Someone who wants to write their own login while another account has it as pseudo is refused until that account changes its pseudo. Look-alike letters of two alphabets are not detected. A refusal tells that a name or a mail exists on the instance, as the uniqueness of the mail already did.
