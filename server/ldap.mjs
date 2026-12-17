import { Client, InvalidCredentialsError, SizeLimitExceededError } from 'ldapts';
import { HttpError } from './validation.mjs';

const DEFAULT_FILTER = '(|(sAMAccountName={{username}})(userPrincipalName={{username}})(mail={{username}}))';

export function escapeFilter(value) {
  return String(value).replace(/[\0*()\\]/g, (char) => `\\${char.charCodeAt(0).toString(16).padStart(2, '0')}`);
}

export function ldapConfigFromEnv(env = process.env) {
  const url = env.LDAP_URL?.trim() || '';
  if (!url) return null;
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('LDAP_URL inválido. Use ldap://servidor:389 ou ldaps://servidor:636.'); }
  if (!['ldap:', 'ldaps:'].includes(parsed.protocol)) throw new Error('LDAP_URL deve começar com ldap:// ou ldaps://.');
  const baseDn = env.LDAP_BASE_DN?.trim() || '';
  if (!baseDn) throw new Error('Defina LDAP_BASE_DN no .env, por exemplo DC=paulista,DC=local.');
  const bindDn = env.LDAP_BIND_DN?.trim() || '';
  const bindPassword = env.LDAP_BIND_PASSWORD ?? '';
  const domain = env.LDAP_DOMAIN?.trim() || env.LDAP_UPN_SUFFIX?.trim() || '';
  if (bindDn && bindPassword === '') throw new Error('Defina LDAP_BIND_PASSWORD para a conta de serviço em LDAP_BIND_DN.');
  if (!bindDn && !domain) throw new Error('Defina LDAP_BIND_DN e LDAP_BIND_PASSWORD, ou LDAP_DOMAIN para entrar como usuario@dominio.');
  const userFilter = env.LDAP_USER_FILTER?.trim() || DEFAULT_FILTER;
  if (!userFilter.includes('{{username}}') || !userFilter.startsWith('(') || !userFilter.endsWith(')')) throw new Error('LDAP_USER_FILTER deve ser um filtro entre parênteses e conter {{username}}.');
  const timeout = Number(env.LDAP_TIMEOUT_MS || 8000);
  const connectTimeout = Number(env.LDAP_CONNECT_TIMEOUT_MS || timeout);
  if (!Number.isFinite(timeout) || timeout < 1000 || timeout > 60_000 || !Number.isFinite(connectTimeout) || connectTimeout < 1000 || connectTimeout > 60_000) throw new Error('LDAP_TIMEOUT_MS e LDAP_CONNECT_TIMEOUT_MS devem ficar entre 1000 e 60000.');
  const scope = env.LDAP_SEARCH_SCOPE?.trim() || 'sub';
  if (!['base', 'one', 'sub'].includes(scope)) throw new Error('LDAP_SEARCH_SCOPE deve ser base, one ou sub.');
  const startTls = env.LDAP_STARTTLS === 'true';
  if (startTls && parsed.protocol === 'ldaps:') throw new Error('Não use LDAP_STARTTLS com ldaps://. Essa URL já abre uma conexão criptografada.');
  return {
    url,
    startTls,
    rejectUnauthorized: env.LDAP_TLS_REJECT_UNAUTHORIZED !== 'false',
    tlsServername: env.LDAP_TLS_SERVERNAME?.trim() || '',
    bindDn,
    bindPassword,
    baseDn,
    domain,
    userFilter,
    allowedGroup: env.LDAP_ALLOWED_GROUP?.trim() || env.LDAP_SERVIDORES_GROUP_DN?.trim() || '',
    timeout,
    connectTimeout,
    scope,
  };
}

function tlsOptions(config) {
  return { rejectUnauthorized: config.rejectUnauthorized, ...(config.tlsServername ? { servername: config.tlsServername } : {}) };
}

function defaultClientFactory(config) {
  const secure = config.url.startsWith('ldaps:');
  return new Client({
    url: config.url,
    timeout: config.timeout,
    connectTimeout: config.connectTimeout,
    ...(secure ? { tlsOptions: tlsOptions(config) } : {}),
  });
}

function values(entry, name) {
  const key = Object.keys(entry).find((item) => item.toLowerCase() === name.toLowerCase());
  if (!key) return [];
  const value = entry[key];
  return (Array.isArray(value) ? value : [value]).map((item) => Buffer.isBuffer(item) ? item.toString('utf8') : String(item));
}

