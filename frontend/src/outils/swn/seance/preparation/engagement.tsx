// The form of a space fight (`swn/engagement`): the ships, from the session or the catalogue, their crews, and the guns on the ground.
import { Plus } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { Bouton, Champ } from '../../../../ui';
import { analyserDes } from '../../../../../../src/outils/swn/personnages/des';
import { schemaElementEngagement, verifierElementEngagement, type ElementEngagement, type InstallationEngagement, type LigneEngagement } from '../../../../../../src/outils/swn/seance/elements-espace';
import type { FormulaireGenre, PropsFormulaireElement } from '../../../table/seance/modules';
import { nomDElement } from '../../../table/seance/preparer/champs';
import { avecChamp, fautesDe } from '../catalogues/champs';
import { ChampChoix, ChampNombre } from '../catalogues/formulaire';
import { Ajouter, Autour, CAMPS_ESPACE, ChampVue, EquipageDuVaisseau, EtatCatalogues, Lignes, Partie, Traits, enNoms, useOuvertes, useVaisseauxAPrendre, type Texte } from './commun';
import { CataloguesLus, cleDeLigne, nomDeSource, useCatalogues } from './donnees';

type Arme = InstallationEngagement['armes'][number];
const campDit = (camp: string): string => CAMPS_ESPACE.find((c) => c.cle === camp)?.nom.toLowerCase() ?? '';

