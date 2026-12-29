import { Pencil, Plus, RotateCcw, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, generatePath, useNavigate } from 'react-router-dom';

import type { SeanceListee, SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import { useTitreAriane } from '../../../../cadre-contexte';
import { PageIntrouvable, Pastille } from '../../../../ui';
import '../accueil/accueil.css';
import type { Entourage, JournalAnnexe } from '../donnees/entourage';
import { estErreurAcces, type AccesPreparation } from '../donnees/port';
import { CHEMIN_SEANCE_JEU } from '../modes';
import { RacineTable, ToucheTable } from '../ui';
import { useGeste } from './contexte';
import { DialogueSeance } from './dialogues';
import { STATUTS, jour } from './textes';

export const adresseSeance = (univers: number, cle: string): string => `/univers/${univers}/outils/table/seance/${encodeURIComponent(cle)}`;

export function PastilleStatut({ statut }: { statut: SeanceLue['statut'] }) {
  return <Pastille sens={statut === 'ouverte' ? 'accent' : 'neutre'}>{STATUTS[statut]}</Pastille>;
}

const jouer = (univers: number, cle: string): string => generatePath(CHEMIN_SEANCE_JEU, { id: String(univers), cible: cle });

/** Where the session stands, in a line: its state, then the last scene played, then the device that holds it. */
function legendes(s: SeanceListee): string[] {
  const etat = s.statut === 'close' && s.close_le ? `Close le ${jour(s.close_le)}` : s.statut === 'preparee' ? 'Pas encore ouverte' : STATUTS[s.statut];
  const arret = s.arret ? `Arrêtée à : Scène ${s.arret.rang}, ${s.arret.titre}` : null;
  return [arret === null ? etat : `${etat} · ${arret}`, ...(s.bail?.statut === 'actif' ? [`Sur « ${s.bail.appareil || 'un appareil'} »`] : [])];
}

/**
 * The sessions already read, one card each, as the home of the app draws them: a touch plays it, and its preparation is one touch
 * away. Links, not keys: they open in another tab, and the look is that of the key.
 */
export function CartesSeances({ univers, seances }: { univers: number; seances: readonly SeanceListee[] }) {
  return (
    <ul className="ts-accueil-cartes">
      {seances.map((s) => (
        <li key={s.cle}>
          <Link className="ts-touche ts-accueil-carte" to={jouer(univers, s.cle)}>
            {s.image && <img src={s.image} alt="" loading="lazy" />}
            <span className="ts-accueil-voile" aria-hidden="true" />
            <span className="ts-accueil-carte-mots">
              {s.serie !== '' && <span className="ts-accueil-serie">{s.serie}</span>}
              <span className="ts-accueil-nom">{s.titre}</span>
              {legendes(s).map((l) => <span key={l} className="ts-accueil-legende">{l}</span>)}
            </span>
          </Link>
          <Link className="ts-touche ts-libelle ts-serree sp-carte-preparer" to={adresseSeance(univers, s.cle)} aria-label={`Préparer : ${s.titre}`}><Pencil size={18} strokeWidth={1.75} aria-hidden="true" />Préparer</Link>
        </li>
      ))}
    </ul>
  );
}

const Avis = ({ children }: { children: ReactNode }) => (
  <div className="ts-accueil-avis" role="alert"><TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />{children}</div>
);

/** The sessions of the universe, in the clothes of the table: play one, prepare one, create one. */
export function ListeSeances({ univers, acces, entourage }: { univers: number; acces: AccesPreparation; entourage: Entourage }) {
  const [seances, setSeances] = useState<SeanceListee[] | null>(null);
  const [suite, setSuite] = useState<string | null>(null);
  const [echec, setEchec] = useState<'introuvable' | 'autre' | null>(null);
  const [orphelins, setOrphelins] = useState<JournalAnnexe[]>([]);
  const [creation, setCreation] = useState(false);
  const page = useGeste();
  const creer = useGeste();
  const naviguer = useNavigate();
  useTitreAriane('Séances', 'Outils');

  const charger = useCallback(() => {
    let actif = true;
    setEchec(null);
    acces.listerSeances().then(
      (l) => { if (actif) { setSeances(l.seances); setSuite(l.curseur); } },
      (e: unknown) => { if (actif) setEchec(estErreurAcces(e, 'introuvable') ? 'introuvable' : 'autre'); },
    );
    // A list beside the page: its failure takes nothing away from it.
    entourage.listerOrphelins().then((o) => { if (actif) setOrphelins(o); }, () => {});
    return () => { actif = false; };
  }, [acces, entourage]);
  useEffect(() => charger(), [charger]);

  if (echec === 'introuvable') return <PageIntrouvable />;
  const nouvelle = (principal: boolean) => (
    <ToucheTable icone={Plus} variante={principal ? 'principal' : 'neutre'} taille={principal ? 'grande' : 'normale'} onClick={() => { creer.oublier(); setCreation(true); }}>Nouvelle séance</ToucheTable>
  );
  const vide = seances?.length === 0;
  return (
    <RacineTable className="sp-seances">
      <header className="ts-accueil-haut">
        <span className="ts-accueil-marque">Table de jeu</span>
        {!vide && nouvelle(false)}
      </header>
      <div className={vide ? 'ts-accueil-vide' : 'ts-accueil-choix'}>
        <h1>{vide ? 'Aucune séance' : 'Quelle séance ?'}</h1>
        {vide && <><p>La première se prépare ici : son scénario, ses scènes, ses participants, et tout ce qui se jouera à la table.</p>{nouvelle(true)}</>}
        {!seances && !echec && <p className="ts-accueil-mot" role="status">Chargement des séances…</p>}
        {echec && !seances && <Avis><span>Impossible de charger les séances.</span><ToucheTable icone={RotateCcw} marge="serree" onClick={charger}>Réessayer</ToucheTable></Avis>}
        {orphelins.length > 0 && (
          <Avis>
            <span>{orphelins.length === 1 ? 'Une partie jouée sur un appareil n’a plus de séance ici' : `${orphelins.length} parties jouées sur un appareil n’ont plus de séance ici`} ({orphelins.map((o) => jour(o.cree_le)).join(', ')}). Rien n’en est perdu.</span>
          </Avis>
        )}
        {seances && !vide && <CartesSeances univers={univers} seances={seances} />}
        {page.erreur && <Avis><span>{page.erreur}</span></Avis>}
        {suite !== null && (
          <ToucheTable className="sp-suite" disabled={page.enCours} onClick={() => void page.faire(async () => {
            const l = await acces.listerSeances(suite);
            setSeances((avant) => [...(avant ?? []), ...l.seances]);
            setSuite(l.curseur);
          })}>Voir la suite</ToucheTable>
        )}
      </div>
      {creation && (
        <DialogueSeance prises={new Set(seances?.map((s) => s.cle))} enCours={creer.enCours} erreur={creer.erreur} onFermer={() => setCreation(false)}
          onEcrire={(entete, cle) => void creer.faire(async () => {
            await acces.poserSeance(cle, entete);
            naviguer(adresseSeance(univers, cle));
          }, 'Séance créée')} />
      )}
    </RacineTable>
  );
}
