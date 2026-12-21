import { Bouton, Compteur, JetonsPoints, AideDepliable } from '../../../ui';
import { chargesDe, effortDe, pointsEffort, pvDe, tensionDe } from './gestes';
import { useJeu } from './jeu';
import type { FichePersonnage, Objet } from './types';

const REGLE_ZERO_PV = "À 0 point de vie, le personnage est hors de combat : il ne peut plus agir tant qu'il n'est pas soigné ou stabilisé. Le MJ dit ce qu'il advient de lui.";

/** Hit points and strain (E-45 « Health »): typed or − / +, « sur N », the red line at 0. */
export function SanteJeu({ f }: { f: FichePersonnage }) {
  const j = useJeu()!;
  const pv = pvDe(f, j.jeu);
  const tensionMax = f.tension?.max ?? null;
  return (
    <>
      <div className="jeu-compteur">
        <span className="jeu-compteur-nom" id="jeu-pv">Points de vie</span>
        <Compteur saisie valeur={pv} minimum={0} maximum={f.pv.max} sur={f.pv.max} etiquette="Points de vie" diminuer="Retirer un point de vie" augmenter="Ajouter un point de vie" onChange={(valeur) => j.geste({ k: 'pv', valeur })} />
      </div>
      {pv === 0 && (
        <p className="personnage-zero-pv" role="status">
          <span>0 PV : hors de combat</span>
          <AideDepliable nom="0 PV" texte={REGLE_ZERO_PV} />
        </p>
      )}
      {tensionMax !== null && tensionMax > 0 && (
        <div className="jeu-compteur">
          <span className="jeu-compteur-nom">Tension système</span>
          <Compteur saisie valeur={tensionDe(j.jeu)} minimum={0} maximum={tensionMax} sur={tensionMax} etiquette="Tension système" diminuer="Retirer un point de tension" augmenter="Ajouter un point de tension" onChange={(valeur) => j.geste({ k: 'tension', valeur })} />
        </div>
      )}
    </>
  );
}

/** Effort in tokens (E-45 « Effort »): day ones full, scene ones half, free ones empty. */
export function EffortJeu({ f }: { f: FichePersonnage }) {
  const j = useJeu()!;
  const { scene, jour, libres } = effortDe(f, j.jeu);
  const points = pointsEffort(f, j.jeu);
  const mot = { plein: 'engagé pour le jour', demi: 'engagé pour la scène', vide: 'libre' } as const;
  return (
    <div className="jeu-effort">
      <p className="personnage-notes">Effort : {libres} libre{libres > 1 ? 's' : ''} sur {f.effort.max}</p>
      <div className="jeu-effort-points">
        <JetonsPoints
          etiquette="Effort" points={points} nom={(r, e) => `Point d'Effort ${r} : ${mot[e]}`}
          onPoint={(_r, e) => { if (e !== 'vide') j.geste({ k: 'effort_point', etat: e }); }}
        />
        {libres === 0 && f.effort.max > 0 && <span className="personnage-notes">Aucun point libre.</span>}
      </div>
      <div className="jeu-boutons">
        {libres > 0 && <Bouton petit onClick={() => j.geste({ k: 'effort_scene' })}>+ scène</Bouton>}
        {libres > 0 && <Bouton petit onClick={() => j.geste({ k: 'effort_jour' })}>+ jour</Bouton>}
        {scene > 0 && <Bouton petit onClick={() => j.geste({ k: 'fin_de_scene' })}>Fin de scène</Bouton>}
        {scene + jour > 0 && <Bouton petit onClick={() => j.geste({ k: 'apres_une_nuit' })}>Après une nuit</Bouton>}
      </div>
    </div>
  );
}

/** The tokens of an object's charges, « 6 / 8 », « utiliser », « recharger » (E-45 « Charges »). */
export function ChargesObjet({ o }: { o: Objet }) {
  const j = useJeu()!;
  if (!o.charges) return null;
  const max = o.charges.max;
  const restantes = chargesDe(o, j.jeu);
  const ecrire = (valeur: number) => j.geste({ k: 'charge', ligne: o.ligne, restantes: valeur });
  return (
    <span className="jeu-charges">
      <JetonsPoints
        etiquette={`Charges : ${o.nom}`} points={Array.from({ length: max }, (_, i) => (i < restantes ? 'plein' : 'vide'))}
        nom={(r, e) => `Charge ${r} de ${o.nom} : ${e === 'plein' ? 'disponible' : 'utilisée'}`}
        onPoint={(_r, e) => ecrire(e === 'plein' ? restantes - 1 : restantes + 1)}
      />
      <span className="jeu-charges-compte">{restantes} / {max}</span>
      {restantes > 0 && <Bouton petit onClick={() => ecrire(restantes - 1)} aria-label={`Utiliser une charge : ${o.nom}`}>utiliser</Bouton>}
      {restantes < max && <Bouton petit onClick={() => ecrire(max)} aria-label={`Recharger : ${o.nom}`}>recharger</Bouton>}
    </span>
  );
}
