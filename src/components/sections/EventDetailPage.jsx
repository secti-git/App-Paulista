import { useEffect } from 'react';
import { ArrowLeft, ArrowUpRight, CalendarDays, Clock3, MapPin, Ticket } from 'lucide-react';
import { useContent } from '../../content/ContentContext';
import './agenda.css';

const formatDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function EventDetailPage({ eventId }) {
  const { highlights, loading, error, refresh } = useContent();
  const event = highlights.find((item) => encodeURIComponent(item.id) === eventId && item.type === 'event' && item.active !== false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${event?.title || 'Evento'} | Agenda Paulista`;
    return () => { document.title = previousTitle; };
  }, [event?.title]);

  return <section className="event-detail section-block">
    <div className="container">
      <a className="event-back" href="/agenda"><ArrowLeft aria-hidden="true" />Voltar para a agenda</a>
      {loading ? <p className="agenda-empty" role="status">Carregando evento...</p> : error ? <div className="agenda-empty" role="alert"><p>{error}</p><button type="button" onClick={() => refresh().catch(() => {})}>Tentar novamente</button></div> : !event ? <div className="agenda-empty"><h1>Evento não encontrado</h1><p>Este evento não está disponível. Confira a programação na agenda.</p><a className="event-detail-button" href="/agenda">Ver agenda</a></div> : <article>
        <header className="event-detail-heading">
          <span className="event-detail-category">{event.category || 'Evento'}</span>
          <h1>{event.title}</h1>
          <p>Agenda Paulista · Programação de eventos</p>
        </header>
        <div className="event-detail-layout">
          <div className="event-detail-content">
            {event.image && <div className="event-detail-image"><img src={event.image} alt={event.title} /></div>}
            <section className="event-description" aria-labelledby="event-about">
              <h2 id="event-about">Sobre o evento</h2>
              <p>{event.description || 'Confira as informações de participação e a programação no link oficial do evento.'}</p>
            </section>
          </div>
          <aside className="event-detail-info" aria-labelledby="event-info-title">
            <h2 id="event-info-title">Programe sua visita</h2>
            <dl>
              <div><dt><CalendarDays aria-hidden="true" />Quando</dt><dd>{event.date ? <time dateTime={event.date}>{formatDate(event.date)}</time> : 'Data a confirmar'}{event.endDate && event.endDate !== event.date && <><span className="event-info-until">até</span><time dateTime={event.endDate}>{formatDate(event.endDate)}</time></>}</dd></div>
              <div><dt><Clock3 aria-hidden="true" />Horário</dt><dd>{event.time ? `${event.time}${event.endTime ? ` às ${event.endTime}` : ''}` : 'Horário a confirmar'}</dd></div>
              <div><dt><MapPin aria-hidden="true" />Onde</dt><dd>{event.place || 'Local a confirmar'}{event.address && <span className="event-info-address">{event.address}</span>}</dd></div>
              <div><dt><Ticket aria-hidden="true" />Entrada</dt><dd>{event.free ? <span className="agenda-free-badge">Gratuita</span> : 'Consulte as condições no link oficial.'}</dd></div>
            </dl>
            {event.url && <><a className="event-detail-button" href={event.url} target="_blank" rel="noopener noreferrer">{event.action || 'Ver programação oficial'}<ArrowUpRight aria-hidden="true" /><span className="sr-only"> (abre em nova aba)</span></a><p className="event-link-note">Informações e inscrições no site oficial do evento.</p></>}
          </aside>
        </div>
      </article>}
    </div>
  </section>;
}
