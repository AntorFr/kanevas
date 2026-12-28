// The six palette names of a map mark (system, zone, element). A leaf file on purpose: `ecriture-carte.ts` and
// `elements-aspect.ts` both read it at load time, and importing each other for it made an import cycle.
export const COULEURS = ['accent', 'table', 'ambre', 'danger', 'neutre', 'clair'] as const;
