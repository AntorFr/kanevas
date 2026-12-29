import { useId, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Dices } from 'lucide-react';

import { Bouton, Champ } from '../../../ui';
import { lancer } from '../../../../../src/outils/swn/personnages/des';
import type { Niveau } from './action-niveau';
import { signe } from './format';
import type { PvNiveau } from './types';

const unDe = /^[1-6]$/;
const ENTIER = /^\d{1,6}$/;

/** The calculation written out, from the module's figures: the screen judges nothing. */
function calcul(p: PvNiveau): string | null {
  if (p.nouveau === null) return null;
  const passe = `le maximum passe de ${p.ancien} à ${p.nouveau}`;
  if (!p.des || p.total === null) return `Maximum saisi : ${passe}`;
  const bonus = p.par_niveau.reduce((s, b) => s + b.valeur, 0) * p.niveau;
  const detail = p.par_niveau.map((b) => `+${b.valeur} par niveau : ${b.nom}`).join(', ');
  const issue = p.total + bonus > p.ancien ? passe : `pas plus que ${p.ancien}, le maximum gagne 1 → ${p.nouveau}`;
  return `${p.des.join(' + ')}, CON ${p.con === 0 ? '+0' : signe(p.con)} = ${p.total} : ${issue}${detail ? ` (${detail})` : ''}`;
}

/**
 * The dashed box « Points de vie du niveau N » of Health: one field per die, « Lancer pour moi » while they have no value, or the
 * maximum typed; the GM's « Relancer » once they are known. The dice go when all are filled and the row is left. When the
 * module refuses any die (`refus`: a broken level, an entry missing from the catalogue) nothing is offered and the line says why (B-177).
 */
export function PvDuNiveau({ pv, fait, relancer, refus, n }: { pv: PvNiveau; fait: boolean; relancer: boolean; refus?: string; n: Niveau }) {
  const [des, setDes] = useState<string[]>(() => Array.from({ length: pv.niveau }, (_, i) => (pv.des ? String(pv.des[i]) : '')));
  const [direct, setDirect] = useState(pv.pv !== null);
  const [maximum, setMaximum] = useState(pv.pv === null ? '' : String(pv.pv));
  const idErreur = useId();
  const fige = n.perdue || refus !== undefined;
  const deInvalide = des.some((d) => d.trim() !== '' && !unDe.test(d.trim()));
  const maxInvalide = maximum.trim() !== '' && !(ENTIER.test(maximum.trim()) && Number(maximum) >= 1);
  const connu = pv.des !== null || pv.pv !== null;

  const jet = () => lancer(pv.niveau, 6, Math.random);
  const envoyerDes = () => {
    if (fige || deInvalide || des.some((d) => d.trim() === '')) return;
    const valeurs = des.map(Number);
    if (pv.des && valeurs.every((v, i) => v === pv.des![i])) return;
    void n.agir({ geste: 'poser_des_pv', niveau: pv.niveau, des: valeurs });
  };
  const envoyerMax = () => {
    if (fige || maxInvalide || maximum.trim() === '' || Number(maximum) === pv.pv) return;
    void n.agir({ geste: 'poser_pv', niveau: pv.niveau, pv: Number(maximum) });
  };
  const quitte = (e: FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget)) envoyerDes();
  };
  const entree = (envoyer: () => void) => (e: KeyboardEvent) => {
    if (e.key === 'Enter') envoyer();
  };
  const texte = calcul(pv);

  return (
    <div className="pj-pv-niveau">
      <h3>Points de vie du niveau {pv.niveau}{fait ? ' ✓' : ''}</h3>
      <div className="pj-pv-des">
        {direct ? (
          <Champ
            etiquette="Maximum" inputMode="numeric" autoComplete="off" value={maximum} disabled={fige}
            aria-invalid={maxInvalide || undefined} aria-describedby={maxInvalide ? idErreur : undefined}
            onChange={(e: { target: { value: string } }) => setMaximum(e.target.value)}
            onBlur={envoyerMax} onKeyDown={entree(envoyerMax)}
          />
        ) : (
          <>
            <div className="pj-pv-des" onBlur={quitte}>
              {des.map((d, i) => (
                <Champ
                  key={i} etiquette={`Dé ${i + 1}`} libelleMasque inputMode="numeric" autoComplete="off" value={d} disabled={fige}
                  aria-invalid={(d.trim() !== '' && !unDe.test(d.trim())) || undefined} aria-describedby={deInvalide ? idErreur : undefined}
                  onChange={(e: { target: { value: string } }) => setDes((x) => x.map((v, k) => (k === i ? e.target.value : v)))}
                  onKeyDown={entree(envoyerDes)}
                />
              ))}
            </div>
            {!connu && refus === undefined && (
              <Bouton
                variante="achat" petit ecrit icone={Dices} enCours={n.enCours === 'poser_des_pv'} disabled={n.inerte}
                onClick={() => void n.agir({ geste: 'poser_des_pv', niveau: pv.niveau, des: jet() })}
              >
                Lancer pour moi
              </Bouton>
            )}
          </>
        )}
        {relancer && connu && refus === undefined && (
          <Bouton
            variante="mj" petit ecrit icone={Dices} enCours={n.enCours === 'relancer'} disabled={n.inerte}
            onClick={() => void n.agir({ geste: 'relancer', jet: { type: 'pv_niveau', niveau: pv.niveau }, des: jet() })}
          >
            Relancer
          </Bouton>
        )}
      </div>
      {(direct ? maxInvalide : deInvalide) && (
        <p id={idErreur} className="pj-pv-erreur" role="alert">{direct ? 'Saisissez un nombre entier.' : 'Un dé va de 1 à 6.'}</p>
      )}
      {texte && <p className="pj-pv-calcul">{texte}</p>}
      <div className="pj-pv-actions">
        <Bouton variante="fantome" petit className="pj-lien" onClick={() => setDirect((d) => !d)}>
          {direct ? 'Revenir aux dés' : 'Saisir le maximum directement'}
        </Bouton>
      </div>
      {refus !== undefined && <p className="pj-raison">{refus}</p>}
      {pv.des !== null && !direct && refus === undefined && <p className="personnage-notes">Les dés restent modifiables ; chaque changement va au journal.</p>}
    </div>
  );
}
