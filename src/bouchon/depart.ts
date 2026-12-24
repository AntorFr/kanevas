import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

import type { Db } from '../db/db.js';
import { attachmentsDir, env } from '../config/env.js';
import {
  ajouterFichier,
  choisirIllustration,
  joindreFichier,
  modifierFichier,
} from '../services/fichiers.js';
import { supprimerFichier } from '../services/stockage.js';
import { ajouterMembre } from '../services/membres.js';
import { ajouterSection, changerAudience, ecrireContenu, lireSection } from '../services/sections.js';
import { poserEtiquetage } from '../services/etiquettes.js';
import { relierSection } from '../services/relations.js';
import { creerCarte, ajouterElement } from '../services/cartes.js';
import { ajouterElement as ajouterSkill, importerElement as importerSkill } from '../services/assistant/elements.js';
import { changerStatutFiche, creerFiche, deplacerFiche, lireFiche, marquerDisparu } from '../services/fiches.js';
import { creerCompteRendu } from '../services/comptes_rendus.js';
import { ajouterTache } from '../services/preparation.js';
import { assurerCompte, estampilleAdminPosable, poserEstampilleAdmin } from '../services/comptes.js';
import { creerEspacesManquants, creerEtRattacherSysteme, creerSysteme, differerEspaces, rattacherSysteme } from '../services/systemes.js';
import { creerJetonAdministrateurDeValeur, creerJetonDeValeur, empreinteDe } from '../services/jetons.js';
import { creerUnivers } from '../services/univers.js';
import { modulesActifs } from '../outils/registre.js';
import { semerBattlemap } from './semis-battlemap.js';
import { creerSystemeAncienPourBouchon, poserActivation } from '../services/outils.js';
import { poserPersonnage } from '../services/swn/personnages.js';
import { semerGalaxieEssai } from '../services/swn/galaxies.js';
import { appliquerCatalogue } from '../services/catalogues.js';
import { creerConception, enregistrerConception } from '../services/swn/conceptions.js';

/**
 * Starting world of the stub mode (AD-55, `docs/ecrans.md` « Données de départ du bouchon »),
 * seeded through the service functions (AD-2), never SQL. First half: universes, members,
 * systems and sheets without illustration; the illustrations are seeded afterwards by
 * `semerIllustrations` (below), which `server.ts` calls once this function has returned.
 * Demonstration files live in `./demo/` (versioned with the code).
 */
