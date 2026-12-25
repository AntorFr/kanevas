# AD-connexion-7 — Finding an account to add: by login, mail or displayed name, never when the text names two accounts

## Status

In force.

## Context

A guest has no login, and a GM must not read other accounts' mails. Every account writes its own login, mail and pseudo (AD-connexion-4): a first-match order (login, then mail, then displayed name) let someone write another account's mail or pseudo as their login and be added, with the universe's secrets, in that person's place.

## Decision

The text typed is compared with every login (exact), every mail (normalised) and every displayed name (case-insensitive, accented letters included):

1. an account has it as login: it is added, unless a different account has it as mail or displayed name, which is refused;
2. else an account has it as mail: it is added, whatever displayed names equal it (a pseudo never blocks an add by mail);
3. else one account has it as displayed name: it is added; several are refused.

A refusal adds nobody. It reads « Plusieurs comptes portent ce nom : saisissez son adresse email. », or, for a text containing « @ », « Plusieurs comptes correspondent à cette adresse : demandez à la personne de choisir un pseudo dans « Mon compte », puis ajoutez-la par ce pseudo. ». A suggestion matches a prefix of the login or the displayed name, never of the mail unless it is the displayed name, and returns `{compteId, nom}`; the add then carries the `compteId`.

## Rejected options

Suggestions by mail prefix (any GM could list every mail). No add by displayed name (the GM may not know a guest's mail). First match wins (the diversion above). Forbidding « @ » in a login (a provider may send a mail as login).

## Consequences

A mail appears in a suggestion only when it is the displayed name. Inviting by mail someone who never signed in is not built. Someone who takes as pseudo the login of an account can make the add by that text refused, never diverted; the add by mail, or by picking the suggestion, still works. A text no other account holds is trusted as written (AD-connexion-8).
