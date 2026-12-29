import { Bomb, Dices } from 'lucide-react';
import type { ReactNode } from 'react';

import { direSol, pnjEnCombat } from '../../../../../../src/outils/swn/seance/sol';
import { profilEnJeu } from '../../../../../../src/outils/swn/seance/pnj';
import type { Proposition } from '../../../../../../src/outils/table/seance/contrat';
import { useJournal } from '../../../table/seance/journal/crochets';
import { lancerLibre } from '../../../table/seance/journal/des';
import { JournalDeSeance } from '../../../table/seance/journal/journal';
import { estDite, type LigneMontree } from '../../../table/seance/journal/lecture';
import { De, DesLibres, EncadreMj, ToucheTable, type EntreeJournal } from '../../../table/seance/ui';
import { surEntite } from '../entites/gestes';
import { des, signe } from '../entites/lecture';
import { nomEnNombre } from './commun';
import { usePanneauSol, type CombatOuvert } from './crochets';
import { aRegleDeNouveau, ligneDuReglement, moralDuJournal, propositionsDe, reponsesDe, roundsDuJournal, tirsARegler, type ReponseOfferte, type TirARegler } from './lecture';

/** One shot to settle: its die, what it says, and the three ways to answer. The app never says whether it hits. */
function Tir({ c, t: { cle, tir: t }, pj }: { c: CombatOuvert; t: TirARegler; pj: boolean }) {
  const panneau = usePanneauSol();
  const detail = [t.membre !== null && (c.tous.find((x) => x.cle === t.de)?.effectif ?? 1) > 1 && `n° ${t.membre.slice(1)}`, t.bonus !== null && `1d20 ${signe(t.bonus)}`].filter(Boolean).join(' · ');
  return (
    <div className="ts-sol-tir ts-fam-combat">
      <De faces={20} valeur={t.naturel ?? (t.toucher === null ? '?' : '–')} taille={44} />
      <span>{t.toucher === null ? <b>À lancer</b> : <><strong>{t.toucher}</strong> pour toucher</>}<small>{detail}{t.naturel === 20 && <b> · 20 naturel</b>}</small></span>
      <span>{t.degats === null ? <b>Dégâts à dire</b> : <><strong>{t.degats}</strong> dégâts</>}<small>{t.formule === null ? '' : `${des(t.formule)}${t.naturel === 20 && t.degats !== null ? ', dés doublés' : ''}`}</small></span>
      <span className="ts-sol-tir-touches">
        {pj && t.toucher === null && t.bonus !== null && <ToucheTable jet="combat" marge="serree" icone={Dices} disabled={!c.ouvert} onClick={() => void c.faire(c.sur('tir_completer', { tir: cle, toucher: 'lancer' }))}>1d20 {signe(t.bonus)}</ToucheTable>}
        <ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => panneau({ genre: 'cibles', episode: c.episode, tir: cle })}>Appliquer à…</ToucheTable>
        <ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => void c.faire(c.sur('regler', { tir: cle, rate: true }))}>Raté</ToucheTable>
      </span>
    </div>
  );
}

const TOUCHES: Record<string, string> = { a_terre: 'Noter', releve: 'Retirer', invoquer: 'Faire entrer', detacher: 'Détacher', declencher: 'Déclencher', renfort: 'Faire entrer' };
/** What the module says the state calls for. NOTHING of it plays by itself: a key each, and it stays until it is answered or passes. */
function Rappel({ c, p }: { c: CombatOuvert; p: Proposition }) {
  const panneau = usePanneauSol();
  const [genre, sujet] = [p.cle.split('.')[0]!, p.cle.slice(p.cle.indexOf('.') + 1)];
  const noms = Object.fromEntries(Object.entries(c.monde.fil.participants).map(([k, x]) => [k, x.nom]));
  const e = genre === 'moral' ? pnjEnCombat(c.l, sujet) : undefined;
  const jouer = () => void c.faire(p.commande);
  let action: ReactNode = <ToucheTable marge="serree" disabled={!c.ouvert} onClick={jouer}>{TOUCHES[genre] ?? 'Faire'}</ToucheTable>;
  if (e) action = <ToucheTable jet="attr" marge="serree" disabled={!c.ouvert} onClick={jouer}>Moral, 2d6 ≤ {profilEnJeu(e).moral}</ToucheTable>;
  if (genre === 'finir') action = <ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => panneau({ genre: 'finir', episode: c.episode })}>Finir</ToucheTable>;
  return (
    <EncadreMj forte={genre === 'a_terre'} action={action}>{direSol(p.dit, noms)}</EncadreMj>
  );
}

