import { useContent } from '../../content/ContentContext';
import ServiceCard from '../cards/ServiceCard';
import { rankServices } from '../../config/serviceRanking';

export default function PopularServices({ selectedCategory = '', onClearCategory }) {
  const { services, loading, error, refresh } = useContent();
  const visibleServices = rankServices(services.filter((service) => service.url && service.url !== '#' && (!selectedCategory || (service.categories || [service.category]).includes(selectedCategory))));
  return (
    <section className="popular-services section-block" id="servicos" aria-label="Serviços municipais">
      <div className="container">
        {selectedCategory && (
          <div className="category-filter" role="status">
            <span>{selectedCategory}</span>
            <button type="button" onClick={onClearCategory}>Limpar filtro</button>
          </div>
        )}
        <div className="service-list" aria-live="polite">
          {visibleServices.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
        <p className="services-more-wrap"><a className="services-more" href="https://paulista.aprova.com.br/home" target="_blank" rel="noopener noreferrer">Ver mais <span className="sr-only">no catálogo oficial do Aprova. Abre em nova janela</span></a></p>
        {loading && <p className="content-state" role="status">Carregando serviços...</p>}
        {error && <div className="empty-services" role="alert"><p>{error}</p><button className="button button-yellow" type="button" onClick={() => refresh().catch(() => {})}>Tentar novamente</button></div>}
        {!loading && !error && !visibleServices.length && (
          <div className="empty-services">
            <p>Nenhum serviço publicado nesta categoria.</p>
            <a className="button button-yellow" href="https://paulista.pe.gov.br/" target="_blank" rel="noopener noreferrer">Consultar o portal da Prefeitura</a>
          </div>
        )}
      </div>
    </section>
  );
}
