# AD-28 — No conversation is stored: the thread lives in the browser

## Status

In force.

## Context

A stored conversation would be content that outlives its author's rights and needs its own deletion rules.

## Decision

The thread is a store in memory of the page (`frontend/src/ecrans/assistant/fil.ts`), outside the router and outside browser storage. It survives screen changes and closing the panel, and disappears on reload, universe change and sign-out. The server keeps nothing between two requests.

## Rejected options

Storing threads server-side (retention, rights, deletion); browser storage (survives sign-out).

## Consequences

Each request carries the message and the last 20 messages (AD-75). A proposal made by the assistant outlives the thread that showed it (AD-79).
