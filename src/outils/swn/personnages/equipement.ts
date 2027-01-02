// Equipment: armour class, weapons, encumbrance, charges, upkeep (the oracle's `equiper`, `ligneArme`).
// Pure. The state of play (`jeu`) gives a line's state and charges; every value is read bounded.
import type { Index } from './indexation.js'
import type { Jeu } from './types.js'

/** First talent held whose `effets_calc[cle]` is set. */
export const talAvec = (E: any, ix: Index, cle: string) => Object.values<any>(E.talents).find(t => ix.tal[t.id]?.donnees?.effets_calc?.[cle])
/** Every talent held whose `effets_calc[cle]` is set, with the value. */
export const talsAvec = (E: any, ix: Index, cle: string): [any, any][] =>
  Object.values<any>(E.talents).filter(t => ix.tal[t.id]?.donnees?.effets_calc?.[cle]).map(t => [t, ix.tal[t.id]!.donnees!.effets_calc[cle]])
export const sommeTal = (E: any, ix: Index, cle: string) =>
  Object.values<any>(E.talents).reduce((s, t) => s + (Number(ix.tal[t.id]?.donnees?.effets_calc?.[cle]) || 0), 0)

/** A catalogue object with its effect codes at the top, the way the calculation reads them. */
const aplatir = (o: any) => ({ ...(o.donnees ?? {}), id: o.cle, nom: o.nom, resume: o.resume ?? null, description: o.description ?? null })

