import { ImageOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import {
  POSTES, armesEnJeu, chiffres, equipageEnJeu, hors, parEquipiers, titulaire, ETATS_SYSTEME,
  type EtatSysteme, type EtatVaisseau, type Poste,
} from '../../../../../../src/outils/swn/seance/vaisseau';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { pointsDeCommandement } from '../../../../../../src/outils/swn/seance/equipage-joueurs';
import type { PropsPanneau } from '../../../table/seance/modules';
import { BlocTable, Camp, CaseTable, ClavierNombre, Etiquette, Etiquettes, PanneauTable, PastilleTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { CadrePanneau, Cases, MontrerPortrait, PortraitDe, useReglerPv } from './commun';
import { surEntite, useGestes } from './gestes';
import { NOMS_CLASSES, NOMS_POSTES, VAISSEAU, ditDegats, ditQualites, etatDe, portraitDe, signe } from './lecture';
import { useMonde } from './monde';
import { PostesInconnus } from './postes-inconnus';
import { ListeArmes, PanneauArme, PanneauChiffres } from './regler-vaisseau';
import './vaisseau.css';

const CAMPS = [{ valeur: 'joueurs', libelle: 'Joueurs' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'neutre', libelle: 'Neutre' }] as const;
const NOMS_ETATS: Readonly<Record<EtatSysteme, string>> = { sain: 'En état', desactive: 'Désactivé', detruit: 'Détruit' };

/** Its picture, and what shows it to the players. */
function Vue({ e, nom, portrait, vue }: { e: EtatVaisseau; nom: string; portrait: string | null; vue: { participant: string } | null }) {
  return (
    <>
      <div className="ts-nav-image"><Camp camp={e.camp} mot={false}><PortraitDe personne={{ nom, portrait }} taille="plein" eteint={hors(e) !== null} /></Camp></div>
      {portrait === null ? <p className="ts-nav-sans-image"><ImageOff size={16} strokeWidth={1.75} aria-hidden="true" />Pas d’image à montrer</p> : vue && <MontrerPortrait large mot="Montrer aux joueurs" personne={{ nom, portrait, vue }} />}
    </>
  );
}
/** Its figures, whatever the moment of a fight does to them. */
function AuCombat({ e, outils }: { e: EtatVaisseau; outils?: ReactNode }) {
  const c = chiffres(e);
  // The points of a players' crew come from who is aboard, as the space fight counts them.
  const pc = c.pc ?? (parEquipiers(e) ? pointsDeCommandement(equipageEnJeu(e).map((x) => ({ postes: x.postes, capitaine_stellaire: x.capitaine_stellaire ?? undefined }))) : null);
  return (
    <BlocTable famille="combat" titre="Au combat" outils={outils}>
      <Cases>
        <CaseTable famille="ident" nom="CA" valeur={c.ca} />
        <CaseTable famille="ident" nom="Armure" valeur={c.armure} />
        {c.vitesse !== null && <CaseTable famille="comp" nom="Vitesse" valeur={c.vitesse} />}
        {pc !== null && <CaseTable famille="objet" nom="PC" valeur={pc} secondaire="par tour" />}
      </Cases>
    </BlocTable>
  );
}
type Arme = ReturnType<typeof armesEnJeu>[number];
/** A weapon: who fires adds their own bonus when it has none, and that is said by saying nothing. */
const MotsArme = ({ a }: { a: Arme }) => (
  <span><b>{a.nom}</b><small>{a.bonus === null ? '' : `${signe(a.bonus)} · `}{ditDegats(a.degats)}</small>
    {ditQualites(a).length > 0 && <Etiquettes>{ditQualites(a).map((q) => <Etiquette key={q} nom={q.charAt(0).toUpperCase() + q.slice(1)} famille="combat" taille="qualite" />)}</Etiquettes>}</span>
);
const Nom = ({ e, nom, children }: { e: EtatVaisseau; nom: string; children?: ReactNode }) => (
  <header className="ts-nav-nom"><h1>{nom}</h1><span>{NOMS_CLASSES[e.combat.classe]}</span>{children}</header>
);
/** The crew of a ship set as a whole. */
function EquipageDUnBloc({ e }: { e: EtatVaisseau }) {
  const c = chiffres(e);
  if (c.competence === null) return null;
  return <BlocTable famille="ident" titre="Équipage"><p>{signe(c.competence)} à ses jets de 2d6{c.initiative !== null && `, 1d8 ${signe(c.initiative)} à l’initiative`}.</p></BlocTable>;
}

/** A combat sheet of the catalogue, read: it is not in the session, so nothing of it is set here. */
export function FicheLue({ nom, e, portrait }: { nom: string; e: EtatVaisseau; portrait: string | null }) {
  return (
    <article className="ts-ent-fiche" aria-label={`Fiche ${deNom(nom)}`}>
      <div className="ts-nav">
        <div>
          <Vue e={e} nom={nom} portrait={portrait} vue={null} />
          <BlocTable famille="sante" titre="Coque"><Cases><CaseTable famille="sante" nom="PV" valeur={chiffres(e).pv} /></Cases></BlocTable>
          <AuCombat e={e} />
        </div>
        <div>
          <Nom e={e} nom={nom}><PastilleTable>Au catalogue</PastilleTable></Nom>
          <p className="ts-petit">Il n’est pas dans la séance. Il y entre par « Ajouter », dans un combat en vaisseau.</p>
          <BlocTable famille="combat" titre="Armes et systèmes">
            <ul className="ts-ent-liste ts-nav-lignes">
              {armesEnJeu(e).map((a) => <li key={a.id}><MotsArme a={a} /></li>)}
              {e.combat.systemes.map((x) => <li key={x.id}><span><b>{x.nom}</b></span></li>)}
              {e.combat.armes.length + e.combat.systemes.length === 0 && <li>Aucune arme.</li>}
            </ul>
          </BlocTable>
          <EquipageDUnBloc e={e} />
        </div>
      </div>
    </article>
  );
}

/**
 * A ship in session, full page: its picture, its hull in a box, its figures, who is aboard at which post, its weapons and its systems,
 * each with the state it is in. What is played in a round (the actions, the command points spent) belongs to the space fight, not
 * here. `onPersonne`: opens the sheet of someone aboard. `seance`: what this ship does in the session, for a ship of the GM.
 */
export function FicheVaisseau({ participant, onPersonne, seance }: { participant: string; onPersonne?: (cle: string) => void; seance?: ReactNode }) {
  const monde = useMonde();
  const { faire, ouvert } = useGestes();
  const pv = useReglerPv();
  const [regle, setRegle] = useState<{ genre: 'chiffres' | 'armes' | 'postes' | 'degats' } | { genre: 'arme'; arme: string | null } | null>(null);
  const [sens, setSens] = useState<'degats' | 'reparation'>('degats');
  const e = etatDe<EtatVaisseau>(monde, VAISSEAU, participant);
  if (!e) return <p className="ts-vide">{monde.pret ? 'L’état de ce vaisseau ne se lit pas.' : 'Lecture de la fiche…'}</p>;
  const c = chiffres(e);
  const nom = e.nom;
  const fermer = () => setRegle(null);
  const envoyer = (phrase: string, commande: string, donnees: Record<string, unknown>) => void faire(`${nom} : ${phrase}`, surEntite('swn/vaisseau', commande, participant, donnees));
  const armes = armesEnJeu(e).filter((a) => a.gardee);
  const aRegler = { e, nom, ouvert, envoyer: (commande: string, donnees: Record<string, unknown>, phrase: string) => envoyer(phrase, commande, donnees) };
  const fin = hors(e);
  const gens = Object.entries(monde.fil.participants).filter(([, p]) => !p.retire && p.genre === 'swn/pj').map(([cle, p]) => ({ cle, nom: p.nom }));
  const nomDe = (cle: string): string => monde.fil.participants[cle]?.nom ?? cle;
  const parPostes = parEquipiers(e);
  const equipage = equipageEnJeu(e);
  const abime = c.pv < c.pv_max || (c.moteurs !== null && c.moteurs.rang < c.moteurs.rang_max) || Object.values(e.systemes).some((x) => x.etat !== 'sain');
  const asseoir = (p: Poste, membre: string | null) => {
    if (membre === titulaire(e, p)) return;
    if (membre === null) envoyer(`${NOMS_POSTES[p]}, poste libre`, 'poste_liberer', { poste: p });
    else envoyer(`${nomDe(membre)}, ${NOMS_POSTES[p]}`, 'equipage', { membre, poste: p });
  };
  const etat = (id: string, dit: string) => (
    <SegmentsTable large nom={`État : ${dit}`} ton={e.systemes[id]?.etat === 'sain' ? undefined : 'abime'} disabled={!ouvert} options={ETATS_SYSTEME.map((x) => ({ valeur: x, libelle: NOMS_ETATS[x] }))}
      valeur={e.systemes[id]?.etat ?? 'sain'} onChange={(x) => { if (x !== e.systemes[id]?.etat) envoyer(`${dit}, ${NOMS_ETATS[x].toLowerCase()}`, 'systeme', { id, etat: x }); }} />
  );
  return (
    <article className="ts-ent-fiche" aria-label={`Fiche ${deNom(nom)}`}>
      <div className="ts-nav">
        <div>
          <Vue e={e} nom={nom} portrait={portraitDe(monde, participant)} vue={{ participant }} />
          <BlocTable famille="sante" titre="Coque" outils={abime ? <ToucheTable marge="serree" disabled={!ouvert} onClick={() => envoyer('remis en état', 'reparer', {})}>Tout réparer</ToucheTable> : undefined}>
            <div className="ts-nav-coque">
              <Reglage famille="sante" saisie gris nom={`Coque ${deNom(nom)}`} valeur={c.pv} maximum={c.pv_max} desactive={!ouvert} onChange={(n) => pv.vaisseau(participant, nom, c.pv, n)} />
              <span>PV sur {c.pv_max}</span>
              <ToucheTable disabled={!ouvert} onClick={() => { setSens('degats'); setRegle({ genre: 'degats' }); }}>Dégâts…</ToucheTable>
            </div>
          </BlocTable>
          <AuCombat e={e} outils={<ToucheTable marge="serree" nom={`Changer les chiffres ${deNom(nom)}`} onClick={() => setRegle({ genre: 'chiffres' })}>Changer</ToucheTable>} />
          <BlocTable famille="ident" titre="Camp">
            <SegmentsTable large nom={`Camp ${deNom(nom)}`} disabled={!ouvert} options={CAMPS} valeur={e.camp} onChange={(camp) => { if (camp !== e.camp) envoyer(CAMPS.find((x) => x.valeur === camp)!.libelle.toLowerCase(), 'camp', { camp }); }} />
          </BlocTable>
        </div>
        <div>
          <Nom e={e} nom={nom}>{fin && <PastilleTable>{fin === 'detruit' ? 'Détruit' : 'Désemparé'}</PastilleTable>}</Nom>
          {seance}
          {parPostes && (
            <BlocTable famille="ident" titre="Équipage" outils={<ToucheTable marge="serree" nom={`Changer les postes ${deNom(nom)}`} onClick={() => setRegle({ genre: 'postes' })}>Postes</ToucheTable>}>
              {equipage.length === 0 ? <p>Personne à bord : « Postes » y met quelqu’un.</p> : (
                <ul className="ts-ent-liste ts-nav-gens">
                  {equipage.map(({ participant: cle, postes }) => (
                    <li key={cle}>
                      <button type="button" className="ts-nav-membre" aria-label={`Ouvrir la fiche ${deNom(nomDe(cle))}`} disabled={!onPersonne} onClick={() => onPersonne?.(cle)}>
                        <span><PortraitDe personne={{ nom: nomDe(cle), portrait: portraitDe(monde, cle) }} taille="plein" /></span>
                        <span><b>{nomDe(cle)}</b><small>{postes.map((p) => NOMS_POSTES[p]).join(', ') || 'Sans poste'}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </BlocTable>
          )}
          {parPostes && <PostesInconnus />}
          <BlocTable famille="combat" titre="Armes et systèmes" outils={<ToucheTable marge="serree" nom={`Changer les armes ${deNom(nom)}`} onClick={() => setRegle({ genre: 'armes' })}>Changer</ToucheTable>}>
            <ul className="ts-ent-liste ts-nav-lignes">
              {armes.map((a) => <li key={a.id}><MotsArme a={a} />{etat(a.id, a.nom)}</li>)}
              {e.combat.systemes.map((x) => <li key={x.id}><span><b>{x.nom}</b></span>{etat(x.id, x.nom)}</li>)}
              {c.moteurs && (
                <li><span><b>Moteurs</b><small>{c.moteurs.rang < 0 ? 'Détruits' : c.moteurs.rang === 0 ? 'Désactivés' : `Rang ${c.moteurs.rang} sur ${c.moteurs.rang_max}`}</small></span>
                  <span className="ts-nav-rang"><Reglage famille="objet" nom={`Moteurs ${deNom(nom)}`} valeur={c.moteurs.rang} minimum={-1} maximum={c.moteurs.rang_max} desactive={!ouvert} onChange={(rang) => envoyer(`moteurs au rang ${rang}`.replace('-', '−'), 'systeme', { id: 'moteurs', rang })} /></span>
                </li>
              )}
            </ul>
          </BlocTable>
          {!parPostes && <EquipageDUnBloc e={e} />}
        </div>
      </div>
      {regle?.genre === 'chiffres' && <PanneauChiffres {...aRegler} onFermer={fermer} />}
      {regle?.genre === 'armes' && (
        <PanneauTable titre="Ses armes" sousTitre={nom} largeur={720} onFermer={fermer}>
          <div className="ts-ent-panneau"><ListeArmes {...aRegler} onArme={(arme) => setRegle({ genre: 'arme', arme })} /></div>
        </PanneauTable>
      )}
      {regle?.genre === 'arme' && <PanneauArme {...aRegler} arme={regle.arme} onFermer={() => setRegle({ genre: 'armes' })} />}
      {regle?.genre === 'degats' && (
        <PanneauTable titre={nom} sousTitre="Une touche l’applique tout de suite." largeur={520} onFermer={fermer}>
          <div className="ts-ent-panneau">
            <Cases><CaseTable famille="sante" nom="PV" valeur={c.pv} secondaire={`sur ${c.pv_max}`} etat={c.pv === 0 ? 'zero' : undefined} /><CaseTable famille="ident" nom="Armure" valeur={c.armure} /></Cases>
            <SegmentsTable large nom="Ce qui arrive à la coque" options={[{ valeur: 'degats', libelle: 'Dégâts' }, { valeur: 'reparation', libelle: 'Réparation' }]} valeur={sens} onChange={setSens} />
            <p className="ts-petit">{sens === 'degats' ? 'Ce qui reste des dégâts, armure déjà retirée.' : 'Les points rendus à la coque.'}</p>
            <ClavierNombre nom={sens === 'degats' ? 'Dégâts' : 'Réparation'} de={1} a={20} colonnes={5} hauteur={48} autre={999} disabled={!ouvert} dit={(n) => `${n} ${sens === 'degats' ? 'de dégâts' : 'de coque rendus'}`}
              onChoisir={(n) => { fermer(); pv.vaisseau(participant, nom, c.pv, sens === 'degats' ? Math.max(0, c.pv - n) : Math.min(c.pv_max, c.pv + n)); }} />
          </div>
        </PanneauTable>
      )}
      {regle?.genre === 'postes' && (
        <PanneauTable titre="Qui tient quel poste ?" sousTitre={nom} largeur={720} onFermer={fermer}>
          <div className="ts-ent-panneau">
            {POSTES.map((p) => (
              <div key={p} className="ts-nav-postes" role="group" aria-label={`Poste ${NOMS_POSTES[p]}`}><b>{NOMS_POSTES[p]}</b>
                <div>
                  {gens.map((g) => <ToucheTable key={g.cle} choisie={titulaire(e, p) === g.cle} disabled={!ouvert} nom={`${g.nom}, ${NOMS_POSTES[p]}`} onClick={() => asseoir(p, g.cle)}>{g.nom}</ToucheTable>)}
                  <ToucheTable variante="fantome" choisie={titulaire(e, p) === null} disabled={!ouvert} nom={`Personne, ${NOMS_POSTES[p]}`} onClick={() => asseoir(p, null)}>Personne</ToucheTable>
                </div>
              </div>
            ))}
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
