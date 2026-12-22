import { useEffect, useRef } from 'react';
import type { VoiceMode } from '../types/orbis';

interface OrbisLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export function OrbisLogo({ size = 'sm', showText = true, className = '' }: OrbisLogoProps) {
  const dim = size === 'lg' ? 'h-16 w-16' : size === 'md' ? 'h-12 w-12' : 'h-8 w-8';
  const textCls =
    size === 'lg'
      ? 'text-lg tracking-[0.28em] mt-3'
      : size === 'md'
        ? 'text-sm tracking-[0.24em] mt-2'
        : 'text-[10px] tracking-[0.26em] mt-1';

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <div className={`relative ${dim} rounded-full flex items-center justify-center`}>
        <div
          className="absolute inset-[-30%] rounded-full blur-xl opacity-70"
          style={{ background: 'var(--ambient-grad)' }}
        />
        <div
          className="relative h-full w-full rounded-full overflow-hidden shadow-[0_0_24px_rgba(99,102,241,0.55)]"
          style={{ background: 'var(--orb-shell-grad)' }}
        >
          <div
            className="absolute inset-0 opacity-85 animate-orb-spin"
            style={{ background: 'var(--orb-conic)' }}
          />
          <div
            className="absolute inset-[14%] rounded-full"
            style={{
              background:
                'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.62) 0%, rgba(96,165,250,0.2) 38%, rgba(10,12,28,0.72) 100%)',
            }}
          />
          <div
            className="absolute top-[12%] left-[18%] h-[22%] w-[46%] rounded-full blur-[1px] rotate-[-22deg]"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0.82), rgba(196,181,253,0.12))',
            }}
          />
        </div>
      </div>
      {showText && (
        <span
          className={`font-display font-bold leading-none pl-[0.26em] ${textCls}`}
          style={{ color: 'var(--text-primary)' }}
        >
          ORBIS
        </span>
      )}
    </div>
  );
}

interface OrbisOrbProps {
  mode: VoiceMode;
  audioLevel: number;
  size?: 'md' | 'lg';
  onClick?: () => void;
  ariaLabel?: string;
}

export function OrbisOrb({
  mode,
  audioLevel,
  size = 'lg',
  onClick,
  ariaLabel = 'Activer ORBIS',
}: OrbisOrbProps) {
  const pathRef1 = useRef<SVGPathElement | null>(null);
  const pathRef2 = useRef<SVGPathElement | null>(null);
  const pathRef3 = useRef<SVGPathElement | null>(null);
  const levelRef = useRef(audioLevel);
  const modeRef = useRef(mode);

  useEffect(() => {
    levelRef.current = audioLevel;
    modeRef.current = mode;
  }, [audioLevel, mode]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;
    let smoothed = 0.08;

    const buildWavePath = (amp: number, freq: number, shift: number, yOffset = 50) => {
      const points: string[] = [];
      const steps = 48;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = t * 200;
        const envelope = Math.sin(t * Math.PI);
        const y =
          yOffset + Math.sin(t * Math.PI * freq + phase + shift) * amp * envelope * envelope;
        points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return points.join(' ');
    };

    const draw = () => {
      const currentMode = modeRef.current;
      const target =
        currentMode === 'speaking'
          ? 0.52 + levelRef.current * 0.45
          : currentMode === 'listening'
            ? 0.16 + levelRef.current * 0.84
            : currentMode === 'thinking'
              ? 0.34
              : 0.07;

      smoothed += (target - smoothed) * 0.16;
      const speed =
        currentMode === 'thinking'
          ? 0.14
          : currentMode === 'speaking'
            ? 0.13
            : currentMode === 'listening'
              ? 0.08 + smoothed * 0.09
              : 0.032;

      if (!prefersReduced) phase += speed;

      const maxAmp = 6 + smoothed * 28;
      if (pathRef1.current) pathRef1.current.setAttribute('d', buildWavePath(maxAmp, 4.2, 0));
      if (pathRef2.current) pathRef2.current.setAttribute('d', buildWavePath(maxAmp * 0.72, 5.6, 1.4));
      if (pathRef3.current) pathRef3.current.setAttribute('d', buildWavePath(maxAmp * 0.46, 3.2, 2.7));

      if (!prefersReduced) rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const isActive = mode === 'listening' || mode === 'speaking' || mode === 'thinking';
  const dim = size === 'lg' ? 'h-56 w-56 sm:h-64 sm:w-64' : 'h-40 w-40 sm:h-44 sm:w-44';
  const dynamicScale = 1 + Math.min(0.11, audioLevel * 0.11);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`group relative ${dim} rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer transition-transform duration-200 active:scale-[0.97]`}
    >
      <div
        className={`absolute inset-[-26%] rounded-full blur-3xl transition-opacity duration-500 ${
          isActive ? 'opacity-95' : 'opacity-65 animate-orb-breathe'
        }`}
        style={{ background: 'var(--ambient-grad)' }}
      />

      {isActive && (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border animate-orb-ripple"
            style={{ borderColor: 'var(--accent-primary)' }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border animate-orb-ripple"
            style={{ borderColor: 'var(--accent-secondary)', animationDelay: '0.8s' }}
          />
        </>
      )}

      <span
        aria-hidden="true"
        className="absolute inset-[-10px] rounded-full border transition-colors duration-300"
        style={{ borderColor: isActive ? 'var(--border-strong)' : 'var(--border-subtle)' }}
      />

      <div
        className="relative h-full w-full rounded-full overflow-hidden border border-white/20 shadow-[0_0_54px_rgba(99,102,241,0.42),inset_0_0_32px_rgba(147,197,253,0.28)] transition-transform duration-100"
        style={{
          transform: `scale(${dynamicScale})`,
          background: 'var(--orb-shell-grad)',
        }}
      >
        <div
          className={`absolute inset-[-12%] ${
            mode === 'thinking' ? 'animate-orb-spin-fast' : 'animate-orb-spin'
          } opacity-88`}
          style={{
            background: 'var(--orb-conic)',
            filter: 'blur(14px)',
          }}
        />

        <div
          className="absolute inset-[6%] rounded-full animate-orb-spin-reverse opacity-75"
          style={{
            background:
              'radial-gradient(circle at 70% 70%, rgba(255,255,255,0.42) 0%, transparent 48%), radial-gradient(circle at 28% 32%, rgba(147,197,253,0.55) 0%, transparent 50%)',
          }}
        />

        <div
          className="absolute inset-[10%] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(15,23,42,0.52) 0%, rgba(5,6,18,0.78) 76%, rgba(59,130,246,0.28) 100%)',
          }}
        />

        <div
          className="pointer-events-none absolute top-[6%] left-[18%] h-[20%] w-[56%] rounded-full blur-[2px] rotate-[-10deg]"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.58) 0%, rgba(196,181,253,0.08) 100%)',
          }}
        />

        <svg
          viewBox="0 0 200 100"
          className="relative z-10 h-full w-full px-3"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="orbis-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.25" />
              <stop offset="28%" stopColor="#93c5fd" stopOpacity="1" />
              <stop offset="52%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="76%" stopColor="var(--accent-secondary)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="orbis-wave-sub" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#e2e8f0" stopOpacity="0.65" />
              <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path
            ref={pathRef3}
            fill="none"
            stroke="url(#orbis-wave-sub)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            ref={pathRef2}
            fill="none"
            stroke="url(#orbis-wave-sub)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            ref={pathRef1}
            fill="none"
            stroke="url(#orbis-wave-grad)"
            strokeWidth="3.2"
            strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 0 8px rgba(147,197,253,0.9))' }}
          />
        </svg>
      </div>
    </button>
  );
}
