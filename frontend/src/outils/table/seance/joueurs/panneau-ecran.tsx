import { ChevronLeft, ChevronRight, Eye, EyeOff, Lock, Siren } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { Manifeste } from '../../../../../../src/outils/table/seance/manifeste';
import type { Branche } from '../../../../../../src/outils/table/seance/types-fil';
import { usePublications } from '../artefacts/publications';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { ChampTable, PanneauTable, Reglage, SegmentsTable, ToucheTable } from '../ui';
import { CadreArtefact } from './artefact';
import { ApercuJoueurs, useVueDuMj } from './apercu';
import { useGestesEcran, type GestesEcran } from './gestes';
import { annonceDe, champsDe, direVue, etatPourLeMj, manifesteDe, rangees, type ChampArtefact, type Rangee } from './reglages';

const Ligne = ({ nom, sous, large, children }: { nom: string; sous?: ReactNode; large?: boolean; children: ReactNode }) => (
  <li className={`ts-calque${large ? ' ts-calque-large' : ''}`}>
    <div className="ts-calque-nom">{nom}{sous && <small>{sous}</small>}</div>
    {children}
  </li>
);

/** The setting of a layer, then whether they see it. What is set while it is not shown is set all the same. */
function LigneCalque({ r, gestes: { ouvert, faire } }: { r: Rangee; gestes: GestesEcran }) {
  const poser = (): void => void faire('calque', { calque: r.cle, pose: r.pose ? null : r.calque });
  let reglage: ReactNode = null;
  if (r.genre === 'suivi') {
    const aller = (rang: number): void => void faire('jalon', { suivi: r.suivi, jalon: r.jalons[rang]!.cle });
    reglage = (
      <>
        <ToucheTable forme="icone" icone={ChevronLeft} nom={`${r.nom} : étape d’avant`} disabled={!ouvert || r.rang <= 0} onClick={() => aller(r.rang - 1)} />
        <b>{r.jalons[r.rang]?.nom ?? 'Pas commencé'}</b>
        <ToucheTable forme="icone" icone={ChevronRight} nom={`${r.nom} : étape suivante`} disabled={!ouvert || r.rang >= r.jalons.length - 1} onClick={() => aller(r.rang + 1)} />
      </>
    );
  } else if (r.genre === 'compteur') {
    reglage = r.parPersonne ? <span className="ts-ecran-dit">Une valeur par personne</span>
      // The step, not the value: two gestures at once add up.
      : <Reglage nom={r.nom} valeur={r.valeur} maximum={r.max ?? 999} desactive={!ouvert} onChange={(v) => void faire('compteur', { sur: r.sur, delta: v - r.valeur })} />;
  }
  return (
    <Ligne nom={r.nom} sous={r.retrait && <><EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />{r.retrait}</>}>
      <div className="ts-calque-reglage">{reglage}</div>
      {r.genre === 'alerte'
        ? <ToucheTable variante="danger" icone={Siren} choisie={r.pose} large disabled={!ouvert} onClick={poser}>{r.pose ? 'Fin de l’alerte' : 'Alerte'}</ToucheTable>
        : <ToucheTable variante="table" icone={r.pose && !r.retrait ? Eye : EyeOff} choisie={r.pose && !r.retrait} large disabled={!ouvert} nom={`${r.nom} : ${r.pose ? 'montré aux joueurs, le cacher' : 'caché aux joueurs, le montrer'}`} onClick={poser}>{r.retrait ? 'En retrait' : r.pose ? 'Montré' : 'Caché'}</ToucheTable>}
    </Ligne>
  );
}

