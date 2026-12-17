import { ArrowRight, Building2 } from 'lucide-react';
import { useContent } from '../../content/ContentContext';
import { categoryIcons } from '../../data';
import SectionTitle from '../common/SectionTitle';
import { getCardTone } from '../../config/cardAppearance';

export default function CivicHub({ onCategorySelect }) {
  const { categories, services } = useContent();
  return (
    <section className="civic-hub section-block" id="explorar">
      <div className="container">
        <SectionTitle title="Serviços por categoria" copy="Escolha a categoria para consultar os serviços disponíveis." />
        <div className="category-list" id="category-list">
          {categories.map((category) => {
            const Icon = categoryIcons[category.name] || Building2;
            const count = services.filter((service) => (service.categories || [service.category]).includes(category.name)).length;
            return (
              <a href="#servicos" data-tone={getCardTone(category.name)} key={category.id} onClick={() => onCategorySelect?.(category.name)}>
                <span><Icon aria-hidden="true" /></span>
                <strong>{category.name}</strong>
                <small>{count} serviços</small>
                <ArrowRight aria-hidden="true" />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
