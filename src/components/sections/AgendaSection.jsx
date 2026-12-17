import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Search, X } from 'lucide-react';
import { useContent } from '../../content/ContentContext';
import { eventCategories, filterEvents, groupEventsByDate } from '../../config/agenda';
import './agenda.css';

const formatDate = (date, options) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', options);

function AgendaCard({ event, compact = false }) {
  const Title = compact ? 'h3' : 'h4';
  return <article className="agenda-card"><a className="agenda-card-link" href={`/agenda/${encodeURIComponent(event.id)}`} aria-label={`Ver detalhes: ${event.title}`}>
    <div className="agenda-art">
      <img src={event.image} alt="" loading="lazy" />
      <span className="agenda-image-category">{event.category || 'Evento'}</span>
    </div>
    <div className="agenda-card-body">
      <span className="agenda-card-date"><CalendarDays aria-hidden="true" />{formatDate(event.date, { day: '2-digit', month: 'short' }).replace('.', '')}{event.endDate && event.endDate !== event.date && <> — {formatDate(event.endDate, { day: '2-digit', month: 'short' }).replace('.', '')}</>}</span>
      <Title>{event.title}</Title>
      <div className="agenda-details">
        {event.place && <span><MapPin aria-hidden="true" /><span>{event.place}</span></span>}
        {event.time && <span><Clock3 aria-hidden="true" />{event.time}{event.endTime && ` às ${event.endTime}`}</span>}
      </div>
      <div className="agenda-card-footer">
        {event.free && <span className="agenda-free-badge">Gratuito</span>}
        <span className="agenda-card-action">Ver detalhes<ArrowUpRight aria-hidden="true" /></span>
      </div>
    </div>
  </a></article>;
}