function Corps({ donnees, fautes, preparation, voisins, onChange }: PropsFormulaireElement) {
  const { lus } = useCatalogues();
  const d = donnees as ElementEngagement;
  const lignes = d.lignes ?? [];
  const installations = d.installations ?? [];
  const ouvertes = useOuvertes();
  const { prises, sourceDe } = useVaisseauxAPrendre(preparation, lignes.flatMap((l) => ('participant' in l.source ? [l.source.participant] : [])));
  const nomDe = (l: LigneEngagement): string => l.nom ?? nomDeSource(l.source, lus, preparation).nom ?? (typeof lus === 'object' || !('combat' in l.source) ? 'Vaisseau introuvable' : l.source.combat);
  const poser = (l: LigneEngagement[]) => onChange({ ...d, lignes: l });
  const poserInstallations = (l: InstallationEngagement[]) => onChange({ ...d, installations: l });
  const toutes = [...lignes, ...installations];
  const compteurs = voisins.filter((e) => e.genre === 'compteur').map((e) => ({ cle: e.cle, nom: nomDElement(e, preparation) }));

  return (
    <Autour fautes={fautes}>
      <EtatCatalogues />
      <Champ etiquette="Titre du combat" value={d.titre ?? ''} maxLength={200} erreur={fautes.get('titre')} onChange={(e: Texte) => onChange({ ...d, titre: e.target.value })} />
      <Partie titre="Vaisseaux" aide="Ceux des joueurs d’abord, puis leurs adversaires." erreur={fautes.get('lignes')}>
        <Lignes quoi="Vaisseaux" lignes={lignes} chemin="lignes" fautes={fautes} ouvertes={ouvertes} nom={nomDe} onChange={poser}
          resume={(l) => [campDit(l.camp), nomDeSource(l.source, lus, preparation).dit].join(' · ')}>
          {(l, i, changer) => {
            const champ = (nom: keyof LigneEngagement, v: unknown) => changer(avecChamp(l, nom, v));
            const { pc, competence, bonus, initiative, equipiers } = l;
            return (
              <>
                <div className="cat-grille">
                  <Champ etiquette="Nom à la table" value={l.nom ?? ''} maxLength={200} placeholder={nomDeSource(l.source, lus, preparation).nom ?? undefined} onChange={(e: Texte) => champ('nom', e.target.value === '' ? undefined : e.target.value)} />
                  <ChampChoix etiquette="Il se bat" valeur={l.camp} options={CAMPS_ESPACE} onChange={(v) => champ('camp', v ?? 'ennemi')} />
                  <ChampVue valeur={l.vue} onChange={(v) => champ('vue', v)} />
                  <ChampNombre etiquette="Reste (nombre de ses tours)" min={1} max={99} indice="jusqu’au bout" valeur={l.duree} erreur={fautes.get(`lignes.${i}.duree`)} onChange={(v) => champ('duree', v)} />
                  {(compteurs.length > 0 || l.absent_si !== undefined) && (
                    <ChampChoix etiquette="Proposé absent si ce compteur a bougé" valeur={l.absent_si} aucun="Toujours là" options={compteurs} onChange={(v) => champ('absent_si', v)} />
                  )}
                </div>
                <EquipageDuVaisseau source={l.source} auxJoueurs={l.camp === 'joueurs'} chemin={`lignes.${i}`} fautes={fautes} preparation={preparation}
                  valeur={{ ...(pc === undefined ? {} : { pc }), ...(competence === undefined ? {} : { competence }), ...(bonus === undefined ? {} : { bonus }), ...(initiative === undefined ? {} : { initiative }), ...(equipiers === undefined ? {} : { equipiers }) }}
                  onChange={(a) => { const { pc: _1, competence: _2, bonus: _3, initiative: _4, equipiers: _5, ...reste } = l; changer({ ...reste, ...a }); }} />
              </>
            );
          }}
        </Lignes>
        <Ajouter libelle="Ajouter un vaisseau" cherche="Chercher un vaisseau" vide="Aucun vaisseau : attendez-en un dans l’onglet « Participants », ou créez sa fiche de combat dans « Règles de séance »." prises={prises}
          onPrendre={(id) => {
            const { source, nom, auxJoueurs } = sourceDe(id);
            const ligne: LigneEngagement = { cle: cleDeLigne(nom, toutes, 'vaisseau'), source, camp: auxJoueurs ? 'joueurs' : 'ennemi', vue: 'portrait' };
            poser([...lignes, ligne]);
            ouvertes.ouvrir(ligne.cle);
          }} />
      </Partie>
      <Partie titre="Installations" aide="Un canon au sol, une tourelle : elles tirent à leur tour, et rien ne les suit." erreur={fautes.get('installations')}>
        <Lignes quoi="Installations" lignes={installations} chemin="installations" fautes={fautes} ouvertes={ouvertes} nom={(x) => x.nom || 'Installation sans nom'} resume={(x) => campDit(x.camp ?? 'ennemi')} onChange={poserInstallations}>
          {(x, i, changer) => {
            const champ = (nom: keyof InstallationEngagement, v: unknown) => changer(avecChamp(x, nom, v));
            const ici = `installations.${i}`;
            return (
              <>
                <div className="cat-grille">
                  <Champ etiquette="Nom" value={x.nom} maxLength={200} erreur={fautes.get(`${ici}.nom`)} onChange={(e: Texte) => champ('nom', e.target.value)} />
                  <ChampChoix etiquette="Elle se bat" valeur={x.camp ?? 'ennemi'} options={CAMPS_ESPACE} onChange={(v) => champ('camp', v ?? 'ennemi')} />
                  <ChampNombre etiquette="Reste (nombre de ses tours)" min={1} max={99} indice="jusqu’au bout" valeur={x.duree} erreur={fautes.get(`${ici}.duree`)} onChange={(v) => champ('duree', v)} />
                  <ChampNombre etiquette="Initiative" valeur={x.initiative} erreur={fautes.get(`${ici}.initiative`)} onChange={(v) => champ('initiative', v)} />
                </div>
                <Lignes quoi={`Armes ${deNom(x.nom)}`} lignes={x.armes} chemin={`${ici}.armes`} fautes={fautes} ouvertes={ouvertesArmes(ouvertes, x.cle)} minimum={1} nom={(a) => a.nom || 'Arme sans nom'} resume={(a) => a.degats} onChange={(l) => champ('armes', l)}>
                  {(a, j, poserArme) => <ArmeInstallation arme={a} chemin={`${ici}.armes.${j}`} fautes={fautes} onChange={poserArme} />}
                </Lignes>
                <Bouton petit variante="fantome" icone={Plus} onClick={() => { const cle = cleDeLigne('', x.armes, 'arme'); champ('armes', [...x.armes, { cle, nom: '', degats: '' }]); ouvertes.ouvrir(`${x.cle}/${cle}`); }}>Ajouter une arme</Bouton>
              </>
            );
          }}
        </Lignes>
        <Bouton petit icone={Plus} onClick={() => {
          const cle = cleDeLigne('', toutes, 'installation');
          poserInstallations([...installations, { cle, nom: '', camp: 'ennemi', armes: [{ cle: 'arme-1', nom: '', degats: '' }] }]);
          ouvertes.ouvrir(cle); ouvertes.ouvrir(`${cle}/arme-1`);
        }}>Ajouter une installation</Bouton>
      </Partie>
    </Autour>
  );
}
/** The weapons of two installations may bear the same key: each is opened under its own. */
const ouvertesArmes = (o: ReturnType<typeof useOuvertes>, x: string): ReturnType<typeof useOuvertes> => ({ est: (c) => o.est(`${x}/${c}`), ouvrir: (c) => o.ouvrir(`${x}/${c}`), basculer: (c) => o.basculer(`${x}/${c}`) });

