// What the notes of a scene show, worked out from the preparation and the thread: pure functions, no component, no access.
//
// The rules of the session stay in the core (`src/outils/table/seance/`): nothing here decides what a gesture writes. What is
// here is what the SCREEN needs: how a scene is cut, which ways are open, what a find comes from, what to remind of. The two
// functions that follow a key (`elementDe`, `miseEnPlaceDe`) say the same as those of `effets.ts`, which is not imported: it
// brings the whole core and its schemas into a page that only reads.
import type { Approche, DonneesSocle, GenreSocle } from '../../../../../../src/outils/table/seance/elements';
import type { EtatFil, JetDemande, Vue } from '../../../../../../src/outils/table/seance/types-fil';
import { sansSeuil } from '../../../../../../src/outils/table/seance/liens';
import { titreDeFichier } from '../../../../../../src/outils/table/seance/nommer';
import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import type { FichierPrepare, PreparationJouee, SceneJouee, SonPrepare } from '../donnees/port';

export type { Approche };

/** An element of one genre of the core, its data under their type (checked by the server or the package, never here). */
export type ElementNote<G extends GenreSocle> = Omit<ElementPaquet, 'donnees'> & { donnees: DonneesSocle[G] };
type Preparation = Pick<PreparationJouee, 'scenes' | 'elements' | 'participants' | 'artefacts' | 'fichiers' | 'fiches'>;

const de = <T,>(o: Readonly<Record<string, T>> | undefined, cle: string): T | undefined => (o !== undefined && Object.hasOwn(o, cle) ? o[cle] : undefined);

// ───────────────────────────────────────────────────────────── following a key

/** The elements of one genre, in the order of the preparation. */
export const elementsDe = <G extends GenreSocle>(p: Preparation, genre: G): ElementNote<G>[] => p.elements.filter((e) => e.genre === genre) as unknown as ElementNote<G>[];

/** The element a key names; inside a side scenario (`depuis` has its prefix) a bare key first means the one of that scenario. */
export function elementDe<G extends GenreSocle>(p: Preparation, genre: G, cle: string, depuis = ''): ElementNote<G> | undefined {
  const point = depuis.indexOf('.');
  const tous = elementsDe(p, genre);
  return (point > 0 ? tous.find((e) => e.cle === `${depuis.slice(0, point)}.${cle}`) : undefined) ?? tous.find((e) => e.cle === cle);
}

const surnom = (texte: string): string => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** A key made readable, for what the preparation names by its key alone: `ambiance-du-quai`, « Ambiance du quai ». */
export const nomDeCle = (cle: string): string => {
  const mots = cle.slice(cle.lastIndexOf('.') + 1).replace(/[-_]+/g, ' ').trim();
  return mots.charAt(0).toUpperCase() + mots.slice(1);
};

const fichiersDe = (p: Preparation): FichierPrepare[] => [...p.scenes.flatMap((s) => s.fichiers), ...(p.fichiers ?? [])];
/** The file a key names, wherever the preparation lists it. */
export const fichierDe = (p: Preparation, cle: string): FichierPrepare | undefined => fichiersDe(p).find((f) => f.cle === cle);

/**
 * Who a lore sheet is about: what the preparation says of the sheets it cites (`fiches`: the name online, the picture online and
 * in the app). Where it says nothing (a package carries no name), the name and the picture are those of a file that bears the
 * very name of the sheet, else the name is read from the key. What is shown to the players goes by the key (`montrer`, a
 * portrait), never by this guess.
 */
export function personneDe(p: Preparation, fiche: string): { nom: string; media: string | null } {
  const dite = de(p.fiches, fiche);
  const f = fichiersDe(p).find((x) => surnom(x.nom) === fiche);
  return { nom: dite?.nom ?? f?.nom ?? fiche.split('-').map(nomDeCle).join(' '), media: dite?.portrait ?? f?.media ?? null };
}

/** The picture of a participant: the one the preparation says, else a file that bears their name, as for a lore sheet. */
export const portraitDe = (p: Preparation, nom: string): string | null =>
  p.participants.find((x) => x.nom === nom)?.portrait ?? fichiersDe(p).find((f) => surnom(f.nom) === surnom(nom))?.media ?? null;
