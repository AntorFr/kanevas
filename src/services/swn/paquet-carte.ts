// The star map of a universe as one document, for a session played without the server (`src/outils/swn/carte/paquet.ts`): the
// one place that reads a whole galaxy. It is the GM's reading, in one transaction; it writes nothing and decides nothing: the
// rows come from the reads of the map, the flags leave with them, and `lecteurCarte` applies the rule at each level.
import type { Db } from '../../db/db.js';
import { lireZoneStockee } from '../../outils/swn/carte/lignes.js';
import { FORMAT_CARTE, type PaquetCarte, type PaquetGalaxie } from '../../outils/swn/carte/paquet.js';
import { roleDe, vueMJ } from '../droits.js';
import { introuvable } from '../erreurs.js';
import { accessible, resoudreOutil } from '../outils.js';
import type { Acteur } from '../types.js';
import { surchargesDe } from './catalogue-aspects.js';
import { cartesGalaxies, galaxieLisible, OUTIL_GALAXIE, routesLisibles, systemesLisibles, zonesLisibles } from './galaxies.js';
import { fichesLisibles, lignesInterieur } from './interieur.js';
import { reglagesDe } from './reglages.js';

function paquetGalaxie(db: Db, acteur: Acteur, universId: number, galaxieId: number): PaquetGalaxie {
  const { galaxie: g, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  if (niveau !== 'mj') throw introuvable();
  const enJoueur: Acteur = { ...acteur, modeJoueur: true };
  const lignes = systemesLisibles(db, g.id, niveau);
  const interieurs = lignes.map((s) => ({ id: s.id, ...lignesInterieur(db, s.id, niveau) }));
  const de = <T extends object>(choisir: (i: (typeof interieurs)[number]) => T[]) => interieurs.flatMap((i) => choisir(i).map((l) => ({ systeme_id: i.id, ...l })));
  const [astres, formations, elements] = [de((i) => i.astres), de((i) => i.formations), de((i) => i.elements)];
  const ids = [...new Set([...astres, ...formations, ...elements].flatMap((x) => (x.fiche_id === null ? [] : [x.fiche_id])))];
  const [mj, joueur] = [fichesLisibles(db, acteur, universId, ids), fichesLisibles(db, enJoueur, universId, ids)];
  const sansId = (f: { id: number; titre: string; resume?: string } | undefined) => (f ? { titre: f.titre, ...(f.resume === undefined ? {} : { resume: f.resume }) } : null);
  const reglages = reglagesDe(db, g.id);
  return {
    universId,
    outil: {
      ouvert_joueurs: accessible(db, enJoueur, universId, OUTIL_GALAXIE),
      portee_saut: Number(resoudreOutil(db, universId, OUTIL_GALAXIE).communs.reglages.portee_saut?.valeur ?? 5),
    },
    galaxie: { id: g.id, titre: g.titre, visible: g.visible, graine: g.graine, densite_defaut: g.densite_defaut, version: g.version },
    reglages: { versionGenerateur: reglages.versionGenerateur, valeurs: reglages.valeurs },
    aspects: [...surchargesDe(db, g.id)],
    systemes: lignes.map((l) => ({
      id: l.id, cle: l.cle, nom: l.nom, q: l.q, r: l.r, taille: l.taille, couleur: l.couleur, classe: l.classe, voile: l.voile, notes: l.notes,
      secret: l.secret, promu: l.promu, transition: l.transition, version: l.version,
    })),
    routes: routesLisibles(db, g.id, niveau).map(({ id, depuis_id, vers_id, publique, longueur, version, type_lien }) => ({ id, depuis_id, vers_id, publique, longueur, version, type_lien })),
    zones: zonesLisibles(db, g.id, niveau).map(lireZoneStockee),
    astres, formations, elements,
    fiches: ids.map((id) => ({ id, mj: sansId(mj.get(id)), joueur: sansId(joueur.get(id)) })),
  };
}

/**
 * The galaxies of the universe, whole. The GM outside Player mode only: anyone else gets `introuvable`, as for an unknown
 * address. No galaxy when the tool is off for the GM: the session is played without a map.
 */
export function paquetCarte(db: Db, acteur: Acteur, universId: number): PaquetCarte {
  const role = roleDe(db, universId, acteur.compteId);
  if (role === null || !vueMJ(role, acteur)) throw introuvable();
  return db.transaction((): PaquetCarte => ({
    format: FORMAT_CARTE, galaxies: cartesGalaxies(db, acteur, universId).map(({ id }) => paquetGalaxie(db, acteur, universId, id)),
  }))();
}
