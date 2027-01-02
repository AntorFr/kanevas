# AD-connexion-7 — Finding an account to add: by login, mail or displayed name, never when the text names two accounts

## Status

In force.

## Context

A guest has no login, and a GM must not read other accounts' mails. Every account writes its own login, mail and pseudo (AD-connexion-4): a first-match order (login, then mail, then displayed name) let someone write another account's mail or pseudo as their login and be added, with the universe's secrets, in that person's place.

## Decision

The text typed is compared with every login, every mail and every displayed name, all ignoring case, accented letters included (`plierNom`, AD-connexion-9):

1. an account has it as login: it is added, unless a different account has it as login, mail or displayed name, which is refused;
2. else an account has it as mail: it is added, whatever displayed names equal it (a pseudo never blocks an add by mail);
3. else one account has it as displayed name: it is added; several are refused.

A refusal adds nobody. It reads « Plusieurs comptes portent ce nom : saisissez son adresse email. », or, for a text containing « @ », « Plusieurs comptes correspondent à cette adresse : demandez à la personne de choisir un pseudo dans « Mon compte », puis ajoutez-la par ce pseudo. ». A suggestion matches a prefix of the login or the displayed name, never of the mail unless it is the displayed name, and returns `{compteId, nom}`.

An account number alone designates nobody. The add from a suggestion carries `{compteId, nom}`, both as the suggestion returned them: the account is added only when `nom` is exactly its current displayed name. A missing or different `nom` and a number no account has are refused alike (same status, same text, the one the door already gives for an unknown account), add nobody and return nothing of the account. The number only tells apart two accounts once the person has been picked in the list. This holds for every door of the add: the members of a universe (GM and admin) and the GMs of a system.

## Rejected options

Suggestions by mail prefix (any GM could list every mail). No add by displayed name (the GM may not know a guest's mail). First match wins (the diversion above). Forbidding « @ » in a login (a provider may send a mail as login). The add by number alone (a GM counting 1, 2, 3 would add any account and read its login and displayed name). An unguessable reference in place of the number (more code, and the suggestions still hand it out).

## Consequences

A mail appears in a suggestion only when it is the displayed name. Inviting by mail someone who never signed in is not built. Two accounts can share a text only through a sign-in, a mail or an upgrade, since « Mon compte » refuses a login or a pseudo already taken (AD-connexion-9): the add by that text is then refused, never diverted; picking the suggestion still works, and so does the add by the person's mail unless that mail is itself the shared text (another account's login). Rule 3's « several » is a safety net. A text no other account holds is trusted as written (AD-connexion-8).

Known limit, accepted: the suggestions (B-156) still let a GM find the accounts by the first letters of their names; that is how a GM finds the players to add. An account renamed between the pick and « Ajouter » is refused as unknown; picking it again adds it.
