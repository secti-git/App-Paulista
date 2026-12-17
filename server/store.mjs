import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const seedPath = new URL('../src/content/defaults.json', import.meta.url);

export async function atomicWrite(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, file);
}

export async function createStore(directory) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const file = path.join(directory, 'content.json');
  let content;
  try {
    content = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    content = JSON.parse(await readFile(seedPath, 'utf8'));
    await atomicWrite(file, content);
  }
  const defaults = JSON.parse(await readFile(seedPath, 'utf8'));
  if (content.catalogRevision !== defaults.catalogRevision) {
    // Keep a recovery copy, and import the verified catalogue only once.
    await atomicWrite(path.join(directory, `content.before-${defaults.catalogRevision}.json`), content);
    content.services = structuredClone(defaults.services);
    content.categories = structuredClone(defaults.categories);
    content.hero ||= structuredClone(defaults.hero);
    content.catalogRevision = defaults.catalogRevision;
    await atomicWrite(file, content);
  }
  if (content.presentationRevision !== defaults.presentationRevision) {
    await atomicWrite(path.join(directory, `content.before-${defaults.presentationRevision}.json`), content);
    content.services = content.services.filter((service) => !['portal-aprova', 'sistema-aprova'].includes(service.id) && !['Portal APROVA', 'Sistema APROVA'].includes(service.name));
    const additions = defaults.services.filter((service) => service.id.startsWith('aprova-'));
    const existing = new Set(content.services.map((service) => service.id));
    content.services.push(...structuredClone(additions.filter((service) => !existing.has(service.id))));
    content.departments = structuredClone(defaults.departments);
    const survey = content.highlights.find((highlight) => highlight.id === 'pesquisa-satisfacao');
    if (survey) survey.imageOnly = true;
    content.presentationRevision = defaults.presentationRevision;
    await atomicWrite(file, content);
  }
  if (content.serviceLinksRevision !== defaults.serviceLinksRevision) {
    await atomicWrite(path.join(directory, `content.before-${defaults.serviceLinksRevision}.json`), content);
    const iptu = content.services.find((service) => service.id === 'iptu-2026');
    const previousIptuUrl = 'https://paulista.tributosmunicipais.com.br/gestor/views/publico/portaldocontribuinte/index.xhtml';
    if (iptu?.url === previousIptuUrl) iptu.url = defaults.services.find((service) => service.id === 'iptu-2026').url;
    const culturalMap = defaults.services.find((service) => service.id === 'mapa-cultural');
    if (!content.services.some((service) => service.id === culturalMap.id || service.url === culturalMap.url)) {
      const position = content.services.findIndex((service) => service.id === 'monitora-paulista');
      content.services.splice(position < 0 ? content.services.length : position + 1, 0, structuredClone(culturalMap));
    }
    content.serviceLinksRevision = defaults.serviceLinksRevision;
    await atomicWrite(file, content);
  }
  if (content.aprovaCardsRevision !== defaults.aprovaCardsRevision) {
    await atomicWrite(path.join(directory, `content.before-${defaults.aprovaCardsRevision}.json`), content);
    const cards = defaults.services.filter((service) => ['portal-aprova', 'sistema-aprova'].includes(service.id));
    const missing = cards.filter((card) => !content.services.some((service) => service.id === card.id));
    const position = content.services.findIndex((service) => service.id.startsWith('aprova-'));
    content.services.splice(position < 0 ? content.services.length : position, 0, ...structuredClone(missing));
    for (const service of content.services) {
      if (!cards.some((card) => card.id === service.id)) continue;
      service.provider = 'aprova';
      service.active = true;
      for (const key of ['image', 'imageMobile', 'imageOverlay', 'imageAlt', 'imageFit', 'imagePosition']) delete service[key];
    }
    content.aprovaCardsRevision = defaults.aprovaCardsRevision;
    await atomicWrite(file, content);
  }
  let pending = Promise.resolve();
  return {
    read: () => structuredClone(content),
    update(change) {
      const operation = pending.then(async () => {
        const next = structuredClone(content);
        const result = change(next);
        await atomicWrite(file, next);
        content = next;
        return result;
      });
      pending = operation.catch(() => {});
      return operation;
    },
  };
}