/** The name of a sound: the one its scene says, else the name of its file when the preparation lists it, else its key. */
export const nomSon = (p: Preparation, cle: string): string =>
  p.scenes.flatMap((s) => s.sons).find((x) => x.cle === cle)?.nom ?? fichierDe(p, cle)?.nom ?? nomDeCle(cle);

/** The name of a participant, in play or only expected. */
export const nomParticipant = (p: Preparation, fil: EtatFil, cle: string): string => de(fil.participants, cle)?.nom ?? p.participants.find((x) => x.cle === cle)?.nom ?? nomDeCle(cle);

// ───────────────────────────────────────────────────────────── the scenes

/** The scenes in the order they are played. */
export const scenesDe = (p: Preparation): SceneJouee[] => [...p.scenes].sort((a, b) => a.position - b.position);
/** The number on the seal of a scene: its place in the session, from 1. */
export const numeroDe = (p: Preparation, cle: string): number => scenesDe(p).findIndex((s) => s.cle === cle) + 1;

const dansLaScene = <G extends GenreSocle>(p: Preparation, genre: G, scene: SceneJouee): ElementNote<G>[] =>
  (scene.section === null ? [] : elementsDe(p, genre).filter((e) => e.section === scene.section));

/** The starting setting of a scene: the action marked `mise_en_place` in its section. */
export const miseEnPlaceDe = (p: Preparation, scene: SceneJouee): ElementNote<'action'> | undefined =>
  dansLaScene(p, 'action', scene).filter((a) => a.donnees.mise_en_place === true).sort((a, b) => a.position - b.position)[0];
/** The actions of a scene the GM triggers with a key. */
export const actionsDe = (p: Preparation, scene: SceneJouee): ElementNote<'action'>[] => dansLaScene(p, 'action', scene).filter((a) => a.donnees.mise_en_place !== true);
export const trouvaillesDe = (p: Preparation, scene: SceneJouee): ElementNote<'trouvaille'>[] => dansLaScene(p, 'trouvaille', scene);

// ───────────────────────────────────────────────────────────── the pictures and the sounds

/** A picture that can be shown: the key of its file, its title, and whether the scene keeps it as a surprise. */
export interface ImageNote { fichier: string; titre: string; surprise: boolean; media: string | null }

/** The picture a key names: an element `image`, else a file of the library. A file any scene keeps as a surprise is one. */
export function imageDe(p: Preparation, cle: string, depuis?: string): ImageNote {
  const e = elementDe(p, 'image', cle, depuis);
  const fichier = e?.donnees.fichier ?? cle;
  const f = fichierDe(p, fichier);
  return {
    fichier, titre: e?.donnees.titre ?? (f ? titreDeFichier(f.nom) : nomDeCle(fichier)), media: f?.media ?? null,
    surprise: elementsDe(p, 'image').some((x) => x.donnees.fichier === fichier && x.donnees.surprise),
  };
}
export const imagesDe = (p: Preparation, scene: SceneJouee): ImageNote[] => dansLaScene(p, 'image', scene).map((e) => imageDe(p, e.cle, e.cle));
/** The picture launching the scene shows: that of a scene that is not cut into places. */
export function imageDeDepart(p: Preparation, scene: SceneJouee): ImageNote | null {
  const action = miseEnPlaceDe(p, scene);
  const effet = action?.donnees.effets.find((e) => e.effet === 'montrer' && e.vue.genre === 'image');
  return effet?.effet === 'montrer' && effet.vue.genre === 'image' ? imageDe(p, effet.vue.image, action!.cle) : null;
}
/** Whether showing it must be asked first: a surprise the players have not seen. */
export const aConfirmer = (image: ImageNote, fil: EtatFil): boolean => image.surprise && de(fil.ecran.vus, image.fichier) !== true;
export const imageMontree = (image: ImageNote, fil: EtatFil): boolean => fil.ecran.vue.genre === 'image' && fil.ecran.vue.image === image.fichier;

