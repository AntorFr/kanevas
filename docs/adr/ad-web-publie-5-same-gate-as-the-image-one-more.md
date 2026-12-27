# AD-web-publie-5 — Same gate as the image, one more job

## Status

In force.

## Context

A version without its attested content must publish nothing.

## Decision

The job `web` of `docker-publish.yml` `needs: attestation` (a tag without the `tests-complets` attestation publishes neither), builds the archive once for `linux/amd64` (the content is architecture-free), computes the `.sha256`, then uploads both to the Release of the tag with `gh release upload --clobber`. It runs `gh release create <tag> --verify-tag --title <tag> --notes 'Web build of this version.'` (with `--prerelease` when the tag has a `-`) only if the Release does not exist yet; the notes are written afterwards by `gh release edit`, and an existing Release is never re-created. `workflow_dispatch` re-runs it for a tag attested later. It needs `contents: write`, for this job only; it posts nothing and adds no required status.

## Consequences

The notes of a version stay the merge's business.
