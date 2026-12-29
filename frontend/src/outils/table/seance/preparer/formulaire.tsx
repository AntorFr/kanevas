import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';

import { Bouton, BoutonIcone, Case, Champ } from '../../../../ui';
import {
  GESTES, avecChamp, libelleAjout, libelleDe, libelleValeur, natureCitee, natureDe, seChoisit, valeurInitiale, varianteDe,
  type Citable, type Donnees, type Nature, type NatureCitee, type Noeud,
} from './champs';
import { cleDepuis, deplacer } from './composition';

interface Cadre { fautes: ReadonlyMap<string, string>; citables: Record<NatureCitee, Citable[]>; id: string; signaler: (champ: string, illisible: boolean) => void }
const Contexte = createContext<Cadre | null>(null);

interface PropsChamp { noeud: Noeud; valeur: unknown; nom: string; parent: string; chemin: string; requis: boolean; onChange: (valeur: unknown) => void }

const sous = (chemin: string, nom: string | number): string => (chemin === '' ? String(nom) : `${chemin}.${nom}`);
/** Drawn only once asked for: a group or a list left out of the data. */
const seDemande = (n: Nature): boolean => n.sorte === 'objet' || n.sorte === 'liste' || n.sorte === 'variantes' || n.sorte === 'brut' || n.sorte === 'nul';
const texteDe = (v: unknown): string => (v === undefined ? '' : JSON.stringify(v, null, 2));

/**
 * The form of an element, drawn from its schema. It holds nothing: each change gives the whole data back. What a field cites is
 * chosen by its name; a sound or a picture, which may be named before the session knows it, is only proposed. No key is typed: a
 * line receives its own when it is added (`ligneNeuve`), and keeps it. A fault is told under the field it is about.
 */
export function Formulaire({ noeud, genre, donnees, fautes, citables, onChange, onIllisible }: {
  noeud: Noeud; genre: string; donnees: Donnees; fautes: ReadonlyMap<string, string>; citables: Record<NatureCitee, Citable[]>; onChange: (donnees: Donnees) => void;
  /** Whether a field holds a text that is not JSON: its data stay as they were, and nothing should be written. */ onIllisible: (illisible: boolean) => void;
}) {
  const id = useId();
  const illisibles = useRef(new Set<string>());
  const signaler = (champ: string, illisible: boolean): void => {
    if (illisible) illisibles.current.add(champ); else illisibles.current.delete(champ);
    onIllisible(illisibles.current.size > 0);
  };
  return (
    <Contexte.Provider value={{ fautes, citables, id, signaler }}>
      <Groupe nature={natureDe(noeud) as Extract<Nature, { sorte: 'objet' }>} valeur={donnees} parent={genre.split('/').at(-1)!} chemin="" onChange={onChange} />
      {(Object.entries(citables) as [NatureCitee, Citable[]][]).map(([nature, liste]) => (
        <datalist key={nature} id={`${id}-${nature}`}>{liste.map((c) => <option key={c.cle} value={c.cle}>{c.nom}</option>)}</datalist>
      ))}
    </Contexte.Provider>
  );
}

/** The fields of an object: those that are there or required, then one button for each group left out. */
function Groupe({ nature, valeur, parent, chemin, tait, onChange }: {
  nature: Extract<Nature, { sorte: 'objet' }>; valeur: Donnees; parent: string; chemin: string; /** The field that names the variant, already drawn. */ tait?: string; onChange: (v: Donnees) => void;
}) {
  // The key of a line is nobody's to type; the one of a roll names a skill, and is chosen.
  const champs = nature.champs.filter((c) => c.nom !== tait && c.noeud.const === undefined && (c.nom !== 'cle' || parent === 'jet'));
  const absents = champs.filter((c) => !c.requis && valeur[c.nom] === undefined && seDemande(natureDe(c.noeud)));
  return (
    <div className="sp-groupe">
      {champs.filter((c) => !absents.includes(c)).map((c) => (
        <ChampDonnee key={c.nom} noeud={c.noeud} nom={c.nom} parent={parent} requis={c.requis} chemin={sous(chemin, c.nom)} valeur={valeur[c.nom]}
          onChange={(v) => onChange(avecChamp(valeur, c.nom, v))} />
      ))}
      {absents.length > 0 && (
        <div className="sp-ajouts">
          {absents.map((c) => (
            <Bouton key={c.nom} petit variante="fantome" icone={Plus} onClick={() => onChange(avecChamp(valeur, c.nom, premiereValeur(c.noeud, c.nom)))}>{libelleDe(c.nom, parent)}</Bouton>
          ))}
        </div>
      )}
    </div>
  );
}

