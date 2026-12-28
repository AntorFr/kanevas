import { Dices, Flag, HandMetal, LogOut, RotateCcw, SlidersHorizontal, UserRound } from 'lucide-react';
import { useState } from 'react';

import { espacesARemettre } from '../../../../../../src/outils/swn/seance/sol';
import type { Camp } from '../../../../../../src/outils/swn/seance/pnj';
import { surEntite } from '../entites/gestes';
import { signe } from '../entites/lecture';
import { useMonde } from '../entites/monde';
import { ChampTable, ClavierNombre, Coche, PanneauTable, QuestionTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { EtatsDe } from './commun';
import { usePanneauSol, useVersLaFiche } from './crochets';
import { surSocle, useGestesSol } from './gestes';
import { espaceDe, improviser, nomDe } from './lecture';
import { useMemoire } from './memoire';
import type { PropsDuCombat } from './panneau-coup';

const ETATS = [['sonne', 'Sonné'], ['en_feu', 'En feu'], ['a_couvert', 'À couvert']] as const;

/** Everything one may change about someone of the fight, whatever the app thinks: the GM is never stuck. */
export function PanneauReglages({ c, onFermer, qui }: PropsDuCombat & { qui: string }) {
  const versLaFiche = useVersLaFiche();
  const panneau = usePanneauSol();
  const x = c.tous.find((y) => y.cle === qui);
  if (!x) return null;
  const cours = c.etat.phase === 'cours';
  const faire = (...commandes: Parameters<typeof c.faire>) => void c.faire(...commandes);
  const init = x.init ?? 0;
  return (
    <PanneauTable titre={x.nom} sousTitre={cours ? `Initiative ${init}, ${x.initDite}` : 'Avant le combat'} largeur={520} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        {!x.pj && <SegmentsTable large nom={`Camp de ${x.nom}`} valeur={x.camp as Camp} disabled={!c.ouvert} onChange={(camp) => faire(surEntite('swn/pnj', 'camp', qui, { camp }))}
          options={[{ valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'neutre', libelle: 'Neutre' }]} />}
        <div className="ts-sol-champ"><b>Les joueurs voient</b><SegmentsTable large ton="table" nom={`Ce que les joueurs voient de ${x.nom}`} valeur={x.vue} disabled={!c.ouvert} onChange={(vue) => faire(c.sur('vue', { qui, vue }))}
          options={[{ valeur: 'portrait', libelle: 'Son image' }, { valeur: 'silhouette', libelle: 'Une silhouette' }, { valeur: 'cache', libelle: 'Rien' }]} /></div>
        {(cours || x.pj) && (
          <div className="ts-sol-champ"><b>Initiative</b>
            <div className="ts-sol-reglages-deux">
              <Reglage nom={`Initiative de ${x.nom}`} valeur={init} minimum={1} maximum={99} desactive={!c.ouvert} onChange={(n) => void c.pas(c.sur('initiative', { qui, plus: n > init ? 1 : -1 }))} />
              <ToucheTable jet="comp" marge="serree" icone={Dices} disabled={!c.ouvert} onClick={() => faire(c.sur('initiative', { qui, lancer: true }))}>Relancer 1d8{x.initBonus !== 0 && ` ${signe(x.initBonus)}`}</ToucheTable>
            </div>
            <ClavierNombre nom={`Dé d’initiative de ${x.nom}`} a={8} colonnes={8} hauteur={48} disabled={!c.ouvert} onChoisir={(de) => faire(c.sur('initiative', { qui, de }))} />
          </div>
        )}
        {cours && (
          <div className="ts-sol-champ"><b>Ce qui lui arrive</b><EtatsDe c={c} qui={qui} />
            <div className="ts-sol-choix">{ETATS.map(([etat, dit]) => <ToucheTable key={etat} marge="serree" disabled={!c.ouvert} onClick={() => faire(c.sur('etat_poser', { sur: qui, etat }))}>{dit}</ToucheTable>)}</div>
          </div>
        )}
        <div className="ts-sol-choix ts-sol-suites">
          {cours && c.etat.courant !== qui && !x.hors && <ToucheTable icone={HandMetal} disabled={!c.ouvert} onClick={() => { onFermer(); faire(c.sur('donner_la_main', { a: qui })); }}>Lui donner le tour</ToucheTable>}
          <ToucheTable icone={UserRound} onClick={() => versLaFiche(qui)}>Sa fiche</ToucheTable>
          {!x.pj && <ToucheTable icone={SlidersHorizontal} onClick={() => panneau({ genre: 'fiche', episode: c.episode, qui })}>Ses chiffres et ses armes</ToucheTable>}
          {!x.pj && <ToucheTable icone={RotateCcw} precision="sauf ses PV" disabled={!c.ouvert} onClick={() => { onFermer(); faire(surEntite('swn/pnj', 'comme_au_depart', qui, {})); }}>Comme au départ</ToucheTable>}
          <ToucheTable icone={LogOut} disabled={!c.ouvert} onClick={() => { onFermer(); faire(c.sur('presence', { qui, present: false })); }}>Sort du combat</ToucheTable>
        </div>
      </div>
    </PanneauTable>
  );
}

/** A fight nobody prepared: a name, and the characters of the session are in it. */
export function PanneauNouveau({ onFermer }: { onFermer: () => void }) {
  const monde = useMonde();
  const { faire, ouvert } = useGestesSol();
  const { tenue } = useMemoire();
  const [titre, setTitre] = useState('');
  const creer = async () => {
    const { episode, commande } = improviser(monde, titre.trim());
    onFermer();
    if (await faire(commande)) tenue.changer({ episode, regarde: null, saisie: null });
  };
  return (
    <PanneauTable titre="Nouveau combat" sousTitre="Les personnages y sont déjà ; tu ajoutes qui est en face." largeur={520} onFermer={onFermer}>
      <form className="ts-sol-panneau" onSubmit={(e) => { e.preventDefault(); if (titre.trim() !== '' && ouvert) void creer(); }}>
        <ChampTable nom="Nom du combat" exemple="Son nom" valeur={titre} onChange={setTitre} maxLength={200} />
        <ToucheTable variante="principal" taille="grande" large disabled={!ouvert || titre.trim() === ''} onClick={(e) => e.currentTarget.form?.requestSubmit()}>Créer le combat</ToucheTable>
      </form>
    </PanneauTable>
  );
}

export function PanneauFinir({ c, onFermer }: PropsDuCombat) {
  const { tenue } = useMemoire();
  const adversaires = c.tous.filter((x) => x.camp === 'ennemi');
  const [reste, total] = [adversaires.reduce((n, x) => n + x.debout, 0), adversaires.reduce((n, x) => n + x.effectif, 0)];
  return (
    <QuestionTable titre="Finir le combat ?" icone={Flag} onFermer={onFermer} actions={<>
      <ToucheTable onClick={onFermer}>Continuer</ToucheTable>
      <ToucheTable variante="principal" disabled={!c.ouvert} onClick={() => { onFermer(); void c.faire(surSocle('episode_clore', { cle: c.episode })).then((ok) => { if (ok) tenue.changer({ episode: null, regarde: null }); }); }}>Finir</ToucheTable>
    </>}>
      <p>{total === 0 ? 'Personne en face.' : reste === 0 ? 'Plus aucun adversaire n’est debout.' : `${reste} adversaire${reste > 1 ? 's' : ''} sur ${total} encore debout.`} Il pourra être rouvert depuis la liste.</p>
    </QuestionTable>
  );
}

/** Puts the fight back to its first round: what is ticked goes back, the rest keeps what it lost. */
export function PanneauRemettre({ c, onFermer }: PropsDuCombat) {
  const offerts = espacesARemettre(c.l, espaceDe(c.episode));
  const [coches, setCoches] = useState(() => new Set(offerts.filter((x) => x.coche).map((x) => x.espace)));
  const basculer = (espace: string) => setCoches((avant) => { const s = new Set(avant); if (!s.delete(espace)) s.add(espace); return s; });
  const nom = (espace: string) => (espace === espaceDe(c.episode) ? 'Le combat : les rounds, l’ordre, les tirs' : nomDe(c.monde, espace.slice('entite:'.length)));
  return (
    <PanneauTable titre="Remettre le combat au départ" sousTitre={c.titre} largeur={560} onFermer={onFermer}>
      <div className="ts-sol-panneau">
        <p className="ts-petit">Tout ce qui est coché revient comme juste avant le premier round, initiatives comprises. Les personnages gardent ce qu’ils ont perdu, sauf si tu les coches.</p>
        <div className="ts-sol-coches">{offerts.map((x) => <Coche key={x.espace} cochee={coches.has(x.espace)} onChange={() => basculer(x.espace)}>{nom(x.espace)}</Coche>)}</div>
        <ToucheTable variante="principal" taille="grande" large icone={RotateCcw} disabled={!c.ouvert || coches.size === 0} onClick={() => { onFermer(); void c.faire(surSocle('remettre', { espaces: offerts.map((x) => x.espace).filter((e) => coches.has(e)), repere: 'debut' })); }}>Remettre au départ</ToucheTable>
      </div>
    </PanneauTable>
  );
}