/** The sounds offered at a place: those it names and the favourites of the scene; the whole scene's when it names none. */
export function sonsDe(p: Preparation, scene: SceneJouee, nommes: readonly string[]): SonPrepare[] {
  const cles = new Set([...nommes, ...dansLaScene(p, 'son', scene).filter((s) => s.donnees.favori).map((s) => s.donnees.son)]);
  return nommes.length === 0 ? scene.sons : [...cles].map((cle) => scene.sons.find((s) => s.cle === cle) ?? p.scenes.flatMap((s) => s.sons).find((s) => s.cle === cle)).filter((s) => s !== undefined);
}
/** Whether the session asks for this sound now. A one-shot sound leaves no state: it is never « playing ». */
export const sonJoue = (son: SonPrepare, fil: EtatFil): boolean => (son.lecture === 'musique' ? fil.son.musique?.son === son.cle : son.lecture === 'fond' && Object.hasOwn(fil.son.fonds, son.cle));

// ───────────────────────────────────────────────────────────── what launching a scene does

/** What the setting of a scene will do, in a few lines, and the surprise it would show (`null`: none, or already seen). */
export function direMiseEnPlace(p: Preparation, fil: EtatFil, scene: SceneJouee): { lignes: string[]; surprise: ImageNote | null } {
  const action = miseEnPlaceDe(p, scene);
  const images: string[] = [];
  const sons: string[] = [];
  const compteurs: string[] = [];
  let autres = 0;
  let surprise: ImageNote | null = null;
  for (const e of action?.donnees.effets ?? []) {
    if (e.effet === 'montrer' && e.vue.genre === 'image') {
      const image = imageDe(p, e.vue.image, action!.cle);
      if (aConfirmer(image, fil)) surprise = image;
      images.push(aConfirmer(image, fil) ? 'surprise, à confirmer' : image.titre);
    } else if (e.effet === 'son' && e.actif !== false) sons.push(nomSon(p, e.son));
    else if (e.effet === 'compteur') compteurs.push(elementDe(p, 'compteur', e.sur, action!.cle)?.donnees.nom ?? nomDeCle(e.sur));
    else autres += 1;
  }
  const ligne = (nom: string, liste: string[]): string[] => (liste.length === 0 ? [] : [`${nom} : ${[...new Set(liste)].join(', ')}`]);
  return {
    surprise,
    lignes: [...ligne('Image', images), ...ligne('Sons', sons), ...ligne('Compteurs', compteurs), ...(autres > 0 ? [`Et ${autres} autre${autres > 1 ? 's' : ''} réglage${autres > 1 ? 's' : ''}.`] : [])],
  };
}

// ───────────────────────────────────────────────────────────── how a scene is cut

/** What one opens at a place: a passage to get through, or someone to meet. */
export type Poste = { genre: 'obstacle'; cle: string; element: ElementNote<'obstacle'> } | { genre: 'hote'; cle: string; element: ElementNote<'hote'> };

/** A place or a time of a scene: a `moment`, or what the scene holds outside of its moments. */
export interface Lieu {
  /** The key of the moment; what has none is named with a tilde, which no key of an element holds. */
  cle: string;
  titre: string;
  moment: ElementNote<'moment'> | null;
  postes: Poste[];
  issues: ElementNote<'issue'>[];
  rappels: ElementNote<'rappel'>[];
  /** Nothing was cut out for this place: the part of the text of the scene that is about it, as the server rendered it. */
  texte?: TexteCoupe;
}
/** One heading of a text: what is said to the players (its quoted blocks), and what stays with the GM. */
export interface TexteCoupe { titre: string | null; lire: string; reste: string }
export const LIEU_SCENE = '~scene';
export const LIEU_ISSUES = '~issues';
export const LIEU_A_PART = '~a-part';

const poste = (genre: Poste['genre']) => (element: ElementNote<'obstacle'> | ElementNote<'hote'>): Poste => ({ genre, cle: element.cle, element }) as Poste;

const VIDES = new Set(['br', 'hr', 'img', 'input', 'wbr', 'source', 'col']);
/** The blocks a rendered text is made of, whole: what is inside one (a list, a block of the GM) is never cut. */
function blocsDe(html: string): { balise: string; html: string }[] {
  const blocs: { balise: string; html: string }[] = [];
  let [niveau, debut, balise] = [0, 0, ''];
  const poser = (fin: number) => { const x = html.slice(debut, fin); if (x.trim() !== '') blocs.push({ balise, html: x.trim() }); debut = fin; balise = ''; };
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi)) {
    const nom = m[2]!.toLowerCase();
    if (VIDES.has(nom)) continue;
    if (m[1] === '') {
      if (niveau === 0) { poser(m.index); balise = nom; }
      niveau += 1;
    } else if (niveau > 0 && (niveau -= 1) === 0) poser(m.index + m[0].length);
  }
  poser(html.length);
  return blocs;
}
/**
 * The text of a scene nothing was cut out of, cut at its headings: one moment each, when there are two at least (the highest level
 * that has two). In each, a quoted block is what is read aloud: Markdown has no other mark for it, and a quote inside a block of
 * the GM stays theirs. Nothing is lost: what is neither goes to the GM.
 */
