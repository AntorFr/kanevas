import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { FileText, Plus } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { ErreurApi, appeler, lire, useConnexionPerdue } from '../api';
import { useBasculeMode, useCharge, useTitreAriane } from '../cadre-contexte';
import { retourDeEntree } from '../cadre/retour';
import type { Ecran } from '../registre';
import type { Role, UniversListe } from '../types';
import { Bouton, Champ, ErreurChargement, PageIntrouvable, SqueletteFiche, useToasts } from '../ui';
import './ecrans.css';
import './fiche/fiche.css';
import { PanneauSection, type Joueur } from './fiche/section';
import type { BlocOutil, FicheVue, Mention } from './fiche/types';
import { badgeFiche, iconeDuType, typeParType, useTypes } from '../types-contexte';
import { BlocMentions } from './fiche/mentions';
import { BlocsOutils } from './fiche/blocs-outils';
import { BlocContient } from './fiche/contient';
import { BandeauElement } from './fiche/bandeau-element';
import { BoutonPersonnaliser } from './fiche/actions-surcharge';
import { EnteteFiche, type MessageIllustration } from './fiche/entete';
import { blocsFicheVisibles, placeDe } from './fiche/registre-blocs-fiche';

/** Stable empty list: the mentions block resets on a new array. */
const AUCUNE: Mention[] = [];
const AUCUNE_BLOC: BlocOutil[] = [];
const ECHEC = 'L’action n’a pas abouti. Réessayez.';

type Etat =
  | { k: 'chargement' }
  | { k: 'erreur' }
  | { k: 'introuvable' }
  | { k: 'aucune-visible'; fiche: FicheVue }
  | { k: 'ok'; fiche: FicheVue };

