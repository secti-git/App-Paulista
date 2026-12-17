import http from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createStore, atomicWrite } from './store.mjs';
import { createNewsFeed } from './news.mjs';
import { hashPassword, verifyPassword } from './auth.mjs';
import { authenticateLdap, ldapConfigFromEnv } from './ldap.mjs';
import { HttpError, validateItem, validateHero, imageType } from './validation.mjs';
import { rankServices } from '../src/config/serviceRanking.js';

try { process.loadEnvFile(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const root = fileURLToPath(new URL('../', import.meta.url));
const SESSION_DURATION = 8 * 60 * 60 * 1000;
const digest = (value) => createHash('sha256').update(value).digest('hex');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Envie dados em JSON.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 6 * 1024 * 1024) throw new HttpError(413, 'Arquivo ou formulário muito grande.');
    chunks.push(chunk);
  }
  try {
    const input = JSON.parse(Buffer.concat(chunks).toString());
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
    return input;
  } catch { throw new HttpError(400, 'JSON inválido.'); }
}

export async function createApp({ storageDir = path.resolve(root, process.env.STORAGE_DIR || 'storage'), secureCookie = process.env.COOKIE_SECURE === 'true', staticDir = path.join(root, 'dist'), ldap, authenticate } = {}) {
  const store = await createStore(storageDir);
  const getNews = await createNewsFeed({ storageDir, fallbackFile: path.join(root, 'public/data/news.json') });
  const uploads = path.join(storageDir, 'uploads');
  const credentialsFile = path.join(storageDir, 'admin.json');
  await mkdir(uploads, { recursive: true });
  const sessions = new Map();
  const attempts = new Map();
  const cleanup = setInterval(() => {
    for (const [key, value] of sessions) if (value.expires <= Date.now()) sessions.delete(key);
    for (const [key, value] of attempts) if (value.until <= Date.now()) attempts.delete(key);
  }, 60_000).unref();
  const directory = authenticate ? { external: true } : (ldap === undefined ? ldapConfigFromEnv() : ldap);
  if (directory && !directory.external && !directory.allowedGroup) console.warn('LDAP_ALLOWED_GROUP não está definido: qualquer conta autenticada no Active Directory poderá acessar /admin.');
  const credentials = async () => {
    try { return JSON.parse(await readFile(credentialsFile, 'utf8')); } catch (error) {
      if (error.code === 'ENOENT') throw new HttpError(503, 'Configure o acesso executando npm run admin:setup no servidor.');
      throw error;
    }
  };
  const signIn = authenticate || (directory
    ? (username, password) => authenticateLdap(directory, username, password)
    : async (username, password) => {
      const admin = await credentials();
      const correctPassword = await verifyPassword(password, admin);
      if (username.toLowerCase() !== admin.email || !correctPassword) throw new HttpError(401, 'Usuário ou senha incorretos.');
      return { email: admin.email, name: '', provider: 'local' };
    });
  const cookie = (token, seconds = SESSION_DURATION / 1000) => `paulista_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${seconds}${secureCookie ? '; Secure' : ''}`;

  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method;
      if (pathname.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(method)) {
          let origin;
          try { origin = new URL(req.headers.origin); } catch { throw new HttpError(403, 'Origem da solicitação inválida.'); }
          if (origin.host !== req.headers.host || !['https:', 'http:'].includes(origin.protocol)) throw new HttpError(403, 'Origem da solicitação inválida.');
        }
        const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('paulista_session='))?.slice('paulista_session='.length);
        const session = token && sessions.get(digest(token));
        const authenticated = session && session.expires > Date.now();

        if (pathname === '/api/auth/login' && method === 'POST') {
          const key = req.socket.remoteAddress;
          let limit = attempts.get(key);
          if (!limit || limit.until < Date.now()) { limit = { count: 0, until: Date.now() + 15 * 60_000 }; attempts.set(key, limit); }
          if (limit.count >= 10) throw new HttpError(429, 'Muitas tentativas. Aguarde 15 minutos e tente novamente.');
          limit.count += 1;
          const input = await body(req);
          const username = (typeof input.username === 'string' ? input.username : input.email)?.trim();
          if (!username || typeof input.password !== 'string' || !input.password || username.length > 256 || input.password.length > 256) throw new HttpError(400, 'Informe usuário e senha.');
          const account = await signIn(username, input.password);
          attempts.delete(key);
          if (token) sessions.delete(digest(token));
          const newToken = randomBytes(32).toString('hex');
          const user = { email: account.email, name: account.name || '', provider: account.provider || (directory ? 'ldap' : 'local') };
          sessions.set(digest(newToken), { ...user, expires: Date.now() + SESSION_DURATION });
          res.setHeader('Set-Cookie', cookie(newToken));
          return send(200, user);
        }
        if (pathname === '/api/auth/session' && method === 'GET') return send(200, { user: authenticated ? { email: session.email, name: session.name || '', provider: session.provider || 'local' } : null });
        if (pathname === '/api/news' && method === 'GET') return send(200, await getNews());
        if (pathname === '/api/content' && method === 'GET') {
          const content = store.read();
          for (const collection of ['services', 'news', 'highlights']) content[collection] = content[collection].filter((item) => item.active !== false);
          content.services = rankServices(content.services.map((service) => ({ ...service, accessCount: content.serviceAccess?.[service.id] || 0 })));
          delete content.serviceAccess;
          return send(200, content);
        }
        const accessMatch = /^\/api\/services\/([^/]+)\/access$/.exec(pathname);
        if (accessMatch && method === 'POST') {
          const id = accessMatch[1];
          const accessCount = await store.update((content) => {
            const service = content.services.find((item) => item.id === id && item.active !== false && item.url && item.url !== '#');
            if (!service) throw new HttpError(404, 'Serviço não encontrado.');
            content.serviceAccess ||= {};
            content.serviceAccessStartedAt ||= new Date().toISOString();
            content.serviceAccess[id] = (content.serviceAccess[id] || 0) + 1;
            return content.serviceAccess[id];
          });
          return send(200, { accessCount });
        }
        if (!authenticated) throw new HttpError(401, 'Sua sessão expirou. Entre novamente.');
        if (pathname === '/api/auth/logout' && method === 'POST') {
          sessions.delete(digest(token));
          res.setHeader('Set-Cookie', cookie('', 0));
          return send(200, { ok: true });
        }
        if (pathname === '/api/auth/password' && method === 'PUT') {
          if (directory) throw new HttpError(403, 'A senha é gerenciada pelo Active Directory.');
          const input = await body(req);
          if (typeof input.currentPassword !== 'string' || input.currentPassword.length > 256 || typeof input.password !== 'string' || input.password.length < 12 || input.password.length > 256) throw new HttpError(400, 'Use uma nova senha de 12 a 256 caracteres.');
          const admin = await credentials();
          if (!await verifyPassword(input.currentPassword, admin)) throw new HttpError(400, 'A senha atual está incorreta.');
          await atomicWrite(credentialsFile, { email: admin.email, ...await hashPassword(input.password) });
          sessions.clear();
          res.setHeader('Set-Cookie', cookie('', 0));
          return send(200, { ok: true });
        }
        if (pathname === '/api/admin/content' && method === 'GET') {
          const content = store.read();
          content.services = content.services.map((service) => ({ ...service, accessCount: content.serviceAccess?.[service.id] || 0 }));
          delete content.serviceAccess;
          return send(200, content);
        }
        if (pathname === '/api/admin/hero' && method === 'PUT') {
          const hero = validateHero(await body(req));
          await store.update((content) => { content.hero = hero; });
          return send(200, hero);
        }
        if (pathname === '/api/admin/uploads' && method === 'POST') {
          const input = await body(req);
          if (typeof input.data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.data)) throw new HttpError(400, 'Imagem inválida.');
          const buffer = Buffer.from(input.data, 'base64');
          const type = imageType(buffer);
          if (!buffer.length || buffer.length > 4 * 1024 * 1024) throw new HttpError(413, 'A imagem deve ter até 4 MB.');
          if (!type) throw new HttpError(400, 'Use uma imagem PNG, JPEG, WebP ou GIF.');
          const filename = `${randomUUID()}.${type[0]}`;
          await writeFile(path.join(uploads, filename), buffer, { flag: 'wx', mode: 0o600 });
          return send(201, { url: `/uploads/${filename}` });
        }
        const match = /^\/api\/admin\/(services|news|highlights)(?:\/([^/]+))?(?:\/(move))?$/.exec(pathname);
        if (!match) throw new HttpError(404, 'Endereço não encontrado.');
        const [, collection, id, action] = match;
        if (method === 'POST' && !id) {
          const item = { ...validateItem(collection, await body(req)), id: randomUUID() };
          await store.update((content) => { content[collection].unshift(item); });
          return send(201, item);
        }
        if (id && method === 'POST' && action === 'move') {
          const { direction } = await body(req);
          if (!['up', 'down'].includes(direction)) throw new HttpError(400, 'Direção inválida.');
          await store.update((content) => {
            const items = content[collection];
            const index = items.findIndex((item) => item.id === id);
            if (index === -1) throw new HttpError(404, 'Item não encontrado.');
            const destination = index + (direction === 'up' ? -1 : 1);
            if (destination >= 0 && destination < items.length) [items[index], items[destination]] = [items[destination], items[index]];
          });
          return send(200, { ok: true });
        }
        if (id && !action && ['PUT', 'DELETE'].includes(method)) {
          const replacement = method === 'PUT' ? { ...validateItem(collection, await body(req)), id } : null;
          await store.update((content) => {
            const index = content[collection].findIndex((item) => item.id === id);
            if (index === -1) throw new HttpError(404, 'Item não encontrado.');
            if (replacement) content[collection][index] = replacement;
            else content[collection].splice(index, 1);
          });
          return send(200, replacement || { ok: true });
        }
        throw new HttpError(405, 'Método não permitido.');
      }
      if (!['GET', 'HEAD'].includes(method)) throw new HttpError(405, 'Método não permitido.');
      const isUpload = pathname.startsWith('/uploads/');
      const base = isUpload ? uploads : staticDir;
      const relative = isUpload ? pathname.slice('/uploads/'.length) : pathname.slice(1);
      let file = path.resolve(base, relative || 'index.html');
      if (!file.startsWith(`${base}${path.sep}`)) throw new HttpError(404, 'Arquivo não encontrado.');
      let info;
      try { info = await stat(file); } catch (error) { if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error; }
      if (!info?.isFile()) {
        if (isUpload || (pathname !== '/' && !/^\/agenda(?:\/[^/]+)?\/?$/.test(pathname) && pathname !== '/admin' && pathname !== '/admin/' && !pathname.startsWith('/admin/'))) throw new HttpError(404, 'Arquivo não encontrado.');
        file = path.join(staticDir, 'index.html');
        try { info = await stat(file); } catch { throw new HttpError(503, 'Gere o site com npm run build ou use npm run dev.'); }
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': isUpload || pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
      if (method === 'HEAD') res.end();
      else createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (error) {
      if (!error.status) console.error(error);
      if (!res.headersSent) send(error.status || 500, { error: error.status ? error.message : 'Não foi possível concluir a operação. Tente novamente.' });
      else res.destroy();
    }
  });
  server.on('close', () => clearInterval(cleanup));
  server.requestTimeout = 30_000;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await createApp();
  const port = Number(process.env.PORT || 5174);
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`APP PAULISTA: http://localhost:${port} · Administração: /admin`));
}