export function semerBouchon(db: Db): boolean {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number };
  if (n > 0) return false;

  const compte = (u: string) => assurerCompte(db, u).id;
  const id = { antor: compte('antor'), lea: compte('lea'), teo: compte('teo'), mira: compte('mira'), admin: compte('admin') };

  // A base migrated short of 0013 (the migration test) has no sub-type column yet.
  const sousTypes = (db.prepare('PRAGMA table_info(fiches)').all() as { name: string }[]).some(
    (c) => c.name === 'sous_type',
  );
  // Same for the parent column: no tree to seed before 0013.
  const arbre = (db.prepare('PRAGMA table_info(fiches)').all() as { name: string }[]).some(
    (c) => c.name === 'parent_id',
  );

  differerEspaces(() => db.transaction(() => {
    const lame = creerUnivers(db, id.antor, {
      nom: "Lame d'Ébène",
      description: 'Une cité marchande rongée par les secrets.',
    });
    ajouterMembre(db, id.antor, lame.id, 'lea', 'joueur');
    const landes = creerUnivers(db, id.mira, {
      nom: 'Les Landes grises',
      description: 'Tourbières, brumes et villages isolés.',
    });
    const cendres = creerUnivers(db, id.admin, {
      nom: 'Les Cendres de Vaëlis',
      description: 'Un royaume après la chute de son astre.',
    });
    ajouterMembre(db, id.admin, cendres.id, 'antor', 'joueur');
    // `kanevas-import`: the universe where the import criteria play, without game system.
    const essai = creerUnivers(db, id.antor, {
      nom: 'Essai Kanka',
      description: "Un univers d'essai pour l'import.",
    });
    ajouterMembre(db, id.antor, essai.id, 'lea', 'joueur');
    creerJetonDeValeur(db, id.antor, essai.id, {
      nom: 'Jeton du bouchon',
      dureeJours: 365,
      valeur: JETON_BOUCHON,
    });

    const cof = creerEtRattacherSysteme(db, id.antor, lame.id, { nom: 'CoF Mini' });
    rattacherSysteme(db, id.mira, landes.id, cof.id);
    const cof2 = creerEtRattacherSysteme(db, id.admin, cendres.id, { nom: 'Chroniques Oubliées Fantasy' });

    // The elements of a system are sheets of its hidden space (AD-151). The seed grants the system's GMs the way the
    // admin does (a `membres` row of the space, AD-152), then writes through the sheet services.
    const espaces = (db.prepare('PRAGMA table_info(univers)').all() as { name: string }[]).some(
      (c) => c.name === 'espace_systeme_id',
    );
    const element = (sid: number, acteur: number, type: string, noms: string[]) => {
      if (!espaces) return; // a base held short of 0056: the migration creates the spaces, the elements come later
      const espace = (db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sid) as { id: number }).id;
      db.prepare("INSERT OR IGNORE INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(espace, acteur);
      for (const titre of noms) {
        const f = creerFiche(db, acteur, espace, { type, titre, sections: [{ titre: 'Description', joueursLisent: true }] });
        const section = lireFiche(db, { compteId: acteur }, espace, f.id).sections[0]!;
        ecrireContenu(db, acteur, espace, f.id, section.id, `${titre} : entrée de démonstration.`, section.version);
      }
    };
    const elements: (() => void)[] = []; // written last: the sheets of the universes keep their ids
    elements.push(() => element(cof.id, id.antor, 'regle', ['Attaque au contact', 'Points de chance', 'Repos']));
    elements.push(() => element(cof.id, id.antor, 'creature', [
      'Gobelin des Landes',
      'Loup des brumes',
      "Sentinelle d'Ébène",
      'Vouivre des tourbières',
    ]));
    elements.push(() => element(cof.id, id.antor, 'objet', ['Lame grise', 'Sceau de Val-Fortin']));
    // `kanevas-systemes-jeu-api-ecran`: a system attached to no universe, of which Antor is a GM (E-23, « Écriture »
    // offered). Written with the elements: a base held short of 0056 has no space, hence no GM of a system.
    elements.push(() => {
      if (!espaces) return;
      const swn = creerSysteme(db, id.antor, { nom: 'Stars Without Number' });
      creerEspacesManquants(db); // the seed still defers the spaces: this one is given its own
      element(swn.id, id.antor, 'objet', ['Fusil laser']);
    });
    elements.push(() => element(cof2.id, id.admin, 'regle', ['Initiative', 'Voies de capacité']));
    elements.push(() => element(cof2.id, id.admin, 'creature', ['Squelette de garde', 'Ogre des collines']));
    elements.push(() => element(cof2.id, id.admin, 'objet', ['Potion de soin', 'Bâton de mage']));

    // A sheet with one section per title; `lue` = players read it (otherwise GM only).
    const fiche = (
      type: string,
      titre: string,
      sections: { titre: string; lue: boolean }[],
      charge?: Record<string, unknown>,
      sousType?: string,
    ) => {
      const f = creerFiche(db, id.antor, lame.id, { type, titre, charge, sousType: sousTypes ? sousType : undefined });
      const ids: Record<string, number> = {};
      for (const s of sections) {
        const v = ajouterSection(db, id.antor, lame.id, f.id, {
          titre: s.titre,
          contenu: `${s.titre} de ${titre}.`,
        });
        ids[s.titre] = v.id;
        if (s.lue) changerAudience(db, id.antor, lame.id, f.id, v.id, { joueursLisent: true });
      }
      return { id: f.id, sections: ids };
    };
    const apparence = { titre: 'Apparence', lue: true };
    const verite = { titre: 'Vérité — MJ seul', lue: false };
    const aldric = fiche('personnage', 'Maître Aldric', [apparence, verite], { pj: false });
    const bran = fiche('personnage', 'Bran Corvalis', [apparence], { pj: false });
    const prieur = fiche('personnage', 'Le Prieur masqué', [{ titre: 'Secret — MJ seul', lue: false }], { pj: false });
    marquerDisparu(db, { compteId: id.antor }, lame.id, prieur.id, true);
    fiche('personnage', 'Léa Brisefer', [apparence], { pj: true });
    const ombeline = fiche('personnage', 'Dame Ombeline de Val-Fortin', [apparence], { pj: false });
    const suie = fiche('personnage', 'Suie', [apparence], { pj: false });
    fiche('personnage', "Le Portrait de l'échec", [apparence], { pj: false });
    const lieux: [string, string | undefined][] = [
      ['Val-Fortin', 'Ville'],
      ['Le Pendu Joyeux', 'Taverne'],
      ['Rue des Cordiers', 'Rue'],
      ['La Fresque effacée', undefined],
    ];
    for (const [lieu, sousType] of lieux) {
      fiche('lieu', lieu, [{ titre: 'Description', lue: true }], undefined, sousType);
    }
    // « Port-Sel » (kanevas-import-secrets): Léa authors « Histoire », which carries a GM block.
    const port = creerFiche(db, id.antor, lame.id, { type: 'lieu', titre: 'Port-Sel' });
    const section = (titre: string, contenu: string, audience: Parameters<typeof changerAudience>[5]) => {
      const v = ajouterSection(db, id.antor, lame.id, port.id, { titre, contenu });
      changerAudience(db, id.antor, lame.id, port.id, v.id, audience);
      return v.id;
    };
    section(
      'Description',
      [
        '## Un port de sel et de brume',
        '',
        'Port-Sel ferme la côte des Brumes.',
        '',
        '- Quais de sel',
        '- Criée du matin',
        '',
        '| Quartier | Activité |',
        '| --- | --- |',
        '| Les Docks | Pêche et fret |',
        '| Quartier des Cordiers | Cordages et voiles |',
      ].join('\n'),
      { joueursLisent: true },
    );
    const histoire = section(
      'Histoire',
      [
        'Le port a été fondé par des sauniers.',
        '',
        ':::mj',
        'Le port est tenu en sous-main par la Guilde des Brumes, qui y fait passer ses cargaisons.',
        ':::',
        '',
        'Les marins en parlent peu.',
      ].join('\n'),
      { joueursLisent: true, auteurId: id.lea, auteurLit: true, auteurEcrit: true },
    );
    section('Vérité', 'Le port cache un secret réservé au MJ.', {});
    // The tree of `kanevas-arbre-service` (AD-115): Port-Sel under « Les Sphères » (GM only), five places under Port-Sel,
    // one of them (the hideout) GM only too. Placed through `deplacerFiche`, the one write of the parent.
    const lue = { titre: 'Description', lue: true };
    const mjSeul = { titre: 'Secret — MJ seul', lue: false };
    const ranger = (enfant: number, parent: number) =>
      arbre && deplacerFiche(db, { compteId: id.antor }, lame.id, enfant, parent);
    const spheres = fiche('lieu', 'Les Sphères', [mjSeul]);
    ranger(port.id, spheres.id);
    let docks: { id: number; sections: Record<string, number> } | undefined;
    let taverne: { id: number; sections: Record<string, number> } | undefined;
    for (const [titre, sections] of [
      ['La Taverne du Kraken', [lue]],
      ['Les Docks', [lue]],
      ['Le Phare aux Sels', [lue]],
      ['Quartier des Cordiers', [lue]],
      ['Le Repaire des contrebandiers', [mjSeul]],
    ] as const) {
      const f = fiche('lieu', titre, [...sections]);
      if (titre === 'Les Docks') docks = f;
      if (titre === 'La Taverne du Kraken') taverne = f;
      ranger(f.id, port.id);
    }
    fiche('faction', 'Lames Grises', [{ titre: 'Description', lue: true }]);
    const cercle = fiche('faction', 'Cercle des Cendres', [{ titre: 'Secret — MJ seul', lue: false }]);
    // Aliases, labels and a readable « savoir » (kanevas-recherche-donnees); a base short of 0014 (aliases) has no table.
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'fiche_alias'").get()) {
      const antor = { compteId: id.antor };
      poserEtiquetage(db, antor, lame.id, port.id, {
        alias: ['Salport', 'Port-aux-Sels'],
        etiquettes: ['Côte des Brumes'],
      });
      poserEtiquetage(db, antor, lame.id, cercle.id, { alias: [], etiquettes: ['Côte des Brumes'] });
      fiche('savoir', "Chronique de l'Âge d'Ombre", [{ titre: 'Récit', lue: true }], undefined, 'Récit');
    }

    // The links of `kanevas-import-liens` (docs/ecrans.md). The Guild and the report are closed to
    // players; the texts that point at sheets are written once those exist, through the service.
    const guilde = fiche('faction', 'La Guilde des Brumes', [{ titre: 'Description', lue: false }]);
    const rapport = fiche('evenement', "Rapport secret de l'amirauté", [{ titre: 'Secret — MJ seul', lue: false }]);
    const ecrire = (universId: number, ficheId: number, sectionId: number, contenu: string) => {
      const { version } = lireSection(db, { compteId: id.antor }, universId, ficheId, sectionId);
      ecrireContenu(db, id.antor, universId, ficheId, sectionId, contenu, version);
    };
    const lien = (cible: { id: number }, texte: string) => `[[${cible.id}|${texte}]]`;
    ecrire(
      lame.id,
      port.id,
      histoire,
      [
        'Le port a été fondé par des sauniers.',
        '',
        ':::mj',
        'Le port est tenu en sous-main par la Guilde des Brumes, qui y fait passer ses cargaisons.',
        ':::',
        '',
        'Les marins en parlent peu.',
        '',
        `Le maître de port, ${lien(aldric, 'Maître Aldric')}, tient les comptes ; ${lien(guilde, 'La Guilde des Brumes')} y a ses entrées.`,
      ].join('\n'),
    );
    ecrire(lame.id, aldric.id, aldric.sections['Apparence']!, `Grand, voûté. Il règne sur ${lien(port, 'Port-Sel')}.`);
    ecrire(lame.id, guilde.id, guilde.sections['Description']!, `Une confrérie de contrebandiers dont ${lien(aldric, 'Maître Aldric')} est l'indic.`);
    ecrire(
      lame.id,
      rapport.id,
      rapport.sections['Secret — MJ seul']!,
      ['Rapport de l\'amirauté.', '', ':::mj', `Piste : ${lien(aldric, 'Maître Aldric')} vend les horaires des convois.`, ':::'].join('\n'),
    );
    // `kanevas-import-tenir`: three relations that target Port-Sel (the criteria of its deletion); its place on
    // a map comes with the files (`semerFichiers`, a map is created asynchronously). A base short of 0005 has no table.
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'relations'").get()) {
      relierSection(db, id.antor, lame.id, aldric.id, aldric.sections['Apparence']!, { cibleFicheId: port.id, qualificatif: 'maître de port' });
      relierSection(db, id.antor, lame.id, guilde.id, guilde.sections['Description']!, { cibleFicheId: port.id, qualificatif: 'y fait passer ses cargaisons' });
      relierSection(db, id.antor, lame.id, rapport.id, rapport.sections['Secret — MJ seul']!, { cibleFicheId: port.id, qualificatif: 'surveille' });
      // `kanevas-fiches-liees-natures`: relations with a nature (AD-136) and the family « Les Corvalis » (a type).
      const relier = (src: { id: number; sections: Record<string, number> }, section: string, cible: { id: number }, nature: string, qualificatif: string) =>
        relierSection(db, id.antor, lame.id, src.id, src.sections[section]!, { cibleFicheId: cible.id, nature, qualificatif });
      // A base short of 0013 still has the CHECK on `fiches.type`, which does not know « famille ».
      const sqlFiches = (db.prepare("SELECT sql FROM sqlite_master WHERE name = 'fiches'").get() as { sql: string }).sql;
      const corvalis = /CHECK\s*\(\s*type\s+IN/i.test(sqlFiches) ? undefined : fiche('famille', 'Les Corvalis', [{ titre: 'Description', lue: true }]);
      // The E-9 descendant example also needs a creature; pre-0013 bases reject that type too.
      if (taverne && !/CHECK\s*\(\s*type\s+IN/i.test(sqlFiches)) {
        const kraken = fiche('creature', 'Le Kraken des Cales', [lue]);
        relier(kraken, 'Description', taverne, 'se_situe', 'dort sous la taverne');
      }
      relier(aldric, 'Apparence', port, 'se_situe', 'habite');
      relier(aldric, 'Apparence', guilde, 'membre', 'trésorier');
      relier(prieur, 'Secret — MJ seul', port, 'se_situe', 'se cache');
      // Same for the empty qualifier of a nature (0018): the old `relations` demands one.
      const sqlRelations = (db.prepare("SELECT sql FROM sqlite_master WHERE name = 'relations'").get() as { sql: string }).sql;
      if (docks && !/BETWEEN 1 AND 80/.test(sqlRelations)) relier(suie, 'Apparence', docks, 'se_situe', '');
      relier(ombeline, 'Apparence', guilde, 'membre', 'dirige');
      if (corvalis) {
        relier(bran, 'Apparence', corvalis, 'membre', 'aîné');
        relier(ombeline, 'Apparence', corvalis, 'membre', 'veuve');
      }
    }
    // « Essai Kanka »: a place whose text waits for a key and points at a vanished sheet.
    const anse = creerFiche(db, id.antor, essai.id, { type: 'lieu', titre: 'Anse-aux-Sels' });
    const descriptionAnse = ajouterSection(db, id.antor, essai.id, anse.id, {
      titre: 'Description',
      contenu:
        'Une crique que fréquentent [[cle:faction:repaire|les contrebandiers du Repaire]] et jadis [[999999|Capitaine Hesk]].',
    });
    changerAudience(db, id.antor, essai.id, anse.id, descriptionAnse.id, { joueursLisent: true });
    if (modulesActifs().some((m) => m.nom === 'essai')) {
      compte('roxane');
      const eneria = creerUnivers(db, id.antor, { nom: "Éneria d'essai" });
      ajouterMembre(db, id.antor, eneria.id, 'mira', 'mj');
      ajouterMembre(db, id.antor, eneria.id, 'lea', 'joueur');
      ajouterMembre(db, id.antor, eneria.id, 'roxane', 'joueur');
      const systeme = creerEtRattacherSysteme(db, id.antor, eneria.id, { nom: "Système d'essai" });
      const voisin = creerUnivers(db, id.antor, { nom: 'Univers voisin' });
      rattacherSysteme(db, id.antor, voisin.id, systeme.id);
      // AD-sourcesys-4: the only system import of the seed; « Système d'essai » exists only with the `essai` module.
      try {
        const rappel = ajouterSkill(db, id.admin, {
          sorte: 'skill', nom: 'Rappel du système', description: 'Rappelle aux tables les règles du système.',
          contenu: 'Rappelle les règles du système de jeu quand la table les oublie.', global: false,
        });
        importerSkill(db, id.admin, rappel.id, { systeme: systeme.id }, 'tous');
      } catch (e) {
        if (!/no such table/.test(String((e as Error).message))) throw e;
      }
      const ancien = creerUnivers(db, id.mira, { nom: 'Univers ancien' });
      const systemeAncien = creerSystemeAncienPourBouchon(db, 'Système ancien');
      rattacherSysteme(db, id.mira, ancien.id, systemeAncien.id);
      if (modulesActifs().some((m) => m.nom === 'swn')) {
        // The galaxy tool is on for the system, visible to GMs and players (B-71).
        poserActivation(db, id.antor, { niveau: 'systeme', id: systeme.id }, 'swn/galaxie', true);
        semerGalaxieEssai(db, eneria.id);
        semerVaisseauxEssai(db, { antor: id.antor, lea: id.lea }, systeme.id, eneria.id);
        // A base migrated short of the character tables (the migration tests) has nothing to seed there.
        try {
          semerPersonnagesEssai(db, { antor: id.antor, lea: id.lea }, systeme.id, eneria.id);
        } catch (e) {
          if (!/no such table/.test(String((e as Error).message))) throw e;
        }
        // Starting activation of the retirement slice: « Univers voisin » forces the designer on, « Éneria d'essai » follows the system.
        poserActivation(db, id.antor, { niveau: 'univers', id: voisin.id }, 'swn/vaisseaux', true);
        const sentinelle = creerFiche(db, id.antor, voisin.id, { type: 'vaisseau', titre: 'Sentinelle du voisin' }).id;
        creerConception(db, { compteId: id.antor }, voisin.id, { ficheId: sentinelle, coque: 'eclaireur' });
      }
    }

    // Migration tests also seed a pre-pivot base: adventures require the 0017 task schema.
    if ((db.pragma('table_info(taches_preparation)') as { name: string }[]).some((c) => c.name === 'fiche_id')) {
      const couronne = fiche('aventure', 'La Couronne brisée', [{ titre: 'Présentation', lue: true }], undefined, 'Campagne');
      changerStatutFiche(db, { compteId: id.antor }, lame.id, couronne.id, 'en_cours');
      const acte = fiche('aventure', 'Acte II — Le sceau brisé', [{ titre: 'Présentation', lue: false }], undefined, 'Scénario');
      changerStatutFiche(db, { compteId: id.antor }, lame.id, acte.id, 'prete');
      ranger(acte.id, couronne.id);
      ajouterTache(db, id.antor, couronne.id, { categorie: 'cartes', libelle: 'Plan de la crypte' });
      ajouterTache(db, id.antor, couronne.id, { categorie: 'deroulements', libelle: 'Que se passe-t-il si Léa refuse le sceau ?' });
      creerCompteRendu(db, id.lea, lame.id, couronne.id, {
        titre: 'Séance 12', texte: 'La compagnie poursuit la piste du sceau brisé.',
      });
    }
    // Three added skills (AD-ajout-6), through the service writes: imported for all, for the GM only, never imported.
    // A base migrated short of the library (the migration test) has no table yet: nothing to seed there.
    try {
      const skill = (nom: string, description: string, contenu: string) =>
        ajouterSkill(db, id.admin, { sorte: 'skill', nom, description, contenu, global: false });
      const seance = skill('Préparer une séance', 'Aide le MJ à préparer la prochaine séance.', 'Propose un plan de séance à partir des fiches lues.');
      importerSkill(db, id.admin, seance.id, essai.id, 'tous');
      const notes = skill('Notes du MJ', 'Range les notes secrètes du MJ.', 'Classe les notes du MJ sans les révéler aux joueurs.');
      importerSkill(db, id.admin, notes.id, essai.id, 'mj');
      // Two added agents (AD-agents-5): the GM-only one holds `creer_fiche`, the one for all only `chercher`.
      const agent = (nom: string, description: string, contenu: string, outils: string[]) =>
        ajouterSkill(db, id.admin, { sorte: 'agent', nom, description, contenu, outils, global: false });
      const chef = agent('Chef de faction', 'Mène les factions et crée leurs fiches.', 'Tu mènes les factions du monde ; tu cherches et tu crées des fiches.', ['chercher', 'creer_fiche']);
      importerSkill(db, id.admin, chef.id, essai.id, 'mj');
      const veilleur = agent('Veilleur', 'Surveille le monde et retrouve les fiches.', 'Tu veilles sur le monde ; tu cherches des fiches, sans rien écrire.', ['chercher']);
      importerSkill(db, id.admin, veilleur.id, essai.id, 'tous');
      skill('Brouillon', 'Un skill en cours d’écriture.', 'Brouillon de skill, pas encore ouvert à un univers.');
    } catch (e) {
      if (!/no such table/.test(String((e as Error).message))) throw e;
    }
    creerEspacesManquants(db);
    for (const ecrire of elements) ecrire();
  })());
  semerJetonAdministrateur(db);
  return true;
}