const REPONDRE: Record<ReponseOfferte['effet'], string> = { relance: 'Relancer le tir', annule: 'Annuler le coup', absorbe: 'Absorber' };
/** What a character who was hit may answer with: one key each, and one to let the blow pass. Whichever is touched, the GM then applies what it changed. */
function Reponse({ c, x }: { c: CombatOuvert; x: ReturnType<typeof reponsesDe>[number] }) {
  const nom = (cle: string) => c.tous.find((y) => y.cle === cle)?.nom ?? '';
  return (
    <div className="ts-sol-reponse">
      <EncadreMj action={<ToucheTable marge="serree" disabled={!c.ouvert} nom={`Ne pas répondre : ${nom(x.qui)}`} onClick={() => void c.faire(c.sur('sans_reaction', { tir: x.tir, reglement: x.reglement }, { pour: x.qui }))}>Non</ToucheTable>}>
        {nom(x.qui)} peut répondre au coup reçu ({nom(x.de)}, {x.degats} {x.degats > 1 ? 'dégâts' : 'dégât'}).
      </EncadreMj>
      {x.offertes.map((o) => (
        <div key={o.cle} className="ts-sol-ligne">
          <span><b>{o.nom}</b>{o.prix !== '' && <small className="ts-petit">{o.prix}</small>}</span>
          <ToucheTable marge="serree" disabled={!c.ouvert} nom={`${REPONDRE[o.effet]} : ${o.nom}`} onClick={() => void c.faire(o.commande)}>{REPONDRE[o.effet]}{o.absorbe !== null && ` ${typeof o.absorbe === 'string' ? des(o.absorbe) : o.absorbe}`}</ToucheTable>
        </div>
      ))}
    </div>
  );
}

/** What waits for the GM, above the journal: what a character may answer or answered (somebody waits for it), the shots, what was thrown, then the reminders. */
function useAttente(c: CombatOuvert): EntreeJournal[] {
  const panneau = usePanneauSol();
  const { journal } = useJournal();
  const { etat, episode, tous } = c;
  const qui = (cle: string) => tous.find((x) => x.cle === cle);
  const acteur = (cle: string, nombre?: number): Pick<EntreeJournal, 'acteur'> => { const x = qui(cle); return x ? { acteur: { nom: nombre === undefined ? x.nom : nomEnNombre(x, nombre), camp: x.camp } } : {}; };
  const proposees = propositionsDe(c.l, episode);
  const reponses = reponsesDe(etat, proposees);
  return [
    ...reponses.map((x): EntreeJournal => ({ cle: `reponse ${x.tir}`, titre: '', suite: <Reponse c={c} x={x} /> })),
    ...aRegleDeNouveau(etat).flatMap(({ tir, reglement, donnees }): EntreeJournal[] => {
      const ligne = ligneDuReglement(journal, reglement);
      return ligne === null ? [] : [{ cle: `reglement ${tir}`, titre: 'Ce que la réponse a changé n’est pas encore appliqué', suite: <ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => void c.faire(c.sur('regler', donnees, { remplace: ligne.entree.id }))}>Appliquer la réponse</ToucheTable> }];
    }),
    ...tirsARegler(etat).map((g): EntreeJournal => {
      const pj = qui(g.de)?.pj ?? false;
      return { cle: `tirs ${g.cle}`, ...acteur(g.de, new Set(g.tirs.map((t) => t.tir.membre)).size), titre: `· ${g.nom ?? 'tir'}`, suite: <div className="ts-sol-tirs">{g.tirs.map((t) => <Tir key={t.cle} c={c} t={t} pj={pj} />)}</div> };
    }),
    ...Object.entries(etat.attentes).flatMap(([nom, a]): EntreeJournal[] => (a.genre === 'invocation' ? [] : [{
      cle: `zone ${nom}`, ...acteur(a.de), titre: `· ${a.nom}`,
      detail: [a.total !== null && `${a.total} pour lancer`, a.degats !== null && `${a.degats} dégâts`, a.formule !== null && des(a.formule)].filter(Boolean).join(' · ') || undefined,
      suite: <ToucheTable icone={Bomb} marge="serree" disabled={!c.ouvert} onClick={() => panneau({ genre: 'zone', episode, attente: nom })}>{a.cibles.length > 0 ? 'Ce que chacun prend' : a.genre === 'grenade' ? 'Qui est dedans ?' : 'Qui est touché ?'}</ToucheTable>,
    }])),
    ...proposees.filter((p) => !reponses.some((x) => x.offertes.some((o) => o.commande === p.commande))).map((p): EntreeJournal => ({ cle: p.cle, titre: '', suite: <Rappel c={c} p={p} /> })),
  ];
}

