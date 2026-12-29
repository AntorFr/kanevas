import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Images, PanelRight, Pencil, Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import { ErreurApi, appeler, envoyerFichier, lire, useConnexionPerdue } from '../api';
import { useBasculeMode, useCharge, useTitreAriane, useVue } from '../cadre-contexte';
import type { Ecran } from '../registre';
import type { UniversListe } from '../types';
import { Alerte, BoiteDialogue, Bouton, Champ, Chargement, ErreurChargement, Onglets, PageIntrouvable, Pastille } from '../ui';
import { idOnglet, idPanneau } from '../ui/onglets';
import { useMedia, TELEPHONE } from '../cadre/media';
import { useAnnexe } from '../cadre/annexe';
import { useEtatDeVue } from '../cadre/retour';
import { BarreElement } from '../ui/barre-element';
import { LienFiche } from './carte/lien-fiche';
import { BandeauSurface, CommandesSurface, PanneauSurface } from '../cadre/surface';
import { Refus } from '../cadre/refus';
import './ecrans.css';
import './cartes/cartes.css';
import './carte/carte.css';
import { adresseFond, FORMES, type Carte } from './cartes/commun';
import { AjoutFiche } from './carte/ajout-fiche';
import { LigneRattachee } from './carte/rattache';
import { TexteCarte } from './carte/texte';
import { CadreGraphe } from './carte/cadre-graphe';
import { CadreIllustre } from './carte/cadre-illustre';
import { libelleDuType, useTypes } from '../types-contexte';
import { ECHEC, type CarteLue, type Element } from './carte/types';

const NON_IMAGE = 'Erreur : ce fichier n’est pas une image (PNG, JPEG, GIF ou WebP).';
/** The refusal carries the ceiling of the moment (B-89): the message says it. */
const tropLourd = (limiteMo: unknown) =>
  typeof limiteMo === 'number' ? `Image trop lourde : ${limiteMo} Mo au plus.` : 'Image trop lourde.';

type Onglet = 'sur' | 'texte' | 'proprietes';

type Etat =
  | { k: 'chargement' }
  | { k: 'erreur' }
  | { k: 'introuvable' }
  | { k: 'mode-joueur' }
  | { k: 'ok'; lue: CarteLue };

/** E-11 Carte: the frame, the list « Sur la carte », the GM's gestures; player mode shows what a player sees (AD-39). */
function PageCarte() {
  const { id, cid } = useParams();
  const [univers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const mj = univers.etat === 'ok' && univers.valeur.role === 'mj';
  const mode = useBasculeMode(mj);
  const suffixe = mj && mode === 'joueur' ? '?mode=joueur' : '';
  const [etat, setEtat] = useState<Etat>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);
  const base = `/api/univers/${id}/cartes/${cid}`;

  useEffect(() => {
    let actif = true;
    setEtat({ k: 'chargement' });
    lire<CarteLue>(`${base}${suffixe}`).then(
      (lue) => actif && setEtat({ k: 'ok', lue }),
      (e: unknown) => {
        if (!actif) return;
        if (e instanceof ErreurApi && e.statut === 404) return setEtat({ k: 'introuvable' });
        if (e instanceof ErreurApi && e.statut === 403 && e.code === 'mode_joueur') return setEtat({ k: 'mode-joueur' });
        setEtat({ k: 'erreur' });
      },
    );
    return () => {
      actif = false;
    };
  }, [base, suffixe, essai]);

  const titre = etat.k === 'ok' ? etat.lue.carte.titre : undefined;
  useTitreAriane(titre, 'Cartes');

  if (univers.etat === 'erreur' && univers.statut === 404) return <PageIntrouvable />;
  if (etat.k === 'introuvable') return <PageIntrouvable />;
  if (etat.k === 'chargement' || univers.etat === 'chargement') return <Chargement />;
  if (etat.k === 'erreur' || univers.etat === 'erreur') {
    return <ErreurChargement page onReessayer={() => setEssai((n) => n + 1)} />;
  }
  if (etat.k === 'mode-joueur') return <CarteCachee />;
  return <Corps key={`${id}/${cid}`} universId={id!} base={base} lue={etat.lue} onLue={(lue) => setEtat({ k: 'ok', lue })} />;
}

