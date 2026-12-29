import { CircleAlert, Eye, EyeOff, Undo2, X } from 'lucide-react';
import { useContext, type ComponentProps, type ReactNode } from 'react';

import type { ClasseVaisseau } from '../../../../../../src/outils/swn/seance/types-combat';
import { ContexteCoquille } from '../../../table/seance/coquille/etat';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { vautEncore } from '../../../table/seance/gestes';
import { De, DernierJet, PastilleTable, Portrait, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { surEntite, surFil, useGestes } from './gestes';
import { NOMS_ATTRIBUTS, NOMS_CLASSES, contreChasseur, des, estMontre, signe, type Personne } from './lecture';
import { useMemoire } from './memoire';
import { MondeDeLaSeance, useMedia, useMonde } from './monde';
import './entites.css';

/**
 * What a gesture on a sheet could not do: nothing was written, and why. It stays until the next gesture or until it is closed.
 * What WAS done is said once, by the banner of the journal of the game screen, which carries the one key « Annuler ».
 * `parmi`: only what is about one of these participants is said (the tablet turned to the players).
 */
export function AvisGeste({ parmi }: { parmi?: readonly Personne[] }) {
  const { avis, tenue } = useMemoire();
  const { statut } = useSeance().seance.entete;
  if (!avis?.echec || !vautEncore(avis, statut) || (parmi && !parmi.some((x) => avis.espace === `entite:${x.cle}`))) return null;
  return (
    <div className="ts-ent-avis ts-ent-avis-echec" role="alert">
      <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{avis.phrase}</span>
      <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer ce message" onClick={() => tenue.changer({ avis: null })} />
    </div>
  );
}

const NOMS_JETS: Readonly<Record<string, string>> = { toucher: 'Toucher', degats: 'Dégâts' };
/**
 * The dice of the last roll made from a sheet. No verdict: the GM knows what is added at the table. A skill is rolled first, its
 * attribute chosen after: it is written as what completes the roll, so this total and the one of the journal are the same.
 */
export function JetDeFiche() {
  const { jet, tenue } = useMemoire();
  const { annuler, completer, ouvert } = useGestes();
  if (!jet) return null;
  const { attribut } = jet;
  const ajout = attribut?.choisi;
  return (
      <DernierJet onFermer={() => tenue.changer({ jet: null })} jet={{
        cle: jet.entree, nom: jet.nom, famille: jet.famille,
        des: jet.jets.slice(0, 1).flatMap((j) => j.des.map((d, i) => <De key={i} faces={d.faces} valeur={d.valeur} taille={40} ecarte={!d.garde} />)),
        total: jet.jets[0]?.total === null || !jet.jets[0] ? '…' : jet.jets[0].total + (ajout?.bonus ?? 0),
        detail: [des(jet.jets[0]?.formule ?? ''), ajout && `${signe(ajout.bonus)} ${ajout.id}`, jet.jets[0]?.seuil !== undefined && `à atteindre : ${jet.jets[0].seuil}`].filter(Boolean).join(' '),
      }}>
        {jet.jets.slice(1).map((j) => (
          <p className="ts-ent-suite" key={j.cle}>
            <b>{NOMS_JETS[j.cle] ?? j.cle}</b>{j.des.map((d, i) => <De key={i} faces={d.faces} valeur={d.valeur} taille={40} ecarte={!d.garde} />)}<strong>{j.total}</strong><small>{des(j.formule ?? '')}</small>
          </p>
        ))}
        {attribut && (
          <div className="ts-ent-attributs">
            <span className="ts-petit">Avec quel attribut ?</span>
            <SegmentsTable large nom="Attribut ajouté au jet" valeur={ajout?.id ?? ''} disabled={!ouvert} onChange={(id) => void completer(id)}
              options={attribut.valeurs.map((v) => ({ valeur: v.id, libelle: `${v.id} ${signe(v.mod)}` }))} />
          </div>
        )}
        <ToucheTable marge="serree" icone={Undo2} disabled={!ouvert} onClick={() => void annuler(jet.entree, jet.nom)}>Annuler ce jet</ToucheTable>
      </DernierJet>
  );
}

/** What a character rolls from their sheet. */
export function useJets(participant: string, nom: string) {
  const { jeter, ouvert } = useGestes();
  const qui = { participant, nom };
  return {
    ouvert,
    attribut: (id: string) => void jeter(qui, NOMS_ATTRIBUTS[id] ?? id, 'attr', { genre: 'attribut', attribut: id }),
    competence: (c: { cle: string | null; nom: string }, valeurs: { id: string; mod: number }[]) =>
      void jeter(qui, c.nom, 'comp', { genre: 'competence', ...(c.cle === null ? {} : { competence: c.cle }) }, valeurs),
    sauvegarde: (cle: string, dit: string) => void jeter(qui, `Sauvegarde ${dit}`, 'attr', { genre: 'sauvegarde', sauvegarde: cle }),
    initiative: () => void jeter(qui, 'Initiative', 'combat', { genre: 'initiative' }),
    arme: (dit: string) => void jeter(qui, dit, 'combat', { genre: 'attaque', arme: dit }),
  };
}

/** The hit points of a character, set by a difference: two quick touches add up. In a box, never a gauge. */
export function useReglerPv() {
  const { faire, ouvert } = useGestes();
  return {
    ouvert,
    pj: (participant: string, nom: string, avant: number, apres: number) => {
      if (apres !== avant) void faire(`${nom} : ${signe(apres - avant)} PV`, surEntite('swn/pj', 'pv', participant, { delta: apres - avant }));
    },
    pnj: (participant: string, nom: string, membre: string, avant: number, apres: number) => {
      if (apres !== avant) void faire(`${nom} : ${signe(apres - avant)} PV`, surEntite('swn/pnj', 'pv', participant, { membre, delta: apres - avant }));
    },
    vaisseau: (participant: string, nom: string, avant: number, apres: number) => {
      if (apres !== avant) void faire(`${nom} : ${signe(apres - avant)} de coque`, surEntite('swn/vaisseau', 'pv', participant, { delta: apres - avant }));
    },
  };
}

/** The portrait alone on the players' screen, and the screen before given back by the same key. Not offered without a picture. */
export function MontrerPortrait({ personne, large, mot = 'Montrer le portrait' }: { personne: Pick<Personne, 'nom' | 'portrait' | 'vue'>; large?: boolean; mot?: string }) {
  const { fil } = useMonde();
  const { faire, ouvert } = useGestes();
  if (personne.portrait === null) return null;
  const montre = estMontre(fil, personne.vue);
  return montre
    ? <ToucheTable variante="table" choisie icone={EyeOff} large={large} disabled={!ouvert} nom="Les joueurs voient ce portrait : remettre l’écran d’avant" onClick={() => void faire('L’écran d’avant est remis', surFil(fil.ecran.garde ? 'remettre_ecran' : 'masquer', {}))}>Remettre l’écran d’avant</ToucheTable>
    : <ToucheTable variante="table" choisie={false} icone={Eye} large={large} disabled={!ouvert} onClick={() => void faire(`Portrait montré : ${personne.nom}`, surFil('montrer', { vue: { genre: 'portrait', ...personne.vue } }))}>{mot}</ToucheTable>;
}

/** The picture of someone, from the preparation; their initials when there is none. */
export function PortraitDe({ personne, ...reste }: { personne: Pick<Personne, 'nom' | 'portrait'> } & Omit<ComponentProps<typeof Portrait>, 'nom' | 'src'>) {
  const media = useMedia();
  return <Portrait nom={personne.nom} src={media(personne.portrait)} {...reste} />;
}

/** More of a reserve than this is set by − and +: its tokens, each a finger wide, would not hold on one line. */
export const JETONS_MAX = 5;
/** A row of figures, each in its box. */
export const Cases = ({ children }: { children: ReactNode }) => <div className="ts-ent-cases">{children}</div>;
/**
 * The class of a hull under a target one is about to choose. A fighter is marked, with what it changes to THIS shot (`traits` of the
 * weapon; absent: no shot, the class alone).
 */
export const ClasseCible = ({ classe, traits = [] }: { classe: ClasseVaisseau; traits?: readonly string[] }) => (
  <span className="ts-ent-classe">
    {classe === 'chasseur' ? <PastilleTable sens="accent">{NOMS_CLASSES.chasseur}</PastilleTable> : <span>{NOMS_CLASSES[classe]}</span>}
    {classe === 'chasseur' && contreChasseur(traits).map((x) => <b key={x}>{x}</b>)}
  </span>
);
/** A figure that goes down and up, its name and its bound at the right. */
export const Reglee = ({ nom, sur, children }: { nom: string; sur?: string; children: ReactNode }) => (
  <div className="ts-ent-reglee">{children}<span aria-hidden="true"><b>{nom}</b>{sur && <small>{sur}</small>}</span></div>
);

/** The table of the weapons: the name and the figures, the whole line being a key when it rolls. */
export function TableArmes({ entete, armes, disabled }: {
  entete: readonly { nom: string; precision?: string }[];
  armes: readonly { cle: string; nom: string; note?: string; chiffres: readonly string[]; onLancer?: () => void }[];
  disabled?: boolean;
}) {
  const colonnes = { gridTemplateColumns: `minmax(0, 1fr) repeat(${entete.length}, auto)` };
  return (
    <div className="ts-ent-armes" style={colonnes} role="table" aria-label="Armes">
      <div className="ts-ent-armes-tete" role="row">
        <b role="columnheader">Arme</b>
        {entete.map((e) => <b key={e.nom} role="columnheader">{e.nom}{e.precision && <small>{e.precision}</small>}</b>)}
      </div>
      {armes.map((a) => (
        <div className="ts-ent-arme" role="row" key={a.cle}>
          <span role="cell">
            {a.onLancer ? <button type="button" className="ts-ent-lancer" disabled={disabled} aria-label={`Lancer : ${a.nom}`} onClick={a.onLancer}>{a.nom}</button> : a.nom}
            {a.note && <small>{a.note}</small>}
          </span>
          {a.chiffres.map((c, i) => <strong role="cell" key={i}>{c}</strong>)}
        </div>
      ))}
    </div>
  );
}

/** The session as it is named in the heading of what belongs to it. */
export const useTitreSeance = (): string => useSeance().seance.entete.titre;

/** What a message of this screen lies on: the foot of its place, over nothing one was about to touch. */
export const Pied = () => <div className="ts-ent-pied"><AvisGeste /><JetDeFiche /></div>;

/** The place of a sheet shown by itself, by the core. While the tablet is shown to the players nothing of it is rendered: a sheet is the GM's. */
export function CadrePanneau({ children }: { children: ReactNode }) {
  if (useContext(ContexteCoquille)?.montrable) return null;
  return <MondeDeLaSeance><div className="ts-ent"><div className="ts-ent-defile">{children}</div><Pied /></div></MondeDeLaSeance>;
}
