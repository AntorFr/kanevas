import { ChevronRight, Lock } from 'lucide-react';
import { useId, useRef, type ReactNode } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { membresDe, profilEnJeu, type EtatPnj } from '../../../../../../src/outils/swn/seance/pnj';
import { useCoquille } from '../../../table/seance/coquille/etat';
import type { PropsPanneau } from '../../../table/seance/modules';
import { BlocTable, Camp, CaseTable, JetonsTable, MjSeul, PastilleTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { CadrePanneau, Cases, JETONS_MAX, MontrerPortrait, PortraitDe, Reglee, TableArmes, useReglerPv } from './commun';
import { surEntite, useGestes } from './gestes';
import { PNJ, des, etatDe, gensDe, signe, toutLeMonde, type Personne } from './lecture';
import { useMonde } from './monde';

const CAMPS = [{ valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'neutre', libelle: 'Neutre' }] as const;
const SAUVEGARDES = { physique: 'Phy.', evasion: 'Éva.', mentale: 'Men.' } as const;
const formule = (d: string | { des: string; par: string } | null | undefined): string => (!d ? '–' : des(typeof d === 'string' ? d : d.des));

/** The figures of an NPC as they are now: the hit points of each member in a box, what they fight with, what they save on. */
function EnCombat({ participant, nom, etat }: { participant: string; nom: string; etat: EtatPnj }) {
  const { faire, ouvert } = useGestes();
  const pv = useReglerPv();
  const p = profilEnJeu(etat);
  const membres = membresDe(etat);
  const saufs = Object.entries(p.sauvegardes) as [keyof typeof SAUVEGARDES, number][];
  const uneSeule = new Set(saufs.map(([, n]) => n)).size === 1;
  const armes = p.actions.filter((a) => a.t === 'arme' || a.t === 'naturelle');
  const autres = p.actions.filter((a) => a.t !== 'arme' && a.t !== 'naturelle');
  return (
    <BlocTable famille="combat" titre="En combat">
      <div className="ts-ent-combat">
        <Cases>
          <CaseTable famille="combat" nom="CA" valeur={p.ca} />
          {p.moral !== null && <CaseTable famille="attr" nom="Moral" valeur={p.moral} secondaire="2d6 ≤" />}
          {p.competence !== null && <CaseTable famille="comp" nom="Comp." valeur={signe(p.competence)} secondaire="2d6 +" />}
        </Cases>
        <div className="ts-ent-reglees">
          {membres.map((m, i) => {
            const { pv: reste, fuite } = etat.membres[m]!;
            const qui = membres.length > 1 ? `${nom}, n° ${i + 1}` : nom;
            return (
              <div key={m}>
                <Reglee nom={membres.length > 1 ? `N° ${i + 1}` : 'PV'} sur={`sur ${etat.derive.pv_max}`}>
                  <Reglage famille="sante" saisie gris nom={`PV ${deNom(qui)}`} valeur={reste} maximum={etat.derive.pv_max} desactive={!ouvert} onChange={(n) => pv.pnj(participant, qui, m, reste, n)} />
                </Reglee>
                {reste > 0 && <ToucheTable large marge="serree" choisie={fuite} disabled={!ouvert} nom={`${qui} : en fuite`} onClick={() => void faire(`${qui} ${fuite ? 'revient' : 's’enfuit'}`, surEntite('swn/pnj', 'fuite', participant, { membre: m, en_fuite: !fuite }))}>{fuite ? 'En fuite' : 'Le faire fuir'}</ToucheTable>}
              </div>
            );
          })}
        </div>
        {Object.entries(etat.ressources).map(([cle, r]) => {
          const dit = etat.profil.ressources[cle]?.nom ?? cle;
          const regler = (n: number) => { if (n !== r.reste) void faire(`${nom} : ${dit} ${signe(n - r.reste)}`, surEntite('swn/pnj', 'ressource', participant, { cle, delta: n - r.reste })); };
          return (
            <div key={cle} className="ts-ent-reserve">
              <b>{dit}</b>
              {r.max > JETONS_MAX ? <Reglage famille="objet" nom={dit} valeur={r.reste} maximum={r.max} desactive={!ouvert} onChange={regler} /> : <JetonsTable famille="objet" nom={dit} reste={r.reste} total={r.max} desactive={!ouvert} onChange={regler} />}
            </div>
          );
        })}
        {armes.length > 0 && <TableArmes entete={[{ nom: 'Toucher', precision: '1d20' }, { nom: 'Dégâts' }]} armes={armes.map((a) => ({
          cle: a.cle, nom: `${a.nom}${'fois' in a && (a.fois ?? 1) > 1 ? ` × ${a.fois}` : ''}`,
          chiffres: [signe(('toucher' in a ? a.toucher : undefined) ?? p.attaque), `${formule('degats' in a ? a.degats : null)}${p.bonus_degats > 0 && !('avec_bonus' in a && a.avec_bonus === false) ? `+${p.bonus_degats}` : ''}`],
        }))} />}
        <Cases>
          {(uneSeule ? [['Sauvegarde', saufs[0]![1]] as const] : saufs.map(([cle, n]) => [SAUVEGARDES[cle], n] as const)).map(([dit, n]) => <CaseTable key={dit} famille="attr" nom={dit} valeur={`${n}+`} secondaire="1d20 ≥" />)}
          {p.deplacement_m !== null && <CaseTable famille="ident" nom="Déplacement" valeur={p.deplacement_m} secondaire="mètres" />}
        </Cases>
        {[...autres, ...Object.entries(etat.profil.traits).map(([cle, t]) => ({ cle, nom: t.nom, texte: t.texte }))].map((a) => (
          <p key={a.cle} className="ts-ent-fait"><b>{a.nom}</b>{texteDe(a) && ` : ${texteDe(a)}`}</p>
        ))}
        {p.tactique && <p className="ts-ent-fait"><b>Tactique</b> : {p.tactique}</p>}
        {p.note && <p className="ts-ent-fait">{p.note}</p>}
        {Object.keys(etat.objets).length > 0 && <p className="ts-ent-fait"><b>Porte</b> : {Object.values(etat.objets).map((o) => (o.qte > 1 ? `${o.nom} × ${o.qte}` : o.nom)).join(', ')}</p>}
        <SegmentsTable large nom={`Camp ${deNom(nom)}`} options={CAMPS} valeur={etat.camp} disabled={!ouvert}
          onChange={(camp) => { if (camp !== etat.camp) void faire(`${nom} : ${CAMPS.find((c) => c.valeur === camp)!.libelle.toLowerCase()}`, surEntite('swn/pnj', 'camp', participant, { camp })); }} />
      </div>
    </BlocTable>
  );
}
/** What an action without a figure to hit does: its text, or the words of its effects. */
function texteDe(a: { texte?: string | undefined; effets?: unknown }): string {
  const effets = Array.isArray(a.effets) ? (a.effets as { t: string; dit?: string }[]) : [];
  return a.texte ?? effets.flatMap((e) => (e.dit ? [e.dit] : [])).join(' ');
}

/** What the notes say of someone, in two sections always open: here, then how to play them. The words of the preparation, nothing added. */
function Notes({ personne, lieu, ancres }: { personne: Personne; lieu: string; ancres: { ici: string; jouer: string } }) {
  const notes = personne.hotes;
  const revele = notes.flatMap((h) => h.revele ?? []);
  const savoir = notes.flatMap((h) => h.savoir ?? []);
  const jouer = notes.flatMap((h) => h.jouer ?? []);
  const mene = notes.flatMap((h) => h.mene ?? []);
  const demandes = notes.flatMap((h) => h.demandes ?? []);
  const { allerA, onglets } = useCoquille();
  const i = notes.map((h) => h.interpreter).find((x) => x !== undefined);
  const dires: [string, ReactNode][] = [['Voix', i?.voix], ['Manière', i?.maniere], ['Phrases', i?.phrases?.map((p) => <p key={p}>{p}</p>)], ['Ce qui le pousse', i?.pousse]];
  const dits = dires.filter(([, x]) => x !== undefined);
  return (
    <>
      {revele.length + savoir.length + jouer.length + mene.length > 0 && (
        <section id={ancres.ici}>
          <BlocTable famille="ident" titre={lieu} outils={<MjSeul />}>
            <div className="ts-ent-notes">
              {revele.length > 0 && <><h3>À révéler</h3>{revele.map((r) => <p key={r.quoi} className="ts-ent-info"><b>{r.quoi}</b><small>{r.comment}{r.jet && ` (${r.jet.libelle ?? r.jet.cle}, ${r.jet.seuil})`}</small></p>)}</>}
              {savoir.length > 0 && <><h3>Ce qu’il sait</h3>{savoir.map((s) => <p key={s.titre} className="ts-ent-info"><b>{s.titre}</b><small>{s.texte}</small></p>)}</>}
              {jouer.length > 0 && <><h3>À toi de jouer</h3>{jouer.map((t) => <p key={t}>{t}</p>)}</>}
              {mene.length > 0 && <><h3>Où ça mène les joueurs</h3>{mene.map((x) => <p key={x.quoi} className="ts-ent-info">{x.quoi}</p>)}
                {onglets.includes('notes') && <ToucheTable variante="fantome" marge="serree" icone={ChevronRight} onClick={() => allerA('notes')}>Voir dans les notes</ToucheTable>}</>}
            </div>
          </BlocTable>
        </section>
      )}
      {(dits.length > 0 || demandes.length > 0 || i?.tait) && (
        <section id={ancres.jouer}>
          <BlocTable famille="ident" titre="L’interpréter" outils={<MjSeul />}>
            <div className="ts-ent-notes">
              {dits.length > 0 && <dl className="ts-ent-dires">{dits.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}</dl>}
              {demandes.length > 0 && <><h3>Si on lui demande</h3>{demandes.map((d) => <p key={d.question} className="ts-ent-info"><b>{d.question}</b><small>{d.reponse}</small></p>)}</>}
              {i?.tait && <p className="ts-ent-tait"><Lock size={18} strokeWidth={1.75} aria-hidden="true" /><span><b>À ne pas dire</b> : {i.tait}</span></p>}
            </div>
          </BlocTable>
        </section>
      )}
    </>
  );
}

/** The sheet of someone the GM plays: their face and their figures at the left, what to say at the right. */
export function FichePnj({ personne: x }: { personne: Personne }) {
  const monde = useMonde();
  const etat = etatDe<EtatPnj>(monde, PNJ, x.cle);
  const id = useId();
  const page = useRef<HTMLElement>(null);
  const ancres = { ici: `${id}-ici`, jouer: `${id}-jouer` };
  const scene = gensDe(monde).ici.some((y) => y.cle === x.cle) ? monde.preparation.scenes.find((s) => s.cle === monde.fil.scene) : undefined;
  const lieu = scene?.titre ?? 'Dans la séance';
  const jouable = x.hotes.some((h) => h.interpreter || h.demandes);
  const dite = x.hotes.length > 0;
  const aller = (cible: string) => document.getElementById(cible)?.scrollIntoView({ block: 'start' });
  const camp = etat?.camp ?? 'neutre';
  return (
    <article className="ts-ent-fiche ts-ent-pnj" aria-label={`Fiche ${deNom(x.nom)}`} ref={page}>
      <div className="ts-ent-gauche">
        <div className="ts-ent-portrait">{etat ? <Camp camp={camp}><PortraitDe personne={x} taille="plein" eteint={x.hors} /></Camp> : <PortraitDe personne={x} taille="plein" />}</div>
        <MontrerPortrait personne={x} large />
        {etat ? <EnCombat participant={x.cle} nom={x.nom} etat={etat} /> : <p className="ts-ent-fait">{x.genre === 'pnj' && !monde.pret ? 'Lecture de ses chiffres…' : 'Aucune statistique de combat dans la séance.'}</p>}
      </div>
      <div className="ts-ent-droite">
        <header>
          <h1>{x.nom}</h1>
          {x.role && x.role !== x.nom && <p>{x.role}</p>}
          {x.hors && <PastilleTable>Hors de combat</PastilleTable>}
          {dite && jouable && <span className="ts-ent-sauts"><ToucheTable marge="serree" onClick={() => aller(ancres.ici)}>{lieu}</ToucheTable><ToucheTable marge="serree" onClick={() => aller(ancres.jouer)}>L’interpréter</ToucheTable></span>}
        </header>
        {dite ? <Notes personne={x} lieu={lieu} ancres={ancres} /> : <BlocTable famille="ident" titre={lieu} outils={<MjSeul />}><p className="ts-ent-fait">La préparation ne dit rien de plus sur cette personne : ni voix, ni histoire, ni ce qu’elle sait.</p></BlocTable>}
      </div>
    </article>
  );
}

function FicheDuPnj({ participant }: { participant: string }) {
  const x = toutLeMonde(gensDe(useMonde())).find((y) => y.cle === participant);
  return x ? <FichePnj personne={x} /> : <p className="ts-vide">Ce personnage n’est plus dans la séance.</p>;
}
/** The panel of the module `swn/pnj`: an NPC or a squad, wherever the core shows its document. */
export default function PanneauPnj({ espace }: PropsPanneau) {
  return <CadrePanneau><FicheDuPnj participant={espace.slice('entite:'.length)} /></CadrePanneau>;
}
