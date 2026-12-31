import { Download, HardDriveDownload, LoaderCircle, Monitor, MonitorOff, Play, RotateCcw, TriangleAlert, Volume2, VolumeX } from 'lucide-react';
import type { ReactNode } from 'react';

import type { EtatAccueil } from '../donnees/accueil';
import type { EtatSortieSon } from '../donnees/port';
import { PastilleTable, Portrait, RacineTable, ToucheTable } from '../ui';
import { SANS_SITE, aRemonterDit, arretDit, descenteDite, etatDit, legendeDite, refusDit } from './mots';
import { ouvrable, ranger, type SeanceAccueil } from './seance';
import { sonNomme } from './volume';
import './accueil.css';

export type PanneauAccueil = 'volume' | 'descendre';

export interface PropsAccueil {
  etat: EtatAccueil;
  /** The sound of the device; `null` while nothing gives it: its key is then not drawn. */
  son: EtatSortieSon | null;
  adresseMedia: (sha256: string) => string;
  onOuvrir: (s: SeanceAccueil) => void;
  onRelire: () => void;
  onOublierDescente: () => void;
  /** Opens the screen that takes sessions away and brings them back. Absent: neither its key nor the cards of the sessions only downloaded. */
  onEmporter?: () => void;
  ouvert: PanneauAccueil | null;
  onPanneau: (p: PanneauAccueil) => void;
  /** The panel that is open, drawn by the caller over the whole screen. */
  children?: ReactNode;
}

const prenom = (nom: string): string => nom.split(' ')[0]!;

/** A session among the others: its picture, where it stopped, whether it plays offline. */
function Carte({ s, src, onOuvrir }: { s: SeanceAccueil; src: string | null; onOuvrir: (() => void) | undefined }) {
  const remonter = aRemonterDit(s);
  return (
    <li>
      <ToucheTable forme="libre" className="ts-accueil-carte" disabled={onOuvrir === undefined} onClick={onOuvrir}>
        {src && <img src={src} alt="" />}
        <span className="ts-accueil-voile" aria-hidden="true" />
        <span className="ts-accueil-carte-mots">
          {s.serie !== '' && <span className="ts-accueil-serie">{s.serie}</span>}
          <span className="ts-accueil-nom">{s.titre}</span>
          <span className="ts-accueil-legende">{legendeDite(s)}</span>
          <span className="ts-accueil-legende">{etatDit(s)}{remonter && ` · ${remonter}`}</span>
        </span>
      </ToucheTable>
    </li>
  );
}

/**
 * The home of the app: the last session first, over the whole screen, with one full key; the others in cards; and, always in
 * sight, whether the players' screen is plugged and what plays. It starts and stops NO sound: the music goes on here, and
 * stops only when a session opens.
 */
