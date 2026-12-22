# AD-ecrans-ui-4 — A module is read by its top-level declarations

## Status

In force.

## Context

Changing the body of one component of `composants.tsx` concerns the screens that use that component.

## Decision

For a touched `.ts`/`.tsx` module a page reaches by named demands, each top-level statement is compared between the two versions by its source text (`getText()`: comments inside a declaration count, comments between statements do not); changed means added, removed or different. The changed names are propagated inside the file to every declaration that mentions them (identifier occurrence, transitively), and a changed import statement counts as changing the local names it binds. The touched names are the exports among the changed declarations plus the names of a changed `export { … }` clause. A screen is touched when its demand on the module is `true` or contains one of them. In doubt every screen reaching the module is touched: a changed top-level statement that binds no name (an expression, a side-effect import), a changed `export default` with a `true` demand, a changed `export =`, a file that does not parse. A type-only declaration that changed and that no value declaration mentions touches nobody (AD-touches-3).

## Consequences

A changed `lucide-react` import line touches the screens that use a declaration built on a changed icon.
