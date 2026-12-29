import { ArrowRight, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { EncadreMj, MjSeul, ToucheTable } from '../../../table/seance/ui';
import CartePortrait from '../../galaxie/CartePortrait';
import type { InterieurSysteme } from '../../galaxie/types';
import type { CleLieu, FicheLieu, Hexagone, Lieu } from './lieux';

/** A place in a list: its name, what it is, and whether it is the GM's. A row of keys without relief: each leads to its place. */
export function Rang({ lieu, precision, onChoisir }: { lieu: Lieu; precision?: ReactNode; onChoisir: (cle: CleLieu) => void }) {
  return (
    <li>
      <ToucheTable forme="libre" variante="fantome" className="ts-carte-rang" onClick={() => onChoisir(lieu.cle)}>
        <span><b>{lieu.nom}</b><small>{precision ?? lieu.genre}</small></span>
        {lieu.mj && <MjSeul />}
      </ToucheTable>
    </li>
  );
}

/** A list that unfolds under its key, and comes into sight: the key is often at the foot of the card. */
function Pli({ titre, children }: { titre: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ouvert) place.current?.scrollIntoView({ block: 'start' }); }, [ouvert]);
  return (
    <div ref={place}>
      <ToucheTable variante="fantome" marge="etroite" icone={ouvert ? ChevronUp : ChevronDown} ouverte={ouvert} onClick={() => setOuvert(!ouvert)}>{titre}</ToucheTable>
      {ouvert && children}
    </div>
  );
}

const paragraphes = (textes: readonly string[]) => textes.flatMap((t) => t.split(/\n{2,}/u)).map((t, i) => <p key={i}>{t}</p>);

/**
 * The card of a place, laid on the map on the side away from it. `montrable`: the tablet is turned to the players, the card says the
 * name and the kind, nothing more. `portrait`: the drawn picture of a system.
 */
export function FicheDuLieu({ fiche, cote, montrable, portrait, ici, onFermer, onEntrer, onChoisir }: {
  fiche: FicheLieu;
  cote: 'gauche' | 'droite';
  montrable: boolean;
  portrait: { interieur: InterieurSysteme; couleur: string | null } | null;
  /** The reader is already in this system. */
  ici: boolean;
  onFermer: () => void;
  onEntrer: (h: Hexagone) => void;
  onChoisir: (cle: CleLieu) => void;
}) {
  const { lieu, textes, textesMj, autour, routes, entrer } = fiche;
  const muette = textes.length === 0 && textesMj.length === 0;
  return (
    <article className={`ts-carte-fiche ts-carte-${cote}`} aria-label={`Fiche : ${lieu.nom}`}>
      {portrait && <div className="ts-carte-portrait" aria-hidden="true"><CartePortrait portrait interieur={portrait.interieur} couleur={portrait.couleur} /></div>}
      <header>
        <div><h2>{lieu.nom}</h2><p>{[lieu.genre, lieu.ou].filter(Boolean).join(' · ')}</p></div>
        {!montrable && lieu.mj && textesMj.length === 0 && <MjSeul />}
        <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer la fiche" onClick={onFermer} />
      </header>
      {(!montrable || (entrer && !ici)) && (
        <div className="ts-carte-defile">
          {entrer && !ici && <ToucheTable large icone={ArrowRight} onClick={() => onEntrer(entrer)}>Entrer dans le système</ToucheTable>}
          {!montrable && (
            <>
              {textes.length > 0 && <div className="ts-carte-lecture">{paragraphes(textes)}</div>}
              {textesMj.length > 0 && <EncadreMj><div className="ts-carte-lecture"><MjSeul />{paragraphes(textesMj)}</div></EncadreMj>}
              {muette && lieu.sorte !== 'route' && <p className="ts-carte-note">La préparation ne dit rien de ce lieu.</p>}
              {lieu.sorte === 'route' && routes[0] && <Durees jours={routes[0].jours} />}
              {autour.length > 0 && (
                <section aria-label={TITRE_AUTOUR[lieu.sorte] ?? 'Sur place et autour'}>
                  <h3>{TITRE_AUTOUR[lieu.sorte] ?? 'Sur place et autour'}</h3>
                  <ul>{autour.map((l) => <Rang key={l.cle} lieu={l} onChoisir={onChoisir} />)}</ul>
                </section>
              )}
              {lieu.sorte === 'systeme' && routes.length > 0 && (
                <Pli titre={`Routes et durées (${routes.length})`}>
                  <p className="ts-carte-note">Jours de saut, moteur 1, 2 ou 3</p>
                  <ul>{routes.map((r, i) => <Rang key={`${r.vers.cle}-${i}`} lieu={{ ...r.vers, mj: r.mj || r.vers.mj }} precision={`${r.jours.join(' · ')} · ${r.mot}`} onChoisir={onChoisir} />)}</ul>
                </Pli>
              )}
            </>
          )}
        </div>
      )}
    </article>
  );
}
const TITRE_AUTOUR: Partial<Record<Lieu['sorte'], string>> = { etoile: 'Les systèmes les plus proches', zone: 'Ses systèmes', route: 'Ses deux bouts' };
const Durees = ({ jours }: { jours: readonly string[] }) => <p className="ts-carte-note">Jours de saut, moteur 1, 2 ou 3 : {jours.join(' · ')}</p>;