export function couperTexte(html: string): TexteCoupe[] {
  const blocs = blocsDe(html);
  const niveau = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].find((h) => blocs.filter((b) => b.balise === h).length > 1);
  const parts: { titre: string | null; blocs: typeof blocs }[] = [{ titre: null, blocs: [] }];
  for (const b of blocs) if (b.balise === niveau) parts.push({ titre: texteDuHtml(b.html), blocs: [] }); else parts.at(-1)!.blocs.push(b);
  if (parts.length > 1 && parts[0]!.blocs.length === 0) parts.shift();
  const coller = (l: typeof blocs) => l.map((b) => b.html).join('');
  return parts.map((x) => ({
    titre: x.titre, reste: coller(x.blocs.filter((b) => b.balise !== 'blockquote')),
    lire: coller(x.blocs.filter((b) => b.balise === 'blockquote')).replace(/<\/?blockquote\b[^>]*>/gi, ''),
  }));
}
/** What is read aloud, for the screen the players look at: no roll, no link, no key. */
export const lirePourJoueurs = (html: string): string => html
  .replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, '')
  .replace(/<span class="lien-seance"[^>]*?(?: data-seuil="(\d+)")?>([\s\S]*?)<\/span>/g, (_t, seuil: string | undefined, mots: string) => (seuil === undefined ? mots : sansSeuil(mots, Number(seuil))))
  .replace(/<\/?a\b[^>]*>/gi, '').replace(/<img\b[^>]*>/gi, '');

/**
 * The places of a scene, in order: its moments, before them what the scene holds outside of any moment, after them its ways
 * out when no moment presents them, and last the people of a side scenario that no scene carries. Never empty.
 */
export function lieuxDe(p: Preparation, scene: SceneJouee): Lieu[] {
  const moments = dansLaScene(p, 'moment', scene);
  const issues = dansLaScene(p, 'issue', scene);
  const rappels = dansLaScene(p, 'rappel', scene);
  const obstacles = dansLaScene(p, 'obstacle', scene);
  const hotes = dansLaScene(p, 'hote', scene);
  const momentDe = (e: { cle: string; donnees: { moment?: string } }): string | null => {
    const m = e.donnees.moment === undefined ? undefined : elementDe(p, 'moment', e.donnees.moment, e.cle);
    return m && moments.includes(m) ? m.cle : null;
  };
  const postesDe = (cle: string | null, hotesDabord: boolean): Poste[] => {
    const deux = [obstacles.filter((e) => momentDe(e) === cle).map(poste('obstacle')), hotes.filter((e) => momentDe(e) === cle).map(poste('hote'))];
    return (hotesDabord ? deux.reverse() : deux).flat();
  };
  const rappelsDe = (cle: string | null) => rappels.filter((r) => [null, cle].includes(momentDe(r)));
  const lieux: Lieu[] = moments.map((m) => ({
    cle: m.cle, titre: m.donnees.titre, moment: m, postes: postesDe(m.cle, m.donnees.presentation === 'hotes'),
    issues: m.donnees.presentation === 'issues' ? issues : [], rappels: rappelsDe(m.cle),
  }));
  const libres = postesDe(null, false);
  if (lieux.length === 0 || libres.length > 0) lieux.unshift({ cle: LIEU_SCENE, titre: 'La scène', moment: null, postes: libres, issues: [], rappels: rappelsDe(null) });
  // Without a passage nor a moment, the text is all there is: its own headings are the moments.
  if (lieux[0]!.cle === LIEU_SCENE && lieux[0]!.postes.length === 0) {
    lieux.splice(0, 1, ...couperTexte(scene.html).map((texte, i): Lieu => ({ ...lieux[0]!, cle: i === 0 ? LIEU_SCENE : `${LIEU_SCENE}-${i + 1}`, titre: texte.titre ?? 'La scène', texte })));
  }
  if (issues.length > 0 && !lieux.some((l) => l.issues.length > 0)) lieux.push({ cle: LIEU_ISSUES, titre: 'La suite', moment: null, postes: [], issues, rappels: [] });
  const aPart = [...elementsDe(p, 'obstacle').filter((e) => e.section === null).map(poste('obstacle')), ...elementsDe(p, 'hote').filter((e) => e.section === null).map(poste('hote'))];
  if (aPart.length > 0) lieux.push({ cle: LIEU_A_PART, titre: 'À part', moment: null, postes: aPart, issues: [], rappels: [] });
  return lieux;
}

