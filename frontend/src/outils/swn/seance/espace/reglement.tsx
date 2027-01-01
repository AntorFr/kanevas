import { Dices, Settings2 } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { ClavierNombre, Coche, De, ToucheTable, type EntreeJournal } from '../../../table/seance/ui';
import type { LigneDite } from '../../../table/seance/journal/lecture';
import { signe } from '../entites/lecture';
import type { Scene } from './combat';
import { surCombat, type conclusionsDe } from './gestes';
import {
  NOMS_ACTIONS, campDe, estInstallation, formuleDegats, formuleJet, manquants, nomDe, nomSysteme, opposables, ordre, reparables, refusDeCrise, totalDe,
  type Attente, type JetEspace, type TirEspace,
} from './lecture';

/** A roll of 2d6, as the total one reads on the table: its eleven keys, and the dice of the app beside. */
function Total({ s, nom, j, contre }: { s: Scene; nom: string; j: JetEspace; contre: string | null }) {
  const cote = contre === null ? j : j.contre?.cle === contre ? j.contre : j.vs![contre]!;
  const qui = contre === null ? nomDe(s.c, cote.par ?? j.v) : nomDe(s.c, contre);
  const vers = contre === null ? {} : { contre };
  const seuil = contre === null ? j.difficulte : null;
  return (
    <div className="ts-esp-total">
      <span className="ts-petit">{qui} : le total de 2d6{cote.bonus === 0 ? '' : ` ${signe(cote.bonus)}`}</span>
      <ClavierNombre nom={`Total ${deNom(qui)}`} de={2 + cote.bonus} a={12 + cote.bonus} colonnes={6} hauteur={48} disabled={!s.gestes.ouvert}
        marques={seuil === null ? undefined : Object.fromEntries(Array.from({ length: 11 }, (_, i) => i + 2 + cote.bonus).filter((n) => n >= seuil).map((n) => [n, { sens: 'bon' as const }]))}
        onChoisir={(total) => void s.gestes.jouer(surCombat(s.episode, contre === null ? 'total' : 'total_contre', { jet: nom, total, ...vers }))} />
      <ToucheTable jet="comp" icone={Dices} marge="serree" disabled={!s.gestes.ouvert} onClick={() => void s.gestes.jouer(surCombat(s.episode, 'lancer', { jet: nom, ...vers }))}>Lancer 2d6</ToucheTable>
    </div>
  );
}

function SuiteJet({ s, a }: { s: Scene; a: Extract<Attente, { genre: 'jet' }> }) {
  const { c, gestes, episode } = s;
  const { nom, j, attend } = a;
  const jouer = (commande: string, donnees: Record<string, unknown>): void => void gestes.jouer(surCombat(episode, commande, { jet: nom, ...donnees }));
  const touche = (libelle: string, f: () => void) => <ToucheTable key={libelle} marge="serree" disabled={!gestes.ouvert} onClick={f}>{libelle}</ToucheTable>;
  const contreTous = j.vs !== null && (attend === 'mj' || attend === 'egalite');
  const navire = c.navire(j.v);
  return (
    <div className="ts-esp-attente">
      {attend === 'total' && manquants(j).map((k) => <Total key={k ?? 'soi'} s={s} nom={nom} j={j} contre={k} />)}
      {attend === 'contre' && <><span className="ts-petit">Contre qui ?</span><div className="ts-esp-touches">{opposables(c, j.v).map((x) => touche(x.nom, () => jouer('jet_regler', { contre: x.cle })))}</div></>}
      {contreTous && (
        <>
          <span className="ts-petit">{attend === 'egalite' ? 'Égalité : c’est à toi de dire.' : 'Qui est battu ?'} Total {totalDe(j)}</span>
          {Object.entries(j.vs!).map(([k, x]) => <Coche key={k} cochee={x.ok} disabled={!gestes.ouvert} onChange={(res) => jouer('cocher', { contre: k, res })}>{nomDe(c, k)}, {totalDe(x)}</Coche>)}
          {touche(j.action === 'fuir' ? 'Valider l’avance gagnée' : 'Valider l’avance reprise', () => jouer('valider', {}))}
        </>
      )}
      {attend === 'systeme' && navire && <><span className="ts-petit">Réussi. Quel système est réparé ?</span><div className="ts-esp-touches">{reparables(navire).map((id) => touche(nomSysteme(navire, id), () => jouer('trancher', { res: 'fait', systeme: id })))}</div></>}
      {attend === 'egalite' && !contreTous && <span className="ts-petit">Égalité à {totalDe(j)} : c’est à toi de dire.</span>}
      {((attend === 'egalite' && !contreTous) || attend === 'pret') && <div className="ts-esp-touches">{touche('Réussi', () => jouer('trancher', { res: 'fait' }))}{touche('Raté', () => jouer('trancher', { res: 'rate' }))}</div>}
      <ToucheTable marge="serree" icone={Settings2} onClick={() => s.ouvrir({ genre: 'jet', jet: nom })}>{j.action === 'depasser' || j.action === 'crise' ? 'Attribut, compétence, difficulté' : 'Régler ce jet'}</ToucheTable>
    </div>
  );
}

