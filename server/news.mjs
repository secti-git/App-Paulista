import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { atomicWrite } from './store.mjs';

export const OFFICIAL_NEWS_URL = 'https://paulista.pe.gov.br/wp-json/wp/v2/posts?per_page=6&_embed=1&orderby=date&order=desc';
const CACHE_DURATION = 5 * 60_000;
const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };

function plainText(value = '') {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code) => {
      if (!code.startsWith('#')) return entities[code] ?? entity;
      const number = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : '';
    })
    .replace(/\[\s*…\s*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeOfficialNews(posts) {
  if (!Array.isArray(posts) || !posts.length) throw new Error('O portal não retornou notícias.');
  return posts.slice(0, 6).map((post) => {
    const title = plainText(post.title?.rendered);
    const url = new URL(post.link);
    if (!title || url.origin !== 'https://paulista.pe.gov.br' || !/^\d{4}-\d{2}-\d{2}T/.test(post.date)) throw new Error('Notícia inválida no portal oficial.');
    const media = post._embedded?.['wp:featuredmedia']?.[0];
    const terms = post._embedded?.['wp:term']?.flat() || [];
    return {
      id: String(post.id),
      title,
      summary: plainText(post.excerpt?.rendered),
      image: media?.media_details?.sizes?.large?.source_url || media?.source_url || '',
      alt: plainText(media?.alt_text) || title,
      category: plainText(terms.find((term) => term.taxonomy === 'category')?.name || 'Prefeitura do Paulista'),
      date: post.date.slice(0, 10),
      url: url.href,
    };
  });
}

export async function fetchOfficialNews(fetchImpl = fetch) {
  const response = await fetchImpl(OFFICIAL_NEWS_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`API de notícias: HTTP ${response.status}`);
  return normalizeOfficialNews(await response.json());
}

export async function createNewsFeed({ storageDir, fallbackFile, fetchImpl = fetch, now = Date.now }) {
  const file = path.join(storageDir, 'official-news.json');
  let news = [];
  let nextRefresh = 0;
  try {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    if (Array.isArray(saved.news) && saved.news.length) {
      news = saved.news;
      nextRefresh = Number(saved.updatedAt) + CACHE_DURATION;
    }
  } catch (error) { if (error.code !== 'ENOENT') console.warn(`[notícias] Cache indisponível: ${error.message}`); }
  if (!news.length && fallbackFile) {
    try { news = JSON.parse(await readFile(fallbackFile, 'utf8')); } catch { /* Fetch from the official portal on the first request. */ }
  }
  let pending;
  return async function getNews() {
    if (now() < nextRefresh && news.length) return structuredClone(news);
    if (!pending) {
      pending = (async () => {
        try {
          const updated = await fetchOfficialNews(fetchImpl);
          const updatedAt = now();
          news = updated;
          nextRefresh = updatedAt + CACHE_DURATION;
          await atomicWrite(file, { updatedAt, news });
        } catch (error) {
          nextRefresh = now() + 60_000;
          if (!news.length) throw error;
          console.warn(`[notícias] ${error.message}; mantendo a última sincronização.`);
        }
        return structuredClone(news);
      })().finally(() => { pending = null; });
    }
    return pending;
  };
}
