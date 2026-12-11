import { Ellipsis, Eye, EyeOff, ImagePlus, Plus, ChevronDown, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { ErreurApi, appeler, lire, useConnexionPerdue } from '../api';
import { useCharge } from '../cadre-contexte';
import type { Ecran } from '../registre';
import type { UniversListe } from '../types';
import { Bouton, Champ, Chargement, ErreurChargement, Menu, Pastille, PageIntrouvable } from '../ui';
import './ecrans.css';
import './cartes/cartes.css';
import { NouvelleCarteComposee, SupprimerCarteComposee } from './cartes/carte-composee';
import { Vignette } from './cartes/vignette';
import { adresseCarte, estCarteOutil, FORMES, type Carte, type CarteOutil, type PageCartes } from './cartes/commun';

const ECHEC = 'L’action n’a pas abouti. Réessayez.';
const NON_IMAGE = 'ce fichier n’est pas une image (PNG, JPEG, GIF ou WebP).';
/** The refusal carries the ceiling of the moment (B-89): the message says it. */
const tropLourd = (limiteMo: unknown) =>
  typeof limiteMo === 'number' ? `Image trop lourde : ${limiteMo} Mo au plus.` : 'Image trop lourde.';

/** E-10 Cartes: the maps the account reads; the GM creates one and flips its visibility in place. */
function Cartes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const perdue = useConnexionPerdue();
  const [univers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const [page, recharger] = useCharge<PageCartes>(`/api/univers/${id}/cartes`);
  const [cartes, setCartes] = useState<(Carte | CarteOutil)[]>([]);
  const [suivant, setSuivant] = useState<string | null>(null);
  const [formes, setFormes] = useState<NonNullable<PageCartes['formes']>>([]);
  const [messageOutil, setMessageOutil] = useState<{ id: number; texte: string; recharger: boolean } | null>(null);
  const [suiteEnCours, setSuiteEnCours] = useState(false);
  const [suiteEchec, setSuiteEchec] = useState(false);
  const [echec, setEchec] = useState(false);

  const [ouvert, setOuvert] = useState(false);
  const [composee, setComposee] = useState(false);
  const [aSupprimer, setASupprimer] = useState<CarteOutil | null>(null);
  const [titre, setTitre] = useState('');
  const [forme, setForme] = useState<string>('illustree');
  const [fond, setFond] = useState<File | null>(null);
  const [erreurTitre, setErreurTitre] = useState<string>();
  const [erreurFond, setErreurFond] = useState<string>();
  const [echecCreation, setEchecCreation] = useState(false);
  const [texteCreation, setTexteCreation] = useState('La carte n’a pas pu être créée. Réessayez.');
  const [enCours, setEnCours] = useState(false);
  const [enCoursVisible, setEnCoursVisible] = useState<number>();
  const saisieFichier = useRef<HTMLInputElement>(null);
  const idFond = useId();

  useEffect(() => {
    if (page.etat === 'ok') {
      setCartes(page.valeur.cartes);
      setSuivant(page.valeur.suivant);
      setFormes(page.valeur.formes ?? []);
    }
  }, [page]);

  if (page.etat === 'chargement' || univers.etat === 'chargement') {
    return <Chargement />;
  }
  if ((page.etat === 'erreur' && page.statut === 404) || (univers.etat === 'erreur' && univers.statut === 404)) {
    return <PageIntrouvable />;
  }
  if (page.etat === 'erreur' || univers.etat === 'erreur') {
    return <ErreurChargement onReessayer={recharger} />;
  }
  const mj = univers.valeur.role === 'mj';
  // The composed map has its own window (E-10, AD-155): it is not a choice of the inline form.
  const estComposee = (f: { module: string; outil: string }) => f.module === 'battlemap' && f.outil === 'cartes';
  const formeComposee = formes.some(estComposee);

  async function chargerSuite() {
    if (suiteEnCours || suivant === null) return;
    setSuiteEnCours(true);
    setSuiteEchec(false);
    try {
      const p = await lire<PageCartes>(`/api/univers/${id}/cartes?curseur=${encodeURIComponent(suivant)}`);
      setCartes((l) => [...l, ...p.cartes]);
      setSuivant(p.suivant);
    } catch {
      setSuiteEchec(true);
    } finally {
      setSuiteEnCours(false);
    }
  }

  async function basculer(c: Carte) {
    if (enCoursVisible !== undefined) return;
    setEchec(false);
    setEnCoursVisible(c.id);
    try {
      const maj = await appeler<Carte>('PATCH', `/api/univers/${id}/cartes/${c.id}`, { visible: !c.visible });
      setCartes((l) => l.map((x) => (!estCarteOutil(x) && x.id === c.id ? { ...x, visible: maj.visible } : x)));
    } catch {
      setEchec(true);
    } finally {
      setEnCoursVisible(undefined);
    }
  }

  async function basculerOutil(c: CarteOutil) {
    if (enCoursVisible !== undefined || c.version === undefined) return;
    setEchec(false);
    setMessageOutil(null);
    setEnCoursVisible(c.id);
    try {
      const maj = await appeler<{ version: number }>('PATCH', `/api/univers/${id}/outils/${c.outil.module}/${c.outil.outil}/cartes/${c.id}`, { visible: !c.visible, version: c.version });
      setCartes((l) => l.map((x) => (estCarteOutil(x) && x.id === c.id && x.outil.outil === c.outil.outil ? { ...x, visible: !c.visible, version: maj.version } : x)));
    } catch (e) {
      if (e instanceof ErreurApi && e.code === 'donnee_modifiee') {
        setMessageOutil({ id: c.id, texte: 'Cette galaxie a changé depuis que vous l’avez ouverte.', recharger: true });
      } else if (e instanceof ErreurApi && e.statut === 404) {
        setMessageOutil({ id: c.id, texte: 'Cet outil est désactivé.', recharger: false });
      } else if (!(e instanceof ErreurApi && e.statut === 0)) {
        setEchec(true);
      }
    } finally {
      setEnCoursVisible(undefined);
    }
  }

  function fermer() {
    setOuvert(false);
    setTitre('');
    setForme('illustree');
    setFond(null);
    setErreurTitre(undefined);
    setErreurFond(undefined);
    setEchecCreation(false);
  }

  async function creer(e: FormEvent) {
    e.preventDefault();
    if (enCours) return;
    const t = titre.trim();
    setErreurFond(undefined);
    setEchecCreation(false);
    if (t === '') return setErreurTitre('le titre est obligatoire.');
    if (t.length > 80) return setErreurTitre('80 caractères au plus.');
    setErreurTitre(undefined);
    setEnCours(true);
    try {
      let carte: Carte;
      const outil = formes.find((f) => `${f.module}/${f.outil}` === forme);
      if (outil) {
        const { id: nouvelle } = await appeler<{ id: number }>('POST', `/api/univers/${id}/outils/${outil.module}/${outil.outil}/cartes`, { titre: t });
        navigate(`/univers/${id}/outils/${outil.module}/${outil.outil}/${nouvelle}`);
        return;
      }
      if (forme === 'illustree' && fond) {
        // Order matters: the server reads `titre` and `forme` before the file part.
        const corps = new FormData();
        corps.append('titre', t);
        corps.append('forme', forme);
        corps.append('fichier', fond);
        let reponse: Response;
        try {
          reponse = await fetch(`/api/univers/${id}/cartes`, { method: 'POST', body: corps, credentials: 'same-origin' });
        } catch {
          throw new Error('reseau');
        }
        if (reponse.status === 401) {
          window.location.assign('/');
          return;
        }
        const json = (await reponse.json().catch(() => ({}))) as Record<string, unknown>;
        if (!reponse.ok) {
          if (json.code === 'fond_trop_lourd' || reponse.status === 413) return setErreurFond(tropLourd(json.limiteMo));
          if (json.code === 'fond_invalide') return setErreurFond(NON_IMAGE);
          throw new Error('echec');
        }
        carte = json as unknown as Carte;
      } else {
        carte = await appeler<Carte>('POST', `/api/univers/${id}/cartes`, { titre: t, forme });
      }
      navigate(adresseCarte(id!, carte.id));
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 0) return;
      setEchecCreation(true);
      const outil = forme !== 'illustree' && forme !== 'graphe';
      setTexteCreation(
        e instanceof ErreurApi && e.statut === 404 ? 'Cet outil est désactivé.'
          : outil ? 'L’enregistrement a échoué. Réessayez.' : 'La carte n’a pas pu être créée. Réessayez.',
      );
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <h1>Cartes</h1>
      {mj && <p>Les cartes de l’univers. Les joueurs ne voient que celles que vous rendez visibles.</p>}
      {echec && (
        <div className="echec" role="alert">
          {ECHEC}
        </div>
      )}
      {mj && !ouvert && (
        <div className="carte-creations">
          {formeComposee ? (
            // One entry « Nouvelle carte ▸ … » (E-10): the composed map opens its window, the others the inline form.
            <Menu
              etiquette="Nouvelle carte"
              declencheur={<><Plus size={16} aria-hidden="true" /> Nouvelle carte <ChevronDown size={16} aria-hidden="true" /></>}
              aligne="debut"
              desactive={perdue}
              entrees={[
                { libelle: 'Carte composée', onChoisir: () => setComposee(true) },
                { libelle: 'Carte illustrée, graphe…', onChoisir: () => setOuvert(true) },
              ]}
            />
          ) : (
            <Bouton variante="principal" icone={Plus} ecrit onClick={() => setOuvert(true)}>
              Nouvelle carte
            </Bouton>
          )}
        </div>
      )}
      {composee && (
        <NouvelleCarteComposee universId={id!} onFermer={() => setComposee(false)}
          onCreee={(adresse) => { setComposee(false); navigate(adresse); }} />
      )}
      {aSupprimer && (
        <SupprimerCarteComposee universId={id!} carte={aSupprimer} onFermer={() => setASupprimer(null)}
          onSupprimee={() => { setASupprimer(null); recharger(); }} />
      )}
      {mj && ouvert && (
        <form className="carte-formulaire" onSubmit={creer} noValidate aria-label="Nouvelle carte">
          {echecCreation && (
            <div className="echec" role="alert">
              {texteCreation}
            </div>
          )}
          <Champ
            etiquette="Titre"
            value={titre}
            erreur={erreurTitre}
            onChange={(e: { target: { value: string } }) => setTitre(e.target.value)}
          />
          <Champ
            liste
            etiquette="Forme"
            value={forme}
            onChange={(e: { target: { value: string } }) => setForme(e.target.value)}
          >
            <option value="illustree">Carte illustrée</option>
            <option value="graphe">Graphe</option>
            {formes.filter((f) => !estComposee(f)).map((f) => <option key={`${f.module}/${f.outil}`} value={`${f.module}/${f.outil}`}>{f.libelle}</option>)}
          </Champ>
          {forme === 'illustree' && (
            <div>
              <label className="lib-champ" htmlFor={idFond}>
                Image de fond<small>facultative</small>
              </label>
              <div className="carte-fichier">
                <input
                  id={idFond}
                  ref={saisieFichier}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  tabIndex={-1}
                  onChange={(e) => {
                    setFond(e.target.files?.[0] ?? null);
                    setErreurFond(undefined);
                  }}
                />
                <Bouton icone={ImagePlus} onClick={() => saisieFichier.current?.click()}>Choisir une image</Bouton>
                <span>{fond ? fond.name : 'Aucune image choisie'}</span>
              </div>
              {erreurFond && <div className="champ"><div className="erreur" role="alert">Erreur : {erreurFond}</div></div>}
            </div>
          )}
          <div className="actions">
            <Bouton type="submit" variante="principal" icone={Plus} ecrit enCours={enCours}>
              Créer
            </Bouton>
            <Bouton icone={X} onClick={fermer}>Annuler</Bouton>
          </div>
        </form>
      )}
      {cartes.length === 0 ? (
        <div className="etat">
          <p>{mj ? 'Aucune carte pour l’instant. Créez-en une pour commencer.' : 'Aucune carte n’est visible pour l’instant.'}</p>
        </div>
      ) : (
        <ul className="cartes-liste">
          {cartes.map((c) => estCarteOutil(c) ? (
            <li key={`outil-${c.outil.module}-${c.outil.outil}-${c.id}`} className="carte-ligne">
              <span className="carte-vignette neutre hexagones" aria-hidden="true" />
              <div className="carte-corps">
                {/* The GM's address is the editor's (the server gives it to the GM only); a player opens the play screen of a composed map (E-29). */}
                {c.adresse ? <Link to={c.adresse}>{c.titre}</Link>
                  : c.largeur !== undefined && c.outil.module === 'battlemap' ? <Link to={`/univers/${id}/outils/battlemap/cartes/${c.id}/jeu`}>{c.titre}</Link>
                  : <span>{c.titre}</span>}
                {c.largeur !== undefined && c.hauteur !== undefined && <small>{c.largeur} × {c.hauteur} cases</small>}
              </div>
              <div className="carte-etat">
                <Pastille sens="neutre">{c.largeur !== undefined ? 'Carte composée' : 'Galaxie'}</Pastille>
                {mj && c.visible === false && <Pastille sens="mj">MJ seul</Pastille>}
                {mj && c.visible !== undefined && c.version !== undefined && (
                  <Bouton petit icone={c.visible ? EyeOff : Eye} ecrit enCours={enCoursVisible === c.id} onClick={() => void basculerOutil(c)}>
                    {c.visible ? 'Cacher aux joueurs' : 'Rendre visible'}
                  </Bouton>
                )}
                {mj && c.largeur !== undefined && c.outil.module === 'battlemap' && (
                  <Menu etiquette={`Autres actions sur « ${c.titre} »`} icone={Ellipsis}
                    entrees={[{ libelle: 'Supprimer…', icone: Trash2, danger: true, onChoisir: () => setASupprimer(c) }]} />
                )}
                {messageOutil?.id === c.id && (
                  <span className="echec" role="alert">{messageOutil.texte}{' '}
                    {messageOutil.recharger && <Bouton petit onClick={() => { setMessageOutil(null); recharger(); }}>Recharger</Bouton>}
                  </span>
                )}
              </div>
            </li>
          ) : (
            <li key={c.id} className="carte-ligne">
              <Vignette universId={id!} carte={c} classe="carte-vignette" />
              <div className="carte-corps">
                <Link to={adresseCarte(id!, c.id)}>{c.titre}</Link>
                <small>{FORMES[c.forme]}</small>
              </div>
              {mj && c.visible !== undefined && (
                <div className="carte-etat">
                  {c.visible ? <Pastille sens="table">Visible des joueurs</Pastille> : <Pastille sens="mj">MJ seul</Pastille>}
                  <Bouton petit icone={c.visible ? EyeOff : Eye} ecrit enCours={enCoursVisible === c.id} onClick={() => void basculer(c)}>
                    {c.visible ? 'Cacher aux joueurs' : 'Rendre visible'}
                  </Bouton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {suiteEchec && (
        <div className="echec" role="alert">
          Impossible de charger la suite.
        </div>
      )}
      {suivant !== null && (
        <Bouton icone={ChevronDown} enCours={suiteEnCours} onClick={() => void chargerSuite()} disabled={perdue}>
          Charger la suite
        </Bouton>
      )}
    </>
  );
}

export default { chemin: '/univers/:id/cartes', composant: Cartes, outil: 'cartes' } satisfies Ecran;
