import { useEffect, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';

import { ErreurApi, lire } from '../api';
import { useMoi, useTitreAriane } from '../cadre-contexte';
import { GROUPE_ADMIN, itemsSysteme } from '../items';
import type { Ecran } from '../registre';
import { atterrissage } from '../systeme-regles';
import { useSysteme } from '../systeme-contexte';
import type { SystemeComplet } from '../types';
import { ChargementListe, ErreurChargement, PageIntrouvable } from '../ui';
import { OngletElements, type TypeSysteme } from './systeme/onglet-elements';
import type { Fiche } from './fiche/types';
import { EnteteSysteme } from './systeme/entete';
import './ecrans.css';
import './liste.css';
import './reglages.css';
import './cartes.css';

/** The query that survives a landing: everything but the old `?type=` of the tabs. */
function requeteGardee(params: URLSearchParams): string {
  const p = new URLSearchParams(params);
  p.delete('type');
  const s = p.toString();
  return s === '' ? '' : `?${s}`;
}

/**
 * E-15, `/systemes/:sid`: lands on the first entry of the bar the account has (AD-espace-systeme-5), keeping the
 * query. The old `?type=` of the tabs lands by the same rule, except `outils` (« Paramètres » when the account has it) and `mj` (« Membres », admin only).
 */
function SystemeAtterrissage() {
  const { etat, systeme, recharger } = useSysteme();
  const [params] = useSearchParams();
  const moi = useMoi();
  const admin = moi.etat === 'ok' && moi.valeur.groups.includes(GROUPE_ADMIN);
  useTitreAriane(systeme?.nom);
  if (moi.etat === 'chargement') return <ChargementListe texte="Chargement du système…" />;
  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={recharger} />;
  if (!systeme) return <ChargementListe texte="Chargement du système…" />;
  const modeJoueur = params.get('mode') === 'joueur';
  const ancien = params.get('type');
  const entree = (libelle: string) => itemsSysteme(systeme, admin, modeJoueur).find((i) => i.libelle === libelle);
  let chemin: string | null;
  if (ancien === 'mj') {
    const membres = entree('Membres');
    chemin = membres ? membres.chemin(systeme.id) : null;
  } else if (ancien === 'outils' && entree('Paramètres')) {
    chemin = entree('Paramètres')!.chemin(systeme.id);
  } else {
    chemin = atterrissage(systeme, admin, modeJoueur)?.split('?')[0] ?? null;
  }
  if (chemin === null) return <PageIntrouvable retour="systemes" />;
  return <Navigate to={{ pathname: chemin, search: requeteGardee(params) }} replace />;
}

interface Page {
  fiches?: Fiche[];
  suivant?: string | null;
}

/** E-15, `/systemes/:sid/types/:type`: the list of one type of the system. An unknown or disabled type is « Page introuvable. » */
function SystemeType() {
  const { sid, type } = useParams();
  const { etat, systeme, recharger } = useSysteme();
  useTitreAriane(systeme?.nom);
  const [page, setPage] = useState<{ cle: string; p?: Page; erreur?: 'introuvable' | 'erreur' }>();
  const [essai, setEssai] = useState(0);
  const cle = `${sid}/${type}`;
  const lisible = systeme !== undefined && systeme.fiches !== undefined;
  const connu = lisible && systeme.types.some((t) => t.type === type && t.active);

  useEffect(() => {
    if (!connu) return;
    let actif = true;
    lire<Page>(`/api/systemes/${sid}?type=${encodeURIComponent(type!)}`).then(
      (p) => actif && setPage({ cle, p }),
      (e: unknown) => actif && setPage({ cle, erreur: e instanceof ErreurApi && e.statut === 404 ? 'introuvable' : 'erreur' }),
    );
    return () => {
      actif = false;
    };
  }, [connu, sid, type, cle, essai]);

  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={recharger} />;
  if (!systeme) return <ChargementListe texte="Chargement du système…" />;
  // The admin with no role reads no element; a type that is unknown or disabled is no page.
  if (!connu) return <PageIntrouvable retour="systemes" />;
  const lu = page?.cle === cle ? page : undefined;
  if (lu?.erreur === 'introuvable') return <PageIntrouvable retour="systemes" />;
  return (
    <div className="page-liste page-systeme">
      <EnteteSysteme systeme={systeme} />
      {lu?.erreur === 'erreur' ? (
        <ErreurChargement texte="Impossible de charger les éléments." onReessayer={() => { setPage(undefined); setEssai((n) => n + 1); }} />
      ) : !lu?.p ? (
        <ChargementListe texte="Chargement des éléments…" />
      ) : (
        <OngletElements
          systemeId={sid!}
          type={type!}
          types={typesDe(systeme)}
          fiches={lu.p.fiches ?? []}
          suite={Boolean(lu.p.suivant)}
          peutEcrire={systeme.peutEcrire}
        />
      )}
    </div>
  );
}

const typesDe = (systeme: SystemeComplet): TypeSysteme[] =>
  systeme.types.flatMap((t) => {
    const m = systeme.mots.find((x) => x.type === t.type);
    return m ? [{ ...m, active: t.active }] : [];
  });

export default [
  { chemin: '/systemes/:sid', composant: SystemeAtterrissage },
  { chemin: '/systemes/:sid/types/:type', composant: SystemeType },
] satisfies Ecran[];