/** A new line of a list, with a key of its own when its lines have one: drawn from the name of the list, free among the others. */
export function ligneNeuve(noeud: Noeud, nom: string, lignes: readonly unknown[]): unknown {
  const neuve = valeurInitiale(noeud);
  if (typeof neuve !== 'object' || neuve === null || (neuve as Donnees).cle !== '') return neuve;
  return { ...neuve, cle: cleDepuis(`${nom} ${lignes.length + 1}`, new Set(lignes.map((l) => String((l as Donnees).cle)))) };
}
/** What a group left out starts from once asked for: a list opens with one line. */
function premiereValeur(noeud: Noeud, nom: string): unknown {
  const n = natureDe(noeud);
  return n.sorte === 'liste' ? [ligneNeuve(n.de, nom, [])] : valeurInitiale(noeud);
}

function ChampDonnee({ noeud, valeur, nom, parent, chemin, requis, onChange }: PropsChamp) {
  const { fautes, citables, id } = useContext(Contexte)!;
  const n = natureDe(noeud);
  const libelle = libelleDe(nom, parent);
  const erreur = fautes.get(chemin);
  switch (n.sorte) {
    case 'constante': return null;
    case 'texte': {
      const nature = natureCitee(nom, parent);
      const liste = nature ? citables[nature] : [];
      const cite = liste.find((c) => c.cle === valeur);
      if (nature && seChoisit(nature) && (nature !== 'jet' || liste.length > 0)) {
        const cle = typeof valeur === 'string' ? valeur : '';
        return (
          <Champ etiquette={libelle} erreur={erreur} liste value={cle} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value === '' && !requis ? undefined : e.target.value)}>
            {(!requis || cle === '') && <option value="">{requis ? 'Choisir…' : 'Sans'}</option>}
            {cle !== '' && !cite && <option value={cle}>{cle} (introuvable)</option>}
            {liste.map((c) => <option key={c.cle} value={c.cle}>{c.nom}</option>)}
          </Champ>
        );
      }
      return (
        <div className={n.long ? 'sp-large' : undefined}>
          <Champ etiquette={cite && cite.nom !== cite.cle ? `${libelle} : ${cite.nom}` : libelle} erreur={erreur} zone={n.long} rows={n.long ? 2 : undefined} maxLength={n.max} list={nature ? `${id}-${nature}` : undefined}
            autoComplete="off" value={typeof valeur === 'string' ? valeur : ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === '' && !requis ? undefined : e.target.value)} />
        </div>
      );
    }
    case 'nombre':
      return (
        <Champ etiquette={libelle} erreur={erreur} type="number" min={n.min} max={n.max} value={typeof valeur === 'number' ? valeur : ''}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
      );
    case 'case': {
      const gestes = GESTES[nom];
      if (gestes) {
        return (
          <Champ etiquette={libelle} erreur={erreur} liste value={valeur === false ? 'non' : 'oui'} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value === 'non' ? false : undefined)}>
            <option value="oui">{gestes[0]}</option><option value="non">{gestes[1]}</option>
          </Champ>
        );
      }
      return <div className="sp-case"><Case etiquette={libelle} checked={valeur === true} onChange={(e) => onChange(e.target.checked ? true : requis ? false : undefined)} /></div>;
    }
    case 'choix':
      return (
        <Champ etiquette={libelle} erreur={erreur} liste value={typeof valeur === 'string' ? valeur : ''} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value === '' ? undefined : e.target.value)}>
          {(!requis || valeur === undefined) && <option value="">Sans</option>}
          {n.valeurs.map((v) => <option key={v} value={v}>{libelleValeur(nom, v)}</option>)}
        </Champ>
      );
    case 'objet':
      return (
        <Bloc libelle={libelle} erreur={erreur} onRetirer={requis ? undefined : () => onChange(undefined)}>
          <Groupe nature={n} valeur={(valeur ?? {}) as Donnees} parent={nom} chemin={chemin} onChange={onChange} />
        </Bloc>
      );
    case 'liste': return <Liste nature={n} {...{ noeud, valeur, nom, parent, chemin, requis, onChange }} />;
    case 'variantes':
      return (
        <Bloc libelle={libelle} erreur={erreur} onRetirer={requis ? undefined : () => onChange(undefined)}>
          <Variantes nature={n} valeur={valeur} nom={nom} chemin={chemin} onChange={onChange} />
        </Bloc>
      );
    case 'nul': return <Nullable de={n.de} {...{ noeud, valeur, nom, parent, chemin, requis, onChange }} />;
    case 'brut': return <Brut libelle={libelle} valeur={valeur} erreur={erreur} onChange={onChange} />;
  }
}

