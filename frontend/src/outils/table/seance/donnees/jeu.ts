// The game of a package (session model § 11.3; AD-seance-4): what the engine of the page waits for under `monter`. The rules of
// the session, the view of the players and the words of the journal, made ONCE from what the package carries, with the very
// files the server runs: the thread, the decider of the core, and the pure rules each tool registers on the page.
//
// A tool is taken when the package carries its share (`paquet.contributions[outil]`) AND it registered rules (`regles` of its
// line in `modules.ts`). A tool that has none yet brings nothing: a command of one of its modules is refused by the core as an
// unknown module, and the session plays with the rest.
//
// WHAT THE PACKAGE DOES NOT SAY. It names the file behind each key (`fichiers`), not WHICH key is the portrait of a participant
// or of a lore sheet: `PreparationFil.portrait` and `.fiches` are left out here, and a portrait is drawn without its picture.
import { phrase } from '../../../../../../src/outils/table/seance/dire';
import { preparationDuPaquet, type OutilFil, type PreparationFil } from '../../../../../../src/outils/table/seance/effets';
import { moduleFil } from '../../../../../../src/outils/table/seance/fil';
import { assemblerRegles } from '../../../../../../src/outils/table/seance/frontiere';
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { decideurSocle } from '../../../../../../src/outils/table/seance/socle';
import { construireVue } from '../../../../../../src/outils/table/seance/vue';
import { OUTILS_SEANCE, type OutilSeance } from '../modules';
import type { Jeu } from './moteur';

/** The print of the file behind each key the package names: the sounds and the files of the scenes, then every file by key. */
function empreintesParCle(paquet: Paquet): ReadonlyMap<string, string> {
  const parCle = new Map<string, string>();
  for (const s of paquet.scenes) for (const x of [...s.sons, ...s.fichiers]) if (x.media) parCle.set(x.cle, x.media);
  for (const f of paquet.fichiers) parCle.set(f.cle, f.media);
  return parCle;
}

/** The game of this package. `outils` is the registry of the page; a test hands its own. */
export async function monterJeu(paquet: Paquet, outils: readonly OutilSeance[] = OUTILS_SEANCE): Promise<Jeu> {
  const apports: OutilFil[] = await Promise.all(outils.filter((o) => o.regles !== undefined && Object.hasOwn(paquet.contributions, o.outil)).map(async (o) => {
    const { modules, contexte, ...reste } = await o.regles!();
    return { ...reste, modules: modules(), systeme: contexte(paquet.contributions[o.outil]) };
  }));
  const preparation: PreparationFil = { ...preparationDuPaquet(paquet), outils: apports };
  const regles = assemblerRegles({ fil: moduleFil(preparation), socle: decideurSocle, outils: apports, element: (cle) => paquet.elements.find((e) => e.cle === cle) });
  const empreintes = empreintesParCle(paquet);
  return {
    regles,
    vue: (etats) => {
      const { vue, medias } = construireVue({ etats, regles, preparation });
      // A token whose file is not in the package is left out: the screen draws the name without its picture.
      return { vue, medias: Object.fromEntries(Object.entries(medias).flatMap(([jeton, cle]) => (empreintes.has(cle) ? [[jeton, empreintes.get(cle)!]] : []))) };
    },
    phrase: (entree, noms) => phrase(entree, noms, (module) => regles.modules.get(module)?.dire),
  };
}
