const serviceCategories = new Set(['Cidadão', 'Empresas']);
const fields = {
  services: ['name', 'description', 'category', 'categories', 'department', 'provider', 'url', 'image', 'imageMobile', 'imageOverlay', 'imageAlt', 'imageFit', 'imagePosition', 'keywords', 'iconName', 'active', 'popular', 'urlExterna', 'whiteBackground'],
  news: ['title', 'summary', 'category', 'date', 'url', 'image', 'alt', 'active'],
  highlights: ['title', 'description', 'category', 'type', 'date', 'url', 'image', 'action', 'imageOnly', 'active', 'endDate', 'time', 'endTime', 'place', 'address', 'free'],
};
const booleans = new Set(['active', 'popular', 'urlExterna', 'whiteBackground', 'imageOnly', 'free']);

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function validUrl(value) {
  if (!value || value === '#') return true;
  if (/[\x00-\x20\\]/.test(value)) return false;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export function validateItem(collection, input) {
  if (!fields[collection] || !input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Conteúdo inválido.');
  }
  const item = {};
  for (const key of fields[collection]) {
    if (key === 'categories') {
      const categories = input.categories ?? (input.category ? [input.category] : []);
      if (!Array.isArray(categories) || categories.length < 1 || categories.length > 2 || categories.some((name) => !serviceCategories.has(name))) throw new HttpError(400, 'Escolha Cidadão e/ou Empresas.');
      item.categories = [...new Set(categories)];
    } else if (booleans.has(key)) {
      if (input[key] !== undefined && typeof input[key] !== 'boolean') throw new HttpError(400, 'Opção inválida.');
      item[key] = input[key] ?? ['active', 'popular', 'urlExterna'].includes(key);
    } else {
      if (input[key] !== undefined && typeof input[key] !== 'string') throw new HttpError(400, 'Campo de texto inválido.');
      item[key] = (input[key] ?? '').trim();
      const limit = ['description', 'summary', 'keywords'].includes(key) ? 4000 : key === 'title' ? 300 : key === 'name' ? 180 : 2048;
      if (item[key].length > limit) throw new HttpError(400, 'Um dos campos excede o limite de caracteres.');
      if (['url', 'image', 'imageMobile', 'imageOverlay'].includes(key) && !validUrl(item[key])) throw new HttpError(400, 'Use um endereço http(s) ou um caminho iniciado por /.');
    }
  }
  if (!(item.name || item.title)) throw new HttpError(400, 'Informe o nome ou título.');
  if (item.imageFit && !['cover', 'contain'].includes(item.imageFit)) throw new HttpError(400, 'Enquadramento inválido.');
  if (collection === 'services') {
    item.imageFit ||= 'cover';
    item.iconName ||= 'Building2';
    item.category = item.categories[0];
    if (!item.url || item.url === '#') throw new HttpError(400, 'Informe o link oficial do serviço.');
  }
  if (collection === 'highlights') {
    if (!['event', 'campaign'].includes(item.type)) throw new HttpError(400, 'Escolha evento ou campanha.');
    item.action ||= 'Saiba mais';
    if (item.category.length > 100) throw new HttpError(400, 'A categoria deve ter até 100 caracteres.');
    if (item.type === 'event' && !item.date) throw new HttpError(400, 'Informe a data do evento.');
    if (item.endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(item.endDate) || Number.isNaN(Date.parse(item.endDate)) || new Date(item.endDate).toISOString().slice(0, 10) !== item.endDate)) throw new HttpError(400, 'Data de término inválida.');
    if (item.endDate && (!item.date || item.endDate < item.date)) throw new HttpError(400, 'O término deve ser igual ou posterior ao início.');
    for (const key of ['time', 'endTime']) if (item[key] && !/^([01]\d|2[0-3]):[0-5]\d$/.test(item[key])) throw new HttpError(400, 'Horário inválido.');
    if (item.endTime && !item.time) throw new HttpError(400, 'Informe o horário de início.');
    if (item.time && item.endTime && (!item.endDate || item.endDate === item.date) && item.endTime < item.time) throw new HttpError(400, 'O horário de término deve ser posterior ao início.');
  }
  if (item.date && (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || Number.isNaN(Date.parse(item.date)) || new Date(item.date).toISOString().slice(0, 10) !== item.date)) throw new HttpError(400, 'Data inválida.');
  if (collection === 'news' && !item.date) throw new HttpError(400, 'Informe a data da notícia.');
  if (collection !== 'services' && (!item.image || !item.url || item.url === '#')) throw new HttpError(400, 'Informe a imagem e o link da publicação.');
  return item;
}

function validateHeroBanner(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'Banner inválido.');
  const hero = {};
  for (const key of ['desktop', 'mobile', 'desktopAlt', 'mobileAlt']) {
    if (typeof input[key] !== 'string') throw new HttpError(400, 'Preencha os campos do banner.');
    hero[key] = input[key].trim();
    if (hero[key].length > (key.endsWith('Alt') ? 300 : 2048)) throw new HttpError(400, 'Um dos campos excede o limite de caracteres.');
    if (!key.endsWith('Alt') && (hero[key] === '#' || !validUrl(hero[key]))) throw new HttpError(400, 'Use um endereço de imagem http(s) ou um caminho iniciado por /.');
  }
  return hero;
}

function validateHeroLink(value = '') {
  if (typeof value !== 'string' || value.trim().length > 2048 || value.trim() === '#' || !validUrl(value.trim())) {
    throw new HttpError(400, 'Use um link de destino http(s) ou um caminho iniciado por /.');
  }
  return value.trim();
}

export function validateHero(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'Banners inválidos.');
  if (input.carouselEnabled !== undefined && typeof input.carouselEnabled !== 'boolean') throw new HttpError(400, 'Opção de carrossel inválida.');
  if (input.slides === undefined) {
    if (input.carouselEnabled) throw new HttpError(400, 'Adicione os banners do carrossel.');
    const hero = validateHeroBanner(input);
    if (input.url !== undefined) hero.url = validateHeroLink(input.url);
    if (input.carouselEnabled !== undefined) hero.carouselEnabled = input.carouselEnabled;
    return hero;
  }
  if (!Array.isArray(input.slides) || !input.slides.length || input.slides.length > 20) throw new HttpError(400, 'Cadastre de 1 a 20 banners.');
  const ids = new Set();
  const slides = input.slides.map((slide, index) => {
    const banner = validateHeroBanner(slide);
    if (typeof slide.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(slide.id) || ids.has(slide.id)) throw new HttpError(400, 'Identificador de banner inválido ou repetido.');
    ids.add(slide.id);
    const url = validateHeroLink(slide.url);
    if (input.carouselEnabled && (!banner.desktop && !banner.mobile)) throw new HttpError(400, `Adicione uma imagem ao banner ${index + 1} ou remova esse banner.`);
    if (input.carouselEnabled && !url) throw new HttpError(400, `Informe o link de destino do banner ${index + 1}.`);
    return { id: slide.id, ...banner, url };
  });
  const { id, ...first } = slides[0];
  return { ...first, carouselEnabled: input.carouselEnabled ?? false, slides };
}

export function imageType(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return ['png', 'image/png'];
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return ['jpg', 'image/jpeg'];
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return ['webp', 'image/webp'];
  if (['GIF87a', 'GIF89a'].includes(buffer.subarray(0, 6).toString())) return ['gif', 'image/gif'];
  return null;
}
