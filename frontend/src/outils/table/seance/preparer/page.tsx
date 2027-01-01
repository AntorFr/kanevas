import { ArrowLeft, CirclePlay, Ellipsis, NotebookPen, Pencil, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, generatePath, useNavigate, useSearchParams } from 'react-router-dom';

import { useTitreAriane } from '../../../../cadre-contexte';
import { Alerte, BoiteDialogue, Chargement, ErreurChargement, Menu, Onglets, PageIntrouvable, idOnglet, idPanneau } from '../../../../ui';
import type { Entourage } from '../donnees/entourage';
import { estErreurAcces, type AccesPreparation } from '../donnees/port';
import { RompreEmprunt } from '../emporter/rompre';
import { CHEMIN_SEANCES, CHEMIN_SEANCE_JEU } from '../modes';
import { APart } from './a-part';
import { Affichages } from './affichages';
import { Deroule } from './deroule';
import { FournisseurPage, useGeste, type Lecture, type PageSeance } from './contexte';
import { DialogueSeance } from './dialogues';
import { Elements } from './elements';
import { PastilleStatut } from './liste';
import { Manques } from './manques';
import { Participants } from './participants';
import { OUVERTURES, direEmportee } from './textes';

type Onglet = 'deroule' | 'participants' | 'elements' | 'manques' | 'affichages' | 'a-part';

/** Everything the page shows, in one reading. What surrounds the session may fail alone: the page then does without it. */
export async function lirePage(acces: AccesPreparation, entourage: Entourage, cle: string): Promise<Lecture> {
  const [{ seance, scenarios, preparation }, { elements }, aventures, aPart] = await Promise.all([
    acces.lirePreparation(cle), acces.lireElements({ seance: cle }), entourage.listerAventures().catch(() => []), entourage.listerAPart(cle).catch(() => []),
  ]);
  return { seance, scenarios, preparation, propres: new Set(elements.map((e) => e.cle)), aventures, aPart };
}

/** The page of a session in preparation, read from its access. */
export function PagePreparation({ univers, cle, acces, entourage }: { univers: number; cle: string; acces: AccesPreparation; entourage: Entourage }) {
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [echec, setEchec] = useState<'introuvable' | 'autre' | null>(null);
  const tour = useRef(0);
  const lire = useCallback(async (): Promise<Lecture> => {
    const mien = ++tour.current;
    const l = await lirePage(acces, entourage, cle);
    // The answer of an older reading is dropped.
    if (mien === tour.current) setLecture(l);
    return l;
  }, [acces, entourage, cle]);
  const charger = useCallback(() => {
    setEchec(null);
    lire().catch((e: unknown) => setEchec(estErreurAcces(e, 'introuvable') ? 'introuvable' : 'autre'));
  }, [lire]);
  useEffect(() => { charger(); return () => { tour.current += 1; }; }, [charger]);
  if (echec === 'introuvable') return <PageIntrouvable />;
  if (!lecture) return echec ? <ErreurChargement page texte="Impossible de charger cette séance." onReessayer={charger} /> : <Chargement texte="Chargement de la séance…" />;
  return <PageLue {...{ univers, acces, entourage, lecture }} relire={lire} poserManques={(manques) => setLecture((l) => l && { ...l, preparation: { ...l.preparation, manques } })} />;
}

