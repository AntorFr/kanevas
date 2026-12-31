import { ChevronsUpDown, LayoutList } from 'lucide-react';
import { useState } from 'react';

import { commandeFil } from '../../../table/seance/joueurs/gestes';
import { direMiseEnPlace } from '../../../table/seance/notes/modele';
import { PastilleTable, QuestionTable, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { useCourse, type CourseOuverte } from './contexte';
import { surCourse } from './gestes';
import { phases, principal, rappels, type PhaseMontree } from './modele';

/** The scene the next stage launches, unless it is already in play, and the picture it would show when that one is kept as a surprise. */
function sceneSuivante(c: CourseOuverte): { scene: string; surprise: string | null } | null {
  const { monde: { preparation, fil } } = c;
  const cle = c.d?.etapes[c.etat.etape]?.scene;
  const scene = cle === undefined || cle === fil.scene ? undefined : preparation.scenes.find((s) => s.cle === cle);
  return scene ? { scene: scene.cle, surprise: direMiseEnPlace(preparation, fil, scene).surprise?.titre ?? null } : null;
}

/** The one plain key of the screen, or what the table owes before going on. */
function Principale() {
  const c = useCourse();
  const [demande, setDemande] = useState<{ scene: string; titre: string } | null>(null);
  const p = c.fini ? null : principal(c);
  if (c.fini) return <span className="ts-crs-attend">Course finie</span>;
  if (!p) return null;
  if (p.t === 'attend') return <span className="ts-crs-attend" role="status">{p.texte}</span>;
  // The module launches the scene of the stage unless it is already in play: launched first without its picture, it stays so.
  const sansImage = (scene: string) => void c.journal.tenue.jouer([commandeFil('lancer', { scene, mise_en_place: 'sans_ecran' }), surCourse(c.cle, p.geste!)]);
  const jouer = () => {
    const suite = p.quoi === 'partir' ? sceneSuivante(c) : null;
    if (suite?.surprise) return setDemande({ scene: suite.scene, titre: suite.surprise });
    // The players are looking at the race: they go on looking at it, the picture of the scene does not take its place.
    if (suite && c.montree) return sansImage(suite.scene);
    void (p.geste ? c.jouer(p.geste) : c.finir());
  };
  const partir = (ecran: boolean) => {
    const { scene } = demande!;
    setDemande(null);
    if (ecran) void c.jouer(p.geste!); else sansImage(scene);
  };
  return (
    <>
      <ToucheTable className="ts-crs-principal" variante="principal" taille="grande" precision={p.precision} disabled={!c.libre} onClick={jouer}>{p.libelle}</ToucheTable>
      {demande && (
        <QuestionTable titre="Cette étape montre une image surprise" onFermer={() => setDemande(null)}
          actions={<><ToucheTable onClick={() => partir(false)}>Partir sans l’écran</ToucheTable><ToucheTable variante="principal" onClick={() => partir(true)}>Partir et montrer</ToucheTable></>}>
          « {demande.titre} » apparaît tout de suite sur l’écran des joueurs.
        </QuestionTable>
      )}
    </>
  );
}

/** Where the race stands: the stage among the others, its title (a touch opens the stages), and what comes next. */
export function Tete({ onListe }: { onListe?: () => void }) {
  const c = useCourse();
  const { etat, d, e, memoire } = c;
  const total = d?.etapes.length ?? 0;
  const titre = e?.titre ?? d?.titre ?? 'Course';
  return (
    <header className="ts-crs-tete">
      {onListe && <ToucheTable forme="icone" variante="fantome" icone={LayoutList} nom="Toutes les courses" onClick={onListe} />}
      <div className="ts-crs-titres">
        <span className="ts-crs-rang">
          {etat.etape === 0 ? 'Avant le départ' : `Étape ${etat.etape} sur ${total}`}
          <span className="ts-crs-points" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i + 1 < etat.etape ? 'ts-crs-faite' : i + 1 === etat.etape ? 'ts-crs-ici' : undefined} />)}</span>
          {e?.drapeaux.chauffe && <PastilleTable>Tour de chauffe</PastilleTable>}
        </span>
        <h1><button type="button" disabled={!d} aria-label={`${titre} : voir les étapes`} onClick={() => memoire.tenue.changer({ panneau: { t: 'etapes', etape: Math.max(1, etat.etape) } })}><span>{titre}</span><ChevronsUpDown size={20} strokeWidth={1.75} aria-hidden="true" /></button></h1>
      </div>
      <Principale />
    </header>
  );
}

/** The moments of the stage, and the rules of this one. */
export function Moments() {
  const c = useCourse();
  if (c.etat.phase === 'preparation' || c.etat.phase === 'fin') return null;
  return (
    <div className="ts-crs-moments">
      <SegmentsTable<PhaseMontree> nom="Moment de l’étape" options={phases(c)} valeur={c.etat.phase as PhaseMontree} disabled={!c.libre} onChange={(vers) => void c.jouer({ nom: 'phase', donnees: { vers } })} />
      <p className="ts-crs-rappels">{rappels(c).map((r) => <span key={r.avant}>{r.avant} <b>{r.fort}</b>{r.apres && ` ${r.apres}`}</span>)}</p>
    </div>
  );
}
