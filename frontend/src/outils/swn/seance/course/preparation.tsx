import { UserPlus } from 'lucide-react';
import { useState } from 'react';

import { bonusInitiative, egalites, general, type Concurrent } from '../../../../../../src/outils/swn/seance/course-regles';
import { POSTES, type Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { NOMS_POSTES, PJ, signe } from '../entites/lecture';
import { BlocTable, ClavierNombre, OrdreEgalites, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { DeApp, ImageVaisseau, chiffresDe } from './commun';
import { deNom } from './modele';
import { useCourse } from './contexte';
import type { GesteCourse } from './modele';

/** Before the start: who is in, who holds which post, the initiatives and those to separate. The race leaves whenever the GM says so. */
export function Preparation() {
  const c = useCourse();
  const { etat, d } = c;
  const engages = general(etat, null);
  const absents = (d?.concurrents ?? []).filter((x) => !Object.hasOwn(etat.v, x.cle));
  const nous = engages.filter((k) => etat.v[k]!.joueurs);
  const autres = engages.filter((k) => !etat.v[k]!.joueurs);
  return (
    <div className="ts-crs-preparation">
      <div className="ts-crs-colonne">
        {nous.map((k) => <Notre key={k} cle={k} />)}
        {absents.length > 0 && (
          <BlocTable famille="ident" titre="Pas encore engagés">
            <div className="ts-crs-touches">{absents.map((x) => <ToucheTable key={x.cle} icone={UserPlus} disabled={!c.libre} onClick={() => void c.jouer({ nom: 'engager', donnees: { concurrents: [x.cle] } })}>Engager {x.nom}</ToucheTable>)}</div>
          </BlocTable>
        )}
      </div>
      <div className="ts-crs-colonne">
        {egalites(etat).map((x) => (
          <OrdreEgalites key={x.initiative} format="vaisseaux" titre={`Égalité à ${x.initiative}, à départager`} aide="Relancer, ou ranger à la main"
            lignes={x.concurrents.map((k) => ({ cle: k, nom: etat.v[k]!.nom, image: <ImageVaisseau cle={k} /> }))}
            relance={{ libelle: 'Relancer', onToucher: () => void c.jouer({ nom: 'departager', donnees: { initiative: x.initiative } }) }}
            onOrdre={(ordre) => void c.jouer({ nom: 'departager', donnees: { initiative: x.initiative, ordre } })} />
        ))}
        {autres.length > 0 && (
          <BlocTable famille="ident" titre="Les adversaires" aide="Initiative" nu>
            <ol className="ts-crs-lignes">{autres.map((k) => <Adversaire key={k} cle={k} />)}</ol>
          </BlocTable>
        )}
      </div>
    </div>
  );
}

function Variantes({ cle, v }: { cle: string; v: Concurrent }) {
  const c = useCourse();
  if (v.variantes.length === 0) return null;
  // The segments hold a word: « de base » is no variant at all.
  const BASE = '';
  return <SegmentsTable large nom={`Variante ${deNom(v.nom)}`} valeur={v.variante ?? BASE} options={[{ valeur: BASE, libelle: 'De base' }, ...v.variantes.map((x) => ({ valeur: x.nom, libelle: x.nom }))]} disabled={!c.libre} onChange={(x) => void c.jouer({ nom: 'variante', donnees: { concurrent: cle, variante: x === BASE ? null : x } })} />;
}

function Adversaire({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const { ca, vitesse } = chiffresDe(c, cle);
  return (
    <li className="ts-crs-ligne ts-crs-ligne-adversaire">
      <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
      <span className="ts-crs-mots"><b>{v.nom}</b><small>{v.pv} PV · CA {ca} · Vitesse {vitesse}</small></span>
      {v.initiative === null
        ? <DeApp nom={`Lancer l’initiative ${deNom(v.nom)}`} onLancer={() => void c.jouer({ nom: 'initiative', donnees: { concurrent: cle, lancer: true } })} />
        : <Reglage nom={`Initiative ${deNom(v.nom)}`} valeur={v.initiative} minimum={-20} maximum={40} desactive={!c.libre} onChange={(valeur) => void c.jouer({ nom: 'regler', donnees: { concurrent: cle, champ: 'initiative', valeur } })} />}
      {v.variantes.length > 0 && <span className="ts-crs-toute-ligne"><Variantes cle={cle} v={v} /></span>}
    </li>
  );
}

/** A ship of ours: its initiative, and who holds which post. Someone holds one, or several; a ship keeps everyone aboard. */
function Notre({ cle }: { cle: string }) {
  const c = useCourse();
  const [refaire, setRefaire] = useState(false);
  const v = c.etat.v[cle]!;
  const { participants } = c.monde.fil;
  const pris = new Set(Object.entries(c.etat.v).filter(([k]) => k !== cle).flatMap(([, x]) => Object.keys(x.equipage)));
  const gens = [...new Set([...Object.keys(v.equipage), ...Object.keys(participants).filter((k) => participants[k]!.genre === PJ && !participants[k]!.retire && !pris.has(k))])];
  const basculer = (membre: string, poste: Poste) => {
    const tenus = v.equipage[membre]?.postes ?? [];
    const un = (p: Poste | null): GesteCourse => ({ nom: 'equipage', donnees: { concurrent: cle, membre, poste: p } });
    // The module adds a post, or empties them all: leaving one is emptying, then taking the others again.
    void c.jouer(tenus.includes(poste) ? [un(null), ...tenus.filter((p) => p !== poste).map(un)] : un(poste));
  };
  const bonus = bonusInitiative(c.l, v);
  const demande = v.initiative === null || refaire;
  return (
    <BlocTable famille="attr" titre={v.nom} aide={demande ? `Initiative : 1d8 ${signe(bonus)}` : undefined}
      outils={demande ? undefined : <span className="ts-crs-initiative"><span>Initiative <b>{v.initiative}</b></span><ToucheTable marge="serree" disabled={!c.libre} onClick={() => setRefaire(true)}>Changer</ToucheTable></span>}>
      <div className="ts-crs-colonne">
        {demande && (
          <div className="ts-crs-clavier">
            <ClavierNombre nom={`Dé d’initiative ${deNom(v.nom)}`} de={1} a={8} colonnes={8} hauteur={48} disabled={!c.libre} onChoisir={(de) => { setRefaire(false); void c.jouer({ nom: 'initiative', donnees: { concurrent: cle, de } }); }} />
            <DeApp nom={`L’app lance l’initiative ${deNom(v.nom)}`} onLancer={() => { setRefaire(false); void c.jouer({ nom: 'initiative', donnees: { concurrent: cle, lancer: true } }); }} />
          </div>
        )}
        <Variantes cle={cle} v={v} />
        {c.d?.etapes[0]?.routes && c.d.etapes[0].routes.length > 1 && <RouteDepart cle={cle} />}
        <table className="ts-crs-equipage">
          <thead><tr><th scope="col"><span className="ts-lu">Équipier</span></th>{POSTES.map((p) => <th key={p} scope="col">{NOMS_POSTES[p]}</th>)}</tr></thead>
          <tbody>
            {gens.map((k) => {
              const nom = participants[k]?.nom ?? k;
              return (
                <tr key={k}>
                  <th scope="row">{nom}</th>
                  {POSTES.map((p) => {
                    const tenu = v.equipage[k]?.postes.includes(p) ?? false;
                    return <td key={p}><ToucheTable forme="libre" className="ts-crs-poste" choisie={tenu} nom={`${nom} : ${NOMS_POSTES[p]}`} disabled={!c.libre} onClick={() => basculer(k, p)}>{tenu ? 'Oui' : '·'}</ToucheTable></td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </BlocTable>
  );
}

/** Before the start the route is the one of the first stage. */
function RouteDepart({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const routes = c.d!.etapes[0]!.routes;
  return <SegmentsTable large nom={`Route ${deNom(v.nom)} à la première étape`} options={routes.map((r) => ({ valeur: r.cle, libelle: r.nom ?? r.cle }))} valeur={v.route ?? v.conduite.route ?? routes[0]!.cle} disabled={!c.libre} onChange={(route) => void c.jouer({ nom: 'route', donnees: { concurrent: cle, route } })} />;
}
