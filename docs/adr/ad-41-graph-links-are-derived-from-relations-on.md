# AD-41 — Graph links are derived from relations on read

## Status

In force.

## Context

Binds: E-11 (graph), `lireCarte`, `lireRelations`, AD-64.

Prevents: a second copy of the relations that drifts from the sheets, and a link that shows a relation the reader may not read.

## Decision

A graph stores only its elements. Its links are never stored: on read, for two returned elements A and B, one link exists for each relation carried by a section of A that the reader reads, that targets B, and that is readable under both guards of AD-64 (through the same relation-reading function as the sheet). A link is returned only if both of its ends are. The label of a link is the nature of the relation, the qualifier after it; a free relation keeps its qualifier. The link carries `nature` and `qualificatif` beside the label.

## Consequences

A relation added or removed on a sheet appears on the graph at the next load. Two readers of the same graph can see different links.
