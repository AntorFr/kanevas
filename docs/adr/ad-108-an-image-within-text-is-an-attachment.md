# AD-108 — An image within text is an attachment of its section

## Status

Retired: replaced by AD-111. An image in a text is a reference to a media library file, `![légende](fichier:<id>)`, not an attachment of its section.

## Context

The rule tied an image in text to an attachment of the same section (`![légende](piece:<id>)`), served under the attachment guard, with a ceiling of 50 attachments per section and no media library.

## Decision

Retired. The identifier stays so that a reference to it resolves.

## Consequences

See AD-111 for the rule in force and AD-117 for its functions.
