import { ArrowUpRight, MessageCircleMore } from 'lucide-react';

export default function CTASection() {
  return (
    <section className="final-cta section-block">
      <div className="container cta-shell">
        <span className="cta-symbol"><MessageCircleMore aria-hidden="true" /></span>
        <div className="cta-copy">
          <h2>Portal da Prefeitura</h2>
          <p>Consulte informações sobre a gestão municipal e os canais de atendimento.</p>
        </div>
        <a className="button cta-button" href="https://paulista.pe.gov.br/" target="_blank" rel="noopener noreferrer" aria-label="Acessar o portal da Prefeitura. Abre em nova janela">Acessar a Prefeitura <ArrowUpRight aria-hidden="true" /></a>
      </div>
    </section>
  );
}
