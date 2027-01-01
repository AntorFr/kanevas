// What the editors of a profile and of a combat sheet share: the draft and its saving, the head of the page, the identity of
// the element, the list of what is wrong, and the bar that saves.
import { ArrowLeft, Ellipsis } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router-dom';

import { Alerte, BoiteDialogue, Bouton, Champ, Menu, Pastille, useToasts, type EntreeMenu } from '../../../../ui';
import { direErreur, type AccesCatalogues, type AEcrire, type DonneesDe } from './acces';
import { direChemin } from './champs';
import { ORIGINES, cleDepuis, fautesIdentite, meme, type Brouillon, type Element, type Nature } from './modele';

export interface Atelier<T> {
  b: Brouillon<T>;
  poser: (suite: Partial<Omit<Brouillon<T>, 'donnees'>>) => void;
  donnees: (f: (d: T) => T) => void;
  nouveau: boolean;
  fautes: ReadonlyMap<string, string>;
  modifie: boolean; enCours: boolean; echec: string | null;
  enregistrer: () => void; annuler: () => void;
  bloqueur: ReturnType<typeof useBlocker>;
}

export function useAtelier<N extends Nature>({ nature, acces, element, depart, prises, juger, preparer = (d) => d, onEcrit }: {
  nature: N; acces: AccesCatalogues;
  /** The element edited, `null` for a new one. */
  element: Element<DonneesDe<N>> | null;
  depart: Brouillon<DonneesDe<N>>; prises: ReadonlySet<string>;
  /** What is wrong in the data, by path. */
  juger: (b: Brouillon<DonneesDe<N>>) => Map<string, string>;
  /** The data as they are sent: what an unfinished gesture leaves behind is taken off. */
  preparer?: (d: DonneesDe<N>) => DonneesDe<N>;
  onEcrit: (cle: string, signalements: string[]) => Promise<void>;
}): Atelier<DonneesDe<N>> {
  const [b, setB] = useState(depart);
  const [essaye, setEssaye] = useState(false);
  const [duServeur, setDuServeur] = useState<ReadonlyMap<string, string>>(new Map());
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const quitte = useRef(false);
  /** The draft the last successful saving wrote: the page may not show the saved element yet, and `depart` lags behind it. */
  const ecrit = useRef<Brouillon<DonneesDe<N>> | null>(null);
  const { toast } = useToasts();
  const nouveau = element === null;
  const modifie = !meme(b, depart);
  const jugees = (x: Brouillon<DonneesDe<N>>) => new Map([...fautesIdentite(x, nouveau, prises), ...juger(x)]);
  const fautes = essaye ? new Map([...duServeur, ...jugees(b)]) : new Map<string, string>();

  const changer = (f: (x: Brouillon<DonneesDe<N>>) => Brouillon<DonneesDe<N>>) => { setDuServeur(new Map()); setEchec(null); setB(f); };

  const bloqueur = useBlocker(({ currentLocation: ici, nextLocation: la }) => !quitte.current && modifie && !(ecrit.current !== null && meme(b, ecrit.current)) && (ici.pathname !== la.pathname || ici.search !== la.search));
  useEffect(() => {
    if (!modifie) return;
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [modifie]);

  async function enregistrer() {
    setEssaye(true);
    const envoye = { ...b, nom: b.nom.trim(), resume: b.resume.trim(), donnees: preparer(b.donnees) };
    if (enCours || jugees(envoye).size > 0) return setB(envoye);
    setEnCours(true);
    setEchec(null);
    try {
      const { resume, ...reste } = envoye;
      const r = await acces.ecrire(nature, { ...element?.enveloppe, ...reste, ...(resume === '' ? {} : { resume }) } as AEcrire<N>, element?.version ?? null);
      if (!r.ecrit) return setDuServeur(r.fautes);
      setB(envoye);
      setEssaye(false);
      toast(`« ${envoye.nom} » enregistré`);
      ecrit.current = envoye;
      quitte.current = true;
      await onEcrit(envoye.cle, r.signalements);
    } catch (e) {
      setEchec(direErreur(e));
    } finally {
      quitte.current = false;
      setEnCours(false);
    }
  }
  return {
    b, poser: (suite) => changer((x) => ({ ...x, ...suite })), donnees: (f) => changer((x) => ({ ...x, donnees: f(x.donnees) })),
    nouveau, fautes, modifie, enCours, echec, enregistrer: () => void enregistrer(), annuler: () => { setEssaye(false); changer(() => depart); }, bloqueur,
  };
}

/** The badges of an element: where it comes from, and whether the players may see it. */
export function Marques({ e }: { e: Pick<Element<unknown>, 'origine' | 'masque'> }) {
  return (
    <>
      <Pastille sens={e.origine === 'retire' ? 'danger' : e.origine === 'systeme' ? 'neutre' : 'accent'}>{ORIGINES[e.origine]}</Pastille>
      {e.masque && <Pastille sens="mj">Masqué aux joueurs</Pastille>}
    </>
  );
}

/** The page of an editor around its sections (`children`) and what stands beside them (`cote`). */
export function PageAtelier<T>({ a, element, titreNeuf, retour, onRetour, entrees, avis, cote, children }: {
  a: Atelier<T>; element: Element<T> | null; titreNeuf: string; retour: string; onRetour: () => void; entrees: EntreeMenu[];
  /** What the server said of the last saving, all the same. */
  avis: readonly string[]; cote: ReactNode; children: ReactNode;
}) {
  const { b, fautes, bloqueur } = a;
  // The list of faults takes the focus of whoever asked to save; it never moves while they correct.
  const liste = useRef<HTMLDivElement>(null);
  const alertes = fautes.size;
  const avant = useRef(0);
  useEffect(() => { if (avant.current === 0 && alertes > 0) liste.current?.focus(); avant.current = alertes; }, [alertes]);
  const dites = useMemo(() => [...fautes].map(([chemin, texte]) => ({ chemin, ou: direChemin(chemin, { ...(b.donnees as object), nom: b.nom, cle: b.cle }), texte })), [fautes, b]);
  return (
    <div className="page-liste cat-page">
      <button type="button" className="lien-retour cat-retour" onClick={onRetour}><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />{retour}</button>
      <header className="tete-liste">
        <h1>{a.nouveau ? titreNeuf : element!.nom}</h1>
        {element && <Marques e={element} />}
        {entrees.length > 0 && <Menu icone={Ellipsis} etiquette="Autres gestes" entrees={entrees} />}
      </header>
      {element?.origine === 'systeme' && <Alerte sens="avertissement">Cet élément vient du système de jeu. L’enregistrer ici crée la version de cet univers ; celle du système ne bouge pas.</Alerte>}
      {avis.length > 0 && <Alerte sens="avertissement">Enregistré, avec des réserves : {avis.join(' ; ')}.</Alerte>}
      <div className="cat-colonnes">
        <div className="cat-corps">{children}</div>
        <aside className="cat-cote">{cote}</aside>
      </div>
      {alertes > 0 && (
        <div className="cat-a-corriger" ref={liste} tabIndex={-1} role="alert">
          <p>{alertes === 1 ? 'Rien n’est enregistré : une chose à corriger.' : `Rien n’est enregistré : ${alertes} choses à corriger.`}</p>
          <ul>{dites.map((f) => <li key={f.chemin}><strong>{f.ou}</strong> : {f.texte}</li>)}</ul>
        </div>
      )}
      {a.echec && <Alerte>{a.echec}</Alerte>}
      <div className="cat-barre">
        <Bouton variante="principal" ecrit enCours={a.enCours} disabled={!a.nouveau && !a.modifie} onClick={a.enregistrer}>Enregistrer</Bouton>
        <Bouton disabled={!a.modifie || a.enCours} onClick={a.annuler}>Annuler les modifications</Bouton>
        <span role="status">{a.modifie ? 'Modifications non enregistrées' : ''}</span>
      </div>
      {bloqueur.state === 'blocked' && (
        <BoiteDialogue titre="Quitter sans enregistrer ?" texte="Les modifications de cette page seront perdues." action="Quitter sans enregistrer" annulation="Rester" sansEcriture onConfirmer={() => bloqueur.proceed()} onFermer={() => bloqueur.reset()} />
      )}
    </div>
  );
}

export function Section({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return <section className="cat-section" aria-label={titre}><h2>{titre}</h2>{aide && <p className="cat-aide">{aide}</p>}{children}</section>;
}

/** The name, the key of a new element, the summary. */
export function Identite<T>({ a, prises }: { a: Atelier<T>; prises: ReadonlySet<string> }) {
  const { b, poser, nouveau, fautes } = a;
  const suit = useRef(true);
  return (
    <div className="cat-grille">
      <Champ etiquette="Nom" value={b.nom} maxLength={200} erreur={fautes.get('nom')}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => poser({ nom: e.target.value, ...(nouveau && suit.current ? { cle: cleDepuis(e.target.value, prises) } : {}) })} />
      {nouveau && (
        <Champ etiquette="Clé (ne changera plus)" value={b.cle} maxLength={64} erreur={fautes.get('cle')}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => { suit.current = e.target.value === ''; poser({ cle: e.target.value }); }} />
      )}
      <Champ etiquette="Résumé" value={b.resume} maxLength={2000} placeholder="Une ligne, pour les listes" erreur={fautes.get('resume')} onChange={(e: React.ChangeEvent<HTMLInputElement>) => poser({ resume: e.target.value })} />
    </div>
  );
}
