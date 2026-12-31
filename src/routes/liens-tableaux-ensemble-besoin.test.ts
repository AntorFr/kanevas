// Assembled feature kanevas-tableau-liens, written from the need alone (« Livre », B-32, B-33, B-36, contenu.md): a
// link to a sheet fits in a table cell. Every effect through its door (the routes the screens call). Literal expectations.
//
// TEST PLAN
//   nominal    : one Nom / Rôle / Lieu section holding every form at once, one per row; one mention
//   bords      : link in the middle and last column, two links in one cell, no outer pipes, quote, list, CRLF;
//                a session report and a scenario; the editor's preview; the assistant of a player
//   échec      : bare link to a sheet that does not exist, or that the author cannot read; absent target with a text;
//                a key no sheet carries yet, read by a player
//   exclusions : a player learns nothing more than from a paragraph; a GM block and an unreadable source give no
//                mention; a table without a link renders as before; a form in inline code is no link; the escaped bar is
//                a link in a table only; a link taken out of its cell stops counting; a title holding « | » or « ] »
//                completed on save does not cut the row
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterInstance, semerMondeApi } = await import('./monde-routes-instance.js');
const { catalogueDe } = await import('../services/assistant/catalogue.js');

type Section = { id: number; titre: string; html: string; contenu?: string; version: number };

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const connecter = async (compte: string) => {
    const res = await app.inject({
      method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
    });
    const c = res.cookies.find((x) => x.name === 'kanevas_session');
    assert.ok(c);
    return { cookie: `kanevas_session=${c.value}` };
  };
  const antor = await connecter('antor');
  const lea = await connecter('lea');
  const idDe = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  const u = (app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number }).id;
  const b = `/api/univers/${u}`;

  const appel = async (h: { cookie: string }, method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, payload?: object) => {
    const r = await app.inject({ method, url, headers: h, ...(payload === undefined ? {} : { payload }) });
    return { code: r.statusCode, corps: r.body === '' ? null : r.json() };
  };
  const ok = async (h: { cookie: string }, method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, payload?: object) => {
    const r = await appel(h, method, url, payload);
    assert.ok(r.code === 200 || r.code === 201, `${method} ${url} -> ${r.code} ${JSON.stringify(r.corps)}`);
    return r.corps;
  };
  const lire = async (h: { cookie: string }, fid: number) =>
    (await ok(h, 'GET', `${b}/fiches/${fid}`)) as { sections: Section[]; mentions: { titre: string }[] };
  const section = async (h: { cookie: string }, fid: number, titre = 'Table') =>
    (await lire(h, fid)).sections.find((s) => s.titre === titre)!;
  const fiche = async (titre: string, opts: { joueurs?: boolean; cle?: string; type?: string; sousType?: string } = {}) => {
    const f = await ok(antor, 'POST', `${b}/fiches`, { type: opts.type ?? 'lieu', titre, ...(opts.sousType ? { sousType: opts.sousType } : {}) });
    const s = await ok(antor, 'POST', `${b}/fiches/${f.id}/sections`, { titre: 'Table' });
    if (opts.joueurs) await ok(antor, 'PATCH', `${b}/fiches/${f.id}/sections/${s.id}`, { joueursLisent: true });
    if (opts.cle) app.db.prepare('UPDATE fiches SET cle = ? WHERE id = ?').run(opts.cle, f.id);
    return f.id as number;
  };
  const ecrire = async (fid: number, contenu: string) => {
    const s = await section(antor, fid);
    return appel(antor, 'PUT', `${b}/fiches/${fid}/sections/${s.id}/contenu`, { contenu, version: s.version });
  };
  const enregistrer = async (fid: number, contenu: string) => {
    const r = await ecrire(fid, contenu);
    assert.equal(r.code, 200, JSON.stringify(r.corps));
  };
  const html = async (h: { cookie: string }, fid: number) => (await section(h, fid)).html;
  const mentions = async (h: { cookie: string }, fid: number) => (await lire(h, fid)).mentions.map((m) => m.titre);
  /** Rows of every table, each cell's inner HTML, a sheet link shortened to « LIEN(id,text) ». */
  const rangees = (source: string) =>
    [...source.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) =>
      [...r[1].matchAll(/<t[hd](?: [^>]*)?>([\s\S]*?)<\/t[hd]>/g)].map((c) =>
        c[1].replace(new RegExp(`<a class="lien-fiche" href="/univers/${u}/fiche/(\\d+)"[^>]*>([^<]*)</a>`, 'g'), 'LIEN($1,$2)')));
  return { app, antor, lea, u, b, idDe, appel, ok, lire, section, fiche, ecrire, enregistrer, html, mentions, rangees };
}