/** Player mode on a map the players cannot see: the GM's own sentence, and the way out. */
function CarteCachee() {
  const { setMode } = useVue();
  return (
    <div className="page-message" role="alert">
      <Refus />
      <h1>Les joueurs ne voient pas cette carte : elle n’est pas visible.</h1>
      <div className="actions">
        <Bouton onClick={() => setMode('mj')}>Quitter le mode Joueur</Bouton>
        <Link className="bouton neutre" to="/">
          Mes univers
        </Link>
      </div>
    </div>
  );
}

function Corps({
  universId,
  base,
  lue,
  onLue,
}: {
  universId: string;
  base: string;
  lue: CarteLue;
  onLue: (l: CarteLue) => void;
}) {
  const perdue = useConnexionPerdue();
  const { types } = useTypes();
  const { mode } = useVue();
  const { carte, elements } = lue;
  // The server decides what the caller may write; player mode never writes.
  const gerer = lue.peutEcrire && mode === 'mj';
  const illustree = carte.forme === 'illustree';
  const [echec, setEchec] = useState(false);
  const [messageFond, setMessageFond] = useState<string>();
  const [selection, setSelection] = useState<number>();
  const [confirme, setConfirme] = useState<{ id: number; lieu: 'liste' | 'panneau' }>();
  const [retraitEnCours, setRetraitEnCours] = useState(false);
  const [renommer, setRenommer] = useState(false);
  const etroit = useMedia(TELEPHONE);
  // From 760 px the panel is open with the map (its tabs hold what the page showed); below, the sheet waits for « Panneau ».
  const [panneau, setPanneau] = useState(() => !etroit);
  const [onglet, setOnglet] = useState<Onglet>('sur');
  const [titre, setTitre] = useState(carte.titre);
  const [erreurTitre, setErreurTitre] = useState<string>();
  const [renommageEnCours, setRenommageEnCours] = useState(false);
  const [visibleEnCours, setVisibleEnCours] = useState(false);
  const [fondEnCours, setFondEnCours] = useState(false);
  const [jetonFond, setJetonFond] = useState(0);
  const [ajout, setAjout] = useState(false);
  const [erreurAjout, setErreurAjout] = useState<string>();
  const [rechargeur, setRechargeur] = useState(0);
  const saisieFichier = useRef<HTMLInputElement>(null);
  // Always the latest map, for writes that complete after others.
  const derniere = useRef(lue);
  derniere.current = lue;

  const maj = useCallback((f: (l: CarteLue) => CarteLue) => onLue(f(derniere.current)), [onLue]);
  const fermerAjout = useCallback(() => {
    setAjout(false);
    setErreurAjout(undefined);
  }, []);

  const majCarte = useCallback((c: Carte) => maj((l) => ({ ...l, carte: { ...l.carte, ...c } })), [maj]);
  const relireCarte = useCallback(() => lire<CarteLue>(base).then((t) => t.carte, () => undefined), [base]);

  async function deplacer(elementId: number, x: number, y: number): Promise<boolean> {
    setEchec(false);
    try {
      const e = await appeler<Element>('PATCH', `${base}/elements/${elementId}`, { x, y });
      maj((l) => ({ ...l, elements: l.elements.map((o) => (o.id === elementId ? { ...o, x: e.x, y: e.y } : o)) }));
      return true;
    } catch {
      setEchec(true);
      return false;
    }
  }

  /** A graph's links are the server's, per readable section (AD-41, AD-68): re-read them after the elements change. */
  async function recalculerLiens() {
    if (illustree) return;
    try {
      const tout = await lire<CarteLue>(base);
      maj((l) => ({ ...l, elements: tout.elements, liens: tout.liens }));
    } catch {
      // Keep the local elements; drop links whose end is no longer on the map.
      maj((l) => {
        const sur = new Set(l.elements.map((o) => o.ficheId));
        return { ...l, liens: l.liens?.filter((k) => sur.has(k.de) && sur.has(k.vers)) };
      });
    }
  }

  async function retirer(elementId: number) {
    if (retraitEnCours) return;
    setEchec(false);
    setRetraitEnCours(true);
    try {
      await appeler('DELETE', `${base}/elements/${elementId}`);
      maj((l) => ({ ...l, elements: l.elements.filter((o) => o.id !== elementId) }));
      await recalculerLiens();
      setConfirme(undefined);
      setSelection((s) => (s === elementId ? undefined : s));
    } catch {
      setEchec(true);
    } finally {
      setRetraitEnCours(false);
    }
  }

  async function ajouter(ficheId: number) {
    setEchec(false);
    setErreurAjout(undefined);
    try {
      const e = await appeler<Element>('POST', `${base}/elements`, illustree ? { ficheId, x: 50, y: 50 } : { ficheId });
      maj((l) => ({ ...l, elements: [...l.elements, e] }));
      await recalculerLiens();
      setSelection(illustree ? e.id : undefined);
    } catch (e) {
      if (e instanceof ErreurApi && e.code === 'carte_pleine') setErreurAjout('Cette carte porte déjà 100 éléments.');
      else if (e instanceof ErreurApi && (e.code === 'fiche_inconnue' || e.statut === 404)) {
        setErreurAjout('Cette fiche n’existe plus.');
        setRechargeur((n) => n + 1);
      } else if (e instanceof ErreurApi && e.code === 'fiche_deja_placee') {
        setRechargeur((n) => n + 1);
        const tout = await lire<CarteLue>(base).catch(() => undefined);
        if (tout) onLue(tout);
      } else setErreurAjout(ECHEC);
    }
  }

  async function enregistrerTitre() {
    if (renommageEnCours) return;
    const t = titre.trim();
    if (t === '') return setErreurTitre('le titre est obligatoire.');
    if (t.length > 80) return setErreurTitre('80 caractères au plus.');
    setErreurTitre(undefined);
    setEchec(false);
    setRenommageEnCours(true);
    try {
      const c = await appeler<CarteLue['carte']>('PATCH', base, { titre: t });
      maj((l) => ({ ...l, carte: { ...l.carte, titre: c.titre } }));
      setRenommer(false);
    } catch {
      setEchec(true); // the typed title is kept
    } finally {
      setRenommageEnCours(false);
    }
  }

  async function basculerVisible() {
    if (visibleEnCours) return;
    setEchec(false);
    setVisibleEnCours(true);
    try {
      const c = await appeler<CarteLue['carte']>('PATCH', base, { visible: !carte.visible });
      maj((l) => ({ ...l, carte: { ...l.carte, visible: c.visible } }));
    } catch {
      setEchec(true);
    } finally {
      setVisibleEnCours(false);
    }
  }

  async function choisirFond(fichier: File | undefined) {
    if (!fichier || fondEnCours) return;
    setEchec(false);
    setMessageFond(undefined);
    setFondEnCours(true);
    try {
      const c = await envoyerFichier<CarteLue['carte']>(`${base}/fond`, fichier, () => undefined).promesse;
      maj((l) => ({ ...l, carte: { ...l.carte, fond: c.fond ?? true } }));
      setJetonFond((n) => n + 1);
    } catch (e) {
      if (e instanceof ErreurApi && (e.code === 'fond_trop_lourd' || e.statut === 413)) setMessageFond(tropLourd(e.details?.limiteMo));
      else if (e instanceof ErreurApi && e.code === 'fond_invalide') setMessageFond(NON_IMAGE);
      else setEchec(true);
    } finally {
      setFondEnCours(false);
      if (saisieFichier.current) saisieFichier.current.value = '';
    }
  }

  const choisi = elements.find((e) => e.id === selection);
  const annexe = useAnnexe();
  // Escape empties the selection (not while a dialog of the page is open: it closes that first).
  const dialogue = confirme !== undefined || renommer || ajout;
  useEffect(() => {
    if (selection === undefined || dialogue) return;
    const f = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !ev.defaultPrevented && !document.querySelector('[role="dialog"], [role="alertdialog"]')) setSelection(undefined);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [selection, dialogue]);
  // The return (AD-annexe-4): ids and tab key only, applied after the map's own read — an element no longer there is dropped.
  useEtatDeVue(
    'la carte',
    () => ({ selection: selection === undefined ? [] : [String(selection)], panneau: { ouvert: panneau, onglet } }),
    (e) => {
      const ids = new Set(elements.map((x) => String(x.id)));
      const choix = e.selection?.find((id) => ids.has(id));
      if (choix !== undefined) setSelection(Number(choix));
      if (e.panneau) {
        setPanneau(e.panneau.ouvert);
        if (e.panneau.onglet === 'sur' || e.panneau.onglet === 'texte' || e.panneau.onglet === 'proprietes') setOnglet(e.panneau.onglet);
      }
    },
  );
  const retirerConfirme = (lieu: 'liste' | 'panneau', e: Element) =>
    confirme?.id === e.id && confirme.lieu === lieu ? (
      <div className="carte-confirme" role="alertdialog" aria-label={`Retirer « ${e.titre} »`}>
        <span>Retirer « {e.titre} » de cette carte ? La fiche reste.</span>
        <Bouton variante="danger" ecrit enCours={retraitEnCours} onClick={() => void retirer(e.id)}>
          Retirer de la carte
        </Bouton>
        <Bouton onClick={() => setConfirme(undefined)}>Annuler</Bouton>
      </div>
    ) : null;
  const videTexte = gerer
    ? illustree
      ? 'Aucun token. Ajoutez une fiche pour la placer sur la carte.'
      : 'Aucune fiche. Ajoutez des fiches pour voir leurs liens.'
    : illustree
      ? 'Rien à voir sur cette carte pour l’instant.'
      : 'Rien à voir sur ce graphe pour l’instant.';

  const panneauFiches = (
    <section className="carte-sur" aria-labelledby="sur-la-carte">
      <h2 id="sur-la-carte">Sur la carte</h2>
      {elements.length === 0 ? (
        <p>{videTexte}</p>
      ) : (
        <ul>
          {elements.map((e) => (
            <li key={e.id}>
              <LienFiche universId={universId} ficheId={e.ficheId}>{e.titre}</LienFiche>
              <small>{libelleDuType(types, e.type)}</small>
              {gerer && (
                <Bouton petit ecrit variante="danger" icone={Trash2} onClick={() => setConfirme({ id: e.id, lieu: 'liste' })}>
                  Retirer de la carte
                </Bouton>
              )}
              {gerer && retirerConfirme('liste', e)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  const panneauLiens = !illustree && lue.liens && elements.length > 0 && (
    <section className="carte-sur" aria-labelledby="liens-carte">
      <h2 id="liens-carte">Liens</h2>
      {lue.liens.length === 0 ? (
        <p>Aucun lien entre ces fiches.</p>
      ) : (
        <ul>
          {lue.liens.map((l, i) => (
            <li key={i}>
              {titreDe(elements, l.de)} — {l.libelle} → {titreDe(elements, l.vers)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  const aTexte = gerer || (carte.html ?? '').trim() !== '';
  const onglets: { id: Onglet; libelle: string }[] = [
    { id: 'sur', libelle: illustree ? 'Sur la carte' : 'Liens' },
    ...(aTexte ? [{ id: 'texte' as const, libelle: 'Texte' }] : []),
    ...(gerer ? [{ id: 'proprietes' as const, libelle: 'Propriétés' }] : []),
  ];
  const actif = onglets.some((o) => o.id === onglet) ? onglet : 'sur';

  return (
    <div className="page-carte">
      <CommandesSurface
        principales={[
          ...(gerer
            ? [
                { libelle: 'Ajouter une fiche', icone: Plus, primaire: true, impossible: perdue, onChoisir: () => setAjout(true) },
                ...(illustree ? [{ libelle: 'Fond', icone: carte.fond ? Images : ImagePlus, impossible: perdue || fondEnCours, onChoisir: () => saisieFichier.current?.click() }] : []),
              ]
            : []),
          { libelle: 'Panneau', icone: PanelRight, onChoisir: () => setPanneau((v) => !v) },
        ]}
        secondaires={
          gerer
            ? [
                { libelle: 'Renommer', icone: Pencil, impossible: perdue, onChoisir: () => { setTitre(carte.titre); setErreurTitre(undefined); setRenommer(true); } },
                { libelle: carte.visible ? 'Masquer aux joueurs' : 'Montrer aux joueurs', icone: carte.visible ? EyeOff : Eye, impossible: perdue || visibleEnCours || carte.visible === undefined, onChoisir: () => void basculerVisible() },
              ]
            : []
        }
      />
      {gerer && illustree && (
        <input
          ref={saisieFichier}
          type="file"
          className="sr-seul"
          style={{ position: 'absolute', left: -9999 }}
          accept="image/png,image/jpeg,image/gif,image/webp"
          aria-label="Image de fond"
          tabIndex={-1}
          onChange={(e) => void choisirFond(e.target.files?.[0])}
        />
      )}

      <BandeauSurface>
        {echec && <Alerte>{ECHEC}</Alerte>}
        {messageFond && <Alerte>{messageFond}</Alerte>}
      </BandeauSurface>

      <div className={`carte-surface${!illustree ? ' reservee' : ''}${panneau ? ' avec-panneau' : ''}`}>
        {illustree ? (
          <CadreIllustre
            key={`${carte.fond}/${jetonFond}`}
            fond={carte.fond ? `${adresseFond(universId, carte.id)}?v=${jetonFond}` : undefined}
            elements={elements}
            gerer={gerer && !perdue}
            selection={selection}
            onSelection={setSelection}
            onDeplacer={deplacer}
            vide={videTexte}
          />
        ) : (
          <CadreGraphe
            elements={elements}
            liens={lue.liens ?? []}
            selection={selection}
            onSelection={setSelection}
            vide={videTexte}
          />
        )}
      </div>

      {panneau && (
        <PanneauSurface cote="droite" etiquette="Panneau de la carte">
          <div className="carte-sous">
            <span>{FORMES[carte.forme]}</span>
          </div>
          {!gerer && <LigneRattachee universId={universId} base={base} carte={carte} gerer={false} onCarte={majCarte} />}
          <Onglets etiquette="Panneau de la carte" onglets={onglets} actif={actif} onChange={setOnglet} prefixe="carte" />
          <div role="tabpanel" id={idPanneau('carte', actif)} aria-labelledby={idOnglet('carte', actif)}>
            {actif === 'sur' && (
              <>
                {illustree ? panneauFiches : (
                  <>
                    {panneauLiens}
                    {panneauFiches}
                  </>
                )}
                {illustree && gerer && <p className="carte-aide">Flèches : déplacer de 1 % (Maj : 5 %)</p>}
              </>
            )}
            {actif === 'texte' && <TexteCarte universId={universId} base={base} carte={carte} gerer={gerer} onCarte={majCarte} relire={relireCarte} />}
            {actif === 'proprietes' && gerer && (
              <div className="carte-proprietes">
                {carte.cleOrigine && <p className="carte-cle">{carte.cleOrigine}</p>}
                {carte.visible !== undefined && (carte.visible ? <Pastille sens="table">Visible des joueurs</Pastille> : <Pastille sens="mj">MJ seul</Pastille>)}
                <LigneRattachee universId={universId} base={base} carte={carte} gerer onCarte={majCarte} />
              </div>
            )}
          </div>
        </PanneauSurface>
      )}

      {choisi && (
        <PanneauSurface cote="bas" etiquette="Sélection">
          <BarreElement
            nom={choisi.titre}
            type={libelleDuType(types, choisi.type)}
            onFiche={() => annexe?.ouvrir(choisi.ficheId)}
            action={gerer ? (
              <>
                <Bouton ecrit variante="danger" icone={Trash2} onClick={() => setConfirme({ id: choisi.id, lieu: 'panneau' })}>
                  Retirer de la carte
                </Bouton>
                {retirerConfirme('panneau', choisi)}
              </>
            ) : undefined}
          />
        </PanneauSurface>
      )}

      {renommer && gerer && (
        <BoiteDialogue
          titre="Renommer la carte"
          texte=""
          action="Enregistrer"
          variante="neutre"
          icone={Pencil}
          formulaire
          focusChamp
          enCours={renommageEnCours}
          onConfirmer={() => void enregistrerTitre()}
          onFermer={() => {
            setRenommer(false);
            setTitre(carte.titre);
            setErreurTitre(undefined);
          }}
        >
          <Champ
            etiquette="Titre"
            value={titre}
            erreur={erreurTitre}
            onChange={(e: { target: { value: string } }) => setTitre(e.target.value)}
          />
        </BoiteDialogue>
      )}

      {ajout && gerer && (
        <AjoutFiche
          universId={universId}
          dejaPlacees={new Set(elements.map((e) => e.ficheId))}
          erreur={erreurAjout}
          onAjouter={ajouter}
          onFermer={fermerAjout}
          rechargeur={rechargeur}
        />
      )}
    </div>
  );
}

const titreDe = (elements: Element[], ficheId: number) => elements.find((e) => e.ficheId === ficheId)?.titre ?? '';

export default { chemin: '/univers/:id/cartes/:cid', composant: PageCarte, nature: 'surface', outil: 'cartes' } satisfies Ecran;
