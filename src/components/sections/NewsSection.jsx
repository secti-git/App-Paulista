import SectionTitle from '../common/SectionTitle';
import NewsCard from '../cards/NewsCard';
import { useContent } from '../../content/ContentContext';

export default function NewsSection() {
  const { news, loading } = useContent();
  if (!loading && !news.length) return null;

  return (
    <section className="section-block news" id="noticias">
      <div className="container">
        <SectionTitle
          eyebrow="Informação oficial"
          title="Notícias de Paulista"
          action="Ver todas as notícias"
          actionHref="https://paulista.pe.gov.br/"
        />
        {loading && <div className="content-state">Carregando notícias...</div>}
        {!!news.length && (
          <div className="news-grid">
            {news.map((item) => <NewsCard news={item} key={item.id} />)}
          </div>
        )}
      </div>
    </section>
  );
}
