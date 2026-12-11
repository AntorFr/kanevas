import { LayoutGrid, ListTree, Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { appeler, ErreurApi, lire, useConnexionPerdue } from '../api';
import { useBasculeMode, useCharge, useVue } from '../cadre-contexte';
import type { Ecran } from '../registre';
import type { UniversListe } from '../types';
import { Bouton, Champ, ErreurChargement, Fenetre, PageIntrouvable, VideIcone, useToasts } from '../ui';
import { MAX_SOUS_TYPE } from './fiche/sous-type';
import './ecrans.css';
import './fiche/fiche.css';
import './liste.css';
import { lireVue, memoriserVue, type VueListe } from './fiche/arbre';
import { etatDe } from './fiche/marque';
import { ListeRecherche, type Visibilite } from './fiche/liste-recherche';
import { ChargementGrille } from './fiche/vignette';
import type { Fiche } from './fiche/types';
import { iconeDuType, typeParSlug, typesActifs, useTypes, type TypeVue } from '../types-contexte';
import { statutValide } from './fiche/statut';
import { ParentAventure } from './fiche/parent-aventure';

const ECHEC = 'L’action n’a pas abouti. Réessayez.';

/** E-8 Liste de fiches: one sheet type, 100 at a time; the GM creates. */
function ListeFiches() {
  const { id, type: slug } = useParams();
  return <Liste key={`${id}/${slug}`} universId={id!} slug={slug} />;
}

function Liste({ universId, slug }: { universId: string; slug: string | undefined }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [univers] = useCharge<UniversListe>(`/api/univers/${universId}`);
  const { types, etat: etatTypes, recharger: rechargerTypes } = useTypes();
  const [creation, setCreation] = useState(false);
  const role = univers.etat === 'ok' ? univers.valeur.role : undefined;
  const perdue = useConnexionPerdue();
  const mode = useBasculeMode(role === 'mj');
  const { setMode } = useVue();
  const initialise = useRef(false);
  const precedent = useRef(mode);
  useEffect(() => {
    if (role !== 'mj' || initialise.current) return;
    initialise.current = true;
    if (params.get('mode') === 'joueur') {
      precedent.current = 'joueur';
      setMode('joueur');
    }
  }, [role, params, setMode]);
  useEffect(() => {
    if (mode === precedent.current) return;
    precedent.current = mode;
    if (!initialise.current) return;
    setParams((p) => {
      const n = majParam(p, 'mode', mode === 'joueur' ? 'joueur' : '');
      if (mode === 'joueur') n.delete('visibilite');
      return n;
    }, { replace: true });
  }, [mode, setParams]);
  const modeJoueur = role === 'mj' && (mode === 'joueur' || params.get('mode') === 'joueur');
  const [vues, setVues] = useState<Record<string, VueListe>>({});

  // Player mode drops the parameter (back in GM mode the filter is « Toutes » again).
  const sansFiltre = role !== undefined && (role !== 'mj' || params.get('mode') === 'joueur');
  const aParam = params.has('visibilite');
  useEffect(() => {
    if (sansFiltre && aParam) setParams((p) => majParam(p, 'visibilite', ''), { replace: true });
  }, [sansFiltre, aParam, setParams]);

  if (univers.etat === 'chargement' || (univers.etat === 'ok' && etatTypes === 'chargement')) {
    return (
      <div className="page-liste page-grille">
        <ChargementGrille texte="Chargement des fiches…" />
      </div>
    );
  }
  if (univers.etat === 'erreur' && univers.statut === 404) return <PageIntrouvable />;
  if (univers.etat === 'erreur') {
    return <ErreurChargement texte="Impossible de charger les fiches." onReessayer={() => window.location.reload()} />;
  }
  if (etatTypes === 'erreur') {
    return <ErreurChargement texte="Impossible de charger les types." onReessayer={rechargerTypes} />;
  }
  const type = typeParSlug(types, slug);
  if (!type) return <PageIntrouvable />;
  const mj = univers.valeur.role === 'mj';
  // B-57: the filter exists for the GM in GM mode only; anywhere else the parameter is ignored.
  const offreVisibilite = mj && !modeJoueur;
  const v = params.get('visibilite');
  const visibilite: Visibilite = offreVisibilite && (v === 'mj' || v === 'joueurs') ? v : '';
  const vue = vues[type.type] ?? lireVue(universId, type.type);
  const gestion = mj && !modeJoueur;
  const statut = type.type === 'aventure' ? statutValide(params.get('statut')) : '';
  // B-117: the box exists only in a universe attached to a system; the address alone keeps it, per list.
  const rattache = Boolean(univers.valeur.systeme);
  const sansSysteme = rattache && params.get('sans-systeme') === '1';
  const filtree = Boolean(sansSysteme || params.get('q')?.trim() || params.get('sousType') || statut || visibilite || (type.disparu && etatDe(params.get('etat'))));
  const choisirVue = (v: VueListe) => {
    memoriserVue(universId, type.type, v);
    setVues((m) => ({ ...m, [type.type]: v }));
  };
  const nouveau = (
    <Bouton variante="principal" ecrit disabled={perdue} icone={Plus} title={type.nouveau} onClick={() => setCreation(true)}>
      <span className="lib-creer">{type.nouveau}</span>
    </Bouton>
  );

  return (
    <div className="page-liste page-grille">
      <header className="tete-liste">
        <span className="glyphe-type" aria-hidden="true">
          <Glyphe type={type.type} />
        </span>
        <h1>{type.pluriel}</h1>
        {gestion && type.active && nouveau}
      </header>
      {!type.active && <p className="note-type">Ce type est désactivé dans cet univers.</p>}
      <ListeRecherche
        universId={universId}
        type={type}
        vue={vue}
        gestion={gestion}
        suffixeMode={modeJoueur ? '&mode=joueur' : ''}
        bascule={<BasculeVue vue={filtree ? 'grille' : vue} onChoix={choisirVue} />}
        recherche={params.get('q')?.trim() ?? ''}
        onRecherche={(q) => setParams((p) => majParam(p, 'q', q))}
        sousType={params.get('sousType') ?? ''}
        onSousType={(v) => setParams((p) => majParam(p, 'sousType', v))}
        etat={type.disparu ? etatDe(params.get('etat')) : ''}
        onEtat={(v) => setParams((p) => majParam(p, 'etat', v))}
        statut={statut}
        onStatut={(v) => setParams((p) => majParam(p, 'statut', v))}
        onToutEffacer={() => setParams((p) => {
          const n = new URLSearchParams(p);
          for (const cle of ['q', 'sousType', 'statut', 'visibilite', 'etat', 'sans-systeme']) n.delete(cle);
          return n;
        })}
        sansSysteme={sansSysteme}
        onSansSysteme={rattache ? (v) => setParams((p) => majParam(p, 'sans-systeme', v ? '1' : ''), { replace: true }) : undefined}
        visibilite={visibilite}
        onVisibilite={offreVisibilite ? (v) => setParams((p) => majParam(p, 'visibilite', v)) : undefined}
        videListe={
          <VideIcone icone={iconeDuType(types, type.type)}>
            <p>{type.aucun} {gestion ? 'pour l’instant.' : 'à voir pour l’instant.'}</p>
          </VideIcone>
        }
      />
      {creation && gestion && (
        <FenetreCreation
          universId={universId}
          type={type}
          onFermer={() => setCreation(false)}
          onCree={(f) => navigate(`/univers/${universId}/fiche/${f.id}`)}
        />
      )}
    </div>
  );
}

/** « Grille / Arbre » (E-8), kept per type in the browser. */
function BasculeVue({ vue, onChoix }: { vue: VueListe; onChoix: (v: VueListe) => void }) {
  return (
    <div className="bascule-vue" role="group" aria-label="Affichage">
      <button type="button" aria-pressed={vue === 'grille'} onClick={() => onChoix('grille')}>
        <LayoutGrid size={16} strokeWidth={1.75} aria-hidden="true" />
        Grille
      </button>
      <button type="button" aria-pressed={vue === 'arbre'} onClick={() => onChoix('arbre')}>
        <ListTree size={16} strokeWidth={1.75} aria-hidden="true" />
        Arbre
      </button>
    </div>
  );
}

function majParam(p: URLSearchParams, cle: string, valeur: string) {
  const n = new URLSearchParams(p);
  if (valeur === '') n.delete(cle);
  else n.set(cle, valeur);
  return n;
}

function Glyphe({ type }: { type: string }) {
  const { types } = useTypes();
  const Icone = iconeDuType(types, type);
  return <Icone size={20} strokeWidth={1.75} />;
}


function FenetreCreation({
  universId,
  type: depart,
  onFermer,
  onCree,
}: {
  universId: string;
  type: TypeVue;
  onFermer: () => void;
  onCree: (f: Fiche) => void;
}) {
  const { types, recharger: rechargerTypes } = useTypes();
  const choix = typesActifs(types).filter((t) => t.reglable);
  const [typeChoisi, setTypeChoisi] = useState(depart.type);
  const type = types.find((t) => t.type === typeChoisi) ?? depart;
  const aventure = type.type === 'aventure';
  const [titre, setTitre] = useState('');
  const [titreSaisi, setTitreSaisi] = useState(false);
  const [sousType, setSousType] = useState('');
  const [deja, setDeja] = useState<string[]>([]);
  const [pj, setPj] = useState(false);
  const [parent, setParent] = useState<Pick<Fiche, 'id' | 'titre'> | null>(null);
  const [visible, setVisible] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const [erreurSousType, setErreurSousType] = useState<string>();
  const [echec, setEchec] = useState<string>();
  const [enCours, setEnCours] = useState(false);
  const { toast } = useToasts();
  const idListe = useId();
  const perdue = useConnexionPerdue();
  const titreInvalide = titre.trim().length === 0 || titre.trim().length > 120;
  const suggestions = aventure ? [...new Set(['Campagne', 'Scénario', ...deja])] : deja;

  // The sub-types already used for the chosen type, for the completion; a failure leaves the field free.
  useEffect(() => {
    let actif = true;
    setDeja([]);
    lire<{ sousTypes: { sousType: string }[] }>(`/api/univers/${universId}/sous-types?type=${type.type}`).then(
      (r) => actif && setDeja(r.sousTypes.map((s) => s.sousType)),
      () => {},
    );
    return () => {
      actif = false;
    };
  }, [universId, type.type]);

  async function creer(e: FormEvent) {
    e.preventDefault();
    if (enCours || perdue || !type.active) return;
    const t = titre.trim();
    const st = sousType.trim();
    const eTitre = aventure && titreInvalide ? 'Donnez un titre de 1 à 120 caractères.'
      : t === '' ? 'le titre est obligatoire.' : t.length > 120 ? '120 caractères au plus.' : undefined;
    const eSousType = Array.from(st).length > MAX_SOUS_TYPE ? `${MAX_SOUS_TYPE} caractères au plus.` : undefined;
    setErreur(eTitre);
    setErreurSousType(eSousType);
    if (eTitre || eSousType) return;
    setEchec(undefined);
    setEnCours(true);
    try {
      const f = await appeler<Fiche>('POST', `/api/univers/${universId}/fiches`, {
        type: type.type,
        titre: t,
        ...(st === '' ? {} : { sousType: st }),
        ...(type.type === 'personnage' ? { charge: { pj } } : {}),
        ...(aventure ? { parent: parent?.id ?? null, sections: [{ titre: 'Présentation', joueursLisent: visible }] } : {}),
      });
      toast(`« ${f.titre} » créée`);
      onCree(f);
    } catch (err) {
      if (err instanceof ErreurApi && err.code === 'type_desactive') {
        setEchec('Ce type est désactivé dans cet univers.');
        rechargerTypes();
      } else {
        setEchec(ECHEC);
      }
      setEnCours(false);
    }
  }

  return (
    <Fenetre titre={type.nouveau} onFermer={onFermer}>
      <form onSubmit={creer} noValidate>
        {echec && (
          <div className="echec" role="alert">
            {echec}
          </div>
        )}
        <fieldset className="creation-fiche-champs" disabled={enCours}>
        <Champ etiquette="Titre" value={titre} erreur={aventure && titreSaisi && titreInvalide ? 'Donnez un titre de 1 à 120 caractères.' : erreur}
          onChange={(e: { target: { value: string } }) => { setTitre(e.target.value); setTitreSaisi(true); setErreur(undefined); }} />
        <Champ
          etiquette="Type"
          liste
          value={type.type}
          onChange={(e: { target: { value: string } }) => {
            setTypeChoisi(e.target.value);
            setSousType('');
            setErreurSousType(undefined);
            setParent(null);
            setVisible(false);
            setEchec(undefined);
          }}
        >
          {!type.active && <option value={type.type}>{type.singulier} (désactivé)</option>}
          {choix.map((t) => (
            <option key={t.type} value={t.type}>
              {t.singulier}
            </option>
          ))}
        </Champ>
        {type.type === 'personnage' && (
          <div className="choix" role="radiogroup" aria-label="Nature du personnage">
            <label>
              <input type="radio" name="nature" checked={pj} onChange={() => setPj(true)} /> PJ
            </label>
            <label>
              <input type="radio" name="nature" checked={!pj} onChange={() => setPj(false)} /> PNJ
            </label>
          </div>
        )}
        <Champ
          etiquette="Sous-type"
          facultatif
          value={sousType}
          list={suggestions.length > 0 ? idListe : undefined}
          autoComplete="off"
          erreur={erreurSousType}
          onChange={(e: { target: { value: string } }) => {
            setSousType(e.target.value);
            setErreurSousType(undefined);
          }}
        />
        {suggestions.length > 0 && (
          <datalist id={idListe} title={`Sous-types de ${type.singulier.toLowerCase()} déjà employés`}>
            {suggestions.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        )}
        {aventure && <>
          <ParentAventure universId={universId} valeur={parent} onChange={setParent} />
          <label className="creation-visibilite">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
            Visible des joueurs
          </label>
        </>}
        </fieldset>
        <div className="actions">
          <Bouton type="submit" variante="principal" ecrit enCours={enCours} disabled={!type.active || (aventure && titreInvalide)}>
            {aventure ? "Créer l'aventure" : 'Créer la fiche'}
          </Bouton>
          <Bouton onClick={onFermer}>Annuler</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}

export default { chemin: '/univers/:id/fiches/:type', composant: ListeFiches, arbre: true, outil: 'base' } satisfies Ecran;