/** Whether the scene has anything written at all: its text, or an element of its section. */
export const aDesNotes = (p: Preparation, scene: SceneJouee): boolean => texteDuHtml(scene.html) !== '' || (scene.section !== null && p.elements.some((e) => e.section === scene.section));

/** The name on the step of a post: the title of a passage, the part someone plays here, else who they are. */
export const nomDuPoste = (p: Preparation, x: Poste): string => (x.genre === 'obstacle' ? x.element.donnees.titre : x.element.donnees.fonction ?? personneDe(p, x.element.donnees.fiche).nom);

// ───────────────────────────────────────────────────────────── the ways

export const trouvee = (fil: EtatFil, cle: string): boolean => Object.hasOwn(fil.trouvailles, cle);

/** Where a way stands: by itself, by a roll (its threshold today), or shut, and by what. */
export type EtatFacon =
  | { type: 'libre' }
  | { type: 'jet'; jet: JetDemande; /** What moved the threshold, when something did. */ grace: string[] }
  | { type: 'fermee'; manquent: ElementNote<'trouvaille'>[]; /** The stages it waits for. */ jalons: { suivi: string; nom: string }[] };

/** The threshold of a roll with what they hold: of the variants that hold, the one that asks for the most. */
export function seuilDe(p: Preparation, fil: EtatFil, jet: NonNullable<Approche['jet']>, depuis: string): { seuil: number; grace: string[] } {
  const tenues = (parmi: readonly string[]) => parmi.map((c) => elementDe(p, 'trouvaille', c, depuis)).filter((t) => t !== undefined && trouvee(fil, t.cle)).map((t) => t!.donnees.nom);
  const valables = (jet.variantes ?? []).filter((v) => tenues(v.si.parmi).length >= v.si.trouvailles).sort((a, b) => b.si.trouvailles - a.si.trouvailles);
  return valables[0] ? { seuil: valables[0].seuil, grace: tenues(valables[0].si.parmi) } : { seuil: jet.seuil, grace: [] };
}

export function etatFacon(p: Preparation, fil: EtatFil, a: Approche, depuis: string): EtatFacon {
  if (a.a_jalon) {
    const jalons = a.a_jalon.map((c) => elementDe(p, 'jalon', c, depuis)).filter((j) => j !== undefined);
    const suiviDe = (j: ElementNote<'jalon'>) => elementDe(p, 'suivi', j.donnees.suivi, j.cle);
    if (!jalons.some((j) => de(fil.suivis, suiviDe(j)?.cle ?? j.donnees.suivi)?.jalon === j.cle)) {
      return { type: 'fermee', manquent: [], jalons: jalons.map((j) => ({ suivi: suiviDe(j)?.donnees.titre ?? nomDeCle(j.donnees.suivi), nom: j.donnees.nom })) };
    }
  }
  const manquent = (a.ouverte_par ?? []).map((c) => elementDe(p, 'trouvaille', c, depuis)).filter((t) => t !== undefined && !trouvee(fil, t.cle)) as ElementNote<'trouvaille'>[];
  if (a.ouverte_par && manquent.length === 0) return { type: 'libre' };
  if (a.jet) {
    const { variantes: _, ...jet } = a.jet;
    const { seuil, grace } = seuilDe(p, fil, a.jet, depuis);
    return { type: 'jet', jet: { ...jet, seuil }, grace };
  }
  return manquent.length > 0 ? { type: 'fermee', manquent, jalons: [] } : { type: 'libre' };
}

