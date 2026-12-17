import { ShieldCheck } from 'lucide-react';
import Logo from '../common/Logo';
import { footerNavigation } from '../../config/navigation';

export default function Footer() {
  return (
    <footer className="site-footer" id="contato">
      <div className="container footer-main">
        <div className="footer-brand">
          <Logo imageSrc="/images/LogoPaulista.png" />
          <p>Acesse os serviços da Prefeitura do Paulista.</p>
          <p>Secretaria de Tecnologia</p>
          <span><ShieldCheck /> Canal oficial da Prefeitura do Paulista</span>
        </div>
        <div className="footer-nav">
          {Object.entries(footerNavigation).map(([title, links]) => (
            <div key={title}>
              <h3>{title}</h3>
              {links.map((link) => <a href={link.href} key={link.label}>{link.label}</a>)}
            </div>
          ))}
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© 2026 Prefeitura Municipal do Paulista, PE</span>
        <div>
          <span>Paulista · Pernambuco</span>
          <a href="/#inicio">Voltar ao início</a>
          <a href="/admin">Área administrativa</a>
        </div>
      </div>
    </footer>
  );
}
