import { CSSProperties, useMemo } from 'react';

interface ConfettiBurstProps {
  triggerKey: number;
  count?: number;
}

const COLORS = ['#fde047', '#22d3ee', '#c084fc', '#60a5fa', '#4ade80', '#f472b6'];

export function ConfettiBurst({ triggerKey, count = 22 }: ConfettiBurstProps) {
  const pieces = useMemo(() => {
    return Array.from({ length: count }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.45;
      const dist = 65 + Math.random() * 115;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 45;
      const rot = (Math.random() - 0.5) * 520;
      const size = 7 + Math.random() * 7;
      const delay = Math.random() * 80;
      return {
        id: `${triggerKey}-${idx}`,
        color: COLORS[idx % COLORS.length],
        tx,
        ty,
        rot,
        size,
        delay,
        isCircle: idx % 3 === 0,
      };
    });
  }, [triggerKey, count]);

  if (triggerKey <= 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {pieces.map((p) => {
        const style: CSSProperties & Record<string, string> = {
          width: `${p.size}px`,
          height: `${p.size}px`,
          backgroundColor: p.color,
          borderRadius: p.isCircle ? '9999px' : '3px',
          animation: `confetti-fall 820ms cubic-bezier(0.16, 1, 0.3, 1) ${p.delay}ms forwards`,
          '--tx': `${p.tx}px`,
          '--ty': `${p.ty}px`,
          '--rot': `${p.rot}deg`,
        };
        return <span key={p.id} className="absolute shadow-sm" style={style} />;
      })}
    </div>
  );
}
