import { Calculator, ChevronDown, Link2, MapPin, Pencil, Route as IconeRoute, Search, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { ErreurApi, lire, useConnexionPerdue } from '../../../api';
import { Bouton } from '../../../ui';
import { GroupeCommandes } from '../../../ui/commandes-carte';
import { porteeDuSaut } from './portee-saut';
import CartePortrait from './CartePortrait';
import { adresseFiche } from './Liens';
import { joursSpike, lieuxDuSysteme, typeDeRouteEnMots, voisinsDefinis, zonesDeHexagone } from './panneau-logique';
import { useInterieur } from './useInterieur';
import { useEtoile } from './etoile-classes';
import { CommutateurMasque } from './Masquer';
import { cases, distanceHex } from './geo';
import { couleursEtoile } from './ciel-galaxie';
import type { InterieurSysteme, PanneauSysteme, Reference, Resultat, VueTrajet, ZoneCarte } from './types';
import type { LectureInterieur } from './useInterieur';



/** The search of readable systems: from 2 characters, the latest query wins. */
function useRecherche(base: string, suffixe: string) {
  const [texte, setTexte] = useState('');
  const [liste, setListe] = useState<Resultat[] | null>(null);
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  const tour = useRef(0);
  const q = texte.trim();
  useEffect(() => {
    const mon = ++tour.current;
    setEchec(false);
    if ([...q].length < 2) { setListe(null); return; }
    const t = setTimeout(() => {
      lire<Resultat[]>(`${base}/recherche?q=${encodeURIComponent(q)}${suffixe ? `&${suffixe.slice(1)}` : ''}`).then(
        (r) => mon === tour.current && setListe(r),
        () => mon === tour.current && (setEchec(true), setListe(null)),
      );
    }, 200);
    return () => clearTimeout(t);
  }, [q, base, suffixe, essai]);
  const vider = () => { setTexte(''); setListe(null); };
  return { texte, setTexte, liste, echec, reessayer: () => setEssai((n) => n + 1), vider };
}

/** A system search field: from 2 characters, readable systems only, « Aucun système ne correspond. » otherwise. */
export function ChampSysteme({ base, suffixe, etiquette, valeur, onChoisir, desactive }: {
  base: string; suffixe: string; etiquette: string; valeur: Resultat | null; onChoisir: (r: Resultat | null) => void; desactive?: boolean;
}) {
  const perdue = useConnexionPerdue();
  const rech = useRecherche(base, suffixe);

  const id = `gx-champ-${etiquette}`;
  return (
    <div className="gx-champ">
      <label htmlFor={id}>{etiquette}</label>
      {valeur ? (
        <div className="gx-choisi">
          <span>{valeur.nom}</span>
          <Bouton petit onClick={() => onChoisir(null)} aria-label={`Changer ${etiquette.toLowerCase()}`}>Changer</Bouton>
        </div>
      ) : (
        <>
          <input id={id} type="search" value={rech.texte} disabled={desactive || perdue} autoComplete="off"
            placeholder="Rechercher un système" onChange={(e) => rech.setTexte(e.target.value)} />
          <ResultatsRecherche liste={rech.liste} echec={rech.echec} onChoisir={(r) => { rech.vider(); onChoisir(r); }} onReessayer={rech.reessayer} />
        </>
      )}
    </div>
  );
}

function ResultatsRecherche({ liste, echec, onChoisir, onReessayer }: {
  liste: Resultat[] | null; echec: boolean; onChoisir: (r: Resultat) => void; onReessayer: () => void;
}) {
  if (echec) return <p className="echec" role="alert">La recherche a échoué. <Bouton petit onClick={onReessayer}>Réessayer</Bouton></p>;
  if (liste === null) return null;
  if (liste.length === 0) return <p className="gx-note">Aucun système ne correspond.</p>;
  return (
    <ul className="gx-resultats">
      {liste.map((r) => (
        <li key={r.cle}><button type="button" onClick={() => onChoisir(r)}>{r.nom}</button></li>
      ))}
    </ul>
  );
}

/** The search block of the column (top). */
export function Recherche({ base, suffixe, onChoisir, autoFocus = false }: { base: string; suffixe: string; onChoisir: (r: Resultat) => void; autoFocus?: boolean }) {
  const perdue = useConnexionPerdue();
  const rech = useRecherche(base, suffixe);
  return (
    <div className="gx-bloc gx-recherche">
      <label htmlFor="gx-recherche"><Search size={14} aria-hidden="true" /> Rechercher un système</label>
      <input id="gx-recherche" type="search" placeholder="Rechercher un système" value={rech.texte} disabled={perdue} autoFocus={autoFocus} autoComplete="off" onChange={(e) => rech.setTexte(e.target.value)} />
      <ResultatsRecherche liste={rech.liste} echec={rech.echec} onChoisir={(r) => { rech.vider(); onChoisir(r); }} onReessayer={rech.reessayer} />
    </div>
  );
}

export type EtatPanneau =
  | { k: 'chargement' }
  | { k: 'erreur' }
  | { k: 'introuvable' }
  | { k: 'ok'; s: PanneauSysteme };

/** The selected system's panel, or « Système non défini » for a generated hexagon. */
export interface GestesSysteme {
  onModifier: () => void; onRetirer: () => void; onPromouvoir: (q: number, r: number) => void;
  /** The « Secret (MJ seul) » switch: where it writes, the galaxy's token for a drawn hexagon, and what follows a write. */
  masque: { universId: number; galaxieId: number; versionGalaxie: number; onFait: () => void; onRecharger: () => void; onIntrouvable: () => void };
}

export function PanneauSystemeVue({ selection, etat, secret, mesure, onDepuis, onVers, onReessayer, adresseInterieur, surEntrer, gestes, base, suffixe, universId, zones, onChoisir, systemes }: {
  selection: { k: 'systeme'; cle: string } | { k: 'genere'; q: number; r: number; lettre?: string | null };
  etat: EtatPanneau; secret?: boolean; mesure: Reference | null;
  onDepuis: (r: Resultat) => void; onVers: (r: Resultat) => void; onReessayer: () => void;
  /** The address of E-23 for a hexagon: « Ouvrir le système » (a link, for everyone who reads the panel). */
  adresseInterieur: (q: number, r: number) => string;
  /** Called as the reader enters a system: the galaxy notes its view to come back to (AD-apercus-1). */
  surEntrer?: (q: number, r: number) => void;
  /** The GM's gestures (absent in Player mode and for a player: the buttons are not rendered). */
  gestes?: GestesSysteme;
  /** `…/galaxies/:gid`, and `?mode=joueur` or empty: where the portrait and the notable places are read. */
  base: string; suffixe: string; universId: number;
  /** The zones the map has loaded: the panel names those the hexagon lies in. */
  zones: readonly ZoneCarte[];
  /** A neighbour of the routes list: selects it. */
  onChoisir: (cle: string) => void;
  /** The systems the map has loaded: the nearest defined ones of a drawn star are read from them. */
  systemes: Iterable<{ cle: string; nom: string; q: number; r: number }>;
}) {
  const [copie, setCopie] = useState(false);
  const [champ, setChamp] = useState<string | null>(null);
  const saisie = useRef<HTMLInputElement>(null);
  useEffect(() => { setCopie(false); setChamp(null); }, [selection]);
  useEffect(() => { if (champ !== null) saisie.current?.select(); }, [champ]);
  const lu = etat.k === 'ok' ? etat.s : null;
  const etoile = useEtoile(selection.k === 'systeme' ? selection.cle : undefined, lu?.taille ?? 0.5, lu?.classe, lu?.couleur);

  if (selection.k === 'genere') {
    const d = mesure ? distanceHex(selection, mesure) : null;
    // As the reference: a drawn star's entry is the star itself, a glow in its class's colours, as the map draws it.
    const [c0, c1] = couleursEtoile(selection.lettre);
    return (
      <section className="gx-bloc gx-panneau" aria-label="Système sélectionné">
        <div className="gx-tete"><h2>Système non défini</h2></div>
        <VersSysteme to={adresseInterieur(selection.q, selection.r)} onClick={() => surEntrer?.(selection.q, selection.r)}>
          <span className="gx-vers-etoile" aria-hidden="true"
            style={{ backgroundImage: `radial-gradient(circle at 34px 32px, rgba(${c0},1) 0, rgba(${c1},.6) 8px, rgba(${c1},0) 28px)` }} />
        </VersSysteme>
        <p className="gx-sous">{sousTitre(selection.q, selection.r, d, mesure, zonesDeHexagone(selection.q, selection.r, zones))}</p>
        <p className="gx-note">Pas encore défini : son intérieur est tiré par le générateur, le même à chaque visite.</p>
        <VoisinsDefinis voisins={voisinsDefinis(selection, systemes)} onChoisir={onChoisir} />
        {gestes && <div className="gx-actions"><Bouton icone={Pencil} ecrit onClick={() => gestes.onPromouvoir(selection.q, selection.r)}>Promouvoir ce système</Bouton></div>}
        {gestes && (
          <CommutateurMasque place={{ universId: gestes.masque.universId, galaxieId: gestes.masque.galaxieId, q: selection.q, r: selection.r }}
            secret={false} tire jeton={gestes.masque.versionGalaxie} onFait={gestes.masque.onFait}
            onRecharger={gestes.masque.onRecharger} onIntrouvable={gestes.masque.onIntrouvable} />
        )}
      </section>
    );
  }
  if (etat.k === 'chargement') return <section className="gx-bloc gx-panneau" aria-busy="true"><p className="gx-note">Chargement…</p></section>;
  if (etat.k !== 'ok') return (
    <section className="gx-bloc gx-panneau"><p className="echec" role="alert">Impossible de charger le système. <Bouton petit onClick={onReessayer}>Réessayer</Bouton></p></section>
  );
  const s = etat.s;
  const estSecret = s.secret ?? secret ?? false;
  const ici: Resultat = { cle: selection.cle, nom: s.nom, q: s.q, r: s.r };
  const adresse = new URL(s.lien, window.location.origin).toString();
  const d = mesure && mesure.cle !== selection.cle ? distanceHex(s, mesure) : null;
  async function copier() {
    try {
      await navigator.clipboard.writeText(adresse);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      setChamp(adresse);
    }
  }
  const nomsZones = zonesDeHexagone(s.q, s.r, zones);
  return (
    <Interieur base={base} q={s.q} r={s.r} suffixe={suffixe}>{(lecture) => {
      const lieux = lieuxDuSysteme(lecture.interieur);
      const routes = [...s.routes].sort((x, y) => x.longueur - y.longueur);
      return (
    <section className="gx-bloc gx-panneau" aria-label="Système sélectionné">
      <div className="gx-tete"><h2>{s.nom}</h2>{estSecret && <span className="pastille mj">MJ seul</span>}</div>
      <VersSysteme to={adresseInterieur(s.q, s.r)} onClick={() => surEntrer?.(s.q, s.r)}><Portrait lecture={lecture} couleur={etoile.fond} /></VersSysteme>
      <p className="gx-sous">{sousTitre(s.q, s.r, d, mesure, nomsZones)}</p>
      {s.notes !== '' && <p className="gx-notes gx-note-systeme">{s.notes}</p>}
      <p className="gx-sous">Étoile : {etoile.libelle ? `classe ${etoile.libelle}` : 'inconnue'}</p>
      <h3>Routes <span className="gx-h3-detail">(durée Spike 1 · 2 · 3)</span></h3>
      <table className="gx-table-routes">
        <tbody>
          {routes.length === 0 ? <tr><td>aucune route connue</td></tr> : routes.map((r) => {
            const t = typeDeRouteEnMots(r.type_lien);
            return (
              <tr key={r.avec.cle} data-famille={t.famille}>
                <td>
                  <button type="button" className="gx-lien-voisin" onClick={() => onChoisir(r.avec.cle)}>{r.avec.nom}</button>
                  {t.famille !== 'public' && <> <span className="gx-type-route">{t.mot.toLowerCase()}</span></>}
                </td>
                <td className="n">{cases(r.longueur)}</td>
                <td className="n">{[1, 2, 3].map((n) => joursSpike(r.longueur, n)).join(' · ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h3>Lieux notables</h3>
      <ul className="gx-lieux">
        {lieux.length === 0 ? <li className="gx-lieu-aucun">—</li> : lieux.map((l) => (
          <li key={l.cle}><Link to={adresseFiche(universId, l.fiche.id)}>{l.fiche.titre}</Link> <span className="gx-lieu-type">· {l.type}</span></li>
        ))}
      </ul>
      <div className="gx-actions gx-gestes">
        <Bouton icone={IconeRoute} onClick={() => onDepuis(ici)}>Trajet depuis ici</Bouton>
        <Bouton icone={MapPin} onClick={() => onVers(ici)}>Trajet vers ici</Bouton>
        <Bouton icone={Link2} onClick={() => void copier()}>Copier le lien</Bouton>
        {copie && <span role="status" className="gx-note">Lien copié</span>}
      </div>
      {gestes && (
        <CommutateurMasque place={{ universId: gestes.masque.universId, galaxieId: gestes.masque.galaxieId, q: s.q, r: s.r }}
          secret={estSecret} tire={false} jeton={s.version} onFait={gestes.masque.onFait}
          onRecharger={gestes.masque.onRecharger} onIntrouvable={gestes.masque.onIntrouvable} />
      )}
      {gestes && (
        <div className="gx-actions">
          <Bouton icone={Pencil} ecrit onClick={gestes.onModifier}>Modifier</Bouton>
          <Bouton icone={Trash2} variante="danger" ecrit onClick={gestes.onRetirer}>Retirer</Bouton>
        </div>
      )}
      {champ !== null && <input ref={saisie} className="gx-lien" readOnly value={champ} aria-label="Adresse du système" onFocus={(e) => e.currentTarget.select()} />}
    </section>
      );
    }}</Interieur>
  );
}

/** « Systèmes définis les plus proches » of a drawn star: each one selects it. */
function VoisinsDefinis({ voisins, onChoisir }: { voisins: { cle: string; nom: string; distance: number }[]; onChoisir: (cle: string) => void }) {
  return (
    <>
      <h3>Systèmes définis les plus proches</h3>
      {voisins.length === 0 ? <p className="gx-note">Aucun système défini à proximité.</p> : (
        <table className="gx-table-routes gx-voisins"><tbody>{voisins.map((v) => (
          <tr key={v.cle}>
            <td><button type="button" className="gx-lien-voisin" onClick={() => onChoisir(v.cle)}>{v.nom}</button></td>
            <td className="n">{cases(v.distance)}</td>
          </tr>
        ))}</tbody></table>
      )}
    </>
  );
}

/** « hexagone 2, -3 · 3 cases de Sol · Zone AST »: where the hexagon is, how far from the reference, and its zones. */
function sousTitre(q: number, r: number, d: number | null, mesure: Reference | null, zones: string[]): string {
  return [`hexagone ${q}, ${r}`, d !== null && mesure ? `${cases(d)} de ${mesure.nom}` : null, zones.length > 0 ? zones.join(' + ') : null]
    .filter((x) => x !== null).join(' · ');
}

/** The portrait as the way in: a gold-framed link to the system, « Entrer dans le système → » over its foot. */
function VersSysteme({ to, onClick, children }: { to: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Link className="gx-vers-systeme gx-entrer" to={to} onClick={onClick}>
      {children}
      <span className="gx-vers-libelle">Entrer dans le système <span aria-hidden="true">→</span></span>
    </Link>
  );
}

/** One read of the interior for the portrait and the notable places of a panel (AD-apercus-1). */
function Interieur({ base, q, r, suffixe, children }: { base: string; q: number; r: number; suffixe: string; children: (l: LectureInterieur) => React.ReactNode }) {
  return <>{children(useInterieur(base, q, r, suffixe))}</>;
}

/** The portrait, or nothing at all when the read fails (E-21 states). */
function Portrait({ lecture, couleur }: { lecture: LectureInterieur; couleur?: string | null }) {
  const interieur: InterieurSysteme | null = lecture.interieur;
  return <CartePortrait portrait interieur={interieur} couleur={couleur} echec={lecture.etat === 'introuvable' || lecture.etat === 'erreur'} />;
}

/**
 * The « Trajet » tool (AD-modes-3), the one component of the travel bar: two ends, engine, routes (GM only), the reach line, result.
 * Mounted in the bottom bar of the map in « Voyage » and nowhere else. The answer is the server's, word for word.
 */
export function Trajet({ base, suffixe, mj, porteeSaut, depart, arrivee, onDepart, onArrivee, resultat, onResultat }: {
  base: string; suffixe: string; mj: boolean; porteeSaut?: number;
  depart: Resultat | null; arrivee: Resultat | null; onDepart: (r: Resultat | null) => void; onArrivee: (r: Resultat | null) => void;
  resultat: VueTrajet | null; onResultat: (v: VueTrajet | null) => void;
}) {
  const perdue = useConnexionPerdue();
  const [moteur, setMoteur] = useState(2);
  const [routes, setRoutes] = useState<'toutes' | 'publiques'>('toutes');
  const [calcul, setCalcul] = useState(false);
  const [echec, setEchec] = useState(false);
  const [message, setMessage] = useState<string>();
  const verrou = useRef(false);
  const prets = depart !== null && arrivee !== null;

  async function calculer() {
    if (!depart || !arrivee || verrou.current || perdue) return;
    setMessage(undefined);
    setEchec(false);
    if (depart.cle === arrivee.cle) return setMessage('Choisissez deux systèmes différents.');
    verrou.current = true;
    setCalcul(true);
    try {
      const params = new URLSearchParams({ depart: depart.cle, arrivee: arrivee.cle, moteur: String(moteur), routes: mj ? routes : 'publiques' });
      if (suffixe) params.set('mode', 'joueur');
      onResultat(await lire<VueTrajet>(`${base}/trajet?${params.toString()}`));
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) {
        onDepart(null); onArrivee(null); onResultat(null);
        setMessage('Ce système n’existe plus ou n’est plus visible.');
      } else setEchec(true);
    } finally {
      verrou.current = false;
      setCalcul(false);
    }
  }

  return (
    <GroupeCommandes nom="Trajet" className="cc-trajet">
      <ChampSysteme base={base} suffixe={suffixe} etiquette="Départ" valeur={depart} onChoisir={(r) => { setMessage(undefined); onDepart(r); }} />
      <ChampSysteme base={base} suffixe={suffixe} etiquette="Arrivée" valeur={arrivee} onChoisir={(r) => { setMessage(undefined); onArrivee(r); }} />
      <div className="gx-champ">
        <label htmlFor="gx-moteur">Moteur</label>
        <span className="champ-liste"><select id="gx-moteur" value={moteur} onChange={(e) => setMoteur(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
        </select><ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" /></span>
      </div>
      {mj && (
        <div className="gx-champ">
          <label htmlFor="gx-routes">Routes</label>
          <span className="champ-liste"><select id="gx-routes" value={routes} onChange={(e) => setRoutes(e.target.value as 'toutes' | 'publiques')}>
            <option value="toutes">Toutes</option>
            <option value="publiques">Publiques</option>
          </select><ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" /></span>
        </div>
      )}
      <div className="gx-actions">
        <Bouton variante="principal" icone={Calculator} disabled={!prets || perdue} enCours={false} onClick={() => void calculer()}>{calcul ? 'Calcul…' : 'Calculer'}</Bouton>
        {(resultat || depart || arrivee) && <Bouton onClick={() => { onResultat(null); onDepart(null); onArrivee(null); setMessage(undefined); setEchec(false); }}>Effacer</Bouton>}
      </div>
      <p className="gx-portee gx-note">Portée d’un saut : {porteeDuSaut(moteur, porteeSaut)} cases</p>
      {message && <p className="gx-note" role="status">{message}</p>}
      {echec && <p className="echec" role="alert">Le calcul a échoué. <Bouton petit onClick={() => void calculer()}>Réessayer</Bouton></p>}
      {resultat && (resultat.trouve ? (
        <div className="gx-resultat">
          <p className="gx-libelle" role="status"><b>{resultat.libelle}</b></p>
          <ol className="gx-etapes" aria-label="Étapes">{resultat.etapes.map((e) => <li key={e.cle}>{e.nom}</li>)}</ol>
        </div>
      ) : <p className="gx-resultat" role="status">{resultat.libelle}</p>)}
    </GroupeCommandes>
  );
}
