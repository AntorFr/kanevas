// Besoin « kanevas-tests-hors-ecran » (R25 : l'effet par sa porte, l'affichage à l'écran), relu depuis la fiche :
//  - chaque test d'écran est classé (affichage / effet / les deux) dans l'inventaire du dépôt ;
//  - aucun attendu d'affichage n'est retiré : seul un test « effet » (dont la porte hors écran existe) disparaît ;
//  - la durée des tests d'écran avant/après est dite dans le README.
// Les attendus sont écrits en dur (275 fichiers avant, 19 retirés, 256 restants, 4 904,5 s avant, 3 651,0 s après).
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
// @ts-expect-error plain .mjs module shared with the scripts (no declaration file)
import * as inventaire from '../../scripts/inventaire-ecrans.mjs';

type Ligne = { fichier: string; test: string; classe: string; porte: string; decision: string };
const { lignesInventaire, titresDeTests, portesDe } = inventaire as {
  lignesInventaire: (m: string) => Ligne[];
  titresDeTests: (s: string) => string[];
  portesDe: (c: string) => unknown[];
};

const lire = (f: string): string => readFileSync(f, 'utf8');
const lots = readdirSync('docs/guides/tests-ecran').filter((f) => /^lot-.*\.md$/.test(f)).sort();
const lignes: Ligne[] = lots.flatMap((f) => lignesInventaire(lire(`docs/guides/tests-ecran/${f}`)));
const decision = (l: Ligne): string => l.decision.split(/[ —]/)[0];
// Un titre est « encore à l'écran » s'il est déclaré en littéral (describe/test/it ou le helper `cas`), ou, pour un test
// engendré par une boucle ou un helper, si son dernier segment figure entre guillemets dans le fichier.
const HELPERS = /(?<![.\w$])cas\(\s*(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const declare = (l: Ligne): boolean => {
  if (!existsSync(l.fichier)) return false;
  const src = lire(l.fichier);
  const titres = [...titresDeTests(src), ...[...src.matchAll(HELPERS)].map((m) => m[2].replace(/\\(['"`\\])/g, '$1'))];
  if (titres.some((t) => l.test === t || l.test.endsWith(` > ${t}`))) return true;
  const dernier = l.test.split(' > ').pop()!;
  return [`'${dernier}'`, `"${dernier}"`, `\`${dernier}\``].some((q) => src.includes(q));
};
const espaces = (s: string): string => s.replace(/[\s ]+/g, ' ');

describe('tests d’écran hors écran (R25) : inventaire des lots', () => {
  test('chaque ligne a une classe et une décision du vocabulaire de la règle', () => {
    assert.ok(lignes.length > 2000, `lignes: ${lignes.length}`);
    for (const l of lignes) {
      assert.ok(['affichage', 'effet', 'les deux'].includes(l.classe), `${l.fichier}: classe « ${l.classe} »`);
      assert.ok(['gardé', 'allégé', 'retiré', 'scindé'].includes(decision(l)), `${l.fichier}: « ${l.test} » décision « ${l.decision} »`);
    }
  });

  test('aucun test d’affichage, ni test « les deux », n’est retiré de l’écran : il y est encore déclaré', () => {
    const fautes = lignes
      .filter((l) => l.classe !== 'effet')
      .filter((l) => decision(l) === 'retiré' || !declare(l))
      .map((l) => `${l.fichier}: « ${l.test} » (${l.classe}, ${decision(l)})`);
    assert.deepEqual(fautes, []);
  });

  test('la décision dit vrai : « retiré » = plus déclaré à l’écran, les autres = encore déclaré', () => {
    const fautes = lignes
      .filter((l) => (decision(l) === 'retiré') === declare(l))
      .map((l) => `${l.fichier}: « ${l.test} » (${decision(l)}, déclaré: ${declare(l)})`);
    assert.deepEqual(fautes, []);
  });

  test('un test retiré de l’écran avait une porte hors écran nommée', () => {
    const fautes = lignes.filter((l) => decision(l) === 'retiré' && portesDe(l.porte).length === 0).map((l) => `${l.fichier}: « ${l.test} »`);
    assert.deepEqual(fautes, []);
  });
});

describe('tests d’écran hors écran (R25) : les 19 fichiers retirés et la durée avant/après', () => {
  const apres = lire('docs/guides/tests-ecran/apres.md');
  const avant = lire('docs/guides/tests-ecran/avant.md');
  const readme = espaces(lire('README.md'));
  const retires = [...apres.split('## The 19 removed files')[1].split('## Per file')[0].matchAll(/^\| `(src\/e2e\/[^`]+)` \|/gm)].map((m) => m[1]);

  test('19 fichiers retirés : absents de src/e2e, présents dans avant.md, toutes leurs lignes « retiré » ; 277 restent (+ 16 de l’epic kanevas-battlemap, + 4 de l’epic kanevas-concepteur-vaisseaux)', () => {
    assert.equal(retires.length, 19);
    const ecrans = readdirSync('src/e2e').filter((f) => f.endsWith('.test.ts'));
    assert.equal(ecrans.length, 277 + 16 + 4 + 53 + 2 + 11 + 4 + 3 + 1 + 1 + 4 + 1 + 1 + 1 + 5 + 1 + 2 + 2 + 2 + 1 + 3 + 9 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 2 + 1 + 1, "plus personnages-monter-ecran (kanevas-personnages-monter-ecran, +1) ; plus personnages-conformite-ecran (kanevas-personnages-monter-conformite, +1) ; personnages-progression-ecran (kanevas-personnages-progression, +1) ; outils-sans-systeme-ensemble-besoin-ecran (kanevas-outils-sans-systeme, vérification, +1) ; jetons-outils-grises-revue (kanevas-outils-sans-systeme-ecran-jeton, +1) ; systemes-creer-revue-ecran (kanevas-outils-sans-systeme-creer-systeme, +1) ; seance-soiree (kanevas-table, +1) ; carte-cartes-rendu-ensemble-ecran (kanevas-navigation-univers-cartes-rendu, vérification, +1) ; carte-retour-surface-ecran (kanevas-navigation-univers-cartes-rendu-retour, +1) ; carte-systeme-surface-ecran (kanevas-navigation-univers-cartes-rendu-systeme, +1) ; neuf fichiers de l'epic kanevas-personnages (+9) : personnages-ecran-lecture-review, personnages-allure-besoin, personnages-jouer-ecran, personnages-jouer-besoin, personnages-jouer-gestes-besoin, personnages-jouer-charges-rendu-besoin, personnages-gerer-ecran, personnages-gerer-verif-ecran et historique-personnage-supprime-review ; battlemap-annexe-besoin (kanevas-navigation-univers-annexe, vérification, +1) ; battlemap-annexe-zoom-revue et carte-annexe-ecran (kanevas-navigation-univers-annexe, +2) ; carte-systeme-vue3d-lunes-besoin et carte-systeme-vue3d-lunes-ensemble-besoin (kanevas-vue3d-lunes, +2) ; carte-systeme-panneau-3d-ecran et carte-systeme-vue3d-panneau-besoin (kanevas-vue3d-panneau, +2) ; carte-systeme-3d-ecran (carte-allure, la vue 3D, +1) ; illustration-formation-ensemble-ecran-besoin (ensemble de kanevas-carte-rendu-zones-illustrations, +1) ; 256 de kanevas-tests-hors-ecran + adresses-lisibles et cle-fiche-identifiant (kanevas-synchro-cles) + historique-ecran-critere et historique-ensemble-ecran (kanevas-synchro-historique) + carte-rattache-texte-ecran (kanevas-synchro-cartes-ecrans); plus les écrans de l'epic kanevas-carte-spatiale ; plus 4 fichiers de l'epic kanevas-concepteur-vaisseaux (vaisseaux-atelier-*-review*) ; plus 16 fichiers battlemap de l'epic kanevas-battlemap (lot-mediatheque.md) ; plus le dialogue « Changer d'aventure… » (kanevas-cr-aventure-ecran) ; plus le cas Éneria (kanevas-cr-aventure-import-eneria) ; plus carte-systeme-echelle-ecran (kanevas-carte-rendu-echelle) ; plus carte-systeme-lumiere-ecran (kanevas-carte-rendu-aspects-socle) ; plus carte-systeme-plein-ecran-ecran, galaxie-plein-ecran-ecran et carte-systeme-plein-ecran-ensemble-ecran (kanevas-carte-rendu-plein-ecran) ; plus carte-systeme-sorties-ecran (kanevas-carte-rendu-habillage-sorties-carte) ; plus carte-systeme-nuit-ecran (kanevas-carte-rendu-nuit-ecran) ; plus galaxie-rendu-carte-ecran (kanevas-carte-rendu-galaxie-systemes-carte) ; plus galaxie-etoile-dialogue-ecran (kanevas-carte-rendu-galaxie-systemes-ecran) ; plus carte-systeme-aspects-reliefs-ecran (kanevas-carte-rendu-aspects-reliefs) ; plus carte-systeme-sorties-habillage-ensemble-ecran (tests d'ensemble de kanevas-carte-rendu-habillage-sorties) ; plus carte-systeme-cometes-ecran et carte-systeme-cometes-ensemble-ecran (kanevas-carte-rendu-cometes) ; plus galaxie-fond-calque-ecran (kanevas-carte-rendu-galaxie-fond) ; plus galaxie-zones-routes-rendu-ecran (kanevas-carte-rendu-zones-routes) ; plus systemes-admin-mj, systemes-elements-ecrans et systemes-elements-ensemble-ecran-besoin (kanevas-systemes-jeu-elements) ; plus systemes-surcharge-ecrans (kanevas-systemes-jeu-surcharge-ecrans) ; plus jetons-systemes-ecran-revue (kanevas-systemes-jeu-api-ecran) ; plus systemes-surcharge-ensemble-ecran-besoin (kanevas-systemes-jeu-surcharge) ; plus systemes-recherche-ecrans (kanevas-systemes-jeu-recherche-ecrans) ; plus systemes-recherche-ensemble-ecran-besoin (kanevas-systemes-jeu-recherche, vérification) ; plus carte-systeme-ciel-ecran (kanevas-carte-rendu-habillage-ciel-carte) ; plus moteur-images-ecran (kanevas-connexion-codex-ecran) ; plus galaxie-lieux-ecran (kanevas-carte-rendu-atlas-format); plus systeme-parametres-membres-ecran (kanevas-espace-systeme-barre-ecrans-reglages); plus systeme-barre-types-ecran (kanevas-espace-systeme-barre-ecrans-types) ; plus systeme-barre-ensemble-besoin (kanevas-espace-systeme-barre, assemblage) ; plus systeme-acces-api-ecran-revue (kanevas-espace-systeme-acces-api-ecran) ; plus systeme-univers-ecran (kanevas-espace-systeme-univers-ecran) ; plus systeme-univers-ensemble-besoin (kanevas-espace-systeme-univers, vérification) ; plus carte-portrait-ecran (kanevas-carte-rendu-apercus-portrait) ; plus galaxie-apercu-resume-ecran (kanevas-carte-rendu-apercus-resume) ; plus galaxie-panneau-systeme-ecran (kanevas-carte-rendu-apercus-galaxie-panneau); plus membres-suggestion-comptes (kanevas-suggestion-comptes-membres) ; plus administration-suggestion-comptes et son besoin (kanevas-suggestion-comptes-administration) ; plus systemes-suggestion-comptes (kanevas-suggestion-comptes-systeme-champ) ; plus carte-portrait-ecran, carte-systeme-saut-ecran, galaxie-apercu-resume-ecran, galaxie-panneau-systeme-ecran, galaxie-retour-vue-ecran et galaxie-voisins-definis-ecran (kanevas-carte-rendu-apercus) ; plus apercus-ensemble-ecran-besoin (tests d'ensemble de kanevas-carte-rendu-apercus) ; plus carte-systeme-clic-formation-revue-ecran (kanevas-carte-rendu-zones-illustrations-clic) ; plus adresse-astre-ecran (kanevas-carte-rendu-liens-profonds-adresse) ; plus copier-adresse-astre-ecran (kanevas-carte-rendu-liens-profonds-copier) ; plus liens-profonds-ensemble-ecran-besoin (tests d'ensemble de kanevas-carte-rendu-liens-profonds) ; plus l'écran de kanevas-carte-rendu-modes-consulter ; plus carte-modes-survol-ecran (kanevas-carte-rendu-modes-survol) ; plus placement-corps-ecran (kanevas-carte-rendu-modes-placement) ; plus bibliotheque-agentique-ecran (kanevas-agentique-livres-ecran) ; plus bibliotheque-agentique-ensemble-besoin (kanevas-agentique-livres, vérification) ; plus bibliotheque-agentique-bouchon (kanevas-agentique-ajout) ; plus bibliotheque-agentique-systeme-ensemble-besoin (kanevas-agentique-systeme, vérification) ; moins harnais-sans-delai, déplacé en src/scripts-tests (garde sans navigateur) ; plus sons-bibliotheque-ecran (kanevas-sons-bibliotheque-ecrans), sons-bibliotheque-barre-ensemble (kanevas-sons-bibliotheque, vérification) et sons-classement-ecran (kanevas-sons-classement) ; plus sons-mesures-ecran (kanevas-sons-mesures, vérification) ; plus sons-globale-ecran (kanevas-sons-globale-ecrans) ; plus sons-sections-bibliotheque-ecran (kanevas-sons-sections-ecrans-bibliotheque) ; plus sons-sections-fiche-ecran (kanevas-sons-sections-ecrans-fiche) ; plus sons-systeme-ecrans (kanevas-sons-systeme-ecrans) ; plus sons-table-ecran-revue (kanevas-sons-table-ecran) ; plus administration-tags-sons (kanevas-sons-administration-ecrans-tags) ; plus jetons-niveau-administrateur-ecran (kanevas-sons-administration-ecrans-jeton) et jetons-niveau-administrateur-390-libelles (kanevas-jeton-administrateur-main) ; plus cadre-documents-parcours (kanevas-navigation-univers-menu-cadre) ; plus assistant-bouton-barre (kanevas-navigation-univers-menu-assistant) ; plus menu-univers-besoin (kanevas-navigation-univers-menu, vérification) ; plus ouverture-rapide-ensemble-besoin (kanevas-navigation-univers-ouverture-rapide, vérification) ; plus ouverture-rapide-tout-ecran-besoin (kanevas-navigation-univers-ouverture-rapide, seconde passe de vérification) ; plus surface-cadre-besoin, battlemap-surface-revue, carte-surface-revue et vaisseaux-surface-revue (kanevas-navigation-univers-surfaces) ; plus surfaces-ensemble-besoin (tests d'ensemble de kanevas-navigation-univers-surfaces, vérification) ; plus surfaces-ensemble-complement-besoin (vérification, lignes de l'inventaire) ; plus surfaces-verification-besoin (kanevas-navigation-univers-surfaces, vérification) ; plus fiche-image-astre-ecran (kanevas-fiche-image-astre), galaxie-element-modifier-aspect-ecran et son ensemble (kanevas-element-modifier-aspect), carte-halo-besoin-ecran et carte-halo-fixe-ecran (kanevas-carte-halo-fixe), plus pellicule-lecture et pellicule-editeur (kanevas-pellicule) ; plus pellicule-ensemble-besoin (tests d'ensemble de kanevas-pellicule), arrivés de main ; plus compte-ecran-nommer et membres-ajout-nom-affiche (kanevas-connexion-publique) ; plus administration-anciens-identifiants (kanevas-connexion-publique-anciens-identifiants) ; plus liens-tableaux-ensemble-ecran-besoin (kanevas-tableau-liens, vérification, +1) ; plus personnages-equiper-ecran-review (kanevas-personnages-equiper, +1)");
    for (const f of retires) {
      assert.equal(existsSync(f), false, `${f} existe encore`);
      assert.ok(avant.includes(`\`${f}\``), `${f} absent de avant.md`);
      const siennes = lignes.filter((l) => l.fichier === f);
      assert.ok(siennes.length > 0, `${f}: aucune ligne d’inventaire`);
      assert.deepEqual(siennes.filter((l) => decision(l) !== 'retiré').map((l) => l.test), []);
    }
  });

  test('avant.md : 275 fichiers, 4904.5 s ; apres.md : 256 fichiers, 3651.0 s', () => {
    assert.match(avant, /Screen files[^\n]*\*\*275\*\*/);
    assert.match(avant, /Total, sum of the screen files\*\* \| \*\*4904\.5 s/);
    assert.match(apres, /Screen files[^\n]*\*\*256\*\*/);
    assert.match(apres, /Total, sum of the screen files\*\* \| \*\*3651\.0 s/);
  });

  test('le README dit les deux durées, le nombre de fichiers, la machine et la concurrence', () => {
    assert.match(readme, /before 4 904\.5 s \(81\.7 min, 275 files\)/);
    assert.match(readme, /after 3 651\.0 s \(60\.9 min, 256 files\)/);
    assert.match(readme, /two files at a time/);
    assert.match(readme, /i5-13500/);
    assert.match(readme, /docs\/guides\/tests-ecran\//);
  });
});
