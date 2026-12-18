# AD-touches-2 — A named import links the symbols it names, not the folder

## Status

In force.

## Context

A page that uses one export of a barrel (`ui/index.ts` re-exporting every module of the design system) must not reach every module of the barrel.

## Decision

`import { A, B } from '../ui'` reaches `ui/index.ts` (the file imported, whose own `import './x.css'` run) and, through its `export * from './m'` and `export { … } from './m'`, only the modules that export `A` or `B`, followed down the re-export chain. The exports of a module are read from its declarations (`export const|function|class|enum|type|interface`, `export { a, b as c }`, `export default`, its own re-exports). When in doubt the whole chain is reached: a namespace import (`import * as ns`), a symbol no module of the chain declares, a re-export the parser cannot enumerate, and a default import. A touched file that is a barrel itself touches every page that reaches it.

## Consequences

The same rule serves the socle's reach of an off-screen test (AD-socle-3).
