import { env } from '../config/env.js';
import { verifierDeclaration, type DeclarationModule } from './declaration.js';
import { poserFournisseurDeCrochets } from '../services/crochets-depart.js';

/** The modules laid so far (`poserModules`); empty until something lays them. */
const poses: DeclarationModule[] = [];

/** Adds modules to the laid list: a union in order of first laying, a module laid twice is held once (several seeds or parts may each lay theirs). */
export function poserModules(liste: DeclarationModule[]): void {
  for (const m of liste) if (!poses.some((p) => p.nom === m.nom)) poses.push(m);
}

/** The offered modules with every tool they declare, available or not: for what must outlive an absence (stored choices). */
export function modulesDeclares(): DeclarationModule[] {
  const stub = env.KANEVAS_STUB === '1' || env.NODE_ENV === 'test';
  return poses.filter((m) => stub || !m.reserveBouchon);
}

export function modulesActifs(): DeclarationModule[] {
  // A tool that says it is not available (generation without an image engine) is absent, like an unregistered one.
  return modulesDeclares().map((m) =>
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
