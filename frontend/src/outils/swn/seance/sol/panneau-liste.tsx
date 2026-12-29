// The panels of the list of the fights: a new one, and what else can be done with one that was opened, on the ground or between ships.
import { PencilLine, RotateCcw, Ship, Swords, Undo2, X } from 'lucide-react';
import { useState } from 'react';

import { commandeFil } from '../../../table/seance/gestes';
import { useJournal } from '../../../table/seance/journal/crochets';
import { ChampTable, Coche, PanneauTable, ToucheTable } from '../../../table/seance/ui';
import { useMonde } from '../entites/monde';
import { usePanneauSol } from './crochets';
import { surSocle, useGestesSol } from './gestes';
import { espaceDe, ligneDeCloture, nomDe, type Combat } from './lecture';
import { aRemettre, combatsRetires, improviserCombat, tousLesCombats } from './liste-combats';
import { useMemoire, type PanneauListe } from './memoire';
import { useProfils } from './profils';

const GENRES = [
  { genre: 'sol', nom: 'Au sol', dit: 'les personnages y sont déjà', icone: Swords },
  { genre: 'espace', nom: 'En vaisseau', dit: 'tu choisis qui vole', icone: Ship },
] as const;

/** A fight nobody prepared: its kind and a name. Who is in it is chosen next, on its own screen. Those taken out of the list come back from here. */
export function PanneauNouveau({ onFermer }: { onFermer: () => void }) {
  const monde = useMonde();
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const [genre, setGenre] = useState<Combat['genre']>('sol');
  const [titre, setTitre] = useState('');
  const { profils } = useProfils();
  const retires = combatsRetires(monde, profils);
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
      {retires.length > 0 && (
        <section className="ts-sol-panneau ts-sol-retires" aria-label="Retirés de la liste">
          <h3>Retirés de la liste</h3>
          {retires.map((x) => <ToucheTable key={x.cle} large icone={Undo2} disabled={!ouvert} onClick={() => { onFermer(); void faire(commandeFil('episode_retirer', { cle: x.cle, retire: false })); }}>Remettre « {x.titre} »</ToucheTable>)}
        </section>
      )}
    </PanneauTable>
  );
}

/** What else can be done with a fight of the list: its name, its way back to the start or to where it stopped, out of the list. */
export function PanneauGerer({ p, onFermer }: { p: Extract<PanneauListe, { genre: 'gerer' }>; onFermer: () => void }) {
  const monde = useMonde();
  const { profils } = useProfils();
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const { journal } = useJournal();
  const panneau = usePanneauSol();
  const x = tousLesCombats(monde, profils).find((c) => c.cle === p.cle);
  const [titre, setTitre] = useState(x?.titre ?? '');
  if (!x) return null;
  const neuf = titre.trim();
  const cloture = x.statut === 'fini' ? ligneDeCloture(journal, x.episode!) : null;
  const rouvrir = async () => { onFermer(); if (await faire(surSocle('annuler', { cible: cloture!.entree.id }))) tenue.changer({ episode: x.episode, regarde: null, saisie: null }); };
  const renommable = ouvert && neuf !== '' && neuf !== x.titre;
  return (
    <PanneauTable titre="Ce combat" sousTitre={x.titre} largeur={440} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        <form className="ts-sol-panneau" onSubmit={(e) => { e.preventDefault(); if (renommable) { onFermer(); void faire(commandeFil('episode_renommer', { cle: x.cle, titre: neuf })); } }}>
          <ChampTable nom="Nom du combat" exemple="Son nom" valeur={titre} onChange={setTitre} maxLength={200} />
          <ToucheTable large taille="grande" icone={PencilLine} disabled={!renommable} onClick={(e) => e.currentTarget.form?.requestSubmit()}>Renommer</ToucheTable>
        </form>
        {cloture !== null && <ToucheTable large taille="grande" icone={Undo2} disabled={!ouvert} onClick={() => void rouvrir()}>Le rouvrir où il s’est arrêté</ToucheTable>}
        {x.statut === 'cours' && <ToucheTable large taille="grande" icone={RotateCcw} disabled={!ouvert} onClick={() => panneau({ genre: 'remettre', episode: x.episode! })}>Le remettre au départ…</ToucheTable>}
        <ToucheTable large taille="grande" icone={X} disabled={!ouvert} onClick={() => { onFermer(); void faire(commandeFil('episode_retirer', { cle: x.cle, retire: true })); }}>Retirer de la liste</ToucheTable>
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
