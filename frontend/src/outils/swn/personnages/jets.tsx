import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import { BoiteDialogue, EntreeJet, Interrupteur, PanneauJets, Segments } from '../../../ui';
import { attaque, initiative, optionsCompetence, sauvegarde, testCompetence, type JetAttaque, type JetCompetence, type JetInitiative, type JetSauvegarde } from '../../../../../src/outils/swn/personnages/des';
import { ATTRIBUTS, signe } from './format';
import type { Arme, Competence, FichePersonnage } from './types';

const MAX_JETS = 20;
const ORDRE = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'] as const;
const NOMS_SAUVEGARDES: Record<string, string> = { physique: 'Physique', evasion: 'Évasion', mentale: 'Mentale' };

/** A roll of the page: what the module returned, and what a re-roll of it needs. Never sent, never stored (AD-personnages-jouer-2). */
type Jet =
  | { id: number; jet: JetCompetence; relance: boolean }
  | { id: number; jet: JetAttaque | JetSauvegarde | JetInitiative; relance: false };

export interface ContexteJets {
  /** Opens the roll dialog of a skill. */
  ouvrir: (c: Competence) => void;
  arme: (a: Arme) => void;
  sauvegarde: (cle: string) => void;
  initiative: () => void;
}
const Ctx = createContext<ContexteJets | null>(null);
export const useJets = () => useContext(Ctx);

const bonusTexte = (b: { nom: string; valeur: number }) => `${ORDRE.includes(b.nom as (typeof ORDRE)[number]) ? (ATTRIBUTS[b.nom] ?? b.nom) : b.nom} ${signe(b.valeur)}`;
/** The kind of die goes with each die: the panel draws its shape from it. */
const des = (l: readonly { valeur: number; garde: boolean }[], faces: number) => l.map((d) => ({ valeur: d.valeur, garde: d.garde, faces }));

function Entree({ e, recent, relancer }: { e: Jet; recent: boolean; relancer: (j: JetCompetence) => void }) {
  const j = e.jet;
  if (j.type === 'competence') {
    return (
      <EntreeJet
        titre={j.nom} detail={ATTRIBUTS[j.attribut] ?? j.attribut} des={des(j.des, j.faces)} bonus={j.bonus.map(bonusTexte)} total={j.total}
        rappels={['Réussi si le total atteint la difficulté annoncée par le MJ.']}
        relance={j.relancable ? 'Raté ? Relancer (Expert, une fois par scène)' : undefined} relance_deja={e.relance} onRelancer={() => relancer(j)} recent={recent}
      />
    );
  }
  if (j.type === 'attaque') {
    const rappels = [
      ...(j.degats ? [`Dégâts ${j.degats.formule} : ${j.degats.total} (${j.degats.des.map((d) => d.valeur).join(' + ')}${j.degats.bonus ? ` ${signe(j.degats.bonus)}` : ''})`] : []),
      ...(j.choc ? [`Choc : ${j.choc}`] : []),
      ...j.si_rate.map((r) => (r.code === 'rate_degats' ? `Si c'est raté : ${r.formule} de dégâts (${r.source})` : `Si c'est raté : une fois par scène, l'attaque touche quand même (${r.source})`)),
    ];
    return (
      <EntreeJet
        titre={`Attaque : ${j.arme}`} des={j.total === null && j.degats ? des(j.degats.des, j.degats.faces) : des(j.des, j.faces)} bonus={j.bonus.map(bonusTexte)}
        total={j.total ?? j.degats?.total ?? 0} rappels={rappels} recent={recent}
      />
    );
  }
  if (j.type === 'sauvegarde') {
    return (
      <EntreeJet
        titre={`Sauvegarde : ${NOMS_SAUVEGARDES[j.cle] ?? j.cle}`} detail={`à égaler ou dépasser : ${j.score}`} des={des(j.des, j.faces)}
        total={j.total} resultat={j.reussi ? 'reussi' : 'rate'} naturel={j.naturel} recent={recent}
      />
    );
  }
  return <EntreeJet titre="Initiative" des={des(j.des, j.faces)} bonus={j.bonus.map(bonusTexte)} total={j.total} recent={recent} />;
}