function AgendaPreview({ highlights, loading, error, refresh }) {
  const events = filterEvents(highlights);
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => setEdges({ start: element.scrollLeft <= 1, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1 });
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => { element.removeEventListener('scroll', update); observer.disconnect(); };
  }, [events.length, loading, error]);

  const move = (direction) => {
    const element = track.current;
    element?.scrollBy({ left: direction * element.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return <section className="agenda-section agenda-preview section-block" id="agenda" aria-labelledby="agenda-title">
    <div className="container">
      <header className="agenda-heading">
        <div className="agenda-heading-copy"><h2 id="agenda-title">Agenda Paulista</h2><p>A cidade pulsa. Você acompanha.</p></div>
        <div className="agenda-preview-actions">
          <a className="agenda-complete" href="/agenda">Agenda completa</a>
          <button type="button" className="agenda-arrow" aria-label="Eventos anteriores" aria-controls="agenda-carousel" disabled={edges.start} onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" className="agenda-arrow" aria-label="Próximos eventos" aria-controls="agenda-carousel" disabled={edges.end} onClick={() => move(1)}><ChevronRight aria-hidden="true" /></button>
        </div>
      </header>
      {loading ? <p className="content-state" role="status">Carregando a programação...</p> : error ? <div className="agenda-empty" role="alert"><p>{error}</p><button type="button" onClick={() => refresh().catch(() => {})}>Tentar novamente</button></div> : events.length ? <div className="agenda-carousel" id="agenda-carousel" ref={track} role="region" aria-label="Próximos eventos de Paulista" tabIndex={0}>{events.map((event) => <AgendaCard key={event.id} event={event} compact />)}</div> : <div className="agenda-empty"><h3>Nenhum evento programado</h3><p>Os próximos eventos serão publicados aqui.</p></div>}
    </div>
  </section>;
}

export default function AgendaSection({ standalone = false }) {
  const { highlights, loading, error, refresh } = useContent();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [period, setPeriod] = useState('upcoming');
  const [date, setDate] = useState('');
  const [free, setFree] = useState(false);
  const [limit, setLimit] = useState(8);
  const categories = [...new Set([...eventCategories, ...highlights.filter((event) => event.type === 'event').map((event) => event.category).filter(Boolean)])];
  const events = filterEvents(highlights, { query, category, period, date, free });
  const groups = groupEventsByDate(events.slice(0, limit), { date, period });
  const reset = () => { setQuery(''); setCategory(''); setPeriod('upcoming'); setDate(''); setFree(false); setLimit(8); };
  const update = (setter, value) => { setter(value); setLimit(8); };
  const filtered = query || category || date || free || period !== 'upcoming';
  const Title = standalone ? 'h1' : 'h2';

  if (!standalone) return <AgendaPreview highlights={highlights} loading={loading} error={error} refresh={refresh} />;

  return <section className={`agenda-section section-block${standalone ? ' agenda-standalone' : ''}`} id="agenda" aria-labelledby="agenda-title">
    <div className="container">
      <header className="agenda-heading">
        <div className="agenda-heading-copy">
          <Title id="agenda-title">Agenda <span>Paulista</span></Title>
          <p>Programação de eventos em Paulista.</p>
        </div>
        <a className="agenda-heading-link" href="#agenda-programacao">Ver programação<ArrowDown aria-hidden="true" /></a>
      </header>
    </div>

    <div className="agenda-category-band">
      <div className="container">
        <div className="agenda-filter-topline">
          <span className="agenda-filter-label">Categorias</span>
          <label className="agenda-search"><Search aria-hidden="true" /><span className="sr-only">Buscar eventos por nome, categoria ou local</span><input type="search" value={query} onChange={(event) => update(setQuery, event.target.value)} placeholder="Buscar na agenda" /></label>
        </div>
        <div className="agenda-categories" role="group" aria-label="Categorias de eventos">
          <button type="button" aria-pressed={!category && !free} onClick={() => { update(setCategory, ''); setFree(false); }}>Todos</button>
          {categories.map((name) => <button key={name} type="button" aria-pressed={category === name} onClick={() => update(setCategory, category === name ? '' : name)}>{name}</button>)}
          <button type="button" aria-pressed={free} onClick={() => update(setFree, !free)}>Gratuitos</button>
        </div>
      </div>
    </div>

    <div className="container agenda-program" id="agenda-programacao">
      <div className="agenda-controls">
        <div className="agenda-periods" role="group" aria-label="Período dos eventos">{[['upcoming', 'Próximos eventos'], ['today', 'Hoje'], ['weekend', 'Fim de semana'], ['month', 'Neste mês']].map(([value, label]) => <button type="button" key={value} aria-pressed={!date && period === value} onClick={() => { update(setPeriod, value); setDate(''); }}>{label}</button>)}</div>
        <label className={`agenda-date${date ? ' is-selected' : ''}`}><CalendarDays aria-hidden="true" /><span>Selecionar data</span><input aria-label="Selecionar data" type="date" value={date} onChange={(event) => update(setDate, event.target.value)} /></label>
        <span className="agenda-result-count" role="status">{!loading && !error && `${events.length} ${events.length === 1 ? 'evento' : 'eventos'}`}</span>
        {filtered && <button className="agenda-clear" type="button" onClick={reset}><X aria-hidden="true" />Limpar filtros</button>}
      </div>
      {loading ? <p className="agenda-empty" role="status">Carregando a programação...</p> : error ? <div className="agenda-empty" role="alert"><p>{error}</p><button type="button" onClick={() => refresh().catch(() => {})}>Tentar novamente</button></div> : events.length ? <>
        <div className="agenda-days">{groups.map(([day, items]) => <section className="agenda-day" key={day} aria-labelledby={`agenda-day-${day}`}>
          <div className="agenda-day-heading"><h3 id={`agenda-day-${day}`}><strong>{formatDate(day, { weekday: 'long' })}</strong><span>{formatDate(day, { day: 'numeric', month: 'long', year: 'numeric' })}</span></h3><span className="agenda-day-rule" aria-hidden="true" /></div>
          <div className="agenda-grid">{items.map((event) => <AgendaCard key={event.id} event={event} />)}</div>
        </section>)}</div>
        {limit < events.length && <button className="agenda-more" type="button" onClick={() => setLimit((value) => value + 8)}>Carregar mais eventos<ArrowDown aria-hidden="true" /></button>}
      </> : <div className="agenda-empty"><h3>{filtered ? 'Nenhum evento com esses filtros' : 'Nenhum evento programado'}</h3><p>{filtered ? 'Experimente outra categoria ou uma nova data.' : 'Os próximos eventos serão publicados aqui.'}</p>{filtered && <button type="button" onClick={reset}>Ver próximos eventos</button>}</div>}
    </div>
  </section>;
}
