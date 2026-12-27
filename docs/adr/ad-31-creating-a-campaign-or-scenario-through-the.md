# AD-31 — Creating a campaign or scenario through the GM agent uses the routes' functions

Status: replaced by AD-126.

## Context

The assistant's GM catalogue carried a tool to create a campaign and one to create a scenario.

## Decision

Both tools call the same service functions as the routes, never a path of their own.

## Rejected options

None recorded.

## Consequences

The principle (tools compose services, AD-27) holds. The two tools are replaced by the single `creer_fiche` of AD-126, since an adventure is a sheet.
