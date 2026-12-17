import { useState } from 'react';
import { getServiceLogo } from '../../config/serviceLogos';
import { trackServiceAccess } from '../../services/serviceAccess';

export default function ServiceCard({ service }) {
  const [failedImage, setFailedImage] = useState('');
  const nameOnly = service.provider === 'aprova' || ['portal-aprova', 'sistema-aprova', 'suporte-sistema-aprova'].includes(service.id) || ['/images/Aprova.png', '/images/pc-aprova.png', '/images/mobile-aprova.png'].includes(service.image);
  const simplified = service.id === 'simplificadas-paulista';
  const municipalLogo = !nameOnly && !simplified && service.image === '/images/pc-paulista.png';
  const capacitaLogo = service.id === 'capacita-paulista' || service.image === '/images/capacita-computador.png';
  const portalLogo = !service.image && getServiceLogo(service.url);
  const image = nameOnly ? undefined : simplified ? '/images/services/simplificada.svg' : municipalLogo ? '/images/LogoPaulista.png' : capacitaLogo ? '/images/Capacita.png' : service.image || portalLogo;
  const imageMobile = simplified || municipalLogo || capacitaLogo || portalLogo ? undefined : service.imageMobile;
  const hasCover = image && failedImage !== image;

  return (
    <a
      className={`service-card${nameOnly ? ' service-card--aprova' : ''}${hasCover ? ' service-card--with-cover' : ''}${municipalLogo && hasCover ? ' service-card--municipal-logo' : ''}${portalLogo && hasCover ? ' service-card--portal-logo' : ''}`}
      href={service.url}
      onClick={() => trackServiceAccess(service.id)}
      onAuxClick={(event) => { if (event.button === 1) trackServiceAccess(service.id); }}
      target={service.urlExterna ? '_blank' : undefined}
      rel={service.urlExterna ? 'noopener noreferrer' : undefined}
      aria-label={service.urlExterna ? `${service.name}. Abre sistema externo em nova janela` : service.name}
    >
      {hasCover && (
        <span className="service-card-media">
          <picture>
            {imageMobile && <source media="(max-width: 760px)" srcSet={imageMobile} />}
            <img
              className="service-card-cover"
              src={image}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setFailedImage(image)}
            />
          </picture>
          {!simplified && !municipalLogo && service.imageOverlay && <img className="service-card-overlay" src={service.imageOverlay} alt="" loading="lazy" decoding="async" />}
        </span>
      )}
      {(!hasCover || portalLogo) && <strong>{service.name}</strong>}
    </a>
  );
}
