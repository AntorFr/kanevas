// The management of the two catalogues of the session rules: the profiles of NPCs and the combat sheets of ships. One address,
// `?onglet=profils|vaisseaux`, then `&element=<key>` for one of them, `&nouveau=1` for a new one (`&copie=<key>` starts from
// another, `&base=<key>` inherits from it).
import { Bot, Ellipsis, Plus, Rocket, RotateCcw, Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import { useTitreAriane } from '../../../../cadre-contexte';
import '../../../../ecrans/liste.css';
import { Alerte, BoiteDialogue, Bouton, Champ, EtatVide, Menu, Onglets, Pastille, VideIcone, idOnglet, idPanneau, useToasts, type EntreeMenu } from '../../../../ui';
import type { Profil } from '../../../../../../src/outils/swn/seance/types-profil';
import type { FicheCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import { ElementUtilise, direErreur, type AccesCatalogues, type ConceptionChoisie, type GesteEffacer, type UsagesElement, type VueCombat } from './acces';
import { Marques } from './atelier';
import './catalogues.css';
import { ChampChoix } from './formulaire';
import { useFiches } from './liens';
import {
  COMBAT_VIDE, PROFIL_VIDE, brouillonDe, cleDepuis, direCombat, direProfil, direUsages, fautesCombat, lectureDe, pluriel, resolu,
  type Brouillon, type Element, type ElementCombat, type ElementProfil, type Equipement, type Nature,
} from './modele';
import { EditeurProfil } from './profil';
import { EditeurVaisseau, FicheJouee } from './vaisseau';

export interface LectureCatalogues {
  profils: ElementProfil[]; vaisseaux: ElementCombat[]; equipement: Equipement[]; conceptions: ConceptionChoisie[];
}
/** Everything the page works on, read together. The list of the designs and the equipment serve the choices only. */
export async function lireTout(acces: AccesCatalogues): Promise<LectureCatalogues> {
  const [profils, vaisseaux, equipement, conceptions] = await Promise.all([acces.lister('profils'), acces.lister('vaisseaux_combat'), acces.lireEquipement(), acces.lireConceptions()]);
  return { profils, vaisseaux, equipement, conceptions };
}

const ONGLETS = [{ id: 'profils', libelle: 'Profils de PNJ' }, { id: 'vaisseaux', libelle: 'Vaisseaux de combat' }] as const;
type Onglet = (typeof ONGLETS)[number]['id'];
const NATURES: Readonly<Record<Onglet, Nature>> = { profils: 'profils', vaisseaux: 'vaisseaux_combat' };
const PREFIXE = 'catalogues-seance';
const PAGE = 50;
interface Filtre { texte: string; fiche: string | undefined; montres: number }
const SANS_FILTRE: Filtre = { texte: '', fiche: undefined, montres: PAGE };

/** Where the page goes: a list, an element, a new one. */
export const adresseCatalogue = (onglet: Onglet, suite: Record<string, string> = {}): URLSearchParams => new URLSearchParams({ onglet, ...suite });

export function PageCatalogues({ univers, suffixe = '', acces, lecture, relire, vueLue }: {
  univers: number; suffixe?: string; acces: AccesCatalogues; lecture: LectureCatalogues; relire: () => Promise<void>;
  /** The figures of the ship opened, already read (a render without effects). */
  vueLue?: VueCombat | null;
}) {
  const [q, setQ] = useSearchParams();
  /** The history entry this render shows: a saving compares it with the one the browser is on once it is over. */
  const ici = useLocation();
  const onglet: Onglet = q.get('onglet') === 'vaisseaux' ? 'vaisseaux' : 'profils';
  const nature = NATURES[onglet];
  // What was just deleted is no longer open: the list shows at once, and the address follows once its editor is gone.
  const [parti, setParti] = useState<string | null>(null);
  const demande = q.get('element');
  const cle = parti !== null && parti === `${nature} ${demande}` ? null : demande;
  const neuf = q.get('nouveau') !== null;
  const [filtres, setFiltres] = useState<Readonly<Record<Onglet, Filtre>>>({ profils: SANS_FILTRE, vaisseaux: SANS_FILTRE });
  const [avis, setAvis] = useState<{ cle: string; textes: string[] } | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  const [aEffacer, setAEffacer] = useState<{ geste: GesteEffacer; element: Element<unknown> } | null>(null);
  /** How many times an editor was given another content than the one it wrote: it starts anew. */
  const [reprises, setReprises] = useState(0);
  const { toast } = useToasts();
  const tous: readonly Element<Profil | FicheCombat>[] = onglet === 'profils' ? lecture.profils : lecture.vaisseaux;
  const element = cle === null ? undefined : tous.find((e) => e.cle === cle);
  useTitreAriane(neuf ? (onglet === 'profils' ? 'Nouveau profil de PNJ' : 'Nouvelle fiche de combat') : element?.nom ?? 'Règles de séance', 'Outils');

  const aller = (o: Onglet, suite?: Record<string, string>, remplace = false) => { setEchec(null); setQ(adresseCatalogue(o, suite), { replace: remplace }); };
  const versListe = () => aller(onglet);
  useEffect(() => {
    if (parti === null) return;
    if (parti === `${nature} ${demande}`) aller(onglet, undefined, true);
    else setParti(null);
  }, [parti, demande]); // eslint-disable-line react-hooks/exhaustive-deps
  async function geste(faire: () => Promise<void>, dit: string) {
    setEchec(null);
    try { await faire(); await relire(); toast(dit); } catch (e) { setEchec(direErreur(e)); }
  }
  const entreesDe = (e: Element<unknown>): EntreeMenu[] => {
    if (e.origine === 'retire') return [{ libelle: 'Rétablir dans cet univers', onChoisir: () => void geste(() => acces.retirer(nature, e.cle, false), `« ${e.nom} » rétabli`) }];
    return [
      ...(e.donnees === null ? [] : [
        { libelle: 'Dupliquer', onChoisir: () => aller(onglet, { nouveau: '1', copie: e.cle }) },
        ...(onglet === 'profils' ? [{ libelle: 'Créer un profil qui en hérite', onChoisir: () => aller(onglet, { nouveau: '1', base: e.cle }) }] : []),
      ]),
      ...(e.origine === 'systeme'
        ? [{ libelle: 'Retirer de cet univers', onChoisir: () => void geste(() => acces.retirer(nature, e.cle, true), `« ${e.nom} » retiré de cet univers`) }]
        : [{ libelle: e.masque ? 'Rendre visible aux joueurs' : 'Masquer aux joueurs', onChoisir: () => void geste(() => acces.masquer(nature, e.cle, !e.masque, e.version), e.masque ? `« ${e.nom} » visible` : `« ${e.nom} » masqué aux joueurs`) }]),
      ...(e.origine === 'univers' ? [{ libelle: 'Supprimer…', danger: true, onChoisir: () => setAEffacer({ geste: 'supprimer', element: e }) }] : []),
      ...(e.origine === 'remplace' ? [{ libelle: 'Revenir à l’original…', danger: true, onChoisir: () => setAEffacer({ geste: 'original', element: e }) }] : []),
    ];
  };
  async function effacer(geste: GesteEffacer, e: Element<unknown>, confirme: boolean) {
    await acces.effacer(geste, nature, e.cle, e.version, confirme);
    setAEffacer(null);
    setEchec(null);
    setAvis(null);
    if (geste === 'supprimer') setParti(`${nature} ${e.cle}`);
    await relire();
    if (geste === 'original') setReprises((n) => n + 1);
    toast(geste === 'supprimer' ? `« ${e.nom} » supprimé` : `« ${e.nom} » : l’original est revenu`);
  }
  const boite = aEffacer && <Effacer {...aEffacer} nature={nature} acces={acces} onFermer={() => setAEffacer(null)} onConfirmer={(confirme) => effacer(aEffacer.geste, aEffacer.element, confirme)} />;
  const onEcrit = async (ecrite: string, textes: string[]) => {
    setAvis({ cle: ecrite, textes });
    await relire();
    // A new element opens only if the GM is still where it was saved from. The router writes the key of the current entry in the
    // history state (none for an address opened directly): an address would not tell a second creation from the first.
    if (cle !== ecrite && (window.history.state?.key ?? 'default') === ici.key) aller(onglet, { element: ecrite }, true);
  };
  const alerte = echec && <Alerte>{echec}</Alerte>;

  if (neuf || cle !== null) {
    if (!neuf && !element) return <Seule onRetour={versListe}><EtatVide titre="Cet élément n’est plus au catalogue."><p>Il a pu être renommé, ou le catalogue remplacé.</p></EtatVide></Seule>;
    if (element && (element.origine === 'retire' || element.donnees === null)) {
      return (
        <Seule onRetour={versListe}>
          {alerte}
          {element.origine === 'retire'
            ? <EtatVide titre={`« ${element.nom} » est retiré de cet univers.`}><p>Il reste dans le système de jeu. Rétablissez-le pour le lire ou le retoucher.</p><Bouton ecrit onClick={() => void geste(() => acces.retirer(nature, element.cle, false), `« ${element.nom} » rétabli`)}>Rétablir dans cet univers</Bouton></EtatVide>
            : <EtatVide titre={`« ${element.nom} » ne se lit pas ici.`}><p>Ses données ont une forme que cette page ne connaît pas. Réimportez-le.</p></EtatVide>}
        </Seule>
      );
    }
    const communs = {
      univers, acces, onEcrit, onRetour: versListe, avis: element && avis?.cle === element.cle ? avis.textes : [],
      entrees: element ? entreesDe(element) : [],
    };
    // The key remounts the editor on another element; one saved in place keeps what is open.
    const cleEditeur = neuf ? `neuf ${q}` : `${onglet} ${cle} ${reprises}`;
    return (
      <>
        {boite}
        {alerte}
        {onglet === 'profils'
          ? <EditeurProfil key={cleEditeur} {...communs} element={(element as ElementProfil | undefined) ?? null} depart={element ? brouillonDe(element as ElementProfil & { donnees: Profil }) : nouveauProfil(lecture.profils, q)} tous={lecture.profils} equipement={lecture.equipement} />
          : <EditeurVaisseau key={cleEditeur} {...communs} suffixe={suffixe} element={(element as ElementCombat | undefined) ?? null} depart={element ? brouillonDe(element as ElementCombat & { donnees: FicheCombat }) : copieDe(lecture.vaisseaux, q.get('copie')) ?? { cle: '', nom: '', resume: '', donnees: COMBAT_VIDE }} tous={lecture.vaisseaux} conceptions={lecture.conceptions} vueLue={vueLue} />}
      </>
    );
  }
  return (
    <div className="page-liste cat-page">
      <header className="tete-liste">
        <h1>Règles de séance</h1>
        <Bouton variante="principal" icone={Plus} onClick={() => aller(onglet, { nouveau: '1' })}>{onglet === 'profils' ? 'Nouveau profil' : 'Nouvelle fiche de combat'}</Bouton>
      </header>
      <Onglets etiquette="Catalogues de la séance" onglets={ONGLETS} actif={onglet} onChange={(o) => aller(o)} prefixe={PREFIXE} />
      {alerte}
      <div role="tabpanel" id={idPanneau(PREFIXE, onglet)} aria-labelledby={idOnglet(PREFIXE, onglet)}>
        <Liste key={onglet} onglet={onglet} tous={tous} lecture={lecture} acces={acces} filtre={filtres[onglet]} filtrer={(f) => setFiltres((x) => ({ ...x, [onglet]: { ...x[onglet], montres: PAGE, ...f } }))} ouvrir={(c) => aller(onglet, { element: c })} entreesDe={entreesDe} />
      </div>
      {boite}
    </div>
  );
}

/**
 * Before the universe's version of an element is erased: what uses it is read and said, and the GM decides. Something that
 * began to use it since the box opened is refused by the server: it is read again and shown, never passed over.
 */
function Effacer({ geste, element, nature, acces, onConfirmer, onFermer }: {
  geste: GesteEffacer; element: Element<unknown>; nature: Nature; acces: AccesCatalogues; onConfirmer: (confirme: boolean) => Promise<void>; onFermer: () => void;
}) {
  const [usages, setUsages] = useState<UsagesElement | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const [lecture, setLecture] = useState(0);
  useEffect(() => {
    let actif = true;
    acces.lireUsages(nature, element.cle).then((u) => { if (actif) setUsages(u); }, (e: unknown) => { if (actif) setEchec(direErreur(e)); });
    return () => { actif = false; };
  }, [acces, nature, element.cle, lecture]);
  const dits = usages && direUsages(usages, geste);
  async function confirmer() {
    setEnCours(true);
    setEchec(null);
    try { await onConfirmer(dits !== null && dits.lignes.length > 0); } catch (e) {
      setEnCours(false);
      if (!(e instanceof ElementUtilise)) return setEchec(direErreur(e));
      setUsages(null);
      setLecture((n) => n + 1);
    }
  }
  const quoi = nature === 'profils' ? 'le profil' : 'la fiche de combat';
  const effet = geste === 'supprimer' ? 'Cet élément quitte le catalogue de l’univers.'
    : `La version de cet univers est effacée, celle du système de jeu reprend sa place${element.masque ? ' et n’est plus masquée aux joueurs' : ''}.`;
  return (
    <BoiteDialogue titre={geste === 'supprimer' ? `Supprimer « ${element.nom} » ?` : `Revenir à l’original de « ${element.nom} » ?`}
      texte={`${effet} Ce geste ne s’annule pas.`} icone={geste === 'original' ? RotateCcw : undefined}
      action={geste === 'supprimer' ? `Supprimer ${quoi}` : 'Revenir à l’original'} enCours={enCours} desactive={usages === null} onConfirmer={() => void confirmer()} onFermer={onFermer} empilee>
      <div className="cat-usages" role="status">
        {dits === null ? echec === null && <p>Recherche de ce qui s’en sert…</p> : <p><strong>{dits.phrase}</strong></p>}
        {dits !== null && dits.lignes.length > 0 && <ul>{dits.lignes.map((l) => <li key={l.cle}>{l.texte}{l.ou.length > 0 && <small>{l.ou.join(' ; ')}</small>}</li>)}</ul>}
        {dits?.suite && <p>{dits.suite}</p>}
      </div>
      {echec && <Alerte>{echec}</Alerte>}
    </BoiteDialogue>
  );
}

function Seule({ onRetour, children }: { onRetour: () => void; children: ReactNode }) {
  return <div className="page-liste cat-page">{children}<p><Bouton onClick={onRetour}>Revenir à la liste</Bouton></p></div>;
}

/** A copy of an element: everything but the sheet it is, which has one of each at most. */
function copieDe<T extends { fiche?: string }>(tous: readonly Element<T>[], cle: string | null): Brouillon<T> | null {
  const e = tous.find((x) => x.cle === cle);
  if (!e?.donnees) return null;
  const { fiche: _f, ...reste } = e.donnees;
  const nom = `${e.nom} (copie)`;
  return { cle: cleDepuis(nom, new Set(tous.map((x) => x.cle))), nom, resume: e.resume, donnees: reste as T };
}
function nouveauProfil(tous: readonly ElementProfil[], q: URLSearchParams): Brouillon<Profil> {
  const base = tous.find((e) => e.cle === q.get('base') && e.origine !== 'retire');
  return copieDe(tous, q.get('copie')) ?? { cle: '', nom: '', resume: '', donnees: base?.donnees ? { v: 1, espece: base.donnees.espece, base: base.cle } : PROFIL_VIDE };
}

const plier = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function Liste({ onglet, tous, lecture, acces, filtre, filtrer, ouvrir, entreesDe }: {
  onglet: Onglet; tous: readonly Element<Profil | FicheCombat>[]; lecture: LectureCatalogues; acces: AccesCatalogues; filtre: Filtre; filtrer: (f: Partial<Filtre>) => void;
  ouvrir: (cle: string) => void; entreesDe: (e: Element<unknown>) => EntreeMenu[];
}) {
  const liens = [...new Set(tous.flatMap((e) => e.donnees?.appartient ?? []))];
  const [fiches] = useFiches(acces, liens);
  const lu = lectureDe(lecture.profils, lecture.equipement);
  const mots = plier(filtre.texte.trim());
  const vus = tous.filter((e) => (mots === '' || plier(`${e.nom} ${e.resume}`).includes(mots)) && (filtre.fiche === undefined || (e.donnees?.appartient ?? []).includes(filtre.fiche)));
  const Icone = onglet === 'profils' ? Bot : Rocket;
  /** The figures of a line, or that it needs a hand. */
  const chiffres = (e: Element<Profil | FicheCombat>): { texte: string; faute: boolean } => {
    if (e.donnees === null) return { texte: '', faute: true };
    if (onglet === 'vaisseaux') return { texte: direCombat(e.donnees as FicheCombat), faute: fautesCombat(e.donnees as FicheCombat).size > 0 };
    const r = resolu(e.cle, e.donnees as Profil, lu);
    return 'faute' in r ? { texte: '', faute: true } : { texte: direProfil(r.resolu), faute: false };
  };
  if (tous.length === 0) {
    return (
      <VideIcone icone={Icone}>
        <p>{onglet === 'profils' ? 'Aucun profil de PNJ. Créez-en un, ou importez un catalogue depuis les réglages de l’univers.' : 'Aucun vaisseau de combat. Créez une fiche, ou importez un catalogue depuis les réglages de l’univers.'}</p>
      </VideIcone>
    );
  }
  return (
    <>
      <div className="cat-filtres">
        <span className="cat-cherche"><Search size={16} strokeWidth={1.75} aria-hidden="true" /><Champ etiquette="Chercher" type="search" value={filtre.texte} onChange={(e: React.ChangeEvent<HTMLInputElement>) => filtrer({ texte: e.target.value })} /></span>
        {liens.length > 0 && <ChampChoix etiquette="Rattachés à" valeur={filtre.fiche} aucun="Toutes les fiches" options={liens.map((c) => ({ cle: c, nom: fiches.get(c)?.titre ?? c })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))} onChange={(fiche) => filtrer({ fiche })} />}
        <p role="status">{pluriel(vus.length, onglet === 'profils' ? 'profil' : 'fiche')}</p>
      </div>
      {vus.length === 0 && <p className="cat-aide">Rien ne correspond à ces filtres.</p>}
      <ul className="cat-liste">
        {vus.slice(0, filtre.montres).map((e) => {
          const { texte, faute } = chiffres(e);
          const base = onglet === 'profils' ? (e.donnees as Profil | null)?.base : undefined;
          return (
            <li key={e.cle} className={e.origine === 'retire' ? 'retire' : undefined}>
              <button type="button" className="cat-ouvrir" onClick={() => ouvrir(e.cle)}>
                <strong>{e.nom}</strong>
                {texte && <span>{texte}</span>}
                {e.resume && <small>{e.resume}</small>}
              </button>
              <span className="cat-pastilles">
                {faute && e.origine !== 'retire' && <Pastille sens="danger">À corriger</Pastille>}
                {base !== undefined && <Pastille sens="neutre">Hérite de {tous.find((x) => x.cle === base)?.nom ?? base}</Pastille>}
                <Marques e={e} />
              </span>
              <Menu icone={Ellipsis} etiquette={`Gestes sur « ${e.nom} »`} entrees={entreesDe(e)} />
            </li>
          );
        })}
      </ul>
      {vus.length > filtre.montres && <Bouton onClick={() => filtrer({ montres: filtre.montres + PAGE })}>Afficher la suite</Bouton>}
    </>
  );
}

/** A combat sheet for whoever does not manage the catalogue: a player reads the ship he may fly. */
export function VaisseauLu({ vue }: { vue: VueCombat }) {
  useTitreAriane(vue.nom, 'Outils');
  return (
    <div className="page-liste cat-page">
      <header className="tete-liste"><h1>{vue.nom}</h1></header>
      {vue.resume && <p className="cat-aide">{vue.resume}</p>}
      {vue.combat ? <section className="cat-joue" aria-label="Fiche de combat"><FicheJouee c={vue.combat} /></section> : <p>Les chiffres de ce vaisseau ne sont pas disponibles.</p>}
    </div>
  );
}
