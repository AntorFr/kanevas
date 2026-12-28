import { Dices, MoveDiagonal } from 'lucide-react';
import { useState } from 'react';

import { degatsExplosive } from '../../../../../../src/outils/swn/seance/sol';
import { useMedia } from '../entites/monde';
import { des } from '../entites/lecture';
import { ChoixCible, De, PanneauTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { VisageDe, nomDuMembre } from './commun';
import type { PropsDuCombat } from './panneau-coup';
import type { Combattant, Membre } from './lecture';

type Choix = 'tout' | 'moitie' | 'rien' | 'sonne';
interface Dedans { cle: string; qui: string; membre: string | null; x: Combattant; nom: string; hors: boolean }
const cleDe = (qui: string, membre: string | null): string => `${qui} ${membre ?? ''}`;
const DIRECTIONS = ['devant', 'devant à droite', 'à droite', 'derrière à droite', 'derrière', 'derrière à gauche', 'à gauche', 'devant à gauche'];
/** What an area can catch: a character, or ONE member of a squad. */
const dedans = (tous: readonly Combattant[]): Dedans[] => tous.flatMap((x): Dedans[] => {
  const un = (m: Membre | null): Dedans => ({ cle: cleDe(x.cle, m?.cle ?? null), qui: x.cle, membre: m?.cle ?? null, x, nom: nomDuMembre(x, m), hors: m === null ? x.hors : m.pv === 0 });
  return x.pj ? [un(null)] : x.membres.filter((m) => m.pv > 0 && !m.fuite).map(un);
});

/**
 * A grenade, or an action that catches several: who is in it, then what each one takes. The app rolls the saves of the opponents; the
 * GM reads them and chooses. Nothing is chosen before them, and nothing is applied before « Appliquer ».
 */
export function PanneauZone({ c, onFermer, nom }: PropsDuCombat & { nom: string }) {
  const media = useMedia();
  const a = c.etat.attentes[nom];
  const zone = a && a.genre !== 'invocation' ? a : null;
  const tous = dedans(c.tous);
  const [choisies, setChoisies] = useState<string[]>(() => zone?.cibles.map((x) => cleDe(x.qui, x.membre)) ?? []);
  const [choix, setChoix] = useState<Record<string, Choix>>({});
  const [etape, setEtape] = useState<'qui' | 'choix'>(zone && zone.cibles.length > 0 ? 'choix' : 'qui');
  if (!zone) return null;
  const sauvegarde = zone.sauvegarde;
  const sonne = zone.formule === null && zone.degats === null;
  const vises = tous.filter((x) => choisies.includes(x.cle));
  const vers = () => { void c.faire(c.sur('grenade_cibles', { attente: nom, cibles: vises.map((x) => ({ qui: x.qui, ...(x.membre === null ? {} : { membre: x.membre }) })) })).then((ok) => { if (ok) setEtape('choix'); }); };
  const sousTitre = [zone.nom, zone.total !== null && `${zone.total} pour lancer`, zone.a_cote && `à côté de ${zone.a_cote.metres} m, ${DIRECTIONS[zone.a_cote.direction - 1]}`].filter(Boolean).join(' · ');
  if (etape === 'qui') {
    return (
      <PanneauTable titre={zone.genre === 'grenade' ? 'Qui est dedans ?' : 'Qui est touché ?'} sousTitre={sousTitre} largeur={900} onFermer={onFermer}>
        <ChoixCible nom="Qui est dedans" choisies={choisies} onChoisir={(cle) => setChoisies((l) => (l.includes(cle) ? l.filter((x) => x !== cle) : [...l, cle]))}
          cibles={tous.map((x) => ({ cle: x.cle, nom: x.nom, src: media(x.x.media), camp: x.x.camp, eteint: x.hors, precision: `CA ${x.x.ca ?? '–'}` }))} />
        <div className="ts-sol-pied">
          {zone.genre === 'grenade' && <ToucheTable icone={MoveDiagonal} choisie={zone.a_cote !== null} disabled={!c.ouvert} onClick={() => void c.faire(c.sur('grenade_cibles', { attente: nom, a_cote: zone.a_cote === null }))}>Tombée à côté</ToucheTable>}
          <ToucheTable disabled={!c.ouvert} onClick={() => { onFermer(); void c.faire(c.sur('grenade', { attente: nom, cibles: [] })); }}>Personne</ToucheTable>
          <ToucheTable variante="principal" taille="grande" disabled={!c.ouvert || vises.length === 0} precision={vises.length === 0 ? 'Choisis au moins une cible' : undefined} onClick={vers}>{sauvegarde === null ? `Continuer (${vises.length})` : `Les sauvegardes (${vises.length})`}</ToucheTable>
        </div>
      </PanneauTable>
    );
  }
  const lignes = zone.cibles.flatMap((x) => { const d = tous.find((y) => y.cle === cleDe(x.qui, x.membre)); return d ? [{ ...x, d }] : []; });
  /** What each choice takes off, armour counted, so that the GM chooses on the figure and not on a word. */
  const optionsDe = (ca: number | null): { valeur: Choix; libelle: string }[] => {
    const pris = zone.degats === null || ca === null ? null : zone.genre === 'grenade' ? degatsExplosive(zone.degats, ca) : { tout: zone.degats, moitie: Math.floor(zone.degats / 2) };
    return options.map((o) => (pris && (o.valeur === 'tout' || o.valeur === 'moitie') ? { ...o, libelle: `${o.libelle} −${pris[o.valeur]}` } : o));
  };
  const options: { valeur: Choix; libelle: string }[] = sonne ? [{ valeur: zone.genre === 'grenade' ? 'sonne' : 'tout', libelle: zone.etats[0]?.nom ?? 'Touché' }, { valeur: 'rien', libelle: 'Rien' }]
    : [{ valeur: 'tout', libelle: 'Tout' }, { valeur: 'moitie', libelle: 'Moitié' }, { valeur: 'rien', libelle: 'Rien' }];
  const manque = lignes.filter((x) => choix[x.d.cle] === undefined).length;
  const appliquer = () => {
    onFermer();
    void c.faire(c.sur('grenade', { attente: nom, cibles: lignes.map((x) => ({ qui: x.qui, ...(x.membre === null ? {} : { membre: x.membre }), choix: choix[x.d.cle] })) }));
  };
  return (
    <PanneauTable titre="Ce que chacun prend" sousTitre={sousTitre} largeur={900} onFermer={onFermer}>
      {!sonne && (
        <div className="ts-sol-ligne ts-sol-zone-degats"><span><b>Dégâts</b><small>{zone.formule === null ? '' : des(zone.formule)}</small></span>
          <Reglage saisie nom="Dégâts de la zone" valeur={zone.degats ?? 0} maximum={999} desactive={!c.ouvert} onChange={(n) => void c.pas(c.sur('grenade_cibles', { attente: nom, degats: n }))} />
        </div>
      )}
      <ul className="ts-sol-zone">
        {lignes.map((x) => (
          <li key={x.d.cle}>
            <span className="ts-sol-tete"><VisageDe de={x.d.x} /></span>
            <span className="ts-sol-nom"><b>{x.d.nom}</b><small>{x.seuil === null ? '' : x.d.x.pj && x.jet === null ? `à lancer à la table : 1d20 ≥ ${x.seuil}` : `1d20 ≥ ${x.seuil}`}</small></span>
            <span className="ts-sol-zone-jet ts-fam-attr">{x.jet !== null && <De faces={20} valeur={x.jet} taille={44} nom={`Sauvegarde : ${x.jet}`} />}</span>
            <SegmentsTable nom={`Ce que prend ${x.d.nom}`} options={optionsDe(x.d.x.ca)} valeur={choix[x.d.cle] ?? ('' as Choix)} disabled={!c.ouvert} onChange={(v) => setChoix((avant) => ({ ...avant, [x.d.cle]: v }))} />
          </li>
        ))}
      </ul>
      <div className="ts-sol-pied">
        <ToucheTable icone={Dices} onClick={() => { setChoisies(zone.cibles.map((x) => cleDe(x.qui, x.membre))); setEtape('qui'); }}>Changer qui est dedans</ToucheTable>
        <ToucheTable variante="principal" taille="grande" disabled={!c.ouvert || manque > 0} precision={manque > 0 ? `Encore ${manque} à choisir` : undefined} onClick={appliquer}>Appliquer</ToucheTable>
      </div>
    </PanneauTable>
  );
}
