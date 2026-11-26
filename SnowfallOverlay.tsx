const FLAKES = [
  { left: '3%', size: 6, duration: '11s', delay: '0s', opacity: 0.55, sway: '18px' },
  { left: '8%', size: 4, duration: '15s', delay: '2.2s', opacity: 0.45, sway: '-16px' },
  { left: '13%', size: 7, duration: '13s', delay: '4.1s', opacity: 0.6, sway: '22px' },
  { left: '18%', size: 5, duration: '16s', delay: '1.1s', opacity: 0.4, sway: '-14px' },
  { left: '23%', size: 6, duration: '12s', delay: '5.5s', opacity: 0.55, sway: '20px' },
  { left: '29%', size: 4, duration: '17s', delay: '0.6s', opacity: 0.45, sway: '-20px' },
  { left: '34%', size: 8, duration: '14s', delay: '3.4s', opacity: 0.65, sway: '24px' },
  { left: '40%', size: 5, duration: '18s', delay: '6.2s', opacity: 0.4, sway: '-15px' },
  { left: '45%', size: 6, duration: '12.5s', delay: '2.8s', opacity: 0.55, sway: '18px' },
  { left: '51%', size: 4, duration: '15.5s', delay: '4.7s', opacity: 0.45, sway: '-18px' },
  { left: '56%', size: 7, duration: '13.5s', delay: '0.9s', opacity: 0.6, sway: '22px' },
  { left: '62%', size: 5, duration: '16.5s', delay: '5.1s', opacity: 0.45, sway: '-14px' },
  { left: '67%', size: 6, duration: '11.5s', delay: '1.7s', opacity: 0.55, sway: '19px' },
  { left: '73%', size: 4, duration: '17.5s', delay: '3.9s', opacity: 0.4, sway: '-21px' },
  { left: '78%', size: 8, duration: '13s', delay: '6.8s', opacity: 0.65, sway: '23px' },
  { left: '84%', size: 5, duration: '15s', delay: '2.1s', opacity: 0.5, sway: '-16px' },
  { left: '89%', size: 6, duration: '12s', delay: '4.4s', opacity: 0.55, sway: '18px' },
  { left: '94%', size: 5, duration: '16s', delay: '0.3s', opacity: 0.45, sway: '-18px' },
  { left: '97%', size: 7, duration: '14s', delay: '3.1s', opacity: 0.55, sway: '15px' },
];

interface SnowfallOverlayProps {
  enabled: boolean;
}

export function SnowfallOverlay({ enabled }: SnowfallOverlayProps) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="snowfall-overlay"
      className="pointer-events-none fixed inset-0 overflow-hidden z-20"
    >
      {FLAKES.map((f, idx) => (
        <span
          key={idx}
          className="snowflake-particle absolute -top-6 rounded-full bg-white/95 dark:bg-white/80 ring-1 ring-slate-400/20 dark:ring-0 shadow-[0_0_8px_rgba(255,255,255,0.95)] dark:shadow-[0_0_8px_rgba(255,255,255,0.7)]"
          style={
            {
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              '--flake-opacity': f.opacity,
              '--duration': f.duration,
              '--delay': f.delay,
              '--sway': f.sway,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
