// The form of a value drawn from its schema (`champs.ts`): one component per nature of field, and the words of the page around
// it (what is wrong, what a field may name, the key a name gives) in one context. It knows neither profiles nor ships.
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { createContext, useContext, useId, type ReactNode } from 'react';

import { Bouton, BoutonIcone, Case, Champ } from '../../../../ui';
import {
  avecChamp, changerDeForme, libelleAjout, libelleDe, libelleValeur, natureCitee, natureDe, valeurInitiale,
  type ChampDe, type Citable, type Donnees, type Nature, type NatureCitee, type Noeud,
} from './champs';
import { cleSuivie } from './modele';

export interface Autour {
  /** What is wrong, by path; empty until the first attempt to save. */
  fautes: ReadonlyMap<string, string>;
  /** What a field that names something may name. */
  citables(nature: NatureCitee): readonly Citable[];
  /** The key of a value whose name changes. */
  cleDe(chemin: string, avant: Donnees, nom: string): string;
}
const Contexte = createContext<Autour>({ fautes: new Map(), citables: () => [], cleDe: (_c, avant, nom) => cleSuivie(avant, nom, false, false, new Set()) });
export const FournisseurFormulaire = Contexte.Provider;
export const useAutour = (): Autour => useContext(Contexte);

const sous = (chemin: string, pas: string | number): string => (chemin === '' ? String(pas) : `${chemin}.${pas}`);
/** The name of the field a path sits in, ranks left out. */
const parentDe = (chemin: string): string => chemin.split('.').filter((p) => !/^\d+$/.test(p)).at(-1) ?? '';

/** A fault that belongs to a group or a list, under it. */
export function Faute({ chemin }: { chemin: string }) {
  const texte = useAutour().fautes.get(chemin);
  return texte === undefined ? null : <p className="cat-faute" role="alert">Erreur : {texte}</p>;
}

/** A whole number, or nothing. */
export function ChampNombre({ etiquette, valeur, onChange, min, max, pas = 1, erreur, indice, desactive }: {
  etiquette: string; valeur: number | undefined; onChange: (n: number | undefined) => void; min?: number; max?: number; pas?: number | 'any'; erreur?: string;
  /** Shown in the empty field: what counts when nothing is said. */
  indice?: string; desactive?: boolean;
}) {
  return (
    <Champ
      etiquette={etiquette} type="number" inputMode={pas === 1 && (min ?? -1) >= 0 ? 'numeric' : undefined} min={min} max={max} step={pas} value={valeur ?? ''} erreur={erreur} placeholder={indice} disabled={desactive}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
    />
  );
}

/** One choice of a list, or none when `aucun` says how that reads. A value the list has lost stays there, said as such. */
export function ChampChoix({ etiquette, valeur, options, onChange, aucun, erreur }: {
  etiquette: string; valeur: string | undefined; options: readonly Citable[]; onChange: (cle: string | undefined) => void; aucun?: string; erreur?: string;
}) {
  const perdue = valeur !== undefined && valeur !== '' && !options.some((o) => o.cle === valeur);
  return (
    <Champ etiquette={etiquette} liste value={valeur ?? ''} erreur={erreur} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value === '' ? undefined : e.target.value)}>
      {(aucun !== undefined || valeur === undefined || valeur === '') && <option value="">{aucun ?? 'Choisir…'}</option>}
      {perdue && <option value={valeur}>{valeur} (introuvable)</option>}
      {options.map((o) => <option key={o.cle} value={o.cle}>{o.nom}</option>)}
    </Champ>
  );
}

interface PropsChamp { nom: string; noeud: Noeud; chemin: string; valeur: unknown; onChange: (v: unknown) => void; requis: boolean }

const LARGES: ReadonlySet<Nature['sorte']> = new Set(['objet', 'liste', 'variantes', 'nombre-ou-nul', 'formule']);
const estLarge = (c: ChampDe): boolean => { const n = natureDe(c.noeud); return LARGES.has(n.sorte) || (n.sorte === 'texte' && n.long); };

