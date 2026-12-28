import { ArrowDown, ArrowUp, CircleAlert, Plus } from 'lucide-react';
import { useState } from 'react';

import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import { Alerte, BoiteDialogue, Bouton, BoutonIcone, Champ, Pastille } from '../../../../ui';
import type { PorteurElements } from '../donnees/port';
import { GENRES_PROPOSES, estDuSocle, libelleGenre, nomDElement } from './champs';
import { echanger, elementDuManque, scenarioDeSection, sectionNue, situer, type ElementSitue } from './composition';
import { titreScenario, useGeste, usePage, type Lecture } from './contexte';
import { Editeur, type Depart } from './editeur';

type Choix = React.ChangeEvent<HTMLSelectElement>;

/** The elements under one heading: those of a scene, those of the whole session, those of a section no scene cites. */
export interface GroupeElements { cle: string; titre: string; section: string | null; elements: ElementPaquet[] }

/** The elements grouped as they are played: scene by scene, then those of no scene, then those the session does not show. */
export function grouper(l: Pick<Lecture, 'preparation'>, genre = ''): GroupeElements[] {
  const { scenes, elements } = l.preparation;
  const gardes = elements.filter((e) => genre === '' || e.genre === genre);
  const vues = new Set<string>();
  const parScene = scenes.flatMap((s): GroupeElements[] => {
    // Two scenes may cite one section: its elements are listed once, under the first.
    if (s.section === null || vues.has(s.section)) return [];
    vues.add(s.section);
    return [{ cle: `scene:${s.cle}`, titre: s.titre, section: s.section, elements: gardes.filter((e) => e.section === s.section) }];
  });
  const hors = [...new Set(gardes.flatMap((e) => (e.section !== null && !vues.has(e.section) ? [e.section] : [])))];
  return [
    ...parScene,
    { cle: 'seance', titre: 'Toute la séance', section: null, elements: gardes.filter((e) => e.section === null) },
    ...hors.map((section) => ({ cle: `section:${section}`, titre: `Hors des scènes de la séance : ${section}`, section, elements: gardes.filter((e) => e.section === section) })),
  ].filter((g) => g.elements.length > 0 || (genre === '' && g.cle.startsWith('scene:')));
}

const memePorteur = (a: PorteurElements, b: PorteurElements): boolean => JSON.stringify(a) === JSON.stringify(b);
const porteurDit = (l: Lecture, s: ElementSitue): string | null =>
  'seance' in s.porteur ? 'Propre à la séance' : s.cle === s.element.cle ? null : titreScenario(l, s.porteur.scenario);

