import { audiences } from '../../data';
import SectionTitle from '../common/SectionTitle';

export default function AudienceServices() {
  return (
    <section className="section audience-services">
      <div className="container">
        <SectionTitle
          eyebrow="Atendimento para todos"
          title="Serviços para você"
          copy="Encontre serviços de acordo com o que você precisa."
        />
        <div className="audiences">
          {audiences.map((audience) => {
            const Icon = audience.icon;
            return <button type="button" key={audience.id}><Icon /><span>{audience.name}</span></button>;
          })}
        </div>
      </div>
    </section>
  );
}