/** The roll dialog of a skill: attribute, the talents' options, the armour's penalty, « Lancer » (E-45 « Skills »). */
function BoiteCompetence({ fiche, competence, onLancer, onFermer }: { fiche: FichePersonnage; competence: Competence; onLancer: (attribut: string, options: string[]) => void; onFermer: () => void }) {
  const preselection = competence.attribut && ORDRE.includes(competence.attribut as (typeof ORDRE)[number]) ? competence.attribut : null;
  const [attribut, setAttribut] = useState<string | null>(preselection);
  const [cochees, setCochees] = useState<string[]>([]);
  const opts = optionsCompetence(fiche, competence.cle);
  const malus = attribut ? Number(fiche.malus_tests?.[attribut]) || 0 : 0;
  return (
    <BoiteDialogue
      titre={`Lancer : ${competence.nom}`}
      texte="Un test de compétence : 2d6, plus la compétence et la caractéristique."
      action="Lancer" onConfirmer={() => attribut && onLancer(attribut, cochees)} desactive={!attribut} onFermer={onFermer}
      variante="neutre" actionPrimaire sansEcriture formulaire focusChamp
    >
      <Segments legende="Caractéristique" deuxRangees valeur={attribut} onChange={setAttribut} options={ORDRE.map((a) => ({ valeur: a, libelle: ATTRIBUTS[a]! }))} />
      {!attribut && <p className="jet-aide" role="status">Choisissez une caractéristique.</p>}
      {opts.situation.map((o) => (
        <Interrupteur key={o.cle} etiquette={`${o.nom} : ${o.situation}`} coche={cochees.includes(o.cle)} onChange={(v) => setCochees((c) => (v ? [...c, o.cle] : c.filter((x) => x !== o.cle)))} />
      ))}
      {opts.toujours.map((o) => <p key={o.cle} className="jet-aide">{o.nom} : {o.des}d6, les 2 meilleurs</p>)}
      {malus !== 0 && <p className="jet-aide">Armure portée : {signe(malus)}</p>}
    </BoiteDialogue>
  );
}

/**
 * The rolls of play (AD-personnages-jouer-2): an array in this component's memory, newest first, 20 kept; the dice are
 * rolled here by the module's `des.ts` with `Math.random`; no request carries a roll, a reload empties it. Offline, rolls
 * keep working.
 */
export function FournisseurJets({ fiche, children }: { fiche: FichePersonnage; children: ReactNode }) {
  const [jets, setJets] = useState<Jet[]>([]);
  const compteur = useRef(0);
  const [boite, setBoite] = useState<Competence | null>(null);
  // The roll is made here, once: never inside a state updater (React may run one twice).
  const ajouter = useCallback((faire: (id: number) => Jet) => {
    const entree = faire(++compteur.current);
    setJets((l) => [entree, ...l].slice(0, MAX_JETS));
  }, []);
  const ctx = useMemo<ContexteJets>(() => ({
    ouvrir: setBoite,
    arme: (a) => ajouter((id) => ({ id, jet: attaque(fiche, a, Math.random), relance: false })),
    sauvegarde: (cle) => ajouter((id) => ({ id, jet: sauvegarde(fiche, cle, Math.random), relance: false })),
    initiative: () => ajouter((id) => ({ id, jet: initiative(fiche, Math.random), relance: false })),
  }), [fiche, ajouter]);
  const relancer = (j: JetCompetence) => ajouter((id) => ({ id, jet: testCompetence(fiche, j.competence, j.attribut, j.options, Math.random), relance: true }));
  return (
    <Ctx.Provider value={ctx}>
      {children}
      {boite && (
        <BoiteCompetence
          fiche={fiche} competence={boite} onFermer={() => setBoite(null)}
          onLancer={(attribut, options) => {
            ajouter((id) => ({ id, jet: testCompetence(fiche, boite.cle, attribut, options, Math.random), relance: false }));
            setBoite(null);
          }}
        />
      )}
      <PanneauJets nombre={jets.length}>
        {jets.map((e, i) => <Entree key={e.id} e={e} recent={i === 0} relancer={relancer} />)}
      </PanneauJets>
    </Ctx.Provider>
  );
}
