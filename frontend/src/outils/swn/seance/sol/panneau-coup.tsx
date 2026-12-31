import { Dices, Footprints } from 'lucide-react';
import { useState } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { pnjEnCombat } from '../../../../../../src/outils/swn/seance/sol';
import { useMedia } from '../entites/monde';
import { surEntite } from '../entites/gestes';
import { des } from '../entites/lecture';
import { ChoixCible, ClavierNombre, PanneauTable, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { TestsDe } from './carte';
import { PvDe, VisageDe, nomDuMembre } from './commun';
import type { CombatOuvert } from './crochets';
import { ciblesDe } from './lecture';

export interface PropsDuCombat { c: CombatOuvert; onFermer: () => void }

/**
 * Whom a shot hits, and for how much, in either order: the second of the two applies it. The app shows the armour of each one and
 * never says who is hit. `remplace`: this answer takes the place of the one already given.
 */
export function PanneauCibles({ c, onFermer, nom, remplace }: PropsDuCombat & { nom: string; remplace?: string | undefined }) {
  const media = useMedia();
  const [cible, setCible] = useState<string | null>(null);
  const [dit, setDit] = useState<number | null>(null);
  const t = c.etat.tirs[nom];
  if (!t) return null;
  const montant = dit ?? t.degats;
  const plus = remplace === undefined ? {} : { remplace };
  const regler = (qui: string, degats: number | null) => { onFermer(); void c.faire(c.sur('regler', { tir: nom, sur: { qui }, ...(degats === null ? {} : { degats }) }, plus)); };
  const tireur = c.tous.find((x) => x.cle === t.de);
  const choisir = (qui: string) => { if (montant === null) setCible(qui === cible ? null : qui); else regler(qui, dit); };
  const dire = (n: number) => { if (cible === null) setDit(n === dit ? null : n); else regler(cible, n); };
  const lancer = () => {
    const jet = c.sur('tir_completer', { tir: nom, degats: 'lancer' });
    if (cible === null) return void c.faire(jet);
    onFermer();
    void c.faire(jet, c.sur('regler', { tir: nom, sur: { qui: cible } }, plus));
  };
  const nomCible = c.tous.find((x) => x.cle === cible)?.nom;
  return (
    <PanneauTable titre={remplace === undefined ? 'Qui est touché ?' : 'Changer qui est touché'} largeur={900} onFermer={onFermer}
      sousTitre={[tireur && nomDuMembre(tireur, tireur.membres.find((m) => m.cle === t.membre) ?? null), t.nom, t.toucher !== null && `${t.toucher} pour toucher`, t.naturel === 20 && '20 naturel'].filter(Boolean).join(' · ')}>
      <ChoixCible choisies={cible === null ? undefined : [cible]} onChoisir={choisir} onRate={() => { onFermer(); void c.faire(c.sur('regler', { tir: nom, rate: true }, plus)); }}
        cibles={ciblesDe(c.tous, t.de).map((x) => ({ cle: x.cle, nom: x.nom, src: media(x.media), camp: x.camp, eteint: x.hors, precision: <>CA {x.ca ?? '–'} · {x.effectif > 1 ? `${x.debout} sur ${x.effectif}` : `${x.pv} PV`}</> }))} />
      <section className="ts-sol-degats" aria-label="Dégâts">
        <div>
          <b>Dégâts</b>
          <span className="ts-petit">{montant === null ? (cible === null ? 'Touche une cible et un nombre, dans l’ordre que tu veux.' : `${nomCible} : combien ?`) : <><strong>{montant}</strong>{dit === null && t.formule !== null && ` · ${des(t.formule)}`} : touche la cible, ou un autre nombre.</>}</span>
          {t.degats === null && t.formule !== null && <ToucheTable jet="combat" icone={Dices} disabled={!c.ouvert} onClick={lancer}>Lancer {des(t.formule)}</ToucheTable>}
        </div>
        <ClavierNombre nom="Dégâts" colonnes={10} hauteur={48} choisi={montant} dit={(n) => `${n} dégâts`} autre={999} disabled={!c.ouvert} onChoisir={dire} />
      </section>
    </PanneauTable>
  );
}

/** The hit points of someone, set by hand: taken, given back, and whoever runs. Each touch applies at once and closes. */
export function PanneauPv({ c, onFermer, qui, membre }: PropsDuCombat & { qui: string; membre?: string | undefined }) {
  const [sens, setSens] = useState<'degats' | 'soins'>('degats');
  const [choisi, setChoisi] = useState(membre);
  const x = c.tous.find((y) => y.cle === qui);
  if (!x) return null;
  const e = x.pj ? undefined : pnjEnCombat(c.l, qui);
  const m = x.membres.find((y) => y.cle === choisi) ?? x.membres.find((y) => y.pv > 0 && !y.fuite) ?? x.membres[0] ?? null;
  const pv = m?.pv ?? x.pv;
  const nom = nomDuMembre(x, m);
  const appliquer = (n: number) => {
    const delta = sens === 'degats' ? -n : n;
    onFermer();
    void c.faire(m === null ? surEntite('swn/pj', 'pv', qui, { delta }) : surEntite('swn/pnj', 'pv', qui, { membre: m.cle, delta }));
  };
  return (
    <PanneauTable titre={x.nom} sousTitre="Points de vie" largeur={440} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        {x.effectif > 1 && (
          <div className="ts-sol-choix" role="group" aria-label="Quel membre">
            {x.membres.map((y) => <ToucheTable key={y.cle} marge="etroite" choisie={y === m} precision={y.pv === 0 ? 'à terre' : y.fuite ? 'en fuite' : `${y.pv} PV`} onClick={() => setChoisi(y.cle)}>n° {y.numero}</ToucheTable>)}
          </div>
        )}
        <div className="ts-sol-pv-grand"><VisageDe de={x} taille={56} /><strong className={pv === 0 ? 'ts-sol-zero' : undefined}>{pv}</strong><span className="ts-petit">sur {x.pvMax}{x.effectif > 1 && `, n° ${m?.numero}`}</span></div>
        <SegmentsTable large nom={`Points de vie ${deNom(nom)}`} valeur={sens} onChange={setSens} options={[{ valeur: 'degats', libelle: 'Dégâts' }, { valeur: 'soins', libelle: 'Soins' }]} />
        <ClavierNombre nom={sens === 'degats' ? 'Dégâts' : 'Soins'} colonnes={5} hauteur={48} dit={(n) => `${n} ${sens === 'degats' ? 'de dégâts' : 'de soins'}`} autre={999} disabled={!c.ouvert} onChoisir={appliquer} />
        {m && (m.pv > 0 || m.fuite) && <ToucheTable large icone={Footprints} disabled={!c.ouvert} onClick={() => { onFermer(); void c.faire(surEntite('swn/pnj', 'fuite', qui, { membre: m.cle, en_fuite: !m.fuite })); }}>{m.fuite ? `${x.effectif > 1 ? `Le n° ${m.numero}` : x.nom} revient` : x.effectif > 1 ? `Le n° ${m.numero} s’enfuit` : 'S’enfuit'}</ToucheTable>}
        {e && x.debout > 0 && <TestsDe c={c} x={x} {...(x.effectif > 1 && m && m.pv > 0 && !m.fuite ? { membre: m.cle } : {})} />}
      </div>
    </PanneauTable>
  );
}
