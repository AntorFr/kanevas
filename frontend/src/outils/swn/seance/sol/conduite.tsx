import { CloudFog } from 'lucide-react';

import { OrdreCombat, Reglage, type SeparateurOrdre, type TeteOrdre } from '../../../table/seance/ui';
import { PvDe, VisageDe, marqueDe } from './commun';
import { CarteDe } from './carte';
import { usePanneauSol, type CombatOuvert } from './crochets';
import { JournalDuCombat } from './journal';
import { bandeDe, suivantDe, type Combattant } from './lecture';
import { useMemoire } from './memoire';

/** The faces of the band: who plays, the rest of the round, the next one after its line, then who takes no turn any more. */
function useTetes(c: CombatOuvert): (TeteOrdre | SeparateurOrdre)[] {
  const panneau = usePanneauSol();
  const { ceRound, prochain, vaincus } = bandeDe(c.l, c.etat);
  const tete = (cle: string): TeteOrdre[] => {
    const x = c.tous.find((y) => y.cle === cle);
    if (!x) return [];
    return [{
      cle, nom: x.nom, image: <VisageDe de={x} />, hors: x.hors, ...(marqueDe(x) ? { marque: marqueDe(x)! } : {}),
      chiffre: <PvDe nom={x.nom} pv={x.pv} disabled={!c.ouvert} onToucher={() => panneau({ genre: 'pv', episode: c.episode, qui: cle })} />,
      ...(x.ca === null ? {} : { ligne: <>CA <b>{x.ca}</b></> }), ...(x.effectif > 1 ? { groupe: { debout: x.debout, effectif: x.effectif } } : {}),
    }];
  };
  const suivant = c.etat.round + 1;
  return [
    ...ceRound.flatMap(tete), ...(prochain.length > 0 ? [{ cle: 'round', separateur: `R${suivant}`, dit: `Round ${suivant}` }] : []), ...prochain.flatMap(tete),
    ...(vaincus.length > 0 ? [{ cle: 'hors', separateur: '×', dit: 'Hors de combat' }] : []), ...vaincus.flatMap(tete),
  ];
}

/** The fight under way: its order across the top, who plays at the left, what happened and what waits at the right. */
export function Conduite({ c, onListe }: { c: CombatOuvert; onListe: () => void }) {
  const { regarde, tenue } = useMemoire();
  const panneau = usePanneauSol();
  const tetes = useTetes(c);
  const { etat, tous, episode } = c;
  const joue = tous.find((x) => x.cle === etat.courant) ?? null;
  const vu: Combattant | null = tous.find((x) => x.cle === regarde) ?? joue;
  const suivant = suivantDe(c.l, etat);
  const nomSuivant = tous.find((x) => x.cle === suivant)?.nom;
  return (
    <div className="ts-sol-conduite">
      <OrdreCombat titre={c.titre} round={etat.round} aide="touche les PV pour les changer" onTous={onListe} tetes={tetes} tour={etat.courant ?? ''} regardee={vu && vu !== joue ? vu.cle : null}
        onRegarder={(cle) => tenue.changer({ regarde: cle === etat.courant ? null : cle })} onAjouter={() => panneau({ genre: 'ajouter', episode })} onFinir={() => panneau({ genre: 'finir', episode })}
        suivant={{ ...(nomSuivant === undefined ? {} : { precision: nomSuivant }), ...(!c.ouvert ? { raison: 'La partie ne s’écrit pas ici' } : suivant === null ? { raison: 'Plus personne ne joue' } : {}),
          onToucher: () => { void c.faire(c.sur('suivant', { depuis_pas: etat.pas })).then((ok) => { if (ok) tenue.changer({ regarde: null }); }); } }} />
      {Object.entries(etat.nuages).map(([nom, n]) => (
        <div key={nom} className="ts-sol-fumee">
          <CloudFog size={20} strokeWidth={1.75} aria-hidden="true" /><b>{n.nom}</b><span>encore {n.rounds} round{n.rounds > 1 ? 's' : ''}</span>
          <Reglage nom={`Rounds de fumée : ${n.nom}`} valeur={n.rounds} maximum={99} desactive={!c.ouvert} onChange={(v) => void c.pas(c.sur('nuage', { nuage: nom, delta: v - n.rounds }))} />
        </div>
      ))}
      <div className="ts-sol-cote">
        {vu ? <CarteDe key={vu.cle} c={c} x={vu} joue={joue} /> : <p className="ts-vide">Plus personne dans ce combat.</p>}
        <JournalDuCombat c={c} />
      </div>
    </div>
  );
}