const RANGS: Record<EtatFacon['type'], number> = { libre: 0, jet: 1, fermee: 2 };
/** The ways of a post with their state: what is open first, then what is rolled, then what is shut; each in the order written. */
export const faconsTriees = (p: Preparation, fil: EtatFil, facons: readonly Approche[], depuis: string): { facon: Approche; etat: EtatFacon }[] =>
  facons.map((facon) => ({ facon, etat: etatFacon(p, fil, facon, depuis) })).sort((a, b) => RANGS[a.etat.type] - RANGS[b.etat.type]);

export const marqueDe = (fil: EtatFil, element: string, facon: string): 'reussi' | 'rate' | null => de(de(fil.marques, element), facon) ?? null;

/** A passage is behind them once one of its ways is marked as passed; open when a way asks no roll. */
export function etatPoste(p: Preparation, fil: EtatFil, x: Poste): 'a-venir' | 'libre' | 'faite' {
  const facons = x.element.donnees.approches ?? [];
  if (facons.some((a) => marqueDe(fil, x.cle, a.cle) === 'reussi')) return 'faite';
  return x.genre === 'obstacle' && facons.some((a) => etatFacon(p, fil, a, x.cle).type === 'libre') ? 'libre' : 'a-venir';
}
/** Someone who gave what they had: one of the finds their ways lead to is held. */
export const aDonne = (p: Preparation, fil: EtatFil, h: ElementNote<'hote'>): boolean =>
  (h.donnees.approches ?? []).some((a) => a.reussi?.trouvaille !== undefined && trouvee(fil, elementDe(p, 'trouvaille', a.reussi.trouvaille, h.cle)?.cle ?? a.reussi.trouvaille));

/** The label of a roll without its number: what the GM wrote, else the key made readable. */
export const nomDuJet = (jet: JetDemande): string => jet.libelle ?? nomDeCle(jet.cle);
/** What the key of a roll says: « Réparation 8 ». */
export const direJet = (jet: JetDemande): string => `${nomDuJet(jet)} ${jet.seuil}`;

/** The place of a post in the session: what a link of the notes leads to. */
export interface Adresse { scene: string; lieu: string; poste: string | null }

/** Where an element is met: the scene of its section (`depuis` when no scene carries it), its place there. */
export function adresseDe(p: Preparation, cle: string, depuis: string): Adresse | null {
  const e = p.elements.find((x) => x.cle === cle);
  const scene = scenesDe(p).find((s) => (e?.section == null ? s.cle === depuis : s.section === e.section));
  const lieu = scene && lieuxDe(p, scene).find((l) => l.cle === cle || l.postes.some((x) => x.cle === cle) || l.issues.some((i) => i.cle === cle));
  return scene && lieu ? { scene: scene.cle, lieu: lieu.cle, poste: lieu.postes.some((x) => x.cle === cle) ? cle : null } : null;
}

/** How a find is had: every way, of anyone and of any passage, whose success gives it. */
export function commentLAvoir(p: Preparation, trouvaille: string, depuis: string): { qui: string; facon: string; adresse: Adresse }[] {
  const donne = (e: { cle: string; donnees: { approches?: Approche[]; ensuite?: Approche[] } }) => [...(e.donnees.approches ?? []), ...(e.donnees.ensuite ?? [])]
    .filter((a) => a.reussi?.trouvaille !== undefined && elementDe(p, 'trouvaille', a.reussi.trouvaille, e.cle)?.cle === trouvaille);
  const postes = [...elementsDe(p, 'hote').map(poste('hote')), ...elementsDe(p, 'obstacle').map(poste('obstacle'))];
  return postes.flatMap((x) => donne(x.element).flatMap((a) => {
    const adresse = adresseDe(p, x.cle, depuis);
    return adresse ? [{ qui: nomDuPoste(p, x), facon: a.libelle, adresse }] : [];
  }));
}

/** What a key of `mene` leads to: a way out (its scene), a scene, or an element of the notes. */
export function versQuoi(p: Preparation, vers: string, depuis: string, scene: string): { nom: string; adresse: Adresse } | null {
  const issue = elementDe(p, 'issue', vers, depuis);
  const cible = p.scenes.find((s) => s.cle === (issue?.donnees.vers_scene ?? vers));
  if (cible) return { nom: cible.titre, adresse: { scene: cible.cle, lieu: lieuxDe(p, cible)[0]!.cle, poste: null } };
  const e = elementDe(p, 'moment', vers, depuis) ?? elementDe(p, 'obstacle', vers, depuis) ?? elementDe(p, 'hote', vers, depuis);
  const adresse = e && adresseDe(p, e.cle, scene);
  if (!e || !adresse) return null;
  return { adresse, nom: 'titre' in e.donnees ? e.donnees.titre : nomDuPoste(p, poste('hote')(e as ElementNote<'hote'>)) };
}

