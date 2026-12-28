// What a roll or a shot of the stage still waits for: the number said at the table, or the die of the app, then who is touched. The app
// shows the figures and never says whether a shot hits.
import { useState } from 'react';

import { armesDispo, armesEnPanne } from '../../../../../../src/outils/swn/seance/course-regles';
import { signe } from '../entites/lecture';
import { ChoixCible, ClavierNombre, ToucheTable, type FamilleTable } from '../../../table/seance/ui';
import { DeApp, useCibles } from './commun';
import { useCourse } from './contexte';
import { ciblesDuTir, deNom, etendue, nomCourt, nomDe, visee, type ARegler, type GesteCourse } from './modele';

/** The numbers a formula can give, in keys; past a span of 24, the smallest ones and a box. */
function Nombres({ nom, formule, bonus = 0, famille, app, onDire, onLancer }: { nom: string; formule: string; bonus?: number; famille: FamilleTable; app?: string; onDire: (n: number) => void; onLancer?: () => void }) {
  const { libre } = useCourse();
  const [de, a] = etendue(formule, bonus) ?? [0, 20];
  return (
    <div className="ts-crs-clavier">
      <ClavierNombre nom={nom} de={de} a={Math.min(a, de + 23)} colonnes={a - de > 11 ? 5 : 4} hauteur={48} autre={200} disabled={!libre} onChoisir={onDire} />
      {onLancer && <DeApp famille={famille} nom={app ?? `L’app lance : ${nom}`} onLancer={onLancer} />}
    </div>
  );
}

export function Regler({ x }: { x: ARegler }) {
  return x.t === 'jet' ? <ReglerJet x={x} /> : <ReglerTir x={x} />;
}

function ReglerJet({ x: { nom, jet, manque } }: { x: Extract<ARegler, { t: 'jet' }> }) {
  const c = useCourse();
  const dire = (commande: string, donnees: Record<string, unknown>) => void c.jouer({ nom: commande, donnees: { jet: nom, ...donnees } });
  if (manque === 'arme') {
    const v = c.etat.v[jet.v]!;
    return <div className="ts-crs-touches" role="group" aria-label="Quelle arme repart ?">{armesEnPanne(v).map((a) => <ToucheTable key={a} disabled={!c.libre} onClick={() => dire('trancher', { res: 'fait', arme: a })}>{v.armes[a]!.nom}</ToucheTable>)}</div>;
  }
  const contre = manque === 'contre';
  const bonus = contre ? jet.bonus_contre : jet.bonus;
  const qui = nomDe(c, contre ? jet.contre! : jet.v);
  return (
    <div className="ts-crs-colonne">
      <span className="ts-crs-aide">{contre ? `${qui} répond` : 'Total dit'} : 2d6{bonus !== null && ` ${signe(bonus)}`}{!contre && jet.seuil !== null && <> · il faut <b>{jet.seuil}</b></>}</span>
      <Nombres nom={`Total ${deNom(qui)}`} formule="2d6" bonus={bonus ?? 0} famille="comp" onDire={(total) => dire(contre ? 'total_contre' : 'total', { total })} {...(bonus === null ? {} : { onLancer: () => dire('lancer', { cote: contre ? 'contre' : 'agit' }) })} />
      <div className="ts-crs-touches"><ToucheTable marge="serree" disabled={!c.libre} onClick={() => dire('trancher', { res: 'fait' })}>Réussi</ToucheTable><ToucheTable marge="serree" disabled={!c.libre} onClick={() => dire('trancher', { res: 'rate' })}>Raté</ToucheTable></div>
    </div>
  );
}

