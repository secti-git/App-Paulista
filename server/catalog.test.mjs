import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { createStore, seedPath } from './store.mjs';

const defaults = JSON.parse(await readFile(seedPath, 'utf8'));
const audit = JSON.parse(await readFile(new URL('../docs/servicos-oficiais-2026-11-13.json', import.meta.url), 'utf8'));

test('catálogo corresponde aos nomes, destinos e categorias coletados no portal', () => {
  assert.deepEqual(defaults.categories.map(({ name, url }) => ({ name, url })), audit.categories.map(({ name, url }) => ({ name, url })));
  const expected = new Map();
  for (const category of audit.categories) {
    for (const { name, url } of category.services) {
      if (!expected.has(name)) expected.set(name, { url, categories: [] });
      assert.equal(expected.get(name).url, url);
      expected.get(name).categories.push(category.name);
    }
  }
  // User-requested changes after the original portal audit.
  expected.get('IPTU - 2026').url = 'https://paulista.tributosmunicipais.com.br/gestor/views/publico/portaldocontribuinte/publico/imobiliario/iptuetaxas.xhtml';
  expected.set('Mapa Cultural', { url: 'https://mapacultural.paulista.pe.gov.br/', categories: ['Cidadão'] });
  const expansion = JSON.parse(readFileSync(new URL('../docs/aprova-secretarias-2026-11-13.json', import.meta.url), 'utf8'));
  for (const service of expansion.services) expected.set(service.name, { url: service.url, categories: ['Cidadão', 'Empresas'] });
  assert.equal(defaults.services.length, expected.size);
  assert.equal(new Set(defaults.services.map((item) => item.id)).size, expected.size);
  for (const service of defaults.services) {
    const original = expected.get(service.name);
    assert.ok(original, service.name);
    assert.equal(service.url, original.url);
    assert.deepEqual(service.categories, original.categories);
    assert.equal(service.active, true);
    assert.match(service.url, /^https?:\/\//);
  }
});

test('migração atualiza instalações existentes uma vez e preserva publicações e banners', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'paulista-catalog-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = {
    services: [{ id: 'antigo', name: 'Sem destino', url: '#' }],
    news: [{ id: 'noticia', title: 'Notícia já cadastrada' }],
    highlights: [{ id: 'campanha', title: 'Campanha já cadastrada' }],
    hero: { desktop: '/uploads/banner.png', mobile: '', desktopAlt: '', mobileAlt: '' },
  };
  await writeFile(path.join(directory, 'content.json'), JSON.stringify(previous));
  const store = await createStore(directory);
  const migrated = store.read();
  assert.deepEqual(migrated.services, defaults.services);
  assert.deepEqual(migrated.news, previous.news);
  assert.deepEqual(migrated.highlights, previous.highlights);
  assert.deepEqual(migrated.hero, previous.hero);
  const backupFile = path.join(directory, `content.before-${defaults.catalogRevision}.json`);
  assert.deepEqual(JSON.parse(await readFile(backupFile, 'utf8')), previous);
  await store.update((content) => { content.services[0].active = false; content.services[0].name = 'Edição posterior'; });
  const restarted = await createStore(directory);
  assert.equal(restarted.read().services[0].active, false);
  assert.equal(restarted.read().services[0].name, 'Edição posterior');
  assert.deepEqual(JSON.parse(await readFile(backupFile, 'utf8')), previous);
});


