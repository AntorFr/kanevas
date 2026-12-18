# AD-agentique-8 — A skill is one Markdown text; the front matter is read once

## Status

In force.

## Context

Each tool could read a `SKILL.md` its own way.

## Decision

At add and modify, a skill's `contenu` that opens with a `---` front matter has its `name` and `description` read from it when the request does not give them, a given value winning; the front matter is dropped from the stored `contenu`. No header and no name given is `contenu_invalide`. The body is plain text for the model; E-39 shows it through `rendreMarkdown` with `nature: 'texte'` (links limited, `html: false`) and nowhere else. Auxiliary files of a skill directory are not imported.
