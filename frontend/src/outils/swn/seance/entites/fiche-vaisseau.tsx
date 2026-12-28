import { useState } from 'react';

import {
  POSTES, armesEnJeu, chiffres, equipageEnJeu, hors, titulaire, ETATS_SYSTEME,
  type EtatSysteme, type EtatVaisseau, type Poste,
} from '../../../../../../src/outils/swn/seance/vaisseau';
import type { PropsPanneau } from '../../../table/seance/modules';
import { BlocTable, Camp, CaseTable, PanneauTable, PastilleTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { CadrePanneau, Cases, MontrerPortrait, PortraitDe, Reglee, TableArmes, useReglerPv } from './commun';
import { surEntite, useGestes } from './gestes';
import { NOMS_CLASSES, NOMS_POSTES, VAISSEAU, des, ditQualites, etatDe, portraitDe, signe } from './lecture';
import { useMonde } from './monde';
import { ListeArmes, PanneauArme, PanneauChiffres } from './regler-vaisseau';

const CAMPS = [{ valeur: 'joueurs', libelle: 'Joueurs' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'neutre', libelle: 'Neutre' }] as const;
const NOMS_ETATS: Readonly<Record<EtatSysteme, string>> = { sain: 'En ordre', desactive: 'Coupé', detruit: 'Détruit' };

/**
 * A ship in session: its class, its hull in a box, its figures and its weapons, which the GM changes here, its systems, who is aboard
 * at which post. What is played in a round (the
 * actions, the command points spent) belongs to the space fight, not here.
 */
export function FicheVaisseau({ participant }: { participant: string }) {
  const monde = useMonde();
  const { faire, ouvert } = useGestes();
  const pv = useReglerPv();
  const [poste, setPoste] = useState<Poste | null>(null);
  const [regle, setRegle] = useState<{ genre: 'chiffres' | 'armes' } | { genre: 'arme'; arme: string | null } | null>(null);
  const e = etatDe<EtatVaisseau>(monde, VAISSEAU, participant);
  if (!e) return <p className="ts-vide">{monde.pret ? 'L’état de ce vaisseau ne se lit pas.' : 'Lecture de la fiche…'}</p>;
  const c = chiffres(e);
  const nom = e.nom;
  const envoyer = (phrase: string, commande: string, donnees: Record<string, unknown>) => void faire(`${nom} : ${phrase}`, surEntite('swn/vaisseau', commande, participant, donnees));
  const armes = armesEnJeu(e).filter((a) => a.gardee);
  const aRegler = { e, nom, ouvert, envoyer: (commande: string, donnees: Record<string, unknown>, phrase: string) => envoyer(phrase, commande, donnees) };
  const fin = hors(e);
  const gens = Object.entries(monde.fil.participants).filter(([, p]) => !p.retire && p.genre === 'swn/pj').map(([cle, p]) => ({ cle, nom: p.nom }));
  const nomDe = (cle: string): string => monde.fil.participants[cle]?.nom ?? cle;
  const sansPoste = equipageEnJeu(e).filter((m) => m.postes.length === 0);
  const portrait = portraitDe(monde, participant);
  const asseoir = (membre: string | null) => {
    const p = poste!;
    setPoste(null);
    if (membre === titulaire(e, p)) return;
    if (membre === null) envoyer(`${NOMS_POSTES[p]}, poste libre`, 'poste_liberer', { poste: p });
    else envoyer(`${nomDe(membre)}, ${NOMS_POSTES[p]}`, 'equipage', { membre, poste: p });
  };
  return (
    <article className="ts-ent-fiche" aria-label={`Fiche de ${nom}`}>
      <div className="ts-ent-tete">
        <header className="ts-ent-qui ts-ent-navire">
          <Camp camp={e.camp} mot={false}><PortraitDe personne={{ nom, portrait }} taille="plein" eteint={fin !== null} /></Camp>
          <div>
            <h1>{nom}</h1>
            <p><b>{NOMS_CLASSES[e.combat.classe]}</b></p>
            {fin && <PastilleTable>{fin === 'detruit' ? 'Détruit' : 'Désemparé'}</PastilleTable>}
            <MontrerPortrait personne={{ nom, portrait, vue: { participant } }} />
          </div>
        </header>
        <BlocTable famille="sante" titre="Coque">
          <div className="ts-ent-reglees">
            <Reglee nom="Points de vie" sur={`sur ${c.pv_max}`}>
              <Reglage famille="sante" saisie gris nom={`Coque de ${nom}`} valeur={c.pv} maximum={c.pv_max} desactive={!ouvert} onChange={(n) => pv.vaisseau(participant, nom, c.pv, n)} />
            </Reglee>
            <ToucheTable large disabled={!ouvert} onClick={() => envoyer('remis en état', 'reparer', {})}>Tout réparer</ToucheTable>
          </div>
        </BlocTable>
        <BlocTable famille="combat" titre="Combat" outils={<ToucheTable marge="serree" nom={`Changer les chiffres de ${nom}`} onClick={() => setRegle({ genre: 'chiffres' })}>Changer</ToucheTable>}>
          <Cases>
            <CaseTable famille="combat" nom="CA" valeur={c.ca} />
            <CaseTable famille="combat" nom="Armure" valeur={c.armure} />
            {c.vitesse !== null && <CaseTable famille="combat" nom="Vitesse" valeur={c.vitesse} />}
          </Cases>
        </BlocTable>
      </div>
      <div className="ts-ent-paire">
        <div>
          <BlocTable famille="combat" titre="Armes" outils={<ToucheTable marge="serree" nom={`Changer les armes de ${nom}`} onClick={() => setRegle({ genre: 'armes' })}>Changer</ToucheTable>}>
            {armes.length === 0 ? <p className="ts-ent-fait">Aucune arme.</p> : <TableArmes entete={[{ nom: 'Toucher', precision: '1d20' }, { nom: 'Dégâts' }, { nom: 'Perforant' }]}
              armes={armes.map((a) => ({
                cle: a.id, nom: a.nom, chiffres: [a.bonus === null ? 'l’artilleur' : signe(a.bonus), des(a.degats), String(a.perforant)],
                ...(a.etat !== 'sain' || a.traits.length > 0 ? { note: [a.etat !== 'sain' && NOMS_ETATS[a.etat].toLowerCase(), ...ditQualites({ traits: a.traits, perforant: 0 })].filter(Boolean).join(', ') } : {}),
              }))} />}
          </BlocTable>
          <BlocTable famille="objet" titre="Systèmes">
            <ul className="ts-ent-liste ts-ent-traits">
              {c.moteurs && (
                <li className="ts-ent-systeme"><b>Moteurs</b>
                  <Reglage famille="objet" nom={`Moteurs de ${nom}`} valeur={c.moteurs.rang} minimum={-1} maximum={c.moteurs.rang_max} sur={c.moteurs.rang_max} desactive={!ouvert} onChange={(rang) => envoyer(`moteurs au rang ${rang}`.replace('-', '−'), 'systeme', { id: 'moteurs', rang })} />
                  <small>{c.moteurs.rang < 0 ? 'Détruits' : c.moteurs.rang === 0 ? 'Coupés' : ''}</small></li>
              )}
              {[...armes, ...e.combat.systemes].map((s) => (
                <li key={s.id} className="ts-ent-systeme"><b>{s.nom}</b>
                  <SegmentsTable nom={`État : ${s.nom}`} ton={e.systemes[s.id]?.etat === 'sain' ? undefined : 'abime'} disabled={!ouvert} options={ETATS_SYSTEME.map((x) => ({ valeur: x, libelle: NOMS_ETATS[x] }))}
                    valeur={e.systemes[s.id]?.etat ?? 'sain'} onChange={(etat) => { if (etat !== e.systemes[s.id]?.etat) envoyer(`${s.nom}, ${NOMS_ETATS[etat].toLowerCase()}`, 'systeme', { id: s.id, etat }); }} />
                </li>
              ))}
            </ul>
          </BlocTable>
        </div>
        <div>
          <BlocTable famille="ident" titre="Équipage">
            {c.pc !== null || c.competence !== null ? (
              <Cases>
                {c.pc !== null && <CaseTable famille="ident" nom="Commandement" valeur={c.pc} secondaire="points" />}
                {c.competence !== null && <CaseTable famille="comp" nom="Compétence" valeur={signe(c.competence)} />}
                {c.initiative !== null && <CaseTable famille="combat" nom="Initiative" valeur={signe(c.initiative)} secondaire="1d8" />}
              </Cases>
            ) : (
              <ul className="ts-ent-liste ts-ent-traits">
                {POSTES.map((p) => {
                  const tenu = titulaire(e, p);
                  return (
                    <li key={p} className="ts-ent-poste"><b>{NOMS_POSTES[p]}</b>
                      <ToucheTable marge="serree" disabled={!ouvert} nom={`Poste ${NOMS_POSTES[p]} : ${tenu === null ? 'personne' : nomDe(tenu)}, changer`} onClick={() => setPoste(p)}>{tenu === null ? 'Personne' : nomDe(tenu)}</ToucheTable>
                    </li>
                  );
                })}
              </ul>
            )}
            {sansPoste.length > 0 && <p className="ts-ent-fait">À bord, sans poste : {sansPoste.map((m) => nomDe(m.participant)).join(', ')}</p>}
          </BlocTable>
          <BlocTable famille="ident" titre="Camp">
            <SegmentsTable large nom={`Camp de ${nom}`} disabled={!ouvert} options={CAMPS} valeur={e.camp} onChange={(camp) => { if (camp !== e.camp) envoyer(CAMPS.find((x) => x.valeur === camp)!.libelle.toLowerCase(), 'camp', { camp }); }} />
          </BlocTable>
        </div>
      </div>
      {regle?.genre === 'chiffres' && <PanneauChiffres {...aRegler} onFermer={() => setRegle(null)} />}
      {regle?.genre === 'armes' && (
        <PanneauTable titre="Ses armes" sousTitre={nom} largeur={720} onFermer={() => setRegle(null)}>
          <div className="ts-ent-panneau"><ListeArmes {...aRegler} onArme={(arme) => setRegle({ genre: 'arme', arme })} /></div>
        </PanneauTable>
      )}
      {regle?.genre === 'arme' && <PanneauArme {...aRegler} arme={regle.arme} onFermer={() => setRegle({ genre: 'armes' })} />}
      {poste && (
        <PanneauTable titre={NOMS_POSTES[poste]} sousTitre={nom} largeur={520} onFermer={() => setPoste(null)}>
          <div className="ts-ent-panneau">
            {gens.map((g) => <ToucheTable key={g.cle} large taille="grande" choisie={titulaire(e, poste) === g.cle} onClick={() => asseoir(g.cle)}>{g.nom}</ToucheTable>)}
            <ToucheTable large taille="grande" choisie={titulaire(e, poste) === null} onClick={() => asseoir(null)}>Personne</ToucheTable>
          </div>
        </PanneauTable>
      )}
    </article>
  );
}

/** The panel of the module `swn/vaisseau`: a ship, wherever the core shows its document. */
export default function PanneauVaisseau({ espace }: PropsPanneau) {
  return <CadrePanneau><FicheVaisseau participant={espace.slice('entite:'.length)} /></CadrePanneau>;
}
