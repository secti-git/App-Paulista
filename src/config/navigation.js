const home = /^\/agenda(?:\/|$)/.test(window.location.pathname) ? '/' : '';

export const mainNavigation = [
  { label: 'Início', href: `${home}#inicio` },
  { label: 'Serviços', href: `${home}#servicos` },
  { label: 'Secretarias', href: `${home}#secretarias` },
  { label: 'Agenda', href: '/agenda' },
  { label: 'Destaques', href: `${home}#destaques` },
];

export const footerNavigation = {
  'Navegação': mainNavigation,
  Prefeitura: [
    { label: 'Portal da Prefeitura', href: 'https://paulista.pe.gov.br/' },
    { label: 'Campanhas e iniciativas', href: `${home}#destaques` },
    { label: 'Serviços municipais', href: `${home}#servicos` },
  ],
};
