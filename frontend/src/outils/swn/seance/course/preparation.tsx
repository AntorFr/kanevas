import { Dices, Rocket, UserPlus } from 'lucide-react';

import { bonusInitiative, egalites, etapeDe, general, pcDepart, titulaires } from '../../../../../../src/outils/swn/seance/course-regles';
import { POSTES, type Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { PortraitDe } from '../entites/commun';
import { NOMS_CLASSES, NOMS_POSTES, PJ, portraitDe, signe } from '../entites/lecture';
import { PostesInconnus } from '../entites/postes-inconnus';
import { BlocTable, CaseTable, ClavierNombre, OrdreEgalites, Reglage, ToucheTable } from '../../../table/seance/ui';
import { DeApp, ImageVaisseau, chiffresDe } from './commun';
import { useCourse, type CourseOuverte } from './contexte';
import { deNom, type GesteCourse } from './modele';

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
        {nous.length > 0 && <PostesInconnus />}
        {nous.map((k) => <Notre key={k} cle={k} />)}
        {absents.length > 0 && (
          <BlocTable famille="ident" titre="Pas encore engagés">
            <div className="ts-crs-touches">{absents.map((x) => <ToucheTable key={x.cle} icone={UserPlus} disabled={!c.libre} onClick={() => void c.jouer({ nom: 'engager', donnees: { concurrents: [x.cle] } })}>Engager {x.nom}</ToucheTable>)}</div>
          </BlocTable>
        )}
      </div>
      <div className="ts-crs-colonne">
        {autres.length > 0 && (
          <section className="ts-crs-plaque" aria-label="Les adversaires">
            <ol className="ts-crs-lignes">{autres.map((k) => <Adversaire key={k} cle={k} />)}</ol>
            <p className="ts-crs-note">L’initiative départage les égalités aux jets de course.</p>
          </section>
        )}
        {egalites(etat).map((x) => (
          <div key={x.initiative} className="ts-crs-plaque ts-crs-egalite">
            <OrdreEgalites format="vaisseaux" titre={`Égalité à ${x.initiative}, à départager`} aide="Le premier de la liste joue d’abord. Glisse pour changer l’ordre."
              lignes={x.concurrents.map((k) => ({ cle: k, nom: etat.v[k]!.nom, image: <ImageVaisseau cle={k} /> }))}
              relance={{ libelle: '1d8', onToucher: () => void c.jouer({ nom: 'departager', donnees: { initiative: x.initiative } }) }}
              onOrdre={(ordre) => void c.jouer({ nom: 'departager', donnees: { initiative: x.initiative, ordre } })} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** « CA 16 · 20 PV · Vitesse 4 ». */
const chiffresDits = (c: CourseOuverte, cle: string): string => { const { ca, vitesse } = chiffresDe(c, cle); return `CA ${ca} · ${c.etat.v[cle]!.pv} PV · Vitesse ${vitesse}`; };
const regler = (c: CourseOuverte, cle: string) => () => c.memoire.tenue.changer({ panneau: { t: 'regler', concurrent: cle } });

function Adversaire({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  return (
    <li className="ts-crs-ligne ts-crs-ligne-adversaire">
      <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
      <span className="ts-crs-mots"><b>{v.nom}</b><small>{NOMS_CLASSES[v.classe]}</small><small>{chiffresDits(c, cle)}</small></span>
      <span className="ts-crs-son-initiative">
        {v.initiative === null
          ? <DeApp nom={`Lancer l’initiative ${deNom(v.nom)}`} onLancer={() => void c.jouer({ nom: 'initiative', donnees: { concurrent: cle, lancer: true } })} />
          : <CaseTable famille="ident" seule nom={`Initiative ${deNom(v.nom)}`} valeur={v.initiative} onToucher={regler(c, cle)} geste="régler" />}
        <small aria-hidden="true">Initiative</small>
      </span>
    </li>
  );
}

/** A ship of ours: its initiative, and who holds which post, by name. Someone holds one, or several; a ship keeps everyone aboard. */
function Notre({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const { participants } = c.monde.fil;
  const nom = (k: string): string => participants[k]?.nom ?? k;
  const pris = new Set(Object.entries(c.etat.v).filter(([k]) => k !== cle).flatMap(([, x]) => Object.keys(x.equipage)));
  const gens = [...new Set([...Object.keys(v.equipage), ...Object.keys(participants).filter((k) => participants[k]!.genre === PJ && !participants[k]!.retire && !pris.has(k))])];
  const basculer = (membre: string, poste: Poste) => {
    const tenus = v.equipage[membre]?.postes ?? [];
    const un = (p: Poste | null): GesteCourse => ({ nom: 'equipage', donnees: { concurrent: cle, membre, poste: p } });
    // The module adds a post, or empties them all: leaving one is emptying, then taking the others again.
    void c.jouer(tenus.includes(poste) ? [un(null), ...tenus.filter((p) => p !== poste).map(un)] : un(poste));
  };
  const formule = `1d8 ${signe(bonusInitiative(c.l, v))}`;
  const [pilote] = titulaires(v, 'passerelle');
  const vides = POSTES.filter((p) => titulaires(v, p).length === 0);
  return (
    <section className="ts-crs-plaque ts-crs-notre" aria-label={v.nom}>
      <header>
        <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
        <div className="ts-crs-qui"><h2>{v.nom}</h2><span className="ts-petit">{NOMS_CLASSES[v.classe]} · {chiffresDits(c, cle)}</span></div>
        <ToucheTable icone={Rocket} marge="serree" nom={`Fiche : ${v.nom}`} onClick={regler(c, cle)}>Fiche</ToucheTable>
      </header>
      <div className="ts-crs-initiative">
        <span className="ts-crs-mots"><b>Initiative</b><small>{pilote === undefined ? 'Personne ne pilote' : `${nom(pilote).split(' ')[0]} lance ${formule}`}</small></span>
        <ToucheTable jet="comp" icone={Dices} marge="serree" disabled={!c.libre} nom={`L’app lance l’initiative ${deNom(v.nom)} : ${formule}`} onClick={() => void c.jouer({ nom: 'initiative', donnees: { concurrent: cle, lancer: true } })}>{formule}</ToucheTable>
        {v.initiative !== null && <Reglage famille="ident" nom={`Initiative ${deNom(v.nom)}`} valeur={v.initiative} minimum={-20} maximum={40} saisie desactive={!c.libre} onChange={(valeur) => void c.jouer({ nom: 'regler', donnees: { concurrent: cle, champ: 'initiative', valeur } })} />}
        {v.initiative === null && <ClavierNombre nom={`Dé d’initiative ${deNom(v.nom)}`} de={1} a={8} colonnes={8} hauteur={48} disabled={!c.libre} onChoisir={(de) => void c.jouer({ nom: 'initiative', donnees: { concurrent: cle, de } })} />}
      </div>
      <ul className="ts-crs-equipage" aria-label={`Postes ${deNom(v.nom)}`}>
        {gens.map((k) => (
          <li key={k}>
            <span className="ts-crs-equipier"><PortraitDe personne={{ nom: nom(k), portrait: portraitDe(c.monde, k) }} taille={36} /><span>{nom(k)}</span></span>
            {POSTES.map((p) => <ToucheTable key={p} forme="libre" className="ts-crs-poste" choisie={v.equipage[k]?.postes.includes(p) ?? false} nom={`${nom(k)} : ${NOMS_POSTES[p]}`} disabled={!c.libre} onClick={() => basculer(k, p)}>{NOMS_POSTES[p]}</ToucheTable>)}
          </li>
        ))}
      </ul>
      <p className="ts-crs-pc"><b>{pcDepart(v, etapeDe(c.d, 1))} PC</b> par étape.{vides.length > 0 && ` Personne à : ${vides.map((p) => NOMS_POSTES[p].toLowerCase()).join(', ')}.`}</p>
    </section>
  );
}
