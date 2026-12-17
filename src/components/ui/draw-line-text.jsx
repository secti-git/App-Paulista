import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

gsap.registerPlugin(useGSAP);

// Adapted from the supplied DrawLineText component for this JavaScript project.
export function DrawLineText({ text, colors = ['#0860ee'], fontSize = 100, strokeWidth = 1.5, letterSpacing = 1, oneByOne = true, afterFill = true, onComplete, ...props }) {
  const wrapper = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const reveal = () => { if (active) setReady(true); };
    const timeout = window.setTimeout(reveal, 300);
    document.fonts?.ready.then(reveal);
    return () => { active = false; window.clearTimeout(timeout); };
  }, []);

  useGSAP(() => {
    if (!ready) return;
    const svg = wrapper.current;
    const letters = Array.from(svg.querySelectorAll('text'));
    let width = 0;
    letters.forEach((letter) => {
      letter.setAttribute('x', width);
      const length = letter.getComputedTextLength();
      width += (length || fontSize * .3) + letterSpacing;
      const dash = Math.max(length * 8, 1);
      gsap.set(letter, { strokeDasharray: dash, strokeDashoffset: dash, fillOpacity: 0 });
    });
    const bounds = svg.getBBox();
    const padding = strokeWidth * 2 + 4;
    svg.setAttribute('viewBox', `${bounds.x - padding} ${bounds.y - padding} ${bounds.width + padding * 2} ${bounds.height + padding * 2}`);
    gsap.set(svg, { visibility: 'visible' });
    const timeline = gsap.timeline({ onComplete });
    timeline.to(letters, { strokeDashoffset: 0, duration: 1.5, ease: 'none', stagger: oneByOne ? .12 : 0 });
    if (afterFill) timeline.to(letters, { fillOpacity: 1, duration: .45, ease: 'power2.in', stagger: { amount: .15, from: 'center' } });
    timeline.to({}, { duration: .3 });
  }, { scope: wrapper, dependencies: [ready, text, fontSize, strokeWidth, letterSpacing, oneByOne, afterFill, onComplete], revertOnUpdate: true });

  return <svg {...props} ref={wrapper} viewBox="0 0 600 140" style={{ visibility: 'hidden', userSelect: 'none', ...props.style }}>
    {Array.from(text).map((character, index) => <text key={index} y={fontSize} style={{ fontSize, strokeWidth, stroke: colors[index % colors.length], fill: colors[index % colors.length], fillOpacity: 0 }}>{character}</text>)}
  </svg>;
}
