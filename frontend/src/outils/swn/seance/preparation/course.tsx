// The form of a race (`swn/course`): its competitors, its stages and their routes, what the crates hold, the patrol, the points.
import { Plus, X } from 'lucide-react';

import { Bouton, BoutonIcone, Case, Champ } from '../../../../ui';
import { analyserDes } from '../../../../../../src/outils/swn/personnages/des';
import { EXEMPLAIRES, schemaElementCourse, verifierElementCourse, type Carte, type ConcurrentElement, type Drapeaux, type EffetCarte, type ElementCourse, type Etape, type Route } from '../../../../../../src/outils/swn/seance/elements-course';
import { titreDeFichier } from '../../../../../../src/outils/table/seance/nommer';
import type { FormulaireGenre, PropsFormulaireElement } from '../../../table/seance/modules';
import { avecChamp, fautesDe } from '../catalogues/champs';
import { ChampChoix, ChampNombre } from '../catalogues/formulaire';
import { signe } from '../catalogues/modele';
import { Ajouter, Autour, EquipageDuVaisseau, EtatCatalogues, Lignes, Partie, Replie, Traits, enNoms, useOuvertes, useVaisseauxAPrendre, type Fautes, type Texte } from './commun';
import { CataloguesLus, cleDeLigne, equipageDeSource, nomDeSource, useCatalogues } from './donnees';

/** What a shot may aim at besides a ship: no competitor bears these keys. */
const RESERVEES = /^(rocher|patrouille|chasseur-[0-9]+)$/;
const CONDUITES = [
  { cle: 'favori', nom: 'Prudent : ne force jamais devant un obstacle' }, { cle: 'champion', nom: 'Champion : tire sur celui de devant, rien ne l’aveugle' }, { cle: 'brute', nom: 'Brute : tire' },
] as const;
const EFFETS: readonly { cle: EffetCarte['t']; nom: string }[] = [
  { cle: 'jet', nom: 'Ajoute au jet de course' }, { cle: 'ca', nom: 'Ajoute à la CA' }, { cle: 'pc', nom: 'Rend des points de commandement' }, { cle: 'reparer', nom: 'Répare sans jet' },
  { cle: 'brouiller', nom: 'Retire des points de commandement à un autre' }, { cle: 'mine', nom: 'Mine : dégâts à celui de derrière' },
];
const PATROUILLES = [{ cle: 'deux', nom: 'Les deux premiers' }, { cle: 'premier', nom: 'Le premier' }] as const;
/** The flags of a stage that are only there or not. */
const CASES: readonly { nom: 'chauffe' | 'depart' | 'rocher' | 'aveugle' | 'eruption' | 'double' | 'fin'; dit: string }[] = [
  { nom: 'chauffe', dit: 'Tour de chauffe : donne l’ordre de départ' }, { nom: 'depart', dit: 'Départ arrêté' }, { nom: 'rocher', dit: 'Un rocher à abattre' }, { nom: 'aveugle', dit: 'À l’aveugle, tant que les capteurs ne sont pas lus' },
  { nom: 'eruption', dit: 'Éruption : les communications sont gênées' }, { nom: 'double', dit: 'Points doublés' }, { nom: 'fin', dit: 'L’arrivée : rien ne s’y joue' },
];
const place = (i: number): string => (i === 0 ? '1re place' : `${i + 1}e place`);

