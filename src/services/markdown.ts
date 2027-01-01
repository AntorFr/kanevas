import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';
import type Token from 'markdown-it/lib/token.mjs';

import { lireLien, verifierLien } from '../outils/table/seance/liens.js';

// Pure Markdown rendering (AD-113): no database, no side effect. Raw HTML is escaped
// (`html: false`); only `http`, `https` and `mailto` links are links, anything else stays text.
// The two links of a session (`jet:<key>:<number>`, `action:<key>`, session model § 7.4, § 7.6) are admitted and never
// become an `<a>`: they are rendered INERT and MARKED (`marqueLienSeance`), and the page of the session makes keys of them.
const PROTOCOLES_LIEN = /^(https?|mailto):/i;
/** The reference of a file of the media library in an image or a link (AD-117): `fichier:<id>`. */
const REFERENCE_FICHIER = /^fichier:([1-9]\d{0,14})$/;
/** The import's form, waiting for the file of that origin key (AD-111): `fichier:cle:<clé>`, 1 to 200 characters. */
const REFERENCE_CLE_FICHIER = /^fichier:cle:([^\r\n]{1,200})$/;

/** The key of a `fichier:cle:` address as the author wrote it (the engine percent-encodes what it hands back). */
function cleDeAdresse(adresse: unknown): string | null {
  const m = REFERENCE_CLE_FICHIER.exec(String(adresse ?? ''));
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return m[1]!;
  }
}

/** The sizes and placements of an image in the text (AD-taille-1): the one table, the editor's twin reads the same. */
export const TAILLES_IMAGE = ['petit', 'moyen', 'grand'] as const;
export const PLACEMENTS_IMAGE = ['gauche', 'droite', 'centre'] as const;
export type TailleImage = (typeof TAILLES_IMAGE)[number];
export type PlacementImage = (typeof PLACEMENTS_IMAGE)[number];

/** Reads the title of an image: exactly `<taille>-<placement>` is a setting, anything else (or none) is not. */
export function lireReglageImage(titre: string | null | undefined): { taille: TailleImage; placement: PlacementImage } | null {
  const m = /^(petit|moyen|grand)-(gauche|droite|centre)$/.exec(titre ?? '');
  return m ? { taille: m[1] as TailleImage, placement: m[2] as PlacementImage } : null;
}

/** The three forms of the grammar (`docs/ecrans.md`): text and key are 1 to 200 characters, no `]`, `|` nor line break. */
const LIEN = /\[\[(?:([1-9]\d{0,14})|cle:([^|\]\r\n]{1,200}))(?:\|([^|\]\r\n]{1,200}))?\]\]/y;

// Links in tables (AD-tableau-liens-1). The engine's table rule cuts a row on every `|` while it reads blocks,
// before any inline rule sees a link: the rule is wrapped, never copied, and reads a source in which the bar of
// each link form is hidden.
const FORMES_LIEN = new RegExp(LIEN.source, 'g');
/** Stands for a hidden bar. The engine turns every U+0000 of its input into U+FFFD first: no text can hold one. */
const BARRE_MASQUEE = '\u0000';

/**
 * The same text, of the same length, with the bar of each `[[…|…]]` form hidden. A bar behind a backslash is
 * left alone: the table rule unescapes it itself, and hiding it would put the backslash in the key.
 */
function masquerBarres(texte: string): string {
  if (!texte.includes('[[')) return texte;
  return texte.replace(FORMES_LIEN, (forme) => {
    const barre = forme.indexOf('|');
    if (barre < 0 || forme[barre - 1] === '\\') return forme;
    return forme.slice(0, barre) + BARRE_MASQUEE + forme.slice(barre + 1);
  });
}

/** Where a table cell was cut from: its line (0-based), the columns of the row in that line, and its rank. */
interface PlaceCellule {
  ligne: number;
  debut: number;
  fin: number;
  rang: number;
}

type RegleBloc = Parameters<InstanceType<typeof MarkdownIt>['block']['ruler']['at']>[1];

/** Wraps the engine's table rule: it cuts a source with hidden bars, and each cell it makes knows its place. */
function garderLesLiensDesTableaux(md: InstanceType<typeof MarkdownIt>): void {
  const tableau = md.block.ruler.getRules('').find((regle) => regle.name === 'table');
  // Never a silent return to cut rows.
  if (!tableau) throw new Error('markdown-it: the table rule is missing, links in tables cannot be kept.');
  // One look for a link and one mask per parse, not one per line: the rule is tried at every line.
  const masques = new WeakMap<object, string | null>();
  const regle: RegleBloc = (state, startLine, endLine, silent) => {
    const source = state.src;
    let masque = masques.get(state);
    if (masque === undefined) {
      masque = source.includes('[[') ? masquerBarres(source) : null;
      masques.set(state, masque);
    }
    // No link at all: the library's rule alone. A link with no bar to hide (escaped bar, bare link) still
    // needs the place of its cell.
    if (masque === null) return tableau(state, startLine, endLine, silent);
    const avant = state.tokens.length;
    state.src = masque;
    try {
      return tableau(state, startLine, endLine, silent);
    } finally {
      state.src = source;
      let ligne = startLine;
      let rang = 0;
      let debut = 0;
      let fin = 0;
      for (let i = avant; i < state.tokens.length; i++) {
        const t = state.tokens[i]!;
        if (t.type === 'tr_open') {
          ligne = t.map![0];
          rang = 0;
          // Read while the marks of the parent (quote, list) are still those of the table, once per row.
          const depart = state.bMarks[ligne]! + state.tShift[ligne]!;
          const debutDeLigne = source.lastIndexOf('\n', depart - 1) + 1;
          debut = depart - debutDeLigne;
          fin = state.eMarks[ligne]! - debutDeLigne;
        } else if (t.type === 'inline') {
          t.content = t.content.replaceAll(BARRE_MASQUEE, '|');
        }
        if (t.type !== 'inline') continue;
        t.meta = { cellule: { ligne, debut, fin, rang: rang++ } };
      }
    }
  };
  md.block.ruler.at('table', regle, { alt: ['paragraph', 'reference'] });
}