/** A group inside the form: its name, its fields under a thin rule. */
function Bloc({ libelle, erreur, onRetirer, children }: { libelle: string; erreur?: string; onRetirer?: () => void; children: React.ReactNode }) {
  return (
    <div className="sp-bloc sp-large" role="group" aria-label={libelle}>
      <div className="sp-bloc-tete">
        <b>{libelle}</b>
        {onRetirer && <BoutonIcone icone={Trash2} etiquette={`Retirer : ${libelle}`} onClick={onRetirer} />}
      </div>
      {children}
      {erreur && <p className="sp-faute">{erreur}</p>}
    </div>
  );
}

function Liste({ nature, valeur, nom, parent, chemin, requis, onChange }: PropsChamp & { nature: Extract<Nature, { sorte: 'liste' }> }) {
  const { fautes } = useContext(Contexte)!;
  const lignes = Array.isArray(valeur) ? (valeur as unknown[]) : [];
  const de = natureDe(nature.de);
  const simple = de.sorte === 'texte' || de.sorte === 'choix' || de.sorte === 'nombre';
  const libelle = libelleDe(nom, parent);
  // An optional list emptied of its last line leaves the data.
  const poser = (l: unknown[]): void => onChange(l.length === 0 && !requis ? undefined : l);
  const changer = (i: number, v: unknown): void => poser(lignes.map((x, j) => (j === i ? (v === undefined ? '' : v) : x)));
  return (
    <div className="sp-bloc sp-large" role="group" aria-label={libelle}>
      <div className="sp-bloc-tete"><b>{libelle}</b></div>
      <ol className={simple ? 'sp-lignes simples' : 'sp-lignes'}>
        {lignes.map((ligne, i) => (
          <li key={i}>
            <div className="sp-ligne-corps">
              {de.sorte === 'objet' ? <Groupe nature={de} valeur={(ligne ?? {}) as Donnees} parent={nom} chemin={sous(chemin, i)} onChange={(v) => changer(i, v)} />
                : de.sorte === 'variantes' ? <Variantes nature={de} valeur={ligne} nom={nom} chemin={sous(chemin, i)} onChange={(v) => changer(i, v)} />
                  : <ChampDonnee noeud={nature.de} valeur={ligne} nom={nom} parent={parent} chemin={sous(chemin, i)} requis onChange={(v) => changer(i, v)} />}
            </div>
            <span className="sp-ligne-gestes">
              <BoutonIcone icone={ArrowUp} etiquette={`Monter la ligne ${i + 1} (${libelle})`} disabled={i === 0} onClick={() => poser(deplacer(lignes, i, -1))} />
              <BoutonIcone icone={ArrowDown} etiquette={`Descendre la ligne ${i + 1} (${libelle})`} disabled={i === lignes.length - 1} onClick={() => poser(deplacer(lignes, i, 1))} />
              <BoutonIcone icone={Trash2} etiquette={`Retirer la ligne ${i + 1} (${libelle})`} onClick={() => poser(lignes.filter((_, j) => j !== i))} />
            </span>
          </li>
        ))}
      </ol>
      {fautes.get(chemin) && <p className="sp-faute">{fautes.get(chemin)}</p>}
      {lignes.length < (nature.max ?? Infinity) && <Bouton petit variante="fantome" icone={Plus} onClick={() => poser([...lignes, ligneNeuve(nature.de, nom, lignes)])}>Ajouter {libelleAjout(nom)}</Bouton>}
    </div>
  );
}