function Corps({ donnees, fautes, preparation, onChange }: PropsFormulaireElement) {
  const { lus } = useCatalogues();
  const d = donnees as ElementCourse;
  const ouvertes = useOuvertes();
  const { prises, sourceDe } = useVaisseauxAPrendre(preparation, d.concurrents.flatMap((c) => ('participant' in c.source ? [c.source.participant] : [])));
  const poser = <K extends keyof ElementCourse>(nom: K, v: ElementCourse[K] | undefined) => onChange(avecChamp(d, nom, v) as Record<string, unknown>);
  // One choice for a route that several stages have under the same key.
  const routes = [...new Map(d.etapes.flatMap((e) => e.routes.map((r) => [r.cle, { cle: r.cle, nom: r.nom ?? r.cle }] as const))).values()];
  const images = [...new Map(preparation.scenes.flatMap((s) => s.fichiers.map((f) => [f.cle, { cle: f.cle, nom: titreDeFichier(f.nom) }] as const))).values()];
  const auxJoueurs = (c: ConcurrentElement): boolean => c.a_nous ?? ('participant' in c.source || equipageDeSource(c.source, lus)?.genre === 'joueurs');

  return (
    <Autour fautes={fautes}>
      <EtatCatalogues />
      <Champ etiquette="Titre de la course" value={d.titre} maxLength={120} erreur={fautes.get('titre')} onChange={(e: Texte) => poser('titre', e.target.value)} />

      <Partie titre="Concurrents" erreur={fautes.get('concurrents')}>
        <Lignes quoi="Concurrents" lignes={d.concurrents} chemin="concurrents" fautes={fautes} ouvertes={ouvertes} nom={(c) => c.nom || 'Concurrent sans nom'} onChange={(l) => poser('concurrents', l)}
          resume={(c) => [auxJoueurs(c) ? 'aux joueurs' : 'adversaire', nomDeSource(c.source, lus, preparation).dit, ...(c.bonus_course ? [`${signe(c.bonus_course)} au jet de course`] : [])].join(' · ')}>
          {(c, i, changer) => {
            const champ = (nom: keyof ConcurrentElement, v: unknown) => changer(avecChamp(c, nom, v));
            const aNous = auxJoueurs(c);
            const ici = `concurrents.${i}`;
            return (
              <>
                <div className="cat-grille">
                  <Champ etiquette="Nom" value={c.nom} maxLength={120} erreur={fautes.get(`${ici}.nom`)} onChange={(e: Texte) => champ('nom', e.target.value)} />
                  <ChampChoix etiquette="Il est mené par" valeur={aNous ? 'oui' : 'non'} options={[{ cle: 'oui', nom: 'Les joueurs' }, { cle: 'non', nom: 'Le MJ' }]} onChange={(v) => champ('a_nous', v === 'oui')} />
                  <ChampNombre etiquette="Bonus au jet de course" indice="0" valeur={c.bonus_course} erreur={fautes.get(`${ici}.bonus_course`)} onChange={(v) => champ('bonus_course', v)} />
                  {!aNous && <ChampChoix etiquette="Sa conduite" valeur={c.profil} aucun="Ordinaire : ne tire pas" options={CONDUITES} onChange={(v) => champ('profil', v)} />}
                  {!aNous && routes.length > 0 && <ChampChoix etiquette="Prend de lui-même la route" valeur={c.route} aucun="Aucune en particulier" options={routes} onChange={(v) => champ('route', v)} />}
                  {!aNous && <ChampNombre etiquette="Niveau de ses réparations" min={0} indice="celui de l’équipage" valeur={c.reparation} erreur={fautes.get(`${ici}.reparation`)} onChange={(v) => champ('reparation', v)} />}
                  <Case etiquette="Seul à bord : une action générale prend tout son tour" checked={c.seul === true} onChange={(e: Texte) => champ('seul', e.target.checked ? true : undefined)} />
                </div>
                <EquipageDuVaisseau source={c.source} auxJoueurs={aNous} chemin={`${ici}.ajustements`} fautes={fautes} preparation={preparation} valeur={c.ajustements ?? {}} onChange={(a) => champ('ajustements', Object.keys(a).length === 0 ? undefined : a)} />
              </>
            );
          }}
        </Lignes>
        {d.concurrents.length < 10 && (
          <Ajouter libelle="Ajouter un concurrent" cherche="Chercher un vaisseau" vide="Aucun vaisseau : attendez-en un dans l’onglet « Participants », ou créez sa fiche de combat dans « Règles de séance »." prises={prises}
            onPrendre={(id) => {
              const { source, nom } = sourceDe(id);
              const c: ConcurrentElement = { cle: cleDeLigne(nom, d.concurrents, 'concurrent', RESERVEES), nom, source, ...('participant' in source ? { a_nous: true } : {}) };
              poser('concurrents', [...d.concurrents, c]);
              ouvertes.ouvrir(c.cle);
            }} />
        )}
      </Partie>

      <Partie titre="Étapes" aide="Dans l’ordre où elles se courent." erreur={fautes.get('etapes')}>
        <Lignes quoi="Étapes" lignes={d.etapes} chemin="etapes" fautes={fautes} ouvertes={prefixees(ouvertes, 'etape')} nom={(e, i) => `${i + 1}. ${e.titre || 'Étape sans titre'}`} onChange={(l) => poser('etapes', l)}
          resume={(e) => (e.drapeaux?.fin ? 'l’arrivée' : `${e.routes.length} ${e.routes.length > 1 ? 'routes' : 'route'}${e.obstacle ? ` · ${e.obstacle}` : ''}`)}>
          {(e, i, changer) => <UneEtape etape={e} chemin={`etapes.${i}`} fautes={fautes} patrouille={d.patrouille !== undefined} cartes={d.cartes.length > 0} scenes={preparation.scenes.map((s) => ({ cle: s.cle, nom: s.titre }))} images={images} onChange={changer} />}
        </Lignes>
        <Bouton petit icone={Plus} onClick={() => {
          const cle = cleDeLigne('', d.etapes, 'etape');
          poser('etapes', [...d.etapes, { cle, titre: '', drapeaux: {}, routes: [{ cle: 'route-1', nom: 'Au large', bonus: 0 }] }]);
          ouvertes.ouvrir(`etape/${cle}`);
        }}>Ajouter une étape</Bouton>
      </Partie>

      <Partie titre="Cartes des caisses" aide="Ce qu’on pioche en ramassant une caisse. Sans carte, aucune étape n’a de caisses." erreur={fautes.get('cartes')}>
        <Lignes quoi="Cartes" lignes={d.cartes} chemin="cartes" fautes={fautes} ouvertes={prefixees(ouvertes, 'carte')} nom={(c) => c.nom || 'Carte sans nom'} onChange={(l) => poser('cartes', l)}
          resume={(c) => `${EFFETS.find((x) => x.cle === c.effet.t)!.nom} · ${c.exemplaires ?? EXEMPLAIRES} exemplaires`}>
          {(c, i, changer) => <UneCarte carte={c} chemin={`cartes.${i}`} fautes={fautes} onChange={changer} />}
        </Lignes>
        <Bouton petit icone={Plus} onClick={() => {
          const cle = cleDeLigne('', d.cartes, 'carte');
          poser('cartes', [...d.cartes, { cle, nom: '', texte: '', effet: { t: 'jet', n: 1 } }]);
          ouvertes.ouvrir(`carte/${cle}`);
        }}>Ajouter une carte</Bouton>
      </Partie>

      <Partie titre="Patrouille">
        <Case etiquette="Des chasseurs poursuivent les premiers à certaines étapes" checked={d.patrouille !== undefined}
          onChange={(e: Texte) => poser('patrouille', e.target.checked ? { nom: 'Patrouille', ca: 14, toucher: 2, arme: { nom: 'Canon', degats: '1d6' } } : undefined)} />
        {d.patrouille && <LaPatrouille p={d.patrouille} fautes={fautes} onChange={(p) => poser('patrouille', p)} />}
      </Partie>

      <Partie titre="Points" aide="Une place au-delà ne rapporte rien." erreur={fautes.get('bareme')}>
        <ol className="spf-bareme">
          {d.bareme.map((n, i) => (
            <li key={i}>
              <ChampNombre etiquette={place(i)} min={0} valeur={n} erreur={fautes.get(`bareme.${i}`)} onChange={(v) => poser('bareme', d.bareme.map((x, j) => (j === i ? (v as number) : x)))} />
              {d.bareme.length > 1 && i === d.bareme.length - 1 && <BoutonIcone icone={X} etiquette={`Retirer la ${place(i)}`} onClick={() => poser('bareme', d.bareme.slice(0, -1))} />}
            </li>
          ))}
        </ol>
        <Bouton petit variante="fantome" icone={Plus} onClick={() => poser('bareme', [...d.bareme, 0])}>Ajouter une place</Bouton>
        <div className="cat-grille">
          <ChampNombre etiquette="Un vaisseau à 0 PV perd (points)" min={0} valeur={d.zero_pv.points} erreur={fautes.get('zero_pv.points')} onChange={(v) => poser('zero_pv', { ...d.zero_pv, points: v as number })} />
          <ChampNombre etiquette="… et repart avec (PV)" min={1} valeur={d.zero_pv.pv} erreur={fautes.get('zero_pv.pv')} onChange={(v) => poser('zero_pv', { ...d.zero_pv, pv: v as number })} />
        </div>
      </Partie>
    </Autour>
  );
}
/** A stage, a card, a competitor may bear the same key: each kind opens its own. */
const prefixees = (o: ReturnType<typeof useOuvertes>, x: string): ReturnType<typeof useOuvertes> => ({ est: (c) => o.est(`${x}/${c}`), ouvrir: (c) => o.ouvrir(`${x}/${c}`), basculer: (c) => o.basculer(`${x}/${c}`) });

