# AD-44 — The image tool checks write permission before generating

## Status

In force.

## Context

Generating an image spends the image engine, a scarce resource, and a generated image ends up attached to a section.

## Decision

The assistant's image tool checks that the account may write the section **before** generation. It then adds the image through the one add function of the media library, `ajouterFichier` (AD-117): the image enters the library, attributed to the requesting GM, with its visibility deduced from the section, and is joined to the section. One image per request.

## Consequences

A refused request spends nothing. The image is an ordinary library file; the GM may reserve, remove or replace it from E-9 or E-19.
