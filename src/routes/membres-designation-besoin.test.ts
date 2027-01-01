// Review tests of kanevas-connexion-publique-membres (AD-connexion-7, B-connexion-7): add a member by login, mail,
// display name or picked suggestion {compteId, nom}; suggestions {compteId, nom}, never a mail unless it is the display name.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApp } = await import('../app-socle.js');
const { registerBouchonRoutes } = await import('./bouchon.js');
const { registerUniversRoutes } = await import('./univers.js');
const { registerInstanceRoutes } = await import('./instance.js');
const { registerSystemesRoutes } = await import('./systemes.js');
const monter = () => monterApp({ ouvertes: [registerBouchonRoutes], gardees: [registerUniversRoutes, registerInstanceRoutes, registerSystemesRoutes] });
const { assurerCompte, assurerCompteOidc, modifierCompte } = await import('../services/comptes.js');
type App = Awaited<ReturnType<typeof monter>>;
type H = { cookie: string };

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c, `connexion de ${compte}`);
  return { cookie: `kanevas_session=${c.value}` };
}

const PLUSIEURS = 'Plusieurs comptes portent ce nom : saisissez son adresse email.';
const JAMAIS = "Ce compte ne s'est jamais connecté.";

async function monde() {
  const app = await monter();
  const antor = await connecter(app, 'antor');
  const admin = await connecter(app, 'admin');
  const u1 = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'U1' } })).json().id as number;
  const u2 = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'U2' } })).json().id as number;
  const zoe = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'invite@exemple.org' });
  modifierCompte(app.db, zoe.id, { pseudo: 'Zoé' });
  const ajouter = (h: H, univers: number, payload: object) =>
    app.inject({ method: 'POST', url: `/api/univers/${univers}/membres`, headers: h, payload });
  const suggere = async (h: H, univers: number, q: string) =>
    (await app.inject({ method: 'GET', url: `/api/univers/${univers}/comptes?q=${encodeURIComponent(q)}`, headers: h })).json().comptes as { compteId: number; nom: string }[];
  return { app, antor, admin, u1, u2, zoe, ajouter, suggere };
}

test('(a) un compte sans login : ajout par son mail (casse libre) puis, dans un autre univers, par son pseudo sans casse', async () => {
  const { app, antor, u1, u2, zoe, ajouter } = await monde();
  const r1 = await ajouter(antor, u1, { username: 'Invite@Exemple.org' });
  assert.equal(r1.statusCode, 201, r1.body);
  assert.equal(r1.json().compteId, zoe.id);
  assert.equal(r1.json().role, 'joueur');
  const r2 = await ajouter(antor, u2, { username: 'zoé' });
  assert.equal(r2.statusCode, 201, r2.body);
  assert.equal(r2.json().compteId, zoe.id);
  await app.close();
});

test('(b) deux logins « max » et « Max » gardés par la montée : le texte est refusé, le compteId de l’un passe', async () => {
  const { app, antor, u1, ajouter } = await monde();
  const ins = app.db.prepare('INSERT INTO comptes (username, pseudo, cree_le) VALUES (?, ?, ?)');
  ins.run('max', null, '2026-12-01');
  const b = { id: Number(ins.run('Max', 'Max (b)', '2026-12-01').lastInsertRowid) };
  const r = await ajouter(antor, u1, { username: 'Max' });
  assert.equal(r.statusCode, 400);
  assert.ok(r.body.includes(PLUSIEURS), r.body);
  const ok = await ajouter(antor, u1, { compteId: b.id, nom: 'Max (b)' });
  assert.equal(ok.statusCode, 201, ok.body);
  assert.equal(ok.json().compteId, b.id);
  await app.close();
});

const PLUSIEURS_ADRESSE =
  'Plusieurs comptes correspondent à cette adresse : demandez à la personne de choisir un pseudo dans « Mon compte », puis ajoutez-la par ce pseudo.';

const membresDe = (app: App, univers: number) =>
  (app.db.prepare('SELECT compte_id FROM membres WHERE univers_id = ? ORDER BY compte_id').all(univers) as { compte_id: number }[]).map((r) => r.compte_id);