function LigneAnnonce({ annonce, gestes: { ouvert, faire } }: { annonce: { cle: string; texte: string } | null; gestes: GestesEcran }) {
  const [texte, setTexte] = useState('');
  const poser = async (): Promise<void> => {
    if (await faire('calque', { calque: 'annonce', pose: { genre: 'annonce', texte: texte.trim() } })) setTexte('');
  };
  // Taken off, its words come back in the field: showing it again is one touch.
  const retirer = async (a: { cle: string; texte: string }): Promise<void> => {
    if (await faire('calque', { calque: a.cle, pose: null })) setTexte(a.texte);
  };
  return (
    <Ligne nom="Annonce">
      <div className="ts-calque-reglage">
        {annonce ? <span>{annonce.texte}</span> : <ChampTable nom="Texte de l’annonce" valeur={texte} exemple="Une phrase, en grand sur leur écran" maxLength={500} onChange={setTexte} />}
      </div>
      {annonce
        ? <ToucheTable variante="table" icone={Eye} choisie large disabled={!ouvert} nom="Annonce : montrée aux joueurs, la retirer" onClick={() => void retirer(annonce)}>Montrée</ToucheTable>
        : <ToucheTable variante="table" icone={EyeOff} choisie={false} large disabled={!ouvert || texte.trim() === ''} nom="Montrer l’annonce aux joueurs" onClick={() => void poser()}>Montrer</ToucheTable>}
    </Ligne>
  );
}

const direValeur = (v: unknown): string => (v === undefined || v === null || v === '' ? 'Vide' : Array.isArray(v) ? `${v.length} ligne${v.length > 1 ? 's' : ''}` : typeof v === 'object' ? 'Réglé par l’écran' : String(v));

/** One field of a display: what it follows, or the hand of the GM. */
function LigneChamp({ artefact, c, gestes: { ouvert, faire } }: { artefact: string; c: ChampArtefact; gestes: GestesEcran }) {
  const [saisie, setSaisie] = useState<string | null>(null);
  const poser = (valeur: unknown): Promise<boolean> => faire('artefact', { artefact, etat: { [c.champ]: valeur } });
  const brancher = (branche: Branche | null): void => void faire('artefact', { artefact, branches: { [c.champ]: branche } });
  const f = c.forme;
  const main = (): ReactNode => {
    if (f.genre === 'nombre') {
      const valeur = typeof c.valeur === 'number' ? c.valeur : f.min;
      return <Reglage nom={c.nom} valeur={valeur} minimum={f.min} maximum={f.max} desactive={!ouvert} onChange={(v) => void poser(v)} />;
    }
    if (f.genre === 'choix') return <SegmentsTable nom={c.nom} ton="table" options={f.valeurs.map((v) => ({ valeur: v, libelle: v }))} valeur={String(c.valeur ?? '')} disabled={!ouvert} onChange={(v) => void poser(v)} />;
    if (f.genre === 'oui_non') return <SegmentsTable nom={c.nom} ton="table" options={[{ valeur: 'non', libelle: 'Non' }, { valeur: 'oui', libelle: 'Oui' }]} valeur={c.valeur === true ? 'oui' : 'non'} disabled={!ouvert} onChange={(v) => void poser(v === 'oui')} />;
    if (f.genre === 'texte') {
      const ecrit = typeof c.valeur === 'string' ? c.valeur : '';
      return (
        <>
          <ChampTable nom={c.nom} valeur={saisie ?? ecrit} maxLength={f.max} disabled={!ouvert} onChange={setSaisie} />
          {saisie !== null && saisie !== ecrit && <ToucheTable marge="serree" onClick={() => void poser(saisie).then((ok) => { if (ok) setSaisie(null); })}>Écrire</ToucheTable>}
        </>
      );
    }
    return <span className="ts-ecran-dit">{direValeur(c.valeur)}</span>;
  };
  return (
    <Ligne large nom={c.nom} sous={c.reserve ? <><Lock size={14} strokeWidth={2} aria-hidden="true" />MJ seul</> : c.suit ? `Suit : ${c.suit.nom}` : undefined}>
      <div className="ts-calque-reglage">
        {c.suit ? <><span>{direValeur(c.valeur)}</span><ToucheTable marge="serree" disabled={!ouvert} onClick={() => brancher(null)}>Ne plus suivre</ToucheTable></> : main()}
        {!c.suit && c.sources.map((s) => <ToucheTable key={JSON.stringify(s.branche)} marge="serree" disabled={!ouvert} nom={`${c.nom} : suivre ${s.nom}`} onClick={() => brancher(s.branche)}>Suivre {s.nom}</ToucheTable>)}
      </div>
    </Ligne>
  );
}

