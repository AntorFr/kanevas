import { useTitreAriane } from '../cadre-contexte';
import type { Ecran } from '../registre';
import { useSysteme } from '../systeme-contexte';
import { ChargementListe, ErreurChargement, PageIntrouvable } from '../ui';
import { CarteUnivers } from '../ui/carte-univers';
import { EnteteSysteme } from './systeme/entete';
import './ecrans.css';
import './liste.css';
import './cartes.css';

/**
 * E-41 « Vos univers » of a system (`/systemes/:sid/univers`): one compact card per attached universe where the
 * account has a role (`mesUnivers`, already filtered by the server). No role at all, or none listed: « Page introuvable. ».
 */
function SystemeUnivers() {
  const { etat, systeme, recharger } = useSysteme();
  useTitreAriane(systeme?.nom);
  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={recharger} />;
  if (!systeme) return <ChargementListe texte="Chargement des univers…" />;
  const univers = systeme.mesUnivers ?? [];
  if (univers.length === 0) return <PageIntrouvable retour="systemes" />;
  return (
    <div className="page-liste page-systeme page-univers-systeme">
      <EnteteSysteme systeme={systeme} sansLectureSeule sansNombre />
      <h2>Vos univers</h2>
      <p className="intro-univers">Les univers où vous jouez avec ce système.</p>
      <ul className="grille-cartes" aria-label="Vos univers">
        {univers.map((u) => (
          <li key={u.id}>
            <CarteUnivers u={u} compacte />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default { chemin: '/systemes/:sid/univers', composant: SystemeUnivers } satisfies Ecran;
