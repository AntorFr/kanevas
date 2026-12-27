import { Readable } from 'node:stream';

import type { Db } from '../../db/db.js';
import { attachmentsDir } from '../../config/env.js';
import { assurerCompte } from '../../services/comptes.js';
import { lireFiche } from '../../services/fiches.js';
import { ajouterFichier, choisirIllustration, joindreFichier, modifierFichier } from '../../services/fichiers.js';
import { ecrireContenu } from '../../services/sections.js';
import { supprimerFichier } from '../../services/stockage.js';
import { fichierDemo } from './demo.js';

/**
 * The illustrations of the sheets, put by the real upload function (AD-93). « La Fresque effacée »: the illustration is recorded
 * but its file is gone from the disk. To be called once the sheets exist (`semerFiches`).
 */
export async function semerPortraits(db: Db, racine: string = attachmentsDir): Promise<void> {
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

  const fresque = await poser('La Fresque effacée', 'fresque.webp');
  supprimerFichier(fresque.jeton, racine);
}

/**
 * The files of the media library (AD-111, `docs/ecrans.md` « Semis de `kanevas-import` »), added by the real functions:
 * « Plan secret de la Guilde » (GM only, unused), « Carte des Sphères » (illustration of Port-Sel, in the text of « Val-Fortin »,
 * joined to « Maître Aldric »), « port-sel-quais.webp » joined to Port-Sel. Returns the ids of the files it adds.
 */
export async function semerMediatheque(db: Db, racine: string = attachmentsDir): Promise<{ plan: number; carte: number; quais: number }> {
  const antor = { compteId: assurerCompte(db, 'antor').id };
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
  const quais = await ajouter('port-sel-quais.webp', 'port-sel-quais.webp', {
    ou: 'section',
    sectionId: port.section,
    maniere: 'joint',
  });
  return { plan: plan.id, carte: carte.id, quais: quais.id };
}
