import { cartesGalaxies, creerGalaxie, rendreVisibleGalaxie } from '../../services/swn/galaxies.js';
import { catalogueVaisseaux, NATURES_VAISSEAU } from '../../services/swn/catalogue-vaisseaux.js';
import { declarationPersonnages } from '../../services/swn/catalogue-personnages.js';
import { apresEcriture, produire, versionSource } from '../../services/swn/section-vaisseaux.js';
import { apresEcritureRegles, produireRegles, versionSourceRegles } from '../../services/swn/regles-hooks.js';
import { produireDocument, versionSourceDocument } from '../../services/swn/document-source.js';
import { importerGalaxie, NATURES_GALAXIE } from '../../services/swn/import-galaxie.js';
import { donneesGalaxie, donneesVaisseaux } from '../../services/swn/donnees-outils.js';
import { presenceDeFiche } from '../../services/swn/presence.js';
import { illustrationsVivantes } from '../../services/swn/illustration-vivante.js';
import { outilsAssistant } from './assistant.js';
import { elementsGalaxie } from './elements-agentiques.js';
import { outilVaisseau } from './assistant-vaisseaux.js';
import { swnSeance } from './seance/index.js';
import type { DeclarationCarte, DeclarationGenerateur, DeclarationModule, SectionGeree } from '../declaration.js';

export const swnGalaxie: DeclarationCarte = {
  cle: 'swn/galaxie', libelle: 'Galaxie', description: 'La carte hexagonale de la galaxie, systèmes, routes et territoires.',
  type: 'carte', portee: 'avec-systeme', dependances: [],
  visibiliteParDefaut: { mj: true, joueur: true }, usages: [{ nom: 'maintenir', mjSeul: true }], reglages: {},
  ecran: { libelle: 'Galaxie', icone: 'Map', phrase: 'La carte de la galaxie et de ses systèmes', groupe: 'univers' },
  cartes: (db, acteur, universId) => cartesGalaxies(db, acteur, universId),
  outilsAssistant,
  blocsFiche: (db, acteur, universId, ficheId) => presenceDeFiche(db, acteur, universId, ficheId),
  illustrationsFiches: (db, acteur, universId, demandes) => illustrationsVivantes(db, acteur, universId, demandes),
  donnees: donneesGalaxie,
  importation: { natures: NATURES_GALAXIE, appliquer: importerGalaxie },
  sections: [{
    type: 'document_mj', libelle: 'Document MJ', usage: 'maintenir', recalcul: 'proposition',
    versionSource: versionSourceDocument, produire: produireDocument,
  }],
  creation: {
    libelle: 'Carte de la galaxie',
    creer: (db, acteur, universId, titre) => creerGalaxie(db, acteur, universId, { titre }),
    rendreVisible: (db, acteur, universId, id, visible, version) => rendreVisibleGalaxie(db, acteur, universId, id, visible, version),
  },
};

/** The seven rule and example sections (R-1): one loop over the natures; the type is the `cle` of `swn_fiches_generees`. */
const sectionsRegles: SectionGeree[] = NATURES_VAISSEAU.map((nature) => {
  const type = nature === 'exemples' ? 'exemples' : `regles-${nature}`;
  return {
    type, libelle: nature === 'exemples' ? 'Exemples' : 'Règles', usage: 'generer', recalcul: 'proposition',
    versionSource: (ctx) => versionSourceRegles(ctx.db, ctx.universId, type),
    produire: (ctx) => produireRegles(ctx.db, ctx.universId, type),
    apresEcriture: (ctx, ecrit) => apresEcritureRegles(ctx, ecrit),
  } satisfies SectionGeree;
});