export function equiper(E: any, P: any, ix: Index, jeu?: Jeu) {
  const m = E.mods, eq: any[] = P.equipement || []
  E.equipement = []
  // A line whose object left the catalogue stays in the inventory (AD-personnages-equiper-2): it weighs nothing and has no effect.
  const lignes = eq.map(e => {
    const o = ix.objets[e.id] ? aplatir(ix.objets[e.id]) : null
    if (!o) E.erreurs.push(`Équipement : objet inconnu « ${e.id} » : absent du catalogue`)
    for (const id of e.mods || []) if (!ix.objets[id]) E.erreurs.push(`Équipement : modification inconnue « ${id} » : absente du catalogue`)
    return { e, o }
  })
  const objets = lignes.filter((x): x is { e: any; o: any } => !!x.o)
  /** The mods that have an effect: those the catalogue holds. */
  const modsDe = (e: any) => (e.mods || []).flatMap((id: string) => (ix.objets[id] ? [aplatir(ix.objets[id])] : []))

  // Encumbrance of an object: a number; « 1# » = 3 for 1; « 1/* » = variants (picked by e.variante); « * » = none.
  const enc = (x: { e: any; o: any }) => {
    if (!x.o) return 0
    let v = x.e.enc !== undefined ? x.e.enc : x.o.enc; const q = x.e.qte || 1
    if (typeof v === 'string' && v.includes('/')) v = v.split('/')[x.e.variante || 0]
    if (typeof v === 'number') return v * q
    if (v === '1#') return Math.ceil(q / 3)
    if (/^\d+$/.test(v || '')) return Number(v) * q
    return 0
  }
  const pretMax = Math.floor((E.attributs.FOR ?? 0) / 2), rangeMax = E.attributs.FOR ?? 0
  // State: « pret » (ready), « range » (stowed), « bord » (left aboard: noted, no weight, no effect). Absent = the module's
  // default, in the order of the lines (AD-personnages-equiper-4): ready if the lines before leave the place, else stowed. A
  // later line set ready never moves an earlier one: the load goes past its limit and says so.
  let pretPris = 0
  const etats = new Map<any, string>()
  const sansPlace = new Set<any>()
  for (const x of lignes) {
    const dit = jeu?.lignes?.[String(x.e.ligne)]?.etat
    const ecrit = dit === 'pret' || dit === 'range' || dit === 'bord'
    const etat = ecrit ? dit : pretPris + enc(x) <= pretMax ? 'pret' : 'range'
    etats.set(x, etat)
    if (etat === 'pret') pretPris += enc(x)
    else if (!ecrit) sansPlace.add(x)
  }
  const etat = (x: any) => etats.get(x)!
  const aBord = (x: any) => etat(x) === 'bord'
  // Charges: full by default, bounded by the object's maximum
  const charges = (x: { e: any; o: any }) => {
    const max = Number(x.o.charges)
    if (!Number.isInteger(max) || max <= 0) return null
    const dit = jeu?.lignes?.[String(x.e.ligne)]?.charges_restantes
    return { max, restantes: Number.isInteger(dit) ? Math.min(max, Math.max(0, dit as number)) : max }
  }
  const chargesDe = new Map<any, ReturnType<typeof charges>>(objets.map(x => [x, charges(x)]))

  // Armour class
  const portees = objets.filter(x => x.o.categorie === 'armure' && !x.o.bouclier && etat(x) === 'pret')
  const bouclier = objets.find(x => x.o.bouclier && etat(x) === 'pret')
  let ca = 10, source = 'sans armure'
  for (const x of portees) {
    const v = x.o.ca + modsDe(x.e).reduce((s: number, md: any) => s + (((md.effet_calc || {}).armure || {}).ca || (md.effet_calc || {}).ca || 0), 0)
    if (v > ca) { ca = v; source = x.e.nom || x.o.nom }
  }
  for (const [t, val] of talsAvec(E, ix, 'ca_minimum')) {
    const v = Number(val.base) + Math.ceil(E.niveau / 2) * Number(val.par_demi_niveau ?? 1)
    if (v > ca) { ca = v; source = ix.tal[t.id]!.nom }
  }
  if (portees.length > 1) E.avertissements.push('Équipement : plusieurs armures portées, seule la meilleure compte')
  if (bouclier) { if (bouclier.o.ca > ca) { ca = bouclier.o.ca; source = bouclier.o.nom } else ca += 1 }
  // Permanent effects of the armour worn: damage reduction, saving-throw penalty, notes
  E.reduction = null; E.notes_combat = []; E.malus_tests = {}
  for (const x of portees) {
    if (x.o.reduction_degats) E.reduction = x.o.reduction_degats
    let ec = x.o.effet_calc || {}
    // No charge left: the « at zero charge » effects replace the others
    const ch = chargesDe.get(x)
    if (ch && ch.restantes === 0 && ec.a_zero_charge) { ec = { ...ec, ...ec.a_zero_charge }; E.notes_combat.push(`${x.e.nom || x.o.nom} sans charge : malus aggravé`) }
    if (ec.sauvegarde_evasion_score) E.sauvegardes.evasion += ec.sauvegarde_evasion_score
    for (const [a, v] of Object.entries<number>(ec.tests_attribut || {})) E.malus_tests[a] = (E.malus_tests[a] || 0) + v
    for (const n of x.o.notes_fiche || []) if (!/^Réduction/.test(n)) E.notes_combat.push(n)
  }
  E.ca = ca + m.DEX; E.ca_source = source
  // Weapons: a weapon with several modes gives one line per mode.
  E.armes = objets.filter(x => x.o.categorie && String(x.o.categorie).startsWith('arme') && !aBord(x)).flatMap(x =>
    x.o.modes ? x.o.modes.map((md: any) => ligneArme({ ...x.e, nom: md.nom, etat: etat(x) }, { ...x.o, ...md }, modsDe(x.e), E, ix))
      : [ligneArme({ ...x.e, etat: etat(x) }, x.o, modsDe(x.e), E, ix)])
  // Encumbrance
  E.enc = {
    pret: objets.filter(x => etat(x) === 'pret').reduce((s, x) => s + enc(x), 0), pret_max: pretMax,
    range: objets.filter(x => etat(x) === 'range').reduce((s, x) => s + enc(x), 0), range_max: rangeMax,
  }
  // Up to +2 ready or +4 stowed = slightly encumbered (7 m); another +2 / +4 = heavily (5 m); beyond, impossible.
  const exces = Math.max(Math.ceil(Math.max(0, E.enc.pret - E.enc.pret_max) / 2), Math.ceil(Math.max(0, E.enc.range - E.enc.range_max) / 4))
  E.enc.etat = ['normal', 'légèrement encombré', 'lourdement encombré'][Math.min(exces, 2)] || 'normal'
  E.enc.mouvement = [10, 7, 5][Math.min(exces, 2)]
  // Present only past the heaviest load.
  if (exces > 2) E.enc.trop = true
  if (exces > 2) E.erreurs.push(`Encombrement : trop d'objets (prêts ${E.enc.pret}/${E.enc.pret_max}, rangés ${E.enc.range}/${E.enc.range_max}), même lourdement encombré`)
  else if (exces) E.avertissements.push(`Encombrement : ${E.enc.etat} (prêts ${E.enc.pret}/${E.enc.pret_max}, rangés ${E.enc.range}/${E.enc.range_max}) : déplacement ${E.enc.mouvement} m par round au lieu de 10`)
  // Upkeep score of the mods = INT mod + CON mod + 3 × the upkeep skill; without the skill, none.
  const entretien = Object.keys(ix.comp).find(id => ix.comp[id]!.donnees?.entretien)
  const niv = entretien ? E.competences[entretien] : undefined
  const installes = objets.reduce((s, x) => s + modsDe(x.e).length, 0)
  E.entretien = { score: niv === undefined ? 0 : Math.max(0, m.INT + m.CON + 3 * niv), installes }
  if (installes > E.entretien.score) E.avertissements.push(`Mods : ${installes} installé(s) sur son équipement pour un score d'entretien de ${E.entretien.score} : un autre technicien doit entretenir le reste`)
  // The inventory as the sheet reads it
  E.equipement = lignes.map(x => ({
    ligne: x.e.ligne, cle: x.e.id, nom: x.e.nom || x.o?.nom || x.e.id, nom_fiche: x.e.nom || null, nom_catalogue: x.o?.nom ?? null,
    qte: x.e.qte || 1, etat: etat(x), raison_etat: sansPlace.has(x) ? `rangé : plus de place prête (${E.enc.pret} / ${E.enc.pret_max})` : null,
    enc: enc(x), charges: chargesDe.get(x) ?? null,
    mods: (x.e.mods || []).map((id: string) => {
      const o = ix.objets[id]
      return { cle: id, nom: o?.nom ?? id, resume: o?.resume ?? null, description: o?.description ?? null, inconnu: !o }
    }),
    resume: x.o?.resume ?? null, description: x.o?.description ?? null, categorie: x.o?.categorie ?? null, sans_mod: !!x.o?.sans_mod,
    inconnu: !x.o,
  }))
}