const EXEMPLES = join(dirname(fileURLToPath(import.meta.url)), '..', 'outils', 'swn', 'exemples');
const exemple = (nom: string): unknown => JSON.parse(readFileSync(join(EXEMPLES, nom), 'utf8'));

/**
 * The ship designer on the trial universe (V-11): the tool on for the system, the invented catalogue imported at both levels
 * (the spear at the universe's), and three ship sheets — « Vent d'Orak » (Léa's design, readable by her and the GMs),
 * « Étoile du soir » (Léa's design, readable by the players) and « Aube de Sel » (no design yet).
 */
function semerVaisseauxEssai(db: Db, id: { antor: number; lea: number }, systemeId: number, universId: number): void {
  const antor = { compteId: id.antor };
  const lea = { compteId: id.lea };
  poserActivation(db, id.antor, { niveau: 'systeme', id: systemeId }, 'swn/vaisseaux', true);
  appliquerCatalogue(db, antor, { niveau: 'systeme', id: systemeId }, 'swn/vaisseaux', exemple('catalogue-essai.json'));
  appliquerCatalogue(db, antor, { niveau: 'univers', id: universId }, 'swn/vaisseaux', exemple('catalogue-essai-univers.json'));
  // A second local element (with « Lance d'essai »: two), added by a further import of the universe's catalogue.
  appliquerCatalogue(db, antor, { niveau: 'univers', id: universId }, 'swn/vaisseaux', {
    catalogue: 'swn/vaisseaux', version: '2026-11-essai-vaisseaux-univers-2',
    modifications: [{ cle: 'plaque-d-essai', nom: "Plaque d'essai", cout: 6000, puissance: 1, masse: 1, x_cout: true,
      x_puissance: false, x_masse: true, pv: 3, ca: 1, limite: 0 }],
  });
  const fiche = (titre: string) => creerFiche(db, id.antor, universId, { type: 'vaisseau', titre }).id;
  const ligne = (nature: string, cle: string) => ({ nature, cle, quantite: 1 });

  const orak = fiche("Vent d'Orak");
  creerConception(db, antor, universId, { ficheId: orak, coque: 'fregate', auteurId: id.lea });
  enregistrerConception(db, lea, universId, orak, {
    coque: 'fregate', version: 1,
    choix: [ligne('moteurs', 'moteur-2'), ligne('amenagements', 'soute'), ligne('armes', 'laser'), ligne('armes', 'lance-d-essai')],
  });

  const etoile = fiche('Étoile du soir');
  const vue = creerConception(db, antor, universId, { ficheId: etoile, coque: 'eclaireur', auteurId: id.lea });
  enregistrerConception(db, lea, universId, etoile, { coque: 'eclaireur', version: vue.version, choix: [ligne('moteurs', 'moteur-1'), ligne('armes', 'laser')] });
  const section = lireFiche(db, antor, universId, etoile).sections.find((s) => s.titre === 'Caractéristiques')!;
  changerAudience(db, id.antor, universId, etoile, section.id, { joueursLisent: true });

  fiche('Aube de Sel');
}

