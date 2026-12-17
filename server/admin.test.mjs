import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { createApp } from './index.mjs';
import { hashPassword } from './auth.mjs';
import { HttpError } from './validation.mjs';

const email = 'editor@example.com';
const password = 'Uma-senha-de-teste-123';

test('acessos públicos ordenam serviços, preservam contagens concorrentes e persistem após edição e reinício', async (t) => {
  const { request, login, restart } = await fixture(t);
  const initial = (await request('/api/content')).data.services;
  const target = initial.at(-1);
  const other = initial.at(-2);
  const access = (id) => request(`/api/services/${id}/access`, { method: 'POST', authenticated: false });
  assert.equal(target.accessCount, 0);
  const clicks = await Promise.all(Array.from({ length: 12 }, () => access(target.id)));
  assert.ok(clicks.every((response) => response.status === 200));
  await access(other.id);
  const ranked = (await request('/api/content')).data.services;
  assert.equal(ranked[0].id, target.id);
  assert.equal(ranked[0].accessCount, 12);
  assert.equal(ranked[1].id, other.id);
  assert.deepEqual(ranked.slice(2).map((service) => service.id), initial.filter((service) => ![target.id, other.id].includes(service.id)).map((service) => service.id));
  assert.equal((await request('/api/admin/content', { authenticated: false })).status, 401);
  await login();
  const updated = await request(`/api/admin/services/${target.id}`, { method: 'PUT', data: { ...target, name: 'Serviço atualizado', accessCount: 9999 } });
  assert.equal(updated.status, 200);
  const admin = (await request('/api/admin/content')).data;
  assert.equal(admin.services.find((service) => service.id === target.id).accessCount, 12);
  assert.ok(admin.serviceAccessStartedAt);
  await restart();
  const persisted = (await request('/api/content')).data.services[0];
  assert.equal(persisted.id, target.id);
  assert.equal(persisted.name, 'Serviço atualizado');
  assert.equal(persisted.accessCount, 12);
});

test('acessos rejeitam origem externa, serviços inexistentes e ocultos sem alterar o ranking', async (t) => {
  const { request, login } = await fixture(t);
  const service = (await request('/api/content')).data.services[0];
  assert.equal((await request(`/api/services/${service.id}/access`, { method: 'POST', origin: 'https://outro.example' })).status, 403);
  assert.equal((await request('/api/services/inexistente/access', { method: 'POST' })).status, 404);
  await login();
  await request(`/api/admin/services/${service.id}`, { method: 'PUT', data: { ...service, active: false } });
  assert.equal((await request(`/api/services/${service.id}/access`, { method: 'POST', authenticated: false })).status, 404);
  const admin = (await request('/api/admin/content')).data;
  assert.equal(admin.services.find((item) => item.id === service.id).accessCount, 0);
});

