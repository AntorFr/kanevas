import { ChevronDown, ChevronUp, FileText } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { CAPACITES, type EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import type { Fiche } from '../../../../../../src/outils/swn/personnages/types';
import { useQuitterSurface } from '../../../../cadre/retour';
import { useEtatAcces, useSeance } from '../../../table/seance/donnees/contexte';
import type { PropsPanneau } from '../../../table/seance/modules';
import { BlocTable, Capacite, CaseTable, Effort, PastilleTable, Reglage, ToucheTable } from '../../../table/seance/ui';
import { CadrePanneau, Cases, PortraitDe, Reglee, TableArmes, useJets, useReglerPv } from './commun';
import { surEntite, useGestes } from './gestes';
import { Inventaire } from './inventaire';
import { NOMS_ATTRIBUTS, NOMS_POSTES, PJ, bordDe, des, etatDe, ficheDe, portraitDe, signe } from './lecture';
import { useMemoire } from './memoire';
import { useMonde } from './monde';
import { PropreA } from './propres';

/** A psychic with more powers than this folds them. */
const POUVOIRS_EN_VUE = 3;
const SAUVEGARDES = [['physique', 'Physique'], ['evasion', 'Évasion'], ['mentale', 'Mentale']] as const;

interface PropsBloc { participant: string; nom: string; etat: EtatPj }

/** The hit points and the strain: figures in boxes, never a gauge. */
function Sante({ participant, nom, etat }: PropsBloc) {
  const { faire, ouvert } = useGestes();
  const pv = useReglerPv();
  const { pv_actuels, tension } = etat.jeu;
  return (
    <BlocTable famille="sante" titre="Santé">
      <div className="ts-ent-reglees">
        <Reglee nom="Points de vie" sur={`sur ${etat.derive.pv_max}`}>
          <Reglage famille="sante" saisie gris nom={`PV ${deNom(nom)}`} valeur={pv_actuels} maximum={etat.derive.pv_max} desactive={!ouvert} onChange={(n) => pv.pj(participant, nom, pv_actuels, n)} />
        </Reglee>
        <Reglee nom="Tension" sur={`sur ${etat.derive.tension_max}`}>
          <Reglage famille="sante" nom={`Tension ${deNom(nom)}`} valeur={tension} maximum={etat.derive.tension_max} desactive={!ouvert}
            onChange={(n) => { if (n !== tension) void faire(`${nom} : ${signe(n - tension)} tension`, surEntite('swn/pj', 'tension', participant, { delta: n - tension })); }} />
        </Reglee>
      </div>
    </BlocTable>
  );
}

/**
 * The way to the whole sheet, in the Characters tool: a page of the site, which reads the server and does not come down with the
 * session. It leaves with « Retour à la séance ». Off without a connection, and in the app, which plays without one: it says so.
 */
function FicheComplete({ id }: { id: number }) {
  const { quitterSurface } = useQuitterSurface();
  const { univers } = useSeance().seance;
  const acces = useEtatAcces();
  const raison = acces.mode === 'local' ? 'Sur le site, en ligne' : acces.connexion === 'perdue' ? 'Connexion perdue' : undefined;
  return (
    <ToucheTable role="link" marge="serree" className="ts-ent-complete" icone={FileText} disabled={raison !== undefined} precision={raison}
      onClick={() => quitterSurface(`/univers/${univers}/outils/swn/personnages/${id}`)}>Fiche complète</ToucheTable>
  );
}

function Tete({ participant, nom, etat, fiche }: PropsBloc & { fiche: Fiche | null }) {
  const monde = useMonde();
  const jets = useJets(participant, nom);
  const bord = bordDe(monde, participant);
  const hors = etat.jeu.pv_actuels === 0;
  return (
    <div className="ts-ent-tete">
      <header className="ts-ent-qui">
        <PortraitDe personne={{ nom, portrait: portraitDe(monde, participant) }} taille="plein" eteint={hors} />
        <div>
          <h1>{nom}</h1>
          {fiche && <p><b>{fiche.classe?.nom ?? 'Sans classe'}, niveau {fiche.niveau}</b></p>}
          {bord && <p>{bord.nom}</p>}
          {bord && bord.postes.length > 0 && <p>{bord.postes.map((p) => NOMS_POSTES[p]).join(', ')}</p>}
          {hors && <PastilleTable>Hors de combat</PastilleTable>}
          <FicheComplete id={etat.source.id} />
        </div>
      </header>
      <Sante {...{ participant, nom, etat }} />
      {fiche && (
        <BlocTable famille="combat" titre="Combat">
          <Cases>
            <CaseTable famille="combat" nom="CA" valeur={fiche.ca} />
            <CaseTable famille="combat" nom="Attaque" valeur={signe(fiche.bonus_attaque)} />
            <CaseTable famille="combat" nom="Initiative" valeur={signe(fiche.initiative)} secondaire="1d8" geste="lancer" disabled={!jets.ouvert} onToucher={jets.initiative} />
          </Cases>
        </BlocTable>
      )}
    </div>
  );
}

function Attributs({ participant, nom, fiche }: { participant: string; nom: string; fiche: Fiche }) {
  const jets = useJets(participant, nom);
  return (
    <>
      <BlocTable famille="attr" titre="Attributs" aide="2d6 + bonus">
        <ul className="ts-ent-liste">
          {(fiche.attributs as { id: string; score: number; mod: number }[]).map((a) => (
            <li key={a.id} className="ts-ent-attribut">
              <CaseTable seule famille="attr" nom={NOMS_ATTRIBUTS[a.id] ?? a.id} valeur={a.score} />
              <span><b>{a.id}</b><small>{NOMS_ATTRIBUTS[a.id]}</small></span>
              <ToucheTable forme="libre" jet="attr" className="ts-ent-mod" disabled={!jets.ouvert} nom={`Lancer : ${NOMS_ATTRIBUTS[a.id] ?? a.id}, ${signe(a.mod)}`} onClick={() => jets.attribut(a.id)}>{signe(a.mod)}</ToucheTable>
            </li>
          ))}
        </ul>
      </BlocTable>
      <BlocTable famille="attr" titre="Sauvegardes" aide="1d20 ≥">
        <Cases>
          {SAUVEGARDES.map(([cle, dit]) => <CaseTable key={cle} famille="attr" nom={dit} valeur={`${fiche.sauvegardes[cle]}+`} geste="lancer" disabled={!jets.ouvert} onToucher={() => jets.sauvegarde(cle, dit.toLowerCase())} />)}
        </Cases>
      </BlocTable>
    </>
  );
}

function Competences({ participant, nom, etat, fiche }: PropsBloc & { fiche: Fiche }) {
  const { fil } = useMonde();
  const { faire, ouvert } = useGestes();
  const jets = useJets(participant, nom);
  const valeurs = (fiche.attributs as { id: string; mod: number }[]).map(({ id, mod }) => ({ id, mod: mod + (Number(fiche.malus_tests?.[id]) || 0) }));
  const codes = [fiche.classe, ...(fiche.partielles ?? [])].flatMap((c) => (c ? Object.keys(c.codes ?? {}) : []));
  const lignes: { cle: string | null; nom: string; niveau: number }[] = [...(fiche.competences as { cle: string; nom: string; niveau: number }[]), { cle: null, nom: 'Toute autre', niveau: -1 }];
  return (
    <BlocTable famille="comp" titre="Compétences" aide="2d6 + niveau">
      <ul className="ts-ent-liste ts-ent-traits">
        {lignes.map((c) => (
          <li key={c.cle ?? ''}>
            <button type="button" className="ts-ent-competence" disabled={!jets.ouvert} aria-label={`Lancer : ${c.nom}, ${signe(c.niveau)}`} onClick={() => jets.competence(c, valeurs)}>
              <span>{c.nom}</span>
              <i aria-hidden="true">{[0, 1, 2, 3, 4].map((n) => <u key={n} className={n <= c.niveau ? 'ts-plein' : undefined} />)}</i>
              <b>{signe(c.niveau)}</b>
            </button>
          </li>
        ))}
      </ul>
      {CAPACITES.filter((c) => codes.includes(c.code)).map((c) => {
        const deja = etat.usages[c.cle];
        const utilisee = deja !== undefined && deja.scene === fil.scene;
        return (
          <Capacite key={c.cle} nom={c.nom} texte={c.texte} utilisee={utilisee} disabled={!ouvert}
            onChange={(fait) => void faire(`${nom} : ${c.nom.toLowerCase()}, ${fait ? 'utilisé' : 'rendu'}`, surEntite('swn/pj', 'usage', participant, { capacite: c.cle, nom: c.nom, fait }))} />
        );
      })}
    </BlocTable>
  );
}

/** The Effort of a character, as the state alone says it. */
function EffortDe({ participant, nom, etat }: PropsBloc) {
  const { faire, ouvert } = useGestes();
  const { scene, jour } = etat.jeu.effort_engage;
  const engage: Record<string, number> = { scene, jour };
  return (
    <Effort total={etat.derive.effort_max} desactive={!ouvert}
      lignes={[{ cle: 'scene', nom: 'Scène', quoi: 'de la scène', engage: scene }, { cle: 'jour', nom: 'Jour', quoi: 'du jour', engage: jour }]}
      onChange={(duree, n) => {
        const delta = n - engage[duree]!;
        if (delta === 0) return;
        void faire(`${nom} : Effort ${duree === 'scene' ? 'de la scène' : 'du jour'} ${signe(delta)}`,
          n === 0 && delta < -1 ? surEntite('swn/pj', 'effort_rendre', participant, { duree }) : surEntite('swn/pj', 'effort', participant, { duree, delta }));
      }} />
  );
}

function Pouvoirs(p: PropsBloc & { fiche: Fiche }) {
  const { depliees, tenue } = useMemoire();
  const techniques = p.fiche.techniques as { id: string; nom: string; resume: string | null; discipline_nom: string | null }[];
  if (p.etat.derive.effort_max === 0 && techniques.length === 0) return null;
  const replie = techniques.length > POUVOIRS_EN_VUE;
  const depliee = Object.hasOwn(depliees, p.participant);
  const { [p.participant]: _deplie, ...autres } = depliees;
  return (
    <BlocTable famille="psy" titre="Pouvoirs psy">
      {p.etat.derive.effort_max > 0 && <EffortDe {...p} />}
      <ul className="ts-ent-liste ts-ent-traits">
        {(replie && !depliee ? [] : techniques).map((t) => <li key={t.id} className="ts-ent-pouvoir"><b>{t.nom}</b><small>{t.resume ?? t.discipline_nom}</small></li>)}
      </ul>
      {replie && <ToucheTable large icone={depliee ? ChevronUp : ChevronDown} ouverte={depliee} onClick={() => tenue.changer({ depliees: depliee ? autres : { ...depliees, [p.participant]: true } })}>{depliee ? 'Replier les pouvoirs' : `Voir ses ${techniques.length} pouvoirs`}</ToucheTable>}
    </BlocTable>
  );
}

function Armes({ participant, nom, fiche }: { participant: string; nom: string; fiche: Fiche }) {
  const jets = useJets(participant, nom);
  const armes = fiche.armes as { id: string; nom: string; toucher: number | null; degats: string; portee: string | null; etat: string; choc: string | null }[];
  return (
    <BlocTable famille="combat" titre="Armes" aide={armes.length > 0 ? 'touche : jet' : undefined}>
      {armes.length === 0 ? <p className="ts-ent-fait">Aucune arme.</p> : (
        <TableArmes disabled={!jets.ouvert} entete={[{ nom: 'Toucher', precision: '1d20' }, { nom: 'Dégâts' }, { nom: 'Portée', precision: 'en m' }]}
          armes={armes.map((a, i) => ({
            cle: `${a.id}-${i}`, nom: a.nom, chiffres: [a.toucher === null ? '–' : signe(a.toucher), des(a.degats), a.portee ?? '–'], onLancer: () => jets.arme(a.nom),
            ...(a.choc || a.etat === 'range' ? { note: [a.choc && `choc ${a.choc}`, a.etat === 'range' && 'dans le sac'].filter(Boolean).join(', ') } : {}),
          }))} />
      )}
      <p className="ts-ent-fait">Déplacement : {fiche.enc.mouvement} m{fiche.enc.etat !== 'normal' && `, ${fiche.enc.etat}`}</p>
    </BlocTable>
  );
}

/**
 * The sheet of a character in session: at the top who, their health, their defence; then what the session adds, what they carry;
 * then what is rolled. Every figure is computed by the Characters tool on the state of the session. Without the catalogue, only
 * what the state says by itself is shown, and set.
 */
export function FichePj({ participant }: { participant: string }) {
  const monde = useMonde();
  const etat = etatDe<EtatPj>(monde, PJ, participant);
  const nom = monde.fil.participants[participant]?.nom ?? participant;
  if (!etat) return <p className="ts-vide">{monde.pret ? 'L’état de ce personnage ne se lit pas.' : 'Lecture de la fiche…'}</p>;
  const fiche = ficheDe(etat, monde.ctx);
  const bloc = { participant, nom, etat };
  return (
    <article className="ts-ent-fiche" aria-label={`Fiche ${deNom(nom)}`}>
      <Tete {...bloc} fiche={fiche} />
      <PropreA participant={participant} nom={nom} />
      <Inventaire {...bloc} />
      {fiche ? (
        <div className="ts-ent-colonnes">
          <div><Attributs {...{ participant, nom, fiche }} /></div>
          <div><Competences {...bloc} fiche={fiche} /></div>
          <div><Armes {...{ participant, nom, fiche }} /><Pouvoirs {...bloc} fiche={fiche} /></div>
        </div>
      ) : (
        <>
          <p className="ts-vide" role="status">{monde.catalogue === 'lecture' ? 'Lecture du catalogue…' : 'Le reste de la fiche ne se calcule pas ici : le catalogue des personnages ne se lit pas, ou l’histoire du personnage n’est pas complète.'}</p>
          {etat.derive.effort_max > 0 && <BlocTable famille="psy" titre="Effort"><EffortDe {...bloc} /></BlocTable>}
        </>
      )}
    </article>
  );
}

/** The panel of the module `swn/pj`: one character, wherever the core shows its document. */
export default function PanneauPj({ espace }: PropsPanneau) {
  return <CadrePanneau><FichePj participant={espace.slice('entite:'.length)} /></CadrePanneau>;
}