/**
 * The character tool on the trial universe (AD-personnages-socle-8): the tool on for the system, an invented catalogue at the
 * universe's level, and two characters placed by `poserPersonnage` — « Marta Venn » (level 1, linked to Léa) and
 * « Orlan Pike » (level 3, no player). No datum nor text of the book: every name is invented.
 */
function semerPersonnagesEssai(db: Db, id: { antor: number; lea: number }, systemeId: number, universId: number): void {
  const antor = { compteId: id.antor };
  poserActivation(db, id.antor, { niveau: 'systeme', id: systemeId }, 'swn/personnages', true);
  appliquerCatalogue(db, antor, { niveau: 'univers', id: universId }, 'swn/personnages', exemple('catalogue-essai-personnages.json'));
  const histoire = {
    classe: 'lame',
    creation: {
      methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
      espece: 'humain', historique: 'vagabond', mode_historique: 'rapide',
      gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
      talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }],
      loisir: 'visee', de_pv: 4, pv: 7,
    },
    equipement: [
      { ligne: 1, id: 'pistolet-d-essai' }, { ligne: 2, id: 'lame-d-essai' }, { ligne: 3, id: 'cuirasse-d-essai' },
      { ligne: 4, id: 'targe-d-essai' }, { ligne: 5, id: 'grenade-d-essai', qte: 3 },
    ],
  };
  poserPersonnage(db, antor, universId, { nom: 'Marta Venn', histoire: { ...histoire, identite: { nom: 'Marta Venn' } }, xp: 1, credits: 10, compteId: id.lea });
  poserPersonnage(db, antor, universId, {
    nom: 'Orlan Pike', xp: 7, credits: 10, compteId: null,
    histoire: {
      ...histoire, identite: { nom: 'Orlan Pike' },
      niveaux: [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'corps-a-corps' }, { type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'attribut', id: 'CHA' }], des: [2, 5, 6] },
      ],
    },
  });
  // The sheet of the base a character gets linked to (AD-personnages-gerer-6): a `personnage` sheet the players read, linked to nobody.
  const existe = db.prepare("SELECT 1 FROM fiches WHERE univers_id = ? AND type = 'personnage' AND titre = 'Marta Venn'").get(universId);
  if (existe === undefined) {
    creerFiche(db, id.antor, universId, { type: 'personnage', titre: 'Marta Venn', charge: { v: 1, pj: true }, sections: [{ titre: 'Description', joueursLisent: true }] });
  }
}

