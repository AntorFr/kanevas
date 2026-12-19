// The core's drawings off the main thread (carte-allure): a module worker that loads `coeur` once and answers `{ id, travail }`
// with the RGBA bytes, transferred, or the core's refusal. No logic here: the core decides everything (AD-139).
import init, { dessiner_astre, dessiner_cartes, dessiner_ciel_cube, dessiner_formation, dessiner_rochers, dessiner_scene } from '../../../rust/pkg/coeur/coeur.js';

/** What the worker draws: a body from its aspect (`dessiner_astre`), the photograph of a body (`dessiner_scene`) or of a formation
 *  (`dessiner_formation`), the stone sheet of a material (`dessiner_rochers`), or what the 3D view needs: a body's maps
 *  (`dessiner_cartes`) and its sky (`dessiner_ciel_cube`). */
export type Travail =
  | { genre: 'astre'; aspect: string; cote: number; version: number; angle?: number; lumiere?: string }
  | { genre: 'scene'; entree: string; largeur: number; hauteur: number; version: number; angle?: number; lumiere?: string }
  | { genre: 'formation'; entree: string; largeur: number; hauteur: number; version: number; lumiere?: string }
  | { genre: 'rochers'; materiau: string; cas: number; version: number }
  | { genre: 'cartes'; entree: string; cote: number; version: number; angle?: number; lumiere?: string }
  | { genre: 'ciel-cube'; graine: number; cote: number; version: number };

/** The answer: the bytes, the core's refusal, or `demarrage` when the core itself could not load (the page then draws on its own thread). */
export type Reponse = { id: number; ok: true; octets: Uint8Array } | { id: number; ok: false; erreur: string; demarrage?: boolean };

const fil = self as unknown as Worker;
const pret = init().then(() => true, () => false);

fil.addEventListener('message', (e: MessageEvent<{ id: number; travail: Travail }>) => {
  const { id, travail } = e.data;
  void pret.then((charge) => {
    if (!charge) { fil.postMessage({ id, ok: false, erreur: 'core', demarrage: true } satisfies Reponse); return; }
    try {
      const octets = travail.genre === 'astre'
        ? dessiner_astre(travail.aspect, travail.cote, travail.version, travail.angle, travail.lumiere)
        : travail.genre === 'scene'
          ? dessiner_scene(travail.entree, travail.largeur, travail.hauteur, travail.version, travail.angle, travail.lumiere)
          : travail.genre === 'formation'
            ? dessiner_formation(travail.entree, travail.largeur, travail.hauteur, travail.version, travail.lumiere)
            : travail.genre === 'cartes'
              ? dessiner_cartes(travail.entree, travail.cote, travail.version, travail.angle, travail.lumiere)
              : travail.genre === 'ciel-cube'
                ? dessiner_ciel_cube(travail.graine, travail.cote, travail.version)
                : dessiner_rochers(travail.materiau, travail.cas, travail.version);
      fil.postMessage({ id, ok: true, octets } satisfies Reponse, [octets.buffer]);
    } catch (err) {
      fil.postMessage({ id, ok: false, erreur: String(err) } satisfies Reponse);
    }
  });
});
