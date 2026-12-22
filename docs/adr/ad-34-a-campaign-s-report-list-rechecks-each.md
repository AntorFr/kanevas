# AD-34 — A campaign's report list rechecks each report section by section

Status: in force (the filter is `?campagne=<adventure sheet id>`).

## Context

A list of the reports of an adventure must never show a report whose section the reader cannot read, nor name an adventure the reader cannot read.

## Decision

`listerComptesRendus` checks each report against the reader's rights on its section; a report with nothing readable is absent from the list, with no gap and no counter. The adventure of a report is named only to a reader who reads it. The widening of the filter to descendant scenarios is AD-cr-aventure-3.

## Rejected options

Filtering in the browser: the browser filters nothing (AD-63).

## Consequences

E-13, the « Comptes-rendus » block of E-9 and the E-3 block all read this one list.
