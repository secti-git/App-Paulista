// Verified against the official portals. Keep files local so cards do not
// depend on external image requests, cookies, or portal availability.
const logosByHost = {
  'paulista.giss.com.br': '/images/services/giss-online.svg',
  'processos-radar.serpro.gov.br': '/images/services/radar.svg',
  'radar.serpro.gov.br': '/images/services/radar.svg',
  'monitora.paulista.pe.gov.br': '/images/services/monitora-paulista-completo.png',
};

export function getServiceLogo(url) {
  try {
    return logosByHost[new URL(url).hostname];
  } catch {
    return undefined;
  }
}