/** A cell of a cut row: its text and, for each of its characters, the column in the source line. */
interface CelluleDecoupee {
  texte: string;
  colonnes: number[];
}

/**
 * The cells of a row. The row is cut as the engine cuts it, with the bars of the links hidden: a bar separates two
 * cells unless a backslash precedes it, which then drops.
 */
function decouperRangee(ligne: string, place: PlaceCellule): CelluleDecoupee[] {
  const brute = ligne.slice(place.debut, place.fin);
  const rangee = masquerBarres(brute.trim());
  const depart = place.debut + brute.length - brute.trimStart().length;
  const cellules: CelluleDecoupee[] = [{ texte: '', colonnes: [] }];
  for (let i = 0; i < rangee.length; i++) {
    if (rangee[i] === '|' && rangee[i - 1] !== '\\') {
      cellules.push({ texte: '', colonnes: [] });
    } else if (!(rangee[i] === '\\' && rangee[i + 1] === '|')) {
      const cellule = cellules[cellules.length - 1]!;
      cellule.texte += rangee[i];
      cellule.colonnes.push(depart + i);
    }
  }
  if (cellules[0]!.texte === '') cellules.shift();
  if (cellules.length && cellules[cellules.length - 1]!.texte === '') cellules.pop();
  return cellules;
}

/** For each character of the text of a cell, its column in the source line. */
function colonnesDeCellule({ texte, colonnes }: CelluleDecoupee): number[] {
  const marge = texte.length - texte.trimStart().length;
  return colonnes.slice(marge, marge + texte.trim().length);
}

/** What the grammar of a link found, carried by its token. */
interface MetaLien {
  debut: number;
  fin: number;
  id: number | null;
  cle: string | null;
  texte: string | null;
}

/** The inline rule of a `[[…]]` link: one token whose `meta` carries what the grammar found. */
type RegleInline = Parameters<InstanceType<typeof MarkdownIt>['inline']['ruler']['before']>[2];

const regleLien: RegleInline = (state, silencieux) => {
  if (state.src.charCodeAt(state.pos) !== 0x5b) return false;
  LIEN.lastIndex = state.pos;
  const m = LIEN.exec(state.src);
  if (!m) return false;
  // `[[cle:…]]` without a text is not a form; a bare id is.
  if (m[2] !== undefined && m[3] === undefined) return false;
  if (!silencieux) {
    const t = state.push('lien_fiche', '', 0);
    t.meta = {
      debut: state.pos,
      fin: state.pos + m[0].length,
      brut: m[0],
      id: m[1] !== undefined ? Number(m[1]) : null,
      cle: m[2] ?? null,
      texte: m[3] ?? null,
    };
  }
  state.pos += m[0].length;
  return true;
};

/**
 * Builds one renderer. With `avecBlocMJ` the `:::mj` container exists (AD-114): only the
 * exact opening line `:::mj` (three colons, lower case, nothing after) opens it.
 */
