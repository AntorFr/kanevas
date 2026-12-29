import { Flag, Play } from 'lucide-react';

import { useEcritureOuverte, useSeance } from '../../../table/seance/donnees/contexte';
import { useJournal } from '../../../table/seance/journal/crochets';
import { BlocTable, PastilleTable, ToucheTable } from '../../../table/seance/ui';
import { useMonde } from '../entites/monde';
import { sceneEnCours } from '../entites/lecture';
import { MotEchec } from './commun';
import { ouvrirPreparee } from './gestes';
import { coursesDe, type CourseListee } from './lecture';
import { useMemoire } from './memoire';

const STATUTS = { a_ouvrir: 'À ouvrir', en_cours: 'En cours', fini: 'Finie' } as const;

/** The races of the scene in play, then the others: each is opened here, resumed, or run once more. */
export function Liste() {
  const monde = useMonde();
  const { acces } = useSeance();
  const { occupe } = useJournal();
  const ouvert = useEcritureOuverte();
  const { tenue, echec } = useMemoire();
  const courses = coursesDe(monde);
  const libre = ouvert && !occupe;
  const montrer = (episode: string) => tenue.changer({ ouverte: episode, liste: false, panneau: null, echec: null });
  const ouvrir = async (c: CourseListee) => {
    const element = monde.preparation.elements.find((e) => e.cle === c.element);
    const concurrents = Array.isArray(element?.donnees.concurrents) ? (element.donnees.concurrents as { cle: string }[]).map((x) => x.cle) : [];
    const r = await ouvrirPreparee(acces, c.element!, concurrents, monde.fil.episodes);
    tenue.changer({ echec: r.echec, ...(r.episode === null ? {} : { ouverte: r.episode, liste: false, panneau: null }) });
  };
  // One plain key on the screen: the first race of the scene that can go on.
  const premiere = courses.find((c) => c.ici && c.statut !== 'fini' && !c.illisible);
  const groupe = (titre: string, l: CourseListee[]) => l.length > 0 && (
    <section aria-label={titre}>
      <h2 className="ts-crs-groupe">{titre}</h2>
      <ul className="ts-crs-colonne">
        {l.map((c) => (
          <li key={c.cle}>
            <BlocTable famille="attr" titre={c.titre} outils={<PastilleTable sens={c.statut === 'en_cours' ? 'accent' : 'neutre'}>{STATUTS[c.statut]}</PastilleTable>}>
              <div className="ts-crs-rencontre">
                <p>{c.illisible ? 'Sa préparation ne se lit pas : à revoir dans la séance.' : [c.concurrents.join(', '), c.sur > 0 && (c.etape > 0 ? `étape ${c.etape} sur ${c.sur}` : `${c.sur} étapes`)].filter(Boolean).join(' · ')}</p>
                {c.element !== null && c.episode !== null && <ToucheTable icone={Flag} disabled={!libre} nom={`Courir encore : ${c.titre}`} onClick={() => void ouvrir(c)}>Courir encore</ToucheTable>}
                {c.episode !== null
                  ? <ToucheTable variante={c === premiere ? 'principal' : 'neutre'} icone={Play} nom={`${c.statut === 'fini' ? 'Revoir' : 'Reprendre'} : ${c.titre}`} onClick={() => montrer(c.episode!)}>{c.statut === 'fini' ? 'Revoir' : 'Reprendre'}</ToucheTable>
                  : <ToucheTable variante={c === premiere ? 'principal' : 'neutre'} icone={Flag} disabled={!libre || c.illisible} nom={`Ouvrir la course : ${c.titre}`} onClick={() => void ouvrir(c)}>Ouvrir la course</ToucheTable>}
              </div>
            </BlocTable>
          </li>
        ))}
      </ul>
    </section>
  );
  const scene = sceneEnCours(monde);
  const ici = courses.filter((c) => c.ici);
  return (
    <div className="ts-crs ts-crs-liste">
      <MotEchec texte={echec} onFermer={() => tenue.changer({ echec: null })} />
      {scene && ici.length === 0 && <p className="ts-crs-vide">Pas de course dans « {scene.titre} ».</p>}
      {groupe(scene ? `Dans « ${scene.titre} »` : 'Dans la scène', ici)}
      {groupe('Ailleurs dans la séance', courses.filter((c) => !c.ici))}
    </div>
  );
}
