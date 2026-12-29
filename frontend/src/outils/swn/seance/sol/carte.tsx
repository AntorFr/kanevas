import { Bomb, Dices, Ellipsis, Swords, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';

import { aNom, deNom } from '../../../../../../src/outils/table/seance/nommer';
import { pnjEnCombat } from '../../../../../../src/outils/swn/seance/sol';
import { profilEnJeu } from '../../../../../../src/outils/swn/seance/pnj';
import { Capacite, Effort, JetonsTable, PastilleTable, Reglage, ToucheTable } from '../../../table/seance/ui';
import { JETONS_MAX, TableArmes } from '../entites/commun';
import { surEntite } from '../entites/gestes';
import { des, signe } from '../entites/lecture';
import { PropreA } from '../entites/propres';
import { EtatsDe, PvDe, VisageDe, nomDuMembre, nomEnNombre } from './commun';
import { usePanneauSol, useVersLaFiche, type CombatOuvert } from './crochets';
import { actionsDe, armesDuPj, capacitesDuPj, ficheDuPj, grenadesDuPj, type Combattant } from './lecture';
import { useMemoire } from './memoire';

interface PropsQui { c: CombatOuvert; x: Combattant }
const CAMPS: Record<Combattant['camp'], string> = { joueurs: '', ennemi: 'Ennemi', allie: 'Allié', neutre: 'Neutre' };

function Tete({ c, x, joue }: PropsQui & { joue: Combattant | null }) {
  const { tenue } = useMemoire();
  const panneau = usePanneauSol();
  const versLaFiche = useVersLaFiche();
  const sien = joue?.cle === x.cle;
  return (
    <header className="ts-sol-carte-tete">
      <span className="ts-sol-carte-portrait"><VisageDe de={x} /></span>
      <div>
        <span className="ts-sol-carte-haut">
          {sien ? <PastilleTable sens="accent" icone={Swords}>À son tour</PastilleTable> : joue && <ToucheTable marge="serree" onClick={() => tenue.changer({ regarde: null })}>Revenir {aNom(joue.nom)}</ToucheTable>}
          <ToucheTable forme="icone" variante="fantome" icone={Ellipsis} nom={`Réglages : ${x.nom}`} onClick={() => panneau({ genre: 'reglages', episode: c.episode, qui: x.cle })} />
        </span>
        <h2>{x.nom}</h2>
        <span className="ts-sol-carte-bas">
          <span className="ts-petit">{!x.pj && <b className={`ts-sol-camp-${x.camp}`}>{CAMPS[x.camp]}</b>}{x.ca !== null && <span>CA <b>{x.ca}</b></span>}<span>initiative {x.init ?? 0}{x.init !== null && ` · ${x.initDite}`}</span></span>
          <ToucheTable marge="serree" icone={UserRound} nom={`Fiche ${deNom(x.nom)}`} onClick={() => versLaFiche(x.cle)}>Fiche</ToucheTable>
        </span>
      </div>
    </header>
  );
}

const Ligne = ({ nom, note, icone, children }: { nom: string; note?: ReactNode; icone?: ReactNode; children?: ReactNode }) => (
  <div className="ts-sol-ligne">{icone}<span><b>{nom}</b>{note && <small>{note}</small>}</span>{children}</div>
);

/** A character at their turn: what they have left, what they shoot with, what they may spend. The dice of the players stay theirs: a touch on a weapon opens a shot in the journal. */
function DuPj({ c, x }: PropsQui) {
  const panneau = usePanneauSol();
  const lu = ficheDuPj(c.monde, x.cle);
  if (!lu) return <p className="ts-vide">L’état de ce personnage ne se lit pas.</p>;
  const { etat, fiche } = lu;
  const pour = { pour: x.cle };
  const { scene, jour } = etat.jeu.effort_engage;
  const engage: Record<string, number> = { scene, jour };
  return (
    <>
      <div className="ts-sol-pv"><PvDe nom={x.nom} pv={x.pv} disabled={!c.ouvert} onToucher={() => panneau({ genre: 'pv', episode: c.episode, qui: x.cle })} /><span><b>PV</b><small>sur {x.pvMax}</small></span><EtatsDe c={c} qui={x.cle} /></div>
      <PropreA participant={x.cle} nom={x.nom} />
      {fiche ? (
        <TableArmes disabled={!c.ouvert} entete={[{ nom: 'Toucher', precision: '1d20' }, { nom: 'Dégâts' }]} armes={armesDuPj(c.monde, fiche).map((a, i) => ({
          cle: `${i}`, nom: a.nom, chiffres: [a.toucher === null ? '–' : signe(a.toucher), des(a.degats)], ...(a.note === null ? {} : { note: a.note }), ...(a.prete ? { onLancer: () => void c.faire(c.sur('tir_joueur', { arme: a.nom }, pour)) } : {}),
        }))} />
      ) : <p className="ts-petit">Ses armes ne se calculent pas ici : le catalogue ne se lit pas.</p>}
      {grenadesDuPj(c.monde, etat).map((g) => (
        <Ligne key={g.ligne} nom={g.nom} icone={<Bomb size={18} strokeWidth={1.75} aria-hidden="true" />} note={[`× ${g.qte}`, g.degats && des(g.degats)].filter(Boolean).join(' · ')}>
          <ToucheTable marge="serree" jet="combat" icone={Dices} disabled={!c.ouvert} nom={`Lancer : ${g.nom}`} onClick={() => void c.faire(c.sur('grenade_lancer', { ligne: g.ligne, total: 'lancer' }, pour))}>Lancer</ToucheTable>
          <ToucheTable marge="serree" disabled={!c.ouvert} nom={`Lancée à la table : ${g.nom}`} onClick={() => void c.faire(c.sur('grenade_lancer', { ligne: g.ligne }, pour))}>À la table</ToucheTable>
        </Ligne>
      ))}
      <Ligne nom="Un autre tir" note="une arme qui n’est pas sur la fiche"><ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => void c.faire(c.sur('tir_joueur', {}, pour))}>Ouvrir un tir</ToucheTable></Ligne>
      {etat.derive.effort_max > 0 && (
        <Effort total={etat.derive.effort_max} desactive={!c.ouvert} lignes={[{ cle: 'scene', nom: 'Scène', quoi: 'de la scène', engage: scene }, { cle: 'jour', nom: 'Jour', quoi: 'du jour', engage: jour }]}
          onChange={(duree, n) => {
            const delta = n - engage[duree]!;
            if (delta !== 0) void c.pas(n === 0 && delta < -1 ? surEntite('swn/pj', 'effort_rendre', x.cle, { duree }) : surEntite('swn/pj', 'effort', x.cle, { duree, delta }));
          }} />
      )}
      {fiche && capacitesDuPj(c.monde, etat, fiche).map((k) => (
        <Capacite key={k.cle} nom={k.nom} texte={k.texte} utilisee={k.utilisee} disabled={!c.ouvert} onChange={(fait) => void c.faire(surEntite('swn/pj', 'usage', x.cle, { capacite: k.cle, nom: k.nom, fait }))} />
      ))}
    </>
  );
}

