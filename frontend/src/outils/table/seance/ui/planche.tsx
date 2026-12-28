import { Check, Dices, Ellipsis, Eye, EyeOff, Flag, Images, Minus, Plus, ScrollText, Siren } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import { classeFamille, FAMILLES_TABLE, PanneauTable, QuestionTable, RacineTable, ToucheTable, type FamilleTable } from './index';
import './planche.css';
import { Chiffres, Choix, Personnes, TouchesSuite } from './planche-primitives';
import { PlancheColonne, PlancheCombat, PlancheFiches, PlancheNotes } from './planche-structure';

/**
 * The control board: every component of the session table, in every state, on one page. A tool, not a screen: no route leads to it.
 * It is rendered by `geometrie.test.ts` and photographed beside the validated design. A new family of components adds its
 * `<PartiePlanche>` in a file of its own (`planche-….tsx`) and one line in `PARTIES`.
 */
export function PartiePlanche({ titre, texte, children }: { titre: string; texte: string; children: ReactNode }) {
  return <section className="pl-partie"><h1>{titre}</h1><p>{texte}</p>{children}</section>;
}

/** One component: its name, its rule, its states. */
export function RangeePlanche({ nom, regle, children }: { nom: string; regle: string; children: ReactNode }) {
  return (
    <div className="pl-rangee">
      <div className="pl-dit"><b>{nom}</b><p>{regle}</p></div>
      <div className="pl-etats">{children}</div>
    </div>
  );
}

/** One state, and what it is called. */
export function EtatPlanche({ nom, children }: { nom: string; children: ReactNode }) {
  return <div className="pl-etat">{children}<small>{nom}</small></div>;
}

const rien = () => {};

