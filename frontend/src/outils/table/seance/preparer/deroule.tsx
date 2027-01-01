import { ArrowDown, ArrowUp, BookOpen, Clapperboard, Music, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Alerte, BoiteDialogue, Bouton, BoutonIcone, Case, Champ, Chargement, Markdown, Pastille } from '../../../../ui';
import { cleDepuis, deplacer, prefixer, scenariosAPoser, scenesAPoser, type ScenarioAPoser, type SceneAPoser } from './composition';
import { titreScenario, useGeste, usePage } from './contexte';
import { useSections } from './sections';

type Saisie = React.ChangeEvent<HTMLInputElement>;
type Choix = React.ChangeEvent<HTMLSelectElement>;

/** The scenarios the session plays and the scenes it cites, in order. */
export function Deroule() {
  return (
    <>
      <Scenarios />
      <Scenes />
    </>
  );
}

// ───────────────────────────────────────────────────────────── scenarios

function Scenarios() {
  const { acces, lecture, emportee, relire } = usePage();
  const geste = useGeste();
  const [ajout, setAjout] = useState(false);
  const [prefixe, setPrefixe] = useState<ScenarioAPoser | null>(null);
  const { scenarios, seance } = lecture;
  // A scenario whose sheet is gone has no name left to be written under: any change of the list leaves it out.
  const connus = scenariosAPoser(scenarios).filter((s): s is ScenarioAPoser => s !== null);
  const poser = (liste: ScenarioAPoser[], dit: string): Promise<boolean> => geste.faire(async () => {
    await acces.poserScenarios(seance.cle, { version_lue: seance.version, scenarios: prefixer(liste) });
    await relire();
  }, dit, relire);
  const restants = lecture.aventures.filter((a) => !scenarios.some((s) => s.fiche === a.cle));

  return (
    <section className="sp-section" aria-labelledby="sp-scenarios">
      <div className="sp-section-tete">
        <h2 id="sp-scenarios">Scénarios</h2>
        {!emportee && <Bouton petit icone={Plus} ecrit onClick={() => { geste.oublier(); setAjout(true); }}>Ajouter un scénario</Bouton>}
      </div>
      {geste.erreur && !ajout && !prefixe && <Alerte>{geste.erreur}</Alerte>}
      {scenarios.length === 0 ? <p className="sp-vide">Aucun scénario. Une séance joue au moins une fiche « aventure » de l’univers : ses scènes et ses éléments en viennent.</p> : (
        <ol className="sp-liste">
          {scenarios.map((s) => {
            const rang = connus.findIndex((x) => x.fiche === s.fiche);
            const titre = titreScenario(lecture, s.fiche);
            return (
              <li key={`${s.position}-${s.fiche}`}>
                <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="sp-nom">{titre}<small>{s.fiche === null ? 'Sa fiche n’existe plus.' : s.prefixe === '' ? 'Scénario principal' : <>Ses éléments commencent par <code>{s.prefixe}.</code></>}</small></span>
                {!emportee && (
                  <span className="sp-gestes">
                    {rang > 0 && <BoutonIcone icone={Pencil} etiquette={`Changer le préfixe de « ${titre} »`} ecrit onClick={() => { geste.oublier(); setPrefixe(connus[rang]!); }} />}
                    {rang >= 0 && <BoutonIcone icone={ArrowUp} etiquette={`Monter « ${titre} »`} ecrit disabled={rang === 0 || geste.enCours} onClick={() => void poser(deplacer(connus, rang, -1), 'Scénarios réordonnés')} />}
                    {rang >= 0 && <BoutonIcone icone={ArrowDown} etiquette={`Descendre « ${titre} »`} ecrit disabled={rang === connus.length - 1 || geste.enCours} onClick={() => void poser(deplacer(connus, rang, 1), 'Scénarios réordonnés')} />}
                    <BoutonIcone icone={Trash2} etiquette={`Retirer « ${titre} » de la séance`} ecrit disabled={geste.enCours} onClick={() => void poser(connus.filter((_, i) => i !== rang), `« ${titre} » retiré de la séance`)} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {ajout && <AjoutScenario restants={restants} enCours={geste.enCours} erreur={geste.erreur} onFermer={() => setAjout(false)}
        onAjouter={(fiche) => void poser([...connus, { fiche }], 'Scénario ajouté').then((ok) => { if (ok) setAjout(false); })} />}
      {prefixe && <ChangementPrefixe scenario={prefixe} titre={titreScenario(lecture, prefixe.fiche)} enCours={geste.enCours} erreur={geste.erreur} onFermer={() => setPrefixe(null)}
        onChanger={(p) => void poser(connus.map((s) => (s.fiche === prefixe.fiche ? { ...s, prefixe: p } : s)), 'Préfixe changé').then((ok) => { if (ok) setPrefixe(null); })} />}
    </section>
  );
}

function AjoutScenario({ restants, enCours, erreur, onAjouter, onFermer }: { restants: { cle: string; titre: string }[]; enCours: boolean; erreur: string | null; onAjouter: (fiche: string) => void; onFermer: () => void }) {
  const [fiche, setFiche] = useState(restants[0]?.cle ?? '');
  return (
    <BoiteDialogue variante="principale" icone={BookOpen} formulaire focusChamp titre="Ajouter un scénario" texte={restants.length === 0 ? 'Toutes les fiches « aventure » de l’univers sont déjà dans la séance, ou il n’y en a aucune.' : 'Une fiche « aventure » de l’univers.'}
      action={restants.length === 0 ? undefined : 'Ajouter le scénario'} enCours={enCours} onConfirmer={() => onAjouter(fiche)} onFermer={onFermer}>
      {restants.length > 0 && <Champ etiquette="Scénario" liste value={fiche} onChange={(e: Choix) => setFiche(e.target.value)}>{restants.map((a) => <option key={a.cle} value={a.cle}>{a.titre}</option>)}</Champ>}
      {erreur && <Alerte>{erreur}</Alerte>}
    </BoiteDialogue>
  );
}

function ChangementPrefixe({ scenario, titre, enCours, erreur, onChanger, onFermer }: { scenario: ScenarioAPoser; titre: string; enCours: boolean; erreur: string | null; onChanger: (prefixe: string) => void; onFermer: () => void }) {
  const [prefixe, setPrefixe] = useState(scenario.prefixe ?? '');
  const bon = /^[a-z][a-z0-9-]{0,23}$/.test(prefixe);
  return (
    <BoiteDialogue variante="principale" icone={Pencil} formulaire focusChamp titre={`Préfixe de « ${titre} »`} texte="Il distingue les éléments de ce scénario de ceux du scénario principal, dans cette séance seulement."
      action="Changer le préfixe" enCours={enCours} desactive={!bon} onConfirmer={() => onChanger(prefixe)} onFermer={onFermer}>
      <Champ etiquette="Préfixe" value={prefixe} maxLength={24} erreur={prefixe !== '' && !bon ? 'une lettre, puis lettres minuscules, chiffres et tirets' : undefined} onChange={(e: Saisie) => setPrefixe(e.target.value)} />
      {erreur && <Alerte>{erreur}</Alerte>}
    </BoiteDialogue>
  );
}

// ───────────────────────────────────────────────────────────── scenes

function Scenes() {
  const { acces, lecture, emportee, relire, aller } = usePage();
  const geste = useGeste();
  const [ajout, setAjout] = useState(false);
  const [modifiee, setModifiee] = useState<string | null>(null);
  const { scenarios, seance, preparation: { scenes, elements } } = lecture;
  const aPoser = scenesAPoser(scenes, scenarios);
  const poser = (liste: SceneAPoser[], dit: string): Promise<boolean> => geste.faire(async () => {
    await acces.poserScenes(seance.cle, { version_lue: seance.version, scenes: liste });
    await relire();
  }, dit, relire);

  return (
    <section className="sp-section" aria-labelledby="sp-scenes">
      <div className="sp-section-tete">
        <h2 id="sp-scenes">Scènes</h2>
        {!emportee && <Bouton petit icone={Plus} ecrit onClick={() => { geste.oublier(); setAjout(true); }}>Ajouter des scènes</Bouton>}
      </div>
      {geste.erreur && !ajout && modifiee === null && <Alerte>{geste.erreur}</Alerte>}
      {scenes.length === 0 ? <p className="sp-vide">Aucune scène. Chacune est une section d’un scénario de la séance : son texte, ses sons et ses images suivent.</p> : (
        <ol className="sp-liste sp-scenes">
          {scenes.map((s, i) => {
            const source = aPoser[i]!;
            const scenario = source.fiche === undefined ? null : titreScenario(lecture, source.fiche);
            const siens = s.section === null ? 0 : elements.filter((e) => e.section === s.section).length;
            return (
              <li key={s.cle}>
                <span className="sp-rang" aria-hidden="true">{i + 1}</span>
                <div className="sp-scene">
                  <span className="sp-nom">{s.titre}<small>{scenario ?? (s.section === null ? 'Sans texte préparé' : 'Son texte n’existe plus dans le scénario')}</small></span>
                  <span className="sp-comptes">
                    {s.section !== null && <button type="button" className="lien-action" onClick={() => aller({ onglet: 'elements' })}>{siens === 0 ? 'Aucun élément' : siens === 1 ? '1 élément' : `${siens} éléments`}</button>}
                    {s.sons.length > 0 && <Pastille sens="neutre" icone={Music}>{s.sons.length === 1 ? '1 son' : `${s.sons.length} sons`}</Pastille>}
                    {s.fichiers.length > 0 && <Pastille sens="neutre" icone={Paperclip}>{s.fichiers.length === 1 ? '1 image' : `${s.fichiers.length} images`}</Pastille>}
                  </span>
                  {s.html !== '' && (
                    <details className="sp-texte">
                      <summary>Lire la scène</summary>
                      <Markdown html={s.html} label={`Texte de « ${s.titre} »`} />
                      {s.sons.length > 0 && <p className="sp-medias"><b>Sons</b> {s.sons.map((x) => x.nom ?? x.cle).join(', ')}</p>}
                      {s.fichiers.length > 0 && <p className="sp-medias"><b>Images</b> {s.fichiers.map((x) => x.nom).join(', ')}</p>}
                    </details>
                  )}
                </div>
                {!emportee && (
                  <span className="sp-gestes">
                    <BoutonIcone icone={Pencil} etiquette={`Modifier la scène « ${s.titre} »`} ecrit onClick={() => { geste.oublier(); setModifiee(s.cle); }} />
                    <BoutonIcone icone={ArrowUp} etiquette={`Monter la scène « ${s.titre} »`} ecrit disabled={i === 0 || geste.enCours} onClick={() => void poser(deplacer(aPoser, i, -1), 'Scènes réordonnées')} />
                    <BoutonIcone icone={ArrowDown} etiquette={`Descendre la scène « ${s.titre} »`} ecrit disabled={i === scenes.length - 1 || geste.enCours} onClick={() => void poser(deplacer(aPoser, i, 1), 'Scènes réordonnées')} />
                    <BoutonIcone icone={Trash2} etiquette={`Retirer la scène « ${s.titre} » de la séance`} ecrit disabled={geste.enCours} onClick={() => void poser(aPoser.filter((_, j) => j !== i), `Scène « ${s.titre} » retirée`)} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {ajout && <AjoutScenes enCours={geste.enCours} erreur={geste.erreur} onFermer={() => setAjout(false)}
        onAjouter={(neuves) => void poser([...aPoser, ...neuves], neuves.length === 1 ? 'Scène ajoutée' : `${neuves.length} scènes ajoutées`).then((ok) => { if (ok) setAjout(false); })} />}
      {modifiee !== null && <ModificationScene scene={aPoser.find((s) => s.cle === modifiee)!} enCours={geste.enCours} erreur={geste.erreur} onFermer={() => setModifiee(null)}
        onModifier={(suite) => void poser(aPoser.map((s) => (s.cle === modifiee ? suite : s)), 'Scène modifiée').then((ok) => { if (ok) setModifiee(null); })} />}
    </section>
  );
}

const SANS_TEXTE = '';

function ChoixScenario({ value, onChange }: { value: string; onChange: (fiche: string) => void }) {
  const { lecture } = usePage();
  return (
    <Champ etiquette="Vient de" liste value={value} onChange={(e: Choix) => onChange(e.target.value)}>
      {lecture.scenarios.flatMap((s) => (s.fiche === null ? [] : [<option key={s.fiche} value={s.fiche}>{titreScenario(lecture, s.fiche)}</option>]))}
      <option value={SANS_TEXTE}>Aucun texte préparé</option>
    </Champ>
  );
}

function AjoutScenes({ enCours, erreur, onAjouter, onFermer }: { enCours: boolean; erreur: string | null; onAjouter: (scenes: SceneAPoser[]) => void; onFermer: () => void }) {
  const { lecture } = usePage();
  const [fiche, setFiche] = useState(lecture.scenarios.find((s) => s.fiche !== null)?.fiche ?? SANS_TEXTE);
  const [choisies, setChoisies] = useState<string[]>([]);
  const [titre, setTitre] = useState('');
  const { sections, erreur: echec } = useSections(fiche);
  const prefixe = lecture.scenarios.find((s) => s.fiche === fiche)?.prefixe ?? '';
  const citees = new Set(lecture.preparation.scenes.flatMap((s) => (s.section === null || (s as { fiche?: string | null }).fiche === null ? [] : [s.section])));
  const deja = (cle: string): boolean => citees.has(prefixe === '' ? cle : `${prefixe}.${cle}`);

  function ajouter(): void {
    const prises = new Set(lecture.preparation.scenes.map((s) => s.cle));
    const neuve = (t: string): string => { const cle = cleDepuis(t, prises) || cleDepuis('scene', prises); prises.add(cle); return cle; };
    if (fiche === SANS_TEXTE) return onAjouter([{ cle: neuve(titre), titre: titre.trim() }]);
    onAjouter((sections ?? []).filter((s) => choisies.includes(s.cle)).map((s) => ({ cle: neuve(s.titre), titre: s.titre, fiche, section: s.cle })));
  }
  return (
    <BoiteDialogue variante="principale" icone={Clapperboard} formulaire focusChamp actionsFixes titre="Ajouter des scènes" texte="Chaque section choisie devient une scène, dans l’ordre du scénario."
      action="Ajouter" enCours={enCours} desactive={fiche === SANS_TEXTE ? titre.trim() === '' : choisies.length === 0} onConfirmer={ajouter} onFermer={onFermer}>
      <ChoixScenario value={fiche} onChange={(f) => { setFiche(f); setChoisies([]); }} />
      {fiche === SANS_TEXTE ? <Champ etiquette="Titre de la scène" value={titre} maxLength={200} onChange={(e: Saisie) => setTitre(e.target.value)} />
        : sections === null ? <Chargement texte="Lecture des sections…" />
          : (
            <div className="sp-cases" role="group" aria-label="Sections du scénario">
              {sections.map((s) => (
                <Case key={s.cle} etiquette={s.titre} detail={deja(s.cle) ? 'déjà dans la séance' : undefined} checked={choisies.includes(s.cle)}
                  onChange={(e) => setChoisies((c) => (e.target.checked ? [...c, s.cle] : c.filter((x) => x !== s.cle)))} />
              ))}
              {sections.length === 0 && !echec && <p className="sp-vide">Cette fiche n’a aucune section.</p>}
            </div>
          )}
      {(erreur ?? echec) && <Alerte>{erreur ?? echec}</Alerte>}
    </BoiteDialogue>
  );
}

function ModificationScene({ scene, enCours, erreur, onModifier, onFermer }: { scene: SceneAPoser; enCours: boolean; erreur: string | null; onModifier: (scene: SceneAPoser) => void; onFermer: () => void }) {
  const [titre, setTitre] = useState(scene.titre);
  const [fiche, setFiche] = useState(scene.fiche ?? SANS_TEXTE);
  const [section, setSection] = useState(scene.section ?? '');
  const { sections, erreur: echec } = useSections(fiche);
  const choix = sections ?? [];
  const choisie = choix.some((s) => s.cle === section) ? section : choix[0]?.cle ?? '';
  return (
    <BoiteDialogue variante="principale" icone={Pencil} formulaire focusChamp titre="Modifier la scène" texte="Sa clé ne change pas : le jeu la retrouve."
      action="Enregistrer" enCours={enCours} desactive={titre.trim() === '' || (fiche !== SANS_TEXTE && choisie === '')} onFermer={onFermer}
      onConfirmer={() => onModifier({ cle: scene.cle, titre: titre.trim(), ...(fiche === SANS_TEXTE ? {} : { fiche, section: choisie }) })}>
      <Champ etiquette="Titre" value={titre} maxLength={200} onChange={(e: Saisie) => setTitre(e.target.value)} />
      <ChoixScenario value={fiche} onChange={setFiche} />
      {fiche !== SANS_TEXTE && (sections === null ? <Chargement texte="Lecture des sections…" />
        : <Champ etiquette="Section" liste value={choisie} onChange={(e: Choix) => setSection(e.target.value)}>{choix.map((s) => <option key={s.cle} value={s.cle}>{s.titre}</option>)}</Champ>)}
      {(erreur ?? echec) && <Alerte>{erreur ?? echec}</Alerte>}
    </BoiteDialogue>
  );
}
