// The pieces the three forms share: a line and its gestures, the choice in a catalogue, the side and what the table sees, the
// crew of a ship. In the theme of the site, with the fields of the management of the catalogues.
import { ChevronRight, Plus } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { Alerte, Bouton, Case, Champ, Chargement } from '../../../../ui';
import type { AjustementsCombat, SourceCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import { POSTES, type Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { avecChamp } from '../catalogues/champs';
import { ChampChoix, ChampNombre, FournisseurFormulaire, GestesLigne, deplacer } from '../catalogues/formulaire';
import { bonusHabituel, direCombat, signe } from '../catalogues/modele';
import { NOMS_POSTES } from '../entites/lecture';
import { equipageDeSource, useArmes, useCatalogues, type Preparation } from './donnees';
import '../catalogues/catalogues.css';
import './preparation.css';

export type Texte = React.ChangeEvent<HTMLInputElement>;
export type Fautes = ReadonlyMap<string, string>;

export const CAMPS_SOL = [{ cle: 'ennemi', nom: 'Contre les joueurs' }, { cle: 'allie', nom: 'Avec les joueurs' }, { cle: 'neutre', nom: 'Neutre' }] as const;
export const CAMPS_ESPACE = [{ cle: 'joueurs', nom: 'Aux joueurs' }, ...CAMPS_SOL] as const;
const VUES = [{ cle: 'portrait', nom: 'Son portrait et son nom' }, { cle: 'silhouette', nom: 'Une silhouette, sans nom' }, { cle: 'cache', nom: 'Rien' }] as const;

/** The words around the generic fields of the catalogues: the faults, and no key to follow. */
export const Autour = ({ fautes, children }: { fautes: Fautes; children: ReactNode }) =>
  <FournisseurFormulaire value={{ fautes, citables: () => [], cleDe: (_c, avant) => String(avant.cle ?? '') }}>{children}</FournisseurFormulaire>;

export function ChampVue({ valeur, onChange }: { valeur: string | undefined; onChange: (v: string) => void }) {
  return <ChampChoix etiquette="Les joueurs voient" valeur={valeur ?? 'portrait'} options={VUES} onChange={(v) => onChange(v ?? 'portrait')} />;
}

/** The state of the catalogues, said once at the head of a form: what is already written stays readable and editable. */
export function EtatCatalogues() {
  const { lus, relire } = useCatalogues();
  if (lus === 'lecture') return <Chargement texte="Lecture des catalogues…" />;
  return lus === 'echec' ? <Alerte action={<Bouton petit onClick={relire}>Réessayer</Bouton>}>Les catalogues n’ont pas pu être lus : rien ne peut y être pris pour l’instant.</Alerte> : null;
}

/** A part of the form, under its heading. */
export function Partie({ titre, aide, erreur, children }: { titre: string; aide?: string; erreur?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="spf-partie" aria-labelledby={id}>
      <h3 id={id}>{titre}</h3>
      {aide && <p className="spf-aide">{aide}</p>}
      {children}
      {erreur && <p className="cat-faute" role="alert">Erreur : {erreur}</p>}
    </section>
  );
}

/** A list of lines that fold: closed, a line says its name and what it is; a fault inside opens it. */
export function Lignes<T>({ quoi, lignes, chemin, fautes, minimum = 0, ouvertes, nom, resume, onChange, children }: {
  quoi: string; lignes: readonly T[]; chemin: string; fautes: Fautes; minimum?: number;
  /** The keys of the lines opened. */ ouvertes: ReturnType<typeof useOuvertes>;
  nom: (l: T, i: number) => string; resume?: (l: T) => string; onChange: (l: T[]) => void;
  children: (l: T, i: number, poser: (l: T) => void) => ReactNode;
}) {
  return (
    <ol className="spf-lignes" aria-label={quoi}>
      {lignes.map((l, i) => {
        const cle = (l as { cle: string }).cle;
        const faute = [...fautes.keys()].some((c) => c.startsWith(`${chemin}.${i}.`) || c === `${chemin}.${i}`);
        const ouverte = faute || ouvertes.est(cle);
        const dit = resume?.(l);
        return (
          <li key={cle} className={ouverte ? 'ouverte' : undefined}>
            <div className="spf-ligne-tete">
              <button type="button" className="spf-ligne-nom" aria-expanded={ouverte} onClick={() => ouvertes.basculer(cle)}>
                <ChevronRight size={16} aria-hidden="true" /><span><b>{nom(l, i)}</b>{dit && <small>{dit}</small>}</span>
              </button>
              <GestesLigne rang={i} sur={lignes.length} quoi={`« ${nom(l, i)} »`} onDeplacer={(v) => onChange(deplacer(lignes, i, v))} onOter={lignes.length > minimum ? () => onChange(lignes.filter((_, j) => j !== i)) : undefined} />
            </div>
            {ouverte && <div className="spf-ligne-corps">{children(l, i, (x) => onChange(lignes.map((y, j) => (j === i ? x : y))))}</div>}
          </li>
        );
      })}
    </ol>
  );
}
export function useOuvertes(depart: readonly string[] = []) {
  const [cles, setCles] = useState<ReadonlySet<string>>(() => new Set(depart));
  return {
    est: (cle: string) => cles.has(cle),
    ouvrir: (cle: string) => setCles((s) => new Set([...s, cle])),
    basculer: (cle: string) => setCles((s) => { const n = new Set(s); if (!n.delete(cle)) n.add(cle); return n; }),
  };
}

export interface Prise { id: string; nom: string; dit: string; groupe?: string }
const plat = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const MONTRES = 8;
/** « Ajouter … »: a search in what may be taken; one touch adds it and leaves the list open for the next. */
export function Ajouter({ libelle, cherche, prises, vide, onPrendre }: { libelle: string; cherche: string; prises: readonly Prise[]; vide: string; onPrendre: (id: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [mots, setMots] = useState('');
  if (!ouvert) return <Bouton petit icone={Plus} onClick={() => setOuvert(true)}>{libelle}</Bouton>;
  const lus = plat(mots).split(/\s+/).filter(Boolean);
  const trouves = prises.filter((x) => lus.every((m) => plat(`${x.nom} ${x.dit}`).includes(m)));
  return (
    <div className="spf-ajout" role="group" aria-label={libelle}>
      <Champ etiquette={cherche} type="search" autoFocus autoComplete="off" value={mots} onChange={(e: Texte) => setMots(e.target.value)} />
      {trouves.length === 0 ? <p className="spf-aide">{prises.length === 0 ? vide : 'Rien de ce nom.'}</p> : (
        <ul>
          {trouves.slice(0, MONTRES).map((x) => (
            <li key={x.id}><button type="button" aria-label={`Ajouter « ${x.nom} »`} onClick={() => onPrendre(x.id)}><Plus size={16} aria-hidden="true" /><span><b>{x.nom}</b><small>{[x.groupe, x.dit].filter(Boolean).join(' · ')}</small></span></button></li>
          ))}
        </ul>
      )}
      {trouves.length > MONTRES && <p className="spf-aide">{trouves.length - MONTRES} de plus : précisez le nom.</p>}
      <Bouton petit variante="fantome" onClick={() => { setOuvert(false); setMots(''); }}>Fermer la liste</Bouton>
    </div>
  );
}

/** What is rarely set, folded. Open when it already says something. */
export function Replie({ titre, ouvert, children }: { titre: string; ouvert: boolean; children: ReactNode }) {
  const [depart] = useState(ouvert);
  return <details className="spf-replie" open={depart}><summary>{titre}</summary>{children}</details>;
}

type Equipier = NonNullable<AjustementsCombat['equipiers']>[number];
/** Gives a post to someone, or to nobody. Who holds none left is no longer aboard. */
export function poserPoste(equipiers: readonly Equipier[], poste: Poste, participant: string | undefined): Equipier[] {
  const sans = equipiers.map((e) => ({ ...e, postes: e.postes.filter((p) => p !== poste) }));
  const avec = participant === undefined ? sans
    : sans.some((e) => e.participant === participant) ? sans.map((e) => (e.participant === participant ? { ...e, postes: [...e.postes, poste] } : e)) : [...sans, { participant, postes: [poste] }];
  // The talent only counts at the captain's post.
  return avec.filter((e) => e.postes.length > 0).map((e) => { if (e.postes.includes('capitaine')) return e; const { capitaine_stellaire: _t, ...reste } = e; return reste; });
}

/**
 * The crew of a ship for THIS encounter: the characters at their posts for a ship the players fly, the figures of the crew for
 * the others. An empty field keeps what the combat sheet says.
 */
export function EquipageDuVaisseau({ source, auxJoueurs, valeur, chemin, fautes, preparation, onChange }: {
  source: SourceCombat; auxJoueurs: boolean; valeur: AjustementsCombat; chemin: string; fautes: Fautes; preparation: Preparation; onChange: (v: AjustementsCombat) => void;
}) {
  const { lus } = useCatalogues();
  const connu = equipageDeSource(source, lus);
  const armes = useArmes(source);
  const equipiers = valeur.equipiers ?? [];
  const parJoueurs = auxJoueurs || connu?.genre === 'joueurs' || equipiers.length > 0;
  const chiffres = !parJoueurs || (['pc', 'competence', 'initiative', 'bonus'] as const).some((k) => valeur[k] !== undefined);
  const pnj = connu?.genre === 'pnj' ? connu : null;
  const erreur = (nom: string) => fautes.get(chemin === '' ? nom : `${chemin}.${nom}`);
  const poser = (nom: keyof AjustementsCombat, v: unknown) => onChange(avecChamp(valeur, nom, v));
  const poserEquipiers = (l: Equipier[]) => poser('equipiers', l.length === 0 ? undefined : l);
  const personnages = preparation.participants.filter((p) => p.genre === 'swn/pj').map((p) => ({ cle: p.cle, nom: p.nom }));
  const capitaine = equipiers.find((e) => e.postes.includes('capitaine'));
  const bonus = valeur.bonus ?? {};
  return (
    <div className="cat-cadre" role="group" aria-label="Équipage">
      <p className="cat-cadre-titre">Équipage</p>
      {parJoueurs && (
        <>
          <div className="cat-grille">
            {POSTES.map((poste) => (
              <ChampChoix key={poste} etiquette={NOMS_POSTES[poste]} valeur={equipiers.find((e) => e.postes.includes(poste))?.participant} options={personnages} aucun="Personne"
                onChange={(qui) => poserEquipiers(poserPoste(equipiers, poste, qui))} />
            ))}
          </div>
          {capitaine && (
            <Case etiquette="Son talent de capitaine donne 2 points de commandement de plus" checked={capitaine.capitaine_stellaire === true}
              onChange={(e: Texte) => poserEquipiers(equipiers.map((x) => (x === capitaine ? avecChamp(x, 'capitaine_stellaire', e.target.checked ? true : undefined) : x)))} />
          )}
          {personnages.length === 0 && <p className="spf-aide">Aucun personnage attendu : ajoutez-les dans l’onglet « Participants », ou placez-les à la table.</p>}
        </>
      )}
      {chiffres && (
        <>
          <p className="spf-aide">Vide : ce que dit sa fiche de combat.</p>
          <div className="cat-grille serree">
            <ChampNombre etiquette="Points de commandement" min={0} valeur={valeur.pc} indice={pnj ? String(pnj.pc) : undefined} erreur={erreur('pc')} onChange={(v) => poser('pc', v)} />
            <ChampNombre etiquette="Compétence" valeur={valeur.competence} indice={pnj ? String(pnj.competence) : undefined} erreur={erreur('competence')} onChange={(v) => poser('competence', v)} />
            <ChampNombre etiquette="Initiative" valeur={valeur.initiative} indice={pnj?.initiative === undefined ? undefined : signe(pnj.initiative)} erreur={erreur('initiative')} onChange={(v) => poser('initiative', v)} />
            {[...(armes ?? []), ...Object.keys(bonus).filter((k) => !armes?.some((a) => a.cle === k)).map((k) => ({ cle: k, nom: armes === null ? k : `${k} (arme introuvable)` }))].map((a) => (
              <ChampNombre key={a.cle} etiquette={`Pour toucher : ${a.nom}`} valeur={bonus[a.cle]} erreur={erreur(`bonus.${a.cle}`)}
                indice={pnj ? signe(pnj.bonus?.[a.cle] ?? bonusHabituel(pnj, a.cle)) : undefined}
                onChange={(v) => { const b = avecChamp(bonus, a.cle, v); poser('bonus', Object.keys(b).length === 0 ? undefined : b); }} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The ships that may be taken: those expected in the session, then the catalogue. The id says which source it is. */
export function useVaisseauxAPrendre(p: Preparation, pris: readonly string[]): { prises: Prise[]; sourceDe: (id: string) => { source: SourceCombat; nom: string; auxJoueurs: boolean } } {
  const { lus } = useCatalogues();
  const dits = p.participants.filter((x) => x.genre === 'swn/vaisseau');
  const catalogue = typeof lus === 'object' ? lus.vaisseaux : [];
  const prises: Prise[] = [
    ...dits.filter((x) => !pris.includes(x.cle)).map((x) => ({ id: `participant:${x.cle}`, nom: x.nom, dit: '', groupe: 'Attendu dans la séance' })),
    ...catalogue.map((v) => ({ id: `combat:${v.cle}`, nom: v.nom, dit: v.donnees ? direCombat(v.donnees) : v.resume })),
  ];
  return {
    prises,
    sourceDe: (id) => {
      const [genre, cle] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
      const nom = prises.find((x) => x.id === id)?.nom ?? cle;
      if (genre === 'participant') return { source: { participant: cle }, nom, auxJoueurs: true };
      return { source: { combat: cle }, nom, auxJoueurs: catalogue.find((v) => v.cle === cle)?.donnees?.equipage.genre === 'joueurs' };
    },
  };
}

/** The sentence of the rules names a participant by its key: a reader gets the name. */
export const enNoms = (phrase: string, p: Preparation): string => p.participants.reduce((t, x) => t.replaceAll(`« ${x.cle} »`, `« ${x.nom} »`), phrase);

const TRAITS = [{ cle: 'flak', nom: 'Flak' }, { cle: 'peu_maniable', nom: 'Peu maniable' }] as const;
/** The traits of a weapon the rules read. Those they do not know stay as they were written. */
export function Traits({ traits = [], onChange }: { traits?: readonly string[]; onChange: (t: string[] | undefined) => void }) {
  const poser = (l: string[]) => onChange(l.length === 0 ? undefined : l);
  return <>{TRAITS.map((t) => <Case key={t.cle} etiquette={t.nom} checked={traits.includes(t.cle)} onChange={(e: Texte) => poser(e.target.checked ? [...traits, t.cle] : traits.filter((x) => x !== t.cle))} />)}</>;
}