/** A choice between several shapes, then the fields of the one chosen. A shape the page does not know is edited as JSON. */
function Variantes({ nature, valeur, nom, chemin, onChange }: { nature: Extract<Nature, { sorte: 'variantes' }>; valeur: unknown; nom: string; chemin: string; onChange: (v: unknown) => void }) {
  const rang = varianteDe(nature, valeur);
  if (rang < 0) return <Brut libelle="Apporté par un outil (JSON)" valeur={valeur} onChange={onChange} />;
  const n = natureDe(nature.variantes[rang]!.noeud) as Extract<Nature, { sorte: 'objet' }>;
  return (
    <>
      <Champ etiquette={nature.selon === null ? 'Vient de' : libelleDe(nature.selon, nom)} liste value={String(rang)} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(valeurInitiale(nature.variantes[Number(e.target.value)]!.noeud))}>
        {nature.variantes.map((v, i) => <option key={v.cle} value={i}>{libelleValeur(nature.selon, v.cle)}</option>)}
      </Champ>
      <Groupe nature={n} valeur={valeur as Donnees} parent={nom} chemin={chemin} tait={nature.selon ?? undefined} onChange={onChange} />
    </>
  );
}

/** A value that may be `null`, which is a gesture: « retirer ». */
function Nullable({ de, valeur, nom, parent, chemin, onChange }: PropsChamp & { de: Noeud }) {
  const n = natureDe(de);
  return (
    <Bloc libelle={libelleDe(nom, parent)}>
      <Champ etiquette="Geste" liste value={valeur === null ? 'retirer' : 'poser'} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value === 'retirer' ? null : valeurInitiale(de))}>
        <option value="poser">Poser</option><option value="retirer">Retirer</option>
      </Champ>
      {valeur !== null && (n.sorte === 'variantes'
        ? <Variantes nature={n} valeur={valeur} nom={nom} chemin={chemin} onChange={onChange} />
        : <ChampDonnee noeud={de} valeur={valeur} nom={nom} parent={parent} chemin={chemin} requis onChange={onChange} />)}
    </Bloc>
  );
}

/** Free data, as JSON. What does not read is kept in the field, told, and never handed over. */
function Brut({ libelle, valeur, erreur, onChange }: { libelle: string; valeur: unknown; erreur?: string; onChange: (v: unknown) => void }) {
  const { signaler } = useContext(Contexte)!;
  const id = useId();
  const [illisible, setIllisible] = useState(false);
  const dire = useRef(signaler);
  dire.current = signaler;
  useEffect(() => {
    if (!illisible) return;
    dire.current(id, true);
    return () => dire.current(id, false);
  }, [id, illisible]);
  return <TexteJson etiquette={libelle} rows={4} valeur={valeur} erreur={erreur} onChange={onChange} onIllisible={setIllisible} />;
}

/** A value edited as JSON. Written again when the value changes under it (a line that moved), never while it is being typed. */
export function TexteJson({ etiquette, valeur, erreur, rows, onChange, onIllisible }: {
  etiquette: string; valeur: unknown; erreur?: string; rows: number; onChange: (v: unknown) => void; onIllisible: (illisible: boolean) => void;
}) {
  const [texte, setTexte] = useState(() => texteDe(valeur));
  const [illisible, setIllisible] = useState(false);
  const tenu = useRef(JSON.stringify(valeur));
  const noter = (faux: boolean): void => { setIllisible(faux); onIllisible(faux); };
  useEffect(() => {
    if (JSON.stringify(valeur) === tenu.current) return;
    tenu.current = JSON.stringify(valeur);
    setTexte(texteDe(valeur));
    noter(false);
  }, [valeur]); // eslint-disable-line react-hooks/exhaustive-deps
  function taper(suite: string): void {
    setTexte(suite);
    let lu: unknown;
    try { lu = JSON.parse(suite); } catch { return noter(true); }
    noter(false);
    tenu.current = JSON.stringify(lu);
    onChange(lu);
  }
  return (
    <div className="sp-large sp-brut">
      <Champ etiquette={etiquette} zone rows={rows} spellCheck={false} erreur={illisible ? 'ce texte n’est pas du JSON' : erreur} value={texte}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => taper(e.target.value)} />
    </div>
  );
}