/** The elements of the session, scene by scene, or the one the address opens. */
export function Elements({ ouvert }: { ouvert: string | null }) {
  const page = usePage();
  const { lecture, emportee, aller } = page;
  const [genre, setGenre] = useState('');
  const [creation, setCreation] = useState<string | null | undefined>(undefined);
  const [depart, setDepart] = useState<Depart | null>(null);
  const { seance, scenarios, propres, preparation: { elements, manques } } = lecture;
  const situe = (e: ElementPaquet): ElementSitue | null => situer(e, seance.cle, propres, scenarios);

  if (depart) return <Editeur key={`neuf ${JSON.stringify(depart.porteur)}`} depart={depart} onFermer={(cle) => aller({ onglet: 'elements', ...(cle ? { element: cle } : {}) }, () => setDepart(null))} />;
  if (ouvert !== null) {
    const element = elements.find((e) => e.cle === ouvert);
    const place = element ? situe(element) : null;
    if (!element || !place) {
      return <Alerte action={<Bouton petit onClick={() => aller({ onglet: 'elements' })}>Voir les éléments</Bouton>}>« {ouvert} » n’est pas un élément de cette séance.</Alerte>;
    }
    return (
      <Editeur key={ouvert} depart={{ porteur: place.porteur, cle: place.cle, genre: element.genre }} onFermer={() => aller({ onglet: 'elements' })}
        onDupliquer={(d) => aller({ onglet: 'elements' }, () => setDepart(d))} />
    );
  }

  const aCorriger = new Set(manques.flatMap((m) => elementDuManque(m, elements)?.cle ?? []));
  const genres = [...new Set(elements.map((e) => e.genre))];
  const groupes = grouper(lecture, genre);
  return (
    <section className="sp-section" aria-labelledby="sp-elements">
      <div className="sp-section-tete">
        <h2 id="sp-elements">Éléments</h2>
        {genres.length > 1 && (
          <span className="sp-filtre">
            <Champ etiquette="Montrer" liste value={genre} onChange={(e: Choix) => setGenre(e.target.value)}>
              <option value="">Tous les genres</option>
              {genres.map((g) => <option key={g} value={g}>{libelleGenre(g)}</option>)}
            </Champ>
          </span>
        )}
        <Bouton petit icone={Plus} ecrit onClick={() => setCreation(null)}>Nouvel élément</Bouton>
      </div>
      {elements.length === 0 && <p className="sp-vide">Aucun élément. Ce sont les hôtes, les obstacles, les compteurs, les images et les actions que la table montre pendant une scène.</p>}
      {groupes.map((g) => <Groupe key={g.cle} groupe={g} aCorriger={aCorriger} filtre={genre !== ''} situe={situe} onAjouter={() => setCreation(g.section)} />)}
      {creation !== undefined && <NouvelElement section={creation} emportee={emportee} onFermer={() => setCreation(undefined)} onChoisir={(d) => { setCreation(undefined); setDepart(d); }} />}
    </section>
  );
}

