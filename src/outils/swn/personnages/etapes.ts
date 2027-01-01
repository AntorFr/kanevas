// The steps of the level in progress, as the banner lists them (AD-personnages-monter-1; `personnages-monter.md`). A step for
// which the module offers nothing is done, so that a level can always be finished. Pure: read from the history and the options.
import type { Histoire, Options } from './types.js'

export interface Etape { nom: string; fait: boolean }

/** Steps of the level the `options` are for; none without a level in progress. */
export function etapesNiveau(histoire: Histoire, options: Options | null): Etape[] {
  if (!options) return []
  const N = histoire.niveaux![options.index]!
  const offert = (liste: any[] | undefined) => !!liste?.some((o) => o.ok)
  const etapes: Etape[] = [{ nom: 'Points de vie', fait: Array.isArray(N.des) ? N.des.length === options.niveau : N.pv !== undefined && N.pv !== null }]
  if (options.talents) etapes.push({ nom: 'Un talent', fait: !!N.talent || !options.talents.permis.length })
  etapes.push({ nom: 'Les points de compétence', fait: !!N.achats?.length || !(offert(options.competences) || offert(options.attributs) || offert(options.techniques)) })
  const g = options.gratuites
  if (g) etapes.push({ nom: g.dues > 1 ? `${g.dues} techniques gratuites` : 'Une technique gratuite', fait: g.choisies.length >= g.dues || !offert(g.choix) })
  return etapes
}
