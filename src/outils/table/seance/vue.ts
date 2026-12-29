import type { ImageVue, ModuleSeance } from './contrat.js';
import { artefactDe, coteJoueurs, de, elementDe, elementsDe, etatTenu, fauteDeSchema, jetonMedia, miseEnPlaceDe, nomPublic, rendreOutil, type PreparationFil } from './effets.js';
import { lecture } from './appliquer.js';
import { MODULE_FIL, type VueParticipant } from './entree.js';
import { empreinte } from './empreinte.js';
import type { Etats, Regles } from './frontiere.js';
import { contient } from './joueur.js';
import { etatPourLaTable } from './manifeste.js';
import type { Calque, CalqueRendu, EtatFil, Vue, VueRendue, VueTable } from './types-fil.js';

/**
 * What the players' screen shows (session model § 8.2), BUILT from the whole session: the thread, what each module shows of
 * its episode, the plugs of the displays. One function for the three who draw it: the screen of the players, the preview
 * of the GM, the app. It is never the state minus fields.
 *
 * What a tool brings is checked before it leaves: a piece that holds the key of a participant, a space, or the name of
 * someone hidden is DROPPED whole and reported to the GM. An empty place on the screen is mended; a secret read aloud is not.
 */

/** What the view is built from. */
export interface EntreesVue {
  etats: Etats;
  regles: Regles;
  preparation: PreparationFil;
  /** What the drawing of a tool shows right now, when the GM moves it: it replaces the settings the thread holds (`EnDirect`). */
  direct?: EnDirect | null;
  /** The table asked for no animation (a setting of the device that shows). */
  calme?: boolean;
}

/**
 * The drawing of a tool as the GM moves it (§ 8.1, genre `outil`): followed live, never journalled, never filed; the last one wins.
 * `sur` is the print of the view of the thread it moves: another view, or the same one shown again elsewhere, and it is forgotten.
 */
export interface EnDirect { sur: string; reglages: Record<string, unknown> }

/** What makes `direct` hold for the view the thread shows now; `null` when that view is not the drawing of `module`. */
export function directDe(vue: Vue, module: string, reglages: Record<string, unknown>): EnDirect | null {
  return vue.genre === 'outil' && vue.module === module ? { sur: empreinte(vue), reglages } : null;
}

/** The view, and what the GM alone may know of it. `vue` is the only part that goes to the players' screen. */
export interface VueConstruite {
  vue: VueTable;
  /** The key of the file behind each token of the view: what the door of the media serves, and nothing else. */
  medias: Record<string, string>;
  /** Why each layer of `efface` steps back, in the words of the GM. */
  raisons: Record<string, string>;
  /** What was dropped, and why. */
  fautes: string[];
}

const rien: VueRendue = { genre: 'rien' };

/**
 * Which layers step back (§ 8.2 `efface`), by key, with the reason for the GM. They stay in the view: the screen fades them
 * and brings them back by itself. An alert covers a tracker; during an alert, the order of a fight covers the counters.
 */
export function retraits(calques: Readonly<Record<string, { genre: CalqueRendu['genre'] }>>): Record<string, string> {
  const genres = new Set(Object.values(calques).map((c) => c.genre));
  const out: Record<string, string> = {};
  if (!genres.has('alerte')) return out;
  for (const [cle, c] of Object.entries(calques)) {
    if (c.genre === 'suivi') out[cle] = 'S’efface pendant l’alerte.';
    else if (c.genre === 'compteur' && genres.has('episode')) out[cle] = 'S’efface : l’alarme a sonné, on se bat.';
  }
  return out;
}

/** How the running episodes show each participant; the most hidden wins. */
function vuesDesEpisodes(e: EntreesVue, fil: EtatFil): Map<string, VueParticipant> {
  const rang = { portrait: 0, silhouette: 1, cache: 2 } as const;
  const out = new Map<string, VueParticipant>();
  for (const [cle, episode] of Object.entries(fil.episodes)) {
    if (episode.statut !== 'en_cours') continue;
    const etat = lecture(e.etats, e.regles, episode.module).etat(`episode:${cle}`);
    for (const [qui, vue] of Object.entries((etat === undefined ? undefined : e.regles.modules.get(episode.module)?.vues?.(etat)) ?? {})) {
      const avant = out.get(qui);
      if (avant === undefined || rang[vue] > rang[avant]) out.set(qui, vue);
    }
  }
  return out;
}

