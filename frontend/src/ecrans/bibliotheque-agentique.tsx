import { Eye, Library, Lock } from 'lucide-react';
import { useState } from 'react';

import { useConnexionPerdue } from '../api';
import { useCharge, useMoi } from '../cadre-contexte';
import { GROUPE_ADMIN } from '../items';
import type { Ecran } from '../registre';
import {
  Bandeau, Bouton, ChoixSegmente, Chargement, ErreurChargement, EtatVide, Markdown, PageIntrouvable, PanneauLateral, Pastille, TableauDonnees,
  type Colonne,
} from '../ui';
import './ecrans.css';
import './bibliotheque-agentique.css';

type Sorte = 'instruction' | 'skill' | 'agent';
/** A target of an imported element: a universe or a system, and for whom the element is active there. */
interface Cible {
  nom: string;
  pour: 'table' | 'mj';
}
interface Element {
  id: string;
  sorte: Sorte;
  nom: string;
  description: string;
  origine: 'livre' | 'ajoute';
  globale: boolean;
  /** « Partout », « Là où l'outil … est activé », « Nulle part », or the chips of the imports. */
  actifDans: string | Cible[];
  /** Added elements only: the universes it is imported into, and for whom. */
  imports?: { univers: { id: string; nom: string }; visibilite: 'tous' | 'mj' }[];
  importsSysteme?: { systeme: { id: number; nom: string; nbUnivers: number }; visibilite: 'tous' | 'mj' }[];
  outils?: string[];
  cree: string | null;
  modifie: string | null;
}
interface Detail extends Element {
  contenu: string;
  html: string;
}

const NOM_SORTE: Record<Sorte, string> = { instruction: 'Instruction', skill: 'Skill', agent: 'Agent' };
const CHIPS_MAX = 12;
const NOTE = 'L’ajout, la modification et l’import se font par l’API ou le MCP.';

const SORTES = [
  { valeur: 'toutes', libelle: 'Toutes sortes' },
  { valeur: 'instruction', libelle: 'Instruction' },
  { valeur: 'skill', libelle: 'Skill' },
  { valeur: 'agent', libelle: 'Agent' },
] as const;
const ORIGINES = [
  { valeur: 'toutes', libelle: 'Toute origine' },
  { valeur: 'livre', libelle: 'Livré' },
  { valeur: 'ajoute', libelle: 'Ajouté' },
] as const;

const dateLongue = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** An added, non global element lists its imports as chips; every other one keeps the sentence the API gives. */
const cibles = (e: Element): Element['actifDans'] =>
  e.origine === 'ajoute' && !e.globale && ((e.imports?.length ?? 0) > 0 || (e.importsSysteme?.length ?? 0) > 0)
    ? [
        ...(e.importsSysteme ?? []).map(
          (i) => ({ nom: `${i.systeme.nom} — ${i.systeme.nbUnivers} univers`, pour: i.visibilite === 'mj' ? 'mj' : 'table' }) as Cible,
        ),
        ...(e.imports ?? []).map((i) => ({ nom: i.univers.nom, pour: i.visibilite === 'mj' ? 'mj' : 'table' }) as Cible),
      ]
    : e.actifDans;

function ActifDans({ valeur }: { valeur: Element['actifDans'] }) {
  if (typeof valeur === 'string') return valeur === 'Nulle part' ? <span className="biblio-nulle-part">{valeur}</span> : <>{valeur}</>;
  const vues = valeur.slice(0, CHIPS_MAX);
  return (
    <span className="biblio-chips" title={vues.map((c) => `${c.nom} · ${c.pour === 'mj' ? 'MJ uniquement' : 'pour tous'}`).join(', ')}>
      {vues.map((c, i) => (
        <Pastille key={i} sens={c.pour === 'mj' ? 'mj' : 'table'} icone={c.pour === 'mj' ? Lock : Eye}>
          {c.nom} · {c.pour === 'mj' ? 'MJ uniquement' : 'pour tous'}
        </Pastille>
      ))}
      {valeur.length > CHIPS_MAX && <span className="biblio-nulle-part">+ {valeur.length - CHIPS_MAX} autres</span>}
    </span>
  );
}

function Origine({ e }: { e: Element }) {
  return <Pastille sens={e.origine === 'livre' ? 'accent' : 'neutre'}>{e.origine === 'livre' ? 'Livré' : 'Ajouté'}</Pastille>;
}

const COLONNES: Colonne<Element>[] = [
  { cle: 'nom', entete: 'Nom', nom: true, cellule: (e) => e.nom },
  { cle: 'sorte', entete: 'Sorte', cellule: (e) => <Pastille sens="neutre">{NOM_SORTE[e.sorte]}</Pastille> },
  { cle: 'origine', entete: 'Origine', cellule: (e) => <Origine e={e} /> },
  { cle: 'portee', entete: 'Portée', cellule: (e) => (e.globale ? 'Globale' : 'Non globale') },
  { cle: 'actif', entete: 'Actif dans', cellule: (e) => <ActifDans valeur={cibles(e)} /> },
];

