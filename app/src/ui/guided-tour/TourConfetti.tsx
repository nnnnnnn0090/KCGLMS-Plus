/** 「使い始める」で案内を閉じた後、ホームの両端から紙吹雪を飛ばす。 */

import { useEffect, useRef } from 'react';

const COLORS = ['#ff5678', '#ffab38', '#ffdb47', '#32d5aa', '#38bdf8', '#9374ff', '#ff83ce'];
const DURATION_MS = 2700;

export function TourConfetti({ onFinish }: { onFinish: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || motion.matches) {
      onFinish();
      return;
    }

    const { clientWidth: width, clientHeight: height } = canvas;
    const scale = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);

    const count = Math.min(220, Math.max(80, Math.round(width / 7)));
    const pieces = Array.from({ length: count }, (_, i) => ({
      left: i % 2 === 0,
      color: COLORS[i % COLORS.length],
      delay: Math.random() * 0.18,
      reach: width * (0.08 + Math.random() * 0.68),
      rise: height * (0.52 + Math.random() * 0.6),
      gravity: height * (0.22 + Math.random() * 0.1),
      size: 5 + Math.random() * 5,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 14,
      flutter: 5 + Math.random() * 8,
    }));

    const start = performance.now();
    let frame: number;
    const draw = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= DURATION_MS || motion.matches) {
        onFinish();
        return;
      }
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = Math.min(1, (DURATION_MS - elapsed) / 400);
      for (const p of pieces) {
        const t = elapsed / 1000 - p.delay;
        if (t < 0) continue;
        // 打ち上げの勢いは徐々に弱まり、紙片は回転しながら落ちる。
        const drift = p.reach * (1 - Math.exp(-2.5 * t));
        const x = (p.left ? drift : width - drift) + 14 * Math.sin(p.angle + t * 5);
        const y = height * 0.82 - p.rise * (1 - Math.exp(-3.6 * t)) + p.gravity * t * t;
        const h = p.size * 0.65 * Math.cos(p.angle + t * p.flutter);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle + t * p.spin);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -h / 2, p.size, h);
        ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [onFinish]);

  return <canvas ref={ref} className="p-tour-confetti" aria-hidden />;
}
