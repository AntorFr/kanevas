import { type ComponentType, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';

import { ErreurApi, lire } from '../api';
import { useBasculeMode, useCharge, useTitreAriane, useVue } from '../cadre-contexte';
import { outilClient } from '../outils/registre';
import type { DescriptionOutil, PropsOutil } from '../outils/types';
import { ligneDeOutil, modesDeOutil, natureDeOutil } from '../outils/declaration';
import type { Ecran } from '../registre';
import type { UniversListe } from '../types';
import { etatDeLEntree, oublierModeJoueurDeLEntree } from '../cadre/retour';
import { Refus, RetenirIntrouvable, useIntrouvableRetenu } from '../cadre/refus';
import { Bouton, Chargement, ErreurChargement, PageIntrouvable } from '../ui';

type Etat =
  | { k: 'chargement' }
  | { k: 'introuvable' }
  | { k: 'erreur'; perdue?: boolean }
  | { k: 'mode-joueur' }
  | { k: 'ok'; description: DescriptionOutil; prealable: unknown; suffixe: string; Composant: ComponentType<PropsOutil> };

/**
 * The generic screen of a tool (AD-133): the description first — a refusal is the page-not-found
 * answer and no code of the tool is requested — then the lazy `import()` of its component.
 */
export function OutilEcran() {
  const { id, module, outil, cible, astre } = useParams();
  // The address itself restarts the read: a system's inside shares `cible` with its galaxy (E-23).
  const { pathname, key: cleEntree } = useLocation();
  const cle = `${module}/${outil}`;
  const [univers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const mj = univers.etat === 'ok' && univers.valeur.role === 'mj';
  const mode = useBasculeMode(mj);
  // The entry says the surface was left in Player mode (AD-cartes-rendu-6): the GM's mode is set back before the first read.
  const { mode: modeChoisi, setMode } = useVue();
  // Read from `history.state`, not the router's location: leaving Player mode rewrites it without the router seeing it.
  const [joueurAPoser, setJoueurAPoser] = useState(
    () => etatDeLEntree((window.history.state as { usr?: unknown } | null)?.usr, cleEntree)?.modeJoueur === true,
  );
  const modeAvant = useRef(modeChoisi);
  useEffect(() => {
    if (modeAvant.current === 'joueur' && modeChoisi === 'mj') oublierModeJoueurDeLEntree(cleEntree);
    modeAvant.current = modeChoisi;
  }, [modeChoisi, cleEntree]);
  useEffect(() => {
    if (!joueurAPoser || univers.etat === 'chargement') return;
    if (mj) setMode('joueur');
    setJoueurAPoser(false);
  }, [joueurAPoser, univers.etat, mj, setMode]);
  const suffixe = mj && mode === 'joueur' ? '?mode=joueur' : '';
  const [etat, setEtat] = useState<Etat>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);
  const client = outilClient(cle);
  // The screen read last: a new read of the same screen (Player mode toggled) keeps what is shown until its answer comes, so the map keeps its zoom and its place.
  const derniere = useRef('');
  // The address may name the universe by its key (B-101): the tool gets the id the answer carries.
  const universNum = univers.etat === 'ok' ? univers.valeur.id : Number(id);

  useEffect(() => {
    if (!client) return setEtat({ k: 'introuvable' });
    // Wait for the role: the mode of a GM must be known before the first request.
    if (univers.etat === 'chargement' || joueurAPoser) return;
    let actif = true;
    const ici = `${id}|${cle}|${cible ?? ''}|${pathname}`;
    const memeEcran = derniere.current === ici;
    derniere.current = ici;
    setEtat((e) => (memeEcran && e.k === 'ok' ? e : { k: 'chargement' }));
    Promise.all([
      lire<DescriptionOutil>(`/api/univers/${id}/outils/${cle}/description${suffixe}`),
      client.verifier ? client.verifier(universNum, cible, suffixe) : Promise.resolve(undefined),
    ])
      .then(async ([description, prealable]) => {
        const { default: Composant } = await client.charger();
        if (actif) setEtat({ k: 'ok', description, prealable, suffixe, Composant });
      })
      .catch((e: unknown) => {
        if (!actif) return;
        if (e instanceof ErreurApi && e.statut === 403 && e.code === 'mode_joueur') return setEtat({ k: 'mode-joueur' });
        setEtat(e instanceof ErreurApi && e.statut === 404 ? { k: 'introuvable' } : { k: 'erreur', perdue: e instanceof ErreurApi && e.statut === 0 && navigator.onLine === false });
      });
    return () => {
      actif = false;
    };
  }, [id, cle, cible, pathname, suffixe, essai, univers.etat, universNum, joueurAPoser]); // eslint-disable-line react-hooks/exhaustive-deps

  // A tool opened on a target (a galaxy, a system) gives the crumb its own title: the parent's effect would run after and win.
  useTitreAriane(etat.k === 'ok' && cible === undefined ? etat.description.libelle : undefined, 'Outils');
  // The Mode is part of the address here: the toggle reads again what was not found in the other one.
  const adresse = `${pathname}|${useVue().mode}`;
  const dejaIntrouvable = useIntrouvableRetenu(adresse);

  if (dejaIntrouvable) return <PageIntrouvable />;
  if (etat.k === 'introuvable') return <RetenirIntrouvable adresse={adresse}><PageIntrouvable /></RetenirIntrouvable>;
  if (etat.k === 'mode-joueur') return <><Refus /><CarteCachee /></>;
  if (etat.k === 'erreur') return <><Refus /><ErreurChargement page texte={etat.perdue ? 'Connexion perdue.' : 'Impossible de charger l’outil.'} onReessayer={() => setEssai((n) => n + 1)} /></>;
  if (etat.k === 'chargement') return <Chargement texte="Chargement de l'outil…" />;
  return (
    <RetenirIntrouvable adresse={adresse}>
      <etat.Composant universId={universNum} description={etat.description} cible={cible} astre={astre} prealable={etat.prealable} suffixeMode={etat.suffixe} />
    </RetenirIntrouvable>
  );
}

/** Player mode on a map the players cannot see (E-11's notice, shared). */
function CarteCachee() {
  const { setMode } = useVue();
  return (
    <div className="page-message" role="alert">
      <h1>Cette carte n’est pas visible des joueurs.</h1>
      <div className="actions">
        <Bouton onClick={() => setMode('mj')}>Quitter le mode Joueur</Bouton>
        <Link className="bouton neutre" to="/">
          Mes univers
        </Link>
      </div>
    </div>
  );
}

export default { chemin: '/univers/:id/outils/:module/:outil', composant: OutilEcran, nature: natureDeOutil, outil: ligneDeOutil, modes: modesDeOutil } satisfies Ecran;
