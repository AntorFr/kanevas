# AD-38 — A map element is returned only if its sheet is readable

## Status

In force.

## Context

Binds: E-11, `lireCarte`, the graph.

Prevents: a token or a node revealing that a sheet exists, or its title, to a reader who may not read it.

## Decision

An element of a map (token or node) is returned to a reader only if its sheet is readable by that reader (`peutVoirFiche`: at least one readable section; a GM outside Player mode reads every sheet of the universe). An element whose sheet is not readable is absent from the response, from the « Sur la carte » list and from the graph, without a count or a marker.

## Consequences

A token whose sheet becomes unreadable disappears on the next load, without a trace. The same rule names the sheet a map is attached to (AD-142) only to a reader of that sheet. The rule is written in the page of the maps.