/** The fields of an object: the short ones in a grid, the others under them. A key is never typed: it follows the name. */
export function Groupe({ champs, chemin, valeur, onChange }: { champs: readonly ChampDe[]; chemin: string; valeur: Donnees; onChange: (v: Donnees) => void }) {
  const { cleDe } = useAutour();
  const nomme = champs.some((c) => c.nom === 'nom') && champs.some((c) => c.nom === 'cle');
  const changer = (nom: string) => (v: unknown) => {
    const suite = avecChamp(valeur, nom, v);
    onChange(nom === 'nom' && nomme ? { ...suite, cle: cleDe(chemin, valeur, typeof v === 'string' ? v : '') } : suite);
  };
  const montres = champs.filter((c) => !(c.nom === 'cle' && nomme) && natureDe(c.noeud).sorte !== 'constante');
  const rendre = (c: ChampDe) => <ChampDonnees key={c.nom} nom={c.nom} noeud={c.noeud} chemin={sous(chemin, c.nom)} valeur={valeur[c.nom]} onChange={changer(c.nom)} requis={c.requis} />;
  const courts = montres.filter((c) => !estLarge(c));
  return (
    <div className="cat-groupe">
      {courts.length > 0 && <div className="cat-grille">{courts.map(rendre)}</div>}
      {montres.filter(estLarge).map(rendre)}
      {nomme && <Faute chemin={sous(chemin, 'cle')} />}
    </div>
  );
}

function ChampDonnees(p: PropsChamp) {
  const { nom, noeud, chemin, valeur, onChange, requis } = p;
  const { fautes, citables } = useAutour();
  const n = natureDe(noeud);
  const etiquette = libelleDe(nom, parentDe(chemin.split('.').slice(0, -1).join('.')));
  const erreur = fautes.get(chemin);
  const cite = natureCitee(nom);
  switch (n.sorte) {
    case 'constante': return null;
    case 'texte':
      if (cite) return <ChampChoix etiquette={etiquette} valeur={valeur as string | undefined} options={citables(cite)} onChange={onChange} aucun={requis ? undefined : 'Aucun'} erreur={erreur} />;
      return <Champ etiquette={etiquette} zone={n.long} rows={n.long ? 2 : undefined} maxLength={n.max} value={(valeur as string | undefined) ?? ''} erreur={erreur} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === '' ? undefined : e.target.value)} />;
    case 'nombre': return <ChampNombre etiquette={etiquette} valeur={valeur as number | undefined} onChange={onChange} min={n.min} max={n.max} pas={nom === 'fraction' ? 'any' : 1} erreur={erreur} indice={n.defaut === undefined ? undefined : String(n.defaut)} />;
    case 'case': {
      const coche = (valeur as boolean | undefined) ?? n.defaut;
      return <Case etiquette={etiquette} checked={coche} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.checked === n.defaut ? undefined : e.target.checked)} />;
    }
    case 'choix': {
      const options = n.valeurs.map((v) => ({ cle: String(v), nom: libelleValeur(nom, v) }));
      const rendre = (cle: string | undefined) => n.valeurs.find((v) => String(v) === cle);
      // Absent, the default holds: it is the choice shown, and choosing it writes nothing.
      const defaut = n.defaut === undefined ? undefined : String(n.defaut);
      return <ChampChoix etiquette={etiquette} valeur={valeur === undefined ? defaut : String(valeur)} options={options} aucun={requis || defaut !== undefined ? undefined : 'Sans précision'} erreur={erreur} onChange={(cle) => onChange(cle === defaut ? undefined : rendre(cle))} />;
    }
    case 'formule': return <ChampFormule etiquette={etiquette} par={n.par} valeur={valeur} onChange={onChange} erreur={erreur} />;
    case 'nombre-ou-des': return (
      <Champ etiquette={etiquette} placeholder="3 ou 1d4" value={valeur === undefined ? '' : String(valeur)} erreur={erreur}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const t = e.target.value.trim(); onChange(t === '' ? undefined : /^\d+$/.test(t) ? Number(t) : t); }} />
    );
    case 'nombre-ou-nul': return <ChampMoral etiquette={etiquette} valeur={valeur as number | null | undefined} onChange={onChange} min={n.min} max={n.max} erreur={erreur} />;
    case 'objet': {
      if (requis) return <Cadre titre={etiquette}><Groupe champs={n.champs} chemin={chemin} valeur={(valeur ?? {}) as Donnees} onChange={onChange} /><Faute chemin={chemin} /></Cadre>;
      const pose = valeur !== undefined;
      return (
        <div className={`cat-option${pose ? ' posee' : ''}`}>
          <Case etiquette={etiquette} checked={pose} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.checked ? valeurInitiale(noeud) : undefined)} />
          {pose && <Groupe champs={n.champs} chemin={chemin} valeur={valeur as Donnees} onChange={onChange} />}
          <Faute chemin={chemin} />
        </div>
      );
    }
    case 'variantes': return <Cadre titre={etiquette}><Variantes nature={n} nom={nom} chemin={chemin} valeur={valeur as Donnees | undefined} onChange={onChange} /><Faute chemin={chemin} /></Cadre>;
    case 'liste': return <Liste nom={nom} nature={n} chemin={chemin} valeur={valeur as unknown[] | undefined} onChange={onChange} requis={requis} />;
  }
}

