import '../../galaxie/galaxie.css';
import './pointage.css';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { lireTuile, type CarteMontree, type RectPlan } from '../../../../../../src/outils/swn/seance/carte-montree';
import { ContexteSurface, type ContexteSurface as Surface } from '../../../../cadre/surface';
import type { PropsVueJoueurs } from '../../../table/seance/modules';
import { CarteHex } from '../../galaxie/Carte';
import CarteSysteme from '../../galaxie/CarteSysteme';
import { FournisseurEdition } from '../../galaxie/Edition';
import { ContexteSourceCarte, type SourceCarte } from '../../galaxie/source-carte';
import type { InterieurSysteme, Selection, SortieSysteme, VueBlocs, VueGalaxie } from '../../galaxie/types';
import { lireCle } from './lieux';
import { CalquePointage } from './pointage';

/** The maps fill the place they are given; none of their commands is for this screen. */
const CADRE: Surface = { noeuds: { modes: null, outil: null, panneaux: null, bandeaux: null, centre: null }, declarer: () => undefined };
const rien = () => undefined;
const AUCUN: { q: number; r: number }[] = [];

/** The size each map is laid out at. It sets how large its names are on the television: 24 px of 540, 13 px of 288, 4.5 % of the height. */
const MISE_EN_PAGE = { galaxie: { l: 960, h: 540 }, systeme: { l: 512, h: 288 } } as const;
const NOM_GALAXIE = 24;
/** How long the view takes to join the last one received: about the gap between two messages, so that the move reads as one. */
const GLISSE_MS = 160;

/** Around a system, room for the names of the jumps, larger here than on the GM's screen: they stand outside what he frames. */
const MARGE_SYSTEME = 0.07;
const avecMarge = (r: RectPlan): RectPlan => ({ x: r.x - r.largeur * MARGE_SYSTEME, y: r.y - r.hauteur * MARGE_SYSTEME, largeur: r.largeur * (1 + 2 * MARGE_SYSTEME), hauteur: r.hauteur * (1 + 2 * MARGE_SYSTEME) });

/** The rectangle shown now: it slides to the one received, and jumps when the place is another one, or when nothing may move. */
function useGlisse(cible: RectPlan | null, lieu: string, calme: boolean): RectPlan | null {
  const [vu, setVu] = useState(cible);
  const ici = useRef({ rect: cible, lieu });
  const cle = JSON.stringify(cible);
  useLayoutEffect(() => {
    const depart = ici.current.rect, meme = ici.current.lieu === lieu;
    ici.current.lieu = lieu;
    const poser = (r: RectPlan | null) => { ici.current.rect = r; setVu(r); };
    if (!cible || !depart || !meme || calme || matchMedia('(prefers-reduced-motion: reduce)').matches) { poser(cible); return; }
    let image = 0;
    const debut = performance.now();
    const pas = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - debut) / GLISSE_MS)), entre = (a: number, b: number) => a + (b - a) * k;
      poser(k === 1 ? cible : { x: entre(depart.x, cible.x), y: entre(depart.y, cible.y), largeur: entre(depart.largeur, cible.largeur), hauteur: entre(depart.hauteur, cible.hauteur) });
      if (k < 1) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [cle, lieu, calme]); // eslint-disable-line react-hooks/exhaustive-deps
  // The place changed with this very render: the old rectangle belongs to another plan.
  return ici.current.lieu === lieu ? vu : cible;
}

const enSelection = (cle: string | null): Selection | null => {
  if (cle === null) return null;
  const { sorte, cle: c, dans } = lireCle(cle);
  if (sorte === 'systeme' || sorte === 'zone') return { k: sorte, cle: c };
  if (sorte === 'route') return { k: 'route', id: Number(c) };
  return sorte === 'etoile' && dans ? { k: 'genere', ...dans } : null;
};

/**
 * The map on the players' screen: what the GM frames, the system he opens, the place he touches, where his finger points. It draws the
 * message and nothing else: it asks for nothing, and what is not in the message (`carte-montree.ts`) cannot be drawn. The television,
 * the preview and the enlarged view are the same drawing at three sizes.
 */