function Touches() {
  return (
    <PartiePlanche titre="1. Les touches" texte="Tout ce qui déclenche ou choisit a la même épaisseur (3 px) et les mêmes états. Une variante change la couleur, jamais la forme.">
      <RangeePlanche nom="Touche" regle="Un geste. La touche de tous les jours, seule ou dans une grille.">
        <EtatPlanche nom="au repos"><ToucheTable>Tout masquer</ToucheTable></EtatPlanche>
        <EtatPlanche nom="appuyée"><ToucheTable appui>Tout masquer</ToucheTable></EtatPlanche>
        <EtatPlanche nom="choisie"><ToucheTable choisie>Tout masquer</ToucheTable></EtatPlanche>
        <EtatPlanche nom="son panneau est ouvert"><ToucheTable icone={Images} ouverte>Images</ToucheTable></EtatPlanche>
        <EtatPlanche nom="désactivée"><ToucheTable disabled>Tout masquer</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Touche principale" regle="La suite logique de la partie. Une seule par écran.">
        <EtatPlanche nom="au repos"><ToucheTable variante="principal">Tour suivant</ToucheTable></EtatPlanche>
        <EtatPlanche nom="appuyée"><ToucheTable variante="principal" appui>Tour suivant</ToucheTable></EtatPlanche>
        <EtatPlanche nom="désactivée"><ToucheTable variante="principal" disabled>Tour suivant</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Touche d’alerte" regle="Déclenche l’alarme. La seule touche cernée de rouge.">
        <EtatPlanche nom="au repos"><ToucheTable variante="danger" icone={Siren} choisie={false}>Alerte</ToucheTable></EtatPlanche>
        <EtatPlanche nom="appuyée"><ToucheTable variante="danger" icone={Siren} appui>Alerte</ToucheTable></EtatPlanche>
        <EtatPlanche nom="l’alerte sonne"><ToucheTable variante="danger" icone={Siren} choisie>Fin de l’alerte</ToucheTable></EtatPlanche>
        <EtatPlanche nom="désactivée"><ToucheTable variante="danger" icone={Siren} disabled>Alerte</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Touche des joueurs" regle="Montre ou cache quelque chose à l’écran des joueurs. Verte quand ils le voient.">
        <EtatPlanche nom="caché"><ToucheTable variante="table" icone={EyeOff} choisie={false}>Initiative</ToucheTable></EtatPlanche>
        <EtatPlanche nom="montré"><ToucheTable variante="table" icone={Eye} choisie>Initiative</ToucheTable></EtatPlanche>
        <EtatPlanche nom="désactivée"><ToucheTable variante="table" icone={Eye} disabled>Initiative</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Touche de jet" regle="L’app lance les dés tout de suite. À la couleur du jet, avec une barre au pied.">
        <EtatPlanche nom="compétence"><ToucheTable jet="comp" marge="serree" icone={Dices}>Escalade 10</ToucheTable></EtatPlanche>
        <EtatPlanche nom="appuyée"><ToucheTable jet="comp" marge="serree" icone={Dices} appui>Escalade 10</ToucheTable></EtatPlanche>
        <EtatPlanche nom="moral, sauvegarde"><ToucheTable jet="attr" marge="serree">Moral, 2d6 ≤ 9</ToucheTable></EtatPlanche>
        <EtatPlanche nom="icône seule"><ToucheTable jet="psy" forme="icone" icone={Dices} nom="Lancer le jet" /></EtatPlanche>
        <EtatPlanche nom="combat"><ToucheTable jet="combat" marge="serree" icone={Dices}>1d20 + 4</ToucheTable></EtatPlanche>
        <EtatPlanche nom="désactivée"><ToucheTable jet="comp" marge="serree" icone={Dices} disabled>Escalade 10</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Moins, plus" regle="Règle une case, un cran à la fois. Ronde, 44 px.">
        <EtatPlanche nom="au repos"><ToucheTable forme="ronde" icone={Plus} nom="Ajouter un" /></EtatPlanche>
        <EtatPlanche nom="appuyée"><ToucheTable forme="ronde" icone={Plus} nom="Ajouter un" appui /></EtatPlanche>
        <EtatPlanche nom="au bout de l’échelle"><ToucheTable forme="ronde" icone={Minus} nom="Enlever un" disabled /></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Repère" regle="Un fait acquis, ou pas encore. Une touche, puis enfoncée et turquoise.">
        <EtatPlanche nom="pas encore"><ToucheTable variante="repere" precision="pas encore" choisie={false}>La clé</ToucheTable></EtatPlanche>
        <EtatPlanche nom="acquis"><ToucheTable variante="repere" precision="trouvée" choisie>La clé</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Touche dépensée" regle="Une fois par scène. Enfoncée, sans lumière. Un toucher la rend.">
        <EtatPlanche nom="disponible"><ToucheTable marge="serree" depensee={false}>Utiliser</ToucheTable></EtatPlanche>
        <EtatPlanche nom="dépensée"><ToucheTable marge="serree" icone={Check} depensee>Utilisée</ToucheTable></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Touche discrète" regle="Mène ailleurs, sans presser : elle n’a pas de relief.">
        <EtatPlanche nom="au repos"><ToucheTable variante="fantome" icone={ScrollText}>Le texte entier</ToucheTable></EtatPlanche>
        <EtatPlanche nom="icône seule"><ToucheTable variante="fantome" forme="icone" icone={Ellipsis} nom="Plus" /></EtatPlanche>
        <EtatPlanche nom="son panneau est ouvert"><ToucheTable variante="fantome" forme="icone" icone={Dices} nom="Dés et journal" ouverte /></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Tailles, deuxième ligne" regle="44 px au moins, ou 52 pour enchaîner. La deuxième ligne dit la suite, ou pourquoi la touche est éteinte.">
        <EtatPlanche nom="grande"><ToucheTable variante="principal" taille="grande" icone={Flag}>Enchaîner</ToucheTable></EtatPlanche>
        <EtatPlanche nom="qui vient"><ToucheTable variante="principal" taille="grande" precision="puis le drone">Tour suivant</ToucheTable></EtatPlanche>
        <EtatPlanche nom="deux lignes"><ToucheTable precision="2d6 + 4 ≥ 8">Esquiver</ToucheTable></EtatPlanche>
        <EtatPlanche nom="impossible, et sa raison"><ToucheTable precision="Personne ne fuit" disabled>Poursuivre</ToucheTable></EtatPlanche>
        <EtatPlanche nom="étroite"><ToucheTable marge="etroite">Fin</ToucheTable></EtatPlanche>
      </RangeePlanche>
    </PartiePlanche>
  );
}