/** What must not be read in a piece: the first secret found, or `null`. */
function garde(e: EntreesVue, fil: EtatFil, vues: ReadonlyMap<string, VueParticipant>): (piece: unknown) => string | null {
  const interdits = new Map<string, string>();
  const noms: { nom: string; motif: RegExp }[] = [];
  const montres = new Set(Object.entries(fil.participants).filter(([cle]) => !['cache', 'silhouette'].includes(vues.get(cle) ?? '')).map(([, x]) => x.nom));
  for (const espace of Object.keys(e.etats)) if (espace !== 'fil') interdits.set(espace, `the space ${espace}`);
  for (const [cle, x] of Object.entries(fil.participants)) {
    interdits.set(cle, `the key ${cle}`);
    const vue = vues.get(cle);
    if (vue !== 'cache' && vue !== 'silhouette') continue;
    interdits.set(x.pid, `the public id of ${cle}, which is not shown`);
    if (vue === 'cache') for (const ep of Object.values(fil.episodes)) if (Object.hasOwn(ep.alias, cle)) interdits.set(ep.alias[cle]!, `the alias of ${cle}, which is hidden`);
    // A name someone shown also bears tells nothing. One or two letters, or a word in lower case, would match any text.
    if (x.nom.length > 2 && !montres.has(x.nom)) noms.push({ nom: x.nom, motif: new RegExp(`(?<![\\p{L}\\p{N}])${x.nom.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u') });
  }
  return (piece) => {
    let trouve: string | null = null;
    contient(piece, (t) => {
      trouve = interdits.get(t) ?? noms.filter((n) => n.motif.test(t)).map((n) => `the name of someone who is not shown (${n.nom})`)[0] ?? null;
      return trouve !== null;
    });
    return trouve;
  };
}

/** The value a plug gives, or why it gives none. */
function brancher(e: EntreesVue, fil: EtatFil, champ: string, branche: EtatFil['artefacts'][string]['branches'][string]): { valeur: unknown } | { faute: string } {
  if ('compteur' in branche) {
    const c = elementDe(e.preparation, 'compteur', branche.compteur);
    return c?.donnees.aux_joueurs ? { valeur: de(fil.compteurs, c.cle)?.valeur ?? 0 } : { faute: `${champ}: the counter ${branche.compteur} is not for the players` };
  }
  const episode = de(fil.episodes, branche.episode);
  const module = episode && e.regles.modules.get(episode.module);
  const donnee = de(module?.publie as Record<string, NonNullable<ModuleSeance['publie']>[string]> | undefined, branche.donnee);
  if (!episode || !module || !donnee) return { faute: `${champ}: nothing publishes ${branche.donnee} in ${branche.episode}` };
  const l = lecture(e.etats, e.regles, module.cle);
  const etat = l.etat(`episode:${branche.episode}`);
  if (etat === undefined) return { faute: `${champ}: the episode ${branche.episode} has no state` };
  const lu = donnee.schema.safeParse(donnee.lire(etat, l));
  return lu.success ? { valeur: lu.data } : { faute: `${champ}: ${lu.error.issues[0]!.message}` };
}

/**
 * The state a copy of a display receives (§ 7.7): what is written, each plugged field replaced by what it follows. A plug
 * that gives nothing readable leaves the value last written. The players' copy never has the fields kept for the GM.
 */
export function etatArtefact(e: EntreesVue, cle: string, pour: 'table' | 'mj'): { etat: Record<string, unknown>; fautes: string[] } | null {
  const fil = lecture(e.etats, e.regles, MODULE_FIL).etat<EtatFil>('fil');
  const a = artefactDe(e.preparation, cle);
  if (!fil || !a) return null;
  const { etat, branches } = etatTenu(a.manifeste, de(fil.artefacts, cle));
  const complet: Record<string, unknown> = { ...etat };
  const fautes: string[] = [];
  for (const [champ, branche] of Object.entries(branches)) {
    let lu: { valeur: unknown } | { faute: string };
    try { lu = brancher(e, fil, champ, branche); } catch (x) { lu = { faute: `${champ}: ${x instanceof Error ? x.message : String(x)}` }; }
    const schema = de(a.manifeste.etat?.properties, champ);
    const faute = 'faute' in lu ? lu.faute : schema === undefined ? `${champ}: not a field of the display` : fauteDeSchema(schema, lu.valeur);
    if (faute === null && 'valeur' in lu) complet[champ] = lu.valeur; else fautes.push(`${cle}: ${faute}`);
  }
  return { etat: pour === 'mj' ? complet : etatPourLaTable(a.manifeste, complet), fautes };
}

/** Builds what the players' screen shows, and what the GM is told of it. */
export function construireVue(e: EntreesVue): VueConstruite {
  const { preparation: p, regles, etats, calme = false } = e;
  const medias: Record<string, string> = {};
  const fautes: string[] = [];
  const l = lecture(etats, regles, MODULE_FIL);
  const fil = l.etat<EtatFil>('fil');
  const vide = (vue: VueRendue): VueTable => ({ v: 1, vue, calques: {}, annuaire: {}, efface: [], calme });
  if (!fil) return { vue: vide(rien), medias, raisons: {}, fautes };

  const vues = vuesDesEpisodes(e, fil);
  const secret = garde(e, fil, vues);
  const media = (cle: string | null | undefined): string | null => {
    if (cle === null || cle === undefined || (p.fichiers !== undefined && de(p.fichiers, cle) === undefined)) return null;
    const jeton = jetonMedia(fil.sel, cle);
    medias[jeton] = cle;
    return jeton;
  };
  const portrait = (participant: string): string | null => media(p.portrait?.(participant, l));

  /**
   * The picture the setting of a scene shows. Never another one: a picture the GM did not mean to show alone is not chosen here,
   * and a surprise stays one until it was shown.
   */
  const imageDeScene = (cle: string | null): string | null => {
    const scene = p.scenes.find((s) => s.cle === cle);
    for (const e of (scene && miseEnPlaceDe(p, scene)?.donnees.effets) ?? []) {
      if (e.effet !== 'montrer' || !('vue' in e) || e.vue.genre !== 'image') continue;
      const { image } = e.vue;
      const surprise = elementsDe(p, 'image').some((x) => x.donnees.fichier === image && x.donnees.surprise);
      return surprise && de(fil.ecran.vus, image) === undefined ? null : media(image);
    }
    return null;
  };
  const ouvrirImage = (i: ImageVue, sceneDeLEpisode: string | null): string | null => {
    if ('participant' in i) return ['cache', 'silhouette'].includes(vues.get(i.participant) ?? '') ? null : portrait(i.participant);
    if ('fiche' in i) return media(de(p.fiches, i.fiche)?.portrait);
    return 'fichier' in i ? media(i.fichier) : imageDeScene(i.scene ?? sceneDeLEpisode);
  };

  /** What an episode shows, made by its module: pure JSON, or nothing when it cannot leave. */
  const episode = (cle: string, ou: string): Extract<VueRendue, { genre: 'episode' }> | null => {
    const listee = de(fil.episodes, cle);
    const module = listee && regles.modules.get(listee.module);
    const lm = module && lecture(etats, regles, module.cle);
    const etat = lm?.etat(`episode:${cle}`);
    // A prepared episode may be on the screen before it is opened: nothing to show yet, and nothing wrong.
    if (!module || !lm || etat === undefined) return null;
    try {
      const brut = JSON.parse(JSON.stringify(module.vue(etat, lm) ?? null)) as unknown;
      // A module that shows nothing publishes nothing. What it shows leaves only through the schema it published (§ 8.2).
      if (brut === null) return { genre: 'episode', module: module.cle, donnees: null };
      if (module.schemaVue === undefined) { fautes.push(`${ou}: ${module.cle} publishes no schema of what it shows`); return null; }
      const lu = module.schemaVue.safeParse(brut);
      if (!lu.success) {
        const i = lu.error.issues[0]!;
        fautes.push(`${ou}: ${module.cle} shows what its schema does not hold: /${i.path.join('/')} ${i.message}`);
        return null;
      }
      const donnees = JSON.parse(JSON.stringify(lu.data ?? null)) as unknown;
      const demandees = module.images?.(etat, lm) ?? {};
      const vu = secret([donnees, Object.keys(demandees)]);
      if (vu === null) {
        const images = Object.fromEntries(Object.entries(demandees).flatMap(([nom, liste]) => {
          for (const i of liste) { const m = ouvrirImage(i, listee!.scene); if (m !== null) return [[nom, m]]; }
          return [];
        }));
        return { genre: 'episode', module: module.cle, donnees, ...(Object.keys(images).length > 0 ? { images } : {}) };
      }
      fautes.push(`${ou}: ${module.cle} would show ${vu}`);
    } catch (x) { fautes.push(`${ou}: ${module.cle}: ${x instanceof Error ? x.message : String(x)}`); }
    return null;
  };
  const compteur = (sur: string) => {
    const c = elementDe(p, 'compteur', sur);
    if (!c?.donnees.aux_joueurs) return null;
    const range = de(fil.compteurs, c.cle);
    const par = Object.fromEntries(Object.entries(c.donnees.pour === 'participant' ? range?.par ?? {} : {}).flatMap(([cle, n]) => {
      const nom = c.donnees.sauf?.some((s) => s.participant === cle) ? null : nomPublic(l, p, cle);
      return nom === null ? [] : [[nom, n] as const];
    }));
    return { genre: 'compteur' as const, nom: c.donnees.nom, presentation: c.donnees.presentation, valeur: range?.valeur ?? 0, ...(c.donnees.pour === 'participant' ? { par } : {}) };
  };

  const rendreVue = (vue: Vue): VueRendue => {
    switch (vue.genre) {
      case 'rien': return rien;
      case 'image': { const m = media(vue.image); return m === null ? rien : { genre: 'image', media: m, titre: vue.titre ?? null }; }
      case 'portrait': {
        const m = vue.participant !== undefined ? portrait(vue.participant) : media(de(p.fiches, vue.fiche!)?.portrait);
        return m === null ? rien : { genre: 'portrait', media: m };
      }
      case 'titre': return { genre: 'titre', texte: vue.texte, sous_titre: vue.sous_titre ?? null };
      case 'compteur': return compteur(vue.sur) ?? rien;
      case 'carte': return { genre: 'carte', carte: vue.carte };
      case 'episode': return episode(vue.episode, 'vue') ?? rien;
      case 'artefact': {
        const lu = etatArtefact(e, vue.artefact, 'table');
        if (!lu) return rien;
        fautes.push(...lu.fautes);
        const etat = JSON.parse(JSON.stringify(lu.etat)) as Record<string, unknown>;
        const vu = secret([etat, vue.reglages]);
        if (vu === null) return { genre: 'artefact', artefact: vue.artefact, reglages: vue.reglages, etat };
        fautes.push(`vue: ${vue.artefact} would show ${vu}`);
        return rien;
      }
      // What a tool draws is public by the rule of the tool, applied where its data are made: a place that bears the name of
      // someone hidden stays a place of the map. The guard above is for what the session itself could say of its participants.
      case 'outil': {
        const deplacee = e.direct && e.direct.sur === empreinte(vue) ? rendreOutil(p, vue.module, e.direct.reglages) : null;
        const rendu = deplacee && 'nom' in deplacee ? deplacee : rendreOutil(p, vue.module, vue.reglages);
        if (deplacee && 'faute' in deplacee) fautes.push(`vue: ${vue.module}, live: ${deplacee.faute}`);
        if ('nom' in rendu) return { genre: 'outil', module: vue.module, nom: rendu.nom, donnees: rendu.donnees };
        fautes.push(`vue: ${vue.module}: ${rendu.faute}`);
        return rien;
      }
    }
  };
  const rendreCalque = (cle: string, c: Calque): CalqueRendu | null => {
    switch (c.genre) {
      case 'suivi': {
        const jalon = de(fil.suivis, c.suivi)?.jalon;
        const j = jalon === undefined ? undefined : elementDe(p, 'jalon', jalon);
        return j ? { genre: 'suivi', nom: j.donnees.nom, media: media(j.donnees.image) } : null;
      }
      case 'compteur': return compteur(c.sur);
      case 'alerte': case 'annonce': return c;
      case 'episode': return episode(c.episode, `calques.${cle}`);
    }
  };

  let vue = rendreVue(fil.ecran.vue);
  // A display is alone (§ 8.2). So is a portrait, even when its picture is missing: nothing may show around it, but the alert, which
  // is laid over everyone and names nobody.
  if (fil.ecran.vue.genre === 'artefact') return { vue: vide(vue), medias, raisons: {}, fautes };
  const seul = fil.ecran.vue.genre === 'portrait';

  const calques: Record<string, CalqueRendu> = {};
  for (const [cle, c] of Object.entries(fil.ecran.calques)) {
    if (seul && c.genre !== 'alerte') continue;
    const vu = secret(cle);
    const rendu = vu === null ? rendreCalque(cle, c) : null;
    if (vu !== null) fautes.push(`calques: a layer is named after ${vu}`);
    if (rendu) calques[cle] = rendu;
  }
  // The waiting screen: the picture the GM chose, the name of the universe, the title of the session. The words step aside for what is
  // laid over them, but the alert; the picture stays.
  if (fil.ecran.vue.genre === 'rien' && p.attente) {
    const libre = Object.values(calques).every((c) => c.genre === 'alerte');
    const dit = (t: string | null): string | null => {
      const vu = t === null ? null : secret(t);
      if (vu !== null) fautes.push(`vue: the waiting screen would show ${vu}`);
      return vu === null && libre ? t : null;
    };
    const [univers, seance] = [dit(p.attente.univers), dit(p.attente.seance)];
    const image = media(elementsDe(p, 'image').find((e) => e.donnees.attente === true && !e.donnees.surprise)?.donnees.fichier);
    if (univers !== null || seance !== null || image !== null) vue = { genre: 'rien', attente: { titre: univers ?? seance, sous_titre: univers === null ? null : seance, media: image } };
  }
  // The register holds those the view names, and no one else: a list of everyone would tell who is still to come. Someone on
  // the side of the players has their name; an opponent has theirs as soon as the GM made them visible, never as a silhouette.
  const annuaire: VueTable['annuaire'] = {};
  const nommer = (ref: string): boolean => {
    for (const [cle, x] of Object.entries(fil.participants)) {
      const alias = Object.values(fil.episodes).some((ep) => ep.alias[cle] === ref);
      if (x.pid === ref && !['cache', 'silhouette'].includes(vues.get(cle) ?? '')) {
        const nomme = vues.get(cle) === 'portrait' || coteJoueurs(p, { cle, genre: x.genre }, l.etat(`entite:${cle}`));
        annuaire[ref] = { nom: nomme ? x.nom : null, media: portrait(cle) };
      }
      else if (alias && vues.get(cle) !== 'cache') annuaire[ref] = { nom: null, media: null };
    }
    return false;
  };
  contient([vue, calques], nommer);
  const raisons = retraits(calques);
  return { vue: { v: 1, vue, calques, annuaire, efface: Object.keys(raisons), calme }, medias, raisons, fautes };
}

/** What the players' screen receives (§ 8.2), and nothing else. */
export const vueTable = (e: EntreesVue): VueTable => construireVue(e).vue;
