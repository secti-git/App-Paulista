import { ArrowRight, Clock3, MapPin } from 'lucide-react';

export default function EventCard({ event }) {
  const Icon = event.icon;
  return (
    <article className="event">
      <div className="event-art">
        <Icon />
        <div className="date"><b>{event.day}</b><span>{event.month}</span></div>
      </div>
      <div className="event-info">
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        <div>
          <small><Clock3 /> {event.time}</small>
          <small><MapPin /> {event.place}</small>
        </div>
        <a href="#">Ver detalhes <ArrowRight /></a>
      </div>
    </article>
  );
}