/** The stub token of level « administrateur » (AD-portes-3): the account `admin`, every universe, content permission. */
export const JETON_BOUCHON_ADMIN = 'kvs_bouchon_admin_Tn5Wq8RcZ2mLx7Vb4HsJd9KpYf3Ga6Ue';

/**
 * Seeds the administrator stub token and the admin stamp of its account, on a fresh base and on a base seeded before it
 * existed (called at every stub start). Written once: the token then ages like a real one, and only a sign-in of `admin`
 * at `/connexion-bouchon` renews the stamp.
 */
export function semerJetonAdministrateur(db: Db): void {
  // A base migrated short of 0063 (the migration tests) has no admin stamp, nor the level: nothing to seed.
  if (!estampilleAdminPosable(db)) return;
  const compte = db.prepare("SELECT id FROM comptes WHERE username = 'admin'").get() as { id: number } | undefined;
  if (!compte) return;
  const id = compte.id;
  const present = db.prepare('SELECT 1 FROM jetons_api WHERE empreinte = ?').get(empreinteDe(JETON_BOUCHON_ADMIN));
  if (present) return;
  const maintenant = new Date();
  creerJetonAdministrateurDeValeur(db, id, { nom: 'Jeton administrateur du bouchon', dureeJours: 365, valeur: JETON_BOUCHON_ADMIN }, maintenant);
  poserEstampilleAdmin(db, id, true, maintenant);
}

