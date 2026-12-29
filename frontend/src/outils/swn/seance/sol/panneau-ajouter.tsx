import { Plus, Search } from 'lucide-react';
import { useState } from 'react';

import { MODULE_PNJ, type Camp } from '../../../../../../src/outils/swn/seance/pnj';
import { ChampTable, ChoixVisibilite, PanneauTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import type { VueParticipant } from '../../../../../../src/outils/table/seance/entree';
import { PJ } from '../entites/lecture';
import { VisageDe } from './commun';
import { cleDeLigne, combattantDe, nomDeLigne } from './lecture';
import type { PropsDuCombat } from './panneau-coup';
import { useProfils } from './profils';

type Source = 'seance' | 'profils';
const plat = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Who comes in: those the preparation kept for later, the people of the session who are not there, or a group made of a profile. */
export function PanneauAjouter({ c, onFermer }: PropsDuCombat) {
  const { profils, etat: lecture } = useProfils();
  const { monde, l, etat } = c;
  const [cherche, setCherche] = useState('');
  const [nombre, setNombre] = useState(1);
  const [camp, setCamp] = useState<Camp>('ennemi');
  const [vue, setVue] = useState<VueParticipant>('cache');
  const absents = Object.entries(monde.fil.participants).filter(([cle, p]) => !p.retire && (p.genre === PJ || p.genre === MODULE_PNJ) && !etat.lignes[cle]?.present && (p.episode === null || p.episode === c.episode))
    .map(([cle]) => combattantDe(monde, l, etat, cle));
  const renforts = Object.entries(etat.renforts);
  const [source, setSource] = useState<Source>(absents.length + renforts.length > 0 ? 'seance' : 'profils');
  const offerts = Object.entries(profils).filter(([, p]) => plat(p.nom).includes(plat(cherche.trim()))).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr'));
  const entrer = (...commandes: Parameters<typeof c.faire>) => { onFermer(); void c.faire(...commandes); };
  return (
    <PanneauTable titre="Faire entrer" sousTitre={etat.phase === 'cours' ? 'Son initiative se lance en entrant : 1d8.' : 'Avant le début du combat.'} largeur={680} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        <SegmentsTable large nom="D’où" valeur={source} onChange={setSource} options={[{ valeur: 'seance', libelle: 'De la séance' }, { valeur: 'profils', libelle: 'Un profil' }]} />
        {source === 'seance' ? (
          <ul className="ts-sol-offerts">
            {renforts.map(([cle, r]) => {
              const { entre_au_round: round, ...ligne } = r;
              const nom = nomDeLigne(r, c.profils);
              return <li key={`renfort ${cle}`}><span className="ts-sol-nom"><b>{nom}{(r.nombre ?? 1) > 1 && ` ×${r.nombre}`}</b><small>prévu au round {round}</small></span><ToucheTable marge="serree" icone={Plus} disabled={!c.ouvert} nom={`Faire entrer : ${nom}`} onClick={() => entrer(c.sur('composer', { ajouter: [ligne] }))}>Ajouter</ToucheTable></li>;
            })}
            {absents.map((x) => (
              <li key={x.cle}><span className="ts-sol-tete"><VisageDe de={x} /></span><span className="ts-sol-nom"><b>{x.nom}</b><small>{x.pj ? 'personnage' : `CA ${x.ca ?? '–'}, ${x.pv} PV`}</small></span>
                <ToucheTable marge="serree" icone={Plus} disabled={!c.ouvert} nom={`Faire entrer : ${x.nom}`} onClick={() => entrer(c.sur('presence', { qui: x.cle, present: true }))}>Ajouter</ToucheTable></li>
            ))}
            {renforts.length + absents.length === 0 && <li className="ts-vide">Tout le monde est déjà là.</li>}
          </ul>
        ) : (
          <>
            <div className="ts-sol-reglages-deux">
              <SegmentsTable nom="Camp" valeur={camp} onChange={setCamp} options={[{ valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'neutre', libelle: 'Neutre' }]} />
              <Reglage nom="Combien" valeur={nombre} minimum={1} maximum={30} onChange={setNombre} />
              <ChoixVisibilite vue={vue} onChange={setVue} />
            </div>
            <ChampTable nom="Chercher un profil" exemple="Chercher un profil" icone={Search} valeur={cherche} onChange={setCherche} />
            <ul className="ts-sol-offerts">
              {offerts.map(([cle, p]) => (
                <li key={cle}><span className="ts-sol-nom"><b>{p.nom}</b>{p.resume && <small>{p.resume}</small>}</span>
                  <ToucheTable marge="serree" icone={Plus} disabled={!c.ouvert} nom={`Faire entrer : ${p.nom}${nombre > 1 ? `, ${nombre}` : ''}`} onClick={() => entrer(c.sur('composer', { ajouter: [{ cle: cleDeLigne(cle), profil: cle, camp, vue, ...(nombre > 1 ? { nombre } : {}) }] }))}>Ajouter{nombre > 1 && ` ×${nombre}`}</ToucheTable></li>
              ))}
              {offerts.length === 0 && <li className="ts-vide">{lecture === 'lecture' ? 'Lecture des profils…' : lecture === 'absent' ? 'Les profils ne se lisent pas ici.' : 'Aucun profil de ce nom.'}</li>}
            </ul>
          </>
        )}
      </div>
    </PanneauTable>
  );
}