test('expansão do Aprova preserva edições, remove cards genéricos e não reaplica a migração', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'paulista-aprova-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = {
    ...structuredClone(defaults),
    services: [
      { id: 'portal-aprova', name: 'Portal APROVA' },
      { id: 'sistema-aprova', name: 'Sistema APROVA' },
      { id: 'customizado', name: 'Edição já salva', url: 'https://example.com', active: false },
    ],
    highlights: [{ id: 'pesquisa-satisfacao', title: 'Pesquisa', image: '/uploads/pesquisa.jpg', url: 'https://example.com' }],
    presentationRevision: undefined,
  };
  await writeFile(path.join(directory, 'content.json'), JSON.stringify(previous));
  const store = await createStore(directory);
  const content = store.read();
  assert.equal(content.services.length, 10);
  assert.equal(content.services.filter((service) => service.provider === 'aprova').length, 9);
  assert.equal(content.services[0].id, 'customizado');
  assert.equal(content.services[0].active, false);
  assert.equal(content.highlights[0].imageOnly, true);
  assert.equal(content.highlights[0].image, previous.highlights[0].image);
  assert.deepEqual(content.hero, previous.hero);
  const backup = JSON.parse(await readFile(path.join(directory, `content.before-${defaults.presentationRevision}.json`), 'utf8'));
  assert.equal(backup.services.length, 3);
  await store.update((draft) => {
    draft.services = draft.services.filter((service) => service.id !== content.services[1].id);
    draft.highlights[0].imageOnly = false;
  });
  const restarted = await createStore(directory);
  assert.equal(restarted.read().services.length, 9);
  assert.equal(restarted.read().highlights[0].imageOnly, false);
});

test('links de dezembro atualizam somente IPTU e adicionam Mapa Cultural uma vez', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'paulista-links-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = structuredClone(defaults);
  delete previous.serviceLinksRevision;
  previous.services = previous.services.filter((service) => service.id !== 'mapa-cultural');
  previous.services.find((service) => service.id === 'iptu-2026').url = 'https://paulista.tributosmunicipais.com.br/gestor/views/publico/portaldocontribuinte/index.xhtml';
  previous.services.find((service) => service.id === 'monitora-paulista').name = 'Nome personalizado';
  await writeFile(path.join(directory, 'content.json'), JSON.stringify(previous));
  const store = await createStore(directory);
  const content = store.read();
  assert.equal(content.services.find((service) => service.id === 'iptu-2026').url, defaults.services.find((service) => service.id === 'iptu-2026').url);
  assert.equal(content.services.filter((service) => service.id === 'mapa-cultural').length, 1);
  assert.equal(content.services.find((service) => service.id === 'monitora-paulista').name, 'Nome personalizado');
  assert.deepEqual(content.news, previous.news);
  assert.deepEqual(content.hero, previous.hero);
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, `content.before-${defaults.serviceLinksRevision}.json`), 'utf8')), previous);
  await store.update((draft) => {
    draft.services = draft.services.filter((service) => service.id !== 'mapa-cultural');
    draft.services.find((service) => service.id === 'iptu-2026').url = 'https://example.com/iptu';
  });
  const restarted = await createStore(directory);
  assert.equal(restarted.read().services.find((service) => service.id === 'iptu-2026').url, 'https://example.com/iptu');
  assert.equal(restarted.read().services.some((service) => service.id === 'mapa-cultural'), false);
});


test('restaura os cards do Aprova sem imagens uma vez e preserva os demais conteúdos', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'paulista-aprova-cards-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = structuredClone(defaults);
  delete previous.aprovaCardsRevision;
  previous.services = previous.services.filter((service) => service.id !== 'portal-aprova');
  const system = previous.services.find((service) => service.id === 'sistema-aprova');
  Object.assign(system, { active: false, provider: '', image: '/images/pc-aprova.png', imageMobile: '/images/mobile-aprova.png' });
  await writeFile(path.join(directory, 'content.json'), JSON.stringify(previous));
  const store = await createStore(directory);
  const content = store.read();
  for (const id of ['portal-aprova', 'sistema-aprova']) {
    const cards = content.services.filter((service) => service.id === id);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].active, true);
    assert.equal(cards[0].provider, 'aprova');
    assert.equal(cards[0].image, undefined);
    assert.equal(cards[0].imageMobile, undefined);
  }
  assert.deepEqual(content.services.filter((service) => !['portal-aprova', 'sistema-aprova'].includes(service.id)), previous.services.filter((service) => !['portal-aprova', 'sistema-aprova'].includes(service.id)));
  assert.deepEqual(content.news, previous.news);
  assert.deepEqual(content.hero, previous.hero);
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, `content.before-${defaults.aprovaCardsRevision}.json`), 'utf8')), previous);
  await store.update((draft) => { draft.services.find((service) => service.id === 'portal-aprova').active = false; });
  const restarted = await createStore(directory);
  assert.equal(restarted.read().services.find((service) => service.id === 'portal-aprova').active, false);
});