const nomDe = (app: App, id: number) => (app.db.prepare('SELECT nom_affiche AS n FROM comptes WHERE id = ?').get(id) as { n: string }).n;

async function refuse(r: { statusCode: number; body: string }, message: string) {
  assert.equal(r.statusCode, 400, r.body);
  assert.equal((JSON.parse(r.body) as { message: string }).message, message);
}

test('(c) un login « max » et un pseudo « max » d’un autre compte : le texte n’ajoute personne, le compteId ajoute', async () => {
  const { app, antor, u1, ajouter } = await monde();
  const autre = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'autre@exemple.org' });
  modifierCompte(app.db, autre.id, { pseudo: 'max' });
  const parLogin = assurerCompte(app.db, 'max');
  const avant = membresDe(app, u1);
  await refuse(await ajouter(antor, u1, { username: 'max' }), PLUSIEURS);
  await refuse(await ajouter(antor, u1, { username: '  max  ' }), PLUSIEURS);
  assert.deepEqual(membresDe(app, u1), avant);
  const ok = await ajouter(antor, u1, { compteId: parLogin.id, nom: nomDe(app, parLogin.id) });
  assert.equal(ok.statusCode, 201, ok.body);
  assert.equal(ok.json().compteId, parLogin.id);
  await app.close();
});

test('(c bis) un login égal au mail d’un autre compte : refusé au MJ, à l’admin et aux MJ d’un système, personne n’est ajouté', async () => {
  const { app, antor, admin, u1, ajouter } = await monde();
  const bob = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'bob@exemple.org' });
  const intrus = assurerCompteOidc(app.db, { champ: 'login', valeur: 'bob@exemple.org' });
  assert.notEqual(intrus.id, bob.id);
  const sys = (await app.inject({ method: 'POST', url: `/api/univers/${u1}/systeme-nouveau`, headers: antor, payload: { nom: 'Zeta' } })).json();
  const mjs = () => (app.db.prepare('SELECT COUNT(*) AS n FROM membres WHERE compte_id IN (?, ?)').get(bob.id, intrus.id) as { n: number }).n;

  await refuse(await ajouter(antor, u1, { username: 'bob@exemple.org', role: 'mj' }), PLUSIEURS_ADRESSE);
  await refuse(await app.inject({ method: 'POST', url: `/api/instance/univers/${u1}/membres`, headers: admin, payload: { username: 'bob@exemple.org', role: 'mj' } }), PLUSIEURS_ADRESSE);
  await refuse(await app.inject({ method: 'POST', url: `/api/instance/systemes/${sys.id}/membres`, headers: admin, payload: { username: 'bob@exemple.org' } }), PLUSIEURS_ADRESSE);
  assert.equal(mjs(), 0);

  const ok = await ajouter(antor, u1, { compteId: bob.id, nom: nomDe(app, bob.id), role: 'mj' });
  assert.equal(ok.statusCode, 201, ok.body);
  assert.equal(ok.json().compteId, bob.id);
  await app.close();
});

test('(c ter) un mail l’emporte sur un pseudo identique d’un autre compte', async () => {
  const { app, antor, u1, ajouter } = await monde();
  const autre = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'y@exemple.org' });
  modifierCompte(app.db, autre.id, { pseudo: 'bob@exemple.org' });
  const bob = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'bob@exemple.org' });
  const r = await ajouter(antor, u1, { username: 'bob@exemple.org' });
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().compteId, bob.id);
  await app.close();
});

test('(c quater) un compte dont le login, le mail et le pseudo sont le même texte est ajouté par lui', async () => {
  const { app, antor, u1, ajouter } = await monde();
  const c = assurerCompte(app.db, 'sam@exemple.org');
  modifierCompte(app.db, c.id, { mail: 'sam@exemple.org', pseudo: 'sam@exemple.org' });
  const r = await ajouter(antor, u1, { username: 'sam@exemple.org' });
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().compteId, c.id);
  await app.close();
});