const ENTETE = '| Nom | Rôle | Lieu |\n|---|---|---|';

test('toutes les formes ensemble, une par ligne : trois cases par ligne, chaque lien ouvre la fiche, une mention', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true, cle: 'cible-jonas' });
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, [
    ENTETE,
    `| [[${id}|Tapé]] | Pilote | Pont |`,
    `| [[${id}]] | Mécano | Soute |`,
    '| [[cle:cible-jonas|Clé]] | Médic | Infirmerie |',
    `| [[${id}\\|Barre]] | Second | Mess |`,
    '| [[cle:cible-jonas\\|Barre clé]] | Mousse | Cale |',
  ].join('\n'));

  assert.equal((await m.section(m.antor, source)).contenu, [
    ENTETE,
    `| [[${id}|Tapé]] | Pilote | Pont |`,
    `| [[${id}|Jonas]] | Mécano | Soute |`,
    `| [[${id}|Clé]] | Médic | Infirmerie |`,
    `| [[${id}\\|Barre]] | Second | Mess |`,
    `| [[${id}|Barre clé]] | Mousse | Cale |`,
  ].join('\n'));
  for (const lecteur of [m.antor, m.lea]) {
    assert.deepEqual(m.rangees(await m.html(lecteur, source)), [
      ['Nom', 'Rôle', 'Lieu'],
      [`LIEN(${id},Tapé)`, 'Pilote', 'Pont'],
      [`LIEN(${id},Jonas)`, 'Mécano', 'Soute'],
      [`LIEN(${id},Clé)`, 'Médic', 'Infirmerie'],
      [`LIEN(${id},Barre)`, 'Second', 'Mess'],
      [`LIEN(${id},Barre clé)`, 'Mousse', 'Cale'],
    ]);
    assert.deepEqual(await m.mentions(lecteur, id), ['Equipage']);
  }
});

test('lien au milieu et en dernière case, deux liens dans une case, tableau sans barres de bord, en citation, en liste, en CRLF', async () => {
  const m = await monter();
  const a = await m.fiche('Aldric', { joueurs: true });
  const b = await m.fiche('Brume', { joueurs: true });
  const cas: [string, string, string[]][] = [
    ['milieu et fin', `${ENTETE}\n| Mira | [[${a}|A]] | [[${b}|B]] |`, ['Mira', `LIEN(${a},A)`, `LIEN(${b},B)`]],
    ['deux dans une case', `${ENTETE}\n| [[${a}|A]] et [[${b}|B]] | Pilote | Pont |`, [`LIEN(${a},A) et LIEN(${b},B)`, 'Pilote', 'Pont']],
    ['sans barres de bord', `Nom | Rôle | Lieu\n---|---|---\n[[${a}|A]] | Pilote | [[${b}|B]]`, [`LIEN(${a},A)`, 'Pilote', `LIEN(${b},B)`]],
    ['citation', `> | Nom | Rôle | Lieu |\n> |---|---|---|\n> | [[${a}|A]] | Pilote | [[${b}]] |`, [`LIEN(${a},A)`, 'Pilote', `LIEN(${b},Brume)`]],
    ['liste', `- équipage\n\n  | Nom | Rôle | Lieu |\n  |---|---|---|\n  | [[${a}|A]] | Pilote | [[${b}|B]] |`, [`LIEN(${a},A)`, 'Pilote', `LIEN(${b},B)`]],
    ['CRLF', `| Nom | Rôle | Lieu |\r\n|---|---|---|\r\n| [[${a}]] | Pilote | [[${b}|B]] |\r\n`, [`LIEN(${a},Aldric)`, 'Pilote', `LIEN(${b},B)`]],
  ];
  let n = 0;
  for (const [nom, contenu, ligne] of cas) {
    const source = await m.fiche(`Source ${n++}`, { joueurs: true });
    await m.enregistrer(source, contenu);
    assert.deepEqual(m.rangees(await m.html(m.antor, source)).at(-1), ligne, nom);
    assert.ok((await m.mentions(m.antor, a)).includes(`Source ${n - 1}`), `${nom}: mention de A`);
    assert.ok((await m.mentions(m.antor, b)).includes(`Source ${n - 1}`), `${nom}: mention de B`);
  }
});

