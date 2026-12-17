import { lazy, Suspense, useCallback, useState } from 'react';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import Hero from './components/sections/Hero';
import PopularServices from './components/sections/PopularServices';
import Highlights from './components/sections/Highlights';
import CTASection from './components/sections/CTASection';
import useTheme from './hooks/useTheme';
import NewsSection from './components/sections/NewsSection';
import DepartmentsSection from './components/sections/DepartmentsSection';
import AgendaSection from './components/sections/AgendaSection';
import EventDetailPage from './components/sections/EventDetailPage';
import SiteIntro, { shouldShowIntro } from './components/layout/SiteIntro';

const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showIntro, setShowIntro] = useState(shouldShowIntro);
  const finishIntro = useCallback(() => setShowIntro(false), []);
  const { theme, toggleTheme } = useTheme();
  function handleCategorySelect(category) {
    setSelectedCategory(category);
    // Wait for the filtered services to render before scrolling, even on repeated selections.
    window.requestAnimationFrame(() => {
      document.getElementById('servicos')?.scrollIntoView({ block: 'start' });
    });
  }
  if (/^\/admin(?:\/|$)/.test(window.location.pathname)) {
    return <Suspense fallback={<p className="content-state" role="status">Carregando administração...</p>}><AdminApp /></Suspense>;
  }
  const agendaPage = /^\/agenda\/?$/.test(window.location.pathname);
  const eventPage = /^\/agenda\/([^/]+)\/?$/.exec(window.location.pathname);
  return (
    <>
      {showIntro && <SiteIntro onComplete={finishIntro} />}
      <div inert={showIntro || undefined}>
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <main id="conteudo">
        {eventPage ? <EventDetailPage eventId={eventPage[1]} /> : agendaPage ? <AgendaSection standalone /> : <>
        <Hero theme={theme} selectedCategory={selectedCategory} onCategorySelect={handleCategorySelect} />
        <PopularServices selectedCategory={selectedCategory} onClearCategory={() => setSelectedCategory('')} />
        <DepartmentsSection />
        <Highlights />
        <AgendaSection />
        <NewsSection />
        <CTASection />
        </>}
      </main>
      <Footer />
      </div>
    </>
  );
}
