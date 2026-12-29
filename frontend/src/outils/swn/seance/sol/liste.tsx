import { Ellipsis, Plus, Ship, Swords } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { useJournal } from '../../../table/seance/journal/crochets';
import { Camp, PastilleTable, ToucheTable } from '../../../table/seance/ui';
import { PortraitDe } from '../entites/commun';
import { useMonde } from '../entites/monde';
import { Entete } from './commun';
import { usePanneauSol } from './crochets';
import { surSocle, useGestesSol } from './gestes';
import { ligneDeCloture, type Combat } from './lecture';
import { ouvrirCombatPrepare } from './liste-combats';
import { useMemoire } from './memoire';

const STATUTS: Record<Combat['statut'], string> = { prepare: 'Préparé pour la séance', preparation: 'En préparation', cours: 'En cours', fini: 'Fini' };
const GENRES = { sol: { dit: 'Au sol', icone: Swords }, espace: { dit: 'En vaisseau', icone: Ship } } as const;
/** As many faces as one row holds. */
const FACES = 8;

/** One fight: who is in front, where it stands, the key that opens it, and what else can be done with it behind « … ». */
function Carte({ x, premiere }: { x: Combat; premiere: boolean }) {
  const monde = useMonde();
  const { seance } = useSeance();
  const { journal } = useJournal();
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const panneau = usePanneauSol();
  const { dit, icone: Icone } = GENRES[x.genre];
  const montrer = (episode: string) => tenue.changer({ episode, regarde: null, saisie: null });
  const jouer = async () => {
    const { episode, commande } = ouvrirCombatPrepare(monde, { genre: x.genre, element: x.element! }, seance.scenarios);
    if (await faire(commande)) montrer(episode);
  };
  const cloture = x.statut === 'fini' ? ligneDeCloture(journal, x.episode!) : null;
  const rouvrir = async () => { if (await faire(surSocle('annuler', { cible: cloture!.entree.id }))) montrer(x.episode!); };
  const touche = x.statut === 'prepare' ? { mot: 'Préparer', ecrit: true, agir: () => void jouer() }
    : x.statut !== 'fini' ? { mot: 'Reprendre', ecrit: false, agir: () => montrer(x.episode!) }
      : x.element !== null ? { mot: 'Rejouer', ecrit: true, agir: () => void jouer() }
        : cloture ? { mot: 'Rouvrir', ecrit: true, agir: () => void rouvrir() } : null;
  const suite = x.statut === 'cours' || (x.statut === 'fini' && x.element !== null && cloture !== null);
  return (
    <li className={`ts-sol-combat${x.statut === 'cours' ? ' ts-sol-en-cours' : ''}`}>
      <div className="ts-sol-combat-mots">
        <span className="ts-petit"><Icone size={16} strokeWidth={1.75} aria-hidden="true" />{dit}{x.scene && ` · Scène ${x.scene.rang}`}</span>
        <h2>{x.titre}</h2>
        <p><PastilleTable sens={x.statut === 'cours' ? 'accent' : 'neutre'}>{STATUTS[x.statut]}{x.statut === 'cours' && `, round ${x.round}`}</PastilleTable>{x.tour && <span>au tour {deNom(x.tour)}</span>}</p>
      </div>
      <div className="ts-sol-combat-touches">
        {suite && <ToucheTable forme="icone" variante="fantome" icone={Ellipsis} nom={`Autres gestes : ${x.titre}`} onClick={() => panneau({ genre: 'gerer', episode: x.episode!, titre: x.titre, cloture: cloture?.entree.id ?? null })} />}
        {touche && <ToucheTable variante={premiere ? 'principal' : 'neutre'} taille="grande" disabled={touche.ecrit && !ouvert} nom={`${touche.mot} : ${x.titre}`} onClick={touche.agir}>{touche.mot}</ToucheTable>}
      </div>
      {x.adversaires.length === 0 ? <p className="ts-petit ts-sol-personne">Personne en face pour l’instant.</p> : (
        <ul className="ts-sol-faces" aria-label="En face">
          {x.adversaires.slice(0, FACES).map((a) => (
            <li key={a.cle}>
              <span className="ts-sol-face"><Camp camp={a.camp} mot={false}><PortraitDe personne={{ nom: a.nom, portrait: a.media }} taille="plein" eteint={x.statut === 'fini'} /></Camp>{a.nombre > 1 && <b>×{a.nombre}</b>}</span>
              <span>{a.nom}</span>
            </li>
          ))}
          {x.adversaires.length > FACES && <li className="ts-sol-reste">et {x.adversaires.length - FACES} autres</li>}
        </ul>
      )}
    </li>
  );
}

/** Every fight of the session, on the ground and between ships: the one under way, those of the scene in play, then the others. */
export function Liste({ combats }: { combats: Combat[] }) {
  const { ouvert, fermee } = useGestesSol();
  const panneau = usePanneauSol();
  // One filled key: the fight one is most likely to want now, none when all of them belong to other scenes.
  const premiere = combats.find((c) => c.statut !== 'fini' && (c.ici || c.statut === 'cours'))?.cle;
  return (
    <div className="ts-sol-defile">
      <Entete dessus="Au sol et en vaisseau" titre="Les combats"><ToucheTable icone={Plus} disabled={!ouvert} onClick={() => panneau({ genre: 'nouveau' })}>Nouveau combat</ToucheTable></Entete>
      {fermee !== null && <p className="ts-petit" role="status">{fermee}</p>}
      {combats.length === 0 ? <p className="ts-vide">Aucun combat n’est préparé pour cette séance.</p> : <ul className="ts-sol-combats">{combats.map((x) => <Carte key={`${x.genre}.${x.cle}`} x={x} premiere={x.cle === premiere} />)}</ul>}
    </div>
  );
}
