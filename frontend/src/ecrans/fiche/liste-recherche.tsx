import { Eye, Search, SearchX, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';

import { lire, useConnexionPerdue } from '../../api';
import { useCharge } from '../../cadre-contexte';
import { Bouton, Champ, ChargementListe, ErreurChargement, PageIntrouvable, VideIcone } from '../../ui';
import '../liste.css';
import type { Fiche, PageFiches } from './types';
import type { TypeVue } from '../../types-contexte';
import { CarteFiche, ChargementGrille } from './vignette';
import { FiltreEtat, type EtatFiche } from './marque';
import { Arbre, type VueListe } from './arbre';
import { LIBELLE_SANS_SYSTEME } from './marque-personnalise';
import { STATUTS_AVENTURE, statutValide, type Statut } from './statut';

/** Longest search the server accepts (B-11). */
export const LONGUEUR_RECHERCHE = 100;

export type Visibilite = '' | 'joueurs' | 'mj';

const dans = (type: TypeVue) => `les ${type.pluriel.toLowerCase()}`;

interface Props {
  universId: string;
  type: TypeVue;
  /** The sub-type filter in force (E-8); with `onSousType` the filter is offered. */
  sousType?: string;
  onSousType?: (sousType: string) => void;
  /** The gone-mark filter in force (E-8); with `onEtat` and a type that carries the mark, the control is offered. */
  etat?: EtatFiche;
  onEtat?: (etat: EtatFiche) => void;
  statut?: string;
  onStatut?: (statut: string) => void;
  /** Editing is granted by E-8, never by a reusable list's default. */
  gestion?: boolean;
  /** The visibility filter in force (B-57, GM in GM mode): '' (all), 'joueurs' or 'mj'; with `onVisibilite` the filter is offered. */
  visibilite?: Visibilite;
  onVisibilite?: (visibilite: Visibilite) => void;
  /** « Masquer les éléments du système » in force (B-117); with `onSansSysteme` (attached universe) the box is offered. */
  sansSysteme?: boolean;
  onSansSysteme?: (actif: boolean) => void;
  /** Clear all the filters in one address update. */
  onToutEffacer?: () => void;
  /** The search in force (empty = the whole list). The caller owns it: address, local state… */
  recherche: string;
  onRecherche: (recherche: string) => void;
  /** Content of one row of a plain list; by default the grid of cards (E-8). */
  ligne?: (f: Fiche) => ReactNode;
  /** Shown between the field and the results, except on the empty plain list (`videListe` holds it then). */
  action?: ReactNode;
  /** The plain list (no search) has no sheet. */
  videListe: ReactNode;
  /** The remembered view (E-8): the tree shows only with no search and no sub-type filter. */
  vue?: VueListe;
  /** Shown beside « Chercher »: the « Grille / Arbre » switch. */
  bascule?: ReactNode;
  /** `&mode=joueur` when a GM looks as a player: the tree reloads under it. */
  suffixeMode?: string;
}

/** The list of one lore type with its search field (E-8); reused by the « Relier » form of E-9. */
export function ListeRecherche({ universId, type, recherche, onRecherche, sousType = '', onSousType, etat = '', onEtat, statut: brutStatut, onStatut, gestion = false, visibilite = '', onVisibilite, sansSysteme = false, onSansSysteme, onToutEffacer, ligne, action, videListe, vue = 'grille', bascule, suffixeMode = '' }: Props) {
  const caseSysteme = useRef<HTMLInputElement>(null);
  const perdue = useConnexionPerdue();
  const [saisie, setSaisie] = useState(recherche);
  const [erreur, setErreur] = useState<string>();
  const statut = type.type === 'aventure' ? statutValide(brutStatut) : '';

  // The search in force changed from outside (back button): the field follows.
  useEffect(() => {
    setSaisie(recherche);
    setErreur(undefined);
  }, [recherche]);

  function chercher(e?: FormEvent) {
    e?.preventDefault();
    if (perdue) return;
    const t = saisie.trim();
    if (t.length > LONGUEUR_RECHERCHE) return setErreur(`${LONGUEUR_RECHERCHE} caractères au plus.`);
    setErreur(undefined);
    if (t === '') setSaisie('');
    onRecherche(t);
  }

  function effacer() {
    setSaisie('');
    setErreur(undefined);
    onRecherche('');
  }

  function touche(e: KeyboardEvent) {
    if (e.key === 'Enter') chercher(e as unknown as FormEvent);
  }

  const base = `/api/univers/${universId}/fiches?type=${type.type}`;
  const avecSousType = sousType === '' ? base : `${base}&sousType=${encodeURIComponent(sousType)}`;
  const avecEtat = etat === '' || !type.disparu ? avecSousType : `${avecSousType}&etat=${etat}`;
  const avecStatut = statut === '' ? avecEtat : `${avecEtat}&statut=${statut}`;
  const avecVisibilite = visibilite === '' ? avecStatut : `${avecStatut}&visibilite=${visibilite}`;
  const avecOrigine = sansSysteme ? `${avecVisibilite}&origine=univers` : avecVisibilite;
  const chemin = (recherche === '' ? avecOrigine : `${avecOrigine}&q=${encodeURIComponent(recherche)}`) + suffixeMode;
  const etiquette = `Chercher dans ${dans(type)}`;

  return (
    <>
      <form className="recherche" onSubmit={chercher} noValidate role="search">
        <div className="champ-recherche">
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          <Champ
            etiquette={etiquette}
            zone
            rows={1}
            placeholder={etiquette}
            value={saisie}
            erreur={erreur}
            onChange={(e: { target: { value: string } }) => setSaisie(e.target.value)}
            onKeyDown={touche}
          />
        </div>
        {onEtat && type.disparu && <FiltreEtat mots={type.disparu} valeur={etat} onChoix={onEtat} />}
        {onSousType && <FiltreSousType universId={universId} type={type} valeur={sousType} onChoix={onSousType} suffixeMode={suffixeMode} />}
        {type.type === 'aventure' && onStatut && (
          <div className="filtre-sous-type">
            <Champ etiquette="Statut" liste value={statut} disabled={perdue} onChange={(e: { target: { value: string } }) => onStatut(e.target.value)}>
              <option value="">Statut : Tous</option>
              {(Object.keys(STATUTS_AVENTURE) as Statut[]).map((s) => <option key={s} value={s}>{STATUTS_AVENTURE[s].libelle}</option>)}
            </Champ>
          </div>
        )}
        {onVisibilite && <FiltreVisibilite valeur={visibilite} onChoix={onVisibilite} desactive={perdue} />}
        <div className="actions">
          <Bouton type="submit" disabled={perdue}>
            Chercher
          </Bouton>
          {recherche !== '' && (
            <Bouton variante="fantome" icone={X} onClick={effacer}>
              Effacer la recherche
            </Bouton>
          )}
          {sansSysteme && onToutEffacer && (
            <Bouton variante="fantome" icone={X} onClick={onToutEffacer}>
              Effacer les filtres
            </Bouton>
          )}
          {bascule}
        </div>
        {onSansSysteme && (
          <label className="filtre-sans-systeme">
            <input ref={caseSysteme} type="checkbox" checked={sansSysteme} disabled={perdue} onChange={(e) => onSansSysteme(e.target.checked)} /> {LIBELLE_SANS_SYSTEME}
          </label>
        )}
      </form>
      {vue === 'arbre' && recherche === '' && sousType === '' && etat === '' && statut === '' && visibilite === '' && !sansSysteme ? (
        <Arbre key={`${type.type}${suffixeMode}`} universId={universId} type={type} suffixeMode={suffixeMode} videListe={videListe} gestion={gestion} />
      ) : (
      <Resultats
        key={chemin}
        chemin={chemin}
        universId={universId}
        type={type}
        recherche={recherche}
        sousType={sousType}
        onSousType={onSousType}
        etat={etat}
        onEtat={onEtat}
        statut={statut}
        gestion={gestion}
        visibilite={visibilite}
        onVisibilite={onVisibilite}
        sansSysteme={sansSysteme}
        onAfficherSysteme={onSansSysteme && (() => {
          onSansSysteme(false);
          caseSysteme.current?.focus();
        })}
        onToutEffacer={onToutEffacer}
        ligne={ligne}
        action={action}
        videListe={videListe}
        onEffacer={effacer}
      />
      )}
    </>
  );
}

function Resultats({
  chemin,
  universId,
  type,
  recherche,
  sousType = '',
  onSousType,
  etat = '',
  onEtat,
  statut = '',
  gestion,
  visibilite = '',
  onVisibilite,
  sansSysteme = false,
  onAfficherSysteme,
  onToutEffacer,
  ligne,
  action,
  videListe,
  onEffacer,
}: Pick<Props, 'universId' | 'type' | 'recherche' | 'sousType' | 'onSousType' | 'etat' | 'onEtat' | 'statut' | 'gestion' | 'visibilite' | 'onVisibilite' | 'sansSysteme' | 'onToutEffacer' | 'ligne' | 'action' | 'videListe'> & {
  chemin: string;
  onAfficherSysteme?: () => void;
  onEffacer: () => void;
}) {
  const perdue = useConnexionPerdue();
  const [page, recharger] = useCharge<PageFiches>(chemin);
  const [suite, setSuite] = useState<{ fiches: Fiche[]; suivant: string | null } | null>(null);
  const [suiteEnCours, setSuiteEnCours] = useState(false);
  const [suiteEchec, setSuiteEchec] = useState(false);
  const [modifiees, setModifiees] = useState<Record<number, Fiche>>({});
  const cherche = recherche !== '';

  if (page.etat === 'chargement') {
    const texte = cherche ? 'Recherche…' : 'Chargement des fiches…';
    return ligne ? <ChargementListe texte={texte} /> : <ChargementGrille texte={texte} />;
  }
  if (page.etat === 'erreur' && page.statut === 404) return <PageIntrouvable />;
  if (page.etat === 'erreur') {
    return (
      <ErreurChargement
        texte={cherche ? 'Impossible de lancer la recherche.' : 'Impossible de charger les fiches.'}
        onReessayer={recharger}
      />
    );
  }
  const fiches = [...page.valeur.fiches, ...(suite?.fiches ?? [])]
    .map((f) => modifiees[f.id] ?? f)
    .filter((f) => statut === '' || f.charge.statut === statut);
  const suivant = suite ? suite.suivant : page.valeur.suivant;

  async function chargerSuite() {
    if (suiteEnCours || suivant === null) return;
    setSuiteEnCours(true);
    setSuiteEchec(false);
    try {
      const p = await lire<PageFiches>(`${chemin}&curseur=${encodeURIComponent(suivant)}`);
      setSuite((s) => ({ fiches: [...(s?.fiches ?? []), ...p.fiches], suivant: p.suivant }));
    } catch {
      setSuiteEchec(true);
    } finally {
      setSuiteEnCours(false);
    }
  }

  return (
    <>
      {fiches.length === 0 && sansSysteme ? (
        <VideIcone icone={SearchX}>
          <p role="status">Aucun résultat sans les éléments du système.</p>
          <Bouton variante="fantome" icone={Eye} onClick={onAfficherSysteme}>Afficher les éléments du système</Bouton>
        </VideIcone>
      ) : fiches.length === 0 && !cherche && etat !== '' && type.disparu ? (
        <VideIcone icone={SearchX}>
          <p>{etat === 'disparu' ? type.disparu.vide.disparu : type.disparu.vide.la}</p>
          <Bouton onClick={() => onEtat?.('')}>Voir tous {dans(type)}.</Bouton>
        </VideIcone>
      ) : fiches.length === 0 && type.type === 'aventure' && visibilite === '' && (cherche || sousType !== '' || statut !== '') ? (
        <VideIcone icone={SearchX}>
          <p>{cherche || sousType !== '' ? 'Aucune aventure ne correspond.' : 'Aucune aventure avec ce statut.'}</p>
          <Bouton onClick={onToutEffacer ?? onEffacer}>Voir toutes les aventures</Bouton>
        </VideIcone>
      ) : fiches.length === 0 && visibilite !== '' && (cherche || sousType !== '' || statut !== '') ? (
        <VideIcone icone={SearchX}>
          <p>Aucune fiche pour ces filtres.</p>
          <Bouton
            onClick={onToutEffacer}
          >
            Voir toutes les fiches
          </Bouton>
        </VideIcone>
      ) : fiches.length === 0 && !cherche && visibilite !== '' ? (
        <VideIcone icone={SearchX}>
          <p>{visibilite === 'mj' ? 'Aucune fiche réservée au MJ.' : 'Aucune fiche visible des joueurs.'}</p>
          <Bouton onClick={onToutEffacer}>Voir toutes les fiches</Bouton>
        </VideIcone>
      ) : fiches.length === 0 && !cherche && sousType !== '' ? (
        <VideIcone icone={SearchX}>
          <p>Aucune fiche de ce sous-type.</p>
          <Bouton onClick={() => onSousType?.('')}>Voir tous {dans(type)}</Bouton>
        </VideIcone>
      ) : fiches.length === 0 && !cherche ? (
        videListe
      ) : (
        <>
          {action}
          {fiches.length === 0 ? (
            <VideIcone icone={SearchX}>
              <p>
                Aucun résultat pour « {recherche} » dans {dans(type)}.
              </p>
              <Bouton onClick={onEffacer}>Effacer la recherche</Bouton>
            </VideIcone>
          ) : (
            <ul className={ligne ? 'liste-fiches' : 'grille-fiches'}>
              {fiches.map((f) => (
                <li key={f.id}>{ligne ? ligne(f) : <CarteFiche universId={universId} fiche={f} gestion={gestion}
                  onChange={(maj) => setModifiees((m) => ({ ...m, [maj.id]: maj }))} />}</li>
              ))}
            </ul>
          )}
        </>
      )}
      {suiteEchec && (
        <div className="echec" role="alert">
          Impossible de charger la suite.
        </div>
      )}
      {suivant !== null && (
        <Bouton ecrit={false} enCours={suiteEnCours} onClick={chargerSuite} disabled={perdue}>
          Charger la suite
        </Bouton>
      )}
    </>
  );
}

interface SousTypeCompte {
  sousType: string;
  nb: number;
}

const compte = (n: number) => (n > 9999 ? '9 999+' : String(n));

/** The « Sous-type » filter of E-8: the sub-types of the sheets of the type the reader sees, with their count. */
function FiltreSousType({
  universId,
  type,
  valeur,
  onChoix,
  suffixeMode,
}: {
  universId: string;
  type: TypeVue;
  valeur: string;
  onChoix: (sousType: string) => void;
  suffixeMode: string;
}) {
  const perdue = useConnexionPerdue();
  const [etat] = useCharge<{ sousTypes: SousTypeCompte[] }>(`/api/univers/${universId}/sous-types?type=${type.type}${suffixeMode}`);
  if (etat.etat === 'chargement') {
    return (
      <div className="filtre-sous-type">
        <Champ etiquette="Sous-type" liste disabled value="" onChange={() => {}}>
          <option value="">Sous-type : …</option>
        </Champ>
      </div>
    );
  }
  if (etat.etat === 'erreur') {
    return (
      <div className="filtre-sous-type">
        <p className="indispo" role="status">
          Sous-types indisponibles.
        </p>
      </div>
    );
  }
  const liste = etat.valeur.sousTypes;
  // Hidden when no readable sheet carries one — unless one is filtered (it must stay clearable).
  if (liste.length === 0 && valeur === '') return null;
  const inconnu = valeur !== '' && !liste.some((s) => s.sousType === valeur);
  return (
    <div className="filtre-sous-type">
      <Champ etiquette="Sous-type" liste value={valeur} disabled={perdue} onChange={(e: { target: { value: string } }) => onChoix(e.target.value)}>
        <option value="">Sous-type : tous</option>
        {inconnu && <option value={valeur}>{valeur}</option>}
        {liste.map((s) => (
          <option key={s.sousType} value={s.sousType} title={s.sousType}>
            {s.sousType} ({compte(s.nb)})
          </option>
        ))}
      </Champ>
    </div>
  );
}

/** The « Visibilité » filter of E-8 (GM in GM mode): three fixed values, no loading, no counts. */
function FiltreVisibilite({ valeur, onChoix, desactive }: { valeur: Visibilite; onChoix: (v: Visibilite) => void; desactive: boolean }) {
  return (
    <div className="filtre-visibilite">
      <Champ
        etiquette="Visibilité"
        liste
        disabled={desactive}
        value={valeur}
        onChange={(e: { target: { value: string } }) => onChoix(e.target.value as Visibilite)}
      >
        <option value="">Visibilité : toutes</option>
        <option value="joueurs">Visibles des joueurs</option>
        <option value="mj">Réservées au MJ</option>
      </Champ>
    </div>
  );
}
