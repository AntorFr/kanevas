// The core's drawings off the main thread (carte-allure): one module worker for the page (`rendu-worker.ts`), its answers matched
// by id. Where no worker can run, or its core cannot load, the same calls run on the main thread: one core, the same bytes.
import { dessiner, dessinerCartes, dessinerCielCube, dessinerFormation, dessinerRochers, dessinerScene } from './coeur';
import type { Reponse, Travail } from './rendu-worker';

export type { Travail } from './rendu-worker';

interface Attente { travail: Travail; ok: (o: Uint8Array) => void; ko: (e: Error) => void }

let ouvrier: Worker | null | undefined;
let suivant = 1;
const attentes = new Map<number, Attente>();

/** The same drawing on the main thread. */
function ici(t: Travail): Promise<Uint8Array> {
  if (t.genre === 'astre') return dessiner(t.aspect, t.cote, t.version, t.angle, t.lumiere);
  if (t.genre === 'scene') return dessinerScene(t.entree, t.largeur, t.hauteur, t.version, t.angle, t.lumiere);
  if (t.genre === 'formation') return dessinerFormation(t.entree, t.largeur, t.hauteur, t.version, t.lumiere);
  if (t.genre === 'cartes') return dessinerCartes(t.entree, t.cote, t.version, t.angle, t.lumiere);
  if (t.genre === 'ciel-cube') return dessinerCielCube(t.graine, t.cote, t.version);
  return dessinerRochers(t.materiau, t.cas, t.version);
}

/** The worker is given up: what it still owed is drawn here, and so is everything after. */
function abandonner() {
  const w = ouvrier;
  ouvrier = null;
  w?.terminate();
  const restes = [...attentes.values()];
  attentes.clear();
  for (const a of restes) ici(a.travail).then(a.ok, a.ko);
}

function ouvrierDeLaPage(): Worker | null {
  if (ouvrier !== undefined) return ouvrier;
  if (typeof Worker === 'undefined') return (ouvrier = null);
  try {
    const w = new Worker(new URL('./rendu-worker.ts', import.meta.url), { type: 'module' });
    w.addEventListener('message', (e: MessageEvent<Reponse>) => {
      const r = e.data, a = attentes.get(r.id);
      if (!a) return;
      attentes.delete(r.id);
      if (r.ok) a.ok(r.octets);
      else if (r.demarrage) { attentes.set(r.id, a); abandonner(); }
      else a.ko(new Error(r.erreur));
    });
    w.addEventListener('error', abandonner);
    ouvrier = w;
  } catch {
    ouvrier = null;
  }
  return ouvrier;
}

/** Draws `travail` off the main thread when it can; rejects with the core's refusal. */
export function enFond(travail: Travail): Promise<Uint8Array> {
  const w = ouvrierDeLaPage();
  if (!w) return ici(travail);
  return new Promise((ok, ko) => {
    const id = suivant++;
    attentes.set(id, { travail, ok, ko });
    w.postMessage({ id, travail });
  });
}