function creerMoteur(avecBlocMJ: boolean, avecLiens: boolean): InstanceType<typeof MarkdownIt> {
  const md = new MarkdownIt({ html: false, breaks: true, linkify: false, typographer: false });
  md.enable(['table', 'strikethrough']);

  const validerParDefaut = md.validateLink.bind(md);
  md.validateLink = (url: string): boolean =>
    REFERENCE_FICHIER.test(url.trim()) || REFERENCE_CLE_FICHIER.test(url.trim()) || lireLien(url) !== null || (validerParDefaut(url) && PROTOCOLES_LIEN.test(url.trim()));

  // Headings never go above the section title: `#` and `##` become h3, then h4, h5, h6 at most.
  md.renderer.rules.heading_open = (tokens, idx, options, _env, self) => {
    const token = tokens[idx]!;
    const niveau = Number(token.tag.slice(1));
    token.tag = `h${Math.min(Math.max(niveau, 2) + 1, 6)}`;
    return self.renderToken(tokens, idx, options);
  };
  md.renderer.rules.heading_close = (tokens, idx, options, _env, self) => {
    const token = tokens[idx]!;
    const niveau = Number(token.tag.slice(1));
    token.tag = `h${Math.min(Math.max(niveau, 2) + 1, 6)}`;
    return self.renderToken(tokens, idx, options);
  };

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx]!;
    const adresse = String(token.attrGet('href') ?? '');
    if (lireLien(adresse) !== null) return (env as EnvRendu | undefined)?.formeLiens === 'markdown' ? '[' : marqueLienSeance(adresse, md.utils.escapeHtml);
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener noreferrer');
    return self.renderToken(tokens, idx, options);
  };
  md.renderer.rules.link_close = (tokens, idx, options, env, self) => {
    let i = idx - 1;
    while (i >= 0 && !(tokens[i]!.type === 'link_open' && tokens[i]!.level === tokens[idx]!.level)) i--;
    const adresse = i < 0 ? '' : String(tokens[i]!.attrGet('href') ?? '');
    if (lireLien(adresse) === null) return self.renderToken(tokens, idx, options);
    return (env as EnvRendu | undefined)?.formeLiens === 'markdown' ? md.utils.escapeHtml(`](${adresse})`) : '</span>';
  };

  // An image is its alternative text; a `fichier:<id>` one is decided by the `fichiers` core rule below.
  md.renderer.rules.image = (tokens, idx, options, env) => {
    const token = tokens[idx]!;
    return md.utils.escapeHtml(md.renderer.renderInlineAsText(token.children ?? [], options, env));
  };
  md.core.ruler.after('inline', 'fichiers', (state) => {
    if ((state.env as EnvRendu).lectureSeule) return;
    for (const bloc of state.tokens) {
      if (bloc.type === 'inline' && bloc.children) bloc.children = decider(bloc.children as unknown as Token[], state.env as EnvRendu, md, state.Token as unknown as new (t: string, tag: string, n: number) => Token) as unknown as typeof bloc.children;
    }
  });

  if (avecBlocMJ) {
    md.use(container, 'mj', {
      validate: (params: string, markup: string) => markup === ':::' && params === 'mj',
      render: (tokens: Token[], idx: number) =>
        tokens[idx]!.nesting === 1
          ? '<div class="bloc-mj" role="note" aria-label="Bloc MJ seul">\n'
          : '</div>\n',
    });
  }
  if (avecLiens) {
    garderLesLiensDesTableaux(md);
    // The film strip (AD-pellicule-1): `+++pellicule` … `+++`. The `+` marker lets it sit inside or around a `:::mj`
    // block, which a same-marker container could not (it would close it). Scenarios and sections only, never `mdTexte`.
    md.use(container, 'pellicule', {
      marker: '+',
      validate: (params: string, markup: string) => markup === '+++' && params.trimEnd() === 'pellicule',
      render: (tokens: Token[], idx: number, _options?: unknown, env?: EnvRendu) => {
        const ouvre = tokens[idx]!.nesting === 1;
        if (env?.formeLiens === 'markdown') return ouvre ? '+++pellicule\n' : '+++\n';
        return ouvre ? '<div class="pellicule">\n' : '</div>\n';
      },
    });
    md.core.ruler.after('inline', 'sons', (state) => {
      const env = state.env as EnvRendu;
      if (env.lectureSeule || !env.sons || env.formeLiens === 'markdown') return;
      for (const bloc of state.tokens) {
        if (bloc.type !== 'inline' || !bloc.children) continue;
        const sortie: Token[] = [];
        let dansLien = 0;
        for (const t of bloc.children as unknown as Token[]) {
          if (t.type === 'link_open') dansLien++;
          else if (t.type === 'link_close') dansLien--;
          if (t.type !== 'text' || dansLien > 0 || !t.content.includes('son:cle:')) {
            sortie.push(t);
            continue;
          }
          let depuis = 0;
          for (const m of t.content.matchAll(SON_CLE)) {
            if (m.index! > depuis) {
              const avant = new state.Token('text', '', 0);
              avant.content = t.content.slice(depuis, m.index);
              sortie.push(avant as unknown as Token);
            }
            const brut = new state.Token('html_inline', '', 0);
            brut.content = renduSon(env.sons(m[1]!), md);
            sortie.push(brut as unknown as Token);
            depuis = m.index! + m[0].length;
          }
          if (depuis < t.content.length) {
            const reste = new state.Token('text', '', 0);
            reste.content = t.content.slice(depuis);
            sortie.push(reste as unknown as Token);
          }
        }
        bloc.children = sortie as unknown as typeof bloc.children;
      }
    });
    md.inline.ruler.before('link', 'lien_fiche', regleLien);
    md.renderer.rules.lien_fiche = (tokens, idx, _options, env) => rendreLien(tokens[idx]!, (env ?? {}) as EnvRendu);
  }
  return md;
}

/**
 * The opening mark of a link of the session, closed by `</span>`. A roll: `<span class="lien-seance" data-lien="jet"
 * data-cle="…" data-seuil="…">`; an action: `<span class="lien-seance" data-lien="action" data-cle="…">`. An address that
 * is almost one of them is a broken link that says why, never a guess.
 */
function marqueLienSeance(adresse: string, echapper: (texte: string) => string): string {
  const lu = lireLien(adresse);
  if (lu === null || 'faute' in lu) return `<span class="lien-casse" tabindex="0" title="${echapper(verifierLien(adresse)?.raison ?? '')}">`;
  return `<span class="lien-seance" data-lien="${lu.genre}" data-cle="${echapper(lu.cle)}"${lu.genre === 'jet' ? ` data-seuil="${lu.seuil}"` : ''}>`;
}

/** A `son:cle:K` in a text run (AD-sons-7): read from the text tokens of the engine, never from the source. */
const SON_CLE = /(?<![A-Za-z0-9_:-])son:cle:([a-z0-9_-]{1,200}(?::[a-z0-9_-]{1,200})?)/g;

const mdSection = creerMoteur(true, true);
const mdScenario = creerMoteur(false, true);
const mdTexte = creerMoteur(false, false);

/**
 * `section`: the text of a section or of a report, where `:::mj` is a GM block (AD-114);
 * `texte` (default): a scenario or a system entry, where `:::mj` stays plain text.
 */
export interface OptionsRendu {
  /** `scenario`: `[[…]]` links are active but `:::mj` stays text (AD-116). */
  nature?: 'section' | 'scenario' | 'texte';
  /** How the links of the text read for the reader (AD-116). Without it a `[[…]]` stays as written. */
  liens?: ResolveurLiens;
  /** `markdown`: a readable link comes out as `[texte](fiche:<id>)`, for the assistant (AD-96). */
  formeLiens?: 'html' | 'markdown';
  /** How the `fichier:<id>` references read for the reader (AD-117). Without it an image is its alternative text. */
  fichiers?: ResolveurFichiers;
  /** How a `fichier:cle:<clé>` reference (a file the import has not delivered yet) reads for the reader (E-9). */
  fichiersEnAttente?: ResolveurFichiersEnAttente;
  /** Image settings (AD-taille-2): default true for `nature: 'section'` only; a section's public text sets it too. */
  reglagesImage?: boolean;
  /** How a `son:cle:K` of the text reads for the reader (AD-sons-7). Without it the text stays as written. */
  sons?: ResolveurSons;
}

