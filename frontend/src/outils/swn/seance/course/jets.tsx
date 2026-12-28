import { RotateCcw, ShieldAlert } from 'lucide-react';

import { estBloque, general } from '../../../../../../src/outils/swn/seance/course-regles';
import { signe } from '../entites/lecture';
import { BlocTable, ClavierNombre, ToucheTable, type MarqueNombre } from '../../../table/seance/ui';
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
      {autres.length > 0 && (
        <BlocTable famille="ident" titre="Les autres" nu>
          <ol className="ts-crs-lignes">{autres.map((k) => <JetDuMj key={k} cle={k} />)}</ol>
        </BlocTable>
      )}
    </div>
  );
}

function Refaire({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  return v.jet && !c.etat.valide ? <ToucheTable forme="icone" icone={RotateCcw} nom={`Refaire le jet ${deNom(v.nom)}`} disabled={!c.libre} onClick={() => void c.jouer({ nom: 'refaire', donnees: { jet: v.jet!.nom } })} /> : null;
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
    <BlocTable famille="attr" titre={v.nom} aide={bloque ? 'Moteurs bloqués : dernier de l’étape' : `2d6${j.base === null ? '' : ` ${signe(j.base)}`}`} outils={<Refaire cle={cle} />}>
      <div className="ts-crs-colonne">
        <Effets cle={cle} />
        {v.jet ? (
          <div className="ts-crs-fait">
            <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
            <b className="ts-crs-total">{v.jet.total}</b>
            <span className="ts-crs-mots"><b>{v.choc ? 'Choc' : v.jet.seuil === null ? 'Jet fait' : 'Passe sans choc'}</b><small>{v.jet.saisi} dit{v.jet.mods !== 0 && ` ${signe(v.jet.mods)}`}{v.jet.seuil !== null && ` · choc sous ${v.jet.seuil}`}{v.choc && ` · ${v.choc.brut} aux dés, ${v.choc.net} après l’armure`}</small></span>
          </div>
        ) : !bloque && (
          <>
            <Route cle={cle} />
            <CarteTenue cle={cle} />
            <p className="ts-crs-aide">Le total dit par les joueurs{j.mods.length > 0 && <>, l’app ajoute <b>{modsDits(j.mods)}</b></>}{j.seuil !== null && <> · choc sous <b>{j.seuil}</b></>}</p>
            <div className="ts-crs-clavier">
              <ClavierNombre nom={`Total ${deNom(v.nom)}`} de={de} a={a} colonnes={6} autre={99} marques={marques} disabled={!c.libre} onChoisir={(total) => void c.jouer({ nom: 'jeter', donnees: { concurrent: cle, total } })} />
              {j.base !== null && <DeApp famille="attr" nom={`L’app lance le jet ${deNom(v.nom)}`} onLancer={() => void c.jouer({ nom: 'jeter', donnees: { concurrent: cle } })} />}
            </div>
          </>
        )}
      </div>
    </BlocTable>
  );
}

function JetDuMj({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const j = jetDeCourse(c, v);
  return (
    <li className="ts-crs-ligne ts-crs-ligne-jet">
      <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
      <span className="ts-crs-mots"><b>{v.nom}</b><small>{estBloque(v) ? 'Moteurs bloqués' : [`2d6${j.base === null ? '' : ` ${signe(j.base)}`}`, modsDits(j.mods), j.route].filter(Boolean).join(' · ')}</small></span>
      {v.choc && <span className="ts-crs-choc"><ShieldAlert size={18} strokeWidth={1.75} aria-hidden="true" />Choc, −{c.etat.coups[v.choc.coup]?.perdu ?? v.choc.net} PV</span>}
      <b className="ts-crs-total">{v.jet?.total ?? '…'}</b>
      <Refaire cle={cle} />
    </li>
  );
}
