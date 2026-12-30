import { useEffect, useRef } from 'react';

interface JugnuCanvasProps {
  /** Cursor position in CSS pixels relative to the map container, or null when cursor leaves. */
  cursorRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  /** Repulsion radius in CSS pixels — creates a clear bubble with zero jugnus around the cursor. */
  repelRadius?: number;
  count?: number;
  opacityScale?: number;
  className?: string;
}

interface Jugnu {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  twinkleSpeed: number;
  driftSpeed: number;
  color: [number, number, number];
}

// Drawn directly from the becoming. twilight palette + firefly warmth
const JUGNU_COLORS: Array<[number, number, number]> = [
  [200, 242, 119], // Lime #C8F277
  [110, 225, 205], // Aqua #6EE1CD
  [244, 184, 96],  // Amber #F4B860
  [248, 247, 243], // Ivory sparkle #F8F7F3
];

export function JugnuCanvas({
  cursorRef,
  repelRadius = 115,
  count = 64,
  opacityScale = 1,
  className = 'pointer-events-none absolute inset-0 w-full h-full z-20',
}: JugnuCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let jugnus: Jugnu[] = [];

    const seedJugnus = (w: number, h: number) => {
      jugnus = Array.from({ length: count }, (_, i) => {
        // Cluster slightly more organically near the diagonal stream & huts
        const hx = Math.random() * w;
        const hy = Math.random() * h;
        const color = JUGNU_COLORS[i % JUGNU_COLORS.length];
        return {
          x: hx,
          y: hy,
          homeX: hx,
          homeY: hy,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          radius: 1.5 + Math.random() * 2.1,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.015 + Math.random() * 0.025,
          driftSpeed: 0.008 + Math.random() * 0.012,
          color,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (jugnus.length === 0) {
        seedJugnus(width, height);
      } else {
        jugnus.forEach((j) => {
          j.homeX = Math.min(width - 10, Math.max(10, j.homeX));
          j.homeY = Math.min(height - 10, Math.max(10, j.homeY));
        });
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener('resize', resize);

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      jugnus.forEach((j) => {
        const [r, g, b] = j.color;
        const glow = ctx.createRadialGradient(j.x, j.y, 0, j.x, j.y, j.radius * 5.2);
        glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.85)`);
        glow.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, 0.28)`);
        glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(j.x, j.y, j.radius * 5.2, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    if (prefersReducedMotion) {
      drawStatic();
      return () => {
        ro.disconnect();
        window.removeEventListener('resize', resize);
      };
    }

    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      const cursor = cursorRef.current;

      for (const j of jugnus) {
        j.phase += j.twinkleSpeed;

        // Gentle organic wander toward shifting home spot
        const targetX = j.homeX + Math.sin(j.phase * 0.7) * 26;
        const targetY = j.homeY + Math.cos(j.phase * 0.55) * 18;
        j.vx += (targetX - j.x) * 0.0028;
        j.vy += (targetY - j.y) * 0.0028;

        // Strong, smooth cursor repulsion — leaves zero jugnus near the pointer!
        if (cursor.active) {
          const dx = j.x - cursor.x;
          const dy = j.y - cursor.y;
          const dist = Math.hypot(dx, dy);
          if (dist < repelRadius) {
            const safeDist = Math.max(dist, 0.5);
            const strength = (1 - safeDist / repelRadius);
            const push = strength * strength * 4.4 + strength * 1.4;
            j.vx += (dx / safeDist) * push;
            j.vy += (dy / safeDist) * push;

            // Extra immediate escape so pointer stays clear right underneath
            if (dist < repelRadius * 0.55) {
              const escape = repelRadius * 0.62;
              j.x = cursor.x + (dx / safeDist) * escape;
              j.y = cursor.y + (dy / safeDist) * escape;
            }
          }
        }

        // Damping & motion
        j.vx *= 0.91;
        j.vy *= 0.91;
        j.x += j.vx;
        j.y += j.vy;

        // Soft bounce inside village frame
        if (j.x < 8) {
          j.x = 8;
          j.vx = Math.abs(j.vx) * 0.5;
        } else if (j.x > width - 8) {
          j.x = width - 8;
          j.vx = -Math.abs(j.vx) * 0.5;
        }
        if (j.y < 8) {
          j.y = 8;
          j.vy = Math.abs(j.vy) * 0.5;
        } else if (j.y > height - 8) {
          j.y = height - 8;
          j.vy = -Math.abs(j.vy) * 0.5;
        }

        // Twinkling firefly alpha scaled for village vs subtle ambient pages
        const alpha =
          (0.35 + (Math.sin(j.phase * 1.8) * 0.5 + 0.5) * 0.62) * opacityScale;
        const [r, g, b] = j.color;

        const haloR = j.radius * 5.8;
        const glow = ctx.createRadialGradient(j.x, j.y, 0, j.x, j.y, haloR);
        glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.95).toFixed(3)})`);
        glow.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.36).toFixed(3)})`);
        glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(j.x, j.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp bright core
        ctx.fillStyle = `rgba(255, 255, 245, ${(alpha * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(j.x, j.y, j.radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [cursorRef, repelRadius, count, opacityScale]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
