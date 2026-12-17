import test from 'node:test';
import assert from 'node:assert/strict';
import { InvalidCredentialsError, SizeLimitExceededError } from 'ldapts';
import { authenticateLdap, escapeFilter, ldapConfigFromEnv } from './ldap.mjs';

const base = {
  LDAP_URL: 'ldap://ad.exemplo.local:389',
  LDAP_BASE_DN: 'DC=exemplo,DC=local',
  LDAP_BIND_DN: 'CN=svc-painel,OU=Servicos,DC=exemplo,DC=local',
  LDAP_BIND_PASSWORD: 'senha-da-conta-de-servico',
  LDAP_ALLOWED_GROUP: 'CN=Painel,OU=Grupos,DC=exemplo,DC=local',
};

function clients(script) {
  const created = [];
  const factory = () => {
    const calls = [];
    let bound = false;
    const client = {
      get isBound() { return bound; },
      async startTLS() { calls.push('startTLS'); },
      async bind(dn, password) {
        calls.push(['bind', dn, password]);
        await script.bind?.(client, dn, password);
        bound = true;
      },
      async search(dn, options) {
        calls.push(['search', dn, options]);
        return script.search(client, dn, options);
      },
      async unbind() { calls.push('unbind'); bound = false; },
      calls,
    };
    created.push(client);
    return client;
  };
  factory.created = created;
  return factory;
}

test('escapa caracteres reservados do filtro LDAP', () => {
  assert.equal(escapeFilter('ana)(|(objectClass=*'), 'ana\\29\\28|\\28objectClass=\\2a');
});