/** Dice, and by what they multiply. */
export function ChampFormule({ etiquette, par, valeur, onChange, erreur }: { etiquette: string; par: string[]; valeur: unknown; onChange: (v: unknown) => void; erreur?: string }) {
  const compose = valeur !== null && typeof valeur === 'object' ? (valeur as { des: string; par: string }) : null;
  const des = compose ? compose.des : ((valeur as string | undefined) ?? '');
  const poser = (d: string, p: string | undefined) => onChange(p !== undefined ? { des: d, par: p } : d === '' ? undefined : d);
  return (
    <div className="cat-grille">
      <Champ etiquette={etiquette} placeholder="2d6" value={des} erreur={erreur} onChange={(e: React.ChangeEvent<HTMLInputElement>) => poser(e.target.value.trim(), compose?.par)} />
      <ChampChoix etiquette="Multipliés" valeur={compose?.par} aucun="non" options={par.map((p) => ({ cle: p, nom: libelleValeur('par', p) }))} onChange={(p) => poser(des, p)} />
    </div>
  );
}

/** A score, or the fact that it never tests. */
export function ChampMoral({ etiquette, valeur, onChange, min, max, erreur, indice }: {
  etiquette: string; valeur: number | null | undefined; onChange: (v: number | null | undefined) => void; min?: number; max?: number; erreur?: string; indice?: string;
}) {
  return (
    <div className="cat-moral">
      <ChampNombre etiquette={etiquette} valeur={valeur ?? undefined} onChange={onChange} min={min} max={max} erreur={erreur} indice={valeur === null ? 'jamais' : indice} desactive={valeur === null} />
      <Case etiquette="Ne teste jamais" checked={valeur === null} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.checked ? null : undefined)} />
    </div>
  );
}

/** Several shapes: which one, then its fields. */
export function Variantes({ nature, nom, chemin, valeur, onChange }: { nature: Extract<Nature, { sorte: 'variantes' }>; nom: string; chemin: string; valeur: Donnees | undefined; onChange: (v: Donnees) => void }) {
  const ici = valeur ?? (valeurInitiale(nature.variantes[0]!.noeud) as Donnees);
  const courante = nature.variantes.find((v) => v.t === ici.t) ?? nature.variantes[0]!;
  const n = natureDe(courante.noeud) as Extract<Nature, { sorte: 'objet' }>;
  return (
    <>
      <div className="cat-grille">
        <ChampChoix etiquette={nom === 'quand' ? 'Moment' : 'Genre'} valeur={courante.t} options={nature.variantes.map((v) => ({ cle: v.t, nom: libelleValeur('t', v.t) }))} onChange={(t) => t !== undefined && onChange(changerDeForme(nature, ici, t))} />
      </div>
      <Groupe champs={n.champs} chemin={chemin} valeur={ici} onChange={onChange} />
    </>
  );
}

