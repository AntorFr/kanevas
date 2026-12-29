import type { ReactNode } from 'react';

import type { Approche } from '../../../../../../src/outils/table/seance/elements';
import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import { FaconDeFaire, MotTouchable, ToucheTable, type MoyenFacon } from '../ui';
import { commandeFil, useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';
import { commentLAvoir, direJet, elementDe, faconsTriees, marqueDe, nomDeCle, signe, type EtatFacon } from './modele';
import { PANNEAU_JET } from './panneau-jet';
import { dernierJetDeFacon, jetDeFacon } from './suite-jet';

/** A key that moves a counter by what the preparation says: the consequence is offered, the GM applies it. */
export function ToucheCompteur({ sur, delta, depuis, participant }: { sur: string; delta: number; depuis: string; participant?: { cle: string; nom: string } }) {
  const { preparation } = useSeance();
  const { faire, ouvert } = useGestesNotes();
  const compteur = elementDe(preparation, 'compteur', sur, depuis);
  const quoi = `${compteur?.donnees.nom ?? nomDeCle(sur)} ${signe(delta)}`;
  return (
    <ToucheTable
      marge="serree" disabled={!ouvert} precision={participant?.nom}
      onClick={() => void faire(`${participant ? `${participant.nom}, ` : ''}${quoi}.`, commandeFil('compteur', { sur: compteur?.cle ?? sur, delta, ...(participant ? { participant: participant.cle } : {}) }))}
    >
      {quoi}
    </ToucheTable>
  );
}

/** What each outcome brings, in a line: said before the roll, so that the GM knows what is at stake. */
function enjeux(a: Approche, nomTrouvaille: (cle: string) => string, nomCompteur: (cle: string) => string): string[] {
  const passe = a.reussi?.trouvaille ? [nomTrouvaille(a.reussi.trouvaille)] : [];
  const rate = [...(a.rate?.effets ?? []).map((e) => `${nomCompteur(e.sur)} ${signe(e.delta)}`), ...(a.rate?.alerte ? ['alerte'] : []), ...(a.rate?.note ? [a.rate.note] : [])];
  return [...(passe.length > 0 ? [`Si ça passe : ${passe.join(', ')}.`] : []), ...(rate.length > 0 ? [`Si ça rate : ${rate.join(', ').replace(/\.$/, '')}.`] : [])];
}

/** Under the way: how the find it waits for is had, each lead touched to go there; or the stage it waits for. */
function Reponse({ etat, scene }: { etat: Extract<EtatFacon, { type: 'fermee' }>; scene: string }) {
  const { preparation } = useSeance();
  const { tenue, aller, consultee, reponse } = useMemoireNotes();
  const ici = useIci(scene);
  if (etat.jalons.length > 0) return <p>Possible à ce moment : {etat.jalons.map((j) => `${j.suivi}, « ${j.nom} »`).join(' ; ')}.</p>;
  return etat.manquent.map((t) => {
    const pistes = commentLAvoir(preparation, t.cle, scene);
    return (
      <div className="ts-note-pistes" key={t.cle}>
        <p><strong>{t.donnees.nom}.</strong> {t.donnees.sert}</p>
        {pistes.length === 0 && <p>Rien dans les notes ne dit comment l’avoir : à toi de voir.</p>}
        {pistes.map((x, i) => (
          <p key={i}><MotTouchable vers onToucher={() => aller(x.adresse, { retour: { consultee: tenue.lire().consultee ?? consultee, adresse: ici, reponse } })}>{x.qui}</MotTouchable> : {x.facon}</p>
        ))}
      </div>
    );
  });
}
/** The place that is open, as the memory holds it: what « Revenir » gives back. */
function useIci(scene: string) {
  const { lieux, postes } = useMemoireNotes();
  const lieu = lieux[scene] ?? '';
  return { scene, lieu, poste: postes[`${scene}/${lieu}`] ?? null };
}

/**
 * The ways of a post, what is open first. A way that is rolled is passed or failed by its roll (`suite-jet.ts`); only a way
 * without a roll is said done by hand.
 */
export function Facons({ facons, element, scene, titre }: { facons: readonly Approche[]; element: string; scene: string; titre?: string }): ReactNode {
  const { acces, preparation: p, fil } = useSeance();
  const { ouvrir } = useCoquille();
  const { reponse, tenue } = useMemoireNotes();
  const { faire, ouvert } = useGestesNotes();
  if (facons.length === 0) return null;
  const trouvaille = (cle: string) => elementDe(p, 'trouvaille', cle, element);
  const nomTrouvaille = (cle: string) => trouvaille(cle)?.donnees.nom ?? nomDeCle(cle);
  const nomCompteur = (cle: string) => elementDe(p, 'compteur', cle, element)?.donnees.nom ?? nomDeCle(cle);

  const moyen = (cle: string, etat: EtatFacon): MoyenFacon => {
    if (etat.type === 'jet') return { type: 'jet', libelle: direJet(etat.jet), onLancer: () => { tenue.changer({ jet: { jet: jetDeFacon(etat.jet, { element, approche: cle }) } }); ouvrir(PANNEAU_JET); } };
    if (etat.type === 'libre') return { type: 'sans-jet' };
    const ouverte = reponse === `${element}/${cle}`;
    return {
      type: 'fermee', ouverte, question: etat.jalons.length > 0 ? 'Quand ?' : 'Comment l’avoir ?',
      onBasculer: () => tenue.changer({ reponse: ouverte ? null : `${element}/${cle}` }), reponse: <Reponse etat={etat} scene={scene} />,
    };
  };

  /** The total was misread, or the GM grants it: the roll stays, its total is said anew, and the result follows. */
  const changerTotal = async (cle: string, jet: Extract<EtatFacon, { type: 'jet' }>['jet']) => {
    const facon = { element, approche: cle };
    const change = await dernierJetDeFacon(acces, facon).catch(() => null);
    if (change === null) return tenue.changer({ avis: { phrase: 'Le jet de cette épreuve ne se retrouve pas au journal : relance-le.', sautes: [], cible: null, echec: true } });
    tenue.changer({ jet: { jet: jetDeFacon(jet, facon), change } });
    ouvrir(PANNEAU_JET);
  };

  return (
    <section className="ts-note-facons">
      {titre && <h3 className="ts-note-titre">{titre}</h3>}
      {faconsTriees(p, fil.etat, facons, element).map(({ facon: a, etat }) => {
        const marque = marqueDe(fil.etat, element, a.cle);
        const libre = etat.type === 'libre';
        const gagne = marque === 'reussi' && a.reussi?.trouvaille ? trouvaille(a.reussi.trouvaille) : undefined;
        const aTrouver = gagne && !Object.hasOwn(fil.etat.trouvailles, gagne.cle) ? gagne : undefined;
        const effets = marque === 'rate' ? a.rate?.effets ?? [] : [];
        const sansJet = a.ouverte_par && etat.type === 'jet' ? a.ouverte_par.map(nomTrouvaille).join(', ') : null;
        const basculerFait = () => {
          const suite = marque === 'reussi' ? null : 'reussi';
          void faire(`« ${a.libelle} » : ${suite === null ? 'marque retirée' : 'fait'}.`, commandeFil('marque', { element, approche: a.cle, marque: suite }));
        };
        return (
          <FaconDeFaire
            key={a.cle} titre={a.libelle} moyen={moyen(a.cle, etat)}
            detail={<>
              {a.precision && <p>{a.precision}</p>}
              {sansJet && <p>Sans jet avec : {sansJet}.</p>}
              {etat.type === 'jet' && etat.grace.length > 0 && <p>Seuil {etat.jet.seuil} au lieu de {a.jet!.seuil} : ils ont {etat.grace.join(', ')}.</p>}
              {enjeux(a, nomTrouvaille, nomCompteur).map((l) => <p key={l}>{l}</p>)}
              {marque !== null && (!libre || marque === 'rate') && <p className="ts-note-issue">{marque === 'reussi' ? 'Réussi.' : 'Raté.'}</p>}
              {(libre || effets.length > 0 || aTrouver || (marque !== null && etat.type === 'jet')) && <div className="ts-note-rangee" role="group" aria-label={`« ${a.libelle} » : ce qui est arrivé`}>
                {libre && <ToucheTable variante="repere" marge="serree" choisie={marque === 'reussi'} disabled={!ouvert} onClick={basculerFait}>Fait</ToucheTable>}
                {effets.map((e, i) => <ToucheCompteur key={i} sur={e.sur} delta={e.delta} depuis={element} />)}
                {marque !== null && etat.type === 'jet' && <ToucheTable variante="fantome" marge="serree" disabled={!ouvert} onClick={() => void changerTotal(a.cle, etat.jet)}>Changer le total</ToucheTable>}
                {aTrouver && (
                  <ToucheTable marge="serree" disabled={!ouvert} onClick={() => void faire(`Trouvé : ${aTrouver.donnees.nom}.`, commandeFil('trouvaille', { trouvaille: aTrouver.cle, par: null }))}>Ils ont : {aTrouver.donnees.nom}</ToucheTable>
                )}
              </div>}
            </>}
          />
        );
      })}
    </section>
  );
}
