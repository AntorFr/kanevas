// A preparation held in memory, from a package given by the caller: for the tests and the boards of the page. It READS the
// package and answers the writes by what they would leave, without any rule of the server; every call is noted.
// Never imported by a screen. This file names no game system.
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import type { Archive, Aventure, Entourage, SectionAventure } from '../donnees/entourage';
import { ErreurAcces, type AccesPreparation } from '../donnees/port';

/** What the caller may set over the package. */
export interface EssaiPreparation {
  seance?: Partial<SeanceLue>;
  /** The adventures of the universe, each with its sections. */
  aventures?: (Aventure & { sections: SectionAventure[] })[];
  /** The archives of the media library. */
  archives?: Archive[];
  /** Keys of the elements the session carries itself. */
  propres?: readonly string[];
}

export function preparationDuPaquet(paquet: Paquet, essai: EssaiPreparation = {}): { acces: AccesPreparation; entourage: Entourage; appels: [string, ...unknown[]][] } {
  const appels: [string, ...unknown[]][] = [];
  const propres = new Set(essai.propres);
  let seance: SeanceLue = { ...paquet.seance, ouverte_le: null, close_le: null, bail: null, ...essai.seance };
  let { scenarios, elements, manques } = paquet;
  const media = (cle: string) => paquet.fichiers.find((f) => f.cle === paquet.portraits?.[cle])?.media ?? null;
  // What only the server says: where someone comes from. The key stands for it here, and the names are the example's own.
  let participants = paquet.participants.map((p) => ({ ...p, source: p.cle.slice(p.cle.indexOf('.') + 1), portrait: media(p.cle) }));
  const fiches = Object.fromEntries(Object.entries(paquet.portraits ?? {}).filter(([cle]) => !cle.includes('.'))
    .map(([cle, fichier]) => [cle, { nom: paquet.fichiers.find((f) => f.cle === fichier)?.nom, portrait: media(cle) }]));
  const scenes = paquet.scenes;
  const noter = <T>(nom: string, args: unknown[], rend: () => T): Promise<T> => {
    appels.push([nom, ...args]);
    return new Promise((ok) => ok(rend()));
  };
  const ecrit = (): SeanceLue => (seance = { ...seance, version: seance.version + 1 });
  const artefacts = paquet.artefacts.map((a) => ({ cle: a.cle, fichier: `${a.cle}-archive`, forme: 1, manifeste: a.manifeste, contenu: a.contenu, version: 1 }));
  const porte = (p: { scenario: string } | { seance: string }) => elements.flatMap((e) => {
    if ('seance' in p) return propres.has(e.cle) ? [e] : [];
    const s = scenarios.find((x) => x.fiche === p.scenario);
    const autre = scenarios.find((x) => x.prefixe !== '' && e.cle.startsWith(`${x.prefixe}.`));
    if (!s || propres.has(e.cle) || (autre?.prefixe ?? '') !== s.prefixe) return [];
    return [s.prefixe === '' ? e : { ...e, cle: e.cle.slice(s.prefixe.length + 1), section: e.section?.replace(`${s.prefixe}.`, '') ?? null }];
  });
  const acces: AccesPreparation = {
    listerSeances: (curseur) => noter('listerSeances', [curseur], () => ({ seances: [seance], curseur: null })),
    lireSeance: (cle) => noter('lireSeance', [cle], () => seance),
    poserSeance: (cle, entete) => noter('poserSeance', [cle, entete], () => { seance = { ...seance, titre: entete.titre, serie: entete.serie ?? seance.serie, ouverture: entete.ouverture ?? seance.ouverture }; return ecrit(); }),
    supprimerSeance: (cle) => noter('supprimerSeance', [cle], () => {}),
    poserScenarios: (cle, c) => noter('poserScenarios', [cle, c], () => { scenarios = c.scenarios.map((s, position) => ({ position, fiche: s.fiche, prefixe: s.prefixe ?? '' })); return ecrit(); }),
    poserScenes: (cle, c) => noter('poserScenes', [cle, c], ecrit),
    poserParticipants: (cle, c) => noter('poserParticipants', [cle, c], () => { participants = participants.flatMap((p) => { const x = c.participants.find((y) => y.genre === p.genre && y.source === p.source); return x ? [{ ...p, nom: x.nom ?? p.nom }] : []; }); return ecrit(); }),
    confier: (cle, participant, compteId) => noter('confier', [cle, participant, compteId], () => {}),
    lirePreparation: (cle) => noter('lirePreparation', [cle], () => {
      if (cle !== seance.cle) throw new ErreurAcces('introuvable');
      return { seance, scenarios, preparation: { scenes, elements, participants, fiches, reserve: paquet.reserve, artefacts: artefacts.map(({ cle: c, manifeste, contenu }) => ({ cle: c, manifeste, contenu })), manques } };
    }),
    lireManques: (cle) => noter('lireManques', [cle], () => (manques = [])),
    lireElements: (p) => noter('lireElements', [p], () => ({ elements: porte(p), empreinte: '0'.repeat(32) })),
    poserElements: (p, poses, empreinte) => noter('poserElements', [p, poses, empreinte], () => ({ creees: 0, mises_a_jour: poses.length, inchangees: 0, refusees: 0, refus: [] })),
    retirerElement: (p, cle) => noter('retirerElement', [p, cle], () => { elements = elements.filter((e) => e.cle !== cle); }),
    listerArtefacts: () => noter('listerArtefacts', [], () => artefacts),
    poserArtefact: (cle, fichier, version) => noter('poserArtefact', [cle, fichier, version], () => ({ ...artefacts[0]!, cle, fichier })),
    retirerArtefact: (cle) => noter('retirerArtefact', [cle], () => {}),
    adresseMedia: (ref) => ref,
  };
  const entourage: Entourage = {
    listerAventures: () => noter('listerAventures', [], () => (essai.aventures ?? []).map(({ sections: _s, ...a }) => a)),
    lireSections: (a) => noter('lireSections', [a.cle], () => essai.aventures?.find((x) => x.cle === a.cle)?.sections ?? []),
    listerArchives: () => noter('listerArchives', [], () => essai.archives ?? []),
    listerMembres: () => noter('listerMembres', [], () => [{ compteId: 1, nom: 'antor', mj: true }, { compteId: 2, nom: 'lea', mj: false }]),
    listerAPart: (cle) => noter('listerAPart', [cle], () => []),
    lireAPart: (cle, id, apres) => noter('lireAPart', [cle, id, apres], () => ({ lignes: [], suite: null })),
    reglerAPart: (cle, id, regle) => noter('reglerAPart', [cle, id, regle], () => { throw new ErreurAcces('introuvable'); }),
    listerOrphelins: () => noter('listerOrphelins', [], () => []),
  };
  return { acces, entourage, appels };
}
