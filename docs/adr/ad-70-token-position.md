# AD-70 — Token position

## Status

In force.

## Context

Binds: `elements_carte`, E-11.

Prevents: positions that break when the screen is resized or the background replaced.

## Decision

A token position is two numbers from 0 to 100, percentages of the width and the height of the map frame, rounded to two decimals; a value outside the range is clamped to the edge. The frame takes the aspect ratio of the background image (16/10 without a background), so a position keeps its meaning at any screen size and if the background is swapped for an image of the same ratio. There is no version and no lock: when two GMs move the same token, the last write wins (a position is not content).

## Rejected options

Pixels (they break on resizing).
