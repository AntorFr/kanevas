# AD-33 — A session report is created through a dedicated route

Status: in force (the route takes the id of an adventure sheet, AD-124).

## Context

A session report is a sheet of type `compte_rendu`, but its creation is open to any member of the universe, while creating a sheet is a GM permission.

## Decision

A session report is created through `POST /api/univers/:id/comptes-rendus`, open to any member, which composes the creation of the sheet and of its section (AD-61). The body names the adventure by `campagneId`, the id of an adventure sheet (campaign or scenario) the caller reads.

## Rejected options

Creating the report through the generic sheet route: it is GM-only and would need an exception in every guard.

## Consequences

The route is thin over `creerCompteRendu` (AD-2). A report names its adventure only to a reader who reads that adventure (AD-34, AD-124).
