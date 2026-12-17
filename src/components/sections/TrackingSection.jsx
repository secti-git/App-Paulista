import { ArrowRight } from 'lucide-react';

export default function TrackingSection() {
  const handleSubmit = (event) => event.preventDefault();

  return (
    <section className="tracking" id="acompanhamento">
      <div className="container tracking-inner">
        <div>
          <h2>Acompanhe sua solicitação</h2>
          <p>Consulte o andamento utilizando o número do seu protocolo.</p>
        </div>
        <form onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="protocol">Digite o número do protocolo</label>
          <input id="protocol" placeholder="Digite o número do protocolo" />
          <button className="btn primary" type="submit">Consultar <ArrowRight /></button>
          <small>Consulta disponível após integração com o sistema municipal.</small>
        </form>
      </div>
    </section>
  );
}
