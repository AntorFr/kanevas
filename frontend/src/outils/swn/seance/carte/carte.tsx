import { ArrowLeft, Eraser, Eye, Layers, Pointer, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

import type { CoeurCarte } from '../../../../../../src/outils/swn/carte/coeur';
import { lecteurCarte } from '../../../../../../src/outils/swn/carte/lecteur';
import type { PaquetGalaxie } from '../../../../../../src/outils/swn/carte/paquet';
import { ContexteSurface, type ContexteSurface as Surface } from '../../../../cadre/surface';
import { useCoquille } from '../../../table/seance/coquille/etat';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { BlocTable, ChampTable, Coche, MjSeul, ToucheTable } from '../../../table/seance/ui';
import { CarteHex } from '../../galaxie/Carte';
import CarteSysteme from '../../galaxie/CarteSysteme';
import { FournisseurEdition } from '../../galaxie/Edition';
import '../../galaxie/galaxie.css';
import { ContexteSourceCarte, type SourceCarte } from '../../galaxie/source-carte';
import type { InterieurSysteme, Selection, SortieSysteme, VueBlocs, VueGalaxie } from '../../galaxie/types';
import './carte.css';
import { useCarte } from './donnees';
import { DoigtDuMj, useDoigt } from './doigt';
import { FicheDuLieu, Rang } from './fiche';
import { chercherLieux, cleEtoile, cleGalaxie, cleInterieure, ficheLieu, lieuDeLHexagone, lireCle, lireLieu, mondeCarte, viser, type CleLieu, type Hexagone, type Lieu, type MondeCarte, type Visee } from './lieux';
import { pointageDe, useMemoireCarte, type Calques } from './memoire';
import { tenirCadrage, useMontrerCarte, type MontrerCarte } from './montrer';
import './pointage.css';
import { DUREE_REPERE_MS } from './pointage';

/** The maps fill the place they are given, as in the frame of a surface, and add no command to the row of that frame. */
const CADRE: Surface = { noeuds: { modes: null, outil: null, panneaux: null, bandeaux: null, centre: null }, declarer: () => undefined };
const rien = () => undefined;
const AUCUN: Hexagone[] = [];
interface Point { x: number; y: number }

/** The map reads the reader: no address, no network. */
function sourceDe({ lecteur }: MondeCarte): SourceCarte {
  return {
    blocs: async (de, a) => {
      const v = lecteur.blocs(de, a);
      if (!v) throw new Error('Not a rectangle of blocks.');
      return v as VueBlocs;
    },
    sorties: async (q, r) => (lecteur.sorties(q, r) ?? []) as SortieSysteme[],
  };
}

const enSelection = (cle: CleLieu | null): Selection | null => {
  if (cle === null) return null;
  const { sorte, cle: c, dans } = lireCle(cle);
  if (sorte === 'systeme' || sorte === 'zone') return { k: sorte, cle: c };
  if (sorte === 'route') return { k: 'route', id: Number(c) };
  return sorte === 'etoile' && dans ? { k: 'genere', ...dans } : null;
};
const deSelection = (s: Selection | null): CleLieu | null => (s === null ? null
  : s.k === 'genere' ? cleEtoile(s) : s.k === 'route' ? cleGalaxie('route', s.id) : cleGalaxie(s.k, s.cle));

/** A plan of its own: the galaxy, or one of its systems. */
const lieuDe = (galaxie: number, systeme: Hexagone | null): string => (systeme ? `${galaxie}/${systeme.q},${systeme.r}` : `${galaxie}`);
/** On the GM's map, after the name of what the players do not read. */
const MARQUE_SECRET = ' · MJ seul';

/** The middle of a zone, for the view to go there. */
function milieuDe(m: MondeCarte, lieu: Lieu): Hexagone | null {
  if (lieu.hex) return lieu.hex;
  const { cle } = lireCle(lieu.cle);
  const z = m.repertoire.zones.find((x) => (x.cle ?? String(x.id)) === cle);
  if (lieu.sorte !== 'zone' || !z) return null;
  const points: Hexagone[] = z.plages ? z.plages.map(([r, q0, q1]) => ({ q: (q0 + q1) / 2, r })) : z.contour.map(([q, r]) => ({ q, r }));
  const moyenne = (f: (p: Hexagone) => number) => Math.round(points.reduce((n, p) => n + f(p), 0) / points.length);
  return points.length > 0 ? { q: moyenne((p) => p.q), r: moyenne((p) => p.r) } : null;
}

/** The places drawn under the finger, with their centre on the screen. */
function placesDessinees(vue: HTMLElement, systeme: Hexagone | null, astres: InterieurSysteme['astres']): Visee[] {
  const out: Visee[] = [];
  const poser = (e: Element, cle: CleLieu, nomme = true, planete?: CleLieu) => { const r = e.getBoundingClientRect(); out.push({ cle, x: r.left + r.width / 2, y: r.top + r.height / 2, nomme, planete }); };
  if (systeme) {
    for (const e of vue.querySelectorAll<HTMLElement>('.cs-corps')) {
      const parent = astres.find((a) => a.cle === e.dataset.cle)?.parent_cle;
      poser(e, cleInterieure('astre', systeme, e.dataset.cle!), true, parent ? cleInterieure('astre', systeme, parent) : undefined);
    }
    for (const e of vue.querySelectorAll<HTMLElement>('.cs-element')) poser(e, cleInterieure('element', systeme, e.dataset.cle!));
    return out;
  }
  for (const e of vue.querySelectorAll<SVGGElement>('.gx-systeme')) poser(e.querySelector('.gx-point')!, cleGalaxie('systeme', e.dataset.systeme!));
  for (const e of vue.querySelectorAll<SVGElement>('.gx-genere')) { const [q, r] = e.dataset.genere!.split(',').map(Number) as [number, number]; poser(e, cleEtoile({ q, r }), false); }
  return out;
}

/** The drawn picture of the system a card leads to; not of the one the map already shows. */
function portraitDe(m: MondeCarte, h: Hexagone | null, ouvert: Hexagone | null) {
  const interieur = h && !(ouvert && ouvert.q === h.q && ouvert.r === h.r) ? m.interieur(h) : null;
  return interieur && { interieur, couleur: m.repertoire.systemes.find((s) => s.q === interieur.q && s.r === interieur.r)?.couleur ?? null };
}

type Panneau = 'cherche' | 'calques' | null;

function EcranCarte({ coeur, galaxies }: { coeur: CoeurCarte; galaxies: readonly PaquetGalaxie[] }) {
  const { acces } = useSeance();
  const { montrable } = useCoquille();
  const memoire = useMemoireCarte(acces);
  const { tenue, calques } = memoire;
  const [panneau, setPanneau] = useState<Panneau>(null);
  const [texte, setTexte] = useState('');
  /** Several places under the finger: which one? */
  const [lesquels, setLesquels] = useState<{ cles: CleLieu[]; x: number; y: number } | null>(null);
  const [centrer, setCentrer] = useState<(Hexagone & { n: number }) | null>(null);
  const vue = useRef<HTMLDivElement>(null);
  const vueCourante = useRef<{ q: number; r: number; zoom: number } | null>(null);
  /** Where the finger came down, and where it left: the click itself is moved by the browser to what it finds nearby. */
  const doigt = useRef<{ bas: Point; haut: Point } | null>(null);
  /** Where the last touch was, in the width of the map: the card goes to the other side. */
  const [aDroite, setADroite] = useState(false);
  const [cadrage] = useState(tenirCadrage);
  const [pointe, setPointe] = useState(false);

  const galaxie = galaxies.find((g) => g.galaxie.id === memoire.galaxie) ?? galaxies.find((g) => g.galaxie.visible === 1) ?? galaxies[0]!;
  const mondes = useMemo(() => {
    const [mj, joueur] = [lecteurCarte(coeur, galaxie, 'mj')!, lecteurCarte(coeur, galaxie, 'joueur')];
    return { mj: mondeCarte(mj, joueur), joueur: joueur && mondeCarte(joueur, joueur) };
  }, [coeur, galaxie]);
  // Turned to the players, the map is THEIR reading, computed at their level: never the GM's with something taken out.
  const monde = montrable ? mondes.joueur : mondes.mj;
  const source = useMemo(() => (monde ? sourceDe(monde) : null), [monde]);

  const interieur = (memoire.systeme && monde?.interieur(memoire.systeme)) || null;
  // A system or a place this level does not read is not there: the galaxy, and no card.
  const systeme = interieur ? memoire.systeme : null;
  const lieu = lieuDe(galaxie.galaxie.id, systeme);
  const pointage = pointageDe(memoire.doigts, lieu);
  const aux = useMontrerCarte({
    coeur, galaxie, lieu, cadrage,
    pose: { galaxie: galaxie.galaxie.id, systeme: systeme && { q: systeme.q, r: systeme.r }, choisi: memoire.choisi, calques: { ...calques, zones: { ...calques.zones } }, pointage },
  });
  const suivie = aux.montree && aux.empeche === null;
  const enPointe = pointe && suivie && !montrable;
  const doigts = useDoigt({
    actif: enPointe, boite: vue, cadrage,
    onPointe: (p) => tenue.changer({ doigts: 'repere' in p ? { ...memoire.doigts, repere: { lieu, ...p.repere }, n: memoire.doigts.n + 1 } : { ...memoire.doigts, regions: { ...memoire.doigts.regions, [lieu]: p.region } } }),
  });
  // The mark fades by itself on every screen; here it also leaves what the players are sent.
  const { n, repere } = memoire.doigts;
  useEffect(() => {
    if (!repere) return;
    const t = setTimeout(() => { const d = tenue.lire().doigts; if (d.n === n) tenue.changer({ doigts: { ...d, repere: null } }); }, DUREE_REPERE_MS);
    return () => clearTimeout(t);
  }, [n, repere, tenue]);

  if (!monde || !source) return <p className="ts-message">La carte n’est pas ouverte aux joueurs.</p>;

  const fiche = memoire.choisi === null ? null : ficheLieu(monde, memoire.choisi);
  const ici = systeme && lireLieu(monde, lieuDeLHexagone(monde, systeme));

  const choisir = (choisi: CleLieu | null) => { setLesquels(null); tenue.changer({ choisi }); };
  const noterVue = () => (systeme ? memoire.vue : vueCourante.current);
  const entrer = (h: Hexagone) => { setPanneau(null); setLesquels(null); setCentrer(null); tenue.changer({ systeme: { q: h.q, r: h.r }, choisi: null, vue: noterVue() }); };
  const sortir = () => { setPanneau(null); setLesquels(null); setCentrer(null); tenue.changer({ systeme: null, choisi: null }); };
  /** From a list: the map goes where the place is, and its card opens. */
  const aller = (cle: CleLieu) => {
    const lieu = lireLieu(monde, cle);
    if (!lieu) return;
    setPanneau(null);
    setLesquels(null);
    const { dans, sorte } = lireCle(cle);
    if (dans && sorte !== 'etoile') {
      const place = sorte === 'astre' ? monde.interieur(dans)?.astres.find((a) => a.cle === lireCle(cle).cle)?.heure : sorte === 'element' ? monde.interieur(dans)?.elements?.find((e) => e.cle === lireCle(cle).cle)?.heure : undefined;
      // The system opens on its star: the hour says the side.
      setADroite(place !== undefined && place % 12 > 0 && place % 12 < 6);
      tenue.changer({ systeme: dans, choisi: cle, vue: noterVue() });
      return;
    }
    const milieu = milieuDe(monde, lieu);
    setADroite(false);
    if (milieu) setCentrer((c) => ({ ...milieu, n: (c?.n ?? 0) + 1 }));
    tenue.changer({ systeme: null, choisi: cle });
  };

  const effacer = () => { const { [lieu]: _region, ...regions } = memoire.doigts.regions; tenue.changer({ doigts: { ...memoire.doigts, regions, repere: null } }); };

  const appuyer = (e: PointerEvent) => { if (doigts.appuyer(e)) { e.stopPropagation(); return; } const p = { x: e.clientX, y: e.clientY }; doigt.current = { bas: p, haut: p }; };
  const glisser = (e: PointerEvent) => { if (doigts.glisser(e)) e.stopPropagation(); };
  const lever = (e: PointerEvent) => { if (doigts.lever(e)) { e.stopPropagation(); return; } if (doigt.current) doigt.current.haut = { x: e.clientX, y: e.clientY }; };
  /** The finger is wide and the bodies are small: what is nearest is taken, before the map reads the click. */
  const toucher = (e: MouseEvent) => {
    const d = doigt.current;
    const cible = e.target as Element;
    if (doigts.prendClic(cible)) { e.stopPropagation(); return; }
    if (e.detail === 0 || !d || Math.hypot(d.haut.x - d.bas.x, d.haut.y - d.bas.y) > 10 || cible.closest('.commandes-carte, .gx-echec, .cs-erreur')) return;
    const { x, y } = d.haut;
    const b = vue.current!.getBoundingClientRect();
    setADroite((x - b.left) / b.width > 0.56);
    setPanneau(null);
    // A jump point is its own target already, as wide as a finger.
    if (cible.closest('.cs-sortie, .cs-saut-cible')) { setLesquels(null); return; }
    const cles = viser(placesDessinees(vue.current!, systeme, interieur?.astres ?? []), x, y);
    if (cles.length === 0) { setLesquels(null); return; }
    e.stopPropagation();
    // The star in the middle of a system is the system.
    const vises = [...new Set(cles.map((c) => (systeme && c === cleInterieure('astre', systeme, interieur!.astres.find((a) => a.genre === 'etoile' && a.etoile_rang === 0)?.cle ?? '') ? lieuDeLHexagone(monde, systeme) : c)))];
    if (vises.length === 1) { choisir(vises[0]!); return; }
    tenue.changer({ choisi: null });
    // Under the finger, inside the map: 300 px wide, a row per place.
    const haut = 60 + 56 * vises.length;
    setLesquels({ cles: vises, x: Math.max(16, Math.min(b.width - 316, x - b.left - 150)), y: Math.max(76, Math.min(b.height - haut - 16, y - b.top + 34)) });
  };

  const titre = systeme ? ici?.nom ?? '' : galaxies.length > 1 ? galaxie.galaxie.titre : 'La galaxie';
  const choisiIci = memoire.choisi === null ? null : lireCle(memoire.choisi);
  return (
    <div className="ts-carte">
      <div className="ts-carte-vue" ref={vue} onPointerDownCapture={appuyer} onPointerMoveCapture={glisser} onPointerUpCapture={lever} onPointerCancelCapture={lever} onClickCapture={toucher}>
        <ContexteSurface.Provider value={CADRE}>
          <ContexteSourceCarte.Provider value={source}>
            {systeme && interieur ? (
              <FournisseurEdition key={`${monde.lecteur.niveau}-${galaxie.galaxie.id}-${systeme.q},${systeme.r}`} initial={interieur} base="" suffixe="">
                <CarteSysteme interieur={interieur} base="" adresseVoisin="" suffixe="" modeEdition={false} marqueSecret={MARQUE_SECRET} onVue={(r) => cadrage.poser(lieu, r)}
                  voisinSecret={(q, r) => monde.repertoire.systemes.some((s) => s.q === q && s.r === r && s.secret === true)}
                  affichage={{ noms: calques.noms, orbites: true, heures: false, routes: calques.routes }}
                  selection={choisiIci?.sorte === 'astre' ? choisiIci.cle : null} onSelection={(c) => choisir(c === null ? null : cleInterieure('astre', systeme, c))}
                  selectionElement={choisiIci?.sorte === 'element' ? choisiIci.cle : null} onSelectionElement={(c) => choisir(c === null ? null : cleInterieure('element', systeme, c))}
                  selectionZone={choisiIci?.sorte === 'formation' ? choisiIci.cle : null} onSelectionZone={(c) => choisir(c === null ? null : cleInterieure('formation', systeme, c))}
                  onSaut={(s) => choisir(lieuDeLHexagone(monde, s))} />
              </FournisseurEdition>
            ) : (
              <CarteHex key={`${monde.lecteur.niveau}-${galaxie.galaxie.id}`} base="" suffixe="" galaxie={monde.lecteur.galaxie() as VueGalaxie}
                selection={enSelection(memoire.choisi)} onSelection={(s) => choisir(deSelection(s))} mesure={null} chemin={AUCUN} centrer={centrer}
                onIntrouvable={rien} onVide={rien} exceptionsZones={calques.zones} noms={calques.noms} routes={calques.routes} generes={calques.etoiles}
                onEntrer={(q, r) => entrer({ q, r })} vueInitiale={memoire.vue} vueCourante={vueCourante} marqueSecret={MARQUE_SECRET} onVue={(r) => cadrage.poser(lieu, r)} />
            )}
          </ContexteSourceCarte.Provider>
        </ContexteSurface.Provider>
        {suivie && <DoigtDuMj key={lieu} boite={vue} cadrage={cadrage} lieu={lieu} pointage={pointage} trace={doigts.trace} />}
      </div>

      <header className="ts-carte-haut">
        {systeme && <ToucheTable icone={ArrowLeft} onClick={sortir}>Galaxie</ToucheTable>}
        <h1>{titre}</h1>
        {!montrable && ici?.mj && <MjSeul />}
        <span />
        {!montrable && (
          <div className="ts-carte-cherche">
            <ChampTable nom="Chercher un lieu" exemple="Chercher un lieu" icone={Search} valeur={texte} onFocus={() => { setPanneau('cherche'); setLesquels(null); }} onChange={(t) => { setTexte(t); setPanneau('cherche'); }}
              outils={panneau === 'cherche' ? <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer la recherche" onClick={() => { setTexte(''); setPanneau(null); }} /> : undefined} />
          </div>
        )}
        {!montrable && <ToucheTable {...(systeme ? { forme: 'icone', nom: 'Calques' } : { children: 'Calques' })} icone={Layers} ouverte={panneau === 'calques'} onClick={() => { setLesquels(null); setPanneau(panneau === 'calques' ? null : 'calques'); }} />}
        {!montrable && <ToucheMontrer aux={aux} onMontrer={() => { tenue.changer({ doigts: { ...memoire.doigts, regions: {}, repere: null } }); aux.montrer(); }} />}
      </header>

      {!montrable && aux.montree && (
        <div className="ts-carte-pointer">
          {aux.empeche ? <p className="ts-carte-ailleurs" role="status">{AILLEURS[aux.empeche]}</p> : (
            <>
              <ToucheTable variante="table" icone={Pointer} choisie={enPointe} disabled={!aux.ouvert} onClick={() => { setPanneau(null); setLesquels(null); setPointe(!pointe); }}>Pointer</ToucheTable>
              {pointage?.region && <ToucheTable icone={Eraser} nom="Effacer la région entourée" onClick={effacer}>Effacer</ToucheTable>}
              {enPointe && <p className="ts-carte-ailleurs">Touche un endroit, ou entoure une région.</p>}
            </>
          )}
        </div>
      )}
      {!montrable && aux.echec && <p className="ts-carte-echec" role="alert">{aux.echec}</p>}

      {fiche && !lesquels && !enPointe && (panneau === null || montrable) && (
        <FicheDuLieu key={fiche.lieu.cle} fiche={fiche} cote={aDroite ? 'gauche' : 'droite'} montrable={montrable} onFermer={() => choisir(null)} onEntrer={entrer} onChoisir={aller}
          ici={systeme !== null && fiche.lieu.hex?.q === systeme.q && fiche.lieu.hex.r === systeme.r} portrait={portraitDe(monde, fiche.entrer, systeme)} />
      )}
      {lesquels && (
        <div className="ts-carte-lequel" style={{ left: lesquels.x, top: lesquels.y }}>
          <BlocTable famille="ident" titre="Lequel ?" nu>
            <ul>{lesquels.cles.flatMap((c) => { const l = lireLieu(monde, c); return l ? [<Rang key={c} lieu={montrable ? { ...l, mj: false } : l} onChoisir={choisir} />] : []; })}</ul>
          </BlocTable>
        </div>
      )}
      {!montrable && panneau === 'cherche' && <PanneauRecherche monde={monde} texte={texte} onChoisir={(c) => { setTexte(''); aller(c); }} />}
      {!montrable && panneau === 'calques' && (
        <PanneauCalques monde={monde} calques={calques} onCalques={(c) => tenue.changer({ calques: c })} surGalaxie={systeme === null}
          galaxies={galaxies} galaxie={galaxie} onGalaxie={(id) => { setCentrer(null); tenue.changer({ galaxie: id, systeme: null, choisi: null, vue: null }); }} />
      )}
    </div>
  );
}

const AILLEURS = {
  systeme: 'Système secret : les joueurs gardent la dernière vue.',
  galaxie: 'Carte fermée aux joueurs : ils gardent la dernière vue.',
} as const;

/** Top right: the map to the players, and back. What cannot be shown says why, in its place. */
function ToucheMontrer({ aux, onMontrer }: { aux: MontrerCarte; onMontrer: () => void }) {
  if (aux.montree) return <ToucheTable variante="table" icone={Eye} choisie disabled={!aux.ouvert} nom="Carte montrée aux joueurs : remettre l’écran d’avant" onClick={aux.remettre}>Montrée aux joueurs</ToucheTable>;
  const raison = aux.empeche === 'systeme' ? 'Système secret' : aux.empeche === 'galaxie' ? 'Carte fermée aux joueurs' : undefined;
  return <ToucheTable variante="table" icone={Eye} choisie={false} disabled={!aux.ouvert || raison !== undefined} precision={raison} onClick={onMontrer}>Montrer aux joueurs</ToucheTable>;
}

/** What the search finds at each letter; nothing typed, the systems. */
function PanneauRecherche({ monde, texte, onChoisir }: { monde: MondeCarte; texte: string; onChoisir: (cle: CleLieu) => void }) {
  const { lieux, trouves, proches } = chercherLieux(monde.lieux(), texte);
  const titre = texte.trim() === '' ? 'Les systèmes' : proches ? 'Aucun lieu de ce nom' : `${trouves} lieu${trouves > 1 ? 'x' : ''}`;
  return (
    <div className="ts-carte-panneau ts-carte-trouves">
      <BlocTable famille="ident" titre={titre} nu>
        {proches && <p className="ts-carte-note">{lieux.length > 0 ? 'Les noms les plus proches :' : 'Aucun nom ne ressemble à celui-là.'}</p>}
        <ul className="ts-carte-defile">{lieux.map((l) => <Rang key={l.cle} lieu={l} precision={[l.genre, l.ou].filter(Boolean).join(' · ')} onChoisir={onChoisir} />)}</ul>
        {trouves > lieux.length && <p className="ts-carte-note">Les {lieux.length} premiers sont montrés : une lettre de plus resserre la liste.</p>}
      </BlocTable>
    </div>
  );
}

/** What is laid on the GM's map; it changes nothing for anyone else. */
function PanneauCalques({ monde, calques, onCalques, surGalaxie, galaxies, galaxie, onGalaxie }: {
  monde: MondeCarte; calques: Calques; onCalques: (c: Calques) => void; surGalaxie: boolean;
  galaxies: readonly PaquetGalaxie[]; galaxie: PaquetGalaxie; onGalaxie: (id: number) => void;
}) {
  const { zones } = monde.repertoire;
  return (
    <div className="ts-carte-panneau ts-carte-calques">
      <BlocTable famille="ident" titre="Calques" nu>
        <div className="ts-carte-defile">
          <Coche cochee={calques.noms} onChange={(noms) => onCalques({ ...calques, noms })}>Noms</Coche>
          <Coche cochee={calques.routes} onChange={(routes) => onCalques({ ...calques, routes })}>Routes</Coche>
          {surGalaxie && <Coche cochee={calques.etoiles} onChange={(etoiles) => onCalques({ ...calques, etoiles })}>Étoiles sans nom</Coche>}
          {surGalaxie && zones.length > 0 && (
            <section aria-label="Zones et territoires">
              <h3>Zones et territoires</h3>
              {zones.map((z) => {
                const cle = z.cle ?? String(z.id);
                const cochee = Object.hasOwn(calques.zones, cle) ? calques.zones[cle]! : z.affichage_defaut;
                return (
                  <div key={cle} className="ts-carte-zone">
                    <Coche cochee={cochee} onChange={(v) => onCalques({ ...calques, zones: { ...calques.zones, [cle]: v } })}>{z.nom || 'Zone sans nom'}</Coche>
                    {z.secret && <MjSeul />}
                  </div>
                );
              })}
            </section>
          )}
          {galaxies.length > 1 && (
            <section aria-label="Galaxies">
              <h3>Galaxies</h3>
              {galaxies.map((g) => <ToucheTable key={g.galaxie.id} large choisie={g === galaxie} onClick={() => onGalaxie(g.galaxie.id)}>{g.galaxie.titre}</ToucheTable>)}
            </section>
          )}
        </div>
      </BlocTable>
    </div>
  );
}

/**
 * The part « Carte » of the game screen: the map of the galaxy and of its systems, for the GM alone and read only. It is read once
 * from the package of the session, so it answers without the network.
 */
export default function Carte() {
  const { carte, relire } = useCarte();
  if (carte.etat === 'lecture') return <p className="ts-message" role="status">Lecture de la carte…</p>;
  if (carte.etat === 'echec') return <div className="ts-message" role="alert"><p>La carte n’a pas pu être lue.</p><ToucheTable onClick={relire}>Réessayer</ToucheTable></div>;
  if (carte.etat === 'sans') return <p className="ts-message">Cette séance a été préparée sans la carte.</p>;
  if (carte.paquet.galaxies.length === 0) return <p className="ts-message">Cet univers n’a pas de carte.</p>;
  return <EcranCarte coeur={carte.coeur} galaxies={carte.paquet.galaxies} />;
}
