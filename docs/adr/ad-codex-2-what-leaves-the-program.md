# AD-codex-2 — What leaves the program: the address and the code, nothing else

## Status

In force.

## Context

The program's output may quote credentials.

## Decision

The scan keeps (a) the first `https` address whose host is `openai.com`, `chatgpt.com` or a subdomain of either, (b) the first token matching `[A-Z0-9]{4}-[A-Z0-9]{4,6}` printed after it. The output is cleaned of terminal escapes, bounded (64 KiB tail), never logged, never returned, never put in an error. A failure is the fixed code `connexion_impossible` / `connexion_expiree` with a fixed message; the only diagnostic logged is the exit code or « délai dépassé ». `auth.json` is never read: connected means the file exists and its date is the file's `mtime`. The code is shown only to the admin who started the session and is not stored beyond it.

## Consequences

Nothing of `auth.json` reaches a response, a log line or an error.
