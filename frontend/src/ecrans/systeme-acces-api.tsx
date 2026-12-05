import { KeyRound } from 'lucide-react';
import { useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { useConnexionPerdue } from '../api';
import { useCharge, useMoi, useTitreAriane } from '../cadre-contexte';
import { GROUPE_ADMIN, rolesDeSysteme } from '../items';
import type { Ecran } from '../registre';
import { useSysteme } from '../systeme-contexte';
import { ChargementListe, ErreurChargement, EtatVide, LigneHistorique, ListeHistorique, PageIntrouvable, ValeurCopiable } from '../ui';
import { dateHeure } from './acces-api/format';
import { ORIGINES, libelleDe, type LigneVue } from './historique/format';
import { EnteteSysteme } from './systeme/entete';
import './acces-api/acces-api.css';
import './ecrans.css';
import './liste.css';

/** What `GET /api/systemes/:sid/activite-api` sends for one line (services/historique.ts, `LigneActiviteApi`). */
interface LigneActivite {
  id: number;
  creeLe: string;
  action: LigneVue['action'];
  objet: 'fiche' | 'section' | 'entete';
  ficheId: number | null;
  ficheCle: string;
  ficheTitre: string;
  sectionTitre: string | null;
  champ: string | null;
  compte: { id: number; username: string } | null;
  jeton: { id: number; nom: string; revoque: boolean } | null;
  origine: 'import' | 'mcp';
}

const LIGNES_MAX = 50;
const TEXTE_ERREUR = 'Impossible de charger les écritures de scripts.';

/** The sentence of E-24 for a line of the panel (a relation line never comes here). */
const libelleActivite = (l: LigneActivite) =>
  libelleDe({
    ...l,
    objetCle: null,
    compte: l.compte,
    jeton: l.jeton,
    lotId: null,
    valeurConservee: false,
    restaurable: false,
    cible: null,
  });

/** « via Foundry », « via Foundry (révoqué) »; no token, no « via ». */
const viaActivite = (l: LigneActivite) => (l.jeton ? `via ${l.jeton.nom}${l.jeton.revoque ? ' (révoqué)' : ''}` : undefined);

/** E-40 « Accès par API » of a system (`/systemes/:sid/acces-api`): the address of the import API and the writes of scripts. */
function SystemeAccesApi() {
  const { sid } = useParams();
  const { etat, systeme } = useSysteme();
  const [params] = useSearchParams();
  const moi = useMoi();
  const perdue = useConnexionPerdue();
  const [charge, recharger] = useCharge<{ lignes: LigneActivite[] }>(`/api/systemes/${sid}/activite-api`);
  // The lines already read stay on screen while a new read runs or fails offline.
  const dernier = useRef<LigneActivite[] | undefined>(undefined);
  if (charge.etat === 'ok') dernier.current = charge.valeur.lignes;
  useTitreAriane(systeme?.nom);

  if (moi.etat === 'chargement') return <ChargementListe texte="Chargement du système…" />;
  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={() => undefined} />;
  if (!systeme) return <ChargementListe texte="Chargement du système…" />;
  const admin = moi.etat === 'ok' && moi.valeur.groups.includes(GROUPE_ADMIN);
  if (!rolesDeSysteme(systeme, admin, params.get('mode') === 'joueur').includes('mj-systeme')) return <PageIntrouvable retour="systemes" />;
  // The right lost meanwhile: the next read answers `introuvable`, the page is replaced in place.
  if (charge.etat === 'erreur' && charge.statut === 404) return <PageIntrouvable retour="systemes" />;

  const adresse = `${window.location.origin}/api/v1/systemes/${systeme.id}`;
  const mode = params.get('mode');
  const lignes = charge.etat === 'ok' ? charge.valeur.lignes : dernier.current;
  const enErreur = charge.etat === 'erreur' || (charge.etat === 'chargement' && perdue && lignes === undefined);

  let panneau;
  if (lignes !== undefined && !(charge.etat === 'erreur' && !perdue)) {
    panneau =
      lignes.length === 0 ? (
        <div className="cadre-liste">
          <div className="vide-panneau-api">
            <EtatVide titre="Aucune écriture de script ces 90 derniers jours." />
          </div>
        </div>
      ) : (
        <>
          <ListeHistorique etiquette="Écritures de scripts">
            {lignes.map((l) => (
              <LigneHistorique
                key={l.id}
                tronque
                date={l.creeLe}
                dateLisible={dateHeure(l.creeLe)}
                contributeur={l.compte?.username ?? 'Compte inconnu'}
                via={viaActivite(l)}
                origine={{ ...ORIGINES[l.origine]!, mot: l.origine }}
                fiche={
                  l.ficheId === null || (l.objet === 'fiche' && l.action === 'supprimee')
                    ? { titre: l.ficheTitre }
                    : { vers: `/systemes/${sid}/fiches/${l.ficheId}${mode ? `?mode=${mode}` : ''}`, titre: l.ficheTitre }
                }
                libelle={libelleActivite(l)}
              />
            ))}
          </ListeHistorique>
          {lignes.length === LIGNES_MAX && <p className="intro pied-ecritures">Les 50 écritures les plus récentes sur 90 jours.</p>}
        </>
      );
  } else if (enErreur) {
    panneau = <ErreurChargement texte={TEXTE_ERREUR} desactive={perdue} onReessayer={recharger} />;
  } else {
    panneau = <ChargementListe texte="Chargement des écritures de scripts…" />;
  }

  return (
    <div className="page-liste page-acces-api page-systeme">
      <EnteteSysteme systeme={systeme} />
      <header className="tete-liste">
        <span className="glyphe-type" aria-hidden="true">
          <KeyRound size={20} strokeWidth={1.75} />
        </span>
        <h1>Accès par API</h1>
      </header>
      <p className="intro">
        Un jeton permet à un script d’écrire dans ce système avec vos droits, par l’API. Les jetons se règlent dans{' '}
        <Link to="/compte/jetons">Mes jetons d’API</Link>.
      </p>
      <div className="adresse">
        <span className="lib">Adresse de base</span>
        <ValeurCopiable etiquette="Adresse de base" valeur={adresse} messageCopie="Adresse copiée." echecCopie="Copie impossible. Sélectionnez l’adresse." />
      </div>
      <section className="bloc-api bloc-ecritures" aria-labelledby="h-ecritures">
        <div className="tete-panneau">
          <h2 id="h-ecritures">Écritures de scripts</h2>
        </div>
        {panneau}
      </section>
    </div>
  );
}

export default { chemin: '/systemes/:sid/acces-api', composant: SystemeAccesApi } satisfies Ecran;
