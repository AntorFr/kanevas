# AD-connexion-10 — A value that signed someone in stays reserved for their account until 30 days after it was left and last used

## Status

In force. Amends AD-connexion-3 and AD-connexion-8.

## Context

Someone who changes or clears in « Mon compte » the login or the mail they sign in by does not change what their provider sends. Once free, that value could be written by another account, and the person's next sign-in opened that account: what they wrote there was shared with its owner.

## Decision

- **What is reserved.** The table `cles_connexion` holds one row per value that has signed an account in (`champ`, `valeur`, the account, the last sign-in by it, the day it was left). Every sign-in writes the row of the field by which the account was found, with the account's own spelling. A value typed in « Mon compte » that never signed anyone in has no row and reserves nothing: writing a name does not book it. At the upgrade every existing login gets a row, without a sign-in date: until then an account was only ever created by a sign-in, with that login.
- **Current or former.** `quittee_le` is null while the value is the account's field; `modifierCompte` sets it when the value leaves the field and clears it when the person takes the value back. A former value is **reserved**: no other account can write it, with the refusals of a value already taken (AD-connexion-9), which do not say that it is a former one; a sign-in by it leads to its account and renews its last use, without putting it back in the field. It names nobody any more: adding a member, the suggestions and the displayed names ignore it.
- **Released by itself after 30 days**, counted from the later of the last sign-in by it and the day it was left. Someone whose provider still sends it and who signs in at least that often never loses it. The age is judged against the application clock at each reading (sign-in, « Mon compte », the admin's list), so a value is free at the hour, whether or not its row is still there; rows out of time are deleted in the write transactions that meet them, at startup and every 24 hours, with the purge of the history.
- **Released by the admin**, without waiting, from the administration (E-5, `DELETE /api/instance/cles-connexion/:id`), under the guard of every instance route (a principal session of the group, AD-connexion-5). Only a former value can be: the row of a current value answers like an unknown id. No token does it: it decides whose account a person signs in to.
- Neither release touches an account, its fields, its universes, its roles or its contents: one row of `cles_connexion` goes.

## Rejected options

Counting from the last sign-in alone (someone who last used their login two months ago would lose it the very day they change it). A date without a clock check at reading, purged by the timer alone (a value would stay reserved up to a day too long, and a stopped application would never release it). Reserving every value ever written (a typing slip, or someone else's name written on purpose, would be booked for a month). Putting the former value back at a sign-in (it would undo what the person wrote). Two columns `ancien_login` and `ancien_mail` on the account (a second change would forget the first value, still in use). A command line for the manual release (AD-53: what a human does has a screen). Telling the person that a value is reserved by somebody else (it would confirm a former name).

## Consequences

The admin reads former logins and mails on E-5, and only those. A released value is free: AD-connexion-8 states the risk that remains. A session already open is not closed by a release. A person cannot see or release their own former values: they ask the admin.
