import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';
import { useContent } from '../../content/ContentContext';
import SectionTitle from '../common/SectionTitle';

const ROTATION_INTERVAL = 6500;
const destination = (event) => event.type === 'event'
  ? { href: `/agenda/${encodeURIComponent(event.id)}` }
  : { href: event.url, target: '_blank', rel: 'noopener noreferrer' };

export default function EventsSection() {
  const { highlights } = useContent();
  const [slide, setSlide] = useState({ index: 0, previous: null, direction: 'forward' });
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageHidden, setPageHidden] = useState(() => document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const canRotate = highlights.length > 1;
  const autoPlaying = canRotate && !paused && !hovered && !focused && !pageHidden && !reducedMotion;

  useEffect(() => {
    setSlide({ index: 0, previous: null, direction: 'forward' });
  }, [highlights]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (event) => setReducedMotion(event.matches);
    const onVisibilityChange = () => setPageHidden(document.hidden);
    media.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      media.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setTimeout(() => {
      setSlide((current) => ({ index: (current.index + 1) % highlights.length, previous: current.index, direction: 'forward' }));
    }, ROTATION_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [autoPlaying, slide.index, highlights.length]);

  function selectSlide(index, direction = 'forward') {
    setSlide((current) => current.index === index ? current : { index, previous: current.index, direction });
  }

  function stepSlide(step) {
    selectSlide((slide.index + step + highlights.length) % highlights.length, step > 0 ? 'forward' : 'backward');
  }

  if (!highlights.length) return null;
  const activeHighlight = highlights[slide.index] || highlights[0];

  return (
    <section className="events-section section-block" id="destaques">
      <div className="container">
        <SectionTitle
          eyebrow="Viva a cidade"
          title="Acontece em Paulista"
          copy="Descubra encontros, campanhas e iniciativas que movimentam nossa cidade."
          action="Explorar agenda"
          actionHref="/agenda"
        />
        <div className="happenings-layout"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
          }}>
        <div
          className="event-carousel"
          id="eventos"
          role="region"
          aria-roledescription="carrossel"
          aria-label="Campanhas e eventos de Paulista"
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || !canRotate) return;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              stepSlide(event.key === 'ArrowRight' ? 1 : -1);
            }
          }}
        >
          <div className={`event-viewport event-direction-${slide.direction}`} id="event-slides" aria-live={autoPlaying ? 'off' : 'polite'}>
            {highlights.map((event, index) => (
              <article
                className={`event-banner${event.imageOnly ? ' event-banner--image-only' : ''}${index === slide.index ? ' is-active' : ''}${index === slide.previous ? ' is-previous' : ''}`}
                key={event.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} de ${highlights.length}: ${event.title}`}
                aria-hidden={index !== slide.index}
                inert={index !== slide.index}
              >
                {!event.imageOnly && <div className="event-banner-copy">
                  <span className="event-banner-category">{event.category || (event.type === 'event' ? 'Evento' : 'Campanha')}{event.date && ` · ${event.date.split('-').reverse().join('/')}`}</span>
                  <h3>{event.title}</h3>
                  <p>{event.description}</p>
                  <a className="button event-banner-link" {...destination(event)}>
                    {event.type === 'event' ? 'Ver evento' : event.action || 'Saiba mais'}<ArrowUpRight aria-hidden="true" />{event.type !== 'event' && <span className="sr-only"> (abre em nova aba)</span>}
                  </a>
                </div>}
                <a className="event-banner-art" {...destination(event)} tabIndex={event.imageOnly ? undefined : -1} aria-hidden={event.imageOnly ? undefined : true} aria-label={event.imageOnly ? `${event.title}${event.type !== 'event' ? '. Abre em nova aba' : ''}` : undefined}>
                  <img src={event.image} alt={event.imageOnly ? event.title : ''} loading="eager" decoding="async" />
                </a>
              </article>
            ))}
          </div>
          {activeHighlight.imageOnly && <div className="event-image-caption"><div><span>{activeHighlight.type === 'event' ? 'Evento' : 'Campanha'}{activeHighlight.category && ` · ${activeHighlight.category}`}</span><h3>{activeHighlight.title}</h3></div><a {...destination(activeHighlight)}>{activeHighlight.type === 'event' ? 'Ver evento' : activeHighlight.action || 'Saiba mais'}<ArrowUpRight aria-hidden="true" />{activeHighlight.type !== 'event' && <span className="sr-only"> (abre em nova aba)</span>}</a></div>}
          {canRotate && (
            <div className="event-carousel-controls">
              <div className="event-pagination" role="group" aria-label="Escolher um banner">
                {highlights.map((event, index) => (
                  <button type="button" key={event.id} className="event-dot" aria-label={`Mostrar banner ${index + 1}: ${event.title}`} aria-current={index === slide.index ? 'true' : undefined} aria-controls="event-slides" onClick={() => selectSlide(index)}><span /></button>
                ))}
              </div>
              <span className="event-counter" aria-hidden="true">{String(slide.index + 1).padStart(2, '0')} <span>/ {String(highlights.length).padStart(2, '0')}</span></span>
              <div className="event-carousel-actions">
                {!reducedMotion && (
                  <button type="button" className="event-control event-pause" aria-label={paused ? 'Retomar troca automática de banners' : 'Pausar troca automática de banners'} aria-pressed={paused} onClick={() => setPaused((current) => !current)}>
                    {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className="event-control" aria-label="Banner anterior" aria-controls="event-slides" onClick={() => stepSlide(-1)}><ArrowLeft aria-hidden="true" /></button>
                <button type="button" className="event-control" aria-label="Próximo banner" aria-controls="event-slides" onClick={() => stepSlide(1)}><ArrowRight aria-hidden="true" /></button>
              </div>
            </div>
          )}
        </div>
        <aside className="happenings-picks" aria-label="Destaques da cidade">
          <div className="happenings-picks-heading"><span>Em destaque</span><small>{highlights.length} {highlights.length === 1 ? 'iniciativa' : 'iniciativas'}</small></div>
          <div className="happenings-picks-list">{highlights.map((event, index) => <button key={event.id} type="button" className="happenings-pick" aria-current={index === slide.index ? 'true' : undefined} aria-controls="event-slides" onClick={() => selectSlide(index, index > slide.index ? 'forward' : 'backward')}><img src={event.image} alt="" loading="lazy" /><span><small>{event.type === 'event' ? 'Evento' : 'Campanha'}</small><strong>{event.title}</strong>{event.date && <time dateTime={event.date}>{event.date.split('-').reverse().join('/')}</time>}</span><ArrowUpRight aria-hidden="true" /></button>)}</div>
          <a className="happenings-agenda-link" href="/agenda"><span><strong>Sua próxima experiência está aqui</strong><small>Confira a programação de Paulista</small></span><ArrowRight aria-hidden="true" /></a>
        </aside>
        </div>
      </div>
    </section>
  );
}
