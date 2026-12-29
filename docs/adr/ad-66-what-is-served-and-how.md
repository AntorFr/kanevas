# AD-66 — What is served, and how

## Status

In force. Amended by AD-seance-5 for the animated displays of the session.

## Context

A file whose name says `.png` can be HTML; the browser must never run an uploaded file.

## Decision

The type of a file is determined by the server on upload from the first bytes' signature (PNG, JPEG, GIF, WebP); the type the browser claims is ignored. A recognised image is served inline with its type; everything else (SVG, HTML, PDF…) is served as `application/octet-stream` with `Content-Disposition: attachment` and the encoded original name. Always `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`; `Cache-Control: private, no-store` unless the address carries the current token (AD-93).

## Rejected options

Serving inline by extension; an embedded PDF preview.

## Consequences

SVG is never rendered in the page. The kind of a file (image or document) is deduced from its type and not stored.
