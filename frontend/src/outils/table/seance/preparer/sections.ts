import { useEffect, useMemo, useState } from 'react';

import type { SectionAventure } from '../donnees/entourage';
import type { PorteurElements } from '../donnees/port';
import { titreScenario, usePage } from './contexte';
import { direErreur } from './textes';

interface SectionsLues { sections: SectionAventure[] | null; erreur: string | null }

/** The sections of one scenario of the session, read when it is chosen; `null` until they are. */
export function useSections(fiche: string): SectionsLues {
  const { entourage, lecture } = usePage();
  const [lu, setLu] = useState<SectionsLues & { fiche: string }>({ fiche: '', sections: null, erreur: null });
  const aventure = lecture.aventures.find((a) => a.cle === fiche);
  useEffect(() => {
    if (fiche === '') return;
    let actif = true;
    const poser = (sections: SectionAventure[], erreur: string | null): void => { if (actif) setLu({ fiche, sections, erreur }); };
    if (aventure) entourage.lireSections(aventure).then((s) => poser(s, null), (e: unknown) => poser([], direErreur(e)));
    else poser([], 'La fiche de ce scénario n’a pas pu être lue.');
    return () => { actif = false; };
  }, [entourage, fiche, aventure]);
  return lu.fiche === fiche ? lu : { sections: null, erreur: null };
}

/**
 * The sections an element of this list may be put in, named as that list names them: bare in a scenario, behind the prefix of
 * their scenario in the session. Until the sheets are read, or without them, those the scenes of the session cite.
 */
export function useSectionsDuPorteur(porteur: PorteurElements): SectionAventure[] {
  const { entourage, lecture } = usePage();
  const [lues, setLues] = useState<{ fiche: string; sections: SectionAventure[] }[]>([]);
  const { aventures, scenarios, preparation: { scenes } } = lecture;
  const seul = 'scenario' in porteur ? porteur.scenario : null;
  const fiches = scenarios.flatMap((s) => (s.fiche !== null && (seul === null || s.fiche === seul) ? [s.fiche] : [])).join(' ');
  useEffect(() => {
    let actif = true;
    void Promise.all(aventures.filter((a) => fiches.split(' ').includes(a.cle)).map((a) => entourage.lireSections(a).then((sections) => [{ fiche: a.cle, sections }], () => [])))
      .then((l) => { if (actif) setLues(l.flat()); });
    return () => { actif = false; };
  }, [entourage, aventures, fiches]);
  return useMemo(() => {
    const noms = new Map<string, string>();
    const plusieurs = fiches.includes(' ');
    for (const s of scenarios) {
      if (s.fiche === null || (seul !== null && s.fiche !== seul)) continue;
      const devant = s.prefixe === '' ? '' : `${s.prefixe}.`;
      for (const x of lues.find((l) => l.fiche === s.fiche)?.sections ?? []) noms.set(seul === null ? devant + x.cle : x.cle, plusieurs ? `${x.titre} (${titreScenario(lecture, s.fiche)})` : x.titre);
      for (const scene of scenes) {
        if (scene.section === null) continue;
        const sienne = devant === '' ? !scenarios.some((a) => a.prefixe !== '' && scene.section!.startsWith(`${a.prefixe}.`)) : scene.section.startsWith(devant);
        const cle = seul === null ? scene.section : scene.section.slice(devant.length);
        if (sienne && !noms.has(cle)) noms.set(cle, scene.titre);
      }
    }
    return [...noms].map(([cle, titre]) => ({ cle, titre }));
  }, [lues, lecture, scenarios, scenes, seul, fiches]);
}
