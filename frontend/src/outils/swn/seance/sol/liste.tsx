import { Plus, RotateCcw, Swords } from 'lucide-react';

import { useMonde, useMedia } from '../entites/monde';
import { useJournal } from '../../../table/seance/journal/crochets';
import { BlocTable, Camp, PastilleTable, Portrait, ToucheTable } from '../../../table/seance/ui';
import { Entete } from './commun';
import { usePanneauSol } from './crochets';
import { surSocle, useGestesSol } from './gestes';
import { ligneDeCloture, ouvrirRencontre, type Combat } from './lecture';
import { useMemoire } from './memoire';

const STATUTS: Record<Combat['statut'], string> = { prepare: 'Prêt', preparation: 'En préparation', cours: 'En cours', fini: 'Fini' };

/** One fight: who is in front, where it stands, and the key that opens it. */
function Carte({ x, premiere }: { x: Combat; premiere: boolean }) {
  const monde = useMonde();
  const media = useMedia();
  const { journal } = useJournal();
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const panneau = usePanneauSol();
  const variante = premiere ? 'principal' : 'neutre';
  const montrer = (episode: string) => tenue.changer({ episode, regarde: null, saisie: null });
  const jouer = async () => {
    const { episode, commande } = ouvrirRencontre(monde, x.element!);
    if (await faire(commande)) montrer(episode);
  };
  const cloture = x.statut === 'fini' ? ligneDeCloture(journal, x.episode!) : null;
  const total = x.adversaires.reduce((n, a) => n + a.nombre, 0);
  return (
    <li className={`ts-sol-combat${x.statut === 'cours' ? ' ts-sol-en-cours' : ''}`}>
      <div className="ts-sol-combat-mots">
        <span className="ts-petit"><Swords size={16} strokeWidth={1.75} aria-hidden="true" />Au sol{x.scene && ` · Scène ${x.scene.rang}`}</span>
        <h2>{x.titre}</h2>
        <p><PastilleTable sens={x.statut === 'cours' ? 'accent' : 'neutre'}>{STATUTS[x.statut]}{x.statut === 'cours' && `, round ${x.round}`}</PastilleTable><span>{total === 0 ? 'Personne en face pour l’instant' : `${total} adversaire${total > 1 ? 's' : ''}`}</span></p>
      </div>
      <ul className="ts-sol-faces" aria-label="Adversaires">
        {x.adversaires.slice(0, 6).map((a) => (
          <li key={a.cle}><Camp camp={a.camp} mot={false}><Portrait nom={a.nom} src={media(a.media)} taille={64} eteint={x.statut === 'fini'} /></Camp><span>{a.nom}{a.nombre > 1 && <b> ×{a.nombre}</b>}</span></li>
        ))}
        {x.adversaires.length > 6 && <li className="ts-sol-reste">et {x.adversaires.length - 6} autres</li>}
      </ul>
      <div className="ts-sol-combat-touches">
        {x.statut === 'prepare' && <ToucheTable variante={variante} taille="grande" disabled={!ouvert} nom={`Préparer : ${x.titre}`} onClick={() => void jouer()}>Préparer</ToucheTable>}
        {(x.statut === 'preparation' || x.statut === 'cours') && <ToucheTable variante={variante} taille="grande" nom={`Reprendre : ${x.titre}`} onClick={() => montrer(x.episode!)}>Reprendre</ToucheTable>}
        {x.statut === 'cours' && <ToucheTable icone={RotateCcw} marge="serree" disabled={!ouvert} nom={`Remettre au départ : ${x.titre}`} onClick={() => panneau({ genre: 'remettre', episode: x.episode! })}>Remettre au départ</ToucheTable>}
        {x.statut === 'fini' && x.element !== null && <ToucheTable variante={variante} taille="grande" disabled={!ouvert} nom={`Rejouer : ${x.titre}`} onClick={() => void jouer()}>Rejouer</ToucheTable>}
        {x.statut === 'fini' && cloture && <ToucheTable marge="serree" disabled={!ouvert} nom={`Rouvrir où il s’est arrêté : ${x.titre}`} onClick={() => void faire(surSocle('annuler', { cible: cloture.entree.id })).then((ok) => { if (ok) montrer(x.episode!); })}>Le rouvrir</ToucheTable>}
      </div>
    </li>
  );
}

/** Every fight on the ground of the session; the one under way, then those of the scene in play, at the top. */
export function Liste({ combats }: { combats: Combat[] }) {
  const { fil } = useMonde();
  const { ouvert, fermee } = useGestesSol();
  const panneau = usePanneauSol();
  const ici = combats.filter((c) => c.ici || c.statut === 'cours');
  const ailleurs = combats.filter((c) => !ici.includes(c));
  return (
    <div className="ts-sol-defile">
      <Entete dessus="Au sol" titre="Les combats"><ToucheTable icone={Plus} variante={combats.length === 0 ? 'principal' : 'neutre'} disabled={!ouvert} onClick={() => panneau({ genre: 'nouveau' })}>Nouveau combat</ToucheTable></Entete>
      {fermee !== null && <p className="ts-petit" role="status">{fermee}</p>}
      {([[fil.scene === null ? 'En cours' : 'Dans la scène en cours', ici], ['Dans les autres scènes', ailleurs]] as const).map(([titre, liste]) => (liste.length > 0 || titre === 'Dans la scène en cours') && (
        <BlocTable key={titre} famille="combat" titre={titre} nu>
          {liste.length === 0 ? <p className="ts-vide">Aucun combat au sol n’est prévu dans cette scène.</p> : <ul className="ts-sol-combats">{liste.map((x) => <Carte key={x.cle} x={x} premiere={x === combats[0]} />)}</ul>}
        </BlocTable>
      ))}
      {combats.length === 0 && fil.scene === null && <p className="ts-vide">Aucun combat au sol dans cette séance.</p>}
    </div>
  );
}
