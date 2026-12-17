import { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../content/ContentContext';
import { categoryIcons } from '../../data';
import { getCardTone } from '../../config/cardAppearance';
import { getHeroSlides } from '../../config/heroBanners';
import ParticleWave from '../common/ParticleWave';
import SearchBar from './SearchBar';

export default function Hero({ theme, selectedCategory, onCategorySelect }) {
  const { hero } = useContent();
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const [failedBanners, setFailedBanners] = useState([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const gesture = useRef(null);
  const suppressClick = useRef(false);
  const [pageHidden, setPageHidden] = useState(() => document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const screen = mobile ? 'mobile' : 'desktop';
  const banners = useMemo(() => {
    const slides = getHeroSlides(hero);
    return (hero?.carouselEnabled ? slides : slides.slice(0, 1)).filter((slide) => slide[screen] && !failedBanners.includes(slide[screen]));
  }, [hero, screen, failedBanners]);
  const activeIndex = index % (banners.length || 1);
  const banner = banners[activeIndex];
  const hasBanner = !!banner;
  const canRotate = banners.length > 1;
  const autoPlaying = canRotate && !paused && !focused && !touching && !pageHidden && !reducedMotion;
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(motion.matches);
    const updateVisibility = () => setPageHidden(document.hidden);
    motion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      motion.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);
  useEffect(() => { setIndex(0); }, [screen, hero?.carouselEnabled]);
  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setTimeout(() => setIndex((activeIndex + 1) % banners.length), 8000);
    return () => window.clearTimeout(timer);
  }, [autoPlaying, activeIndex, banners.length]);
  const step = (direction) => setIndex((activeIndex + direction + banners.length) % banners.length);
  function startGesture(event) {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    setFocused(false);
    suppressClick.current = false;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setTouching(true);
  }
  function moveGesture(event) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) suppressClick.current = true;
  }
  function endGesture(event) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (canRotate && Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      suppressClick.current = true;
      // Let the browser finish the touch sequence before hiding its target.
      window.requestAnimationFrame(() => step(dx < 0 ? 1 : -1));
    }
    gesture.current = null;
    setTouching(false);
  }
  return (
    <section className={`hero${hasBanner ? ' hero--banner' : ''}`} id="inicio">
      {hasBanner ? (
        <div
          className="hero-banner-carousel event-carousel"
          role="region"
          aria-roledescription={canRotate ? 'carrossel' : undefined}
          aria-label="Banners da Prefeitura do Paulista"
          aria-describedby={canRotate ? 'hero-banner-help' : undefined}
          tabIndex={canRotate ? 0 : undefined}
          onFocusCapture={(event) => setFocused(event.target.matches(':focus-visible'))}
          onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
          onKeyDown={(event) => {
            if (!canRotate || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              step(event.key === 'ArrowRight' ? 1 : -1);
            }
            if (event.key === ' ' && event.target === event.currentTarget) {
              event.preventDefault();
              setPaused((current) => !current);
            }
          }}
        >
          {canRotate && <p className="sr-only" id="hero-banner-help">Deslize para trocar de banner ou use as setas do teclado. Pressione espaço com o carrossel em foco para pausar ou retomar a troca automática.</p>}
          <div
            className="hero-banner"
            id="hero-banner-slides"
            aria-live={autoPlaying ? 'off' : 'polite'}
            onPointerLeave={(event) => { if (event.pointerType === 'mouse') { gesture.current = null; setTouching(false); } }}
            onPointerDown={startGesture}
            onPointerMove={moveGesture}
            onPointerUp={endGesture}
            onPointerCancel={() => { gesture.current = null; setTouching(false); }}
            onClickCapture={(event) => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}
            onDragStart={(event) => event.preventDefault()}
          >
            {banners.map((slide, slideIndex) => {
              const active = slideIndex === activeIndex;
              const image = <img src={slide[screen]} alt={slide[`${screen}Alt`] || `Banner ${slideIndex + 1} da Prefeitura do Paulista`} draggable={false} loading={active || slideIndex === (activeIndex + 1) % banners.length ? 'eager' : 'lazy'} decoding="async" onError={() => setFailedBanners((current) => [...current, slide[screen]])} />;
              return <div className={`hero-banner-slide${active ? ' is-active' : ''}`} key={`${slide.id}-${screen}`} role="group" aria-roledescription="slide" aria-label={`${slideIndex + 1} de ${banners.length}`} aria-hidden={!active} inert={!active}>
                {slide.url ? <a className="hero-banner-link" href={slide.url} draggable={false}>{image}</a> : image}
              </div>;
            })}
          </div>
        </div>
      ) : <ParticleWave theme={theme} />}
      <div className="container hero-inner">
        <div className="hero-content">
          {hasBanner ? <h1 className="sr-only">Serviços municipais do Paulista</h1> : <>
            <p className="hero-eyebrow">Prefeitura do Paulista</p>
            <h1>APP <span>PAULISTA</span></h1>
            <p className="hero-description">Encontre serviços municipais e acesse os canais de atendimento da Prefeitura.</p>
          </>}
          <div className="hero-actions">
            {['Cidadão', 'Empresas'].map((category) => {
              const Icon = categoryIcons[category];
              return (
                <button type="button" className="button hero-category" data-tone={getCardTone(category)} key={category} aria-controls="servicos" aria-pressed={selectedCategory === category} onClick={() => onCategorySelect(category)}>
                  <Icon aria-hidden="true" />
                  {category}
                </button>
              );
            })}
          </div>
          <SearchBar />
        </div>
      </div>
    </section>
  );
}