test('compte-rendu écrit par une joueuse et scénario du MJ : le lien tient dans la case et compte la mention', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true });
  const campagne = await m.ok(m.antor, 'POST', `${m.b}/fiches`, {
    type: 'aventure', sousType: 'Campagne', titre: 'La Couronne', sections: [{ titre: 'Présentation', joueursLisent: true }],
  });
  const cr = await m.ok(m.lea, 'POST', `${m.b}/comptes-rendus`, {
    campagneId: campagne.id, titre: 'Séance 3', texte: `${ENTETE}\n| [[${id}]] | Pilote | Pont |`,
  });
  const lu = await m.lire(m.lea, cr.id);
  assert.deepEqual(m.rangees(lu.sections.map((s) => s.html).join('')).at(-1), [`LIEN(${id},Jonas)`, 'Pilote', 'Pont']);

  const scenario = await m.fiche('Le Casse', { type: 'aventure', sousType: 'Scénario' });
  await m.enregistrer(scenario, `${ENTETE}\n| [[${id}|Jonas]] | Pilote | Pont |`);
  assert.deepEqual(m.rangees(await m.html(m.antor, scenario)).at(-1), [`LIEN(${id},Jonas)`, 'Pilote', 'Pont']);
  assert.deepEqual((await m.mentions(m.antor, id)).sort(), ['Le Casse', 'Séance 3']);
});

test('aperçu de l’éditeur et assistant d’une joueuse : la ligne garde ses cases et le lien', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true });
  const source = await m.fiche('Equipage', { joueurs: true });
  const texte = `${ENTETE}\n| [[${id}|Jonas]] | Pilote | Pont |`;
  const apercu = await m.ok(m.antor, 'POST', '/api/apercu', { texte, contexte: { nature: 'section', univers_id: m.u } });
  assert.deepEqual(m.rangees(apercu.html), [['Nom', 'Rôle', 'Lieu'], [`LIEN(${id},Jonas)`, 'Pilote', 'Pont']]);

  await m.enregistrer(source, texte);
  const cat = catalogueDe(m.app.db, m.idDe('lea'), m.u) as unknown as { outils?: unknown };
  const lireFiche = ((cat.outils ?? cat) as { nom: string; executer: (a: unknown) => unknown }[]).find((x) => x.nom === 'lire_fiche')!;
  const sortie = JSON.stringify(await lireFiche.executer({ fiche: source }));
  assert.ok(sortie.includes(`<td>[Jonas](fiche:${id})</td>\\n<td>Pilote</td>\\n<td>Pont</td>`), sortie);
});