// ───────────────────────────────────────────────────────────── the counters and the trackers

/** The trackers that serve in a scene, with their stages in order. */
export const suivisDe = (p: Preparation, scene: SceneJouee): { suivi: ElementNote<'suivi'>; jalons: ElementNote<'jalon'>[] }[] =>
  elementsDe(p, 'suivi').filter((s) => (s.donnees.scenes ? s.donnees.scenes.includes(scene.cle) : s.section === null || s.section === scene.section))
    .map((suivi) => ({ suivi, jalons: elementsDe(p, 'jalon').filter((j) => elementDe(p, 'suivi', j.donnees.suivi, j.cle)?.cle === suivi.cle) }));

/** The counters a scene moves or watches: those of its section, and those its trackers, its ways and its people name. */
export function compteursDe(p: Preparation, scene: SceneJouee): ElementNote<'compteur'>[] {
  const noms: [string, string][] = suivisDe(p, scene).flatMap(({ suivi }) => (suivi.donnees.jauge ? [[suivi.donnees.jauge, suivi.cle] as [string, string]] : []));
  for (const e of [...dansLaScene(p, 'obstacle', scene), ...dansLaScene(p, 'hote', scene)]) {
    const d = e.donnees as Partial<DonneesSocle['obstacle'] & DonneesSocle['hote']>;
    for (const a of [...(d.approches ?? []), ...(d.ensuite ?? [])]) for (const x of a.rate?.effets ?? []) noms.push([x.sur, e.cle]);
    for (const x of [d.suspect, d.remplir]) if (x) noms.push([x.sur, e.cle]);
  }
  const voulus = new Set([...dansLaScene(p, 'compteur', scene), ...noms.map(([cle, depuis]) => elementDe(p, 'compteur', cle, depuis))].map((c) => c?.cle));
  return elementsDe(p, 'compteur').filter((c) => voulus.has(c.cle));
}

/** The threshold a shared counter has reached, and the next one. `fort`: it is the last. Nothing while none is reached. */
export function seuilsAtteints(p: Preparation, fil: EtatFil, scene: SceneJouee): { cle: string; nom: string; valeur: number; texte: string; suivant: { a: number; texte: string } | null; fort: boolean }[] {
  return compteursDe(p, scene).filter((c) => c.donnees.pour === 'tous').flatMap((c) => {
    const valeur = de(fil.compteurs, c.cle)?.valeur ?? 0;
    const seuils = [...(c.donnees.seuils ?? [])].sort((a, b) => a.a - b.a);
    const atteint = seuils.filter((s) => s.a <= valeur).at(-1);
    const suivant = seuils.find((s) => s.a > valeur) ?? null;
    return atteint ? [{ cle: c.cle, nom: c.donnees.nom, valeur, texte: atteint.texte, suivant, fort: suivant === null }] : [];
  });
}

/** A signed number as it is written on a key: « +1 », « −2 ». */
export const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

/**
 * The participants of the evening who are still in play: those expected, in their order, then those who came along the way
 * (`attendu: false`: someone kept after a fight). Their kind is a word of a tool: the core cannot tell who the players play.
 */
export function presents(p: Preparation, fil: EtatFil): { cle: string; nom: string; attendu: boolean }[] {
  const rang = (cle: string) => { const i = p.participants.findIndex((x) => x.cle === cle); return i < 0 ? p.participants.length : i; };
  return Object.entries(fil.participants).filter(([, x]) => !x.retire && x.sorti === null && x.portee === 'seance')
    .map(([cle, x]) => ({ cle, nom: x.nom, attendu: rang(cle) < p.participants.length })).sort((a, b) => rang(a.cle) - rang(b.cle));
}

export const portraitMontre = (vue: Vue, fiche: string): boolean => vue.genre === 'portrait' && vue.fiche === fiche;

