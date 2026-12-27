# AD-ecrans-ui-5 — `ui.css` is read rule by rule

## Status

In force.

## Context

Changing one rule of the shared stylesheet concerns the screens that show its classes.

## Decision

The two versions are cut into rules by a small brace-balancing reader (comments dropped, whitespace normalised, `@media` and `@supports` bodies cut into their own rules and keyed by their prelude). The sequence diff gives the rules removed and added; a rule both removed and added (a move, which changes the cascade) is not bounded and touches every screen. For each changed style rule, each selector gives the class names it requires (classes inside `:not(`, `:has(`, `:is(`, `:where(` are ignored; pseudo-classes and attributes are not classes). Every screen reaching `ui.css` is touched by a selector that requires no class (`*`, `html`, `body`, `h1`, `a`, `:root`, `:focus-visible`), any `@keyframes`, `@font-face`, `@property`, `@layer`, `@import`, a custom property declared outside a class, a CSS file that does not parse. A rule is relevant to a screen when some selector has all its classes possibly used by the files the screen's page reaches (whole files); a class `a-b-c` is possibly used when the file text holds the name as a whole token or a string fragment that is one of its hyphen prefixes ending with `-` (`a-`, `a-b-`: a name built at run time). A class that no frontend source mentions, or that a server source (`src/**`, not tests) mentions (HTML built by the server), touches every screen.

## Rejected options

A hand-kept map of class to screens (it drifts from the code). Reading the bundler's CSS graph (it needs `build`, which `--liste` does not do). A rule « the design system touches every screen only on token files » by path (`ui.css` and `composants.tsx` carry rules every screen shows, so the content decides). Matching a class by its exact token only (a class built at run time would be missed, and a missed screen is a screen not played).

## Consequences

The screens touched are those that reach `ui.css` and for which a changed rule is relevant.