test('(c) bords : casse des lettres accentuées, un login et un pseudo partagés, par un nom puis par une adresse', async () => {
  const { app, antor, u1, u2, ajouter } = await monde();
  const elodie = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'e@exemple.org' });
  modifierCompte(app.db, elodie.id, { pseudo: 'Élodie' });
  const r = await ajouter(antor, u1, { username: 'éLODIE' });
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().compteId, elodie.id);

  // « Max » n'est pas le login « max », mais c'est son nom affiché : deux comptes le portent.
  const autre = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'm@exemple.org' });
  modifierCompte(app.db, autre.id, { pseudo: 'MAX' });
  assurerCompte(app.db, 'max');
  await refuse(await ajouter(antor, u2, { username: 'Max' }), PLUSIEURS);

  const a = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'a1@exemple.org' });
  modifierCompte(app.db, a.id, { pseudo: 'moi@ici' });
  const b = assurerCompte(app.db, 'Moi@Ici');
  await refuse(await ajouter(antor, u1, { username: 'moi@ici' }), PLUSIEURS_ADRESSE);
  assert.ok(!membresDe(app, u1).some((id) => id === a.id || id === b.id));
  await app.close();
});

test('(d) échecs : compteId inconnu, texte inconnu ou blanc, compteId non entier, déjà membre', async () => {
  const { app, antor, u1, zoe, ajouter } = await monde();
  for (const payload of [{ compteId: 99999 }, { username: 'personne' }, { username: '   ' }]) {
    const r = await ajouter(antor, u1, payload);
    assert.equal(r.statusCode, 400, JSON.stringify(payload));
    if ('compteId' in payload) assert.ok(r.body.includes(JAMAIS), r.body);
  }
  for (const compteId of [1.5, '1', null]) {
    const r = await ajouter(antor, u1, { compteId });
    assert.equal(r.statusCode, 400, JSON.stringify(compteId));
  }
  assert.equal((await ajouter(antor, u1, {})).statusCode, 400);
  assert.equal((await ajouter(antor, u1, { compteId: zoe.id, nom: 'Zoé' })).statusCode, 201);
  assert.equal((await ajouter(antor, u1, { username: 'zoé' })).statusCode, 400); // already a member: same refusal as by login
  await app.close();
});

test('exclusion : un joueur ne peut pas ajouter ; l’univers inconnu ne révèle rien', async () => {
  const { app, u1, zoe, ajouter } = await monde();
  const lea = await connecter(app, 'lea');
  const r = await ajouter(lea, u1, { compteId: zoe.id, nom: 'Zoé' });
  assert.ok(r.statusCode === 403 || r.statusCode === 404, String(r.statusCode));
  const lu = app.db.prepare('SELECT COUNT(*) AS n FROM membres WHERE compte_id = ?').get(zoe.id) as { n: number };
  assert.equal(lu.n, 0);
  await app.close();
});

test('(e) l’admin ajoute le compte par son mail à un univers et aux MJ d’un système', async () => {
  const { app, antor, admin, u1, zoe } = await monde();
  const r = await app.inject({ method: 'POST', url: `/api/instance/univers/${u1}/membres`, headers: admin, payload: { username: 'invite@exemple.org' } });
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().compteId, zoe.id);
  const sys = (await app.inject({ method: 'POST', url: `/api/univers/${u1}/systeme-nouveau`, headers: antor, payload: { nom: 'Zeta' } })).json();
  const s = await app.inject({ method: 'POST', url: `/api/instance/systemes/${sys.id}/membres`, headers: admin, payload: { username: 'Invite@exemple.org' } });
  assert.equal(s.statusCode, 201, s.body);
  assert.equal(s.json().compteId, zoe.id);
  assert.equal((s.json() as { role: string }).role, 'mj');
  // par compteId aussi, et plusieurs comptes de même nom côté système
  const a = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'm1@exemple.org' });
  modifierCompte(app.db, a.id, { pseudo: 'Dup' });
  assurerCompte(app.db, 'dup');
  const d = await app.inject({ method: 'POST', url: `/api/instance/systemes/${sys.id}/membres`, headers: admin, payload: { username: 'Dup' } });
  assert.equal(d.statusCode, 400);
  assert.ok(d.body.includes(PLUSIEURS), d.body);
  const e = await app.inject({ method: 'POST', url: `/api/instance/systemes/${sys.id}/membres`, headers: admin, payload: { compteId: a.id, nom: 'Dup' } });
  assert.equal(e.statusCode, 201, e.body);
  await app.close();
});