function profile(entry, fallback) {
  const email = values(entry, 'mail')[0] || values(entry, 'userPrincipalName')[0] || values(entry, 'sAMAccountName')[0] || fallback;
  return { email, name: values(entry, 'displayName')[0] || '', provider: 'ldap' };
}

function bindIdentity(config, username) {
  if (username.includes('@') || username.includes('\\')) return username;
  return `${username}@${config.domain}`;
}

function userFilter(config, username) {
  const identity = config.userFilter.split('{{username}}').join(escapeFilter(username));
  if (!config.allowedGroup) return identity;
  return `(&${identity}(memberOf:1.2.840.113556.1.4.1941:=${escapeFilter(config.allowedGroup)}))`;
}

async function open(config, clientFactory) {
  const client = clientFactory(config);
  if (!config.startTls) return client;
  try {
    await client.startTLS(tlsOptions(config));
    return client;
  } catch (error) {
    await client.unbind().catch(() => {});
    throw error;
  }
}

async function searchUser(client, config, username) {
  try {
    const { searchEntries } = await client.search(config.baseDn, {
      scope: config.scope,
      filter: userFilter(config, username),
      sizeLimit: 2,
      timeLimit: Math.ceil(config.timeout / 1000),
      attributes: ['dn', 'mail', 'displayName', 'userPrincipalName', 'sAMAccountName'],
    });
    if (searchEntries.length > 1) throw new HttpError(401, 'Há mais de uma conta para esse usuário. Entre com o usuário@domínio.');
    return searchEntries[0] || null;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof SizeLimitExceededError) throw new HttpError(401, 'Há mais de uma conta para esse usuário. Entre com o usuário@domínio.');
    throw error;
  }
}

async function authenticateWithServiceAccount(config, username, password, clientFactory) {
  const finder = await open(config, clientFactory);
  let entry;
  try {
    try { await finder.bind(config.bindDn, config.bindPassword); }
    catch (error) {
      if (error instanceof InvalidCredentialsError) {
        console.error('A conta de serviço LDAP foi recusada pelo Active Directory.');
        throw new HttpError(503, 'Não foi possível conectar ao Active Directory. Verifique a conta de serviço no .env.');
      }
      throw error;
    }
    entry = await searchUser(finder, config, username);
  } finally {
    await finder.unbind().catch(() => {});
  }
  if (!entry?.dn) throw new HttpError(401, 'Usuário ou senha incorretos.');
  const user = await open(config, clientFactory);
  try {
    await user.bind(entry.dn, password);
    return profile(entry, username);
  } finally {
    await user.unbind().catch(() => {});
  }
}

async function authenticateDirect(config, username, password, clientFactory) {
  const client = await open(config, clientFactory);
  try {
    await client.bind(bindIdentity(config, username), password);
    const entry = await searchUser(client, config, username);
    if (!entry && config.allowedGroup) throw new HttpError(403, 'Sua conta não tem permissão para acessar o painel.');
    return entry ? profile(entry, username) : { email: bindIdentity(config, username), name: '', provider: 'ldap' };
  } catch (error) {
    if (error instanceof HttpError || config.allowedGroup) throw error;
    if (client.isBound) {
      console.error('Conta autenticada, mas a consulta LDAP falhou:', error?.message || error);
      return { email: bindIdentity(config, username), name: '', provider: 'ldap' };
    }
    throw error;
  } finally {
    await client.unbind().catch(() => {});
  }
}

export async function authenticateLdap(config, username, password, clientFactory = defaultClientFactory) {
  const login = typeof username === 'string' ? username.trim() : '';
  if (!login || typeof password !== 'string' || !password || login.length > 256 || password.length > 256 || /[\u0000-\u001F\u007F]/.test(login)) {
    throw new HttpError(400, 'Informe usuário e senha.');
  }
  try {
    return config.bindDn
      ? await authenticateWithServiceAccount(config, login, password, clientFactory)
      : await authenticateDirect(config, login, password, clientFactory);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof InvalidCredentialsError || error?.code === 49) throw new HttpError(401, 'Usuário ou senha incorretos.');
    console.error('Falha ao consultar o Active Directory:', error?.message || error);
    throw new HttpError(503, 'Não foi possível conectar ao Active Directory. Tente novamente.');
  }
}
