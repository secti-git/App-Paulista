import { useState } from 'react';
import { useContent } from '../../content/ContentContext';
import SectionTitle from '../common/SectionTitle';
import ServiceCard from '../cards/ServiceCard';

export default function DepartmentsSection() {
  const { departments, services } = useContent();
  const [selected, setSelected] = useState('');
  const available = departments.filter((department) => services.some((service) => service.department === department.name));
  const current = available.find((department) => department.id === selected) || available[0];
  if (!current) return null;
  const filtered = services.filter((service) => service.department === current.name);
  return (
    <section className="department-section section-block" id="secretarias">
      <div className="container">
        <SectionTitle title="Serviços por secretaria" copy="Escolha a secretaria e acesse os serviços disponíveis." />
        <div className="department-filters" role="group" aria-label="Selecionar secretaria">
          {available.map((department) => <button key={department.id} type="button" aria-pressed={current.id === department.id} aria-controls="department-services" onClick={() => setSelected(department.id)}>{department.name}</button>)}
        </div>
        <div id="department-services" aria-live="polite" aria-atomic="true">
          <div className="department-summary">
            <h3>{current.name} <span className="sr-only">· {filtered.length} serviços</span></h3>
            {current.url && <a href={current.url} target="_blank" rel="noopener noreferrer">Conheça a secretaria<span className="sr-only">. Abre em nova janela</span></a>}
          </div>
          <div className="service-list">{filtered.map((service) => <ServiceCard key={service.id} service={service} />)}</div>
        </div>
      </div>
    </section>
  );
}
