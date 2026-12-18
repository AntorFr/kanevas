# AD-agents-1 — The agents block of the prompt

## Status

In force.

## Context

The prompt lists skills; agents need the same kind of line.

## Decision

`compositionAssistant` adds, after « Skills disponibles » and only if `elementsActifs` holds an element of kind `agent`, a block « Agents disponibles » with one line `nom — description` per agent, ordered by `nom` case-insensitively. Only the description enters the prompt: the body and the `outils` of an agent never do. An audience that sees no agent gets no block and no heading.

## Rejected options

A second prompt builder.
