import { Play, Search, X } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import type { EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import { BlocTable, ChampTable, PastilleTable, Reglage, ToucheTable } from '../../../table/seance/ui';
import { PortraitDe, useReglerPv } from './commun';
import { PJ, bordDe, chercher, estMontre, etatDe, ficheDe, type Gens, type Personne } from './lecture';
import { useMemoire } from './memoire';
import { useMonde } from './monde';

/** Under this many, the people of a group are drawn wide, name beside the face. */
const LARGES = 4;

/**
 * A player: their face, their armour class over its foot, their hit points to set. Touching the face or the name opens the sheet.
 * Without `onOuvrir`, the card the players themselves read: the same figures, − and + alone, and nothing opens.
 */
function CarteJoueur({ personne: x, onOuvrir }: { personne: Personne; onOuvrir?: () => void }) {
  const monde = useMonde();
  const pv = useReglerPv();
  const etat = etatDe<EtatPj>(monde, PJ, x.cle);
  const ca = etat && ficheDe(etat, monde.ctx)?.ca;
  const bord = bordDe(monde, x.cle);
  const visage = (
    <>
      <PortraitDe personne={x} taille="plein" eteint={x.hors} montre={onOuvrir && estMontre(monde.fil, x.vue)} />
      {typeof ca === 'number' && <span className="ts-ent-ca">CA <b>{ca}</b></span>}
    </>
  );
  return (
    <li className="ts-ent-carte">
      {onOuvrir ? <button type="button" className="ts-ent-visage" aria-label={`Ouvrir la fiche ${deNom(x.nom)}`} onClick={onOuvrir}>{visage}</button> : <span className="ts-ent-visage">{visage}</span>}
      <div>
        {onOuvrir ? <button type="button" className="ts-ent-nom" onClick={onOuvrir}>{x.nom}</button> : <b className="ts-ent-nom">{x.nom}</b>}
        <span className="ts-petit">{x.hors ? 'Hors de combat' : bord?.nom ?? ''}</span>
        {etat && (
          <div className="ts-ent-pv">
            <Reglage famille="sante" saisie={onOuvrir !== undefined} gris nom={`PV ${deNom(x.nom)}`} valeur={etat.jeu.pv_actuels} maximum={etat.derive.pv_max} desactive={!pv.ouvert} onChange={(n) => pv.pj(x.cle, x.nom, etat.jeu.pv_actuels, n)} />
            <small aria-hidden="true">PV</small>
          </div>
        )}
      </div>
    </li>
  );
}

function Tuiles({ gens, onOuvrir }: { gens: Personne[]; onOuvrir: (cle: string) => void }) {
  const { fil } = useMonde();
  return (
    <ul className={`ts-ent-tuiles${gens.length < LARGES ? ' ts-ent-tuiles-larges' : ''}`}>
      {gens.map((x) => (
        <li key={x.cle}>
          <button type="button" className="ts-ent-tuile" onClick={() => onOuvrir(x.cle)}>
            <PortraitDe personne={x} taille="plein" eteint={x.hors} montre={estMontre(fil, x.vue)} />
            <span>{x.nom}{(x.hors || (x.role && x.role !== x.nom)) && <small>{x.hors ? 'Hors de combat' : x.role}</small>}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const compte = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

/** Everyone of the session at a glance: the players, those of the scene in play, the others. A name narrows it, letter by letter. */
export function Galerie({ gens, onOuvrir }: { gens: Gens; onOuvrir: (cle: string) => void }) {
  const { recherche, tenue } = useMemoire();
  const vus = chercher(gens, recherche);
  const autres = gens.ici.length + gens.ailleurs.length;
  const rang = gens.scene ? gens.scene.position + 1 : null;
  const chercherMots = (mots: string) => tenue.changer({ recherche: mots });
  const vide = vus.joueurs.length + vus.ici.length + vus.ailleurs.length === 0;
  return (
    <div className="ts-ent-fiche">
      <div className="ts-ent-outils">
        <ChampTable nom="Chercher un nom" exemple="Chercher un nom" icone={Search} valeur={recherche} onChange={chercherMots}
          outils={recherche !== '' && <ToucheTable forme="icone" variante="fantome" icone={X} nom="Effacer la recherche" onClick={() => chercherMots('')} />} />
        <span>{compte(gens.joueurs.length, 'joueur', 'joueurs')}, {compte(autres, 'personnage de la séance', 'personnages de la séance')}</span>
      </div>
      {vide && recherche.trim() !== '' && (
        <div className="ts-ent-rien"><p>Personne ne s’appelle « {recherche.trim()} ».</p><ToucheTable onClick={() => chercherMots('')}>Tout revoir</ToucheTable></div>
      )}
      {vus.joueurs.length > 0 && <BlocTable famille="ident" titre="Les joueurs"><ul className="ts-ent-cartes">{vus.joueurs.map((x) => <CarteJoueur key={x.cle} personne={x} onOuvrir={() => onOuvrir(x.cle)} />)}</ul></BlocTable>}
      {vus.ici.length > 0 && <BlocTable famille="ident" titre={`Scène ${rang} · ${gens.scene!.titre}`} outils={<PastilleTable sens="accent" icone={Play}>En cours</PastilleTable>}><Tuiles gens={vus.ici} onOuvrir={onOuvrir} /></BlocTable>}
      {vus.ailleurs.length > 0 && <BlocTable famille="ident" titre="Ailleurs dans la séance"><Tuiles gens={vus.ailleurs} onOuvrir={onOuvrir} /></BlocTable>}
    </div>
  );
}

/**
 * The gallery while the tablet is turned to the players: their characters, each with their armour class and their hit points, which
 * they set. Nobody else, no sheet, no note. The players' SCREEN is another view, which never has a hit point.
 */
export function GalerieMontrable({ gens }: { gens: Gens }) {
  return (
    <div className="ts-ent-fiche">
      <BlocTable famille="ident" titre="Les joueurs">
        <ul className="ts-ent-cartes">{gens.joueurs.map((x) => <CarteJoueur key={x.cle} personne={x} />)}</ul>
      </BlocTable>
    </div>
  );
}