/** A titled frame around fields that go together. */
export function Cadre({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId();
  return <div className="cat-cadre" role="group" aria-labelledby={id}><p className="cat-cadre-titre" id={id}>{titre}</p>{children}</div>;
}

/** The order of a line and its removal. `quoi`: what the line is, for whoever does not see it. */
export function GestesLigne({ rang, sur, quoi, onDeplacer, onOter }: { rang: number; sur: number; quoi: string; onDeplacer?: (vers: number) => void; onOter?: () => void }) {
  return (
    <span className="cat-gestes">
      {onDeplacer && sur > 1 && <BoutonIcone icone={ChevronUp} etiquette={`Monter ${quoi}`} infobulle="Monter" disabled={rang === 0} onClick={() => onDeplacer(rang - 1)} />}
      {onDeplacer && sur > 1 && <BoutonIcone icone={ChevronDown} etiquette={`Descendre ${quoi}`} infobulle="Descendre" disabled={rang === sur - 1} onClick={() => onDeplacer(rang + 1)} />}
      {onOter && <BoutonIcone icone={X} etiquette={`Retirer ${quoi}`} infobulle="Retirer" onClick={onOter} />}
    </span>
  );
}
export const deplacer = <T,>(l: readonly T[], de: number, vers: number): T[] => { const s = [...l]; const [x] = s.splice(de, 1); s.splice(vers, 0, x!); return s; };

function Liste({ nom, nature, chemin, valeur, onChange, requis }: { nom: string; nature: Extract<Nature, { sorte: 'liste' }>; chemin: string; valeur: unknown[] | undefined; onChange: (v: unknown[] | undefined) => void; requis: boolean }) {
  const parent = parentDe(chemin.split('.').slice(0, -1).join('.'));
  const titre = libelleDe(nom, parent);
  const { fautes, citables } = useAutour();
  const lignes = valeur ?? [];
  const poser = (l: unknown[]) => onChange(l.length === 0 && !requis ? undefined : l);
  const de = natureDe(nature.de);
  const cite = natureCitee(nom);
  const ajout = libelleAjout(nom, parent);
  const remplacer = (i: number, v: unknown) => poser(lignes.map((x, j) => (j === i ? v : x)));
  return (
    <Cadre titre={titre}>
      {lignes.map((l, i) => {
        const nomme = (l as { nom?: string } | undefined)?.nom;
        const quoi = `${nomme ? `« ${nomme} »` : `la ligne ${i + 1}`} (${titre.toLowerCase()})`;
        const gestes = <GestesLigne rang={i} sur={lignes.length} quoi={quoi} onDeplacer={(v) => poser(deplacer(lignes, i, v))} onOter={() => poser(lignes.filter((_, j) => j !== i))} />;
        const ici = sous(chemin, i);
        if (de.sorte === 'texte') {
          return (
            <div className="cat-simple" key={i}>
              {cite
                ? <ChampChoix etiquette={`${titre}, ${i + 1}`} valeur={(l as string | undefined) || undefined} options={citables(cite)} onChange={(v) => remplacer(i, v ?? '')} erreur={fautes.get(ici)} />
                : <Champ etiquette={`${titre}, ${i + 1}`} value={(l as string | undefined) ?? ''} erreur={fautes.get(ici)} onChange={(e: React.ChangeEvent<HTMLInputElement>) => remplacer(i, e.target.value)} />}
              {gestes}
            </div>
          );
        }
        return (
          <div className="cat-ligne-form" key={i}>
            <div className="cat-ligne-barre"><strong>{nomme ?? `${titre}, ${i + 1}`}</strong>{gestes}</div>
            {de.sorte === 'variantes'
              ? <Variantes nature={de} nom={nom} chemin={ici} valeur={l as Donnees} onChange={(v) => remplacer(i, v)} />
              : de.sorte === 'objet' && <Groupe champs={de.champs} chemin={ici} valeur={l as Donnees} onChange={(v) => remplacer(i, v)} />}
            <Faute chemin={ici} />
          </div>
        );
      })}
      <Faute chemin={chemin} />
      {lignes.length < (nature.max ?? Infinity) && <Bouton petit variante="fantome" icone={Plus} onClick={() => poser([...lignes, valeurInitiale(nature.de) ?? ''])}>Ajouter {ajout}</Bouton>}
    </Cadre>
  );
}
