import { ChevronRight } from 'lucide-react';
import { categories } from '../../data';
import SectionTitle from '../common/SectionTitle';

export default function ServiceCategories() {
  return (
    <section className="categories section" id="categorias">
      <div className="container">
        <SectionTitle
          eyebrow="Todos os serviços"
          title="Categorias de serviços"
          copy="Navegue por área e encontre o atendimento que procura."
        />
        <div className="category-grid">
          {categories.map((category) => {
            const Icon = category.icon;
            return (
              <a href="#servicos" className="category" key={category.id}>
                <Icon />
                <span><b>{category.name}</b><small>{category.count} serviços</small></span>
                <ChevronRight />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