/** The page once it is read: its header, then one part at a time, named by `?onglet=`. */
export function PageLue({ univers, acces, entourage, lecture, relire, poserManques }: Pick<PageSeance, 'univers' | 'acces' | 'entourage' | 'lecture' | 'relire' | 'poserManques'>) {
  const [requete, setRequete] = useSearchParams();
  const [enTete, setEnTete] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [depart, setDepart] = useState<(() => void) | null>(null);
  const brouillon = useRef(false);
  const naviguer = useNavigate();
  const geste = useGeste();
  const { seance, preparation, aPart } = lecture;
  const emportee = seance.bail?.statut === 'actif';
  useTitreAriane(seance.titre, 'Séances');

  const aller = useCallback((suite: Record<string, string>, alors?: () => void): void => {
    const partir = (): void => { brouillon.current = false; setRequete(suite); alors?.(); };
    if (brouillon.current) setDepart(() => partir); else partir();
  }, [setRequete]);
  const noterBrouillon = useCallback((b: boolean): void => { brouillon.current = b; }, []);
  // Leaving the site with a draft: the browser asks.
  useEffect(() => {
    const retenir = (e: BeforeUnloadEvent): void => { if (brouillon.current) e.preventDefault(); };
    window.addEventListener('beforeunload', retenir);
    return () => window.removeEventListener('beforeunload', retenir);
  }, []);

  const aRegler = aPart.filter((j) => !j.regle_le).length;
  const onglets: { id: Onglet; libelle: string }[] = [
    { id: 'deroule', libelle: 'Déroulé' },
    { id: 'participants', libelle: 'Participants' },
    { id: 'elements', libelle: 'Éléments' },
    { id: 'manques', libelle: preparation.manques.length === 0 ? 'Manques' : `Manques (${preparation.manques.length})` },
    { id: 'affichages', libelle: 'Affichages animés' },
    ...(aPart.length === 0 ? [] : [{ id: 'a-part' as const, libelle: aRegler === 0 ? 'Joué à part' : `Joué à part (${aRegler})` }]),
  ];
  const actif = onglets.find((o) => o.id === requete.get('onglet'))?.id ?? 'deroule';
  const page = useMemo((): PageSeance => ({ univers, acces, entourage, lecture, emportee, relire, poserManques, aller, noterBrouillon }),
    [univers, acces, entourage, lecture, emportee, relire, poserManques, aller, noterBrouillon]);

  return (
    <FournisseurPage value={page}>
      <div className="page-liste sp-page">
        <Link className="lien-retour" to={generatePath(CHEMIN_SEANCES, { id: String(univers) })}><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" /> Séances</Link>
        <div className="tete-liste">
          <span className="glyphe-type"><NotebookPen size={20} strokeWidth={1.75} aria-hidden="true" /></span>
          <h1>{seance.titre}</h1>
          <Link className="bouton principal" to={generatePath(CHEMIN_SEANCE_JEU, { id: String(univers), cible: seance.cle })}><CirclePlay size={14} strokeWidth={1.75} aria-hidden="true" /> Ouvrir la séance</Link>
          {!emportee && <Menu etiquette="Autres gestes sur la séance" icone={Ellipsis} entrees={[
            { libelle: 'Modifier la séance', icone: Pencil, onChoisir: () => { geste.oublier(); setEnTete(true); } },
            { libelle: 'Supprimer la séance', icone: Trash2, danger: true, onChoisir: () => { geste.oublier(); setSuppression(true); } },
          ]} />}
        </div>
        <p className="sp-entete">
          <PastilleStatut statut={seance.statut} />
          {seance.serie !== '' && <span>{seance.serie}</span>}
          <span>Suivie par : {OUVERTURES.find((o) => o.cle === seance.ouverture)!.libelle.toLowerCase()}</span>
        </p>
        {emportee && <Alerte sens="avertissement">{direEmportee(seance.bail)}</Alerte>}
        {emportee && <RompreEmprunt univers={univers} seance={seance} onRompue={relire} />}
        <Onglets etiquette="Parties de la préparation" prefixe="sp" onglets={onglets} actif={actif} onChange={(o) => aller({ onglet: o })} />
        <div role="tabpanel" id={idPanneau('sp', actif)} aria-labelledby={idOnglet('sp', actif)}>
          {actif === 'deroule' && <Deroule />}
          {actif === 'participants' && <Participants />}
          {actif === 'elements' && <Elements ouvert={requete.get('element')} />}
          {actif === 'manques' && <Manques />}
          {actif === 'affichages' && <Affichages />}
          {actif === 'a-part' && <APart />}
        </div>
      </div>
      {enTete && <DialogueSeance seance={seance} enCours={geste.enCours} erreur={geste.erreur} onFermer={() => setEnTete(false)}
        onEcrire={(entete) => void geste.faire(async () => { await acces.poserSeance(seance.cle, { ...entete, version_lue: seance.version }); await relire(); }, 'Séance enregistrée', relire).then((ok) => { if (ok) setEnTete(false); })} />}
      {suppression && (
        <BoiteDialogue titre={`Supprimer « ${seance.titre} » ?`} texte="Sa composition, ses propres éléments et tout ce qui y a été joué disparaissent. Ses scénarios et leurs éléments restent." action="Supprimer la séance" enCours={geste.enCours}
          onFermer={() => setSuppression(false)} onConfirmer={() => void geste.faire(async () => { await acces.supprimerSeance(seance.cle); naviguer(generatePath(CHEMIN_SEANCES, { id: String(univers) })); }, 'Séance supprimée', relire)}>
          {geste.erreur && <Alerte>{geste.erreur}</Alerte>}
        </BoiteDialogue>
      )}
      {depart && <BoiteDialogue titre="Abandonner les changements ?" texte="Ce qui a été écrit dans l’élément n’est pas enregistré." action="Abandonner" annulation="Rester" sansEcriture onFermer={() => setDepart(null)} onConfirmer={() => { depart(); setDepart(null); }} />}
    </FournisseurPage>
  );
}
