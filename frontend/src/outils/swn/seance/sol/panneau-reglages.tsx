import { Dices, Flag, HandMetal, LogOut, RotateCcw, SlidersHorizontal, UserRound } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import type { Camp } from '../../../../../../src/outils/swn/seance/pnj';
import { surEntite } from '../entites/gestes';
import { signe } from '../entites/lecture';
import { ClavierNombre, PanneauTable, QuestionTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { EtatsDe } from './commun';
import { usePanneauSol, useVersLaFiche } from './crochets';
import { surSocle } from './gestes';
import { useMemoire } from './memoire';
import type { PropsDuCombat } from './panneau-coup';

const ETATS = [['sonne', 'Sonné'], ['en_feu', 'En feu'], ['a_couvert', 'À couvert']] as const;

/** Everything one may change about someone of the fight, whatever the app thinks: the GM is never stuck. */
export function PanneauReglages({ c, onFermer, qui }: PropsDuCombat & { qui: string }) {
  const versLaFiche = useVersLaFiche();
  const panneau = usePanneauSol();
  const x = c.tous.find((y) => y.cle === qui);
  if (!x) return null;
  const cours = c.etat.phase === 'cours';
  const faire = (...commandes: Parameters<typeof c.faire>) => void c.faire(...commandes);
  const init = x.init ?? 0;
  return (
    <PanneauTable titre={x.nom} sousTitre={cours ? `Initiative ${init}, ${x.initDite}` : 'Avant le combat'} largeur={520} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        {!x.pj && <SegmentsTable large nom={`Camp ${deNom(x.nom)}`} valeur={x.camp as Camp} disabled={!c.ouvert} onChange={(camp) => faire(surEntite('swn/pnj', 'camp', qui, { camp }))}
          options={[{ valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'neutre', libelle: 'Neutre' }]} />}
        <div className="ts-sol-champ"><b>Les joueurs voient</b><SegmentsTable large ton="table" nom={`Ce que les joueurs voient ${deNom(x.nom)}`} valeur={x.vue} disabled={!c.ouvert} onChange={(vue) => faire(c.sur('vue', { qui, vue }))}
          options={[{ valeur: 'portrait', libelle: 'Son image' }, { valeur: 'silhouette', libelle: 'Une silhouette' }, { valeur: 'cache', libelle: 'Rien' }]} /></div>
        {(cours || x.pj) && (
          <div className="ts-sol-champ"><b>Initiative</b>
            <div className="ts-sol-reglages-deux">
              <Reglage nom={`Initiative ${deNom(x.nom)}`} valeur={init} minimum={1} maximum={99} desactive={!c.ouvert} onChange={(n) => void c.pas(c.sur('initiative', { qui, plus: n > init ? 1 : -1 }))} />
              <ToucheTable jet="comp" marge="serree" icone={Dices} disabled={!c.ouvert} onClick={() => faire(c.sur('initiative', { qui, lancer: true }))}>Relancer 1d8{x.initBonus !== 0 && ` ${signe(x.initBonus)}`}</ToucheTable>
            </div>
            <ClavierNombre nom={`Dé d’initiative ${deNom(x.nom)}`} a={8} colonnes={8} hauteur={48} disabled={!c.ouvert} onChoisir={(de) => faire(c.sur('initiative', { qui, de }))} />
          </div>
        )}
        {cours && (
          <div className="ts-sol-champ"><b>Ce qui lui arrive</b><EtatsDe c={c} qui={qui} />
            <div className="ts-sol-choix">{ETATS.map(([etat, dit]) => <ToucheTable key={etat} marge="serree" disabled={!c.ouvert} onClick={() => faire(c.sur('etat_poser', { sur: qui, etat }))}>{dit}</ToucheTable>)}</div>
          </div>
        )}
        <div className="ts-sol-choix ts-sol-suites">
          {cours && c.etat.courant !== qui && !x.hors && <ToucheTable icone={HandMetal} disabled={!c.ouvert} onClick={() => { onFermer(); faire(c.sur('donner_la_main', { a: qui })); }}>Lui donner le tour</ToucheTable>}
          <ToucheTable icone={UserRound} onClick={() => versLaFiche(qui)}>Sa fiche</ToucheTable>
          {!x.pj && <ToucheTable icone={SlidersHorizontal} onClick={() => panneau({ genre: 'fiche', episode: c.episode, qui })}>Ses chiffres et ses armes</ToucheTable>}
          {!x.pj && <ToucheTable icone={RotateCcw} precision="sauf ses PV" disabled={!c.ouvert} onClick={() => { onFermer(); faire(surEntite('swn/pnj', 'comme_au_depart', qui, {})); }}>Comme au départ</ToucheTable>}
          <ToucheTable icone={LogOut} disabled={!c.ouvert} onClick={() => { onFermer(); faire(c.sur('presence', { qui, present: false })); }}>Sort du combat</ToucheTable>
        </div>
      </div>
    </PanneauTable>
  );
}

export function PanneauFinir({ c, onFermer }: PropsDuCombat) {
  const { tenue } = useMemoire();
  const adversaires = c.tous.filter((x) => x.camp === 'ennemi');
  const [reste, total] = [adversaires.reduce((n, x) => n + x.debout, 0), adversaires.reduce((n, x) => n + x.effectif, 0)];
  return (
    <QuestionTable titre="Finir le combat ?" icone={Flag} onFermer={onFermer} actions={<>
      <ToucheTable onClick={onFermer}>Continuer</ToucheTable>
      <ToucheTable variante="principal" disabled={!c.ouvert} onClick={() => { onFermer(); void c.faire(surSocle('episode_clore', { cle: c.episode })).then((ok) => { if (ok) tenue.changer({ episode: null, regarde: null }); }); }}>Finir</ToucheTable>
    </>}>
      <p>{total === 0 ? 'Personne en face.' : reste === 0 ? 'Plus aucun adversaire n’est debout.' : `${reste} adversaire${reste > 1 ? 's' : ''} sur ${total} encore debout.`} Il pourra être rouvert depuis la liste.</p>
    </QuestionTable>
  );
}