function Panneaux() {
  return (
    <PartiePlanche titre="2. Les panneaux" texte="Ils flottent au-dessus du centre, qui s’assombrit. La colonne de droite reste utilisable.">
      <RangeePlanche nom="Panneau" regle="Un titre, une croix, un corps qui défile. À gauche, au milieu ou à droite. Échap, la croix ou le voile le ferment.">
        <div className="pl-centre">
          <PanneauTable titre="Finir le combat ?" place="droite" largeur={470} onFermer={rien}>
            <p>Leurs PV restent.</p>
            <div className="ts-actions">
              <ToucheTable>Continuer</ToucheTable>
              <ToucheTable variante="principal" icone={Flag}>Finir</ToucheTable>
            </div>
          </PanneauTable>
        </div>
      </RangeePlanche>
      <RangeePlanche nom="Panneau à outils" regle="Un sous-titre, et des touches à gauche de la croix.">
        <div className="pl-centre">
          <PanneauTable titre="Images" sousTitre="Scène 2 · Le quai" place="gauche" largeur={600} outils={<ToucheTable icone={EyeOff}>Tout masquer</ToucheTable>} onFermer={rien}>
            <p>Pas d’image dans cette scène.</p>
          </PanneauTable>
        </div>
      </RangeePlanche>
      <RangeePlanche nom="Question" regle="Seulement pour ce qui ne se défait pas, ou une surprise. Celle qui renonce d’abord, puis la touche pleine.">
        <div className="pl-centre">
          <QuestionTable
            titre="Montrer cette image ?"
            onFermer={rien}
            actions={<><ToucheTable>Pas encore</ToucheTable><ToucheTable variante="principal" icone={Eye}>Montrer aux joueurs</ToucheTable></>}
          >
            <p>Tu l’as gardée comme surprise.</p>
          </QuestionTable>
        </div>
      </RangeePlanche>
    </PartiePlanche>
  );
}

const FAMILLE_DIT: Record<FamilleTable, string> = { attr: 'attribut', sante: 'santé', comp: 'compétence', combat: 'combat', psy: 'psychique', objet: 'objet', ident: 'le reste' };
const SURFACES: [string, CSSProperties][] = [
  ['en creux', { background: 'var(--s-bac)', boxShadow: 'var(--r-creux)' }],
  ['posé', { background: 'var(--s-bloc)', boxShadow: 'var(--r-pose)' }],
  ['carte', { background: 'var(--s-carte)', boxShadow: 'var(--r-pose)' }],
  ['celle qui joue', { background: 'var(--tour-fond)', boxShadow: '0 0 0 2px var(--accent)' }],
  ['MJ seul', { background: 'var(--trame-mj), var(--mj-fond)', boxShadow: 'inset 4px 0 0 var(--mj)' }],
  ['flottant', { background: 'var(--s-panneau)', boxShadow: 'var(--r-flottant)' }],
];

function Palette() {
  return (
    <PartiePlanche titre="3. La palette" texte="La famille dit de quoi on parle, partout la même. Le relief dit ce qui se touche.">
      <RangeePlanche nom="Les familles" regle="La plaque, puis le chiffre dans son creux.">
        <div className="pl-nuancier">{FAMILLES_TABLE.map((f) => <div key={f} className={classeFamille(f)}>{FAMILLE_DIT[f]}<br /><span>12</span></div>)}</div>
      </RangeePlanche>
      <RangeePlanche nom="Les surfaces" regle="Creux, posé, flottant. Les hachures ambre sont au MJ seul.">
        {SURFACES.map(([nom, style]) => <span key={nom} className="pl-echantillon" style={style}>{nom}</span>)}
      </RangeePlanche>
    </PartiePlanche>
  );
}

/**
 * The parts of the board, in order: the keys, the panels and the palette, then the primitives (`planche-primitives.tsx`) and the
 * components of structure (`planche-structure.tsx`). Those two files and this one import each other: they export functions,
 * which are there before their module has run, never an array.
 */
export const PARTIES = [Touches, Panneaux, Palette, TouchesSuite, Choix, Chiffres, Personnes, PlancheColonne, PlancheCombat, PlancheNotes, PlancheFiches];

/** The board, or one of its parts (1 for the first). */
export function Planche({ partie }: { partie?: number }) {
  return <RacineTable className="pl-page">{PARTIES.map((P, i) => (partie === undefined || partie === i + 1) && <P key={i} />)}</RacineTable>;
}