function ArmeInstallation({ arme, chemin, fautes, onChange }: { arme: Arme; chemin: string; fautes: ReadonlyMap<string, string>; onChange: (a: Arme) => void }) {
  const champ = (nom: keyof Arme, v: unknown) => onChange(avecChamp(arme, nom, v));
  return (
    <div className="cat-grille">
      <Champ etiquette="Nom de l’arme" value={arme.nom} erreur={fautes.get(`${chemin}.nom`)} onChange={(e: Texte) => champ('nom', e.target.value)} />
      <Champ etiquette="Dégâts" placeholder="2d6" value={arme.degats} erreur={fautes.get(`${chemin}.degats`)} onChange={(e: Texte) => champ('degats', e.target.value.trim())} />
      <ChampNombre etiquette="Perforant" min={0} valeur={arme.perforant} erreur={fautes.get(`${chemin}.perforant`)} onChange={(v) => champ('perforant', v)} />
      {arme.esquive === undefined && <ChampNombre etiquette="Bonus pour toucher" indice="celui d’un équipage ordinaire" valeur={arme.bonus} erreur={fautes.get(`${chemin}.bonus`)} onChange={(v) => champ('bonus', v)} />}
      <ChampNombre etiquette="À esquiver : difficulté" indice="non : elle vise" valeur={arme.esquive} erreur={fautes.get(`${chemin}.esquive`)} onChange={(v) => champ('esquive', v)} />
      <Traits traits={arme.traits} onChange={(t) => champ('traits', t)} />
    </div>
  );
}

export const ENGAGEMENT: FormulaireGenre = {
  Formulaire: (p) => <CataloguesLus univers={p.univers}><Corps {...p} /></CataloguesLus>,
  depart: () => ({ titre: '', lignes: [], installations: [] } satisfies ElementEngagement),
  fautes: (donnees, preparation) => {
    const fautes = fautesDe(schemaElementEngagement, donnees);
    const { installations = [] } = donnees as Partial<ElementEngagement>;
    installations.forEach((x, i) => {
      if (!x.nom.trim()) fautes.set(`installations.${i}.nom`, 'à remplir');
      x.armes.forEach((a, j) => {
        if (!a.nom.trim()) fautes.set(`installations.${i}.armes.${j}.nom`, 'à remplir');
        if (analyserDes(a.degats) === null) fautes.set(`installations.${i}.armes.${j}.degats`, 'des dés attendus, comme 2d6 ou 1d8+2');
      });
    });
    if (fautes.size > 0) return fautes;
    const autre = verifierElementEngagement(donnees);
    return autre === null ? fautes : new Map([['', enNoms(autre, preparation)]]);
  },
};