test('(f) suggestions : « Zo » → Zoé ; « invite » (le mail) ne propose pas ce compte ; un compte sans pseudo ni login est proposé sous son mail', async () => {
  const { app, antor, u1, zoe, suggere } = await monde();
  const sansNom = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'gaspard@exemple.org' });
  assert.deepEqual(await suggere(antor, u1, 'Zo'), [{ compteId: zoe.id, nom: 'Zoé' }]);
  assert.deepEqual(await suggere(antor, u1, 'invite'), []);
  assert.deepEqual(await suggere(antor, u1, 'exemple'), []);
  assert.deepEqual(await suggere(antor, u1, 'g'), [{ compteId: sansNom.id, nom: 'gaspard@exemple.org' }]);
  await app.close();
});

test('(f bis) un compte à pseudo ET login : trouvé par l’un ou l’autre préfixe, rendu sous le pseudo, jamais avec son mail ; trié par nom affiché', async () => {
  const { app, antor, u1, suggere } = await monde();
  const c = assurerCompte(app.db, 'zorro');
  modifierCompte(app.db, c.id, { pseudo: 'Alba', mail: 'secret@exemple.org' });
  assert.deepEqual((await suggere(antor, u1, 'zor')).map((x) => x.nom), ['Alba']);
  assert.deepEqual((await suggere(antor, u1, 'alb')).map((x) => x.nom), ['Alba']);
  assert.deepEqual(await suggere(antor, u1, 'secret'), []);
  const tous = await suggere(antor, u1, 'z');
  assert.deepEqual(tous.map((x) => x.nom), ['Alba', 'Zoé']); // « Alba » (login zorro) avant « Zoé »
  for (const x of tous) assert.deepEqual(Object.keys(x).sort(), ['compteId', 'nom']);
  assert.ok(!JSON.stringify(tous).includes('@'));
  // l'ajout par compteId retire le compte des suggestions
  await app.inject({ method: 'POST', url: `/api/univers/${u1}/membres`, headers: antor, payload: { compteId: c.id, nom: 'Alba' } });
  assert.deepEqual((await suggere(antor, u1, 'alb')), []);
  await app.close();
});

test('AD-connexion-9 : « MARIE » ajoute le compte « marie »', async () => {
  const { app, antor, u1, ajouter } = await monde();
  const marie = assurerCompte(app.db, 'marie');
  const r = await ajouter(antor, u1, { username: 'MARIE' });
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().compteId, marie.id);
  await app.close();
});

test('AD-connexion-9 : un pseudo « max » puis un arrivant au login « max » : texte refusé, suggestions à deux noms différents', async () => {
  const { app, antor, u1, ajouter, suggere } = await monde();
  const premier = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'p@exemple.org' });
  modifierCompte(app.db, premier.id, { pseudo: 'max' });
  const arrivant = assurerCompte(app.db, 'max');
  const avant = membresDe(app, u1);
  await refuse(await ajouter(antor, u1, { username: 'max' }), PLUSIEURS);
  assert.deepEqual(membresDe(app, u1), avant);
  assert.deepEqual(await suggere(antor, u1, 'ma'), [{ compteId: premier.id, nom: 'max' }, { compteId: arrivant.id, nom: 'max (2)' }]);
  await app.close();
});

// AD-connexion-7: a number alone designates nobody. Every door, every number, every wrong name: the same refusal.
const AUCUN = 'Aucun compte ne porte cet identifiant.';