/** E-9 Fiche: title, type badge, then the sections the caller may read (AD-39, AD-58, AD-59). */
function PageFiche() {
  const params = useParams();
  // `/univers/:id/fiche/:fid` or the readable `/univers/:id/:a/:b` (key `a:b`): references, never converted (B-101).
  const navigate = useNavigate();
  const { pathname, search, hash, state: etatNav } = useLocation();
  // After the address was replaced by the readable one the references stay those the sheet was read with:
  // the same sheet is not read again for a new address (its own).
  const remplace = useRef<{ vers: string; id: string; fid: string } | null>(null);
  const courants = remplace.current?.vers === pathname ? remplace.current : null;
  const id = courants?.id ?? params.id;
  const fid = courants?.fid ?? params.fid ?? `${params.a}:${params.b}`;
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const { types, etat: typesEtat } = useTypes();
  const [univers, rechargerUnivers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const [etatLu, setEtatLu] = useState<{ cle: string; etat: Etat }>({ cle: '', etat: { k: 'chargement' } });
  const [essai, setEssai] = useState(0);
  const [joueurs, setJoueurs] = useState<Joueur[]>([]);
  const [echec, setEchec] = useState<string>();
  const [titreSection, setTitreSection] = useState('');
  const [erreurTitre, setErreurTitre] = useState<string>();
  const [ajoutEnCours, setAjoutEnCours] = useState(false);
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [messageIll, setMessageIll] = useState<MessageIllustration>();
  // The server refused an illustration write (403): the account is no longer GM of this universe.
  const [roleRetire, setRoleRetire] = useState(false);

  useEffect(() => {
    setMessageIll(undefined);
    setRoleRetire(false);
  }, [id, fid]);

  const role: Role | undefined = univers.etat === 'ok' ? (roleRetire ? 'joueur' : univers.valeur.role) : undefined;
  // The GM / player toggle lives in the frame's top bar; it is offered unless the sheet does not exist.
  const mode = useBasculeMode(role === 'mj' && etatLu.etat.k !== 'introuvable');
  const modeEffectif: 'mj' | 'joueur' = role === 'mj' ? mode : 'joueur';
  const suffixe = role === 'mj' && mode === 'joueur' ? '?mode=joueur' : '';
  const base = `/api/univers/${id}/fiches/${fid}`;
  // A sheet read for another mode (or another sheet) is never shown: on the render where the mode flips,
  // before the effect reloads, the GM view with its closed sections must not flash under the player banner.
  const cle = `${base}${suffixe}`;
  const etat: Etat = etatLu.cle === cle ? etatLu.etat : { k: 'chargement' };
  const setEtat = useCallback((e: Etat) => setEtatLu({ cle, etat: e }), [cle]);
  const ficheVue = etat.k === 'ok' || etat.k === 'aucune-visible' ? etat.fiche : undefined;
  useTitreAriane(ficheVue?.titre, ficheVue && typeParType(types, ficheVue.type)?.pluriel, ficheVue?.ancetres);
  const introuvable = useCallback(() => setEtat({ k: 'introuvable' }), [setEtat]);

  // The address says the sheet by an id or a former key: replace it (no history entry) by the readable one.
  // Only when the answer carries the keys: a player's body has no `cle` and keeps the address as typed.
  const cleUnivers = univers.etat === 'ok' ? univers.valeur.cle : undefined;
  const cleFiche = ficheVue?.cle;
  useEffect(() => {
    if (cleUnivers === undefined || cleFiche === undefined || typesEtat !== 'ok' || etat.k === 'chargement') return;
    const retourAttendu = retourDeEntree(etatNav, pathname);
    const cible = adresseFiche(cleUnivers, cleFiche, types.map((t) => t.type));
    if (pathname === cible) return;
    remplace.current = { vers: cible, id: id!, fid: fid };
    navigate(`${cible}${search}${hash}`, { replace: true, state: retourAttendu ? { ...(etatNav as object | null), retour: retourAttendu } : etatNav }); // the entry's state (« Retour à … ») follows the readable address
  }, [cleUnivers, cleFiche, types, typesEtat, pathname, search, hash, navigate, etat.k, id, fid, etatNav]);

  // The mode the payload in `etat` was read in: after a switch the old sections (GM-only ones included)
  // must not be drawn for even one frame, so a stale payload counts as loading.
  const [chargeAvec, setChargeAvec] = useState(suffixe);
  const perime = chargeAvec !== suffixe;

  const charger = useCallback(async (): Promise<Etat> => {
    try {
      return { k: 'ok', fiche: await lire<FicheVue>(`${base}${suffixe}`) };
    } catch (e) {
      if (!(e instanceof ErreurApi) || e.statut !== 404) return { k: 'erreur' };
      if (suffixe === '') return { k: 'introuvable' };
      // Player mode: nothing readable by players, or no such sheet? Ask in GM mode.
      try {
        return { k: 'aucune-visible', fiche: await lire<FicheVue>(base) };
      } catch (e2) {
        return e2 instanceof ErreurApi && e2.statut === 404 ? { k: 'introuvable' } : { k: 'erreur' };
      }
    }
  }, [base, suffixe]);

  useEffect(() => {
    let actif = true;
    setEtat({ k: 'chargement' });
    charger().then((e) => {
      if (!actif) return;
      setEtat(e);
      setChargeAvec(suffixe);
    });
    return () => {
      actif = false;
    };
  }, [charger, essai, suffixe]);

  // The authors a GM may pick: the players of the universe.
  useEffect(() => {
    if (role !== 'mj') return;
    let actif = true;
    lire<(Joueur & { role: Role })[]>(`/api/univers/${id}/membres`).then(
      (m) => actif && setJoueurs(m.filter((x) => x.role === 'joueur')),
      () => undefined,
    );
    return () => {
      actif = false;
    };
  }, [id, role]);

  /** Silent refetch after a write: the sections stay mounted, edits in progress are kept. */
  const rafraichir = useCallback(async () => {
    const e = await charger();
    if (e.k === 'ok' || e.k === 'aucune-visible') {
      setEtat(e);
      setChargeAvec(suffixe);
    }
  }, [charger, suffixe]);

  // The assistant wrote into this sheet (« Ouvrir la section » from its panel): read it again.
  useEffect(() => {
    const relire = () => void rafraichir();
    window.addEventListener('kanevas:fiche-ecrite', relire);
    return () => window.removeEventListener('kanevas:fiche-ecrite', relire);
  }, [rafraichir]);

  if (univers.etat === 'erreur' && univers.statut === 404) return <PageIntrouvable />;
  if (etat.k === 'introuvable') return <PageIntrouvable />;
  if (etat.k === 'chargement' || perime || univers.etat === 'chargement') return <SqueletteFiche cadre />;
  if (etat.k === 'erreur' || univers.etat === 'erreur') {
    return <ErreurChargement texte="Impossible de charger cette fiche." onReessayer={() => {
      setEssai((n) => n + 1);
      if (univers.etat === 'erreur') rechargerUnivers();
    }} />;
  }

  // The children read and link by the numeric id, whatever the address says (id, key or former key).
  const uid = String(univers.etat === 'ok' ? univers.valeur.id : id);
  const fiche = etat.fiche;
  // An element of the system, opened from a universe: read-only for everyone (AD-157), the system's own right decides what is read.
  const element = fiche.origine === 'systeme';
  const mj = role === 'mj' && !element;
  const sections = etat.k === 'ok' ? fiche.sections : [];
  const modeLu: 'mj' | 'joueur' = element ? 'joueur' : modeEffectif;
  const gestion = mj && modeEffectif === 'mj';
  const tous = element ? [] : blocsFicheVisibles(fiche.type, modeLu);
  const blocs = tous.filter((b) => placeDe(b) === 'haut');
  const blocsBas = tous.filter((b) => placeDe(b) === 'bas');

  async function ordonner(index: number, delta: number) {
    const ids = sections.map((s) => s.id);
    const autre = index + delta;
    [ids[index], ids[autre]] = [ids[autre]!, ids[index]!];
    await appeler('PUT', `${base}/ordre`, { ids });
    await rafraichir();
  }

  function fermerAjout() {
    setAjoutOuvert(false);
    setTitreSection('');
    setErreurTitre(undefined);
  }

  async function ajouter(e: FormEvent) {
    e.preventDefault();
    if (ajoutEnCours) return;
    const t = titreSection.trim();
    if (t === '') return setErreurTitre('le titre est obligatoire.');
    if (t.length > 80) return setErreurTitre('80 caractères au plus.');
    setErreurTitre(undefined);
    setEchec(undefined);
    setAjoutEnCours(true);
    try {
      await appeler('POST', `${base}/sections`, { titre: t });
      fermerAjout();
      await rafraichir();
      toast(`Section « ${t} » ajoutée — fermée aux joueurs`);
    } catch {
      setEchec(ECHEC);
    } finally {
      setAjoutEnCours(false);
    }
  }

  const Icone = iconeDuType(types, fiche.type);
  const formulaire = gestion && etat.k === 'ok' && ajoutOuvert;
  return (
    <article className="fiche" aria-labelledby="titre-fiche">
      {element && fiche.systeme && <BandeauElement systeme={fiche.systeme} />}
      <EnteteFiche
        key={`${id}/${fid}/${gestion}`}
        universId={uid}
        fiche={fiche}
        gestion={gestion && etat.k === 'ok'}
        modeJoueur={mj && modeLu === 'joueur'}
        badge={badgeFiche(types, fiche)}
        systemeId={univers.etat === 'ok' ? univers.valeur.systeme?.id : undefined}
        actionsElement={element && role === 'mj' && modeEffectif === 'mj' ? <BoutonPersonnaliser universId={uid} fiche={fiche} /> : undefined}
        Icone={Icone}
        message={messageIll}
        setMessage={setMessageIll}
        rafraichir={rafraichir}
        onIntrouvable={introuvable}
        onDroitPerdu={() => {
          setRoleRetire(true);
          void rafraichir();
        }}
      />
      {etat.k === 'ok' && blocs.length > 0 && (
        <div className="blocs-fiche">
          {blocs.map((bloc) => (
            <bloc.composant key={`${id}/${fid}/${modeLu}/${suffixe}/${bloc.id}`} universId={uid} fiche={fiche} role={modeLu} suffixeMode={suffixe} />
          ))}
        </div>
      )}
      {echec && (
        <div className="alerte echec" role="alert">
          <span>{echec}</span>
        </div>
      )}
      {etat.k === 'aucune-visible' ? (
        <div className="etat">Aucune section n’est visible des joueurs.</div>
      ) : sections.length === 0 ? (
        <div className="etat vide-fiche">
          <FileText size={24} strokeWidth={1.5} aria-hidden="true" />
          <p>{gestion ? 'Cette fiche n’a pas encore de section.' : 'Aucune section.'}</p>
          {gestion && !ajoutOuvert && (
            <Bouton variante="principal" ecrit icone={Plus} onClick={() => setAjoutOuvert(true)}>
              Ajouter une section
            </Bouton>
          )}
        </div>
      ) : (
        <div className="sections">
          {sections.map((s, i) => (
            <PanneauSection
              key={s.id}
              universId={uid}
              fiche={fiche}
              section={s}
              role={modeLu}
              suffixeMode={suffixe}
              joueurs={joueurs}
              premiere={i === 0}
              derniere={i === sections.length - 1}
              rafraichir={rafraichir}
              onMonter={() => ordonner(i, -1)}
              onDescendre={() => ordonner(i, 1)}
            />
          ))}
        </div>
      )}
      {!element && <BlocContient universId={uid} ficheId={fiche.id} suffixeMode={suffixe} />}
      {etat.k === 'ok' && blocsBas.map((bloc) => (
        <bloc.composant key={`${id}/${fid}/${modeLu}/${suffixe}/${bloc.id}`} universId={uid} fiche={fiche} role={modeLu} suffixeMode={suffixe} />
      ))}
      {etat.k === 'ok' && !element && (
        <BlocMentions
          universId={uid}
          ficheId={fiche.id}
          mentions={fiche.mentions ?? AUCUNE}
          suite={fiche.mentionsSuite ?? false}
          restantes={fiche.mentionsRestantes ?? 0}
          suffixeMode={suffixe}
        />
      )}
      {etat.k === 'ok' && !element && <BlocsOutils blocs={fiche.blocs ?? AUCUNE_BLOC} />}
      {gestion && etat.k === 'ok' && (
        <div className={`ajout-section${formulaire ? ' ouvert' : ''}`}>
          {!formulaire && sections.length > 0 && (
            <button type="button" aria-disabled={perdue || undefined} onClick={() => !perdue && setAjoutOuvert(true)}>
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              Ajouter une section
              <small>Elle naît vide et fermée aux joueurs.</small>
            </button>
          )}
          {formulaire && (
            <form onSubmit={ajouter} noValidate onKeyDown={(e) => e.key === 'Escape' && fermerAjout()}>
              <Champ
                etiquette="Titre de la section"
                value={titreSection}
                autoFocus
                placeholder="Par exemple : Ce qu’il sait du sceau"
                autoComplete="off"
                erreur={erreurTitre}
                onChange={(e: { target: { value: string } }) => setTitreSection(e.target.value)}
              />
              <div className="boutons">
                <Bouton onClick={fermerAjout}>Annuler</Bouton>
                <Bouton type="submit" variante="principal" ecrit enCours={ajoutEnCours}>
                  Ajouter la section
                </Bouton>
              </div>
            </form>
          )}
        </div>
      )}
    </article>
  );
}

/** The readable address of a sheet (B-101): `/univers/<u>/<a>/<b>` for a key `a:b` of a registered type, else `/univers/<u>/fiche/<key>`. */
export function adresseFiche(cleUnivers: string, cle: string, typesConnus: string[]): string {
  const [a, b, ...reste] = cle.split(':');
  return b !== undefined && reste.length === 0 && typesConnus.includes(a!)
    ? `/univers/${cleUnivers}/${a}/${b}`
    : `/univers/${cleUnivers}/fiche/${cle}`;
}

export default [
  { chemin: '/univers/:id/fiche/:fid', composant: PageFiche, arbre: true, outil: 'base' },
  { chemin: '/univers/:id/:a/:b', composant: PageFiche, arbre: true, outil: 'base' },
] satisfies Ecran[];