function Groupe({ groupe, aCorriger, filtre, situe, onAjouter }: { groupe: GroupeElements; aCorriger: ReadonlySet<string>; filtre: boolean; situe: (e: ElementPaquet) => ElementSitue | null; onAjouter: () => void }) {
  const { acces, lecture, emportee, relire, aller } = usePage();
  const geste = useGeste();
  const situes = groupe.elements.map((element) => ({ element, place: situe(element) }));
  /** The one a line may trade places with: the next one, that way, of the same list. */
  const voisin = (i: number, sens: -1 | 1): ElementSitue | undefined => {
    const place = situes[i]!.place;
    for (let j = i + sens; place && j >= 0 && j < situes.length; j += sens) {
      const autre = situes[j]!.place;
      if (autre && memePorteur(autre.porteur, place.porteur)) return autre;
    }
    return undefined;
  };
  const bouger = (a: ElementSitue, b: ElementSitue): Promise<boolean> => geste.faire(async () => {
    const { elements, empreinte } = await acces.lireElements(a.porteur);
    const poses = echanger(elements, a.cle, b.cle);
    if (poses.length > 0) await acces.poserElements(a.porteur, poses, empreinte);
    await relire();
  }, 'Éléments réordonnés', relire);
  return (
    <div className="sp-groupe-elements" role="group" aria-label={groupe.titre}>
      <div className="sp-groupe-tete">
        <h3>{groupe.titre}</h3>
        <Bouton petit variante="fantome" icone={Plus} ecrit aria-label={`Ajouter un élément à « ${groupe.titre} »`} onClick={onAjouter}>Ajouter</Bouton>
      </div>
      {geste.erreur && <Alerte>{geste.erreur}</Alerte>}
      {situes.length === 0 ? <p className="sp-vide">Rien encore : la scène n’a que son texte.</p> : (
        <ul className="sp-liste">
          {situes.map(({ element: e, place }, i) => {
            const nom = nomDElement(e, lecture.preparation);
            const [haut, bas] = [voisin(i, -1), voisin(i, 1)];
            const fige = !place || filtre || geste.enCours || (emportee && 'seance' in place.porteur);
            const origine = place && porteurDit(lecture, place);
            return (
              <li key={e.cle}>
                <button type="button" className="sp-element" onClick={() => aller({ onglet: 'elements', element: e.cle })}>
                  <span className="sp-genre">{libelleGenre(e.genre)}</span>
                  <span className="sp-nom">{nom}{(origine || nom !== e.cle) && <small>{origine ? `${origine} · ` : ''}<code>{e.cle}</code></small>}</span>
                </button>
                {aCorriger.has(e.cle) && <Pastille sens="danger" icone={CircleAlert}>À corriger</Pastille>}
                <span className="sp-gestes">
                  <BoutonIcone icone={ArrowUp} etiquette={`Monter « ${nom} »`} ecrit disabled={fige || !haut} onClick={() => void bouger(place!, haut!)} />
                  <BoutonIcone icone={ArrowDown} etiquette={`Descendre « ${nom} »`} ecrit disabled={fige || !bas} onClick={() => void bouger(place!, bas!)} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const AUTRE = 'autre';

/** What a new element is, and where it lives: its genre, and the scenario or the session that carries it. */
function NouvelElement({ section, emportee, onChoisir, onFermer }: { section: string | null; emportee: boolean; onChoisir: (d: Depart) => void; onFermer: () => void }) {
  const { lecture } = usePage();
  const { scenarios, seance, preparation: { elements } } = lecture;
  const [genre, setGenre] = useState<string>('hote');
  const [autre, setAutre] = useState('');
  const deLaScene = section === null ? undefined : scenarioDeSection(section, scenarios);
  const lisibles = scenarios.filter((s) => s.fiche !== null);
  const [porteur, setPorteur] = useState(deLaScene?.fiche ?? lisibles[0]?.fiche ?? '');
  const apportes = [...new Set(elements.filter((e) => !estDuSocle(e.genre)).map((e) => e.genre))];

  function choisir(): void {
    const s = lisibles.find((x) => x.fiche === porteur);
    const choisi = genre === AUTRE ? autre.trim() : genre;
    // Of a genre a tool brings, the page knows the shape by an element already there: the new one starts from it.
    const modele = elements.find((e) => e.genre === choisi && !estDuSocle(choisi));
    onChoisir({
      porteur: s ? { scenario: s.fiche! } : { seance: seance.cle }, cle: null, genre: choisi,
      section: section === null || (s && s !== deLaScene) ? null : s ? sectionNue(section, s.prefixe) : section,
      ...(modele ? { donnees: modele.donnees, forme: modele.forme } : {}),
    });
  }
  return (
    <BoiteDialogue variante="principale" icone={Plus} formulaire focusChamp titre="Nouvel élément" texte="Dans un scénario, il sert à toutes les séances qui le jouent ; dans la séance, à elle seule."
      action="Continuer" sansEcriture desactive={(genre === AUTRE && !/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/.test(autre.trim())) || (porteur === '' && emportee)} onConfirmer={choisir} onFermer={onFermer}>
      <Champ etiquette="Genre" liste value={genre} onChange={(e: Choix) => setGenre(e.target.value)}>
        {GENRES_PROPOSES.map((g) => <option key={g.genre} value={g.genre}>{g.libelle}</option>)}
        {apportes.map((g) => <option key={g} value={g}>{libelleGenre(g)}</option>)}
        <option value={AUTRE}>Un autre, apporté par un outil…</option>
      </Champ>
      {genre === AUTRE && <Champ etiquette="Clé du genre" value={autre} maxLength={64} placeholder="outil/genre" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAutre(e.target.value)} />}
      <Champ etiquette="Il appartient à" liste value={porteur} onChange={(e: Choix) => setPorteur(e.target.value)}>
        {lisibles.map((s) => <option key={s.fiche} value={s.fiche!}>{titreScenario(lecture, s.fiche)}</option>)}
        {!emportee && <option value="">Cette séance seulement</option>}
      </Champ>
    </BoiteDialogue>
  );
}