test('un lien nu vers une fiche absente, ou que l’auteur ne lit pas, est refusé sans rien écrire', async () => {
  const m = await monter();
  const secret = await m.fiche('Secret');
  const source = await m.fiche('Equipage');
  await m.enregistrer(source, 'avant');
  const r = await m.ecrire(source, `${ENTETE}\n| [[999999]] | Pilote | Pont |`);
  assert.equal(r.code, 400);
  assert.ok(JSON.stringify(r.corps).includes('lien_illisible'), JSON.stringify(r.corps));
  assert.equal((await m.section(m.antor, source)).contenu, 'avant');

  const campagne = await m.ok(m.antor, 'POST', `${m.b}/fiches`, {
    type: 'aventure', sousType: 'Campagne', titre: 'La Couronne', sections: [{ titre: 'Présentation', joueursLisent: true }],
  });
  const cr = await m.appel(m.lea, 'POST', `${m.b}/comptes-rendus`, {
    campagneId: campagne.id, titre: 'Séance 3', texte: `${ENTETE}\n| [[${secret}]] | Pilote | Pont |`,
  });
  assert.equal(cr.code, 400);
  assert.ok(JSON.stringify(cr.corps).includes('lien_illisible'), JSON.stringify(cr.corps));
  assert.ok(!JSON.stringify(cr.corps).includes('Secret'), 'le refus nomme la fiche cachée');
});

test('cible absente : la ligne garde ses cases, « lien cassé » pour le MJ, le seul texte pour la joueuse', async () => {
  const m = await monter();
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, `${ENTETE}\n| [[999999|Fantôme]] | Pilote | Pont |`);
  const mj = m.rangees(await m.html(m.antor, source)).at(-1)!;
  assert.equal(mj.length, 3);
  assert.match(mj[0], /^<span class="lien-casse"[^>]*title="Lien cassé[^"]*"[^>]*>Fantôme<\/span>$/);
  assert.deepEqual(mj.slice(1), ['Pilote', 'Pont']);
  assert.deepEqual(m.rangees(await m.html(m.lea, source)).at(-1), ['Fantôme', 'Pilote', 'Pont']);
});

test('joueuse sans droit sur la cible : pas plus que dans un paragraphe, dans la case comme dans la réponse entière', async () => {
  const m = await monter();
  const secret = await m.fiche('Nom caché', { cle: 'cle-cachee' });
  const source = await m.fiche('Equipage', { joueurs: true });
  const formes = [`[[${secret}|Jonas]]`, '[[cle:cle-cachee|Jonas]]', `[[${secret}\\|Jonas]]`, '[[cle:cle-cachee\\|Jonas]]', `[[${secret}]]`];
  for (const forme of formes) {
    await m.enregistrer(source, `${ENTETE}\n| ${forme} | Pilote | Pont |`);
    const s = await m.section(m.lea, source);
    const texte = forme === `[[${secret}]]` ? 'Nom caché' : 'Jonas'; // a bare link is completed with the title by its author
    assert.deepEqual(m.rangees(s.html).at(-1), [texte, 'Pilote', 'Pont'], forme);
    assert.equal(s.contenu, undefined, forme);
    const tout = JSON.stringify(await m.lire(m.lea, source));
    assert.ok(!tout.includes('cle-cachee') && !tout.includes(`fiche/${secret}`) && !tout.includes('[['), `${forme}: ${tout}`);
  }
});

test('lien dans un bloc MJ ou dans une source illisible : la joueuse ne voit ni le tableau ni la mention', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true });
  const ouverte = await m.fiche('Ouverte', { joueurs: true });
  const fermee = await m.fiche('Fermée');
  await m.enregistrer(ouverte, `Public.\n\n:::mj\n${ENTETE}\n| [[${id}|Traître]] | Pilote | Pont |\n:::`);
  await m.enregistrer(fermee, `${ENTETE}\n| [[${id}|Jonas]] | Pilote | Pont |`);

  assert.deepEqual(m.rangees(await m.html(m.antor, ouverte)).at(-1), [`LIEN(${id},Traître)`, 'Pilote', 'Pont']);
  assert.deepEqual((await m.mentions(m.antor, id)).sort(), ['Fermée', 'Ouverte']);
  assert.deepEqual(await m.mentions(m.lea, id), []);
  const lu = JSON.stringify(await m.lire(m.lea, ouverte));
  assert.ok(!lu.includes('Traître') && !lu.includes('<table'), lu);
});