test('(d) balayage : un numéro sans son nom affiché exact reçoit partout le refus du compte inconnu, personne n’est ajouté', async () => {
  const { app, antor, admin, u1, zoe, ajouter } = await monde();
  // Accounts whose displayed name is a pseudo, a login and a mail; « zoe » is already a member of the universe.
  const bruno = assurerCompte(app.db, 'bruno');
  const mail = assurerCompteOidc(app.db, { champ: 'mail', valeur: 'carla@exemple.org' });
  const alba = assurerCompte(app.db, 'dora');
  modifierCompte(app.db, alba.id, { pseudo: 'Alba', mail: 'dora@exemple.org' });
  assert.equal((await ajouter(antor, u1, { compteId: zoe.id, nom: 'Zoé' })).statusCode, 201);
  const sys = (await app.inject({ method: 'POST', url: `/api/univers/${u1}/systeme-nouveau`, headers: antor, payload: { nom: 'Zeta' } })).json();

  const comptes = app.db.prepare('SELECT id, nom_affiche AS nom FROM comptes ORDER BY id').all() as { id: number; nom: string }[];
  const dernier = comptes.at(-1)!.id;
  const numeros = [...Array.from({ length: dernier + 3 }, (_, i) => i + 1), 0, -1, Number.MAX_SAFE_INTEGER];
  const essais: object[] = [];
  for (const compteId of numeros) {
    const nom = comptes.find((c) => c.id === compteId)?.nom;
    const autre = comptes.find((c) => c.id !== compteId)!.nom;
    essais.push({ compteId });
    for (const faux of ['faux', '', autre, null, 1, true, {}, [nom ?? 'x']]) essais.push({ compteId, nom: faux });
    if (nom) essais.push({ compteId, nom: nom.toUpperCase() }, { compteId, nom: ` ${nom} ` }, { compteId, username: nom });
  }
  // A name the account has, but not the displayed one: the login or mail hidden behind a pseudo.
  essais.push({ compteId: alba.id, nom: 'dora' }, { compteId: alba.id, nom: 'dora@exemple.org' }, { compteId: zoe.id, nom: 'invite@exemple.org' });

  const membres = () => app.db.prepare('SELECT univers_id, compte_id, role FROM membres ORDER BY univers_id, compte_id').all();
  const avant = membres();
  const portes = [
    { url: `/api/univers/${u1}/membres`, headers: antor, message: JAMAIS },
    { url: `/api/instance/univers/${u1}/membres`, headers: admin, message: JAMAIS },
    { url: `/api/instance/systemes/${sys.id}/membres`, headers: admin, message: AUCUN },
  ];
  for (const porte of portes) {
    // The door's refusal for an unknown account typed as text is the reference body.
    const reference = await app.inject({ method: 'POST', url: porte.url, headers: porte.headers, payload: { username: 'personne' } });
    await refuse(reference, porte.message);
    for (const payload of essais) {
      const r = await app.inject({ method: 'POST', url: porte.url, headers: porte.headers, payload });
      assert.equal(r.statusCode, 400, `${porte.url} ${JSON.stringify(payload)} ${r.body}`);
      assert.equal(r.body, reference.body, `${porte.url} ${JSON.stringify(payload)}`);
    }
    assert.deepEqual(membres(), avant, porte.url);
  }

  // The same accounts with their displayed name, exactly, do pass (the sweep is not refusing everything).
  for (const c of [bruno, mail, alba]) {
    const r = await ajouter(antor, u1, { compteId: c.id, nom: nomDe(app, c.id) });
    assert.equal(r.statusCode, 201, r.body);
    assert.equal(r.json().compteId, c.id);
  }
  for (const porte of portes.slice(1)) {
    const r = await app.inject({ method: 'POST', url: porte.url, headers: porte.headers, payload: { compteId: 99999, nom: 'bruno' } });
    await refuse(r, porte.message);
  }
  const s = await app.inject({ method: 'POST', url: portes[2]!.url, headers: admin, payload: { compteId: alba.id, nom: 'Alba' } });
  assert.equal(s.statusCode, 201, s.body);
  await app.close();
});

test('(d) un compte renommé entre le choix et « Ajouter » : l’ancien nom est refusé, le nouveau ajoute', async () => {
  const { app, antor, u1, zoe, ajouter, suggere } = await monde();
  const [choix] = await suggere(antor, u1, 'Zo');
  modifierCompte(app.db, zoe.id, { pseudo: 'Zora' });
  await refuse(await ajouter(antor, u1, choix!), JAMAIS);
  const [neuf] = await suggere(antor, u1, 'Zo');
  const r = await ajouter(antor, u1, neuf!);
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().compteId, zoe.id);
  await app.close();
});
