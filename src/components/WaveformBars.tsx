import type { VoiceMode } from '../types/orbis';

interface WaveformBarsProps {
  mode: VoiceMode;
  audioLevel: number;
  bars?: number;
  className?: string;
}

const PROFILE = [
  0.22, 0.34, 0.48, 0.65, 0.85, 0.54, 0.92, 0.72, 1.0, 0.68, 0.94, 0.56, 0.82,
  0.62, 0.44, 0.3, 0.2,
];

export function WaveformBars({
  mode,
  audioLevel,
  bars = 17,
  className = '',
}: WaveformBarsProps) {
  const isAnimated = mode === 'listening' || mode === 'speaking' || mode === 'thinking';
  const energy =
    mode === 'speaking'
      ? Math.max(0.42, audioLevel)
      : mode === 'listening'
        ? Math.max(0.18, audioLevel)
        : mode === 'thinking'
          ? 0.36
          : 0.1;

  return (
    <div
      className={`flex items-center justify-center gap-1.5 sm:gap-2 h-14 ${className}`}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const shape = PROFILE[idx % PROFILE.length];
        const waveMod = isAnimated ? 0.72 + Math.sin(idx * 1.15 + energy * 11) * 0.28 : 1;
        const scaleY = Math.max(0.12, Math.min(1, shape * (0.22 + energy * 0.95) * waveMod));

        return (
          <span
            key={idx}
            className="w-1.5 rounded-full transition-transform duration-100 ease-out"
            style={{
              height: '100%',
              transform: `scaleY(${scaleY.toFixed(3)})`,
              opacity: isAnimated ? 0.95 : 0.42,
              background:
                idx % 2 === 0
                  ? 'linear-gradient(180deg, var(--accent-primary), var(--accent-secondary))'
                  : 'linear-gradient(180deg, var(--accent-secondary), var(--accent-primary))',
            }}
          />
        );
      })}
    </div>
  );
}
