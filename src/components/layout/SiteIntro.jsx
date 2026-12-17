import { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DrawLineText } from '../ui/draw-line-text';

const sessionKey = 'paulista-intro-seen';
const palette = ['#0860ee', '#0860ee', '#087451', '#087451', '#f4bd28', '#f4bd28', '#0860ee', '#0860ee'];

export function shouldShowIntro() {
  if (window.location.pathname !== '/' || window.location.hash || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return sessionStorage.getItem(sessionKey) !== 'true'; } catch { return true; }
}

export default function SiteIntro({ onComplete }) {
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => setLeaving(true), []);
  const finish = useCallback(() => {
    try { sessionStorage.setItem(sessionKey, 'true'); } catch { /* The site still opens without storage. */ }
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotion = () => { if (motion.matches) finish(); };
    const escape = (event) => { if (event.key === 'Escape') finish(); };
    motion.addEventListener('change', handleMotion);
    window.addEventListener('keydown', escape);
    const fallback = window.setTimeout(finish, 6000);
    return () => {
      document.body.style.overflow = previousOverflow;
      motion.removeEventListener('change', handleMotion);
      window.removeEventListener('keydown', escape);
      window.clearTimeout(fallback);
    };
  }, [finish]);

  useEffect(() => {
    if (!leaving) return;
    const timeout = window.setTimeout(finish, 400);
    return () => window.clearTimeout(timeout);
  }, [leaving, finish]);

  return <div className={`site-intro${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Boas-vindas a Paulista">
    <div className="site-intro-content">
      <p className="site-intro-eyebrow">Prefeitura do Paulista</p>
      <DrawLineText className="site-intro-wordmark" text="Paulista" colors={palette} onComplete={leave} role="img" aria-label="Paulista" />
      <p className="site-intro-description">Sua cidade, mais perto de você.</p>
      <div className="site-intro-colors" aria-hidden="true"><span /><span /><span /></div>
    </div>
    <button className="site-intro-skip" type="button" autoFocus onClick={finish} onKeyDown={(event) => { if (event.key === 'Tab') event.preventDefault(); }}>Pular abertura<ArrowRight aria-hidden="true" /></button>
  </div>;
}