function ReglerTir({ x: { nom, tir, manque } }: { x: Extract<ARegler, { t: 'tir' }> }) {
  const c = useCourse();
  if (manque === 'total') {
    const dit = (total: number): GesteCourse => ({ nom: 'tir_total', donnees: { tir: nom, total } });
    const b = tir.bonus ?? 0;
    return (
      <div className="ts-crs-colonne">
        <span className="ts-crs-aide">Total pour toucher : 1d20{tir.bonus !== null && ` ${signe(b)}`}{tir.mods !== 0 && <>, l’app ajoute <b>{signe(tir.mods)}</b></>}</span>
        <Nombres nom="Total pour toucher" formule="1d20" bonus={b} famille="combat" app="L’app lance pour toucher" onDire={(n) => void c.jouer(dit(n))} onLancer={() => void c.lancer(b === 0 ? '1d20' : `1d20${b > 0 ? '+' : ''}${b}`, dit)} />
        <ToucheTable marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'rater', donnees: { tir: nom } })}>Raté</ToucheTable>
      </div>
    );
  }
  if (manque === 'degats') {
    const dit = (total: number): GesteCourse => ({ nom: 'tir_degats', donnees: { tir: nom, total } });
    return (
      <div className="ts-crs-colonne">
        <span className="ts-crs-aide">Total pour toucher : <b>{tir.total}</b>. Dégâts : {tir.degats}</span>
        <Nombres nom="Dégâts" formule={tir.degats} famille="combat" app="L’app lance les dégâts" onDire={(n) => void c.jouer(dit(n))} onLancer={() => void c.lancer(tir.degats, dit)} />
        <ToucheTable marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'rater', donnees: { tir: nom } })}>Raté</ToucheTable>
      </div>
    );
  }
  return <QuiEstTouche tir={nom} />;
}

/** Who a shot is given to: the most likely one first, each with its AC. An aimed shot asks which weapon, when there are several. */
export function QuiEstTouche({ tir: nom, remplace, colonnes = 3, onFait }: { tir: string; remplace?: string; colonnes?: number; onFait?: () => void }) {
  const c = useCourse();
  const cibles = useCibles();
  const [arme, setArme] = useState<string | null>(null);
  const tir = c.etat.tirs[nom];
  if (!tir) return null;
  const premier = visee(c, tir);
  const l = ciblesDuTir(c, tir).sort((a, b) => Number(b.cle === premier) - Number(a.cle === premier));
  const jouer = (geste: GesteCourse) => { onFait?.(); void c.jouer(geste, remplace === undefined ? {} : { remplace }); };
  const toucher = (cible: string, systeme?: string) => jouer({ nom: 'toucher', donnees: { tir: nom, cible, ...(systeme === undefined ? {} : { systeme }) } });
  const choisir = (cible: string) => {
    const v = c.etat.v[cible];
    if (tir.vise && v && armesDispo(v).length > 1) return setArme(cible);
    toucher(cible);
  };
  if (arme !== null) {
    const v = c.etat.v[arme]!;
    return (
      <div className="ts-crs-colonne">
        <span className="ts-crs-aide">Quelle arme {deNom(v.nom)} ?</span>
        <div className="ts-crs-touches">{armesDispo(v).map((a) => <ToucheTable key={a} disabled={!c.libre} onClick={() => toucher(arme, a)}>{v.armes[a]!.nom}</ToucheTable>)}<ToucheTable variante="fantome" onClick={() => setArme(null)}>Une autre cible</ToucheTable></div>
      </div>
    );
  }
  return (
    <div className="ts-crs-colonne">
      <span className="ts-crs-aide">Total <b>{tir.total ?? '…'}</b> · <b>{tir.brut ?? '…'}</b> dégâts</span>
      <ChoixCible colonnes={colonnes} nom="Qui est touché" onRate={() => jouer({ nom: 'rater', donnees: { tir: nom } })} onChoisir={choisir}
        cibles={cibles(l.map((x) => x.cle), (k) => { const x = l.find((y) => y.cle === k)!; return x.ca === null ? undefined : `CA ${x.ca}${x.total !== null && x.total !== tir.total ? `, total ${x.total}` : ''}`; }, tir.traits).map((x) => ({ ...x, nom: nomCourt(x.nom), impossible: !c.libre }))} />
    </div>
  );
}
