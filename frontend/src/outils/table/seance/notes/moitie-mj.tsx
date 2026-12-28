import { Dices, Siren } from 'lucide-react';
import type { ReactNode } from 'react';

import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import type { SceneJouee } from '../donnees/port';
import { EncadreMj, MotTouchable, Reglage, SegmentsTable, ToucheTable } from '../ui';
import { Facons, ToucheCompteur } from './facons';
import { commandeFil, useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';
import { LIEU_A_PART, actionsCitees, actionsDe, direJet, elementDe, lieuxDe, nomDeCle, nomParticipant, presents, seuilsAtteints, suivisDe, versQuoi, type ElementNote, type Lieu, type Poste } from './modele';
import { PANNEAU_JET } from './panneau-jet';
import { TexteScene } from './texte';

/** A fact in a line: what it is about in bold, then what it says. */
const Fait = ({ titre, children }: { titre: string; children: ReactNode }) => <p className="ts-note-fait"><strong>{titre.replace(/[.\s]+$/, '')}.</strong> {children}</p>;
const Section = ({ titre, children }: { titre: string; children: ReactNode }) => <section className="ts-note-section"><h3 className="ts-note-titre">{titre}</h3>{children}</section>;

/** A tracker of the scene: its stage, what to do now, and what each one takes when the stage says so. */
function Suivis({ scene }: { scene: SceneJouee }) {
  const { preparation: p, fil } = useSeance();
  const { faire, ouvert } = useGestesNotes();
  return suivisDe(p, scene).filter(({ jalons }) => jalons.length > 0).map(({ suivi, jalons }) => {
    const jalon = jalons.find((j) => j.cle === fil.etat.suivis[suivi.cle]?.jalon);
    const chacun = jalon?.donnees.par_participant;
    return (
      <Section key={suivi.cle} titre={suivi.donnees.titre}>
        <SegmentsTable
          nom={suivi.donnees.titre} large disabled={!ouvert} valeur={jalon?.cle ?? ''} options={jalons.map((j) => ({ valeur: j.cle, libelle: j.donnees.nom }))}
          onChange={(cle) => void faire(`${suivi.donnees.titre} : ${jalons.find((j) => j.cle === cle)!.donnees.nom}.`, commandeFil('jalon', { suivi: suivi.cle, jalon: cle }))}
        />
        {jalon?.donnees.faire && <p className="ts-note-fait">{jalon.donnees.faire}</p>}
        {jalon && chacun && <div className="ts-note-rangee">{presents(p, fil.etat).filter((x) => Object.hasOwn(fil.etat.compteurs[elementDe(p, 'compteur', chacun.sur, jalon.cle)?.cle ?? chacun.sur]?.par ?? {}, x.cle)).map((x) => <ToucheCompteur key={x.cle} sur={chacun.sur} delta={chacun.delta} depuis={jalon.cle} participant={x} />)}</div>}
      </Section>
    );
  });
}

/** A counter to fill, roll after roll: how full it is, one notch at a time, and its roll. */
function Remplir({ element }: { element: ElementNote<'obstacle'> }) {
  const { preparation: p, fil } = useSeance();
  const { ouvrir } = useCoquille();
  const { tenue } = useMemoireNotes();
  const { faire, ouvert } = useGestesNotes();
  const { remplir } = element.donnees;
  if (!remplir) return null;
  const compteur = elementDe(p, 'compteur', remplir.sur, element.cle);
  const cle = compteur?.cle ?? remplir.sur;
  const nom = compteur?.donnees.nom ?? nomDeCle(remplir.sur);
  const valeur = fil.etat.compteurs[cle]?.valeur ?? 0;
  return (
    <div className="ts-note-remplir">
      <Reglage famille="comp" nom={nom} valeur={valeur} maximum={remplir.max} sur={remplir.max} desactive={!ouvert} onChange={(v) => void faire(`${nom} : ${v} sur ${remplir.max}.`, commandeFil('compteur', { sur: cle, delta: v - valeur }))} />
      <span>{nom}{valeur >= remplir.max && ' : c’est fait'}</span>
      {remplir.jet && <ToucheTable jet="comp" marge="serree" icone={Dices} onClick={() => { tenue.changer({ jet: { jet: remplir.jet! } }); ouvrir(PANNEAU_JET); }}>{direJet(remplir.jet)}</ToucheTable>}
    </div>
  );
}

/** Someone the players meet: what they give and how, what they know, how to play them, what leads elsewhere. */
function Hote({ element, scene }: { element: ElementNote<'hote'>; scene: SceneJouee }) {
  const { preparation: p } = useSeance();
  const { ouvrir } = useCoquille();
  const { tenue, aller } = useMemoireNotes();
  const d = element.donnees;
  const jouer: [string, string | undefined][] = [['Voix', d.interpreter?.voix], ['Manière', d.interpreter?.maniere], ['Ce qui le pousse', d.interpreter?.pousse], ['Ce qu’il tait', d.interpreter?.tait]];
  const dits = jouer.filter((x): x is [string, string] => x[1] !== undefined);
  const phrases = d.interpreter?.phrases ?? [];
  return (
    <>
      <Facons facons={d.approches ?? []} element={element.cle} scene={scene.cle} />
      {d.suspect && <Section titre="Une question louche"><div className="ts-note-rangee"><ToucheCompteur sur={d.suspect.sur} delta={d.suspect.delta} depuis={element.cle} /></div></Section>}
      {d.revele && d.revele.length > 0 && (
        <Section titre="Ce qu’il peut révéler">
          {d.revele.map((r) => (
            <div className="ts-note-revele" key={r.quoi}>
              <p className="ts-note-fait"><strong>{r.quoi}</strong> {r.comment}</p>
              {r.jet && <ToucheTable jet="comp" marge="serree" icone={Dices} onClick={() => { tenue.changer({ jet: { jet: r.jet! } }); ouvrir(PANNEAU_JET); }}>{direJet(r.jet)}</ToucheTable>}
            </div>
          ))}
        </Section>
      )}
      {d.demandes && d.demandes.length > 0 && <Section titre="Si on lui demande">{d.demandes.map((x) => <p className="ts-note-fait" key={x.question}><strong>{x.question}</strong> {x.reponse}</p>)}</Section>}
      {d.savoir && d.savoir.length > 0 && <Section titre="À savoir">{d.savoir.map((s) => <Fait key={s.titre} titre={s.titre}>{s.texte}</Fait>)}</Section>}
      {(dits.length > 0 || phrases.length > 0 || (d.jouer?.length ?? 0) > 0) && (
        <Section titre="Le jouer">
          {(d.jouer ?? []).map((t) => <p className="ts-note-fait" key={t}>{t}</p>)}
          {dits.map(([titre, t]) => <Fait key={titre} titre={titre}>{t}</Fait>)}
          {phrases.map((t) => <p className="ts-note-fait ts-note-parole" key={t}>{t}</p>)}
        </Section>
      )}
      {d.mene && d.mene.length > 0 && (
        <Section titre="Il mène à">
          {d.mene.map((m) => {
            const vers = versQuoi(p, m.vers, element.cle, scene.cle);
            return <p className="ts-note-fait" key={m.quoi}>{m.quoi} {vers && <MotTouchable vers onToucher={() => aller(vers.adresse, { retour: { consultee: tenue.lire().consultee, adresse: { scene: scene.cle, lieu: lieuDuPoste(p, scene, element.cle), poste: element.cle }, reponse: null } })}>{vers.nom}</MotTouchable>}</p>;
          })}
        </Section>
      )}
    </>
  );
}
const lieuDuPoste = (p: ReturnType<typeof useSeance>['preparation'], scene: SceneJouee, cle: string): string => lieuxDe(p, scene).find((l) => l.postes.some((x) => x.cle === cle))!.cle;

/** The half « Pour toi »: what the GM needs at this place, what must not be missed first. */
export function MoitieMj({ scene, lieu, poste, onLancer }: { scene: SceneJouee; lieu: Lieu; poste: Poste | null; onLancer: (scene: SceneJouee) => void }) {
  const { preparation: p, fil } = useSeance();
  const { ouvrir } = useCoquille();
  const { tenue } = useMemoireNotes();
  const { faireUneFois, ouvert } = useGestesNotes();
  const etat = fil.etat;
  const attentes = Object.entries(etat.jets_attente);
  const citees = actionsCitees(lieu.texte ? `${lieu.texte.lire} ${lieu.texte.reste}` : '');
  const actions = lieu.cle === LIEU_A_PART ? [] : actionsDe(p, scene).filter((a) => !citees.has(a.cle));
  const voulu = (jet: Parameters<typeof direJet>[0], attente?: string) => { tenue.changer({ jet: { jet, ...(attente === undefined ? {} : { attente }) } }); ouvrir(PANNEAU_JET); };

  return (
    <>
      {seuilsAtteints(p, etat, scene).map((s) => (
        <EncadreMj key={s.cle} icone={Siren} forte={s.fort}><strong>{s.nom} {s.valeur}</strong> : {s.texte}{s.suivant && ` À ${s.suivant.a} : ${s.suivant.texte}`}</EncadreMj>
      ))}
      {attentes.map(([cle, x]) => (
        <EncadreMj key={cle} icone={Dices} action={<ToucheTable marge="serree" disabled={!ouvert} onClick={() => voulu(x.jet, cle)}>Dire le total</ToucheTable>}>
          <strong>{nomParticipant(p, etat, x.sujet)}</strong> lance {direJet(x.jet)} à la table.
        </EncadreMj>
      ))}
      {lieu.rappels.map((r) => <Fait key={r.cle} titre={`${nomParticipant(p, etat, r.donnees.participant)} : ${r.donnees.titre}`}>{r.donnees.texte}</Fait>)}
      {poste?.genre === 'obstacle' && (
        <>
          <Remplir element={poste.element} />
          <Facons facons={poste.element.donnees.approches} element={poste.cle} scene={scene.cle} />
          <Facons facons={poste.element.donnees.ensuite ?? []} element={poste.cle} scene={scene.cle} titre="Une fois passé" />
          {(poste.element.donnees.savoir?.length ?? 0) > 0 && <Section titre="À savoir">{poste.element.donnees.savoir!.map((s) => <Fait key={s.titre} titre={s.titre}>{s.texte}</Fait>)}</Section>}
        </>
      )}
      {poste?.genre === 'hote' && <Hote element={poste.element} scene={scene} />}
      {lieu.issues.map((i) => {
        const vers = p.scenes.find((s) => s.cle === i.donnees.vers_scene);
        return (
          <article className="ts-facon" key={i.cle}>
            <div className="ts-facon-mots"><h3>{i.donnees.titre}</h3><div className="ts-facon-detail"><p>{i.donnees.texte}</p></div></div>
            {vers && <ToucheTable marge="serree" disabled={!ouvert || vers.cle === etat.scene} precision={vers.cle === etat.scene ? 'en cours' : vers.titre} onClick={() => onLancer(vers)}>Lancer</ToucheTable>}
          </article>
        );
      })}
      {lieu.texte && (lieu.texte.reste !== '' || lieu.texte.lire === '') && <TexteScene html={lieu.texte.reste} ouvert={ouvert} onJet={(jet) => voulu(jet)} onAction={(cle, libelle) => void faireUneFois(`${libelle}.`, commandeFil('agir', { action: cle }))} />}
      <Suivis scene={scene} />
      {actions.length > 0 && (
        <Section titre="Déclencher">
          <div className="ts-note-rangee">
            {actions.map((a) => <ToucheTable key={a.cle} marge="serree" disabled={!ouvert} onClick={() => void faireUneFois(`${a.donnees.libelle}.`, commandeFil('agir', { action: a.cle }))}>{a.donnees.libelle}</ToucheTable>)}
          </div>
        </Section>
      )}
    </>
  );
}