/** The journal of the session at the right of a fight, by round, with what waits above it and the dice at its foot. */
export function JournalDuCombat({ c }: { c: CombatOuvert }) {
  const j = useJournal();
  const panneau = usePanneauSol();
  const attente = useAttente(c);
  const rounds = roundsDuJournal(j.journal, c.episode);
  const { etat, l } = c;
  // « Changer » stands on the settlement that counts today; « who runs » on the morale of this round, for those who still stand.
  const habiller = ({ ligne }: LigneMontree): Partial<Pick<EntreeJournal, 'suite'>> | undefined => {
    if (!estDite(ligne) || !ligne.compte) return undefined;
    const { entree } = ligne;
    if (entree.sorte === 'swn/sol:regler') {
      const tir = Object.entries(etat.tirs).find(([, t]) => t.regle !== null && (entree.cles ?? []).includes(t.regle.cle))?.[0];
      return tir === undefined ? undefined : { suite: <ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => panneau({ genre: 'cibles', episode: c.episode, tir, remplace: entree.id })}>Changer</ToucheTable> };
    }
    const moral = rounds.get(entree.id) === etat.round ? moralDuJournal(ligne) : null;
    const e = moral === null ? undefined : pnjEnCombat(l, moral.qui);
    const seuil = e ? profilEnJeu(e).moral : null;
    if (!moral || !e || seuil === null) return undefined;
    const peur = moral.jets.filter((x) => x.total > seuil).map((x) => x.membre ?? (Object.keys(e.membres).length === 1 ? Object.keys(e.membres)[0]! : null)).filter((m) => m === null || (e.membres[m] !== undefined && e.membres[m]!.pv > 0 && !e.membres[m]!.fuite));
    if (peur.length === 0) return undefined;
    const fuir = (membres: readonly string[]) => () => void c.faire(...membres.map((membre) => surEntite('swn/pnj', 'fuite', moral.qui, { membre, en_fuite: true })));
    const la = Object.keys(e.membres).filter((m) => e.membres[m]!.pv > 0 && !e.membres[m]!.fuite);
    return {
      suite: <span className="ts-sol-paire">{peur.map((m) => (m === null
        ? <ToucheTable key="tous" marge="serree" disabled={!c.ouvert} onClick={fuir(la)}>Ils fuient</ToucheTable>
        : <ToucheTable key={m} marge="serree" disabled={!c.ouvert} onClick={fuir([m])}>{Object.keys(e.membres).length > 1 ? `Le n° ${m.slice(1)} fuit` : 'Il fuit'}</ToucheTable>))}</span>,
    };
  };
  return (
    <div className="ts-sol-journal">
      <JournalDeSeance attente={attente} habiller={habiller} lieu={(x) => { const r = rounds.get(x.entree.id); return r === undefined ? j.lieu(x) : `Round ${r}`; }} des={<DesLibres onLancer={(jet) => void c.pas(lancerLibre(jet))} />} />
    </div>
  );
}
