import { EyeOff, RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { CRISES_COURSE, general, pointsDe } from '../../../../../../src/outils/swn/seance/course-regles';
import type { CHAMPS_REGLABLES } from '../../../../../../src/outils/swn/seance/course';
import { commandeFil } from '../../../table/seance/gestes';
import { signe } from '../entites/lecture';
import { useMedia } from '../entites/monde';
import { BlocTable, ChampTable, ChoixCible, ClavierNombre, PanneauTable, PastilleTable, Reglage, ToucheTable } from '../../../table/seance/ui';
import { Effets } from './actions';
import { Lecture, useCibles } from './commun';
import { useCourse } from './contexte';
import { duSocle } from './gestes';
import { imageEtape } from './lecture';
import type { PanneauCourse } from './memoire';
import { aNom, annoncesDe, carteDe, court, deNom, effets, enPts, faits, nomCourt, nomDe } from './modele';
import { QuiEstTouche } from './regler-jets';

/** The panel over the race. */
export function Panneaux() {
  const { memoire: { panneau } } = useCourse();
  if (!panneau) return null;
  switch (panneau.t) {
    case 'etapes': return <Etapes montree={panneau.etape} />;
    case 'contre': return <Contre p={panneau} />;
    case 'tir': return <Tir p={panneau} />;
    case 'regler': return <Regler cle={panneau.concurrent} />;
    case 'annoncer': return <Annoncer />;
  }
}
const useFermer = () => { const { memoire: { tenue } } = useCourse(); return () => tenue.changer({ panneau: null }); };

/** Every stage, with what is read aloud and the rules of each; one already begun can be taken from its start again. */
function Etapes({ montree }: { montree: number }) {
  const c = useCourse();
  const fermer = useFermer();
  const e = c.d?.etapes[montree - 1];
  const media = useMedia();
  const image = (x: typeof e): string | null => media(imageEtape(c.monde.preparation, x ?? null));
  const grande = image(e);
  return (
    <PanneauTable titre="Les étapes" sousTitre={c.d?.titre} largeur={940} onFermer={fermer}>
      <div className="ts-crs-etapes">
        <ol>
          {c.d?.etapes.map((x, i) => (
            <li key={x.cle}><ToucheTable forme="libre" className="ts-crs-etape" choisie={i + 1 === montree} onClick={() => c.memoire.tenue.changer({ panneau: { t: 'etapes', etape: i + 1 } })}>
              {image(x) !== null && <img src={image(x)!} alt="" />}
              <span><b>{i + 1}. {court(x)}</b>{i + 1 < c.etat.etape || (i + 1 === c.etat.etape && c.etat.valide) ? <small>courue</small> : i + 1 === c.etat.etape && <small>en cours</small>}</span>
            </ToucheTable></li>
          ))}
        </ol>
        {e && (
          <article className="ts-crs-colonne">
            {grande !== null && <img className="ts-crs-image-etape" src={grande} alt="" />}
            <h3>{e.titre}</h3>
            <Lecture>{e.lire}</Lecture>
            {e.regles && <BlocTable famille="comp" titre="Règles"><p>{e.regles}</p></BlocTable>}
            {e.infos && <BlocTable famille="ident" titre="À savoir"><p>{e.infos}</p></BlocTable>}
            {(e.obstacle || e.routes.length > 1) && (
              <BlocTable famille="objet" titre="La trajectoire" aide={e.obstacle}>
                <ul>{e.routes.map((r) => <li key={r.cle}><b>{r.nom ?? r.cle}</b> : {signe(r.bonus)} au jet{r.choc !== undefined && `, choc sous ${r.choc}`}</li>)}</ul>
              </BlocTable>
            )}
            {montree <= c.etat.etape && !c.fini && (
              <ToucheTable icone={RotateCcw} disabled={!c.libre} precision="Tout ce qui a suivi est effacé, et peut se rétablir" onClick={() => { fermer(); void c.journal.tenue.jouer([duSocle('remettre', { espaces: [`episode:${c.cle}`], repere: `etape-${montree}` })]); }}>Reprendre juste avant cette étape</ToucheTable>
            )}
          </article>
        )}
      </div>
    </PanneauTable>
  );
}

/** Written over the players' screen: what the race says by itself, in one touch, or a few words. What is laid is taken off by the same key; nothing leaves alone. */
function Annoncer() {
  const c = useCourse();
  const fermer = useFermer();
  const [texte, setTexte] = useState('');
  const posee = Object.entries(c.monde.fil.ecran.calques).flatMap(([cle, x]) => (x.genre === 'annonce' ? [{ cle, texte: x.texte }] : []))[0];
  const poser = (dit: string | null): void => {
    void c.journal.tenue.jouer([commandeFil('calque', { calque: posee?.cle ?? 'annonce', pose: dit === null ? null : { genre: 'annonce', texte: dit } })]);
  };
  const libre = c.journal.fermee === null && !c.journal.occupe;
  const propre = texte.trim();
  const pretes = annoncesDe(c);
  const toutes = posee && !pretes.includes(posee.texte) ? [posee.texte, ...pretes] : pretes;
  return (
    <PanneauTable titre="Annoncer aux joueurs" sousTitre="Reste à l’écran jusqu’à ce que tu la retires" largeur={640} onFermer={fermer}>
      <div className="ts-crs-colonne">
        <div className="ts-crs-touches">
          {toutes.map((t) => <ToucheTable key={t} variante="table" choisie={posee?.texte === t} icone={posee?.texte === t ? EyeOff : undefined} disabled={!libre} nom={posee?.texte === t ? `Retirer l’annonce : ${t}` : undefined} onClick={() => poser(posee?.texte === t ? null : t)}>{t}</ToucheTable>)}
        </div>
        <form className="ts-crs-ecrire" onSubmit={(x) => { x.preventDefault(); if (propre && libre) { poser(propre); setTexte(''); } }}>
          <ChampTable nom="Annonce" exemple="Une autre annonce" valeur={texte} maxLength={500} onChange={setTexte} />
          <ToucheTable variante="table" disabled={!libre || propre === ''} onClick={(x) => x.currentTarget.form?.requestSubmit()}>Annoncer</ToucheTable>
        </form>
      </div>
    </PanneauTable>
  );
}

function Contre({ p }: { p: Extract<PanneauCourse, { t: 'contre' }> }) {
  const c = useCourse();
  const fermer = useFermer();
  const cibles = useCibles();
  return (
    <PanneauTable titre={p.titre} sousTitre="Contre qui ?" largeur={720} onFermer={fermer}>
      <ChoixCible colonnes={5} nom="Contre qui" cibles={cibles(p.cibles, (k) => (c.etat.v[k] ? enPts(pointsDe(c.etat.v[k]!, c.e)) : undefined)).map((x) => ({ ...x, impossible: !c.libre }))}
        onChoisir={(cible) => { fermer(); void c.jouer({ ...p.geste, donnees: { ...p.geste.donnees, [p.champ]: cible } }); }} />
    </PanneauTable>
  );
}
function Tir({ p }: { p: Extract<PanneauCourse, { t: 'tir' }> }) {
  const c = useCourse();
  const fermer = useFermer();
  return <PanneauTable titre="Qui est touché ?" sousTitre={c.etat.tirs[p.tir]?.nom} largeur={720} onFermer={fermer}><QuiEstTouche tir={p.tir} remplace={p.remplace} colonnes={6} onFait={fermer} /></PanneauTable>;
}

const CHAMPS: readonly { champ: (typeof CHAMPS_REGLABLES)[number]; nom: string; min: number; max?: number }[] = [
  { champ: 'pv', nom: 'PV', min: 0 }, { champ: 'pv_max', nom: 'PV au plus', min: 1 }, { champ: 'pc', nom: 'PC', min: 0 }, { champ: 'points', nom: 'Points', min: 0 }, { champ: 'chauffe', nom: 'Points de chauffe', min: 0 },
  { champ: 'initiative', nom: 'Initiative', min: -20 }, { champ: 'ca', nom: 'CA', min: 0 }, { champ: 'armure', nom: 'Armure', min: 0 }, { champ: 'vitesse', nom: 'Vitesse', min: -10 },
  { champ: 'bonus_course', nom: 'Bonus au jet de course', min: -20 }, { champ: 'competence', nom: 'Compétence de l’équipage', min: -10 },
];

/** Everything of a ship, put right by hand, whatever the moment: nothing here is ever refused to the GM without a reason. */
function Regler({ cle }: { cle: string }) {
  const c = useCourse();
  const fermer = useFermer();
  const v = c.etat.v[cle];
  if (!v) return null;
  const carte = carteDe(c.d, v.carte);
  const enEtape = c.etat.etape > 0 && c.etat.phase !== 'fin' && !c.etat.valide;
  const autres = general(c.etat, c.e).filter((k) => k !== cle && c.etat.v[k]!.carte !== null);
  const enCours = effets(c, cle).length > 0 || faits(v, cle).length > 0 || v.manche.crise_prise;
  const donner = (plus: Record<string, unknown>) => void c.jouer({ nom: 'carte_donner', donnees: { a: cle, ...plus } });
  return (
    <PanneauTable titre={v.nom} sousTitre={v.joueurs ? 'Vaisseau des joueurs' : 'Vaisseau du MJ'} onFermer={fermer}>
      <div className="ts-crs-regler">
        <BlocTable famille="attr" titre="Chiffres">
          <ul className="ts-crs-champs">
            {CHAMPS.map(({ champ, nom, min }) => (
              <li key={champ}><span>{nom}</span><Reglage nom={`${nom} ${deNom(v.nom)}`} valeur={v[champ] ?? 0} minimum={min} maximum={champ === 'pv' ? v.pv_max : 999} saisie gris={champ === 'pv'} desactive={!c.libre} onChange={(valeur) => void c.jouer({ nom: 'regler', donnees: { concurrent: cle, champ, valeur } })} /></li>
            ))}
          </ul>
        </BlocTable>
        <div className="ts-crs-colonne">
          <BlocTable famille="combat" titre="Un coup" aide="Dégâts après l’armure"><ClavierNombre nom={`Dégâts ${aNom(v.nom)}`} de={1} a={12} colonnes={6} hauteur={48} autre={999} dit={(n) => `${n} dégâts`} disabled={!c.libre || !enEtape} onChoisir={(n) => void c.jouer({ nom: 'coup', donnees: { concurrent: cle, n } })} /></BlocTable>
          <BlocTable famille="combat" titre="Une crise">
            <div className="ts-crs-touches">
              <ToucheTable jet="combat" marge="serree" disabled={!c.libre || !enEtape} onClick={() => void c.jouer({ nom: 'crise', donnees: { concurrent: cle } })}>Au hasard</ToucheTable>
              {Object.entries(CRISES_COURSE).map(([n, x]) => <ToucheTable key={n} marge="serree" disabled={!c.libre || !enEtape} onClick={() => void c.jouer({ nom: 'crise', donnees: { concurrent: cle, crise: Number(n) } })}>{x.nom}</ToucheTable>)}
            </div>
          </BlocTable>
          {enCours && <BlocTable famille="comp" titre="En cours" aide="Toucher un effet pour le retirer">
            <div className="ts-crs-colonne">
              <Effets cle={cle} />
              <ul className="ts-crs-faits">
                {faits(v, cle).map((f) => <li key={f.cle}><span>{f.nom}{f.par !== null && `, ${c.monde.fil.participants[f.par]?.nom ?? f.par}`}</span><ToucheTable marge="serree" disabled={!c.libre} nom={`Rendre l’action : ${f.nom}`} onClick={() => void c.jouer(f.oter)}>Rendre l’action</ToucheTable></li>)}
                {v.manche.crise_prise && <li><span>Crise de l’étape acceptée</span><ToucheTable marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'oter', donnees: { concurrent: cle, quoi: 'crise_prise' } })}>La rendre</ToucheTable></li>}
              </ul>
            </div>
          </BlocTable>}
          {(c.d?.cartes.length ?? 0) > 0 && (
            <BlocTable famille="objet" titre="Sa carte" outils={carte && <PastilleTable>{carte.nom}</PastilleTable>}>
              <div className="ts-crs-touches">
                {carte
                  ? <ToucheTable marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'oter', donnees: { concurrent: cle, quoi: 'carte' } })}>La retirer</ToucheTable>
                  : <>{c.d!.cartes.map((x) => <ToucheTable key={x.cle} marge="serree" disabled={!c.libre} onClick={() => donner({ carte: x.cle })}>{x.nom}</ToucheTable>)}
                    {autres.map((k) => <ToucheTable key={k} marge="serree" disabled={!c.libre} onClick={() => donner({ de: k })}>Celle {deNom(nomDe(c, k))}</ToucheTable>)}</>}
              </div>
            </BlocTable>
          )}
        </div>
      </div>
    </PanneauTable>
  );
}