function UneEtape({ etape: e, chemin, fautes, patrouille, cartes, scenes, images, onChange }: {
  etape: Etape; chemin: string; fautes: Fautes; patrouille: boolean; cartes: boolean; scenes: { cle: string; nom: string }[]; images: { cle: string; nom: string }[]; onChange: (e: Etape) => void;
}) {
  const champ = (nom: keyof Etape, v: unknown) => onChange(avecChamp(e, nom, v));
  const texte = (nom: keyof Etape) => (x: Texte) => champ(nom, x.target.value === '' ? undefined : x.target.value);
  const f = e.drapeaux ?? {};
  const drapeau = (nom: keyof Drapeaux, v: unknown) => champ('drapeaux', avecChamp(f, nom, v));
  const poserRoutes = (l: Route[]) => champ('routes', l);
  return (
    <>
      <div className="cat-grille">
        <Champ etiquette="Titre" value={e.titre} maxLength={120} erreur={fautes.get(`${chemin}.titre`)} onChange={(x: Texte) => champ('titre', x.target.value)} />
        <Champ etiquette="Titre court, pour la frise" value={e.court ?? ''} maxLength={120} onChange={texte('court')} />
        <ChampChoix etiquette="Lance la scène" valeur={e.scene} aucun="Garde la scène en cours" options={scenes} onChange={(v) => champ('scene', v)} />
        <ChampChoix etiquette="Image derrière le classement" valeur={e.image} aucun="Celle de la scène" options={images} onChange={(v) => champ('image', v)} />
        <Champ etiquette="Obstacle" placeholder="aucun" value={e.obstacle ?? ''} maxLength={120} onChange={texte('obstacle')} />
      </div>
      <Champ etiquette="À lire aux joueurs" zone rows={3} maxLength={8000} value={e.lire ?? ''} onChange={texte('lire')} />
      {!f.fin && (
        <div className="cat-cadre" role="group" aria-label="Routes">
          <p className="cat-cadre-titre">Routes</p>
          {e.routes.map((r, i) => {
            const poser = (nom: keyof Route, v: unknown) => poserRoutes(e.routes.map((x, j) => (j === i ? avecChamp(x, nom, v) : x)));
            return (
              <div className="spf-route" key={r.cle}>
                <Champ etiquette="Nom" value={r.nom ?? ''} maxLength={120} placeholder={`Route ${i + 1}`} onChange={(x: Texte) => poser('nom', x.target.value === '' ? undefined : x.target.value)} />
                <ChampNombre etiquette="Ajoute au jet" valeur={r.bonus} erreur={fautes.get(`${chemin}.routes.${i}.bonus`)} onChange={(v) => poser('bonus', v)} />
                <ChampNombre etiquette="Choc sous le total de" min={1} indice="sans risque" valeur={r.choc} erreur={fautes.get(`${chemin}.routes.${i}.choc`)} onChange={(v) => poser('choc', v)} />
                <BoutonIcone icone={X} etiquette={`Retirer la route « ${r.nom ?? i + 1} »`} onClick={() => poserRoutes(e.routes.filter((_, j) => j !== i))} />
              </div>
            );
          })}
          {fautes.get(`${chemin}.routes`) && <p className="cat-faute" role="alert">Erreur : {fautes.get(`${chemin}.routes`)}</p>}
          {e.routes.length < 8 && <Bouton petit variante="fantome" icone={Plus} onClick={() => poserRoutes([...e.routes, { cle: cleDeLigne('', e.routes, 'route'), bonus: 0 }])}>Ajouter une route</Bouton>}
        </div>
      )}
      <Replie titre="Ce que cette étape a de particulier" ouvert={Object.keys(f).length > 0}>
        <div className="spf-cases">{CASES.map((c) => <Case key={c.nom} etiquette={c.dit} checked={f[c.nom] === true} onChange={(x: Texte) => drapeau(c.nom, x.target.checked ? true : undefined)} />)}</div>
        <div className="cat-grille">
          {(cartes || f.caisses !== undefined) && <ChampNombre etiquette="Caisses à ramasser" min={1} max={12} indice="aucune" valeur={f.caisses} erreur={fautes.get(`${chemin}.drapeaux.caisses`)} onChange={(v) => drapeau('caisses', v)} />}
          <ChampNombre etiquette="Ajoute à tous les tirs" indice="0" valeur={f.tirs} erreur={fautes.get(`${chemin}.drapeaux.tirs`)} onChange={(v) => drapeau('tirs', v)} />
          {(patrouille || f.patrouille !== undefined) && <ChampChoix etiquette="La patrouille poursuit" valeur={f.patrouille} aucun="Personne" options={PATROUILLES} erreur={fautes.get(`${chemin}.drapeaux.patrouille`)} onChange={(v) => drapeau('patrouille', v)} />}
        </div>
      </Replie>
      <Replie titre="Pour le MJ : règles et notes" ouvert={e.regles !== undefined || e.infos !== undefined}>
        <Champ etiquette="Règles de l’étape" zone rows={3} maxLength={8000} value={e.regles ?? ''} onChange={texte('regles')} />
        <Champ etiquette="Notes" zone rows={3} maxLength={8000} value={e.infos ?? ''} onChange={texte('infos')} />
      </Replie>
    </>
  );
}

