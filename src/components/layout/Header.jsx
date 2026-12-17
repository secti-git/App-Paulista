import { useEffect, useState } from 'react';
import { Building2, CalendarDays, House, LayoutGrid, Moon, Search, Sun } from 'lucide-react';
import Logo from '../common/Logo';
import { mainNavigation } from '../../config/navigation';
import { useContent } from '../../content/ContentContext';

const home = /^\/agenda(?:\/|$)/.test(window.location.pathname) ? '/' : '';
const mobileNavigation = [
  { label: 'Início', href: `${home}#inicio`, icon: House },
  { label: 'Serviços', href: `${home}#servicos`, icon: LayoutGrid },
  { label: 'Buscar', href: `${home}#busca`, icon: Search, primary: true },
  { label: 'Secretarias', href: `${home}#secretarias`, icon: Building2 },
  { label: 'Agenda', href: '/agenda', icon: CalendarDays },
];

export default function Header({ theme, onToggleTheme }) {
  const [activeSection, setActiveSection] = useState(home ? 'agenda' : 'inicio');
  const { loading } = useContent();

  useEffect(() => {
    const sectionIds = mainNavigation.map((item) => item.href.includes('#') ? item.href.split('#')[1] : 'agenda');
    const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
      const visibleSection = entries.find((entry) => entry.isIntersecting);
      if (visibleSection) setActiveSection(visibleSection.target.id);
    }, { rootMargin: '-20% 0px -70% 0px' });

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [loading]);

  return (
    <>
      <header className="site-header">
        <div className="container nav-shell">
          <Logo imageSrc="/images/LogoPaulista.png" />
          <nav id="main-navigation" aria-label="Navegação principal">
            {mainNavigation.map((item) => (
              <a key={item.href} href={item.href} aria-current={activeSection === (item.href.includes('#') ? item.href.split('#')[1] : 'agenda') ? 'location' : undefined}>
                {item.label}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <button
              className="theme-toggle"
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ativar modo dia' : 'Ativar modo noturno'}
              title={theme === 'dark' ? 'Ativar modo dia' : 'Ativar modo noturno'}
              aria-pressed={theme === 'dark'}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </button>
            <a className="nav-search" href={`${home}#busca`} aria-label="Ir para a busca de serviços"><Search aria-hidden="true" /><span>Buscar</span></a>
          </div>
        </div>
      </header>

      <nav className="mobile-tabbar" aria-label="Navegação rápida">
        {mobileNavigation.map((item) => {
          const Icon = item.icon;
          return (
            <a
              className={`${item.primary ? 'primary ' : ''}${activeSection === (item.href.includes('#') ? item.href.split('#')[1] : 'agenda') ? 'active' : ''}`.trim()}
              href={item.href}
              key={item.href}
              aria-current={activeSection === (item.href.includes('#') ? item.href.split('#')[1] : 'agenda') ? 'location' : undefined}
            >
              <span><Icon aria-hidden="true" /></span>
              {item.label}
            </a>
          );
        })}
      </nav>
    </>
  );
}
