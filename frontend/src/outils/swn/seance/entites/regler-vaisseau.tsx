import { useState, type ReactNode } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { armesEnJeu, chiffres, parEquipiers, type ArmeEnJeu, type EtatVaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { ChampTable, Coche, PanneauTable, Reglage, ToucheTable } from '../../../table/seance/ui';
import { Reglee } from './commun';
import { ditDegats, ditQualites, signe } from './lecture';

/**
 * The one set of figures of a ship, changed at the table: from its sheet and from a fight, by the same panels. Each « Valider » is ONE
 * command, so one key takes it back and the report has one line for it. The class of the hull is never set here.
 */
export interface AReglerVaisseau {
  e: EtatVaisseau;
  nom: string;
  ouvert: boolean;
  /** Sends a command of the module `swn/vaisseau` on this ship. */
  envoyer: (commande: string, donnees: Record<string, unknown>, phrase: string) => void;
}

/** A formula of damage one may type: dice, and what is added. */
export const DEGATS = /^\d*d\d+([+-]\d+)?$/;
const EquipageDit = { pc_max: 'PC par tour', competence: 'Compétence', initiative: 'Bonus d’initiative' } as const;
type Champ = 'ca' | 'armure' | 'vitesse' | 'pv_max' | keyof typeof EquipageDit;
const REPORT = 'Ce qui change ici se propose au report.';

/** AC, armour, speed, hull; and the crew when it is set as a whole. `pc`: its points when the sheet of the ship does not say them. */
export function PanneauChiffres({ e, nom, ouvert, envoyer, equipage = !parEquipiers(e), pc = 0, onFermer }: AReglerVaisseau & { equipage?: boolean; pc?: number; onFermer: () => void }) {
  const c = chiffres(e);
  const depart: Partial<Record<Champ, number>> = {
    ca: c.ca, armure: c.armure, ...(c.vitesse === null ? {} : { vitesse: c.vitesse }), pv_max: c.pv_max,
    ...(equipage ? { pc_max: c.pc ?? pc, competence: c.competence ?? 1, initiative: c.initiative ?? 0 } : {}),
  };
  const [pose, setPose] = useState<Partial<Record<Champ, number>>>({});
  const change = Object.fromEntries(Object.entries(pose).filter(([k, v]) => v !== depart[k as Champ]));
  const reglage = (champ: Champ, dit: string, bornes: { minimum?: number; maximum?: number; sur?: string } = {}): ReactNode => (depart[champ] === undefined ? null : (
    <Reglee nom={dit} sur={bornes.sur}>
      <Reglage saisie nom={`${dit} ${deNom(nom)}`} valeur={pose[champ] ?? depart[champ]} minimum={bornes.minimum ?? 0} maximum={bornes.maximum ?? 99} desactive={!ouvert} onChange={(v) => setPose({ ...pose, [champ]: v })} />
    </Reglee>
  ));
  return (
    <PanneauTable titre="Ses chiffres" sousTitre={nom} largeur={720} onFermer={onFermer}>
      <div className="ts-ent-panneau">
        <div className="ts-ent-a-regler">
          {reglage('ca', 'CA')}{reglage('armure', 'Armure')}{reglage('vitesse', 'Vitesse', { minimum: -9 })}{reglage('pv_max', 'Coque au plus', { minimum: 1, maximum: 999, sur: `${c.pv} PV en ce moment` })}
          {reglage('pc_max', EquipageDit.pc_max, { sur: 'dès son prochain tour' })}{reglage('competence', EquipageDit.competence, { minimum: -1, maximum: 9 })}{reglage('initiative', EquipageDit.initiative, { minimum: -5, maximum: 20 })}
        </div>
        {e.source !== null && <p className="ts-ent-fait">{REPORT}</p>}
        <ToucheTable large taille="grande" disabled={!ouvert || Object.keys(change).length === 0} onClick={() => { onFermer(); envoyer('regler', change, 'chiffres réglés'); }}>Valider</ToucheTable>
      </div>
    </PanneauTable>
  );
}

/** Its weapons, each to change or to set aside, and one more. */
export function ListeArmes({ e, nom, ouvert, envoyer, onArme }: AReglerVaisseau & { onArme: (id: string | null) => void }) {
  return (
    <>
      <ul className="ts-ent-lignes">
        {armesEnJeu(e).map((a) => (
          <li key={a.id}>
            <span><b>{a.nom}</b><small>{[ditDegats(a.degats), ...ditQualites(a), ...(a.posee ? ['ajoutée à la table'] : a.changee ? ['changée à la table'] : []), ...(a.gardee ? [] : ['mise de côté'])].join(', ')}</small></span>
            {a.gardee && <ToucheTable marge="serree" nom={`Changer ${a.nom}`} onClick={() => onArme(a.id)}>Changer</ToucheTable>}
            <ToucheTable marge="serree" disabled={!ouvert} nom={`${a.gardee ? 'Mettre de côté' : 'Remettre'} ${a.nom}`} onClick={() => envoyer('arme', { id: a.id, garde: !a.gardee }, `${a.nom}, ${a.gardee ? 'mise de côté' : 'remise'}`)}>{a.gardee ? 'Mettre de côté' : 'Remettre'}</ToucheTable>
          </li>
        ))}
      </ul>
      <div className="ts-ent-touches">
        <ToucheTable onClick={() => onArme(null)}>Ajouter une arme</ToucheTable>
        <ToucheTable disabled={!ouvert} nom={`Chiffres et armes ${deNom(nom)} comme au départ`} onClick={() => envoyer('comme_au_depart', {}, 'chiffres et armes comme au départ')}>Chiffres et armes comme au départ</ToucheTable>
      </div>
    </>
  );
}

/** The bonus the GM set for a weapon; `null`: it hits as the sheet or whoever fires says. */
const bonusRegle = (e: EtatVaisseau, a: ArmeEnJeu): number | null => (a.posee ? e.armes_posees[a.id]?.bonus : e.reglages.bonus[a.cle]) ?? null;
/** What stands for the bonus when none is set, in words. */
function sansBonus(e: EtatVaisseau, a: ArmeEnJeu | undefined): string {
  if (a === undefined || a.posee || parEquipiers(e)) return 'Touche avec le bonus de qui tire';
  return `Touche comme à sa fiche${bonusRegle(e, a) === null && a.bonus !== null ? ` : ${signe(a.bonus)}` : ''}`;
}

/** A weapon laid on a ship at the table, or one it has, changed. A weapon to dodge is never a ship's: only an installation has one. */
export function PanneauArme({ e, nom, ouvert, envoyer, arme, onFermer }: AReglerVaisseau & { arme: string | null; onFermer: () => void }) {
  const connue = arme === null ? undefined : armesEnJeu(e).find((x) => x.id === arme);
  const [a, setA] = useState<Pick<ArmeEnJeu, 'nom' | 'degats' | 'perforant' | 'traits' | 'bonus'>>(() =>
    (connue ? { ...connue, bonus: bonusRegle(e, connue) } : { nom: '', degats: '2d6', perforant: 0, traits: [], bonus: null }));
  const poser = (plus: Partial<typeof a>): void => setA({ ...a, ...plus });
  const trait = (cle: string, dit: string): ReactNode =>
    <Coche cochee={a.traits.includes(cle)} onChange={(oui) => poser({ traits: oui ? [...a.traits, cle] : a.traits.filter((t) => t !== cle) })}>{dit}</Coche>;
  const donner = (): void => {
    onFermer();
    envoyer('arme_poser', {
      ...(arme === null ? {} : { id: arme }), nom: a.nom.trim(), degats: a.degats.trim(), perforant: a.perforant, traits: a.traits, ...(a.bonus === null ? {} : { bonus: a.bonus }),
    }, `${a.nom.trim()}, ${arme === null ? 'arme ajoutée' : 'arme changée'}`);
  };
  return (
    <PanneauTable titre={arme === null ? 'Ajouter une arme' : 'Changer cette arme'} sousTitre={nom} largeur={680} onFermer={onFermer}>
      <div className="ts-ent-panneau">
        <div className="ts-ent-champs"><ChampTable nom="Nom de l’arme" exemple="Son nom : tourelle, éperon…" valeur={a.nom} onChange={(n) => poser({ nom: n })} /><ChampTable nom="Dégâts de l’arme" exemple="2d6" valeur={a.degats} onChange={(degats) => poser({ degats })} /></div>
        <div className="ts-ent-a-regler">
          <Reglee nom="Perforant" sur="retiré de l’armure"><Reglage saisie nom="Perforant" valeur={a.perforant} maximum={99} onChange={(perforant) => poser({ perforant })} /></Reglee>
          {a.bonus !== null && <Reglee nom="Bonus pour toucher"><Reglage nom="Bonus pour toucher" valeur={a.bonus} minimum={-10} maximum={20} onChange={(bonus) => poser({ bonus })} /></Reglee>}
        </div>
        <div>
          <Coche cochee={a.bonus === null} onChange={(oui) => poser({ bonus: oui ? null : connue?.bonus ?? 0 })}>{sansBonus(e, connue)}</Coche>
          {trait('flak', 'Flak : contre un chasseur, deux jets, le meilleur compte')}
          {trait('peu_maniable', 'Peu maniable : −4 pour toucher un chasseur')}
        </div>
        {e.source !== null && <p className="ts-ent-fait">{REPORT}</p>}
        <ToucheTable large taille="grande" disabled={!ouvert || a.nom.trim() === '' || !DEGATS.test(a.degats.trim())} precision={a.nom.trim() === '' ? 'il lui faut un nom' : undefined} onClick={donner}>{arme === null ? 'La lui donner' : 'Changer'}</ToucheTable>
      </div>
    </PanneauTable>
  );
}