const SAUVEGARDES = [['physique', 'Physique'], ['evasion', 'Évasion'], ['mentale', 'Mentale']] as const;
/** The tests of an NPC, each a key that rolls: morale and skill, then the three saves. */
export function TestsDe({ c, x, membre }: PropsQui & { membre?: string }) {
  const e = pnjEnCombat(c.l, x.cle);
  if (!e) return null;
  const p = profilEnJeu(e);
  const tester = (genre: string) => () => void c.faire(c.sur('test', { qui: x.cle, genre, ...(membre === undefined ? {} : { membre }) }));
  return (
    <div className="ts-sol-tests" role="group" aria-label="Tests">
      {p.moral !== null && <ToucheTable jet="attr" marge="etroite" precision={`2d6 ≤ ${p.moral}`} disabled={!c.ouvert || x.debout === 0} onClick={tester('moral')}>Moral</ToucheTable>}
      {p.competence !== null && <ToucheTable jet="comp" marge="etroite" precision={`2d6 ${signe(p.competence)}`} disabled={!c.ouvert} onClick={tester('competence')}>Compétence</ToucheTable>}
      {SAUVEGARDES.map(([cle, dit]) => <ToucheTable key={cle} jet="attr" marge="etroite" precision={`1d20 ≥ ${p.sauvegardes[cle]}`} disabled={!c.ouvert} nom={`Sauvegarde ${dit.toLowerCase()}`} onClick={tester(cle)}>{dit}</ToucheTable>)}
    </div>
  );
}