export default function CarteDesJoueurs({ donnees, calme }: PropsVueJoueurs) {
  const { galaxie, vue, calques, choisi, pointage, repertoire, tuiles, systeme } = donnees as CarteMontree;
  const cadre = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  const { l, h } = systeme ? MISE_EN_PAGE.systeme : MISE_EN_PAGE.galaxie;
  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => setEchelle(el.clientWidth);
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const grandeur = echelle / l;
  const finesse = Math.min(4, Math.max(1, Math.ceil(grandeur * (window.devicePixelRatio || 1) * 4) / 4));

  const lieu = systeme ? `${galaxie.id}/${systeme.interieur.q},${systeme.interieur.r}` : `${galaxie.id}`;
  const rect = useGlisse(systeme && vue ? avecMarge(vue) : vue, lieu, calme);

  // The stars and the places by their text: a message that only moves the frame changes neither, and the map does not draw them again.
  const [texteTuiles, texteLieux, texteSysteme] = [JSON.stringify(tuiles), JSON.stringify(repertoire), JSON.stringify(systeme)];
  const lus = useRef(new Map<string, VueBlocs['blocs']>());
  const blocs = useMemo((): VueBlocs => {
    const suite = new Map(tuiles.map((t) => { const cle = JSON.stringify(t); return [cle, lus.current.get(cle) ?? lireTuile(t)] as const; }));
    // The tiles of the message before stay while the view slides away from them.
    const tous = [...suite.values()].flat(), tenus = new Set([...suite.keys()].map((c) => c.slice(0, c.indexOf('"etoiles"'))));
    for (const [cle, b] of lus.current) if (!tenus.has(cle.slice(0, cle.indexOf('"etoiles"')))) tous.push(...b);
    lus.current = suite;
    return { blocs: tous, ...repertoire } as VueBlocs;
  }, [texteTuiles, texteLieux]); // eslint-disable-line react-hooks/exhaustive-deps
  const { interieur, source } = useMemo((): { interieur: InterieurSysteme | null; source: SourceCarte } => ({
    interieur: systeme && (systeme.interieur as unknown as InterieurSysteme),
    source: { blocs: () => Promise.reject(new Error('The players’ map reads nothing.')), sorties: async () => (systeme?.sorties ?? []) as SortieSysteme[] },
  }), [texteSysteme]); // eslint-disable-line react-hooks/exhaustive-deps
  const vueGalaxie = useMemo(() => ({ id: galaxie.id, titre: galaxie.titre, version: 0, niveau: 'joueur', porteeSaut: 0, reference: null }) as VueGalaxie, [galaxie.id, galaxie.titre]);

  /** A system the GM has not framed keeps its own framing: its rectangle is the one its map tells. */
  const [sien, setSien] = useState<RectPlan | null>(null);
  const montre = rect ?? sien;
  const ici = choisi === null ? null : lireCle(choisi);
  const versEcran = (p: { x: number; y: number }) => {
    const s = montre ? Math.min(l / montre.largeur, h / montre.hauteur) : 1;
    return montre ? { x: (p.x - montre.x - montre.largeur / 2) * s + l / 2, y: (p.y - montre.y - montre.hauteur / 2) * s + h / 2 } : p;
  };
  return (
    <div className="ts-carte-joueurs" ref={cadre} inert aria-hidden="true" data-lieu={lieu}>
      {echelle > 0 && (
        <div style={{ width: l, height: h, transform: `scale(${grandeur})` }}>
          <ContexteSurface.Provider value={CADRE}>
            <ContexteSourceCarte.Provider value={source}>
              {interieur ? (
                <FournisseurEdition key={lieu} initial={interieur} base="" suffixe="">
                  <CarteSysteme interieur={interieur} base="" adresseVoisin="" suffixe="" modeEdition={false} montree={rect} onVue={rect ? undefined : setSien} finesse={finesse}
                    affichage={{ noms: calques.noms, orbites: true, heures: false, routes: calques.routes }}
                    selection={ici?.sorte === 'astre' ? ici.cle : null} onSelection={rien} selectionElement={ici?.sorte === 'element' ? ici.cle : null}
                    selectionZone={ici?.sorte === 'formation' ? ici.cle : null} />
                </FournisseurEdition>
              ) : rect && (
                <CarteHex key={lieu} base="" suffixe="" galaxie={vueGalaxie} selection={enSelection(choisi)} onSelection={rien} mesure={null} chemin={AUCUN} centrer={null}
                  onIntrouvable={rien} onVide={rien} exceptionsZones={calques.zones} noms={calques.noms} routes={calques.routes} generes={calques.etoiles}
                  montree={{ rect, blocs, finesse, nom: NOM_GALAXIE }} />
              )}
            </ContexteSourceCarte.Provider>
          </ContexteSurface.Provider>
          <CalquePointage key={lieu} pointage={pointage} versEcran={versEcran} taille={systeme ? 0.75 : 1.4} calme={calme} />
        </div>
      )}
    </div>
  );
}