/** The dice and the totals of a shot: never a verdict, the GM compares with the AC. */
function DetailTir({ s, tir }: { s: Scene; tir: TirEspace }) {
  return (
    <span className="ts-esp-jet">
      {tir.naturel !== null && <De faces={20} valeur={tir.naturel} taille={40} />}
      {tir.toucher !== null && <span><b>{tir.toucher}</b> pour toucher<small>1d20 {signe(tir.bonus)}{tir.flak?.toucher != null && `, ou ${tir.flak.toucher} contre un chasseur`}</small></span>}
      {tir.degats !== null && <span><b>{tir.degats}</b> dégâts<small>{formuleDegats(tir)}{tir.flak?.degats != null && `, ou ${tir.flak.degats} contre un chasseur`}</small></span>}
      {tir.toucher === null && tir.degats === null && <small>1d20 {signe(tir.bonus)}, {formuleDegats(tir) ?? 'dégâts à dire'}</small>}
      {tir.cible !== null && <small>Sur {nomDe(s.c, tir.cible)}, à esquiver</small>}
    </span>
  );
}

/** What waits for an answer, as a line above the journal. */
export function entreeAttente(s: Scene, a: Attente): EntreeJournal {
  const { c, gestes, episode, ouvrir } = s;
  const v = a.genre === 'jet' ? a.j.v : a.tir.v;
  const par = a.genre === 'jet' ? a.j.par : a.tir.par;
  const acteur = { nom: nomDe(c, par ?? v), camp: campDe(c, v) };
  if (a.genre === 'jet') return { cle: a.nom, acteur, titre: `· ${NOMS_ACTIONS[a.j.action]}`, detail: formuleJet(a.j), suite: <SuiteJet s={s} a={a} /> };
  const { tir, nom } = a;
  return {
    cle: nom, acteur, titre: `· ${tir.vise ? 'Tir visé' : 'Tir'}, ${tir.arme.nom}`, detail: <DetailTir s={s} tir={tir} />,
    suite: (
      <div className="ts-esp-touches">
        <ToucheTable marge="serree" onClick={() => ouvrir({ genre: 'cible', tir: nom })}>{tir.degats === null ? formuleDegats(tir) === null ? 'Dire les dégâts' : `Dégâts ${formuleDegats(tir)}` : 'Appliquer à…'}</ToucheTable>
        <ToucheTable marge="serree" disabled={!gestes.ouvert} onClick={() => void gestes.jouer(surCombat(episode, 'regler', { tir: nom, rate: true }))}>Raté</ToucheTable>
      </div>
    ),
  };
}

/**
 * What a line of the journal still offers once it is settled: another target, a crisis in place of the hit, the other outcome of a
 * roll. « Changer » sends the same command in place of the entry: nothing is applied twice. Only what is a round old at most has it;
 * an older line is taken back by its own menu.
 */
export function suiteConclue(s: Scene, conclus: ReturnType<typeof conclusionsDe>, { entree }: LigneDite): Partial<EntreeJournal> | undefined {
  const { c, gestes, episode, ouvrir } = s;
  const d = entree.donnees as { tir?: string; jet?: string };
  const recent = (pas: number): boolean => c.e.pas - pas <= ordre(c).length;
  const touche = (libelle: string, f: () => void) => <ToucheTable key={libelle} marge="serree" disabled={!gestes.ouvert} onClick={f}>{libelle}</ToucheTable>;
  const tir = d.tir === undefined ? undefined : c.e.tirs[d.tir];
  if (tir && conclus.tirs.get(d.tir!) === entree.id && tir.regle && recent(tir.pas)) {
    const { sur, perdu, crise, systeme } = tir.regle;
    const refus = sur !== null && !estInstallation(c, sur) ? refusDeCrise(c, sur) : null;
    // An entry can only take the place of the one that settled the shot: what came after a crisis is taken back by its own line.
    const derniere = entree.sorte.split(':')[1];
    const change = derniere === 'regler' || derniere === 'crise_a_la_place';
    const place = { genre: 'crise' as const, tir: d.tir!, sur: sur ?? '', systeme, remplace: entree.id };
    return {
      suite: (
        <div className="ts-esp-touches">
          {crise !== null ? <>{touche('Une autre crise', () => ouvrir({ genre: 'crise', tir: d.tir!, sur: sur ?? '', systeme: null, echange: true }))}{touche('Sans crise', () => void gestes.jouer(surCombat(episode, 'sans_crise', { tir: d.tir })))}</>
            : change && perdu > 0 && refus && <>{refus.tenezbon === null && touche('« Tenez bon ! »', () => ouvrir({ ...place, tenezBon: true }))}{refus.crise === null && touche('Une crise à la place', () => ouvrir(place))}</>}
          {derniere === 'sans_crise' && touche('Revenir à la crise', () => void gestes.annuler(entree.id))}
          {change && touche('Changer', () => ouvrir({ genre: 'cible', tir: d.tir!, remplace: entree.id }))}
        </div>
      ),
    };
  }
  const j = d.jet === undefined ? undefined : c.e.jets[d.jet];
  if (j && conclus.jets.get(d.jet!) === entree.id && j.res !== null && j.vs === null && recent(j.pas)) {
    const res = j.res === 'fait' ? 'rate' : 'fait';
    const n = c.navire(j.v);
    const l = res === 'fait' && j.action === 'reparations' && n ? reparables(n) : [];
    return {
      suite: (
        <div className="ts-esp-touches">
          {touche(res === 'fait' ? 'Changer : réussi' : 'Changer : raté', () => (l.length > 1 ? ouvrir({ genre: 'systeme', jet: d.jet!, remplace: entree.id })
            : void gestes.jouer(surCombat(episode, 'trancher', { jet: d.jet, res, ...(l[0] === undefined ? {} : { systeme: l[0] }) }, { remplace: entree.id }))))}
        </div>
      ),
    };
  }
  return undefined;
}