function UneCarte({ carte: c, chemin, fautes, onChange }: { carte: Carte; chemin: string; fautes: Fautes; onChange: (c: Carte) => void }) {
  const champ = (nom: keyof Carte, v: unknown) => onChange(avecChamp(c, nom, v));
  const { effet } = c;
  const changer = (t: EffetCarte['t']): void => champ('effet', t === 'reparer' ? { t } : t === 'mine' ? { t, degats: '1d6' } : { t, n: 'n' in effet ? effet.n : 1 });
  return (
    <>
      <div className="cat-grille">
        <Champ etiquette="Nom" value={c.nom} maxLength={120} erreur={fautes.get(`${chemin}.nom`)} onChange={(e: Texte) => champ('nom', e.target.value)} />
        <ChampChoix etiquette="Ce qu’elle fait" valeur={effet.t} options={EFFETS} onChange={(v) => { if (v !== undefined) changer(v as EffetCarte['t']); }} />
        {'n' in effet && <ChampNombre etiquette="Combien" min={1} max={12} valeur={effet.n} erreur={fautes.get(`${chemin}.effet.n`)} onChange={(v) => champ('effet', { ...effet, n: v })} />}
        {effet.t === 'mine' && <Champ etiquette="Dégâts" placeholder="2d6" value={effet.degats} maxLength={12} erreur={fautes.get(`${chemin}.effet.degats`)} onChange={(e: Texte) => champ('effet', { t: 'mine', degats: e.target.value.trim() })} />}
        <ChampNombre etiquette="Exemplaires dans la pioche" min={1} max={20} indice={String(EXEMPLAIRES)} valeur={c.exemplaires} erreur={fautes.get(`${chemin}.exemplaires`)} onChange={(v) => champ('exemplaires', v)} />
      </div>
      <Champ etiquette="Texte de la carte" zone rows={2} maxLength={8000} value={c.texte} erreur={fautes.get(`${chemin}.texte`)} onChange={(e: Texte) => champ('texte', e.target.value)} />
    </>
  );
}