function ligneArme(e: any, o: any, mods: any[], E: any, ix: Index) {
  const m = E.mods
  const comp: string | null = o.competence && ix.comp[o.competence] ? o.competence : null
  const cd = comp ? ix.comp[comp]!.donnees ?? {} : {}
  const attrs = String(o.attribut || '').split('/').filter(Boolean)
  const am = attrs.length ? Math.max(...attrs.map(a => m[a] ?? 0)) : 0
  const nc = comp ? E.competences[comp] : undefined
  const ncomp = nc === undefined ? (typeof cd.sans_formation === 'number' ? cd.sans_formation : -2) : nc
  let toucher: number | null = E.bonus_attaque + ncomp + am
  // A weapon that needs no roll to hit
  if (o.sans_jet) toucher = null
  if (toucher !== null && (o.proprietes || []).some((p: string) => p.startsWith('arme à énergie'))) toucher += 1
  if (toucher !== null && o.bonus_toucher) toucher += o.bonus_toucher
  let degatsBonus = am
  const notes: string[] = []
  for (const md of mods) {
    const ec = md.effet_calc || {}
    if (toucher !== null && ec.toucher) toucher += ec.toucher
    if (toucher !== null && ec.arme && ec.arme.toucher) toucher += ec.arme.toucher
    if (ec.degats) degatsBonus += ec.degats
    notes.push(md.nom)
  }
  const distance = o.categorie === 'arme_distance' || o.categorie === 'arme_lourde'
  for (const [t, genre] of talsAvec(E, ix, 'degats_competence')) {
    if (comp && ((genre === 'distance' && distance) || (genre === 'melee' && o.categorie === 'arme_melee'))) {
      degatsBonus += Math.max(0, nc || 0); notes.push(ix.tal[t.id]!.nom)
    }
  }
  let des: string = o.degats || ''
  if (cd.mains_nues) {
    const palier = talsAvec(E, ix, 'mains_nues')[0]?.[1] as string[] | undefined
    if (palier?.length) des = palier[Math.min(Math.max(0, nc || 0), palier.length - 1)]!
    degatsBonus += Math.max(0, nc || 0)   // the skill adds to unarmed damage
  }
  // Fixed damage (grenades): to everyone in the zone, without the thrower's attribute
  if (o.degats_fixes) degatsBonus = 0
  // A bonus already written in the dice (« 2d6+2 ») adds to the rest: 2d6+5, not 2d6+2+3
  const fixe = /^(.*d\d+)([+-]\d+)$/.exec(des)
  if (fixe) { des = fixe[1]!; degatsBonus += Number(fixe[2]) }
  // No dice, no damage: the thrower's bonus alone is not one (a stun grenade)
  const degats = des === '' ? '' : des + (degatsBonus ? (degatsBonus > 0 ? '+' : '') + degatsBonus : '')
  const choc = o.choc ? `${o.choc.points + am}/CA ${o.choc.ca}` : null
  return {
    id: o.id, nom: e.nom || o.nom, toucher, degats, portee: o.portee, chargeur: o.chargeur, choc, notes, etat: e.etat || 'pret',
    competence: comp, resume: o.resume ?? null, description: o.description ?? null,
  }
}
