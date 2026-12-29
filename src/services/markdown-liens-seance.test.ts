// The two links of a session in a text (session model § 7.4, § 7.6): admitted by the one Markdown reader, rendered inert and marked.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { extraireLiensSeance, rendreMarkdown } from './markdown.js';

const NATURES = ['section', 'scenario', undefined] as const;

test('un jet et une action cités deviennent une marque inerte qui porte sa clé, jamais un lien', () => {
  for (const nature of NATURES) {
    assert.equal(rendreMarkdown('Tenter [Réparation 8](jet:reparation:8).', { nature }),
      '<p>Tenter <span class="lien-seance" data-lien="jet" data-cle="reparation" data-seuil="8">Réparation 8</span>.</p>\n');
    assert.equal(rendreMarkdown('[L’alarme **sonne**](action:alarme.du-quai)', { nature }),
      '<p><span class="lien-seance" data-lien="action" data-cle="alarme.du-quai">L’alarme <strong>sonne</strong></span></p>\n');
  }
  const rendu = rendreMarkdown('[a](jet:x:1) [b](action:y) [c](https://exemple.test)');
  assert.equal(rendu.match(/<a /g)?.length, 1, 'seul le lien du web est un lien');
  assert.ok(!/href="(jet|action):/.test(rendu));
});

test('une adresse presque bonne est un lien cassé qui dit pourquoi, pas un jet deviné', () => {
  const rendu = rendreMarkdown('[Réparation](jet:reparation) et [Alarme](action:Alarme)');
  assert.equal(rendu, '<p><span class="lien-casse" tabindex="0" title="« jet:reparation » ne se lit pas : un jet s’écrit jet:clé:nombre, par exemple jet:reparation:8.">Réparation</span>'
    + ' et <span class="lien-casse" tabindex="0" title="« action:Alarme » ne se lit pas : une action s’écrit action:clé, par exemple action:alarme.">Alarme</span></p>\n');
  assert.ok(!rendu.includes('lien-seance'));
});

test('les autres adresses gardent leur règle : le web est un lien, un protocole inconnu reste du texte', () => {
  assert.equal(rendreMarkdown('[x](javascript:alert(1)) [y](jeton:a:1) [z](actions:a)'), '<p>[x](javascript:alert(1)) [y](jeton:a:1) [z](actions:a)</p>\n');
  assert.equal(rendreMarkdown('[web](https://exemple.test)'), '<p><a href="https://exemple.test" target="_blank" rel="noopener noreferrer">web</a></p>\n');
});

test('rendu pour être réécrit, le lien garde sa forme Markdown', () => {
  assert.equal(rendreMarkdown('Un [Réparation 8](jet:reparation:8) et [L’alarme](action:alarme).', { nature: 'section', formeLiens: 'markdown' }),
    '<p>Un [Réparation 8](jet:reparation:8) et [L’alarme](action:alarme).</p>\n');
});

test('les liens d’un texte se lisent sur les jetons : dans l’ordre, un par occurrence, jamais dans du code', () => {
  const texte = '[a](jet:x:1) puis [b](action:y), [a](jet:x:1), [c](jet:mal) et `[d](action:code)`\n\n    [e](action:bloc)\n\n:::mj\n[f](action:mj)\n:::\n';
  assert.deepEqual(extraireLiensSeance(texte), ['jet:x:1', 'action:y', 'jet:x:1', 'jet:mal', 'action:mj']);
  assert.deepEqual(extraireLiensSeance('[web](https://exemple.test) et du texte jet:x:1'), []);
});
