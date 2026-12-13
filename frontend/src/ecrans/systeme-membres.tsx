
import { GROUPE_ADMIN } from '../items';
import { useMoi, useTitreAriane } from '../cadre-contexte';
import type { Ecran } from '../registre';
import { useSysteme } from '../systeme-contexte';
import { ChargementListe, ErreurChargement, PageIntrouvable } from '../ui';
import { EnteteSysteme } from './systeme/entete';
import { OngletMJSysteme } from './systeme/onglet-mj';
import './ecrans.css';
import './liste.css';
import './reglages.css';

/** E-15 « Membres » of a system (`/systemes/:sid/membres`): the GMs of the system, for the instance admin only (AD-espace-systeme-4). */
function SystemeMembres() {
  const { etat, systeme, recharger } = useSysteme();
  const moi = useMoi();
  useTitreAriane(systeme?.nom);
  if (moi.etat === 'chargement') return <ChargementListe texte="Chargement du système…" />;
  if (moi.etat !== 'ok' || !moi.valeur.groups.includes(GROUPE_ADMIN) || etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={recharger} />;
  if (!systeme) return <ChargementListe texte="Chargement du système…" />;
  return (
    <div className="page-liste page-systeme">
      <EnteteSysteme systeme={systeme} sansLectureSeule />
      <h2>MJ du système</h2>
      <OngletMJSysteme key={systeme.id} id={String(systeme.id)} nom={systeme.nom} />
    </div>
  );
}

export default { chemin: '/systemes/:sid/membres', composant: SystemeMembres } satisfies Ecran;
