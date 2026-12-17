import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createNewsFeed, fetchOfficialNews, normalizeOfficialNews, OFFICIAL_NEWS_URL } from './news.mjs';

const posts = [{
  id: 43841,
  date: '2026-11-27T14:39:13',
  link: 'https://paulista.pe.gov.br/noticia-oficial/',
  title: { rendered: 'Educação &amp; cultura &#8211; Paulista' },
  excerpt: { rendered: '<p>Notícia da <strong>Prefeitura</strong>. [&#8230;]</p>' },
  _embedded: {
    'wp:featuredmedia': [{ source_url: 'https://paulista.pe.gov.br/original.jpg', alt_text: 'Escola municipal', media_details: { sizes: { large: { source_url: 'https://paulista.pe.gov.br/large.jpg' } } } }],
    'wp:term': [[{ taxonomy: 'category', name: 'Educação' }]],
  },
}];
const response = () => new Response(JSON.stringify(posts), { headers: { 'Content-Type': 'application/json' } });
async function directory(t) {
  const storageDir = await mkdtemp(path.join(tmpdir(), 'paulista-news-'));
  t.after(() => rm(storageDir, { recursive: true, force: true }));
  return storageDir;
}

test('importa notícias oficiais com texto limpo, foto, categoria, data e link original', () => {
  const [news] = normalizeOfficialNews(posts);
  assert.deepEqual(news, {
    id: '43841', title: 'Educação & cultura – Paulista', summary: 'Notícia da Prefeitura .',
    image: 'https://paulista.pe.gov.br/large.jpg', alt: 'Escola municipal', category: 'Educação',
    date: '2026-11-27', url: posts[0].link,
  });
  assert.throws(() => normalizeOfficialNews({ error: 'indisponível' }));
  assert.throws(() => normalizeOfficialNews([]));
  assert.throws(() => normalizeOfficialNews([{ ...posts[0], link: 'https://outro-site.test/noticia' }]));
});

test('consulta a API oficial com prazo e ordenação das notícias mais recentes', async () => {
  const news = await fetchOfficialNews(async (url, options) => {
    assert.equal(url, OFFICIAL_NEWS_URL);
    assert.equal(new URL(url).searchParams.get('order'), 'desc');
    assert.ok(options.signal instanceof AbortSignal);
    return response();
  });
  assert.equal(news[0].id, '43841');
  await assert.rejects(fetchOfficialNews(async () => new Response('', { status: 503 })), /HTTP 503/);
});

test('compartilha consultas simultâneas, atualiza após cinco minutos e reutiliza o cache após reiniciar', async (t) => {
  const storageDir = await directory(t);
  let timestamp = Date.UTC(2026, 10, 27);
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return response(); };
  const getNews = await createNewsFeed({ storageDir, fetchImpl, now: () => timestamp });
  const results = await Promise.all([getNews(), getNews(), getNews()]);
  assert.equal(calls, 1);
  assert.deepEqual(results[0], results[1]);
  await getNews();
  assert.equal(calls, 1);
  const restarted = await createNewsFeed({ storageDir, fetchImpl, now: () => timestamp });
  assert.deepEqual(await restarted(), results[0]);
  assert.equal(calls, 1);
  timestamp += 5 * 60_000;
  await restarted();
  assert.equal(calls, 2);
  const saved = JSON.parse(await readFile(path.join(storageDir, 'official-news.json'), 'utf8'));
  assert.equal(saved.updatedAt, timestamp);
  assert.deepEqual(saved.news, results[0]);
});

test('mantém a última sincronização quando o portal falha e limita as novas tentativas', async (t) => {
  const storageDir = await directory(t);
  let timestamp = Date.UTC(2026, 10, 27);
  const cached = await createNewsFeed({ storageDir, fetchImpl: async () => response(), now: () => timestamp });
  const previous = await cached();
  timestamp += 5 * 60_000;
  let calls = 0;
  const getNews = await createNewsFeed({ storageDir, fetchImpl: async () => { calls += 1; throw new Error('Portal indisponível'); }, now: () => timestamp });
  assert.deepEqual(await getNews(), previous);
  assert.deepEqual(await getNews(), previous);
  assert.equal(calls, 1);
  timestamp += 60_000;
  assert.deepEqual(await getNews(), previous);
  assert.equal(calls, 2);
});

test('usa a cópia distribuída com o site quando não há cache e o portal está indisponível', async (t) => {
  const storageDir = await directory(t);
  const fallbackFile = path.join(storageDir, 'news.json');
  const news = normalizeOfficialNews(posts);
  await writeFile(fallbackFile, JSON.stringify(news));
  const getNews = await createNewsFeed({ storageDir, fallbackFile, fetchImpl: async () => new Response('', { status: 503 }) });
  assert.deepEqual(await getNews(), news);
});
