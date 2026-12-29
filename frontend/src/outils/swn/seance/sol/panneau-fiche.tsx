import { Plus, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { pnjEnCombat } from '../../../../../../src/outils/swn/seance/sol';
import { debout, profilEnJeu } from '../../../../../../src/outils/swn/seance/pnj';
import { surEntite } from '../entites/gestes';
import { ChampTable, PanneauTable, Reglage, ToucheTable } from '../../../table/seance/ui';
import { actionsDe, armesAuCatalogue, cleLibre, degatsEcrits } from './lecture';
import type { PropsDuCombat } from './panneau-coup';

const FACES = [2, 3, 4, 6, 8, 10, 12, 20] as const;
type Champ = 'ca' | 'dv' | 'toucher' | 'bonus_degats' | 'moral' | 'competence';

/**
 * The figures of someone the GM plays, as they are IN PLAY: what one changes, gives or takes here lasts the session, for the whole
 * squad, and « Comme au départ » puts it all back. The prepared profile is never written.
 */
export function PanneauFiche({ c, onFermer, qui }: PropsDuCombat & { qui: string }) {
  const e = pnjEnCombat(c.l, qui);
  const [ecrit, setEcrit] = useState({ nom: '', nombre: 1, faces: 6 as (typeof FACES)[number], bonus: 0, toucher: null as number | null, fois: 1 });
  const [objet, setObjet] = useState('');
  if (!e) return null;
  const p = profilEnJeu(e);
  const armes = actionsDe(e, { round: c.etat.round, episode: c.episode, scene: c.monde.fil.scene }).filter((a) => a.attaque);
  const toucher = ecrit.toucher ?? p.attaque;
  const degats = degatsEcrits(ecrit);
  const prises = Object.keys({ ...e.profil.actions, ...e.armes });
  const regler = (champ: Champ) => (n: number) => void c.pas(surEntite('swn/pnj', 'regler', qui, { [champ]: n }));
  const chiffre = (champ: Champ, nom: string, valeur: number, minimum: number, maximum: number) => (
    <div className="ts-sol-reglages-deux"><b>{nom}</b><Reglage nom={`${nom} ${deNom(e.nom)}`} valeur={valeur} minimum={minimum} maximum={maximum} desactive={!c.ouvert} onChange={regler(champ)} /></div>
  );
  const pose = (champ: 'nombre' | 'bonus' | 'fois', nom: string, minimum: number, maximum: number) => (
    <div className="ts-sol-reglages-deux"><b>{nom}</b><Reglage nom={nom} valeur={ecrit[champ]} minimum={minimum} maximum={maximum} onChange={(n) => setEcrit((x) => ({ ...x, [champ]: n }))} /></div>
  );
  const donner = async () => {
    const nom = ecrit.nom.trim();
    if (await c.faire(surEntite('swn/pnj', 'arme', qui, { cle: cleLibre(nom, prises), arme: { nom, degats, toucher, ...(ecrit.fois > 1 ? { fois: ecrit.fois } : {}) } }))) setEcrit((x) => ({ ...x, nom: '' }));
  };
  const porter = async () => {
    const nom = objet.trim();
    if (await c.faire(surEntite('swn/pnj', 'objet', qui, { cle: cleLibre(nom, Object.keys(e.objets)), objet: { nom, qte: 1 } }))) setObjet('');
  };
  return (
    <PanneauTable titre={e.nom} sousTitre={Object.keys(e.membres).length > 1 ? 'Ses chiffres en jeu, pour toute l’escouade' : 'Ses chiffres en jeu'} largeur={960} onFermer={onFermer}>
      <div className="ts-sol-fiche">
        <div className="ts-sol-panneau">
          {chiffre('ca', 'CA', p.ca, 0, 30)}
          {chiffre('dv', 'DV', p.dv, 1, 30)}
          {chiffre('toucher', 'Bonus pour toucher', p.attaque, -5, 30)}
          {chiffre('bonus_degats', 'Bonus aux dégâts', p.bonus_degats, 0, 20)}
          {p.moral !== null && chiffre('moral', 'Moral', p.moral, 2, 12)}
          {p.moral !== null && <ToucheTable jet="attr" large precision={`2d6 ≤ ${p.moral}`} disabled={!c.ouvert || debout(e).length === 0} onClick={() => void c.faire(c.sur('test', { qui, genre: 'moral' }))}>Moral</ToucheTable>}
          {p.competence !== null && chiffre('competence', 'Compétence', p.competence, 0, 6)}
          <div className="ts-sol-champ"><b>Ses armes</b>
            <ul className="ts-sol-offerts">
              {armes.map((a) => (
                <li key={a.cle}><span className="ts-sol-nom"><b>{a.nom}</b><small>{a.toucher} pour toucher, {a.degats}</small></span>
                  <ToucheTable forme="icone" variante="fantome" icone={X} nom={`Retirer : ${a.nom}`} disabled={!c.ouvert} onClick={() => void c.faire(surEntite('swn/pnj', 'arme', qui, { cle: a.cle, arme: null }))} /></li>
              ))}
              {armes.length === 0 && <li className="ts-vide">Aucune arme.</li>}
            </ul>
          </div>
          <div className="ts-sol-champ"><b>Ce qu’il porte</b>
            <ul className="ts-sol-offerts">
              {Object.entries(e.objets).map(([cle, o]) => (
                <li key={cle}><span className="ts-sol-nom"><b>{o.nom}</b>{o.qte > 1 && <small>× {o.qte}</small>}</span>
                  <ToucheTable forme="icone" variante="fantome" icone={X} nom={`Retirer : ${o.nom}`} disabled={!c.ouvert} onClick={() => void c.faire(surEntite('swn/pnj', 'objet', qui, { cle, objet: null }))} /></li>
              ))}
              {Object.keys(e.objets).length === 0 && <li className="ts-vide">Rien de noté.</li>}
            </ul>
            <form className="ts-sol-ecrire" onSubmit={(ev) => { ev.preventDefault(); if (objet.trim() !== '' && c.ouvert) void porter(); }}>
              <ChampTable nom="Un objet qu’il porte" exemple="Un objet" valeur={objet} onChange={setObjet} maxLength={120} />
              <ToucheTable marge="serree" disabled={!c.ouvert || objet.trim() === ''} onClick={(ev) => ev.currentTarget.form?.requestSubmit()}>Ajouter</ToucheTable>
            </form>
          </div>
        </div>
        <div className="ts-sol-panneau">
          <form className="ts-sol-panneau" onSubmit={(ev) => { ev.preventDefault(); if (ecrit.nom.trim() !== '' && c.ouvert) void donner(); }}>
            <div className="ts-sol-champ"><b>Écrire une arme</b><ChampTable nom="Nom de l’arme" exemple="Son nom" valeur={ecrit.nom} onChange={(nom) => setEcrit((x) => ({ ...x, nom }))} maxLength={80} /></div>
            <div className="ts-sol-reglages-deux"><b>Dégâts</b><strong className="ts-sol-formule">{degats}</strong></div>
            {pose('nombre', 'Combien de dés', 1, 99)}
            <div className="ts-sol-des" role="group" aria-label="Quel dé">{FACES.map((faces) => <ToucheTable key={faces} marge="etroite" choisie={ecrit.faces === faces} onClick={() => setEcrit((x) => ({ ...x, faces }))}>d{faces}</ToucheTable>)}</div>
            {pose('bonus', 'Bonus aux dégâts de l’arme', -20, 20)}
            <div className="ts-sol-reglages-deux"><b>Toucher</b><Reglage nom="Toucher de l’arme" valeur={toucher} minimum={-5} maximum={30} onChange={(n) => setEcrit((x) => ({ ...x, toucher: n }))} /></div>
            {pose('fois', 'Attaques par round', 1, 9)}
            <ToucheTable variante="principal" taille="grande" large disabled={!c.ouvert || ecrit.nom.trim() === ''} precision={ecrit.nom.trim() === '' ? 'Donne-lui un nom' : undefined} onClick={(ev) => ev.currentTarget.form?.requestSubmit()}>Lui donner</ToucheTable>
          </form>
          <Catalogue c={c} qui={qui} prises={prises} />
          <ToucheTable large icone={RotateCcw} precision="sauf ses PV" disabled={!c.ouvert} onClick={() => void c.faire(surEntite('swn/pnj', 'comme_au_depart', qui, {}))}>Comme au départ</ToucheTable>
        </div>
      </div>
    </PanneauTable>
  );
}

/** The weapons of the catalogue of the session, one touch each. */
function Catalogue({ c, qui, prises }: { c: PropsDuCombat['c']; qui: string; prises: readonly string[] }) {
  const armes = armesAuCatalogue(c.monde);
  if (armes.length === 0) return null;
  return (
    <div className="ts-sol-champ"><b>Lui donner une arme du catalogue</b>
      <ul className="ts-sol-offerts ts-sol-offerts-bas">{armes.map((a) => (
        <li key={a.cle}><span className="ts-sol-nom"><b>{a.nom}</b><small>{a.degats}</small></span>
          <ToucheTable marge="serree" icone={Plus} nom={`Lui donner : ${a.nom}`} disabled={!c.ouvert} onClick={() => void c.faire(surEntite('swn/pnj', 'arme', qui, { cle: cleLibre(a.nom, prises), arme: { nom: a.nom, degats: a.degats, arme: a.cle } }))}>Donner</ToucheTable></li>
      ))}</ul>
    </div>
  );
}
