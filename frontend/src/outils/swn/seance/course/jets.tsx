import { RotateCcw, ShieldAlert } from 'lucide-react';

import { estBloque, general } from '../../../../../../src/outils/swn/seance/course-regles';
import { signe } from '../entites/lecture';
import { ClavierNombre, ToucheTable, type MarqueNombre } from '../../../table/seance/ui';
import { CarteTenue, Effets, Route } from './actions';
import { DeApp, ImageVaisseau } from './commun';
import { useCourse } from './contexte';
import { deNom, jetDeCourse, modsDits } from './modele';

/** The race rolls: ours said at the table, one block a ship; those of the GM in a list. */
export function Jets() {
  const { etat, e } = useCourse();
  const ordre = general(etat, e);
  const autres = ordre.filter((k) => !etat.v[k]!.joueurs);
  return (
    <div className="ts-crs-colonne">
      {ordre.filter((k) => etat.v[k]!.joueurs).map((k) => <JetDeNous key={k} cle={k} />)}
      {autres.length > 0 && <ol className="ts-crs-plaque ts-crs-lignes" aria-label="Les autres">{autres.map((k) => <JetDuMj key={k} cle={k} />)}</ol>}
    </div>
  );
}

function Refaire({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  return v.jet && !c.etat.valide ? <ToucheTable forme="icone" icone={RotateCcw} nom={`Refaire le jet ${deNom(v.nom)}`} disabled={!c.libre} onClick={() => void c.jouer({ nom: 'refaire', donnees: { jet: v.jet!.nom } })} /> : null;
}

/** What the shock of its race roll took: the hit points, or the crisis that stands in their place. */
function Choc({ cle }: { cle: string }) {
  const { etat } = useCourse();
  const { choc } = etat.v[cle]!;
  if (!choc) return null;
  const coup = etat.coups[choc.coup];
  return <span className="ts-crs-choc"><ShieldAlert size={16} strokeWidth={1.75} aria-hidden="true" />Choc : {coup?.crise ? 'une crise à la place' : `−${coup?.perdu ?? choc.net} PV`}</span>;
}

/** The total a ship of ours says: the keys that hit the obstacle are red before they are touched, whatever the stage adds after. */
function JetDeNous({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const j = jetDeCourse(c, v);
  const bloque = estBloque(v);
  const base = j.base ?? 0;
  const [de, a] = [2 + base, 12 + base];
  const marques: Record<number, MarqueNombre> = {};
  if (j.seuil !== null) for (let n = de; n <= a; n += 1) if (n + j.somme < j.seuil) marques[n] = { sens: 'alerte', mot: 'choc' };
  return (
    <section className="ts-crs-plaque ts-crs-jet" aria-label={v.nom}>
      <header>
        <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
        <h2>{v.nom}</h2>
        <span className="ts-petit">{v.pv} PV</span>
        <Refaire cle={cle} />
      </header>
      <Effets cle={cle} />
      {v.jet ? (
        <div className="ts-crs-fait">
          <b className="ts-crs-total">{v.jet.total}</b>
          <span className="ts-crs-mots"><small>{v.jet.saisi} dit{v.jet.mods !== 0 && `, ${signe(v.jet.mods)} compté par l’app`}{v.jet.seuil !== null && ` · choc sous ${v.jet.seuil}`}</small><Choc cle={cle} /></span>
        </div>
      ) : bloque ? <p className="ts-crs-choc"><ShieldAlert size={18} strokeWidth={1.75} aria-hidden="true" />Moteurs bloqués : pas de jet, dernier de l’étape</p> : (
        <>
          <Route cle={cle} />
          <CarteTenue cle={cle} />
          <p className="ts-crs-aide">Total {deNom(v.nom)} : <b>2d6{j.base === null ? ' et son bonus' : ` ${signe(j.base)}`}</b>{j.mods.length > 0 && <>. L’app compte en plus <b>{modsDits(j.mods)}</b></>}</p>
          <div className="ts-crs-clavier ts-crs-douze">
            {/* A crew whose bonus is unknown may say any total: only then is there a box to type one. */}
            <ClavierNombre nom={`Total ${deNom(v.nom)}`} de={de} a={a} colonnes={11} hauteur={48} autre={j.base === null ? 99 : undefined} marques={marques} disabled={!c.libre} onChoisir={(total) => void c.jouer({ nom: 'jeter', donnees: { concurrent: cle, total } })} />
            {j.base !== null && <DeApp famille="attr" nom={`L’app lance le jet ${deNom(v.nom)}`} onLancer={() => void c.jouer({ nom: 'jeter', donnees: { concurrent: cle } })} />}
          </div>
        </>
      )}
    </section>
  );
}

function JetDuMj({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const j = jetDeCourse(c, v);
  return (
    <li className="ts-crs-ligne ts-crs-ligne-jet">
      <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
      <span className="ts-crs-mots">
        <b>{v.nom}</b>
        <small>{estBloque(v) ? 'Moteurs bloqués' : [`2d6${j.base === null ? '' : ` ${signe(j.base)}`}`, modsDits(j.mods), j.route].filter(Boolean).join(' · ')}</small>
        <Choc cle={cle} />
      </span>
      <b className="ts-crs-total">{v.jet?.total ?? '…'}</b>
      <Refaire cle={cle} />
    </li>
  );
}