/** What a `son:cle:K` reads as for one reader: a play button, or what a hidden file link shows (AD-100). */
export type RenduSon = { genre: 'son'; cle: string; nom: string } | { genre: 'cache' };

/** Resolves a sound key found in the text; built by the service for the reader, one query for the whole text. */
export type ResolveurSons = (cle: string) => RenduSon;

function renduSon(r: RenduSon, md: InstanceType<typeof MarkdownIt>): string {
  if (r.genre === 'cache') return `<span class="fichier-reserve">${FICHIER_RESERVE}</span>`;
  const nom = md.utils.escapeHtml(r.nom);
  return `<button type="button" class="son-lecture" data-son="${md.utils.escapeHtml(r.cle)}" data-nom="${nom}" aria-pressed="false">${nom}</button>`;
}

/** What a link reads as for one reader (AD-116): decided by the target, never by the `liens` table. */
export type RenduLien =
  | { genre: 'fiche'; id: number; type: string; href: string }
  | { genre: 'casse' }
  | { genre: 'attente'; cle: string }
  | { genre: 'texte' };

/** Resolves a link found in the text; built by the service for the reader, one query for the whole text. */
export type ResolveurLiens = (cible: { id: number | null; cle: string | null }) => RenduLien;

/** What a `fichier:<id>` reference reads as for one reader (AD-117, AD-96). */
export type RenduFichier =
  | { genre: 'fichier'; id: number; nom: string; image: boolean; adresse: string }
  | { genre: 'ferme' }
  | { genre: 'supprime' }
  | { genre: 'attente'; cle: string }
  | { genre: 'rien' };

/** Decides a `fichier:cle:<clé>` reference: the tile for a GM outside player mode, nothing for anyone else. */
export type ResolveurFichiersEnAttente = (cle: string) => RenduFichier;

/** Resolves a file reference of the text; built by the service for the reader, one query for the whole text. */
export type ResolveurFichiers = (id: number) => RenduFichier;

export const IMAGE_RESERVEE = 'Image réservée au MJ.';
export const FICHIER_RESERVE = 'Fichier réservé au MJ.';
export const FICHIER_SUPPRIME = 'Fichier supprimé de la médiathèque.';

interface EnvRendu {
  fichiers?: ResolveurFichiers;
  fichiersEnAttente?: ResolveurFichiersEnAttente;
  liens?: ResolveurLiens;
  sons?: ResolveurSons;
  formeLiens?: 'html' | 'markdown';
  /** Only the text of a section or a report carries image settings (AD-taille-2). */
  reglagesImage?: boolean;
  /** Reading only (`extraireReferencesFichier`): the `fichiers` rule leaves the tokens as the engine made them. */
  lectureSeule?: boolean;
}

export function rendreMarkdown(source: string, options: OptionsRendu = {}): string {
  const md = options.nature === 'section' ? mdSection : options.nature === 'scenario' ? mdScenario : mdTexte;
  const env: EnvRendu = { liens: options.liens, sons: options.sons, formeLiens: options.formeLiens, fichiers: options.fichiers, fichiersEnAttente: options.fichiersEnAttente, reglagesImage: options.reglagesImage ?? options.nature === 'section' };
  return md.render(source, env as Record<string, unknown>);
}

type Jeton = Token;

/** The `html_inline` token that stands for a whole reference: the engine prints its content as is. */
function brutDe(contenu: string, Fabrique: new (type: string, tag: string, nesting: number) => Token): Jeton {
  const t = new Fabrique('html_inline', '', 0);
  t.content = contenu;
  return t;
}

function remplacement(r: RenduFichier | null, image: boolean, md: InstanceType<typeof MarkdownIt>): string | null {
  if (r === null) return null;
  switch (r.genre) {
    case 'ferme':
      return `<span class="fichier-reserve${image ? ' image-reservee' : ''}">${image ? IMAGE_RESERVEE : FICHIER_RESERVE}</span>`;
    case 'supprime':
      return `<span class="fichier-supprime">${FICHIER_SUPPRIME}</span>`;
    case 'rien':
      return '';
    case 'attente': {
      const phrase = `Fichier en attente d'import : « ${r.cle} ».`;
      if (!image) return null;
      const affiche = r.cle.length > 60 ? `${r.cle.slice(0, 59)}…` : r.cle;
      return `<span class="fichier-attente" title="${md.utils.escapeHtml(phrase)}">Fichier en attente d'import : « ${md.utils.escapeHtml(affiche)} ».</span>`;
    }
    default:
      return '';
  }
}

/**
 * Decides every `fichier:<id>` image and link of one inline run (AD-117): a readable file is an image or a
 * link to the bytes route, a closed one the reserved sentence, a vanished one the removed sentence for the GM
 * and nothing for a player. Without a resolver an image stays its alternative text and a link its text.
 */
