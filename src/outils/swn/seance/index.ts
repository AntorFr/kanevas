import type { DeclarationAide } from '../../declaration.js';

/**
 * The rules of the game system for the session of play (AD-seance-1): entities, episodes, the combat profile of an NPC,
 * the combat sheet of a ship, the report. It needs the characters and the ships, whose sheets it reads through their own
 * functions. Declared EMPTY: its contribution brings no module, no kind and no measure yet, and its catalogue natures
 * (`profils`, `vaisseaux_combat`) are laid here once their storage exists. The contribution is declared all the same, so that
 * the activation rule holds from the first day: this tool is never active without the core of the session.
 */
export const swnSeance: DeclarationAide = {
  cle: 'swn/seance', libelle: 'Règles de séance', description: 'Les règles de Stars Without Number pour la séance de jeu : personnages, PNJ, vaisseaux, combats, course.',
  type: 'aide', portee: 'tous', dependances: ['swn/personnages', 'swn/vaisseaux'],
  visibiliteParDefaut: { mj: true, joueur: false }, usages: [], reglages: {},
  ecran: { libelle: 'Règles de séance', icone: 'Swords', phrase: 'Les règles du système pour mener une séance', groupe: 'systeme' },
  // No kind is declared yet, so the core never calls the adaptors: each answers the empty value of its type.
  seance: {
    modules: () => [], mesures: [], genresParticipant: [], genresElement: [],
    lies: () => [], amorcer: () => null, reserve: () => [], descendre: () => ({}), contexte: (part) => part,
    proposerReport: () => [], reporter: () => ({ ecarts: [], durables: [] }),
  },
};
