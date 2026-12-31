// The one rule of « may this level read this row? » (AD-masquer-1, G-2), on rows already read. The server applies its SQL
// twin (`services/swn/lisibilite.ts`, `galaxies.ts`), the reader of a package these functions: `lecteur.test.ts` holds the
// two together, answer by answer. In this folder no other file reads `secret` or `publique` to decide a read.

export type NiveauLecture = 'mj' | 'joueur';

interface Cachable { secret: number }

/** What a hidden system is for a level. */
export const lisibleAuNiveau = (niveau: NiveauLecture, systeme: Cachable): boolean => niveau === 'mj' || systeme.secret === 0;

export const zoneLisibleAuNiveau = (niveau: NiveauLecture, zone: Cachable): boolean => niveau === 'mj' || zone.secret === 0;

/** A route is read when it is public and both its ends are. */
export const routeLisibleAuNiveau = (niveau: NiveauLecture, route: { publique: number }, depuis: Cachable, vers: Cachable): boolean =>
  niveau === 'mj' || (route.publique === 1 && lisibleAuNiveau(niveau, depuis) && lisibleAuNiveau(niveau, vers));

/** An element of a system this level already reads. */
export const elementLisibleAuNiveau = (niveau: NiveauLecture, element: Cachable): boolean => niveau === 'mj' || element.secret === 0;

/** What the GM's own screens show of a row (the badge, the switch): the one place the flag is turned into a boolean. */
export const estMasque = (systeme: Cachable): boolean => systeme.secret === 1;

/** The galaxy itself: a player's level needs the tool open to the players, and the galaxy visible. */
export const galaxieLisibleAuNiveau = (niveau: NiveauLecture, galaxie: { visible: number }, ouvertJoueurs: boolean): boolean =>
  niveau === 'mj' || (ouvertJoueurs && galaxie.visible === 1);
