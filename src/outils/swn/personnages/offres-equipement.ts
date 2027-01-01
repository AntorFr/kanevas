// What the equipment tab may offer (AD-personnages-equiper-2): the browser runs these on the catalogue it reads, through the
// very functions the actions are checked with. Pure, like the whole folder.
import { estMod, estObjet, modPermis, prixDe, verifierAjout } from './inventaire.js'
import type { Catalogue, Entree } from './types.js'

export interface Verdict { ok: boolean; raison?: string }

export interface OffreObjet {
  id: string; nom: string; nom_en: string | null; genre: 'arme' | 'armure' | 'objet'
  prix: number | null
  /** The catalogue's words for a price that is not a figure. */
  prix_texte: string | null
  resume: string | null; description: string | null
  /** `null` for an object without a price. */
  acheter: Verdict | null
  ajouter: Verdict
}

export interface OffreMod { id: string; nom: string; resume: string | null; prix: number | null; installe: boolean }

const genreDe = (o: Entree): OffreObjet['genre'] => {
  const c = String(o.donnees?.categorie ?? '')
  return c.startsWith('arme') ? 'arme' : c === 'armure' ? 'armure' : 'objet'
}
const parNom = (a: { nom: string }, b: { nom: string }) => a.nom.localeCompare(b.nom, 'fr')

/** The objects of the catalogue by name, each with what « Acheter » and « Ajouter gratuit » would answer for one of it. */
export function offresEquipement(
  { credits, lignes, probleme }: { credits: number; lignes: readonly unknown[]; probleme: string | null },
  catalogue: Catalogue,
): OffreObjet[] {
  const avant = { credits, lignes: lignes.length, probleme }
  return (catalogue.natures.equipement ?? []).filter(estObjet).map((o): OffreObjet => {
    const juge = (payer: boolean): Verdict => {
      const r = verifierAjout(avant, o, payer, 1)
      return r ? { ok: false, raison: r.raison } : { ok: true }
    }
    const prix = prixDe(o), dit = o.donnees?.prix
    return {
      id: o.cle, nom: o.nom, nom_en: o.nom_en ?? null, genre: genreDe(o), prix, prix_texte: typeof dit === 'string' && dit ? dit : null,
      resume: o.resume ?? null, description: o.description ?? null, acheter: prix === null ? null : juge(true), ajouter: juge(false),
    }
  }).sort(parNom)
}

/**
 * The mods of a line of `fiche.equipement`: those it holds first, read from the line (hidden or gone from the catalogue
 * read, they can still be removed), then those its object takes, by name. A line whose object is gone takes none.
 */
export function offresMods(
  ligne: {
    categorie: string | null; sans_mod?: boolean; inconnu?: boolean
    mods: readonly { cle: string; nom: string; resume?: string | null }[]
  },
  catalogue: Catalogue,
): OffreMod[] {
  const mods = (catalogue.natures.equipement ?? []).filter(estMod)
  const prix = new Map(mods.map((m) => [m.cle, prixDe(m)]))
  const poses = ligne.mods.map((m) => ({ id: m.cle, nom: m.nom, resume: m.resume ?? null, prix: prix.get(m.cle) ?? null, installe: true }))
  const deja = new Set(poses.map((m) => m.id))
  const autres = ligne.inconnu ? [] : mods.filter((m) => !deja.has(m.cle) && modPermis(ligne, m))
    .map((m) => ({ id: m.cle, nom: m.nom, resume: m.resume ?? null, prix: prixDe(m), installe: false })).sort(parNom)
  return [...poses, ...autres]
}