export function Accueil({ etat, son, adresseMedia, onOuvrir, onRelire, onOublierDescente, onEmporter, ouvert, onPanneau, children }: PropsAccueil) {
  const { une, autres } = ranger(etat.seances);
  const { descente } = etat;
  const descend = descente !== null && !descente.fini;
  const vide = etat.pret && !etat.echec && etat.seances.length === 0;
  const src = (s: SeanceAccueil): string | null => (s.image === null ? null : adresseMedia(s.image));
  const muet = son !== null && (son.sons.length === 0 || son.volumes.general === 0);

  const descendre = (principal: boolean): ReactNode => (
    <ToucheTable
      variante={principal ? 'principal' : 'neutre'} taille={principal ? 'grande' : 'normale'} icone={descend ? LoaderCircle : Download} className={descend ? 'ts-accueil-tourne' : undefined}
      disabled={descend || etat.sansSite !== null} precision={descend ? undefined : etat.sansSite ? SANS_SITE[etat.sansSite] : undefined} ouverte={ouvert === 'descendre'} onClick={() => onPanneau('descendre')}
    >{descend ? 'Descente en cours' : 'Descendre une séance'}</ToucheTable>
  );
  const haut = (
    <header className="ts-accueil-haut">
      <span className="ts-accueil-marque">Table de jeu</span>
      {son && <ToucheTable icone={muet ? VolumeX : Volume2} nom={`Son et volume : ${sonNomme(son)}`} ouverte={ouvert === 'volume'} onClick={() => onPanneau('volume')}>{sonNomme(son)}</ToucheTable>}
      <span className="ts-accueil-ecran" role="status"><PastilleTable sens={etat.ecranBranche ? 'table' : 'neutre'} icone={etat.ecranBranche ? Monitor : MonitorOff}>{etat.ecranBranche ? 'Écran joueurs branché' : 'Écran joueurs débranché'}</PastilleTable></span>
      {onEmporter && etat.pret && <ToucheTable icone={HardDriveDownload} onClick={onEmporter}>Emporter, rapporter</ToucheTable>}
      {!vide && etat.pret && descendre(false)}
    </header>
  );
  const avis = (
    <>
      {etat.echec && <div className="ts-accueil-avis" role="alert"><TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" /><span>L’appareil n’a pas pu relire ses séances.</span><ToucheTable icone={RotateCcw} marge="serree" onClick={onRelire}>Réessayer</ToucheTable></div>}
      {etat.abimees.map((a) => (
        <div className="ts-accueil-avis" role="alert" key={`${a.univers}.${a.seance}`}>
          <TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />
          <span><b>« {a.titre} » ne s’ouvre pas</b> : ce que cet appareil en garde est abîmé. Descendez-la de nouveau depuis le site.</span>
        </div>
      ))}
      {descente && (descend || descente.refus !== null) && (
        <div className={descend ? 'ts-accueil-avis ts-accueil-info' : 'ts-accueil-avis'} role={descend ? 'status' : 'alert'}>
          {!descend && <TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />}
          <span><b>« {descente.titre} »</b> {descend ? `descend. ${descenteDite(descente)}` : `n’est pas descendue : ${refusDit(descente.refus!)}`}</span>
          {!descend && <ToucheTable marge="serree" onClick={onOublierDescente}>Compris</ToucheTable>}
        </div>
      )}
    </>
  );
  const cartes = (liste: SeanceAccueil[]): ReactNode => (
    <ul className="ts-accueil-cartes">{liste.map((s) => <Carte key={`${s.univers}.${s.seance}`} s={s} src={src(s)} onOuvrir={ouvrable(s) ? () => onOuvrir(s) : onEmporter} />)}</ul>
  );

  if (une) {
    const image = src(une);
    const remonter = aRemonterDit(une);
    return (
      <RacineTable className="ts-accueil">
        <main className="ts-accueil-une">
          {image && <img src={image} alt="" />}
          <span className="ts-accueil-voile" aria-hidden="true" />
          {haut}
          {une.serie !== '' && <span className="ts-accueil-serie">{une.serie}</span>}
          <h1>{une.titre}</h1>
          <p className="ts-accueil-ou">Arrêtée à : <b>{arretDit(une)}</b></p>
          <p className="ts-accueil-etats"><PastilleTable sens="neutre">{etatDit(une)}</PastilleTable>{remonter && <PastilleTable sens="neutre">{remonter}</PastilleTable>}</p>
          <div className="ts-accueil-bas">
            <ToucheTable variante="principal" taille="grande" className="ts-accueil-reprendre" icone={Play} onClick={() => onOuvrir(une)}>Reprendre</ToucheTable>
            {une.joueurs.length > 0 && (
              <ul className="ts-accueil-equipe" aria-label="Personnages des joueurs">{une.joueurs.map((j) => <li key={j.cle}><Portrait nom={j.nom} taille={60} />{prenom(j.nom)}</li>)}</ul>
            )}
          </div>
        </main>
        {avis}
        {autres.length > 0 && <section className="ts-accueil-autres"><h2>Les autres séances</h2>{cartes(autres)}</section>}
        {children}
      </RacineTable>
    );
  }
  return (
    <RacineTable className="ts-accueil">
      {haut}
      {vide ? (
        <main className="ts-accueil-vide">
          <h1>Aucune séance sur cet appareil</h1>
          <p>Une séance se prépare sur le site, puis descend ici avec ses images et ses sons : elle se joue ensuite sans réseau.</p>
          {descendre(true)}
          {avis}
        </main>
      ) : (
        <main className="ts-accueil-choix">
          {!etat.pret && <p className="ts-accueil-mot" role="status">L’appareil cherche ses séances…</p>}
          {etat.seances.length > 0 && <h1>Quelle séance ?</h1>}
          {avis}
          {etat.seances.length > 0 && cartes(autres)}
        </main>
      )}
      {children}
    </RacineTable>
  );
}