async function fixture(t, options = {}) {
  const storageDir = await mkdtemp(path.join(tmpdir(), 'paulista-admin-'));
  const staticDir = path.join(storageDir, 'site');
  await mkdir(staticDir);
  await writeFile(path.join(staticDir, 'index.html'), '<!doctype html><title>APP PAULISTA</title><div id="root"></div>');
  if (!options.withoutAdmin) await writeFile(path.join(storageDir, 'admin.json'), JSON.stringify({ email, ...await hashPassword(password) }));
  let server;
  let base;
  let cookie = '';
  async function start() {
    server = await createApp({ storageDir, staticDir, secureCookie: options.secureCookie, ldap: null, authenticate: options.authenticate });
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}`;
  }
  async function stop() { server.closeIdleConnections(); await new Promise((resolve) => server.close(resolve)); }
  await start();
  t.after(async () => { await stop(); await rm(storageDir, { recursive: true, force: true }); });
  async function request(route, { method = 'GET', data, origin, authenticated = true } = {}) {
    const response = await fetch(`${base}${route}`, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: origin || base, ...(authenticated && cookie ? { Cookie: cookie } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    const text = await response.text();
    let value; try { value = JSON.parse(text); } catch { value = text; }
    return { status: response.status, data: value, headers: response.headers };
  }
  const login = () => request('/api/auth/login', { method: 'POST', data: { email, password } });
  return { request, login, storageDir, restart: async () => { await stop(); cookie = ''; await start(); } };
}

test('o conteúdo público funciona sem login e a administração exige autenticação', async (t) => {
  const { request } = await fixture(t);
  const content = await request('/api/content');
  assert.equal(content.status, 200);
  assert.equal(content.data.services.length, 38);
  assert.equal(content.data.highlights.length, 3);
  assert.equal((await request('/api/auth/session')).data.user, null);
  assert.equal((await request('/api/admin/content')).status, 401);
  assert.equal((await request('/api/admin/services', { method: 'POST', data: { name: 'Sem permissão' } })).status, 401);
  assert.equal((await request('/admin')).status, 200);
  assert.equal((await request('/admin/noticias')).status, 200);
});

test('login valida senha, protege a sessão e encerra o acesso ao sair', async (t) => {
  const { request, login } = await fixture(t, { secureCookie: true });
  assert.equal((await request('/api/auth/login', { method: 'POST', data: { email, password: 'incorreta' } })).status, 401);
  const response = await login();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.match(response.headers.get('set-cookie'), /; Secure/);
  assert.equal((await request('/api/auth/session')).data.user.email, email);
  assert.equal((await request('/api/admin/content')).status, 200);
  assert.equal((await request('/api/auth/logout', { method: 'POST' })).status, 200);
  assert.equal((await request('/api/admin/content')).status, 401);
});

test('bloqueia solicitações de outra origem, JSON inválido e tentativas repetidas de login', async (t) => {
  const { request } = await fixture(t);
  assert.equal((await request('/api/auth/login', { method: 'POST', origin: 'https://outro-site.example', data: { email, password } })).status, 403);
  assert.equal((await request('/api/auth/login', { method: 'POST', data: null })).status, 400);
  for (let i = 0; i < 9; i++) await request('/api/auth/login', { method: 'POST', data: { email, password: 'errada' } });
  assert.equal((await request('/api/auth/login', { method: 'POST', data: { email, password } })).status, 429);
});

test('cria, edita, oculta, ordena e exclui conteúdo com persistência após reiniciar', async (t) => {
  const { request, login, storageDir, restart } = await fixture(t);
  await login();
  const result = await request('/api/admin/services', { method: 'POST', data: { name: 'Novo serviço', category: 'Cidadão', url: 'https://example.com', active: false } });
  assert.equal(result.status, 201);
  const item = result.data;
  assert.ok(item.id);
  assert.equal((await request('/api/content')).data.services.some((row) => row.id === item.id), false);
  assert.equal((await request(`/api/admin/services/${item.id}`, { method: 'PUT', data: { ...item, name: 'Serviço publicado', active: true } })).status, 200);
  assert.equal((await request('/api/content')).data.services[0].name, 'Serviço publicado');
  await request(`/api/admin/services/${item.id}/move`, { method: 'POST', data: { direction: 'down' } });
  assert.equal((await request('/api/content')).data.services[1].id, item.id);
  const disk = JSON.parse(await readFile(path.join(storageDir, 'content.json'), 'utf8'));
  assert.equal(disk.services[1].name, 'Serviço publicado');
  await restart(); await login();
  assert.equal((await request('/api/content')).data.services[1].id, item.id);
  await request(`/api/admin/services/${item.id}`, { method: 'DELETE' });
  assert.equal((await request('/api/content')).data.services.some((row) => row.id === item.id), false);
});

test('notícias, eventos e campanhas publicados aparecem no conteúdo público', async (t) => {
  const { request, login } = await fixture(t); await login();
  const common = { title: 'Publicação de teste', date: '2026-11-06', image: '/images/pc-aprova.png', url: 'https://example.com', active: true };
  for (const [collection, extra] of [['news', { summary: 'Resumo' }], ['highlights', { description: 'Detalhes', type: 'event' }], ['highlights', { type: 'campaign' }]]) {
    const result = await request(`/api/admin/${collection}`, { method: 'POST', data: { ...common, ...extra } });
    assert.equal(result.status, 201);
    assert.equal((await request('/api/content')).data[collection][0].id, result.data.id);
  }
  for (const url of ['javascript:alert(1)', '//outro-site.example', '/\\outro-site.example']) {
    assert.equal((await request('/api/admin/news', { method: 'POST', data: { ...common, url } })).status, 400);
  }
  assert.equal((await request('/api/admin/news', { method: 'POST', data: { ...common, date: '2026-02-30' } })).status, 400);
  assert.equal((await request('/api/admin/highlights', { method: 'POST', data: { ...common, type: 'invalid' } })).status, 400);
});

test('salvamentos simultâneos preservam ambos os registros', async (t) => {
  const { request, login } = await fixture(t); await login();
  const results = await Promise.all(['Card A', 'Card B'].map((name) => request('/api/admin/services', { method: 'POST', data: { name, category: 'Cidadão', url: 'https://example.com' } })));
  assert.deepEqual(results.map((result) => result.status), [201, 201]);
  const content = (await request('/api/admin/content')).data;
  assert.equal(content.services.length, 40);
  for (const result of results) assert.ok(content.services.some((item) => item.id === result.data.id));
});

test('upload exige autenticação e formato de imagem permitido', async (t) => {
  const { request, login } = await fixture(t);
  const image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  assert.equal((await request('/api/admin/uploads', { method: 'POST', data: { data: image } })).status, 401);
  await login();
  const uploaded = await request('/api/admin/uploads', { method: 'POST', data: { data: image } });
  assert.equal(uploaded.status, 201);
  assert.match(uploaded.data.url, /^\/uploads\/[a-f0-9-]+\.png$/);
  const served = await request(uploaded.data.url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.equal((await request('/api/admin/uploads', { method: 'POST', data: { data: Buffer.from('<svg onload="alert(1)"></svg>').toString('base64') } })).status, 400);
  assert.equal((await request('/api/admin/uploads', { method: 'POST', data: { data: Buffer.alloc(4 * 1024 * 1024 + 1, 1).toString('base64') } })).status, 413);
  assert.equal((await request('/uploads/..%2fadmin.json')).status, 404);
});

test('alterar senha invalida sessões e armazena apenas o hash', async (t) => {
  const { request, login, storageDir } = await fixture(t); await login();
  const newPassword = 'Uma-nova-senha-456';
  assert.equal((await request('/api/auth/password', { method: 'PUT', data: { currentPassword: 'incorreta', password: newPassword } })).status, 400);
  assert.equal((await request('/api/auth/password', { method: 'PUT', data: { currentPassword: password, password: newPassword } })).status, 200);
  assert.equal((await request('/api/admin/content')).status, 401);
  assert.equal((await login()).status, 401);
  assert.equal((await request('/api/auth/login', { method: 'POST', data: { email, password: newPassword } })).status, 200);
  const stored = await readFile(path.join(storageDir, 'admin.json'), 'utf8');
  assert.ok(!stored.includes(password) && !stored.includes(newPassword));
});

test('sem administrador configurado não existe cadastro público ou senha padrão', async (t) => {
  const { request } = await fixture(t, { withoutAdmin: true });
  assert.equal((await request('/api/auth/login', { method: 'POST', data: { email, password } })).status, 503);
  assert.equal((await request('/api/auth/register', { method: 'POST', data: { email, password } })).status, 401);
});

test('login pelo Active Directory abre a sessão e não troca a senha local', async (t) => {
  const { request } = await fixture(t, {
    withoutAdmin: true,
    authenticate: async (username, password) => {
      if (username !== 'ana' || password !== 'senha-do-ad') throw new HttpError(401, 'Usuário ou senha incorretos.');
      return { email: 'ana@paulista.local', name: 'Ana Lima', provider: 'ldap' };
    },
  });
  assert.equal((await request('/api/auth/login', { method: 'POST', data: { username: 'ana', password: 'errada' } })).status, 401);
  const response = await request('/api/auth/login', { method: 'POST', data: { username: 'ana', password: 'senha-do-ad' } });
  assert.equal(response.status, 200);
  assert.equal(response.data.provider, 'ldap');
  assert.equal((await request('/api/auth/session')).data.user.name, 'Ana Lima');
  assert.equal((await request('/api/admin/content')).status, 200);
  assert.equal((await request('/api/auth/password', { method: 'PUT', data: { currentPassword: 'senha-do-ad', password: 'uma-senha-nova-123' } })).status, 403);
});


test('banners independentes exigem login, validam URLs e persistem após reiniciar', async (t) => {
  const { request, login, restart } = await fixture(t);
  const empty = { desktop: '', mobile: '', desktopAlt: '', mobileAlt: '' };
  assert.deepEqual((await request('/api/content')).data.hero, empty);
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: empty })).status, 401);
  await login();
  for (const desktop of ['#', 'javascript:alert(1)', '//example.com/banner.png', '/\\example.com/banner.png']) {
    assert.equal((await request('/api/admin/hero', { method: 'PUT', data: { ...empty, desktop } })).status, 400);
  }
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: { desktop: [] } })).status, 400);
  const banners = { ...empty, desktop: '/images/pc-paulista.png', mobile: '/images/mobile-paulista.png', desktopAlt: 'Banner desktop', mobileAlt: 'Banner celular' };
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: banners })).status, 200);
  await restart(); await login();
  assert.deepEqual((await request('/api/content')).data.hero, banners);
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: { ...banners, desktop: '' } })).status, 200);
  assert.equal((await request('/api/content')).data.hero.mobile, banners.mobile);
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: empty })).status, 200);
  assert.deepEqual((await request('/api/content')).data.hero, empty);
});

test('carrossel salva imagens e links por banner, preserva ordem e permite desativar sem perder fotos', async (t) => {
  const { request, login, restart } = await fixture(t);
  const first = { id: 'primeiro', desktop: '/images/pc-paulista.png', mobile: '/images/mobile-paulista.png', desktopAlt: 'Prefeitura', mobileAlt: 'Prefeitura no celular', url: 'https://example.com/prefeitura' };
  const second = { ...first, id: 'segundo', desktop: '/images/pc-aprova.png', mobile: '', url: '/servicos' };
  const hero = { carouselEnabled: true, slides: [first, second] };
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: hero })).status, 401);
  await login();
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: hero })).status, 200);
  await restart(); await login();
  const saved = (await request('/api/content')).data.hero;
  assert.equal(saved.carouselEnabled, true);
  assert.deepEqual(saved.slides, [first, second]);
  assert.equal(saved.desktop, first.desktop);
  assert.equal(saved.url, first.url);
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: { ...hero, carouselEnabled: false, slides: [second, first] } })).status, 200);
  const disabled = (await request('/api/content')).data.hero;
  assert.equal(disabled.carouselEnabled, false);
  assert.deepEqual(disabled.slides, [second, first]);
  assert.equal(disabled.desktop, second.desktop);
  assert.equal(disabled.mobile, '');
});

test('carrossel rejeita banners sem imagem ou link, URLs inseguras e listas inválidas sem alterar publicação', async (t) => {
  const { request, login } = await fixture(t); await login();
  const slide = { id: 'banner-1', desktop: '/images/pc-paulista.png', mobile: '', desktopAlt: 'Prefeitura', mobileAlt: '', url: 'https://example.com' };
  const hero = { carouselEnabled: true, slides: [slide] };
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: hero })).status, 200);
  const published = (await request('/api/content')).data.hero;
  const invalid = [
    { carouselEnabled: true }, { ...hero, carouselEnabled: 'true' },
    { ...hero, slides: [] }, { ...hero, slides: {} },
    { ...hero, slides: [null] }, { ...hero, slides: [slide, slide] },
    { ...hero, slides: Array.from({ length: 21 }, (_, index) => ({ ...slide, id: `banner-${index}` })) },
    ...['', '#', 'javascript:alert(1)', '//example.com', '/\\example.com', 'https://exa\nmple.com'].map((url) => ({ ...hero, slides: [{ ...slide, url }] })),
    { ...hero, slides: [{ ...slide, url: 5 }] },
    { ...hero, slides: [{ ...slide, desktop: '', mobile: '' }] },
    { ...hero, slides: [{ ...slide, mobile: 'javascript:alert(1)' }] },
    { ...hero, slides: [{ ...slide, desktopAlt: 'a'.repeat(301) }] },
  ];
  for (const input of invalid) {
    assert.equal((await request('/api/admin/hero', { method: 'PUT', data: input })).status, 400, JSON.stringify(input));
    assert.deepEqual((await request('/api/content')).data.hero, published);
  }
  assert.equal((await request('/api/admin/hero', { method: 'PUT', data: { ...hero, carouselEnabled: false, slides: [{ ...slide, desktop: '', url: '' }] } })).status, 200);
});

test('serviços exigem destino e categorias oficiais e preservam associação a ambas', async (t) => {
  const { request, login } = await fixture(t); await login();
  const service = { name: 'Serviço de teste', url: 'https://example.com', categories: ['Cidadão', 'Empresas'] };
  for (const url of ['', '#', 'javascript:alert(1)']) {
    assert.equal((await request('/api/admin/services', { method: 'POST', data: { ...service, url } })).status, 400);
  }
  for (const categories of [[], ['Servidor'], ['Saúde'], 'Cidadão']) {
    assert.equal((await request('/api/admin/services', { method: 'POST', data: { ...service, categories } })).status, 400);
  }
  const result = await request('/api/admin/services', { method: 'POST', data: service });
  assert.equal(result.status, 201);
  assert.deepEqual(result.data.categories, ['Cidadão', 'Empresas']);
  const published = (await request('/api/content')).data.services.find((item) => item.id === result.data.id);
  assert.deepEqual(published.categories, ['Cidadão', 'Empresas']);
});

test('agenda abre diretamente e eventos com categoria, período e local persistem após reiniciar', async (t) => {
  const { request, login, restart } = await fixture(t);
  for (const route of ['/agenda', '/agenda/', '/agenda/oficina-cultural', '/agenda/oficina-cultural/']) {
    const page = await request(route);
    assert.equal(page.status, 200);
    assert.match(page.data, /id="root"/);
  }
  await login();
  const event = { title: 'Encontro cultural', type: 'event', category: 'Cultura popular', date: '2026-12-19', endDate: '2026-12-20', time: '18:00', endTime: '22:00', place: 'Centro', address: 'Praça municipal', free: true, image: '/images/pc-aprova.png', url: 'https://example.com', active: true };
  const result = await request('/api/admin/highlights', { method: 'POST', data: event });
  assert.equal(result.status, 201);
  await restart();
  const saved = (await request('/api/content')).data.highlights.find((item) => item.id === result.data.id);
  for (const [key, value] of Object.entries(event)) assert.equal(saved[key], value);
});
