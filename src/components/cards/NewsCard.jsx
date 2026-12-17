import { ArrowUpRight, CalendarDays } from 'lucide-react';

export default function NewsCard({ news }) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(news.date) ? news.date.split('-').reverse().join('/') : news.date;
  return (
    <article className="news-card">
      <a className="news-card-link" href={news.url} target="_blank" rel="noopener noreferrer" aria-label={`Ler notícia: ${news.title}. Abre em nova aba`}>
        <div className="news-image">
          <img src={news.image} alt={news.alt || ''} loading="lazy" />
          {news.category && <span className="news-category">{news.category}</span>}
        </div>
        <div className="news-body">
          {date && <span className="news-date"><CalendarDays aria-hidden="true" /><time dateTime={news.date}>{date}</time></span>}
          <h3>{news.title}</h3>
          <p>{news.summary}</p>
          <span className="news-card-action">Ler notícia<ArrowUpRight aria-hidden="true" /></span>
        </div>
      </a>
    </article>
  );
}
