import type { ElementLivre } from '../../services/assistant/elements.js';

/** The skill `swn/galaxie` brings to the assistant: a short text on `swn_galaxie_trajet` (AD-agentique-2). */
export const elementsGalaxie = (): ElementLivre[] => [{
  cle: 'trajet-galaxie',
  sorte: 'skill',
  nom: 'Trajet dans la galaxie',
  description: "Calculer le trajet le plus court entre deux systèmes d'une galaxie avec l'outil `swn_galaxie_trajet`.",
  contenu: [
    "# Trajet dans la galaxie",
    '',
    "Utilise l'outil `swn_galaxie_trajet` quand on te demande comment aller d'un système à un autre, combien de sauts ils sont distants ou quelle route prendre.",
    '',
    '## Paramètres',
    '',
    "- `depart` et `arrivee` : les noms des deux systèmes, tels que l'utilisateur les écrit. Ne devine pas un nom : si l'outil répond « Introuvable. », dis-le tel quel.",
    "- `galaxie` : le nom de la galaxie. Facultatif quand une seule galaxie est lisible ; sinon demande laquelle.",
    "- `moteur` : le niveau du moteur du vaisseau, de 1 à 6 (2 par défaut). Plus il est haut, plus la portée d'un saut est grande. Demande-le si la question le laisse ouvert et que la réponse en dépend.",
    "- `routes` : `toutes` pour suivre toutes les routes connues, `publiques` pour se limiter aux routes publiques.",
    '',
    '## Réponse',
    '',
    "Donne le trajet comme une suite de systèmes, avec le nombre de sauts. Si l'outil dit que plusieurs systèmes portent le même nom, demande lequel. N'invente aucun système, aucune route ni aucune distance : tu ne rapportes que ce que l'outil a rendu.",
  ].join('\n'),
  portee: { outil: 'swn/galaxie' },
}];