/** The copy of the GM of a display: the reserved fields too, and what it asks becomes a command of the thread. */
function CopieDuMj({ cle, manifeste, gestes }: { cle: string; manifeste: Manifeste; gestes: GestesEcran }) {
  const { acces, fil } = useSeance();
  const { vue } = useVueDuMj();
  const demandee = fil.etat.ecran.vue;
  if (!vue || demandee.genre !== 'artefact') return null;
  const range = Object.hasOwn(fil.etat.artefacts, cle) ? fil.etat.artefacts[cle] : undefined;
  return (
    <div className="ts-vue-joueurs ts-joueurs">
      <CadreArtefact nom={`${manifeste.nom}, copie du MJ`} adresse={acces.adresseArtefact(cle, manifeste.entree)} pour="mj" reglages={demandee.reglages}
        etat={etatPourLeMj(manifeste, range, vue.vue)} onDemande={(etat) => { if (gestes.ouvert) void gestes.faire('artefact', { artefact: cle, etat }); }} />
    </div>
  );
}

/**
 * The players' screen, enlarged, and its settings: the drawing of the television, then one row a layer. A portrait has the row of
 * the alert, the one layer laid over it. A display has its own settings, one a field of its manifest, and the copy of the GM. Panel `ecran-joueurs` of the shell, the
 * GM's (`auMj`): it does not open while the tablet is shown to the players.
 */
export default function PanneauEcranJoueurs({ onFermer }: PropsPanneauSeance) {
  const { preparation, fil } = useSeance();
  const { vue, echec } = useVueDuMj();
  const gestes = useGestesEcran();
  const [copie, setCopie] = useState<'joueurs' | 'mj'>('joueurs');
  const demandee = fil.etat.ecran.vue;
  const manifeste = demandee.genre === 'artefact' ? manifesteDe(preparation, demandee.artefact) : undefined;
  const publiees = usePublications((manifeste?.branchables?.length ?? 0) > 0);
  const cache = demandee.genre === 'rien' && fil.etat.ecran.garde !== null;
  const auMj = manifeste !== undefined && copie === 'mj';

  let lignes: ReactNode = null;
  if (vue && demandee.genre === 'artefact') lignes = champsDe(preparation, fil.etat, demandee.artefact, vue.vue, publiees).map((c) => <LigneChamp key={`${demandee.artefact}/${c.champ}`} artefact={demandee.artefact} c={c} gestes={gestes} />);
  else if (vue && demandee.genre === 'portrait') lignes = rangees(preparation, fil.etat, vue).filter((r) => r.genre === 'alerte').map((r) => <LigneCalque key={r.cle} r={r} gestes={gestes} />);
  else if (vue && !cache) {
    lignes = <>{rangees(preparation, fil.etat, vue).map((r) => <LigneCalque key={`${r.genre}/${r.cle}`} r={r} gestes={gestes} />)}<LigneAnnonce annonce={annonceDe(fil.etat)} gestes={gestes} /></>;
  }
  return (
    <PanneauTable titre="Écran joueurs" largeur={990} onFermer={onFermer} sousTitre={vue ? direVue(preparation, fil.etat, vue) ?? 'Rien ne leur est montré' : echec ? 'Leur écran ne se lit pas' : 'Lecture de leur écran…'}
      outils={manifeste && <SegmentsTable nom="Quelle copie" options={[{ valeur: 'joueurs', libelle: 'Leur écran' }, { valeur: 'mj', libelle: 'Ma copie' }]} valeur={copie} onChange={setCopie} />}>
      <div className="ts-ecran-agrandi">{auMj && demandee.genre === 'artefact' ? <CopieDuMj cle={demandee.artefact} manifeste={manifeste} gestes={gestes} /> : <ApercuJoueurs />}</div>
      {gestes.echec && <p className="ts-ecran-echec" role="alert">{gestes.echec}</p>}
      {cache && <p className="ts-ecran-dit">Tout est masqué. « Remettre », dans la colonne, rend l’écran d’avant.</p>}
      {lignes && <ul className="ts-calques">{lignes}</ul>}
    </PanneauTable>
  );
}