function decider(
  enfants: Jeton[],
  env: EnvRendu,
  md: InstanceType<typeof MarkdownIt>,
  Fabrique: new (type: string, tag: string, nesting: number) => Token,
): Jeton[] {
  const brut = (contenu: string) => brutDe(contenu, Fabrique);
  const sortie: Jeton[] = [];
  for (let i = 0; i < enfants.length; i++) {
    const t = enfants[i]!;
    if (t.type === 'image' && cleDeAdresse(t.attrGet('src')) !== null) {
      const cle = cleDeAdresse(t.attrGet('src'))!;
      const alt = md.renderer.renderInlineAsText(t.children ?? [], md.options, {});
      if (env.formeLiens === 'markdown') sortie.push(brut(md.utils.escapeHtml(`![${alt}](fichier:cle:${cle})`)));
      else if (!env.fichiersEnAttente) sortie.push(t);
      else sortie.push(brut(remplacement(env.fichiersEnAttente(cle), true, md) ?? ''));
      continue;
    }
    if (t.type === 'link_open' && cleDeAdresse(t.attrGet('href')) !== null) {
      const cle = cleDeAdresse(t.attrGet('href'))!;
      let fin = i + 1;
      while (fin < enfants.length && !(enfants[fin]!.type === 'link_close' && enfants[fin]!.level === t.level)) fin++;
      const dedans = enfants.slice(i + 1, fin);
      i = enfants[fin] ? fin : enfants.length;
      if (env.formeLiens === 'markdown') {
        const texte = md.renderer.renderInlineAsText(dedans, md.options, {});
        sortie.push(brut(md.utils.escapeHtml(`[${texte}](fichier:cle:${cle})`)));
      } else if (!env.fichiersEnAttente) sortie.push(...dedans);
      else if (env.fichiersEnAttente(cle).genre === 'attente') {
        const phrase = `Fichier en attente d'import : « ${cle} ».`;
        sortie.push(
          brut(`<span class="fichier-attente-lien" tabindex="0" title="${md.utils.escapeHtml(phrase)}">`),
          ...dedans,
          brut('</span>'),
        );
      } else sortie.push(...dedans);
      continue;
    }
    if (t.type === 'image') {
      const m = REFERENCE_FICHIER.exec(String(t.attrGet('src') ?? ''));
      if (!m || !env.fichiers) {
        sortie.push(t);
        continue;
      }
      const r = env.fichiers(Number(m[1]));
      const alt = md.renderer.renderInlineAsText(t.children ?? [], md.options, {});
      if (r.genre === 'fichier') {
        if (env.formeLiens === 'markdown') {
          const titre = String(t.attrGet('title') ?? '');
          sortie.push(brut(md.utils.escapeHtml(`![${alt}](fichier:${r.id}${titre ? ` "${titre.replace(/"/g, '\\"')}"` : ''})`)));
        } else if (r.image) {
          const reglage = env.reglagesImage ? lireReglageImage(String(t.attrGet('title') ?? '')) : null;
          const classe = reglage ? ` class="img-${reglage.taille} img-${reglage.placement}"` : '';
          sortie.push(
            brut(`<img src="${md.utils.escapeHtml(r.adresse)}" alt="${md.utils.escapeHtml(alt)}"${classe} loading="lazy">`),
          );
        } else {
          sortie.push(
            brut(
              `<a class="fichier-joint" href="${md.utils.escapeHtml(r.adresse)}" target="_blank" rel="noopener noreferrer">${md.utils.escapeHtml(alt || r.nom)}</a>`,
            ),
          );
        }
      } else sortie.push(brut(remplacement(r, true, md) ?? ''));
      continue;
    }
    if (t.type === 'link_open') {
      const m = REFERENCE_FICHIER.exec(String(t.attrGet('href') ?? ''));
      if (!m) {
        sortie.push(t);
        continue;
      }
      let fin = i + 1;
      while (fin < enfants.length && !(enfants[fin]!.type === 'link_close' && enfants[fin]!.level === t.level)) fin++;
      const dedans = enfants.slice(i + 1, fin);
      const fermeture = enfants[fin];
      i = fermeture ? fin : enfants.length;
      if (!env.fichiers) {
        // No reader to decide for: the label stays, never a link nobody checked.
        sortie.push(...dedans);
        continue;
      }
      const r = env.fichiers(Number(m[1]));
      if (r.genre === 'fichier' && env.formeLiens !== 'markdown') {
        t.attrSet('href', r.adresse);
        sortie.push(t, ...dedans);
        if (fermeture) sortie.push(fermeture);
      } else if (r.genre === 'fichier') {
        const texte = md.renderer.renderInlineAsText(dedans, md.options, {});
        sortie.push(brut(md.utils.escapeHtml(`[${texte}](fichier:${r.id})`)));
      } else sortie.push(brut(remplacement(r, false, md) ?? ''));
      continue;
    }
    sortie.push(t);
  }
  return sortie;
}

const echapper = (t: string) => mdTexte.utils.escapeHtml(t);

function rendreLien(t: { meta?: unknown }, env: EnvRendu): string {
  const m = t.meta as { brut: string; id: number | null; cle: string | null; texte: string | null };
  // No resolver, or the bare input form `[[<id>]]`: the text stays as written.
  if (!env.liens || m.texte === null) return echapper(m.brut);
  const r = env.liens({ id: m.id, cle: m.cle });
  const texte = echapper(m.texte);
  switch (r.genre) {
    case 'fiche':
      return env.formeLiens === 'markdown'
        ? echapper(`[${m.texte}](fiche:${r.id})`)
        : `<a class="lien-fiche" href="${r.href}" data-type="${echapper(r.type)}">${texte}</a>`;
    case 'casse':
      return `<span class="lien-casse" tabindex="0" title="Lien cassé : cette fiche n'existe plus.">${texte}</span>`;
    case 'attente':
      return `<span class="lien-attente" tabindex="0" title="${echapper(`Lien en attente : aucune fiche n'a encore la clé « ${r.cle} ».`)}">${texte}</span>`;
    default:
      return texte;
  }
}

/**
 * A closing fence line, possibly behind the quote or indent marks of its parent. Only space and tab
 * count as blanks, as in the engine: any other Unicode space keeps the block open on screen.
 */
const FERMETURE_BLOC = /^[ \t>]*:{3,}[ \t]*$/;

/**
 * Indentation of a line once its quote markers are removed, a tab counting for 4. The engine does not
 * close a container on a fence indented by 4 or more: neither do we, so nothing after it leaks.
 */
function indentation(ligne: string): number {
  const reste = ligne.replace(/^(?:\s{0,3}>\s?)+/, '');
  let colonnes = 0;
  for (const c of reste) {
    if (c === ' ') colonnes++;
    else if (c === '\t') colonnes += 4 - (colonnes % 4);
    else break;
  }
  return colonnes;
}

/** Number of quote markers (`>`) leading a line: a fence only pairs with fences of its own quote level. */
function profondeurCitation(ligne: string): number {
  return (ligne.match(/^(?:\s{0,3}>)+/)?.[0].split('>').length ?? 1) - 1;
}

/** An opening line `:::mj`, possibly behind quote or indent marks. */
const OUVERTURE_BLOC = /^[\s>]*:::mj\s*$/;

/**
 * The source without the lines covered by the outermost GM blocks (AD-114): read from the
 * start of the `container_mj_open` tokens, never by regular expression for the start of a block. An unclosed block runs
 * to the end of the source; a `:::mj` line in a code block is not a block. Whole lines are
 * removed. A `:::` line inside a code block of a GM block still closes it, as it does on screen:
 * what the GM sees hatched is always removed from the public text.
 */
export function contenuPublic(source: string): string {
  // The engine cuts lines on \r\n, \r and \n: do the same, or its line numbers drift from ours.
  const lignes = source.split(/\r\n|\r|\n/);
  const retirees = lignesBlocMJ(lignes, mdSection.parse(source, {}));
  if (retirees.size === 0) return source;
  return lignes.filter((_, i) => !retirees.has(i)).join('\n');
}

/**
 * The plain text of a source, at most `max` characters (AD-apercus-1): the text of the inline blocks in order, one space
 * between them, with no mark, no link target and no HTML — read from the engine's tokens, never by pattern. It removes
 * nothing of its own: the caller gives `contenu_public`, already without its `:::mj` blocks. Code blocks and images
 * give nothing; a `[[…]]` link gives its text, or nothing when it has none. A text longer than `max` is cut on a word
 * boundary and ends with « … », counted in `max`.
 */
export function texteBrut(source: string, max: number): string {
  const morceaux: string[] = [];
  const lire = (enfants: NonNullable<ReturnType<typeof mdSection.parse>[number]["children"]>): string => {
    let texte = '';
    for (const t of enfants) {
      if (t.type === 'text' || t.type === 'code_inline') texte += t.content;
      else if (t.type === 'softbreak' || t.type === 'hardbreak') texte += ' ';
      else if (t.type === 'lien_fiche') texte += (t.meta as { texte: string | null }).texte ?? '';
    }
    return texte;
  };
  for (const t of mdSection.parse(source, { lectureSeule: true } satisfies EnvRendu)) {
    if (t.type !== 'inline' || !t.children) continue;
    const texte = lire(t.children).replace(/\s+/g, ' ').trim();
    if (texte !== '') morceaux.push(texte);
  }
  const tout = morceaux.join(' ');
  if (tout.length <= max) return tout;
  const coupe = tout.slice(0, Math.max(0, max - 1));
  // On a word boundary: the next character must be a space, else drop the cut word.
  const fin = tout[coupe.length] === ' ' ? coupe.length : coupe.lastIndexOf(' ');
  return `${(fin > 0 ? coupe.slice(0, fin) : coupe).trimEnd()}…`;
}

/** The (0-based) lines covered by the outermost GM blocks of a parsed source, see `contenuPublic`. */
function lignesBlocMJ(lignes: string[], tokens: ReturnType<typeof mdSection.parse>): Set<number> {
  const retirees = new Set<number>();
  for (const t of tokens) {
    if (t.type !== 'container_mj_open' || !t.map) continue;
    // Only the start comes from the token. The block runs to the fence that balances its openings
    // (a `:::mj` line inside opens a nested block, the container itself does not nest); never balanced,
    // it runs to the end of the source, even when the container ended with its list or quote.
    let fin = lignes.length;
    let profondeur = 1;
    const niveau = profondeurCitation(lignes[t.map[0]]!);
    for (let i = t.map[0] + 1; i < lignes.length; i++) {
      if (profondeurCitation(lignes[i]!) !== niveau) continue;
      if (OUVERTURE_BLOC.test(lignes[i]!)) profondeur++;
      else if (FERMETURE_BLOC.test(lignes[i]!) && indentation(lignes[i]!) < 4 && --profondeur === 0) {
        fin = i + 1;
        break;
      }
    }
    for (let i = t.map[0]; i < fin; i++) retirees.add(i);
  }
  return retirees;
}

/** A `[[…]]` link found in a source (AD-116). Offsets are in the source, `fin` excluded. */
export interface LienExtrait {
  debut: number;
  fin: number;
  /** `id`: `[[<id>…]]`; `cle`: `[[cle:<clé>|…]]`. Exactly one of them is set. */
  id: number | null;
  cle: string | null;
  /** Null for the bare `[[<id>]]`, which only exists as an input. */
  texte: string | null;
  dansBlocMJ: boolean;
}

const mdLiens = mdSection;

/**
 * The ids of the files a text references with `![…](fichier:<id>)` or `[…](fichier:<id>)`, in order, one entry
 * per occurrence (AD-117). Pure. Read from the tokens of the engine with the very grammar the rendering uses
 * (`REFERENCE_FICHIER`), never by pattern over the text: a form in a code block or a code span is not a reference.
 */
export function extraireReferencesFichier(source: string): number[] {
  const ids: number[] = [];
  const voir = (tokens: ReturnType<typeof mdSection.parse>) => {
    for (const t of tokens) {
      const adresse = t.type === 'image' ? t.attrGet('src') : t.type === 'link_open' ? t.attrGet('href') : null;
      const m = adresse === null ? null : REFERENCE_FICHIER.exec(String(adresse));
      if (m) ids.push(Number(m[1]));
      if (t.children) voir(t.children);
    }
  };
  voir(mdSection.parse(source, { lectureSeule: true } satisfies EnvRendu));
  return ids;
}

/**
 * The addresses of the links of a session a text carries (`[…](jet:…)`, `[…](action:…)`), in order, one entry per
 * occurrence, the almost right ones included: `verifierLien` judges each. Pure; read from the tokens like
 * `extraireReferencesFichier`, so that a form in a code block is not a link.
 */
export function extraireLiensSeance(source: string): string[] {
  const adresses: string[] = [];
  const voir = (tokens: ReturnType<typeof mdSection.parse>) => {
    for (const t of tokens) {
      const adresse = t.type === 'link_open' ? String(t.attrGet('href') ?? '') : '';
      if (lireLien(adresse) !== null) adresses.push(adresse);
      if (t.children) voir(t.children);
    }
  };
  voir(mdSection.parse(source, { lectureSeule: true } satisfies EnvRendu));
  return adresses;
}

/**
 * The origin keys of the files a text references with `![…](fichier:cle:<clé>)` or `[…](fichier:cle:<clé>)`,
 * in order, one entry per occurrence. Pure; read from the tokens like `extraireReferencesFichier`.
 */
export function extraireClesFichier(source: string): string[] {
  const cles: string[] = [];
  const voir = (tokens: ReturnType<typeof mdSection.parse>) => {
    for (const t of tokens) {
      const adresse = t.type === 'image' ? t.attrGet('src') : t.type === 'link_open' ? t.attrGet('href') : null;
      const cle = adresse === null ? null : cleDeAdresse(adresse);
      if (cle !== null) cles.push(cle);
      if (t.children) voir(t.children);
    }
  };
  voir(mdSection.parse(source, { lectureSeule: true } satisfies EnvRendu));
  return cles;
}

/**
 * Rewrites `](fichier:<id>)` into `](fichier:cle:<clé>)` for the ids `cleDe` knows (null: keep): the import
 * form of a file reference, used by the fingerprints (AD-139). Same guards as `reecrireClesFichier`: only
 * what the tokens found, never a line of a code block. Pure.
 */
export function reecrireReferencesFichierEnCles(source: string, cleDe: (id: number) => string | null): string {
  const connues = new Map<number, string>();
  for (const id of new Set(extraireReferencesFichier(source))) {
    const cle = cleDe(id);
    if (cle !== null) connues.set(id, cle);
  }
  if (connues.size === 0) return source;
  const codes = new Set<number>();
  for (const t of mdSection.parse(source, { lectureSeule: true } satisfies EnvRendu)) {
    if ((t.type === 'fence' || t.type === 'code_block') && t.map) {
      for (let l = t.map[0]; l < t.map[1]; l++) codes.add(l);
    }
  }
  const morceaux = source.split(/(\r\n|\r|\n)/);
  for (let i = 0, ligne = 0; i < morceaux.length; i += 2, ligne++) {
    if (codes.has(ligne)) continue;
    let texte = morceaux[i]!;
    for (const [id, cle] of connues) {
      texte = texte.split(`](fichier:${id})`).join(`](fichier:cle:${cle})`);
      texte = texte.split(`](fichier:${id} `).join(`](fichier:cle:${cle} `);
    }
    morceaux[i] = texte;
  }
  return morceaux.join('');
}

/**
 * Rewrites `](fichier:cle:<clé>)` into `](fichier:<id>)` for the keys `resoudre` knows (null: keep). Only the
 * keys the tokens found are touched, and never a line of a code block. Pure.
 */
export function reecrireClesFichier(source: string, resoudre: (cle: string) => number | null): string {
  const connues = new Map<string, number>();
  for (const cle of new Set(extraireClesFichier(source))) {
    const id = resoudre(cle);
    if (id !== null) connues.set(cle, id);
  }
  if (connues.size === 0) return source;
  const codes = new Set<number>();
  for (const t of mdSection.parse(source, { lectureSeule: true } satisfies EnvRendu)) {
    if ((t.type === 'fence' || t.type === 'code_block') && t.map) {
      for (let l = t.map[0]; l < t.map[1]; l++) codes.add(l);
    }
  }
  const morceaux = source.split(/(\r\n|\r|\n)/);
  for (let i = 0, ligne = 0; i < morceaux.length; i += 2, ligne++) {
    if (codes.has(ligne)) continue;
    let texte = morceaux[i]!;
    for (const [cle, id] of connues) {
      for (const ecrite of new Set([cle, encodeURI(cle)])) {
        texte = texte.split(`](fichier:cle:${ecrite})`).join(`](fichier:${id})`);
        texte = texte.split(`](fichier:cle:${ecrite} `).join(`](fichier:${id} `);
      }
    }
    morceaux[i] = texte;
  }
  return morceaux.join('');
}

/**
 * The `[[…]]` links of a source, in order (AD-116). Pure. They are read from the tokens of the
 * engine, never by pattern over the text: a form inside a code block or a code span is not a link.
 * `dansBlocMJ` follows the lines `contenuPublic` removes. Offsets are those of `source`.
 */
/** The sound keys written as `son:cle:K` in the text runs of a source (outside links and code), in order, once each. */
export function extraireSons(source: string): string[] {
  const trouvees = new Set<string>();
  for (const bloc of mdSection.parse(source, {})) {
    if (bloc.type !== 'inline') continue;
    let dansLien = 0;
    for (const t of bloc.children ?? []) {
      if (t.type === 'link_open') dansLien++;
      else if (t.type === 'link_close') dansLien--;
      else if (t.type === 'text' && dansLien === 0) for (const m of t.content.matchAll(SON_CLE)) trouvees.add(m[1]!);
    }
  }
  return [...trouvees];
}

export function extraireLiens(source: string): LienExtrait[] {
  const lignes = source.split(/\r\n|\r|\n/);
  const debuts: number[] = [];
  for (let pos = 0, i = 0; i < lignes.length; i++) {
    debuts.push(pos);
    pos += lignes[i]!.length;
    const saut = /^(\r\n|\r|\n)/.exec(source.slice(pos, pos + 2));
    pos += saut ? saut[0].length : 0;
  }
  const tokens = mdLiens.parse(source, {});
  const mj = lignesBlocMJ(lignes, tokens);
  const trouves: LienExtrait[] = [];
  let curseur = 0;
  // A table row is cut once, whatever the number of its cells.
  const rangees = new Map<number, CelluleDecoupee[]>();
  let carte: [number, number] | null = null;
  for (const t of tokens) {
    if (t.map) carte = t.map;
    if (t.type !== 'inline' || !t.children?.some((c) => c.type === 'lien_fiche')) continue;
    const base = t.map ?? carte;
    if (!base) continue;
    const cellule = (t.meta as { cellule?: PlaceCellule } | null)?.cellule;
    if (cellule) {
      // A cell is located by its row and its rank, never by a search for its text: two cells may read the same,
      // and an escaped bar is not in the text the engine hands over.
      let rangee = rangees.get(cellule.ligne);
      if (!rangee) rangees.set(cellule.ligne, (rangee = decouperRangee(lignes[cellule.ligne]!, cellule)));
      const colonnes = colonnesDeCellule(rangee[cellule.rang]!);
      for (const c of t.children) {
        if (c.type !== 'lien_fiche') continue;
        const m = c.meta as unknown as MetaLien;
        trouves.push({
          debut: debuts[cellule.ligne]! + colonnes[m.debut]!,
          fin: debuts[cellule.ligne]! + colonnes[m.fin - 1]! + 1,
          id: m.id,
          cle: m.cle,
          texte: m.texte,
          dansBlocMJ: mj.has(cellule.ligne),
        });
      }
      continue;
    }
    // Where each line of the inline content sits in the source: found by search, in order, because
    // the engine strips quote marks, list markers and indentation from what it hands the inline rules.
    const segments: { ligne: number; contenu: number; source: number; longueur: number }[] = [];
    let ok = true;
    let decalage = 0;
    t.content.split('\n').forEach((texte, k) => {
      if (!ok) return;
      const ligne = Math.min(base[0] + k, lignes.length - 1);
      const depuis = Math.max(curseur, debuts[ligne]!);
      const idx = source.indexOf(texte, depuis);
      if (idx < 0 || idx + texte.length > debuts[ligne]! + lignes[ligne]!.length) ok = false;
      else {
        segments.push({ ligne, contenu: decalage, source: idx, longueur: texte.length });
        curseur = idx + texte.length;
      }
      decalage += texte.length + 1;
    });
    if (!ok) continue;
    for (const c of t.children) {
      if (c.type !== 'lien_fiche') continue;
      const m = c.meta as unknown as MetaLien;
      const seg = [...segments].reverse().find((x) => x.contenu <= m.debut);
      if (!seg) continue;
      const debut = seg.source + (m.debut - seg.contenu);
      trouves.push({
        debut,
        fin: debut + (m.fin - m.debut),
        id: m.id,
        cle: m.cle,
        texte: m.texte,
        dansBlocMJ: mj.has(seg.ligne),
      });
    }
  }
  return trouves;
}

/** Rewrites links in place: `remplacement` gives the new text of a link, or null to keep it. */
export function reecrireLiens(
  source: string,
  liens: LienExtrait[],
  remplacement: (l: LienExtrait) => string | null,
): string {
  let sortie = source;
  for (const l of [...liens].sort((a, b) => b.debut - a.debut)) {
    const neuf = remplacement(l);
    if (neuf !== null) sortie = sortie.slice(0, l.debut) + neuf + sortie.slice(l.fin);
  }
  return sortie;
}

/**
 * Preview of the editor (AD-113, AD-114 6). Without `nature: 'section'` the text is a scenario or
 * a system entry and `:::mj` stays text; with it, the GM block is rendered only for a GM of the
 * universe outside player mode, and does not exist for anyone else.
 */
export function rendreApercu(
  source: string,
  mj: boolean | null,
  liens?: ResolveurLiens,
  nature: 'scenario' | 'texte' = 'texte',
  fichiers?: Pick<OptionsRendu, 'fichiers' | 'fichiersEnAttente'>,
): string {
  if (mj === null) return rendreMarkdown(source, { nature, liens });
  return mj
    ? rendreMarkdown(source, { nature: 'section', liens, ...fichiers })
    : rendreMarkdown(contenuPublic(source), { nature: 'scenario', liens, reglagesImage: true, ...fichiers });
}
