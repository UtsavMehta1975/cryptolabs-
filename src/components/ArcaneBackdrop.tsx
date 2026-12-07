import React, { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

/**
 * Animated Cyber-Arcane Background:
 * - Subtle falling matrix rain mixing Hex bytes with Devanagari & mystic sigils
 * - Slowly rotating sacred Sri-Yantra / Cyber-Mandala SVG watermark
 * - Ultra-subtle CRT scanline overlay in dark mode
 */
const GLYPHS = [
  'ॐ', 'क', 'ख', 'ग', 'घ', 'च', 'ज', 'त', 'द', 'ध', 'न', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह', 'क्ष', 'त्र', 'ज्ञ',
  '0', '1', 'A', 'F', 'x', '◈', '⟁', '✧', '⟐', '⌘', '∆', '◊',
];

export const ArcaneBackdrop: React.FC = () => {
  const theme = useStore((s) => s.settings.theme);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const fontSize = 15;
    let columns = 0;
    let drops: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      columns = Math.floor(canvas.width / (fontSize * 1.8));
      drops = Array.from({ length: columns }, () => Math.random() * -40);
    };

    resize();
    window.addEventListener('resize', resize);

    let lastFrame = 0;
    const draw = (ts: number) => {
      animId = requestAnimationFrame(draw);
      // Throttle to ~18fps to stay buttery-smooth & super light on CPU
      if (ts - lastFrame < 55) return;
      lastFrame = ts;

      const isDark = theme === 'dark';
      ctx.fillStyle = isDark
        ? 'rgba(6, 5, 12, 0.14)'
        : 'rgba(245, 240, 230, 0.18)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        const glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        const x = i * fontSize * 1.8;
        const y = drops[i] * fontSize;

        // Alternate between Hacker Matrix Emerald, Ethnic Saffron Gold, and Arcane Violet
        const paletteRoll = (i + Math.floor(drops[i])) % 7;
        if (isDark) {
          ctx.fillStyle =
            paletteRoll === 0
              ? 'rgba(245, 158, 11, 0.42)'
              : paletteRoll === 3
                ? 'rgba(168, 85, 247, 0.32)'
                : 'rgba(16, 185, 129, 0.34)';
        } else {
          ctx.fillStyle =
            paletteRoll === 0
              ? 'rgba(180, 83, 9, 0.22)'
              : 'rgba(5, 150, 105, 0.18)';
        }

        ctx.fillText(glyph, x, y);

        if (y > canvas.height && Math.random() > 0.975) {
          drops[i] = Math.random() * -12;
        } else {
          drops[i] += 0.65;
        }
      }
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [theme]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Matrix + Ethnic Rune Rain */}
      <canvas ref={canvasRef} className="h-full w-full opacity-55 dark:opacity-75" />

      {/* Rotating Sacred Cyber-Mandala Watermark */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.07] dark:opacity-[0.11]">
        <svg
          width="760"
          height="760"
          viewBox="0 0 400 400"
          className="animate-spin-slow text-amber-500"
        >
          <circle cx="200" cy="200" r="185" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="6 6" />
          <circle cx="200" cy="200" r="160" fill="none" stroke="#10b981" strokeWidth="1" />
          <circle cx="200" cy="200" r="128" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 5" />
          {/* Interlocking Yantra Triangles */}
          <polygon points="200,32 346,284 54,284" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <polygon points="200,368 54,116 346,116" fill="none" stroke="#10b981" strokeWidth="1.2" />
          <polygon points="200,66 316,266 84,266" fill="none" stroke="#a855f7" strokeWidth="1" />
          <polygon points="200,334 84,134 316,134" fill="none" stroke="currentColor" strokeWidth="1" />
          {/* Lotus / Geometric Octagram */}
          <rect x="98" y="98" width="204" height="204" fill="none" stroke="#10b981" strokeWidth="0.8" />
          <rect
            x="98"
            y="98"
            width="204"
            height="204"
            transform="rotate(45 200 200)"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
          />
          <circle cx="200" cy="200" r="24" fill="none" stroke="#fbbf24" strokeWidth="1.2" />
          <circle cx="200" cy="200" r="5" fill="#10b981" />
        </svg>
      </div>

      {/* Subtle CRT Scanline Overlay in Dark Mode */}
      <div className="crt-overlay absolute inset-0 hidden dark:block" />
    </div>
  );
};
