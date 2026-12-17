import { BarChart3, MousePointerClick, Trophy } from 'lucide-react';
import { rankServices } from '../config/serviceRanking';

const number = (value) => value.toLocaleString('pt-BR');

export default function ServiceAnalytics({ services, startedAt, onRefresh }) {
  const ranking = rankServices(services.filter((service) => service.active !== false && service.url && service.url !== '#'));
  const total = services.reduce((sum, service) => sum + (service.accessCount || 0), 0);
  const accessed = services.filter((service) => service.accessCount > 0).length;
  const leaders = ranking.filter((service) => service.accessCount > 0).slice(0, 5);
  const highest = leaders[0]?.accessCount || 1;

  return <section className="admin-analytics" aria-labelledby="service-analytics-title">
    <header><div><span className="admin-eyebrow">Uso dos serviços</span><h2 id="service-analytics-title"><BarChart3 aria-hidden="true" />Mais acessados</h2></div><button className="admin-button" type="button" onClick={onRefresh}>Atualizar dados</button></header>
    <div className="admin-analytics-stats">
      <div><MousePointerClick aria-hidden="true" /><span>Cliques registrados<strong>{number(total)}</strong></span></div>
      <div><BarChart3 aria-hidden="true" /><span>Serviços acessados<strong>{number(accessed)}</strong></span></div>
      <div><Trophy aria-hidden="true" /><span>Mais acessado<strong className="admin-analytics-leader">{leaders[0]?.name || 'Aguardando acessos'}</strong></span></div>
    </div>
    {leaders.length ? <ol className="admin-access-ranking">{leaders.map((service, index) => <li key={service.id}><span className="admin-rank-position">{index + 1}</span><div><span>{service.name}</span><div className="admin-rank-track" aria-hidden="true"><span style={{ width: `${service.accessCount / highest * 100}%` }} /></div></div><strong>{number(service.accessCount)} <small>{service.accessCount === 1 ? 'clique' : 'cliques'}</small></strong></li>)}</ol> : <p className="admin-ranking-empty">O ranking aparecerá assim que os visitantes começarem a acessar os serviços.</p>}
    <p className="admin-analytics-note">{startedAt ? `Contagem iniciada em ${new Date(startedAt).toLocaleDateString('pt-BR', { timeZone: 'America/Recife' })}. ` : ''}Os cliques nos cards e na busca definem a ordem dos serviços no site. Cliques representam acessos ao link, e podem incluir visitas repetidas.</p>
  </section>;
}