/** The ship designer (V-1): its section « Caractéristiques » is written by `services/swn/conceptions.ts` (V-4, V-5). */
export const swnVaisseaux: DeclarationGenerateur = {
  cle: 'swn/vaisseaux', libelle: 'Concepteur de vaisseaux', description: 'Conçoit un vaisseau sur le catalogue de coques et d\'équipements.',
  type: 'generateur', portee: 'avec-systeme', dependances: [],
  visibiliteParDefaut: { mj: true, joueur: true },
  usages: [{ nom: 'concevoir', mjSeul: false }, { nom: 'creer', mjSeul: true }, { nom: 'generer', mjSeul: true }],
  // H-capacites-1 (4): these concern the designer only; `portee_saut` stays a setting of the module.
  reglages: {
    diviseur_prix: { libelle: 'Diviseur de prix', aide: 'Le prix du livre est divisé par cette valeur (1, 2 ou 4) ; l\'entretien et le chantier le suivent.',
      niveau: 'systeme+univers', forme: { type: 'choix', valeurs: ['1', '2', '4'] }, defaut: '1' },
    cadence_chantier: { libelle: 'Cadence du chantier', aide: 'Crédits de prix construits par jour de chantier.',
      niveau: 'systeme+univers', forme: { type: 'nombre', min: 1, max: 1_000_000, entier: true }, defaut: 25000 },
    solde_jour: { libelle: 'Solde par jour', aide: 'Crédits de solde par jour et par membre d\'équipage payé.',
      niveau: 'systeme+univers', forme: { type: 'nombre', min: 0, max: 100_000, entier: true }, defaut: 100 },
    vivres_jour: { libelle: 'Vivres par jour', aide: 'Crédits de vivres par jour et par membre d\'équipage vivant.',
      niveau: 'systeme+univers', forme: { type: 'nombre', min: 0, max: 100_000, entier: true }, defaut: 20 },
  },
  catalogue: catalogueVaisseaux,
  donnees: donneesVaisseaux,
  importation: {
    natures: [{ nom: 'conceptions', libelle: 'conception', libellePluriel: 'conceptions' }],
    // Lazy: the import reaches the sheet services, which import the registry (a cycle, as for `routes` below).
    appliquer: async (db, acteur, universId, _cible, corps) =>
      (await import('../../services/swn/import-conceptions.js')).importerConceptions(db, acteur, universId, corps),
  },
  ecran: { libelle: 'Concepteur de vaisseaux', icone: 'Rocket', phrase: 'Dessiner un vaisseau et chiffrer son coût', groupe: 'univers' },
  outilsAssistant: outilVaisseau,
  sections: [{
    type: 'caracteristiques', libelle: 'Caractéristiques', usage: 'concevoir', recalcul: 'geste', composant: true,
    // Lazy: the services import the registry, which imports this file (a cycle).
    versionSource: (ctx) => versionSource(ctx),
    produire: (ctx) => produire(ctx),
    apresEcriture: (ctx, ecrit) => apresEcriture(ctx, ecrit),
  }, ...sectionsRegles],
};

/** The character tool (AD-personnages-socle-9): declared once, in the service's file that holds its catalogue. */
export const swnPersonnages = declarationPersonnages;

/** The module `swn` applies to every game system: `systemes_jeu` has no key (G-1). */
export const swn: DeclarationModule = {
  nom: 'swn', libelle: 'Stars Without Number',
  reglagesCommuns: {
    portee_saut: { libelle: 'Portée de saut', aide: 'Cases par niveau de moteur : la portée est p × (moteur + 1).',
      niveau: 'systeme+univers', forme: { type: 'nombre', min: 1, max: 20, entier: true }, defaut: 5 },
  },
  outils: [swnGalaxie, swnVaisseaux, swnPersonnages, swnSeance],
  elementsAgentiques: elementsGalaxie,
  // Loaded at registration of the routes: a static import closes a cycle
  // (registre → swn → routes → routes/fiches → fiches → types-fiche → droits → outils → registre).
  routes: async (app, garde) => {
    const m = await import('./routes.js');
    m.routesGalaxie(app, garde);
    (await import('./routes-vaisseaux.js')).routesVaisseaux(app, garde);
    (await import('./routes-personnages.js')).routesPersonnages(app, garde);
    // The session rules start a ship from its combat sheet, read with the figures of its design: same cycle, same remedy.
    const combats = await import('../../services/swn/lecture-combat.js');
    (await import('./seance/index.js')).brancherLectureCombats(combats.lireCombats);
    // The block « Combat » of a lore sheet reads the combat sheets through the same reader.
    (await import('./seance/blocs-fiche.js')).brancherBlocCombats(combats);
    // What the import of a catalogue does not give: one profile, one resolved combat sheet, what belongs to a sheet.
    const seance = await import('./seance/routes.js');
    seance.enregistrerSeanceSwn(app, seance.porteSession(garde));
    // The star map of a session, for its tab on the site (the app finds it in its package).
    (await import('./routes-carte.js')).enregistrerCarteSeance(app, seance.porteSession(garde));
  },
};