test('un tableau sans lien se rend comme avant', async () => {
  const m = await monter();
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, '| Nom | Rôle |\n|---|---|\n| a \\| b | [1|2] |\n| `[[x]]` | [[ouvert |\n\nAprès.');
  assert.equal(
    await m.html(m.lea, source),
    '<table>\n<thead>\n<tr>\n<th>Nom</th>\n<th>Rôle</th>\n</tr>\n</thead>\n<tbody>\n'
      + '<tr>\n<td>a | b</td>\n<td>[1</td>\n</tr>\n'
      + '<tr>\n<td><code>[[x]]</code></td>\n<td>[[ouvert</td>\n</tr>\n'
      + '</tbody>\n</table>\n<p>Après.</p>\n',
  );
});

test('forme écrite en code dans une case : la ligne garde ses cases, la forme reste du texte, sans mention', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true });
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, `${ENTETE}\n| \`[[${id}|Jonas]]\` | Pilote | Pont |`);
  assert.deepEqual(m.rangees(await m.html(m.antor, source)).at(-1), [`<code>[[${id}|Jonas]]</code>`, 'Pilote', 'Pont']);
  assert.deepEqual(await m.mentions(m.antor, id), []);
});

test('lien nu vers une fiche dont le titre porte « | » ou « ] » : la case complétée ne coupe pas la ligne', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas | le borgne [ancien]', { joueurs: true });
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, `${ENTETE}\n| [[${id}]] | Pilote | Pont |`);
  const ligne = m.rangees(await m.html(m.lea, source)).at(-1)!;
  assert.equal(ligne.length, 3, JSON.stringify(ligne));
  assert.match(ligne[0], new RegExp(`^LIEN\\(${id},Jonas[^)]*le borgne[^)]*\\)$`));
  assert.deepEqual(ligne.slice(1), ['Pilote', 'Pont']);
  assert.deepEqual(await m.mentions(m.lea, id), ['Equipage']);
});

test('clé pas encore connue dans une case : la joueuse lit le seul texte, ni la clé ni les crochets', async () => {
  const m = await monter();
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, `${ENTETE}\n| [[cle:faction:attendue\\|Jonas]] | Pilote | Pont |`);
  assert.deepEqual(m.rangees(await m.html(m.lea, source)).at(-1), ['Jonas', 'Pilote', 'Pont']);
  const tout = JSON.stringify(await m.lire(m.lea, source));
  assert.ok(!tout.includes('faction:attendue') && !tout.includes('[['), tout);
});

test('un lien retiré de sa case ne compte plus dans « Mentionnée dans »', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true });
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, `${ENTETE}\n| [[${id}|Jonas]] | Pilote | Pont |`);
  assert.deepEqual(await m.mentions(m.antor, id), ['Equipage']);
  await m.enregistrer(source, `${ENTETE}\n| Jonas | Pilote | Pont |`);
  assert.deepEqual(await m.mentions(m.antor, id), []);
});

test('la barre échappée n’est un lien que dans un tableau : dans un paragraphe, ni lien ni mention', async () => {
  const m = await monter();
  const id = await m.fiche('Jonas', { joueurs: true });
  const source = await m.fiche('Equipage', { joueurs: true });
  await m.enregistrer(source, `Voir [[${id}\\|Jonas]].`);
  assert.equal(await m.html(m.antor, source), `<p>Voir [[${id}|Jonas]].</p>\n`);
  assert.deepEqual(await m.mentions(m.antor, id), []);
});