test('lê a configuração do Active Directory a partir do ambiente', () => {
  assert.equal(ldapConfigFromEnv({}), null);
  assert.throws(() => ldapConfigFromEnv({ LDAP_URL: 'http://ad' }), /ldap:\/\//);
  assert.throws(() => ldapConfigFromEnv({ LDAP_URL: 'ldap://ad' }), /LDAP_BASE_DN/);
  assert.throws(() => ldapConfigFromEnv({ LDAP_URL: 'ldap://ad', LDAP_BASE_DN: 'DC=exemplo,DC=local' }), /LDAP_BIND_DN/);
  const config = ldapConfigFromEnv(base);
  assert.equal(config.bindDn, base.LDAP_BIND_DN);
  assert.equal(config.allowedGroup, base.LDAP_ALLOWED_GROUP);
  assert.equal(config.rejectUnauthorized, true);
  assert.equal(ldapConfigFromEnv({ ...base, LDAP_TLS_REJECT_UNAUTHORIZED: 'false' }).rejectUnauthorized, false);
  const aliases = ldapConfigFromEnv({ LDAP_URL: 'ldap://ad.exemplo.local', LDAP_BASE_DN: 'DC=exemplo,DC=local', LDAP_UPN_SUFFIX: 'exemplo.local', LDAP_SERVIDORES_GROUP_DN: 'CN=Servidores,DC=exemplo,DC=local', LDAP_CONNECT_TIMEOUT_MS: '10000', LDAP_SEARCH_SCOPE: 'one' });
  assert.equal(aliases.domain, 'exemplo.local');
  assert.equal(aliases.allowedGroup, 'CN=Servidores,DC=exemplo,DC=local');
  assert.equal(aliases.connectTimeout, 10000);
  assert.equal(aliases.scope, 'one');
});

test('autentica pela conta de serviço e só então confere a senha do usuário', async () => {
  const entry = { dn: 'CN=Ana,OU=Pessoas,DC=exemplo,DC=local', mail: 'ana@exemplo.local', displayName: 'Ana Lima', sAMAccountName: 'ana' };
  const factory = clients({
    search: () => ({ searchEntries: [entry] }),
  });
  const account = await authenticateLdap(ldapConfigFromEnv(base), 'ana)(cn=*', 'senha-da-ana', factory);
  assert.deepEqual(account, { email: 'ana@exemplo.local', name: 'Ana Lima', provider: 'ldap' });
  assert.equal(factory.created.length, 2);
  assert.deepEqual(factory.created[0].calls[0], ['bind', base.LDAP_BIND_DN, base.LDAP_BIND_PASSWORD]);
  const filter = factory.created[0].calls[1][2].filter;
  assert.match(filter, /sAMAccountName=ana\\29\\28cn=\\2a/);
  assert.match(filter, /memberOf:1\.2\.840\.113556\.1\.4\.1941:=CN=Painel,OU=Grupos,DC=exemplo,DC=local/);
  assert.deepEqual(factory.created[1].calls[0], ['bind', entry.dn, 'senha-da-ana']);
  assert.equal(factory.created[0].calls.at(-1), 'unbind');
  assert.equal(factory.created[1].calls.at(-1), 'unbind');
});

test('não revela se a senha do usuário está correta quando a conta não pode acessar o painel', async () => {
  const factory = clients({ search: () => ({ searchEntries: [] }) });
  await assert.rejects(() => authenticateLdap(ldapConfigFromEnv(base), 'ana', 'qualquer', factory), { status: 401 });
  assert.equal(factory.created.length, 1);
});

test('senha recusada pelo Active Directory não abre sessão', async () => {
  const factory = clients({
    async bind(_client, dn) { if (dn.startsWith('CN=Ana')) throw new InvalidCredentialsError('invalid'); },
    search: () => ({ searchEntries: [{ dn: 'CN=Ana,OU=Pessoas,DC=exemplo,DC=local', mail: 'ana@exemplo.local' }] }),
  });
  await assert.rejects(() => authenticateLdap(ldapConfigFromEnv(base), 'ana', 'errada', factory), { status: 401 });
});

test('conta de serviço inválida é falha de configuração, não senha do usuário', async () => {
  const factory = clients({
    async bind() { throw new InvalidCredentialsError('invalid'); },
    search: () => ({ searchEntries: [] }),
  });
  await assert.rejects(() => authenticateLdap(ldapConfigFromEnv(base), 'ana', 'senha', factory), { status: 503 });
});

test('sem conta de serviço autentica usuario@dominio e exige o grupo', async () => {
  const config = ldapConfigFromEnv({ LDAP_URL: 'ldap://ad.exemplo.local', LDAP_BASE_DN: 'DC=exemplo,DC=local', LDAP_DOMAIN: 'exemplo.local', LDAP_ALLOWED_GROUP: base.LDAP_ALLOWED_GROUP });
  const denied = clients({ search: () => ({ searchEntries: [] }) });
  await assert.rejects(() => authenticateLdap(config, 'ana', 'senha-da-ana', denied), { status: 403 });
  assert.deepEqual(denied.created[0].calls[0], ['bind', 'ana@exemplo.local', 'senha-da-ana']);
  const allowed = clients({ search: () => ({ searchEntries: [{ dn: 'CN=Ana,DC=exemplo,DC=local', userPrincipalName: 'ana@exemplo.local', displayName: 'Ana' }] }) });
  const account = await authenticateLdap(config, 'ana@exemplo.local', 'senha-da-ana', allowed);
  assert.equal(account.email, 'ana@exemplo.local');
  assert.deepEqual(allowed.created[0].calls[0], ['bind', 'ana@exemplo.local', 'senha-da-ana']);
});

test('mais de uma conta correspondente não autentica', async () => {
  const factory = clients({ search() { throw new SizeLimitExceededError('size'); } });
  await assert.rejects(() => authenticateLdap(ldapConfigFromEnv(base), 'ana', 'senha', factory), { status: 401, message: /mais de uma conta/ });
});

test('senha vazia não consulta o diretório', async () => {
  const factory = clients({ search: () => ({ searchEntries: [] }) });
  await assert.rejects(() => authenticateLdap(ldapConfigFromEnv(base), 'ana', '', factory), { status: 400 });
  assert.equal(factory.created.length, 0);
});
