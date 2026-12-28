// The panels of the list of the fights: a new one, and what else can be done with one that was opened, on the ground or between ships.
import { RotateCcw, Ship, Swords, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { ChampTable, Coche, PanneauTable, ToucheTable } from '../../../table/seance/ui';
import { useMonde } from '../entites/monde';
import { usePanneauSol } from './crochets';
import { surSocle, useGestesSol } from './gestes';
import { espaceDe, nomDe, type Combat } from './lecture';
import { aRemettre, improviserCombat } from './liste-combats';
import { useMemoire, type PanneauListe } from './memoire';
import { useProfils } from './profils';

const GENRES = [
  { genre: 'sol', nom: 'Au sol', dit: 'les personnages y sont déjà', icone: Swords },
  { genre: 'espace', nom: 'En vaisseau', dit: 'tu choisis qui vole', icone: Ship },
] as const;

/** A fight nobody prepared: its kind and a name. Who is in it is chosen next, on its own screen. */
export function PanneauNouveau({ onFermer }: { onFermer: () => void }) {
  const monde = useMonde();
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const [genre, setGenre] = useState<Combat['genre']>('sol');
  const [titre, setTitre] = useState('');
  const creer = async () => {
    const { episode, commande } = improviserCombat(monde, genre, titre.trim());
    onFermer();
    if (await faire(commande)) tenue.changer({ episode, regarde: null, saisie: null });
  };
  return (
    <PanneauTable titre="Nouveau combat" largeur={520} onFermer={onFermer}>
      <form className="ts-sol-panneau" onSubmit={(e) => { e.preventDefault(); if (titre.trim() !== '' && ouvert) void creer(); }}>
        <div className="ts-sol-genres" role="group" aria-label="Quel combat ?">
          {GENRES.map(({ genre: g, nom, dit, icone: Icone }) => (
            <ToucheTable key={g} forme="libre" className="ts-sol-genre" choisie={genre === g} onClick={() => setGenre(g)}><Icone size={32} strokeWidth={1.5} aria-hidden="true" /><b>{nom}</b><small>{dit}</small></ToucheTable>
          ))}
        </div>
        <ChampTable nom="Nom du combat" exemple="Son nom" valeur={titre} onChange={setTitre} maxLength={200} />
        <ToucheTable variante="principal" taille="grande" large disabled={!ouvert || titre.trim() === ''} onClick={(e) => e.currentTarget.form?.requestSubmit()}>Créer le combat</ToucheTable>
      </form>
    </PanneauTable>
  );
}

/** What else can be done with a fight that was opened. */
export function PanneauGerer({ p, onFermer }: { p: Extract<PanneauListe, { genre: 'gerer' }>; onFermer: () => void }) {
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const panneau = usePanneauSol();
  const rouvrir = async () => { onFermer(); if (await faire(surSocle('annuler', { cible: p.cloture! }))) tenue.changer({ episode: p.episode, regarde: null, saisie: null }); };
  return (
    <PanneauTable titre={p.titre} largeur={440} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        {p.cloture !== null ? <ToucheTable large taille="grande" icone={Undo2} disabled={!ouvert} onClick={() => void rouvrir()}>Le rouvrir où il s’est arrêté</ToucheTable>
          : <ToucheTable large taille="grande" icone={RotateCcw} disabled={!ouvert} onClick={() => panneau({ genre: 'remettre', episode: p.episode })}>Le remettre au départ…</ToucheTable>}
      </div>
    </PanneauTable>
  );
}

/** Puts the fight back to its first round: what is ticked goes back, the rest keeps what it lost. */
export function PanneauRemettre({ episode, onFermer }: { episode: string; onFermer: () => void }) {
  const monde = useMonde();
  const { profils } = useProfils();
  const { faire, ouvert } = useGestesSol();
  const offerts = aRemettre(monde, episode, profils);
  const [coches, setCoches] = useState(() => new Set(offerts.filter((x) => x.coche).map((x) => x.espace)));
  const basculer = (espace: string) => setCoches((avant) => { const s = new Set(avant); if (!s.delete(espace)) s.add(espace); return s; });
  const nom = (espace: string) => (espace === espaceDe(episode) ? 'Le combat : les rounds, l’ordre, les tirs' : nomDe(monde, espace.slice('entite:'.length)));
  return (
    <PanneauTable titre="Remettre le combat au départ" sousTitre={monde.fil.episodes[episode]?.titre} largeur={560} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        <p className="ts-petit">Tout ce qui est coché revient comme juste avant le premier round, initiatives comprises. Les joueurs gardent ce qu’ils ont perdu, sauf ce que tu coches.</p>
        <div className="ts-sol-coches">{offerts.map((x) => <Coche key={x.espace} cochee={coches.has(x.espace)} onChange={() => basculer(x.espace)}>{nom(x.espace)}</Coche>)}</div>
        <ToucheTable variante="principal" taille="grande" large icone={RotateCcw} disabled={!ouvert || coches.size === 0} onClick={() => { onFermer(); void faire(surSocle('remettre', { espaces: offerts.map((x) => x.espace).filter((e) => coches.has(e)), repere: 'debut' })); }}>Remettre au départ</ToucheTable>
      </div>
    </PanneauTable>
  );
}
