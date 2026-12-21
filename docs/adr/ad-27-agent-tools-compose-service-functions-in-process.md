# AD-27 — Agent tools compose service functions in-process

## Status

In force.

## Context

A tool could call the HTTP routes or carry SQL of its own.

## Decision

A tool is a description, a zod schema and an executor that calls the same service function a route calls (AD-2). No internal HTTP call, no SQL in a tool. Account, universe and role are closed over by `catalogueDe`; they are never a tool parameter. The one stated exception is the seven library tools of the administrator token (AD-portes-1), which take their targets as parameters and are never in `catalogueDe`.

## Rejected options

Tools calling the API over HTTP (a second guard, a second serialisation); tools with their own queries (a second place that decides what a reader may see).

## Consequences

A refusal of a service reaches the model as `{ok:false, erreur}` in the interface's words and adds no event.