// ───────────────────────────────────────────────────────────── the search

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
/** The words of a rendered text, without its marks. */
export function texteDuHtml(html: string): string {
  return html.replace(/<\/?(?:p|li|ul|ol|h[1-6]|div|br|tr|td|th|table|blockquote)\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (tout, d?: string, h?: string, n?: string) => (n ? ENTITES[n.toLowerCase()] ?? tout : String.fromCodePoint(d ? Number(d) : parseInt(h!, 16))))
    .replace(/\s+/g, ' ').trim();
}

/** The fields of an element that are words, and not keys. */
const MOTS = new Set(['titre', 'lire', 'texte', 'libelle', 'precision', 'note', 'nom', 'nom_cache', 'sert', 'quoi', 'comment', 'fonction', 'question', 'reponse', 'voix', 'maniere', 'pousse', 'tait', 'faire', 'phrases', 'jouer', 'alerte', 'dit']);
function motsDe(v: unknown, champ = ''): string[] {
  if (typeof v === 'string') return MOTS.has(champ) ? [v] : [];
  if (Array.isArray(v)) return v.flatMap((x) => motsDe(x, champ));
  return typeof v === 'object' && v !== null ? Object.entries(v).flatMap(([k, x]) => motsDe(x, k)) : [];
}
/** The words of a place, and of what is open in it: who they name is who the band shows. */
export const motsDuLieu = (lieu: Lieu, poste: Poste | null): string =>
  [lieu.titre, ...(lieu.texte ? [texteDuHtml(`${lieu.texte.lire} ${lieu.texte.reste}`)] : []), ...motsDe([lieu.moment?.donnees, poste?.element.donnees, ...lieu.issues.map((i) => i.donnees)])].join(' ');
/** The actions a text already offers as keys: they are not offered twice. */
export const actionsCitees = (html: string): Set<string> => new Set([...html.matchAll(/data-lien="action" data-cle="([^"]*)"/g)].map((m) => m[1]!));

/** Letter by letter, without case nor accent: the same length as the text, so that a place in one is a place in the other. */
const plat = (texte: string): string => texte.split('').map((c) => (c.normalize('NFD')[0] ?? c).toLowerCase()[0] ?? c).join('').replace(/’/g, "'");

export interface Passage { scene: SceneJouee; adresse: Adresse; avant: string; mot: string; apres: string }
const AUTOUR = 42;

/** Every passage of the notes that holds these words, the scene in play first; two letters at least. */
export function chercher(p: Preparation, texte: string, courante: string | null): Passage[] {
  const cherche = plat(texte.trim().replace(/\s+/g, ' '));
  if (cherche.length < 2) return [];
  const scenes = scenesDe(p);
  return [...scenes.filter((s) => s.cle === courante), ...scenes.filter((s) => s.cle !== courante)].flatMap((scene) => {
    const places = lieuxDe(p, scene);
    const debut: Adresse = { scene: scene.cle, lieu: places[0]!.cle, poste: null };
    const lus = [
      { mots: scene.titre, adresse: debut }, ...(places.some((l) => l.texte)
        ? places.flatMap((l) => (l.texte ? [l.texte.titre ?? '', texteDuHtml(l.texte.lire), texteDuHtml(l.texte.reste)].filter(Boolean).map((mots) => ({ mots, adresse: { ...debut, lieu: l.cle } })) : []))
        : [{ mots: texteDuHtml(scene.html), adresse: debut }]),
      ...p.elements.filter((e) => scene.section !== null && e.section === scene.section).flatMap((e) => motsDe(e.donnees).map((mots) => ({ mots, adresse: adresseDe(p, e.cle, scene.cle) ?? debut }))),
    ];
    return lus.flatMap(({ mots, adresse }) => {
      const out: Passage[] = [];
      const ou = plat(mots);
      for (let i = ou.indexOf(cherche); i >= 0; i = ou.indexOf(cherche, i + cherche.length)) {
        const fin = i + cherche.length;
        // Cut between two words, when the passage has any.
        const avant = i > AUTOUR ? `… ${mots.slice(i - AUTOUR, i).replace(/^\S* /, '')}` : mots.slice(0, i);
        const apres = mots.length > fin + AUTOUR ? `${mots.slice(fin, fin + AUTOUR).replace(/ \S*$/, '')} …` : mots.slice(fin);
        out.push({ scene, adresse, mot: mots.slice(i, fin), avant, apres });
      }
      return out;
    });
  });
}
