import { useId, type ReactNode } from 'react';

import { Bouton } from '../../../ui';
import { cleAction, type ActionNiveau, type Niveau } from './action-niveau';
import { ContexteEnNiveau, type EnNiveau } from './en-niveau';
import { PvDuNiveau } from './pv-niveau';
import type { OptionCompetence, VuePersonnage } from './types';

export const points = (n: number) => `${n} pt${n > 1 ? 's' : ''}`;

/** A purchase button: « +1 · N pts », named with what it buys. Busy while its own write is in flight, inert while another is. */
export function Achat({ n, action, libelle, objet }: { n: Niveau; action: ActionNiveau; libelle: string; objet: string }) {
  return (
    <Bouton
      variante="achat" petit ecrit aria-label={`${libelle}, ${objet}`} enCours={n.enCours === cleAction(action)} disabled={n.inerte}
      onClick={() => void n.agir(action)}
    >
      {libelle}
    </Bouton>
  );
}

/** « annuler » on what this level bought; inert with the module's reason when another purchase depends on it. */
function Annuler({ n, action, objet, raison }: { n: Niveau; action: ActionNiveau; objet: string; raison: string | null }) {
  const id = useId();
  return (
    <>
      {raison && <span id={id} className="pj-raison">{raison}</span>}
      <Bouton
        variante="fantome" petit ecrit className="pj-annuler" aria-label={`annuler, ${objet}`} aria-describedby={raison ? id : undefined}
        enCours={n.enCours === cleAction(action)} disabled={raison !== null || n.inerte} onClick={() => void n.agir(action)}
      >
        annuler
      </Bouton>
    </>
  );
}

/** « passer au niveau 2 : 3 pts (1 Expert + 2 libres) », the cost in detail of the row's « ? ». */
function detailCout(o: OptionCompetence, expertRestant: number): string | null {
  if (o.cout === undefined) return null;
  const aPayer = o.a_payer ?? o.cout;
  const expert = o.expert ? Math.min(expertRestant, aPayer) : 0;
  const libres = aPayer - expert;
  const parts = [
    o.cout - aPayer > 0 ? `${o.cout - aPayer} du talent` : null,
    expert > 0 ? `${expert} Expert` : null,
    libres > 0 ? `${libres} libre${libres > 1 ? 's' : ''}` : null,
  ].filter(Boolean);
  return `passer au niveau ${o.vers} : ${points(o.cout)}${parts.length ? ` (${parts.join(' + ')})` : ''}`;
}