/** A group, or someone the GM plays: ONE card whatever its number, and one die per member who stands when it shoots. */
function DuGroupe({ c, x }: PropsQui) {
  const panneau = usePanneauSol();
  const e = pnjEnCombat(c.l, x.cle);
  if (!e) return <p className="ts-vide">L’état de ce groupe ne se lit pas.</p>;
  const p = profilEnJeu(e);
  const actions = actionsDe(e, { round: c.etat.round, episode: c.episode, scene: c.monde.fil.scene });
  const attaques = actions.filter((a) => a.attaque);
  // The weapon the encounter gives them comes first.
  const premiere = c.etat.lignes[x.cle]?.arme;
  attaques.sort((a, b) => Number(b.cle === premiere) - Number(a.cle === premiere));
  return (
    <>
      <div className="ts-sol-membres">
        <span><b>{nomEnNombre(x)}</b><small>{x.effectif > 1 ? `${x.debout} debout, un dé chacun` : `sur ${x.pvMax}`}</small></span>
        <div>{x.membres.map((m) => (
          <span key={m.cle}>
            <PvDe nom={nomDuMembre(x, m)} pv={m.pv} disabled={!c.ouvert} onToucher={() => panneau({ genre: 'pv', episode: c.episode, qui: x.cle, membre: m.cle })} />
            {x.effectif > 1 && <small>{m.pv === 0 ? 'à terre' : m.fuite ? 'en fuite' : `n° ${m.numero}`}</small>}
          </span>
        ))}</div>
      </div>
      <EtatsDe c={c} qui={x.cle} />
      {attaques.length > 0 && <TableArmes disabled={!c.ouvert} entete={[{ nom: 'Toucher', precision: '1d20' }, { nom: 'Dégâts' }]} armes={attaques.map((a) => ({
        cle: a.cle, nom: a.nom, chiffres: [a.toucher, a.degats], ...(a.raison ? { note: a.raison } : x.debout > 0 ? { onLancer: () => void c.faire(c.sur('attaquer', { de: x.cle, arme: a.cle })) } : {}),
      }))} />}
      {actions.filter((a) => !a.attaque).map((a) => (
        <Ligne key={a.cle} nom={a.nom} note={a.raison ?? a.texte}><ToucheTable marge="serree" disabled={!c.ouvert || a.raison !== null || x.debout === 0} nom={`Jouer : ${a.nom}`} onClick={() => void c.faire(c.sur('action_pnj', { de: x.cle, action: a.cle }))}>Jouer</ToucheTable></Ligne>
      ))}
      {Object.entries(e.ressources).map(([cle, r]) => {
        const dit = e.profil.ressources[cle]?.nom ?? cle;
        const regler = (n: number) => { if (n !== r.reste) void c.pas(surEntite('swn/pnj', 'ressource', x.cle, { cle, delta: n - r.reste })); };
        return <Ligne key={cle} nom={dit}>{r.max > JETONS_MAX ? <Reglage famille="objet" nom={dit} valeur={r.reste} maximum={r.max} desactive={!c.ouvert} onChange={regler} /> : <JetonsTable famille="objet" nom={dit} reste={r.reste} total={r.max} desactive={!c.ouvert} onChange={regler} />}</Ligne>;
      })}
      <TestsDe c={c} x={x} />
      {p.tactique && <p className="ts-petit"><b>Tactique</b> : {p.tactique}</p>}
      {Object.values(e.profil.traits).map((t) => <p key={t.nom} className="ts-petit"><b>{t.nom}</b> : {t.texte}</p>)}
      {p.note && <p className="ts-petit">{p.note}</p>}
    </>
  );
}

/** The card of who plays, or of someone looked at meanwhile: looking never passes the turn. */
export function CarteDe({ c, x, joue }: PropsQui & { joue: Combattant | null }) {
  return (
    <section className={`ts-sol-carte${joue?.cle === x.cle ? ' ts-sol-carte-tour' : ''}`} aria-label={x.nom}>
      <Tete c={c} x={x} joue={joue} />
      <div className="ts-sol-carte-corps">{x.pj ? <DuPj c={c} x={x} /> : <DuGroupe c={c} x={x} />}</div>
    </section>
  );
}
