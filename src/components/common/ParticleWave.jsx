import { useEffect, useRef } from 'react';

export default function ParticleWave({ theme }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const background = theme === 'dark' ? '5, 17, 33' : '255, 255, 255';
    let width = 0;
    let height = 0;
    let frame;
    let visible = true;
    let lastDraw = 0;

    const draw = (time = 0) => {
      context.clearRect(0, 0, width, height);
      const phase = motion.matches ? 0 : time * 0.00012;
      const columns = width < 600 ? 100 : 235;
      const rows = width < 600 ? 28 : 48;

      for (let row = 0; row < rows; row += 1) {
        const depth = row / (rows - 1);
        const opacity = 0.12 + depth * 0.48;
        for (let column = 0; column < columns; column += 1) {
          const position = column / (columns - 1);
          const scatter = Math.sin(column * 127.1 + row * 311.7);
          const x = position * (width + 100) - 50 + scatter * 3;
          const curve = Math.sin(position * 10 + phase + depth * 2.8) * 40
            + Math.sin(position * 20 - phase * 0.7 + depth * 3) * 16;
          const y = height * 0.32 + depth * height * 0.46 + curve * (0.6 + depth) + scatter;
          const brightness = Math.sin(position * 13 + depth * 12) * 0.12 + opacity;
          context.fillStyle = `rgba(${depth > 0.7 ? '62, 196, 161' : '47, 142, 200'}, ${brightness})`;
          context.beginPath();
          context.arc(x, y, depth * 0.7 + 0.55, 0, Math.PI * 2);
          context.fill();
        }
      }

      const shade = context.createLinearGradient(0, 0, 0, height);
      shade.addColorStop(0, `rgba(${background}, 0)`);
      shade.addColorStop(0.72, `rgba(${background}, 0.08)`);
      shade.addColorStop(1, `rgba(${background}, 1)`);
      context.fillStyle = shade;
      context.fillRect(0, 0, width, height);
    };

    const animate = (time) => {
      if (visible && time - lastDraw > 45) {
        draw(time);
        lastDraw = time;
      }
      if (!motion.matches && visible) frame = requestAnimationFrame(animate);
    };

    const restart = () => {
      cancelAnimationFrame(frame);
      draw();
      if (!motion.matches && visible) frame = requestAnimationFrame(animate);
    };

    const resize = new ResizeObserver(() => {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      restart();
    });
    resize.observe(canvas);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      restart();
    });
    observer.observe(canvas);
    motion.addEventListener('change', restart);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      motion.removeEventListener('change', restart);
    };
  }, [theme]);

  return <canvas className="particle-wave" ref={canvasRef} aria-hidden="true" />;
}
