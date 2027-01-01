# AD-37 — Streamed attachments

## Status

In force. Amended by AD-seance-5 for the animated displays of the session.

## Context

Files can be large; reading one fully into memory, or letting the browser guess its type, is unsafe.

## Decision

A file is streamed. The response carries `X-Content-Type-Options: nosniff`; an image of the four supported types is served inline, everything else as a download under the original name.

## Consequences

Memory stays flat whatever the size. Serving details (headers, cache) are those of AD-66.
