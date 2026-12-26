import type { Db } from '../../db/db.js';
import { assurerCompte } from '../../services/comptes.js';
import { poserEtiquetage } from '../../services/etiquettes.js';
import { creerFiche, marquerDisparu } from '../../services/fiches.js';
import { ajouterSection, changerAudience, ecrireContenu, lireSection } from '../../services/sections.js';
import { fabriquerFiche, fabriquerRanger, type FicheSemee } from './aide.js';
import type { Monde } from './comptes.js';

/** The sheets of « Lame d'Ébène » the other seeds point at. */
export interface Fiches {
  aldric: FicheSemee;
  bran: FicheSemee;
  prieur: FicheSemee;
  ombeline: FicheSemee;
  suie: FicheSemee;
  port: { id: number };
  docks: FicheSemee | undefined;
  taverne: FicheSemee | undefined;
  guilde: FicheSemee;
  rapport: FicheSemee;
  cercle: FicheSemee;
}

/**
 * The sheets of « Lame d'Ébène » (characters, places, the tree under Port-Sel, factions, aliases and labels, the texts that
 * link sheets), through the service functions (AD-2).
 */
export function semerFiches(db: Db, monde: Pick<Monde, 'id' | 'lame'>): Fiches {
  const { id, lame } = monde;
  const fiche = fabriquerFiche(db, id.antor, lame.id);
  const ranger = fabriquerRanger(db, id.antor, lame.id);

  const apparence = { titre: 'Apparence', lue: true };
  const aldric = fiche('personnage', 'Maître Aldric', [apparence, { titre: 'Vérité — MJ seul', lue: false }], { pj: false });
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
  const spheres = fiche('lieu', 'Les Sphères', [mjSeul]);
  ranger(port.id, spheres.id);
  let docks: FicheSemee | undefined;
  let taverne: FicheSemee | undefined;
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
  return { aldric, bran, prieur, ombeline, suie, port, docks, taverne, guilde, rapport, cercle };
}

/** « Notes de la table » of Léa: a closed section of « Léa Brisefer », seeded with the media library, once the sheets exist. */
export function semerNotesDeTable(db: Db): void {
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const lb = db
    .prepare('SELECT f.id, f.univers_id FROM fiches f JOIN univers u ON u.id = f.univers_id WHERE u.nom = ? AND f.titre = ?')
    .get("Lame d'Ébène", 'Léa Brisefer') as { id: number; univers_id: number } | undefined;
  if (!lb) throw new Error('Fiche de démonstration absente : Léa Brisefer');
  const notes = ajouterSection(db, antor, lb.univers_id, lb.id, {
    titre: 'Notes de la table',
    contenu: 'Notes de la table de Léa.',
  });
  changerAudience(db, antor, lb.univers_id, lb.id, notes.id, {
    auteurId: lea,
    auteurLit: true,
    auteurEcrit: true,
  });
}
