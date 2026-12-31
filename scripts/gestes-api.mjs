// Pure logic of the screen-gesture census guard (`src/routes/gestes-api.test.ts`; rules and form of a line:
// `docs/systemes/api/gestes-ecran.md`). The census is `docs/guides/gestes-api/lot-*.md`, one table row per write route
// of the screens: route, gesture, verdict, door or reason.

const VERDICTS = ['door', 'exception', 'missing'];
const GENRES = ['session', 'no-write', 'decision', 'stub', 'awaited'];
const LECTURES = ['GET', 'HEAD', 'OPTIONS'];
const PAR_JETON = ['/api/v1', '/api/import/v1', '/mcp'];
const LIGNE = /^\|\s*`[A-Z]+ \//;
const IDENTIFIANT = /(?<![\w-])(?:AD|B)-(?:[a-z0-9]+-)*\d+(?![\w-])/g;
const PAGE = /docs\/systemes\/[\w./-]*?\.md/g;
const FONCTION = /(?<![\w-])kanevas(?:-[a-z0-9]+)+/;

/** A route address as the census writes it: each parameter without its pattern (`:cid(^[0-9]+$)` reads `:cid`). */
export function sansMotif(adresse) {
  let nue = '';
  let profondeur = 0;
  for (let i = 0; i < adresse.length; i++) {
    const c = adresse[i];
    if (profondeur > 0) {
      if (c === '\\') i++;
      else if (c === '(') profondeur++;
      else if (c === ')') profondeur--;
    } else if (c === '(' && /:\w+$/.test(nue)) profondeur = 1;
    else nue += c;
  }
  return nue;
}

/** `METHOD address`, the form of the first cell of a line. */
export function ecritureDe(methode, adresse) {
  return `${methode.toUpperCase()} ${sansMotif(adresse)}`;
}

const sous = (adresse, prefixe) => adresse === prefixe || adresse.startsWith(`${prefixe}/`);

/** Whether a registered route is a write route of the screens: not a read, not behind a token door. */
export function ecritureDEcran(methode, adresse) {
  return !LECTURES.includes(methode.toUpperCase()) && !PAR_JETON.some((p) => sous(adresse, p));
}

/** Whether a registered route is a token door of the API: a write route of `/api/v1` (the alias is never cited). */
export function porteDApi(methode, adresse) {
  return !LECTURES.includes(methode.toUpperCase()) && sous(adresse, '/api/v1');
}

/** The rows of the census tables of a lot: `{ route, geste, verdict, detail }`. */
export function lignesRecensement(markdown) {
  const lignes = [];
  for (const l of markdown.split('\n')) {
    if (!LIGNE.test(l)) continue;
    const cellules = l.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
    if (cellules.length !== 4) throw new Error(`Census row without four cells: ${l.slice(0, 120)}`);
    const [route, geste, verdict, detail] = cellules;
    const [methode, ...adresse] = route.replace(/^`|`$/g, '').split(' ');
    lignes.push({ route: ecritureDe(methode, adresse.join(' ')), geste, verdict, detail });
  }
  return lignes;
}

/** The `AD-…` and `B-…` identifiers a page writes. */
export function identifiantsDe(texte) {
  return texte.match(IDENTIFIANT) ?? [];
}

/** Why a `door` cell does not hold, or null. */
function fautePorte(detail, routesJeton, outils) {
  const [portes] = detail.split(' — ');
  for (const porte of portes.split(' ; ')) {
    const m = /^(API|MCP) `([^`]+)`$/.exec(porte.trim());
    if (!m) return `no API address or MCP tool in « ${porte.trim()} » (write API \`METHOD /api/v1/…\` or MCP \`tool\`, separated by « ; », then an optional « — note »)`;
    const [, genre, nom] = m;
    if (genre === 'MCP') {
      if (!outils.has(nom)) return `the MCP door lists no tool \`${nom}\``;
    } else {
      const espace = nom.indexOf(' ');
      if (!routesJeton.has(ecritureDe(nom.slice(0, espace), nom.slice(espace + 1)))) return `the token API has no write route \`${nom}\``;
    }
  }
  return null;
}

/** The fault of an exception cell (`<kind>: <reason>`), or null. */
function fauteException(detail, identifiants, pageExiste) {
  const deuxPoints = detail.indexOf(':');
  const genre = (deuxPoints < 0 ? detail : detail.slice(0, deuxPoints)).trim();
  const raison = deuxPoints < 0 ? '' : detail.slice(deuxPoints + 1).trim();
  if (!GENRES.includes(genre)) return `unknown kind of exception « ${genre} » (kinds: ${GENRES.join(', ')})`;
  if (!/[\p{L}\p{N}]/u.test(raison)) return `exception « ${genre} » gives no reason after its kind`;
  if (genre === 'decision' && !identifiantsDe(raison).some((i) => identifiants.has(i)) && !(raison.match(PAGE) ?? []).some(pageExiste)) {
    return 'exception « decision » cites neither an identifier written in docs/ nor a page of docs/systemes/ that exists';
  }
  if (genre === 'awaited' && !FONCTION.test(raison)) return 'exception « awaited » names no feature identifier';
  return null;
}

/**
 * The faults of a census against the application, one sentence each, naming the route; empty when whole.
 * `routes`: the write routes of the screens; `routesJeton`: those of `/api/v1`; `outils`: the tools the MCP door lists
 * (all `METHOD address` or names, as sets); `manques`: the closed list of the known gaps; `identifiants`: the `AD-…` and
 * `B-…` of the documentation; `pageExiste(path)`: whether a page of the repository exists.
 */
export function controler(lignes, { routes, routesJeton, outils, manques, identifiants, pageExiste }) {
  const fautes = [];
  const parRoute = new Map();
  for (const l of lignes) parRoute.set(l.route, (parRoute.get(l.route) ?? 0) + 1);

  for (const route of routes) {
    const n = parRoute.get(route) ?? 0;
    if (n === 0) {
      fautes.push(`${route}: no line in the census; write one in docs/guides/gestes-api/lot-<name>.md (| Route | Gesture | Verdict | Door or reason |), verdict ${VERDICTS.join(', ')}; see docs/systemes/api/gestes-ecran.md`);
    } else if (n > 1) fautes.push(`${route}: ${n} lines in the census, one is expected`);
  }

  for (const { route, geste, verdict, detail } of lignes) {
    if (!routes.has(route)) fautes.push(`${route}: the census has a line for a write route of the screens that does not exist`);
    if (geste === '') fautes.push(`${route}: empty gesture`);
    let faute = null;
    if (verdict === 'door') faute = fautePorte(detail, routesJeton, outils);
    else if (verdict === 'exception') faute = fauteException(detail, identifiants, pageExiste);
    else if (verdict === 'missing') faute = manques.includes(route) ? null : '« missing » is not in the closed list MANQUES_CONNUS: a new route takes a door or an exception';
    else faute = `unknown verdict « ${verdict} » (verdicts: ${VERDICTS.join(', ')})`;
    if (faute) fautes.push(`${route}: ${faute}`);
  }

  for (const route of manques) {
    if (!lignes.some((l) => l.route === route && l.verdict === 'missing')) {
      fautes.push(`${route}: listed in MANQUES_CONNUS with no « missing » line in the census; take the entry out`);
    }
  }
  return fautes;
}
