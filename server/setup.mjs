import { mkdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.mjs';

try { process.loadEnvFile(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const directory = path.resolve(fileURLToPath(new URL('../', import.meta.url)), process.env.STORAGE_DIR || 'storage');
const email = (process.env.ADMIN_EMAIL || 'admin@paulista.pe.gov.br').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || randomBytes(18).toString('base64url');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 256) throw new Error('Informe um e-mail válido e uma senha de 12 a 256 caracteres.');
await mkdir(directory, { recursive: true, mode: 0o700 });
try {
  await writeFile(path.join(directory, 'admin.json'), `${JSON.stringify({ email, ...await hashPassword(password) }, null, 2)}\n`, { flag: process.argv.includes('--reset') ? 'w' : 'wx', mode: 0o600 });
  console.log(`Administrador configurado.\nE-mail: ${email}\nSenha inicial: ${password}\nAcesse /admin e altere a senha no painel.`);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('O administrador já está configurado. Para redefinir o acesso, pare o servidor e execute npm run admin:setup -- --reset.');
  process.exitCode = 1;
}
