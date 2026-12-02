import type { ElementLivre } from '../elements.js';
import { INSTRUCTION_BASE } from './base.js';

/** The delivered global elements: code, not rows (AD-agentique-2). The tools bring theirs through `DeclarationModule.elementsAgentiques`. */
export const ELEMENTS_LIVRES_GLOBAUX: ElementLivre[] = [{
  cle: 'base',
  sorte: 'instruction',
  nom: 'Instruction de base',
  description: "Le cadre de l'assistant : langue, droits, façon d'écrire et de refuser.",
  contenu: INSTRUCTION_BASE,
  portee: 'globale',
}];