/** The stub token of « Essai Kanka » (docs/ecrans.md): fixed, known to the tests, stub mode only. */
export const JETON_BOUCHON = 'kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue';

const DEMO = join(dirname(fileURLToPath(import.meta.url)), 'demo');

/** Reads a demonstration file shipped with the code (`./demo/`). */
export function fichierDemo(nom: string): Buffer {
  return readFileSync(join(DEMO, nom));
}

/**
 * Second half of the stub starting world: the illustrations, put by the real upload function
 * (AD-93), and the two refusal files (« plan.pdf », the empty one) which stay in `./demo/` for the
 * browser to pick. To be called right after `semerBouchon` returned true.
 */
export async function semerIllustrations(db: Db, racine: string = attachmentsDir): Promise<void> {
  const antor = assurerCompte(db, 'antor').id;
  const lignes = db.prepare('SELECT id, univers_id, titre FROM fiches').all() as {
    id: number;
    univers_id: number;
    titre: string;
  }[];
  const trouver = (titre: string) => {
    const l = lignes.find((x) => x.titre === titre);
    if (!l) throw new Error(`Fiche de démonstration absente : ${titre}`);
    return l;
  };
  const poser = async (titre: string, fichier: string) => {
    const l = trouver(titre);
    return ajouterFichier(
      db,
      { compteId: antor },
      l.univers_id,
      Readable.from([fichierDemo(fichier)]),
      l.titre,
      { ou: 'illustration', ficheId: l.id },
      racine,
    );
  };

  const portraits: [string, string][] = [
    ['Le Prieur masqué', 'portrait-ambre.png'],
    ['Léa Brisefer', 'portrait-ambre.png'],
    ['Dame Ombeline de Val-Fortin', 'portrait-ambre.png'],
    ['Suie', 'portrait-ambre.png'],
    ["Le Portrait de l'échec", 'portrait-ambre.png'],
    ['Val-Fortin', 'paysage-brume.png'],
    ['Le Pendu Joyeux', 'paysage-brume.png'],
    ['Lames Grises', 'blason-cendre.png'],
    ['Cercle des Cendres', 'blason-cendre.png'],
  ];
  for (const [titre, fichier] of portraits) await poser(titre, fichier);

  // « La Fresque effacée »: the illustration is recorded but its file is gone from the disk.
  const fresque = await poser('La Fresque effacée', 'fresque.webp');
  supprimerFichier(fresque.jeton, racine);

  await semerFichiers(db, racine);
  if (!env.KANEVAS_SANS_SEMIS_BATTLEMAP && modulesActifs().some((m) => m.nom === 'battlemap')) await semerBattlemap(db, racine);
}

