# AD-sous-systeme-1 — An application literal is a read of the repository only where it builds a path

## Status

In force.

## Context

AD-socle-4 makes every string literal of a file in a test's reach that names a tracked file or folder an edge. For the application's own sources (`src/` and `frontend/src/`, tests, `src/e2e/` and `src/scripts-tests/` excepted) that rule reads words as folders: the HTML attribute `'src'` in `services/markdown.ts` names the folder `src/`, the role `'assistant'` in `services/fiches.ts` names `src/services/assistant/`, the key `'db'` in `app.ts` names `src/db/`. Measured on `main` at `14edb196`: every test that reaches `markdown.ts` reached every file of `src/`, which alone put about 530 of the 608 server tests in the socle of any change of a service. The same sources are already exempt from the doubt and from the built reference, for the same reason (they read volumes at run time, not the repository).

## Decision

In an application source, a string literal is an edge only when it is an argument, directly or through the path builders the script already knows (`BASES`: `join`, `resolve`, `new URL`, `fileURLToPath`, …), of a call that reads, lists, runs or imports (`readFileSync`, `readFile`, `readdirSync`, `readdir`, `existsSync`, `statSync`, `createReadStream`, `spawn`, `spawnSync`, `exec*`, `fork`, `import()`), or the initialiser of a constant that such a call receives. `join(import.meta.dirname, 'migrations')` in `src/db/db.ts` stays an edge to `src/db/migrations/`; `'src'` as an attribute name, `'assistant'` as a role, `'db'` as a decoration name are not. A call is a run only by what it calls: `exec` and `execSync` called bare, or as a property of a namespace bound to `node:child_process` (`cp.exec(…)`); `.exec(…)` on any other object (a regular expression: `REFERENCE_FICHIER.exec(String(t.attrGet('src')))` in `services/markdown.ts`) is neither a run nor a doubt, in every file the script reads, tests included. Literals of tests, of `src/e2e/`, of `src/scripts-tests/` and of `scripts/` keep the rule of AD-socle-4 unchanged.

## Rejected options

Excluding all literals of application sources (the migrations folder that `db.ts` reads is a real input of every test that opens a database; AD-socle-5 counts it). A list of words never to read as folders (it drifts, and the next attribute name brings the same fault back). Renaming the folders or the literals (the fault is in the reading, not in the words).

## Consequences

The rule narrows a choice, so it has its trap in `src/scripts-tests/` (AD-socle-10): a small repository where an application file holds the literal `'src'` as a value and `join(import.meta.dirname, 'migrations')` as a path; a test reaching it is chosen by a change under `migrations/` and not by a change of an unrelated file of `src/`. The test fails without the rule. The run rule has its own trap: an application file calling `RE.exec(String(x.get('src')))` and reached by a test leaves that test out of the socle of an unrelated change of `src/`, and not in doubt (amended 2026-12-24: the first delivery counted the method `.exec` of a regular expression as a shell, which kept `'src'` an edge for every test reaching `markdown.ts`; measured on `4820b83a`, a lone server test file still chose 549 tests).