/** Gives the tabs the gestures of the level while the banner is open; every offer and reason is the module's. */
export function FournisseurEnNiveau({ vue, n, actif, children }: { vue: VuePersonnage; n: Niveau; actif: boolean; children: ReactNode }) {
  const o = vue.options;
  let valeur: EnNiveau | null = null;
  if (actif && o) {
    const rompu = vue.problemes?.[0];
    const achetes = (type: string, id: string) => o.annulations.filter((a) => a.type === type && a.id === id);
    const tenues = new Set([...vue.fiche.competences, ...vue.non_apprises].map((c) => c.cle));
    const pv = vue.fiche.pv_niveau;
    valeur = {
      attribut: (id) => {
        const offre = o.attributs.find((a) => a.id === id);
        const faits = achetes('attribut', id);
        const dernier = faits[faits.length - 1];
        const score = vue.fiche.attributs.find((a) => a.id === id)?.score ?? 0;
        const sous = offre && (dernier || offre.ok || (rompu !== undefined && offre.raison === rompu)) ? (
          <div className="pj-achat-l">
            {dernier && (
              <>
                <span className="pj-raison">{score - faits.length} → {score}</span>
                <Annuler n={n} action={{ geste: 'annuler_achat', type: 'attribut', id }} objet={id} raison={dernier.ok ? null : dernier.raison ?? null} />
              </>
            )}
            {offre.ok && offre.cout !== undefined && (
              <>
                <Achat n={n} action={{ geste: 'acheter', type: 'attribut', id }} libelle={`+1 · ${points(offre.cout)}`} objet={id} />
                <span className={offre.mod_apres !== offre.mod ? 'pj-mod-monte' : 'pj-raison'}>
                  {offre.mod_apres !== offre.mod ? `le modificateur passe à ${offre.mod_apres > 0 ? '+' : ''}${offre.mod_apres}` : 'le modificateur ne change pas'}
                </span>
              </>
            )}
            {/* A broken level gives its problem on every option, the ones it bought included. */}
            {dernier ? rompu && <span className="pj-raison">{rompu}</span> : !offre.ok && <span className="pj-raison">{offre.raison}</span>}
          </div>
        ) : null;
        return { sous, nouveau: faits.length > 0 };
      },
      competence: (cle) => {
        const offre = o.competences.find((c) => c.id === cle);
        const faits = achetes('competence', cle);
        const dernier = faits[faits.length - 1];
        const nom = offre?.nom ?? vue.fiche.competences.find((c) => c.cle === cle)?.nom ?? cle;
        // Under what this level bought, only a broken level says why nothing more is offered.
        const motif = dernier ? rompu : offre && !offre.ok ? offre.raison : undefined;
        const action = offre || dernier ? (
          <>
            {dernier && <Annuler n={n} action={{ geste: 'annuler_achat', type: 'competence', id: cle }} objet={nom} raison={dernier.ok ? null : dernier.raison ?? null} />}
            {offre?.ok && (
              <Achat
                n={n} action={{ geste: 'acheter', type: 'competence', id: cle }} objet={nom}
                libelle={`${offre.actuel === undefined ? 'apprendre' : '+1'} · ${points(offre.a_payer ?? offre.cout ?? 0)}`}
              />
            )}
            {motif && <span className="pj-raison">{motif}</span>}
          </>
        ) : null;
        return { action, nouveau: faits.length > 0, neuf: faits.length > 0, cout: offre ? detailCout(offre, o.points.reste_expert) : null };
      },
      ajoutees: o.competences.filter((c) => !tenues.has(c.id)).map((c) => ({ cle: c.id, nom: c.nom, niveau: -1, psychique: c.psy, resume: c.resume, description: c.description })),
      technique: (id) => {
        const offre = o.techniques.find((t) => t.id === id);
        const faits = achetes('technique', id);
        const dernier = faits[faits.length - 1];
        // A technique known and not repeatable is not « refused »: its row says nothing.
        const motif = dernier ? rompu : offre && !offre.ok && (!offre.connue || rompu !== undefined) ? offre.raison : undefined;
        const action = offre || dernier ? (
          <>
            {dernier && <Annuler n={n} action={{ geste: 'annuler_achat', type: 'technique', id }} objet={offre?.nom ?? id} raison={dernier.ok ? null : dernier.raison ?? null} />}
            {offre?.ok && <Achat n={n} action={{ geste: 'acheter', type: 'technique', id }} objet={offre.nom} libelle={`Acheter · ${points(offre.a_payer)}`} />}
            {motif && <span className="pj-raison">{motif}</span>}
          </>
        ) : null;
        return { action, nouveau: faits.length > 0 };
      },
      techniques: o.techniques.filter((t) => !vue.fiche.techniques.some((x) => x.id === t.id)),
      sante: pv ? (
        <PvDuNiveau
          key={`${pv.niveau}:${pv.des?.join(',')}:${pv.pv}`} pv={pv} n={n} relancer={vue.droits.relancer} refus={vue.gestes_niveau.refus_pv ?? undefined}
          fait={(vue.fiche.etapes ?? []).some((e) => e.nom === 'Points de vie' && e.fait)}
        />
      ) : null,
    };
  }
  return <ContexteEnNiveau.Provider value={valeur}>{children}</ContexteEnNiveau.Provider>;
}
