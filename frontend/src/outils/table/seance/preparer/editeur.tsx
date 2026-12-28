import { ArrowLeft, Copy, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import type { ElementPose } from '../../../../../../src/outils/table/seance/portes';
import { Alerte, BoiteDialogue, Bouton, Champ, Chargement, ErreurChargement, Segments } from '../../../../ui';
import type { PorteurElements } from '../donnees/port';
import { citables, estDuSocle, fautesDe, formeDe, libelleGenre, noeudDuGenre, nomDElement, valeurInitiale, type Donnees } from './champs';
import { cleDepuis, elementAPoser } from './composition';
import { titreScenario, useGeste, usePage } from './contexte';
import { Formulaire, TexteJson } from './formulaire';
import { useSectionsDuPorteur } from './sections';
import { direErreur } from './textes';

type Saisie = React.ChangeEvent<HTMLInputElement>;
type Choix = React.ChangeEvent<HTMLSelectElement>;

/** What the editor opens on: an element of a list (`cle` as that list knows it), or a new one (`cle: null`) with what it starts from. */
export interface Depart { porteur: PorteurElements; cle: string | null; genre: string; section?: string | null; donnees?: Donnees; forme?: number }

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
  useEffect(() => {
    let actif = true;
    setEchec(null);
    acces.lireElements(JSON.parse(liste) as PorteurElements).then((l) => { if (actif) setVoisins(l.elements); }, (e: unknown) => { if (actif) setEchec(direErreur(e)); });
    return () => { actif = false; };
  }, [acces, liste, essai]);
  if (echec) return <ErreurChargement texte={echec} onReessayer={() => setEssai((n) => n + 1)} />;
  if (!voisins) return <Chargement texte="Lecture de l’élément…" />;
  const lu = cle === null ? null : voisins.find((e) => e.cle === cle);
  if (lu === undefined) return <Alerte action={<Bouton petit onClick={() => props.onFermer()}>Voir les éléments</Bouton>}>Cet élément n’existe plus.</Alerte>;
  return <EditeurLu key={lu ? `${lu.cle} ${lu.version}` : 'neuf'} {...props} lu={lu} voisins={voisins} onRelire={() => setEssai((n) => n + 1)} />;
}

/** The editor once its element is read: the form, or the same data as JSON; nothing is sent while something in it is known to be wrong. */
export function EditeurLu({ depart, lu, voisins, onFermer, onDupliquer, onRelire }: {
  depart: Depart; lu: ElementPaquet | null; voisins: readonly ElementPaquet[]; onFermer: (cle?: string) => void; onDupliquer?: (d: Depart) => void; onRelire: () => void;
}) {
  const { acces, lecture, emportee, relire, noterBrouillon } = usePage();
  const { porteur, genre } = depart;
  const initiales = useMemo((): Donnees => lu?.donnees ?? depart.donnees ?? (estDuSocle(genre) ? (valeurInitiale(noeudDuGenre(genre, {})) as Donnees) : {}), [lu, depart, genre]);
  const [donnees, setDonnees] = useState(initiales);
  const [section, setSection] = useState(lu ? lu.section : depart.section ?? null);
  const [cleEcrite, setCleEcrite] = useState<string | null>(null);
  const [mode, setMode] = useState<'formulaire' | 'json'>(Object.keys(initiales).length === 0 ? 'json' : 'formulaire');
  const [illisible, setIllisible] = useState(false);
  const [montrees, setMontrees] = useState(false);
  const [perime, setPerime] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);
  const geste = useGeste();
  const retirer = useGeste();
  const tete = useRef<HTMLHeadingElement>(null);
  const sections = useSectionsDuPorteur(porteur);

  const prises = useMemo(() => new Set(voisins.map((e) => e.cle)), [voisins]);
  const cle = lu?.cle ?? cleEcrite ?? cleDepuis(nomDElement({ cle: genre.split('/').at(-1)!, donnees }), prises);
  const cleBonne = /^[a-z0-9][a-z0-9-]{0,63}$/.test(cle) && (lu !== null || !prises.has(cle));
  const fautes = useMemo(() => fautesDe(genre, donnees), [genre, donnees]);
  const change = section !== (lu ? lu.section : depart.section ?? null) || JSON.stringify(donnees) !== JSON.stringify(initiales);
  const ferme = emportee && 'seance' in porteur;

  const dire = useRef(noterBrouillon);
  dire.current = noterBrouillon;
  useEffect(() => { dire.current(change && !ferme); return () => dire.current(false); }, [change, ferme]);
  useEffect(() => { tete.current?.focus(); }, []);

  // As the page names it: behind the prefix of its scenario.
  const prefixe = 'scenario' in porteur ? lecture.scenarios.find((s) => s.fiche === porteur.scenario)?.prefixe ?? '' : '';
  const nomLu = prefixe === '' ? cle : `${prefixe}.${cle}`;

  async function enregistrer(): Promise<void> {
    if (illisible || fautes.size > 0 || !cleBonne) { setMontrees(true); return; }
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
        {!lu && <Champ etiquette="Clé" value={cle} maxLength={64} erreur={montrees && !cleBonne ? (prises.has(cle) ? 'cette clé est déjà prise' : 'lettres minuscules, chiffres et tirets') : undefined} onChange={(e: Saisie) => setCleEcrite(e.target.value)} />}
      </div>
      <Segments legende="Façon d’écrire" valeur={mode} options={[{ valeur: 'formulaire', libelle: 'Formulaire' }, { valeur: 'json', libelle: 'JSON' }]} onChange={(m) => { if (!illisible) setMode(m); }} />
      {mode === 'formulaire'
        ? <Formulaire noeud={noeudDuGenre(genre, estDuSocle(genre) ? donnees : initiales)} genre={genre} donnees={donnees} fautes={montrees ? fautes : AUCUNE} citables={citables(lecture.preparation, voisins)} onChange={setDonnees} onIllisible={setIllisible} />
        : <TexteJson etiquette="Données de l’élément" rows={18} valeur={donnees} onChange={(v) => setDonnees(v as Donnees)} onIllisible={setIllisible} />}
      </fieldset>
      {montrees && illisible && <Alerte>Un texte JSON ne se lit pas : corrigez-le avant d’enregistrer.</Alerte>}
      {montrees && !illisible && faute && <Alerte>{fautes.size === 1 ? 'Un champ est à corriger' : `${fautes.size} champs sont à corriger`}{mode === 'json' || faute[0] === '' ? ` (${faute[0] || 'données'} : ${faute[1]})` : ''}.</Alerte>}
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
