import { ArrowLeft, Copy, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import type { ElementPose } from '../../../../../../src/outils/table/seance/portes';
import { Alerte, BoiteDialogue, Bouton, Champ, Chargement, ErreurChargement } from '../../../../ui';
import type { PorteurElements } from '../donnees/port';
import { OUTILS_SEANCE, type FormulaireGenre } from '../modules';
import { citables, estDuSocle, fautesDe, formeDe, genresApportes, libelleGenre, noeudDuGenre, nomDElement, valeurInitiale, type Citable, type Donnees } from './champs';
import { cleDepuis, elementAPoser } from './composition';
import { titreScenario, useGeste, usePage } from './contexte';
import { Formulaire } from './formulaire';
import { useSectionsDuPorteur } from './sections';
import { direErreur } from './textes';

type Choix = React.ChangeEvent<HTMLSelectElement>;

/** What the editor opens on: an element of a list (`cle` as that list knows it), or a new one (`cle: null`) with what it starts from. */
export interface Depart { porteur: PorteurElements; cle: string | null; genre: string; section?: string | null; donnees?: Donnees; forme?: number }

/** The form of the genre, when a tool of the page brings one: `undefined` when none does, `null` while it loads. */
function useFormulaireApporte(genre: string, essai: number): FormulaireGenre | null | undefined | 'echec' {
  const apporte = genresApportes().find((g) => g.genre === genre);
  const [lu, setLu] = useState<FormulaireGenre | null | 'echec'>(null);
  useEffect(() => {
    if (!apporte) return;
    let actif = true;
    setLu(null);
    apporte.charger().then((f) => { if (actif) setLu(f); }, () => { if (actif) setLu('echec'); });
    return () => { actif = false; };
  }, [apporte, essai]);
  return apporte ? lu : undefined;
}
/** The rolls the tools of the page can name; empty while they are read, or when nobody could. */
function useJets(univers: number, utile: boolean): Citable[] {
  const [jets, setJets] = useState<Citable[]>([]);
  useEffect(() => {
    if (!utile) return;
    let actif = true;
    void Promise.all(OUTILS_SEANCE.map((o) => o.jetsCitables?.(univers).catch(() => []) ?? [])).then((l) => { if (actif) setJets(l.flat()); });
    return () => { actif = false; };
  }, [univers, utile]);
  return jets;
}

/**
 * One element, whole. It is read again from the list that carries it: the preparation of a session puts a prefix before the
 * keys an annex scenario cites, and those must not be written into the scenario.
 */
export function Editeur(props: { depart: Depart; onFermer: (cle?: string) => void; onDupliquer?: (d: Depart) => void }) {
  const { acces } = usePage();
  const { porteur, cle } = props.depart;
  const [voisins, setVoisins] = useState<ElementPaquet[] | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const liste = JSON.stringify(porteur);
  const apporte = useFormulaireApporte(props.depart.genre, essai);
  useEffect(() => {
    let actif = true;
    setEchec(null);
    acces.lireElements(JSON.parse(liste) as PorteurElements).then((l) => { if (actif) setVoisins(l.elements); }, (e: unknown) => { if (actif) setEchec(direErreur(e)); });
    return () => { actif = false; };
  }, [acces, liste, essai]);
  if (echec || apporte === 'echec') return <ErreurChargement texte={echec ?? 'Le formulaire de cet élément n’a pas pu être chargé.'} onReessayer={() => setEssai((n) => n + 1)} />;
  if (!voisins || apporte === null) return <Chargement texte="Lecture de l’élément…" />;
  const lu = cle === null ? null : voisins.find((e) => e.cle === cle);
  if (lu === undefined) return <Alerte action={<Bouton petit onClick={() => props.onFermer()}>Voir les éléments</Bouton>}>Cet élément n’existe plus.</Alerte>;
  return <EditeurLu key={lu ? `${lu.cle} ${lu.version}` : 'neuf'} {...props} apporte={apporte} lu={lu} voisins={voisins} onRelire={() => setEssai((n) => n + 1)} />;
}

/** The longest key a line of an element that opens an episode is given, with the dot before it: together they name a participant. */
const PLACE_DES_LIGNES = 21;

/**
 * The editor once its element is read: the form its genre brings (`apporte`), else the one drawn from its schema. Its key is
 * drawn from its name and never typed. Nothing is sent while something in it is known to be wrong.
 */
export function EditeurLu({ depart, apporte, lu, voisins, onFermer, onDupliquer, onRelire }: {
  depart: Depart; apporte?: FormulaireGenre; lu: ElementPaquet | null; voisins: readonly ElementPaquet[]; onFermer: (cle?: string) => void; onDupliquer?: (d: Depart) => void; onRelire: () => void;
}) {
  const { univers, acces, lecture, emportee, relire, noterBrouillon } = usePage();
  const { porteur, genre } = depart;
  const initiales = useMemo((): Donnees => lu?.donnees ?? depart.donnees ?? apporte?.depart() ?? (estDuSocle(genre) ? (valeurInitiale(noeudDuGenre(genre, {})) as Donnees) : {}), [lu, depart, genre, apporte]);
  const [donnees, setDonnees] = useState(initiales);
  const [section, setSection] = useState(lu ? lu.section : depart.section ?? null);
  const [illisible, setIllisible] = useState(false);
  const [montrees, setMontrees] = useState(false);
  const [perime, setPerime] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);
  const geste = useGeste();
  const retirer = useGeste();
  const tete = useRef<HTMLHeadingElement>(null);
  const sections = useSectionsDuPorteur(porteur);

  const prises = useMemo(() => new Set(voisins.map((e) => e.cle)), [voisins]);
  // As the page names it: behind the prefix of its scenario.
  const prefixe = 'scenario' in porteur ? lecture.scenarios.find((s) => s.fiche === porteur.scenario)?.prefixe ?? '' : '';
  const longueur = apporte ? 64 - PLACE_DES_LIGNES - (prefixe === '' ? 0 : prefixe.length + 1) : 64;
  const mot = genre.split('/').at(-1)!;
  const cle = lu?.cle ?? (cleDepuis(nomDElement({ cle: mot, donnees }), prises, longueur) || cleDepuis(mot, prises, longueur));
  const fautes = useMemo(() => (apporte ? apporte.fautes(donnees, lecture.preparation) : fautesDe(genre, donnees)), [apporte, genre, donnees, lecture.preparation]);
  const jets = useJets(univers, !apporte);
  const change = section !== (lu ? lu.section : depart.section ?? null) || JSON.stringify(donnees) !== JSON.stringify(initiales);
  const ferme = emportee && 'seance' in porteur;

  const dire = useRef(noterBrouillon);
  dire.current = noterBrouillon;
  useEffect(() => { dire.current(change && !ferme); return () => dire.current(false); }, [change, ferme]);
  useEffect(() => { tete.current?.focus(); }, []);

  const nomLu = prefixe === '' ? cle : `${prefixe}.${cle}`;

  async function enregistrer(): Promise<void> {
    if (illisible || fautes.size > 0) { setMontrees(true); return; }
    setPerime(null);
    const { section: _avant, position: _place, ...reste } = lu ? elementAPoser(lu) : { cle, genre, forme: depart.forme ?? formeDe(genre) } as ElementPose;
    const pose: ElementPose = { ...reste, donnees, ...(lu ? { position: lu.position } : {}), ...(section === null ? {} : { section }) };
    let refuse = false;
    const ecrit = await geste.faire(async () => {
      const rapport = await acces.poserElements(porteur, [pose]);
      if (rapport.refusees > 0) { refuse = true; setPerime(rapport.refus[0]?.message ?? 'Cet élément a changé entre-temps.'); return; }
      dire.current(false);
      await relire();
    });
    if (ecrit && !refuse) onFermer(lu ? undefined : nomLu);
  }

  const titre = lu ? nomDElement(lu, lecture.preparation) : `Nouvel élément : ${libelleGenre(genre).toLowerCase()}`;
  const faute = [...fautes][0];
  return (
    <section className="sp-section sp-editeur" aria-labelledby="sp-editeur">
      <Bouton petit variante="fantome" icone={ArrowLeft} onClick={() => onFermer()}>Tous les éléments</Bouton>
      <div className="sp-section-tete">
        <h2 id="sp-editeur" tabIndex={-1} ref={tete}>{titre}</h2>
        {lu && onDupliquer && <Bouton petit icone={Copy} onClick={() => onDupliquer({ porteur, cle: null, genre, section, donnees, forme: lu.forme })}>Dupliquer</Bouton>}
        {lu && !ferme && <Bouton petit variante="danger" icone={Trash2} ecrit onClick={() => { retirer.oublier(); setSuppression(true); }}>Supprimer</Bouton>}
      </div>
      <p className="sp-aide">
        {libelleGenre(genre)} · {'seance' in porteur ? 'propre à cette séance' : `du scénario « ${titreScenario(lecture, porteur.scenario)} », partagé par toutes les séances qui le jouent`}{lu && <> · <code>{lu.cle}</code></>}
      </p>
      {ferme && <Alerte sens="avertissement">La séance se joue sur un appareil : ses propres éléments se modifient à son retour.</Alerte>}
      <fieldset className="sp-saisie" disabled={ferme}>
      <div className="sp-champs-tete">
        <Champ etiquette="Scène" liste value={section ?? ''} onChange={(e: Choix) => setSection(e.target.value === '' ? null : e.target.value)}>
          <option value="">Aucune : toute la séance</option>
          {section !== null && !sections.some((s) => s.cle === section) && <option value={section}>{section}</option>}
          {sections.map((s) => <option key={s.cle} value={s.cle}>{s.titre}</option>)}
        </Champ>
      </div>
      {apporte
        ? <apporte.Formulaire univers={univers} donnees={donnees} fautes={montrees ? fautes : AUCUNE} preparation={lecture.preparation} voisins={voisins} onChange={setDonnees} />
        : <Formulaire noeud={noeudDuGenre(genre, estDuSocle(genre) ? donnees : initiales)} genre={genre} donnees={donnees} fautes={montrees ? fautes : AUCUNE} citables={citables(lecture.preparation, voisins, jets)} onChange={setDonnees} onIllisible={setIllisible} />}
      </fieldset>
      {montrees && illisible && <Alerte>Un réglage écrit à la main ne se lit pas : corrigez-le avant d’enregistrer.</Alerte>}
      {montrees && !illisible && faute && <Alerte>{faute[0] === '' ? `À corriger : ${faute[1]}` : fautes.size === 1 ? 'Un champ est à corriger' : `${fautes.size} champs sont à corriger`}.</Alerte>}
      {geste.erreur && <Alerte>{geste.erreur}</Alerte>}
      {perime && <Alerte action={<Bouton petit onClick={onRelire}>Relire l’élément (vos changements ici sont perdus)</Bouton>}>{perime}</Alerte>}
      {!ferme && (
        <div className="sp-pied">
          <Bouton onClick={() => onFermer()}>Annuler</Bouton>
          <Bouton variante="principal" ecrit enCours={geste.enCours} disabled={lu !== null && !change} onClick={() => void enregistrer()}>{lu ? 'Enregistrer' : 'Créer l’élément'}</Bouton>
        </div>
      )}
      {suppression && lu && (
        <BoiteDialogue titre={`Supprimer « ${nomDElement(lu, lecture.preparation)} » ?`} texte={'seance' in porteur ? 'Il disparaît de cette séance.' : 'Il disparaît du scénario, donc de toutes les séances qui le jouent.'}
          action="Supprimer l’élément" enCours={retirer.enCours} onFermer={() => setSuppression(false)}
          onConfirmer={() => void retirer.faire(async () => { await acces.retirerElement(porteur, lu.cle); dire.current(false); await relire(); }, 'Élément supprimé').then((ok) => { if (ok) onFermer(); })}>
          {retirer.erreur && <Alerte>{retirer.erreur}</Alerte>}
        </BoiteDialogue>
      )}
    </section>
  );
}
const AUCUNE: ReadonlyMap<string, string> = new Map();
