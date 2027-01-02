import { useState } from 'react';

import { Alerte, BoiteDialogue, Bouton, Pastille } from '../../../ui';
import type { Niveau } from './action-niveau';
import { BandeauEtapes, type BoitePoints } from './bandeau-etapes';
import { BarreXp } from './barre-xp';
import type { VuePersonnage } from './types';

/** The history's bound: no level past it. */
const NIVEAU_MAX = 20;

/** The header's experience: « N / M XP » over its bar, and what is left to the next level. */
export function Experience({ vue }: { vue: VuePersonnage }) {
  const f = vue.fiche;
  if (f.xp === null) return null;
  const plafond = f.niveau >= NIVEAU_MAX;
  const reste = f.xp_restants ?? 0;
  return (
    <div className="pj-xp">
      <p className="pj-xp-titre">Expérience</p>
      <p className="pj-xp-valeur">
        {plafond ? <b>{f.xp} XP</b> : <><b>{f.xp}</b> <span>/ {f.xp_prochain} XP</span></>}
      </p>
      <BarreXp valeur={plafond ? 1 : f.xp} total={plafond ? 1 : f.xp_prochain} />
      <p className="pj-xp-reste">{plafond ? 'Niveau maximum' : reste > 0 ? `encore ${reste} XP pour le niveau ${f.niveau + 1}` : `niveau ${f.niveau + 1} atteint`}</p>
    </div>
  );
}

/** « Passer au niveau N » and « Changer les choix du niveau N », hidden while the banner is open. */
export function BoutonsNiveau({ vue, n }: { vue: VuePersonnage; n: Niveau }) {
  const f = vue.fiche;
  if (!vue.droits.monter || n.ouvert) return null;
  const passer = vue.gestes_niveau.passer && f.niveau < NIVEAU_MAX && (vue.libre || (f.xp !== null && f.xp >= f.xp_prochain));
  return (
    <>
      {passer && (
        <Bouton variante="principal" ecrit className="pj-cmd" enCours={n.enCours === 'passer_niveau'} disabled={n.inerte} onClick={() => void n.agir({ geste: 'passer_niveau' })}>
          Passer au niveau {f.niveau + 1}
        </Bouton>
      )}
      {vue.options && (
        <Bouton variante="fantome" className="pj-cmd" onClick={n.ouvrir}>
          Changer les choix du niveau {f.niveau}
        </Bouton>
      )}
    </>
  );
}

export const PastilleLibre = ({ vue }: { vue: VuePersonnage }) => (vue.libre ? <Pastille sens="neutre">Modification libre</Pastille> : null);

/** What a write of the level says when it failed, and the lost connection. */
export function AlertesNiveau({ n }: { n: Niveau }) {
  return (
    <>
      {n.horsLigne ? (
        <>
          <Alerte action={<Bouton petit onClick={n.verifier}>Vérifier la connexion</Bouton>}>Connexion perdue — rien n'a été enregistré.</Alerte>
          <p className="pj-hors-connexion" role="status">Hors connexion : {n.coupeEquipement ? 'les objets et les crédits' : 'les choix du niveau'} attendent la connexion.</p>
        </>
      ) : n.echec?.k === 'serveur' ? (
        <Alerte action={<Bouton petit ecrit onClick={() => n.echec?.k === 'serveur' && void n.agir(n.echec.action)}>Réessayer</Bouton>}>
          Impossible d'enregistrer ce choix.
        </Alerte>
      ) : n.echec ? (
        <Alerte>{n.echec.texte}</Alerte>
      ) : null}
    </>
  );
}

/** The steps played on « Talents et classe »: the talent and the free techniques. */
const playeeAuxTalents = (nom: string) => nom === 'Un talent' || nom.includes('technique');
export const resteAuxTalents = (vue: VuePersonnage) => (vue.fiche.etapes ?? []).some((e) => !e.fait && playeeAuxTalents(e.nom));

/** The boxes of points the character has a kind for; at 0 a box fades. */
function boites(vue: VuePersonnage): BoitePoints[] {
  const o = vue.options!;
  const p = o.points;
  const nomDe = (cle: string) => [...vue.fiche.competences, ...vue.non_apprises].find((c) => c.cle === cle)?.nom ?? o.competences.find((c) => c.id === cle)?.nom ?? cle;
  const talents: Record<string, number> = { ...vue.fiche.reserves };
  if (p.formation) talents[p.formation.competence] = (talents[p.formation.competence] ?? 0) + p.formation.reste;
  // The psychic's kept points are part of what is left: the free ones are the others.
  const psy = o.psychique ? Math.min(p.reste_psy, p.reste) : 0;
  return [
    { genre: 'libres', nombre: p.reste - psy + p.reste_comp, usage: 'toute compétence' },
    ...(o.expert ? [{ genre: 'Expert', nombre: p.reste_expert, usage: 'compétence non psy, hors combat' }] : []),
    ...(o.psychique ? [{ genre: 'psy', nombre: psy, usage: 'pouvoirs psy' }] : []),
    ...Object.entries(talents).map(([cle, nombre]) => ({ genre: nomDe(cle), nombre, usage: 'posés par un talent' })),
  ];
}

/** The level-up banner and the confirmation of « Annuler le passage au niveau N ». */
export function BandeauNiveau({ vue, n, onChoisir }: { vue: VuePersonnage; n: Niveau; onChoisir: () => void }) {
  const [confirme, setConfirme] = useState(false);
  const niveau = vue.fiche.niveau;
  if (!n.ouvert || !vue.options || !vue.droits.monter) return null;
  return (
    <>
      <BandeauEtapes
        titre={`Passage au niveau ${niveau}`}
        etapes={(vue.fiche.etapes ?? []).map((e) => (playeeAuxTalents(e.nom) ? { ...e, onChoisir } : e))}
        points={boites(vue)}
        onFini={n.fermer}
        annuler={{
          libelle: `Annuler le passage au niveau ${niveau}`,
          onAnnuler: () => setConfirme(true),
          enCours: n.enCours === 'annuler_niveau',
          attente: n.inerte,
        }}
        alerte={n.horsLigne || n.echec ? <AlertesNiveau n={n} /> : undefined}
      />
      {confirme && (
        <BoiteDialogue
          titre={`Annuler le passage au niveau ${niveau}`}
          texte={`Annuler le niveau ${niveau} ? Ses points de vie et ses achats seront effacés.`}
          action="Annuler le niveau"
          onConfirmer={() => {
            setConfirme(false);
            void n.agir({ geste: 'annuler_niveau' });
          }}
          onFermer={() => setConfirme(false)}
        />
      )}
    </>
  );
}