function LaPatrouille({ p, fautes, onChange }: { p: NonNullable<ElementCourse['patrouille']>; fautes: Fautes; onChange: (p: NonNullable<ElementCourse['patrouille']>) => void }) {
  const champ = (nom: keyof typeof p, v: unknown) => onChange(avecChamp(p, nom, v));
  const arme = (nom: keyof typeof p.arme, v: unknown) => champ('arme', avecChamp(p.arme, nom, v));
  return (
    <div className="cat-grille">
      <Champ etiquette="Nom" value={p.nom} maxLength={120} erreur={fautes.get('patrouille.nom')} onChange={(e: Texte) => champ('nom', e.target.value)} />
      <ChampNombre etiquette="CA" valeur={p.ca} erreur={fautes.get('patrouille.ca')} onChange={(v) => champ('ca', v)} />
      <ChampNombre etiquette="Bonus pour toucher" valeur={p.toucher} erreur={fautes.get('patrouille.toucher')} onChange={(v) => champ('toucher', v)} />
      <Champ etiquette="Son arme" value={p.arme.nom} erreur={fautes.get('patrouille.arme.nom')} onChange={(e: Texte) => arme('nom', e.target.value)} />
      <Champ etiquette="Dégâts" placeholder="2d6" value={p.arme.degats} erreur={fautes.get('patrouille.arme.degats')} onChange={(e: Texte) => arme('degats', e.target.value.trim())} />
      <ChampNombre etiquette="Perforant" min={0} indice="0" valeur={p.arme.perforant} erreur={fautes.get('patrouille.arme.perforant')} onChange={(v) => arme('perforant', v)} />
      <Traits traits={p.arme.traits} onChange={(t) => arme('traits', t)} />
    </div>
  );
}

