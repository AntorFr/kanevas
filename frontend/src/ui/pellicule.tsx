import { ChevronLeft, ChevronRight, ImageOff, Lock } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import './pellicule.css';
import { Bouton, BoutonIcone, Fenetre, Pastille } from './composants';
import {
  compteur,
  decisionGlissement,
  hauteurScene,
  indiceParTouche,
  indicePrecedent,
  indiceSuivant,
  phraseImage,
  type Diapositive,
} from './pellicule-logique';

/** The viewport's width, followed (the stage's height depends on it, AD-pellicule-4). */
function useLargeur(): number {
  const [largeur, setLargeur] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));
  useEffect(() => {
    const suivre = () => setLargeur(window.innerWidth);
    window.addEventListener('resize', suivre);
    return () => window.removeEventListener('resize', suivre);
  }, []);
  return largeur;
}

/**
 * The film strip viewer (E-pellicule-1): one image at a time, thumbnails, arrows, swipe, a click that enlarges.
 * `autres` are the block's nodes that are not slides; they stay visible under the viewer.
 */
export function Pellicule({ diapositives, autres }: { diapositives: Diapositive[]; autres: Node[] }) {
  const total = diapositives.length;
  const [indice, setIndice] = useState(0);
  const [annonce, setAnnonce] = useState('');
  const [change, setChange] = useState(false);
  const [charges, setCharges] = useState<ReadonlySet<number>>(new Set());
  const [echecs, setEchecs] = useState<ReadonlySet<number>>(new Set());
  const [agrandie, setAgrandie] = useState(false);
  const largeur = useLargeur();
  const scene = useRef<HTMLButtonElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const zoneAutres = useRef<HTMLDivElement>(null);
  const depart = useRef<{ x: number; y: number } | null>(null);
  const glisse = useRef(false);
  const focusVignette = useRef(false);
  const rendu = useRef(false);

  useLayoutEffect(() => {
    const zone = zoneAutres.current;
    if (zone) for (const n of autres) zone.appendChild(n);
  }, [autres]);

  const aller = (i: number, depuisVignette = false) => {
    if (i === indice) return;
    focusVignette.current = depuisVignette;
    setChange(true);
    setIndice(i);
    const d = diapositives[i]!;
    setAnnonce(phraseImage(i, total, d.alt));
  };

  // The current thumbnail is scrolled into view inside the strip (never the page), and keeps the focus a key gave it.
  useEffect(() => {
    const b = bande.current;
    const v = b?.children[indice] as HTMLElement | undefined;
    if (b && v) {
      if (v.offsetLeft < b.scrollLeft) b.scrollLeft = v.offsetLeft - 4;
      else if (v.offsetLeft + v.offsetWidth > b.scrollLeft + b.clientWidth) b.scrollLeft = v.offsetLeft + v.offsetWidth - b.clientWidth + 4;
      if (focusVignette.current) v.focus();
    }
    focusVignette.current = false;
  }, [indice]);

  // Back from the enlarged view, the focus returns to the stage.
  useEffect(() => {
    if (rendu.current && !agrandie) scene.current?.focus();
    rendu.current = true;
  }, [agrandie]);

  if (total === 0) return null;
  const d = diapositives[indice]!;
  const echec = echecs.has(indice) && !charges.has(indice);
  const marquer = (ens: ReadonlySet<number>, i: number) => (ens.has(i) ? ens : new Set(ens).add(i));

  const touche = (e: KeyboardEvent<HTMLDivElement>) => {
    if (total < 2 || e.altKey || e.ctrlKey || e.metaKey) return;
    const cible = e.target as HTMLElement;
    if (cible.closest('.pel-vignettes') === null && !cible.classList.contains('pel-image')) return;
    const i = indiceParTouche(e.key, indice, total);
    if (i === null) return;
    e.preventDefault();
    aller(i, cible.closest('.pel-vignettes') !== null);
  };

  const finGeste = (e: PointerEvent<HTMLElement>) => {
    const p = depart.current;
    depart.current = null;
    if (!p) return;
    const decision = decisionGlissement(e.clientX - p.x, e.clientY - p.y);
    if (decision === null) return;
    glisse.current = true;
    aller(decision === 'suivante' ? indiceSuivant(indice, total) : indicePrecedent(indice, total));
  };

  const image = (
    <img
      key={indice}
      src={d.src}
      alt={d.alt}
      className={change ? 'change' : undefined}
      onLoad={() => setCharges((c) => marquer(c, indice))}
      onError={() => setEchecs((c) => marquer(c, indice))}
    />
  );

  return (
    <div
      className="pellicule-vue"
      role="group"
      aria-roledescription="pellicule"
      aria-label={`Pellicule, ${total} image${total > 1 ? 's' : ''}`}
      style={{ ['--pel-hauteur' as string]: `${hauteurScene(largeur)}px` }}
      onKeyDown={touche}
    >
      <div
        className={`pel-scene${charges.has(indice) ? '' : ' en-chargement'}`}
        onPointerDown={(e) => {
          depart.current = { x: e.clientX, y: e.clientY };
          glisse.current = false;
        }}
        onPointerUp={finGeste}
        onPointerCancel={() => (depart.current = null)}
      >
        {echec ? (
          <div className="pel-image indisponible">
            <span>Image indisponible.</span>
          </div>
        ) : (
          <button
            type="button"
            className="pel-image"
            ref={scene}
            aria-label="Agrandir l’image"
            onClick={(e) => {
              if (glisse.current) {
                glisse.current = false;
                return e.preventDefault();
              }
              setAgrandie(true);
            }}
          >
            {image}
          </button>
        )}
        {d.mj && (
          <span className="pel-mj">
            <Pastille sens="secrete" icone={Lock}>MJ seul</Pastille>
          </span>
        )}
        {total > 1 && (
          <>
            <span className="pel-fleche gauche">
              <BoutonIcone flottante etiquette="Image précédente" icone={ChevronLeft} disabled={indice === 0} onClick={() => aller(indicePrecedent(indice, total))} />
            </span>
            <span className="pel-fleche droite">
              <BoutonIcone flottante etiquette="Image suivante" icone={ChevronRight} disabled={indice === total - 1} onClick={() => aller(indiceSuivant(indice, total))} />
            </span>
          </>
        )}
      </div>
      <div className="pel-legende">
        <span className="pel-alt" title={d.alt || undefined}>{d.alt}</span>
        {total > 1 && <span className="pel-compteur">{compteur(indice, total)}</span>}
      </div>
      {total > 1 && (
        <div className="pel-vignettes" ref={bande}>
          {diapositives.map((v, i) => {
            const phrase = phraseImage(i, total, v.alt) + (v.mj ? ', MJ seul' : '');
            return (
              <button
                key={i}
                type="button"
                className={`pel-vignette${i === indice ? ' courante' : ''}`}
                tabIndex={i === indice ? 0 : -1}
                aria-current={i === indice ? 'true' : undefined}
                aria-label={phrase}
                title={v.mj ? 'MJ seul' : undefined}
                onClick={() => aller(i, true)}
              >
                {echecs.has(i) && !charges.has(i) ? (
                  <span className="vignette indisponible" aria-hidden="true"><ImageOff size={16} strokeWidth={1.75} /></span>
                ) : (
                  <img
                    src={v.src}
                    alt=""
                    loading="lazy"
                    onLoad={() => setCharges((c) => marquer(c, i))}
                    onError={() => setEchecs((c) => marquer(c, i))}
                  />
                )}
                {v.mj && <span className="pel-cadenas" aria-hidden="true"><Lock size={11} strokeWidth={2} /></span>}
              </button>
            );
          })}
        </div>
      )}
      <span className="pel-annonce" role="status" aria-live="polite">{annonce}</span>
      <div className="pel-autres" ref={zoneAutres} />
      {agrandie && (
        <Fenetre titre={d.alt || 'Image'} onFermer={() => setAgrandie(false)} image>
          <img className="pel-grande" src={d.src} alt={d.alt} />
          <div className="boite-actions">
            <Bouton onClick={() => setAgrandie(false)}>Fermer</Bouton>
          </div>
        </Fenetre>
      )}
    </div>
  );
}
