# Screen gestures and their token doors

Part of [API](../api.md). What a GM does on the screen, a script holding the GM's token must be able to do, under the same checks. This page says how the product keeps count of it: a census names, for every write route of the screens, the token door that does the same gesture, the written exception, or the gap; a test fails when a write route arrives without one.

## Needs

- **B-gestes-ecran-1** — For every write route of the screens, across all tools, the documentation says which token door does the same gesture (an address of the token API or a tool of the MCP door, and which of the two), or that none does. A gap is visible; filling it is decided case by case, elsewhere.
- **B-gestes-ecran-2** — A write route added without a token door and without a written, reasoned exception fails a test that names the route and says what to write; giving it a door or an exception turns the test green.

## What counts

- **A write route of the screens** is a route of the whole application (`PARTIES` of `src/app.ts`) whose method is not `GET`, `HEAD` or `OPTIONS`, and whose address is neither under `/api/v1`, nor under its alias `/api/import/v1`, nor under `/mcp`. Session, sign-in and stub routes count: they are listed as exceptions, not left out in silence. The method decides, not the effect: a `POST` that stores nothing has its line too.
- **A token door** is a write route of `/api/v1` (the alias is never cited), or a tool the MCP door lists. The token routes are those any part of `PARTIES` mounts under `/api/v1` (mostly the parts `api` and `instance`, and the instance sounds in `ouvertes`); the tools are what the MCP door answers to `tools/list`.
- A route is written `METHOD address` as it is registered, each parameter without its pattern: `:cid(^[0-9]+$)` reads `:cid`. The token routes of a universe are registered with `:id`, under `/api/v1` as under the alias; the API pages write `:u` for a key or an id.

## The census

It lives in `docs/guides/gestes-api/lot-<name>.md`, one page per subsystem or tool, each a table with one line per route. A route goes in the lot that already holds its neighbours. A page near 60,000 bytes continues in `lot-<name>-2.md`. Whoever adds a write route writes its line in the same commit ([AD-gestes-ecran-1](../../adr/ad-gestes-ecran-1-the-census-is-documentation-the-test-reads.md)).

```
| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `DELETE /api/univers/:id/fiches/:fid` | delete a sheet | door | API `DELETE /api/v1/univers/:id/fiches/:cle` |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres` | place a body | door | MCP `swn_placer_astre` |
| `POST /api/auth/logout` | sign out | exception | session: closes the browser's session, a token has none |
| `POST /api/univers/:id/membres` | add a member | missing | no door reaches the members of a universe |
```

| Verdict | When | Last cell |
|---|---|---|
| `door` | the **whole** gesture can be done with a token, possibly through a wider write (the `PUT` of a sheet that carries its sections) | one or more `` API `METHOD /api/v1/…` `` or `` MCP `tool` ``, separated by ` ; `, then an optional ` — note` |
| `exception` | nothing is missing, or the door is withheld on purpose | `<kind>: <reason>`, a kind of the table below |
| `missing` | no token door does it, **or only a part of it**: a field, an effect or a refusal that the door does not have | what cannot be done, and the nearest door if there is one |

| Kind of exception | Meaning | The reason holds |
|---|---|---|
| `session` | the gesture exists only for a browser's session (sign out) | why |
| `no-write` | the route stores nothing (a preview, a calculation) | what it answers |
| `decision` | a written decision or need withholds the gesture from tokens | its identifier (`AD-…`, `B-…`, written in `docs/` outside the census), or, for a rule that has none, the page that states it (`docs/systemes/….md`) |
| `stub` | the route is for the stub or a trial tool, not offered in production | why |
| `awaited` | a planned feature brings the door | the identifier of the feature (`kanevas-…`), then the door it brings |

A new route cannot be `missing` (the list is closed): if no token door does its gesture and it is not `session`, `no-write` or `stub`, open a door in the same change, or first have the exception decided (a written decision, or a planned feature that brings the door). A gesture on a character (`…/outils/swn/personnages/…`) takes `door` or `awaited: kanevas-personnages-assistant, …` only.

Between `exception` and `missing`, the default is `missing`: « we would rather not » is an exception only once it is decided and written. Before writing `door`, read both handlers: the same service or the same rule must stand behind them, with the same role required.

## The guard

`scripts/gestes-api.mjs` holds the pure logic (reading the lines, listing the faults); `src/routes/gestes-api.test.ts` mounts the whole application, collects its routes as they are registered, and asks the MCP door for its tools. Each of these is a fault, told in one sentence that names the route:

1. a write route of the screens with no line, or with two; the sentence says where to write the line and what the verdicts are;
2. a line whose route no longer exists;
3. a verdict or a kind of exception that is not in the tables above, or an empty gesture;
4. a `door` with no API address or MCP tool, or one that does not exist;
5. an exception with no reason after its kind, a `decision` with neither an identifier nor a page that exists, an `awaited` with no feature identifier;
6. a `missing` line that is not in the closed list, or an entry of the closed list with no `missing` line.

The **closed list** `MANQUES_CONNUS` of the test holds the gaps found when the census was made ([AD-gestes-ecran-2](../../adr/ad-gestes-ecran-2-the-list-of-gaps-is-closed.md)): a new route cannot join it, and filling a gap takes its entry out.

What the guard does not prove: that a door does the same thing as the screen. That is read by whoever writes the line and by the review.
