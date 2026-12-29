import '@fontsource/orbitron/700.css';
import '../ui/palette.css';
import './joueurs.css';

import { Component, Suspense, lazy, useMemo, type ComponentType, type CSSProperties, type LazyExoticComponent, type ReactNode } from 'react';

import type { CalqueRendu, GenreCalque, VueRendue, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { ecransDuModule, type EcransModule, type PropsVueJoueurs } from '../modules';
import { CadreArtefact, ENTREE_PAR_DEFAUT } from './artefact';
import { Alerte, Annonces, CompteurSeul, Jauges, Releves, Suivis, enBriques, type CalquePose } from './calques';
import { Attente, Ciel } from './ciel';
import { corpsDuTexte } from './mesures';
import { Passage } from './passage';

/** What the drawing of the players' screen receives: the view BUILT for them, and how to find its pictures. Nothing else, on purpose. */
export interface PropsVueTable {
  vue: VueTable;
  /** `adresseMedia` of the access of the players, `adresseMediaVue` of the one of the GM. */
  adresseMedia(jeton: string): string;
  adresseArtefact(cle: string, chemin: string): string;
  /** The page a display opens, by its key. The players' view does not carry it: absent, `index.html`. */
  entree?(artefact: string): string | undefined;
  /** What draws the data of a module; the registry of the page by default (a test hands its own). */
  ecrans?(module: string): EcransModule | undefined;
}

type Dessin = LazyExoticComponent<ComponentType<PropsVueJoueurs>>;
const dessins = new WeakMap<NonNullable<EcransModule['vueJoueurs']>, Dessin>();
/** The drawing of a module, loaded once whatever the number of screens. */
function dessinDe(charger: NonNullable<EcransModule['vueJoueurs']>): Dessin {
  let dessin = dessins.get(charger);
  if (!dessin) dessins.set(charger, (dessin = lazy(charger)));
  return dessin;
}

/** What fails to draw draws nothing: the rest of the screen stays. New data try again. */
class SansCasse extends Component<{ donnees: unknown; children: ReactNode }, { casse: boolean; donnees: unknown }> {
  state = { casse: false, donnees: this.props.donnees };
  static getDerivedStateFromError() { return { casse: true }; }
  static getDerivedStateFromProps(p: { donnees: unknown }, e: { donnees: unknown }) { return p.donnees === e.donnees ? null : { casse: false, donnees: p.donnees }; }
  render() { return this.state.casse ? null : this.props.children; }
}

/** The layers of one genre, in the order the view gives them, without those that step back for now (`efface`). */
export const calquesDe = <G extends GenreCalque>(vue: VueTable, genre: G): CalquePose<G>[] =>
  Object.entries(vue.calques).flatMap(([cle, calque]) => (calque.genre === genre && !vue.efface.includes(cle) ? [{ cle, calque: calque as Extract<CalqueRendu, { genre: G }> }] : []));

/** What makes a view ANOTHER view, which is laid over the old one; the same one changes in place. */
function cleDeVue(v: VueRendue): string {
  switch (v.genre) {
    case 'image': case 'portrait': return `${v.genre}:${v.media}`;
    case 'titre': return `titre:${v.texte}\n${v.sous_titre ?? ''}`;
    case 'compteur': return `compteur:${v.nom}`;
    case 'episode': return `episode:${v.module}`;
    case 'artefact': return `artefact:${v.artefact}`;
    case 'outil': return `outil:${v.module}`;
    // The view of a map is drawn by nobody yet: it waits, like nothing.
    case 'rien': return `attente${v.attente?.media ? `:${v.attente.media}` : ''}`;
    case 'carte': return 'attente';
  }
}
const clesDe = (poses: readonly { cle: string }[]): string | null => (poses.length === 0 ? null : poses.map((p) => p.cle).join('\n'));

/**
 * What the players see: THE drawing, the only one. The television, the preview of the column and the enlarged view of the GM all
 * call it with the same view, so they cannot differ. It fills the width it is given, sixteen by nine, and every size follows its height.
 *
 * It draws what the view carries and nothing more: no hit points, no maximum, no threshold, no key. A module nobody draws shows nothing.
 */
export function VueJoueurs({ vue, adresseMedia, adresseArtefact, entree, ecrans = ecransDuModule }: PropsVueTable) {
  // By view: the planes compare what they receive by identity.
  const poses = useMemo(() => {
    const compteurs = calquesDe(vue, 'compteur');
    return {
      suivis: calquesDe(vue, 'suivi'), alertes: calquesDe(vue, 'alerte'), annonces: calquesDe(vue, 'annonce'), episodes: calquesDe(vue, 'episode'),
      jauges: compteurs.filter((c) => enBriques(c.calque)), releves: compteurs.filter((c) => !enBriques(c.calque)),
    };
  }, [vue]);
  const { annuaire, calme } = vue;
  const surUnOrdre = poses.episodes.length > 0;

  const module = (cle: string, donnees: unknown, place: PropsVueJoueurs['place'], images?: PropsVueJoueurs['images']): ReactNode => {
    const charger = ecrans(cle)?.vueJoueurs;
    if (!charger || donnees === null) return null;
    const Dessin = dessinDe(charger);
    return <SansCasse donnees={donnees}><Suspense fallback={null}><Dessin place={place} donnees={donnees} annuaire={annuaire} images={images} calme={calme} adresseMedia={adresseMedia} /></Suspense></SansCasse>;
  };
  const fond = (v: VueRendue): ReactNode => {
    switch (v.genre) {
      case 'image': return <><img className="tsj-floue" src={adresseMedia(v.media)} alt="" /><img className="tsj-nette" src={adresseMedia(v.media)} alt={v.titre ?? ''} /></>;
      case 'portrait': return <div className="tsj-portrait"><img className="tsj-floue" src={adresseMedia(v.media)} alt="" /><img className="tsj-nette" src={adresseMedia(v.media)} alt="" /></div>;
      case 'titre': return <><Ciel /><div className="tsj-centre" style={{ '--tsj-corps': `${corpsDuTexte(v.texte, [[48, 13], [90, 9.6]], 7)}cqh` } as CSSProperties}><b>{v.texte}</b>{v.sous_titre !== null && <span>{v.sous_titre}</span>}</div></>;
      case 'compteur': return <><Ciel /><CompteurSeul compteur={v} annuaire={annuaire} adresseMedia={adresseMedia} /></>;
      case 'episode': return <><Ciel />{module(v.module, v.donnees, 'vue', v.images)}</>;
      case 'artefact': return <CadreArtefact nom="Écran animé" adresse={adresseArtefact(v.artefact, entree?.(v.artefact) ?? ENTREE_PAR_DEFAUT)} pour="table" reglages={v.reglages} etat={v.etat} />;
      case 'outil': return <><Ciel />{module(v.module, v.donnees, 'vue')}</>;
      case 'rien': return v.attente ? <Attente {...v.attente} adresseMedia={adresseMedia} /> : <Ciel />;
      case 'carte': return <Ciel />;
    }
  };

  const plan = { calme, duree: 300 };
  return (
    <div className={`ts-vue-joueurs ts-joueurs${calme ? ' tsj-calme' : ''}`}>
      <Passage {...plan} nom="tsj-fond" duree={1200} cle={cleDeVue(vue.vue)} valeur={vue.vue} rendre={fond} />
      <Passage {...plan} nom="tsj-plan-suivis" cle={poses.suivis.length === 0 ? null : poses.suivis.map((s) => `${s.cle}\n${s.calque.nom}`).join('\n')} valeur={poses.suivis} rendre={(p) => <Suivis poses={p} adresseMedia={adresseMedia} />} />
      <Passage {...plan} nom="tsj-alertes" cle={poses.alertes.length === 0 ? null : 'alerte'} valeur={poses.alertes} rendre={(p) => <Alerte faisceaux={p.some((a) => a.calque.clignote !== false)} />} />
      <Passage {...plan} nom="tsj-plan-releves" cle={clesDe(poses.releves)} valeur={poses.releves} rendre={(p) => <Releves poses={p} annuaire={annuaire} sousAlerte={poses.alertes.length > 0} />} />
      <Passage {...plan} nom="tsj-plan-jauges" cle={clesDe(poses.jauges)} valeur={poses.jauges} rendre={(p) => <Jauges poses={p} surUnOrdre={surUnOrdre} rouges={poses.alertes.length > 0} />} />
      <Passage {...plan} nom="tsj-plan-episodes" cle={clesDe(poses.episodes)} valeur={poses.episodes} rendre={(p) => p.map(({ cle, calque }) => <div key={cle} className="tsj-piece">{module(calque.module, calque.donnees, 'calque', calque.images)}</div>)} />
      <Passage {...plan} nom="tsj-plan-annonces" cle={poses.annonces.length === 0 ? null : poses.annonces.map((a) => a.calque.texte).join('\n')} valeur={poses.annonces} rendre={(p) => <Annonces poses={p} surUnOrdre={surUnOrdre} avecJauge={poses.jauges.some((j) => j.calque.valeur > 0)} />} />
    </div>
  );
}
