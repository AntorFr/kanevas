import { env } from '../config/env.js';
import { verifierDeclaration, type DeclarationModule } from './declaration.js';
import { essai } from './essai/index.js';
import { swn } from './swn/index.js';
import { battlemap } from './battlemap/index.js';
import { poserFournisseurDeCrochets } from '../services/crochets-depart.js';

/** Every module that ships, in one list; the ones marked `reserveBouchon` (the trial module alone) are offered only under the stub or in test. */
const TOUS: DeclarationModule[] = [essai, swn, battlemap];

export function modulesActifs(): DeclarationModule[] {
  const stub = env.KANEVAS_STUB === '1' || env.NODE_ENV === 'test';
  // A tool that says it is not available (generation without an image engine) is absent, like an unregistered one.
  return TOUS.filter((m) => stub || !m.reserveBouchon).map((m) =>
    m.outils.some((o) => o.disponible?.() === false) ? { ...m, outils: m.outils.filter((o) => o.disponible?.() !== false) } : m);
}

export function verifierRegistre(modules: DeclarationModule[] = modulesActifs()): void {
  const noms = new Set<string>();
  for (const module of modules) {
    if (noms.has(module.nom)) throw new Error(`Duplicate module: ${module.nom}.`);
    noms.add(module.nom);
    verifierDeclaration(module);
  }
}

// The core's departure hooks (AD-personnages-gerer-4) list the tools through the registry, registered here to avoid a cycle.
poserFournisseurDeCrochets(() => modulesActifs().flatMap((m) => m.outils));