/**
 * The files of the media library (AD-111, `docs/ecrans.md` « Semis de `kanevas-import` »), added
 * by the real functions: « Plan secret de la Guilde » (GM only, unused), « Carte des Sphères »
 * (illustration of Port-Sel, in the text of « Val-Fortin », joined to « Maître Aldric »),
 * « port-sel-quais.webp » joined to Port-Sel, and the closed section « Notes de la table » of Léa.
 */
async function semerFichiers(db: Db, racine: string): Promise<void> {
  const antor = { compteId: assurerCompte(db, 'antor').id };
  const lea = assurerCompte(db, 'lea').id;
  const fiches = db
    .prepare('SELECT f.id, f.univers_id, f.titre FROM fiches f JOIN univers u ON u.id = f.univers_id WHERE u.nom = ?')
    .all("Lame d'Ébène") as { id: number; univers_id: number; titre: string }[];
  const trouver = (titre: string) => {
    const l = fiches.find((x) => x.titre === titre);
    if (!l) throw new Error(`Fiche de démonstration absente : ${titre}`);
    return l;
  };
  const univers = trouver('Port-Sel').univers_id;
  const section = (titre: string, section: string) => {
    const f = trouver(titre);
    const v = lireFiche(db, antor, univers, f.id).sections.find((x) => x.titre === section);
    if (!v) throw new Error(`Section de démonstration absente : ${titre} / ${section}`);
    return { fiche: f.id, section: v.id, version: v.version, contenu: v.contenu ?? '' };
  };
  const ajouter = (nom: string, demo: string, cible: Parameters<typeof ajouterFichier>[5]) =>
    ajouterFichier(db, antor, univers, Readable.from([fichierDemo(demo)]), nom, cible, racine);

  const plan = await ajouter('Plan secret de la Guilde', 'plan-guilde.png', { ou: 'mediatheque' });
  modifierFichier(db, antor, univers, plan.id, { visibilite: 'mj' });

  const carte = await ajouter('Carte des Sphères', 'carte-spheres.png', { ou: 'mediatheque' });
  choisirIllustration(db, antor, univers, trouver('Port-Sel').id, carte.id);
  // The alt text must not repeat « Sphères »: the search of the tree tests (B-35) look for a hidden sheet by that word.
  const val = section('Val-Fortin', 'Description');
  ecrireContenu(db, antor.compteId, univers, val.fiche, val.section, `${val.contenu}\n\n![Carte du royaume](fichier:${carte.id})`, val.version);
  const aldric = section('Maître Aldric', 'Apparence');
  joindreFichier(db, antor, univers, aldric.fiche, aldric.section, carte.id);

  const port = section('Port-Sel', 'Description');
  await ajouter('port-sel-quais.webp', 'port-sel-quais.webp', {
    ou: 'section',
    sectionId: port.section,
    maniere: 'joint',
  });

  // A graph map holds Port-Sel (its place goes with it when the sheet is deleted).
  const graphe = await creerCarte(db, antor.compteId, false, univers, { titre: 'Carte de la côte', forme: 'graphe' });
  ajouterElement(db, antor.compteId, false, graphe.id, { ficheId: trouver('Port-Sel').id });
  ajouterElement(db, antor.compteId, false, graphe.id, { ficheId: trouver('Maître Aldric').id });

  const lb = trouver('Léa Brisefer');
  const notes = ajouterSection(db, antor.compteId, univers, lb.id, {
    titre: 'Notes de la table',
    contenu: 'Notes de la table de Léa.',
  });
  changerAudience(db, antor.compteId, univers, lb.id, notes.id, {
    auteurId: lea,
    auteurLit: true,
    auteurEcrit: true,
  });
}