/** The body of the panel: the element read on its own (`GET /:id`), so a failure leaves the list as it is. */
function CorpsPanneau({ id }: { id: string }) {
  const [d, recharger] = useCharge<Detail>(`/api/instance/agentique/elements/${encodeURIComponent(id)}`);
  if (d.etat === 'chargement') return <Chargement texte="Chargement…" />;
  if (d.etat === 'erreur') return <ErreurChargement texte="Impossible de charger l’élément." onReessayer={recharger} />;
  const e = d.valeur;
  return (
    <div className="biblio-detail">
      <h2 className="biblio-titre">{e.nom}</h2>
      <p className="biblio-pastilles">
        <Pastille sens="neutre">{NOM_SORTE[e.sorte]}</Pastille> <Origine e={e} /> <Pastille sens="neutre">{e.globale ? 'Globale' : 'Non globale'}</Pastille>
      </p>
      <section>
        <h3>Ce qu’il fait</h3>
        <p>{e.description}</p>
      </section>
      <section>
        <h3>Texte</h3>
        <div className="biblio-texte">
          <Markdown html={e.html} label={`Texte de ${e.nom}`} />
        </div>
      </section>
      {e.outils && e.outils.length > 0 && (
        <section>
          <h3>Outils</h3>
          <p>{e.outils.join(', ')}</p>
        </section>
      )}
      <section>
        <h3>Actif dans</h3>
        <p><ActifDans valeur={cibles(e)} /></p>
      </section>
      <p className="biblio-dates">
        {e.origine === 'livre' || (!e.cree && !e.modifie)
          ? 'Livré avec le produit'
          : `Créé le ${dateLongue(e.cree!)}${e.modifie ? ` · modifié le ${dateLongue(e.modifie)}` : ''}`}
      </p>
    </div>
  );
}

function Bibliotheque() {
  const moi = useMoi();
  const perdue = useConnexionPerdue();
  const [liste, recharger] = useCharge<{ elements: Element[] }>('/api/instance/agentique/elements');
  const [sorte, setSorte] = useState<'toutes' | Sorte>('toutes');
  const [origine, setOrigine] = useState<'toutes' | 'livre' | 'ajoute'>('toutes');
  const [choisi, setChoisi] = useState<string | null>(null);

  if (moi.etat === 'chargement') return <Chargement />;
  // Anyone outside the group: the answer of an unknown address, and nothing of the library asked for.
  if (moi.etat === 'ok' && !moi.valeur.groups.includes(GROUPE_ADMIN)) return <PageIntrouvable />;
  if (liste.etat === 'erreur' && liste.statut === 404) return <PageIntrouvable />;

  const entete = (
    <>
      <h1>Bibliothèque agentique</h1>
      <p className="note-admin">{NOTE}</p>
    </>
  );
  if (liste.etat === 'chargement') return <>{entete}<Chargement texte="Chargement de la bibliothèque…" /></>;
  if (liste.etat === 'erreur') return <>{entete}<ErreurChargement texte="Impossible de charger la bibliothèque." onReessayer={recharger} /></>;

  const tous = liste.valeur.elements;
  const aucunAjoute = !tous.some((e) => e.origine === 'ajoute');
  const lignes = tous.filter((e) => (sorte === 'toutes' || e.sorte === sorte) && (origine === 'toutes' || e.origine === origine));
  const element = tous.find((e) => e.id === choisi);

  return (
    <>
      {entete}
      {perdue && <Bandeau sorte="perdue">Connexion perdue.</Bandeau>}
      <div className="biblio-filtres">
        <ChoixSegmente legende="Sorte" options={SORTES} valeur={sorte} onChange={setSorte} petit />
        <ChoixSegmente legende="Origine" options={ORIGINES} valeur={origine} onChange={setOrigine} petit />
      </div>
      {aucunAjoute && origine !== 'ajoute' && <p className="note-admin">Aucun élément ajouté.</p>}
      <div className={`biblio-zones${element ? ' avec-panneau' : ''}`}>
        <div className="biblio-liste">
          {lignes.length === 0 ? (
            <EtatVide titre={origine === 'ajoute' && aucunAjoute ? 'Aucun élément ajouté.' : 'Aucun élément ne correspond.'} />
          ) : (
            <TableauDonnees nom="Éléments agentiques" colonnes={COLONNES} lignes={lignes} id={(e) => e.id} selection={element?.id ?? null} onChoisir={setChoisi} />
          )}
        </div>
        {element && (
          <PanneauLateral
            enLigne
            nom={`Élément ${element.nom}`}
            libelle="Élément"
            icone={Library}
            onFermer={() => setChoisi(null)}
            retour={() => document.querySelector<HTMLElement>(`[data-ligne="${CSS.escape(element.id)}"]`)}
          >
            <CorpsPanneau key={element.id} id={element.id} />
          </PanneauLateral>
        )}
      </div>
      {lignes.length === 0 && <Bouton onClick={() => { setSorte('toutes'); setOrigine('toutes'); }}>Effacer les filtres</Bouton>}
    </>
  );
}

export default { chemin: '/administration/bibliotheque', composant: Bibliotheque } satisfies Ecran;