export const COURSE: FormulaireGenre = {
  Formulaire: (p) => <CataloguesLus univers={p.univers}><Corps {...p} /></CataloguesLus>,
  depart: () => ({ titre: '', bareme: [10, 8, 6, 4, 2], zero_pv: { points: 1, pv: 1 }, concurrents: [], etapes: [], cartes: [] } satisfies ElementCourse),
  fautes: (donnees, preparation) => {
    const fautes = fautesDe(schemaElementCourse, donnees);
    const d = donnees as ElementCourse;
    const des = 'des dés attendus, comme 2d6 ou 1d8+2';
    d.etapes.forEach((e, i) => {
      const f = e.drapeaux ?? {};
      if (!f.fin && e.routes.length === 0) fautes.set(`etapes.${i}.routes`, 'il faut au moins une route');
      if (f.patrouille && !d.patrouille) fautes.set(`etapes.${i}.drapeaux.patrouille`, 'la course n’a pas de patrouille');
      if (f.caisses !== undefined && (d.cartes.length === 0 || f.chauffe)) fautes.set(`etapes.${i}.drapeaux.caisses`, f.chauffe ? 'pas de caisses pendant la chauffe' : 'aucune carte à piocher');
    });
    d.cartes.forEach((c, i) => { if (c.effet.t === 'mine' && analyserDes(c.effet.degats) === null) fautes.set(`cartes.${i}.effet.degats`, des); });
    if (d.patrouille && analyserDes(d.patrouille.arme.degats) === null) fautes.set('patrouille.arme.degats', des);
    if (fautes.size > 0) return fautes;
    const autre = verifierElementCourse(donnees);
    return autre === null ? fautes : new Map([['', enNoms(autre, preparation)]]);
  },
};
