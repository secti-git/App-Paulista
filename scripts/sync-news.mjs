import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fetchOfficialNews } from '../server/news.mjs';

const DATA_DIRECTORY = join(process.cwd(), 'public', 'data');
const IMAGE_DIRECTORY = join(process.cwd(), 'public', 'images', 'news');
const OUTPUT_FILE = join(DATA_DIRECTORY, 'news.json');

async function downloadImage(url, postId) {
  if (!url) return null;
  const extension = extname(new URL(url).pathname).toLowerCase() || '.jpg';
  const safeExtension = ['.jpg', '.jpeg', '.png', '.webp'].includes(extension) ? extension : '.jpg';
  const filename = `${postId}${safeExtension}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Imagem ${postId}: HTTP ${response.status}`);
  await writeFile(join(IMAGE_DIRECTORY, filename), Buffer.from(await response.arrayBuffer()));
  return `/images/news/${filename}`;
}

async function syncNews() {
  await mkdir(DATA_DIRECTORY, { recursive: true });
  await mkdir(IMAGE_DIRECTORY, { recursive: true });

  const posts = await fetchOfficialNews();

  const news = await Promise.all(posts.map(async (post) => {
    const remoteImage = post.image;
    let image = remoteImage;
    try {
      image = await downloadImage(remoteImage, post.id) ?? remoteImage;
    } catch (error) {
      console.warn(`[notícias] ${error.message}; usando imagem remota.`);
    }

    return {
      ...post,
      image,
    };
  }));

  await writeFile(OUTPUT_FILE, `${JSON.stringify(news, null, 2)}\n`, 'utf8');
  console.log(`[notícias] ${news.length} publicações sincronizadas do portal oficial.`);
}

syncNews().catch(async (error) => {
  try {
    await readFile(OUTPUT_FILE, 'utf8');
    console.warn(`[notícias] Portal indisponível (${error.message}). Mantendo a última sincronização.`);
  } catch {
    console.error(`[notícias] Não foi possível sincronizar: ${error.message}`);
    process.exitCode = 1;
  }
});
