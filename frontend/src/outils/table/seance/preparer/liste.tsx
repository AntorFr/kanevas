import { CalendarPlus, NotebookPen, Plus, Tablet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import { useTitreAriane } from '../../../../cadre-contexte';
import { Alerte, Bouton, ChargementListe, ErreurChargement, PageIntrouvable, Pastille, VideIcone } from '../../../../ui';
import type { Entourage, JournalAnnexe } from '../donnees/entourage';
import { estErreurAcces, type AccesPreparation } from '../donnees/port';
import { useGeste } from './contexte';
import { DialogueSeance } from './dialogues';
import { STATUTS, jour } from './textes';

export const adresseSeance = (univers: number, cle: string): string => `/univers/${univers}/outils/table/seance/${encodeURIComponent(cle)}`;

export function PastilleStatut({ statut }: { statut: SeanceLue['statut'] }) {
  return <Pastille sens={statut === 'ouverte' ? 'accent' : 'neutre'}>{STATUTS[statut]}</Pastille>;
}

/** The sessions already read, as rows. */
export function LignesSeances({ univers, seances }: { univers: number; seances: readonly SeanceLue[] }) {
  return (
    <ul className="liste-fiches">
      {seances.map((s) => (
        <li key={s.cle}>
          <Link to={adresseSeance(univers, s.cle)}>
            <span className="titre-fiche">{s.titre}{s.serie !== '' && <small className="sp-serie">{s.serie}</small>}</span>
            {s.bail?.statut === 'actif' && <Pastille sens="mj" icone={Tablet}>Sur « {s.bail.appareil || 'un appareil'} »</Pastille>}
            {s.close_le && <small className="sp-date">{jour(s.close_le)}</small>}
            <PastilleStatut statut={s.statut} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The sessions of the universe: open one, create one. */
export function ListeSeances({ univers, acces, entourage }: { univers: number; acces: AccesPreparation; entourage: Entourage }) {
  const [seances, setSeances] = useState<SeanceLue[] | null>(null);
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
  return (
    <div className="page-liste">
      <div className="tete-liste">
        <span className="glyphe-type"><NotebookPen size={20} strokeWidth={1.75} aria-hidden="true" /></span>
        <h1>Séances</h1>
        <Bouton variante="principal" icone={Plus} ecrit onClick={() => { creer.oublier(); setCreation(true); }}>Nouvelle séance</Bouton>
      </div>
      {echec && !seances ? <ErreurChargement texte="Impossible de charger les séances." onReessayer={charger} />
        : !seances ? <ChargementListe texte="Chargement des séances…" />
          : seances.length === 0 ? <VideIcone icone={CalendarPlus}><p>Aucune séance. La première se prépare ici : son scénario, ses scènes, ses participants, et tout ce qui se jouera à la table.</p></VideIcone>
            : <LignesSeances univers={univers} seances={seances} />}
      {page.erreur && <Alerte>{page.erreur}</Alerte>}
      {suite !== null && (
        <div className="sp-suite">
          <Bouton enCours={page.enCours} onClick={() => void page.faire(async () => {
            const l = await acces.listerSeances(suite);
            setSeances((avant) => [...(avant ?? []), ...l.seances]);
            setSuite(l.curseur);
          })}>Voir la suite</Bouton>
        </div>
      )}
      {orphelins.length > 0 && (
        <Alerte sens="avertissement">
          {orphelins.length === 1 ? 'Une partie jouée sur un appareil n’a plus de séance ici' : `${orphelins.length} parties jouées sur un appareil n’ont plus de séance ici`} ({orphelins.map((o) => jour(o.cree_le)).join(', ')}). Rien n’en est perdu.
        </Alerte>
      )}
      {creation && (
        <DialogueSeance prises={new Set(seances?.map((s) => s.cle))} enCours={creer.enCours} erreur={creer.erreur} onFermer={() => setCreation(false)}
          onEcrire={(entete, cle) => void creer.faire(async () => {
            await acces.poserSeance(cle, entete);
            naviguer(adresseSeance(univers, cle));
          }, 'Séance créée')} />
      )}
    </div>
  );
}
