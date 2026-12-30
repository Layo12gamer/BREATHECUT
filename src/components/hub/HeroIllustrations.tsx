import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { parseHex, usePreferencesStore } from '../../stores/preferencesStore';
import type { ThemeId } from '../../types/preferences';

interface VectorPalette {
  bodyStart: string;
  bodyEnd: string;
  bodyWash: string;
  sheen: string;
  slot: string;
  paper: string;
  paperShade: string;
  paperLine: string;
  accent: string;
  accentBright: string;
  shadow: string;
  dotMuted: string;
  emerald: string;
}

function hexMix(aHex: string, bHex: string, weightB: number): string {
  const w = Math.max(0, Math.min(1, weightB));
  const [ar, ag, ab] = parseHex(aHex);
  const [br, bg, bb] = parseHex(bHex);
  const r = Math.round(ar * (1 - w) + br * w);
  const g = Math.round(ag * (1 - w) + bg * w);
  const b = Math.round(ab * (1 - w) + bb * w);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function hexAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

function getVectorPalette(
  theme: ThemeId,
  primaryHex: string,
  secondaryHex: string
): VectorPalette {
  const accent = primaryHex || '#2563EB';
  const accentBright = secondaryHex || hexMix(accent, '#FFFFFF', 0.35);
  const line = hexMix(accentBright, '#F8FAFC', 0.55);
  const wash = hexMix('#262B36', accent, 0.22);
  const shadow = hexAlpha(accent, theme === 'light' || theme === 'paper' ? 0.16 : 0.22);
  const dotMuted = hexAlpha(accent, 0.32);

  if (theme === 'paper') {
    return {
      bodyStart: '#493D2F',
      bodyEnd: '#2B231A',
      bodyWash: hexMix('#3D3225', accent, 0.2),
      sheen: 'rgba(255, 250, 240, 0.14)',
      slot: '#14100C',
      paper: '#FFFDFA',
      paperShade: '#F2EADE',
      paperLine: line,
      accent,
      accentBright,
      shadow,
      dotMuted,
      emerald: '#34D399',
    };
  }
  if (theme === 'forest') {
    return {
      bodyStart: '#1D332B',
      bodyEnd: '#0F1C17',
      bodyWash: hexMix('#1B3028', accent, 0.2),
      sheen: 'rgba(167, 243, 208, 0.11)',
      slot: '#060E0B',
      paper: '#F6FBF8',
      paperShade: '#DCEAE3',
      paperLine: line,
      accent,
      accentBright,
      shadow,
      dotMuted,
      emerald: '#34D399',
    };
  }
  if (theme === 'light') {
    return {
      bodyStart: '#333C4D',
      bodyEnd: '#1E2430',
      bodyWash: hexMix('#2A3344', accent, 0.2),
      sheen: 'rgba(255, 255, 255, 0.14)',
      slot: '#0F141D',
      paper: '#FFFFFF',
      paperShade: '#EDF2F8',
      paperLine: line,
      accent,
      accentBright,
      shadow,
      dotMuted,
      emerald: '#34D399',
    };
  }
  if (theme === 'slate') {
    return {
      bodyStart: '#333C4B',
      bodyEnd: '#1B212C',
      bodyWash: hexMix('#293242', accent, 0.2),
      sheen: 'rgba(255, 255, 255, 0.11)',
      slot: '#0B0F15',
      paper: '#FAF9F4',
      paperShade: '#EAE9E1',
      paperLine: line,
      accent,
      accentBright,
      shadow,
      dotMuted,
      emerald: '#34D399',
    };
  }
  if (theme === 'midnight') {
    return {
      bodyStart: '#2A2E38',
      bodyEnd: '#13161C',
      bodyWash: hexMix('#222630', accent, 0.18),
      sheen: 'rgba(255, 255, 255, 0.09)',
      slot: '#06080C',
      paper: '#FAFAF6',
      paperShade: '#E8E8E2',
      paperLine: line,
      accent,
      accentBright,
      shadow,
      dotMuted,
      emerald: '#34D399',
    };
  }
  // obsidian (clean dark graphite body, zero purple tint)
  return {
    bodyStart: '#2F333F',
    bodyEnd: '#171A22',
    bodyWash: wash,
    sheen: 'rgba(255, 255, 255, 0.10)',
    slot: '#0A0C10',
    paper: '#FCFAF3',
    paperShade: '#ECEAE1',
    paperLine: line,
    accent,
    accentBright,
    shadow,
    dotMuted,
    emerald: '#34D399',
  };
}

/**
 * 1. Renderizador / Exportación de vídeo (direct tribute to reference silhouette)
 */
function ExportFrameVector({ p }: { p: VectorPalette }) {
  return (
    <svg viewBox="0 0 320 220" fill="none" className="w-full h-full">
      <defs>
        <linearGradient id="v1-body" x1="100" y1="62" x2="245" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.bodyWash} stopOpacity="0.92" />
          <stop offset="48%" stopColor={p.bodyStart} />
          <stop offset="100%" stopColor={p.bodyEnd} />
        </linearGradient>
        <linearGradient id="v1-paper" x1="120" y1="22" x2="180" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.paper} />
          <stop offset="100%" stopColor={p.paperShade} />
        </linearGradient>
        <linearGradient id="v1-badge" x1="62" y1="118" x2="132" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.accentBright} />
          <stop offset="100%" stopColor={p.accent} />
        </linearGradient>
      </defs>

      {/* Soft flat tinted oval shadow */}
      <ellipse cx="168" cy="182" rx="108" ry="18" fill={p.shadow} />

      {/* Accent floating dots & spark rays */}
      <circle cx="62" cy="70" r="4.5" fill={p.accent} fillOpacity="0.58" />
      <circle cx="268" cy="54" r="6" fill={p.accent} fillOpacity="0.52" />
      <g stroke={p.accentBright} strokeWidth="2.8" strokeLinecap="round" opacity="0.62">
        <line x1="68" y1="100" x2="77" y2="112" />
        <line x1="58" y1="114" x2="70" y2="120" />
      </g>

      {/* Upper tilted storyboard sheet emerging */}
      <g transform="rotate(-11 180 56)">
        <rect x="138" y="20" width="90" height="68" rx="9" fill="url(#v1-paper)" />
        <line x1="154" y1="42" x2="206" y2="42" stroke={p.paperLine} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="154" y1="54" x2="212" y2="54" stroke={p.paperLine} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="154" y1="66" x2="192" y2="66" stroke={p.paperLine} strokeWidth="3.2" strokeLinecap="round" />
      </g>

      {/* Tilted dark encoder/deck body */}
      <g transform="rotate(-5 178 110)">
        <rect x="88" y="72" width="180" height="68" rx="18" fill="url(#v1-body)" />
        <rect x="88" y="88" width="180" height="14" fill={p.sheen} />
        {/* Output slot */}
        <rect x="112" y="102" width="132" height="11" rx="5.5" fill={p.slot} />
        {/* Status LEDs */}
        <circle cx="226" cy="95" r="2.8" fill={p.emerald} />
        <circle cx="240" cy="95" r="4" fill={p.accent} />
      </g>

      {/* Crisp foreground video frame sliding out */}
      <path d="M114 114 L208 106 L176 184 C174 188 170 190 165 190 L82 190 C76 190 73 185 75 180 Z" fill={p.paper} />

      {/* Overlapping translucent accent badge with mountain/frame icon */}
      <g transform="rotate(4 98 148)">
        <rect x="64" y="122" width="70" height="46" rx="11" fill="url(#v1-badge)" fillOpacity="0.92" />
        <path d="M77 161 L96 138 L108 152 L117 142 L131 161 Z" fill={p.paper} fillOpacity="0.95" />
      </g>
    </svg>
  );
}

/**
 * 2. Claqueta minimalista con cinta de escena
 */
function ClapperMinimalVector({ p }: { p: VectorPalette }) {
  return (
    <svg viewBox="0 0 320 220" fill="none" className="w-full h-full">
      <defs>
        <linearGradient id="v2-body" x1="90" y1="68" x2="245" y2="178" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.bodyWash} stopOpacity="0.94" />
          <stop offset="46%" stopColor={p.bodyStart} />
          <stop offset="100%" stopColor={p.bodyEnd} />
        </linearGradient>
        <linearGradient id="v2-badge" x1="58" y1="114" x2="128" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.accentBright} />
          <stop offset="100%" stopColor={p.accent} />
        </linearGradient>
      </defs>

      <ellipse cx="164" cy="184" rx="108" ry="17" fill={p.shadow} />

      <circle cx="58" cy="76" r="5" fill={p.accent} fillOpacity="0.56" />
      <circle cx="272" cy="60" r="6" fill={p.accent} fillOpacity="0.5" />
      <g stroke={p.accentBright} strokeWidth="2.8" strokeLinecap="round" opacity="0.62">
        <line x1="252" y1="90" x2="266" y2="82" />
        <line x1="258" y1="104" x2="274" y2="100" />
      </g>

      {/* Cream script card behind */}
      <g transform="rotate(-10 194 60)">
        <rect x="148" y="22" width="84" height="60" rx="9" fill={p.paper} />
        <line x1="162" y1="42" x2="216" y2="42" stroke={p.paperLine} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="162" y1="54" x2="200" y2="54" stroke={p.paperLine} strokeWidth="3.2" strokeLinecap="round" />
      </g>

      {/* Clapperboard main body */}
      <g transform="rotate(-6 168 122)">
        <rect x="96" y="74" width="144" height="92" rx="18" fill="url(#v2-body)" />
        {/* Hinged top bar */}
        <g transform="rotate(-11 102 74)">
          <rect x="96" y="52" width="144" height="22" rx="7" fill={p.bodyStart} />
          {[112, 146, 180, 214].map((x) => (
            <path key={x} d={`M${x} 52 L${x + 15} 52 L${x + 6} 74 L${x - 9} 74 Z`} fill={p.paper} fillOpacity="0.92" />
          ))}
        </g>
        <rect x="96" y="78" width="144" height="16" fill={p.sheen} />
        <circle cx="206" cy="108" r="2.8" fill={p.emerald} />
        <circle cx="220" cy="108" r="4" fill={p.accent} />

        {/* Clean play triangle inside */}
        <path
          d="M158 112 L192 131 C195 133 195 137 192 139 L158 158 C155 160 151 157 151 154 L151 116 C151 113 155 110 158 112 Z"
          fill={p.paper}
          fillOpacity="0.94"
        />
      </g>

      {/* Floating translucent accent film badge */}
      <g transform="rotate(5 92 146)">
        <rect x="58" y="122" width="68" height="44" rx="11" fill="url(#v2-badge)" fillOpacity="0.92" />
        <rect x="70" y="133" width="12" height="22" rx="3" fill={p.paper} fillOpacity="0.88" />
        <rect x="86" y="133" width="12" height="22" rx="3" fill={p.paper} fillOpacity="0.65" />
        <rect x="102" y="133" width="12" height="22" rx="3" fill={p.paper} fillOpacity="0.45" />
      </g>
    </svg>
  );
}

/**
 * 3. Línea de tiempo y keyframes minimalista
 */
function TimelineMinimalVector({ p }: { p: VectorPalette }) {
  return (
    <svg viewBox="0 0 320 220" fill="none" className="w-full h-full">
      <defs>
        <linearGradient id="v3-body" x1="84" y1="62" x2="250" y2="176" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.bodyWash} stopOpacity="0.92" />
          <stop offset="48%" stopColor={p.bodyStart} />
          <stop offset="100%" stopColor={p.bodyEnd} />
        </linearGradient>
        <linearGradient id="v3-badge" x1="56" y1="118" x2="126" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.accentBright} />
          <stop offset="100%" stopColor={p.accent} />
        </linearGradient>
      </defs>

      <ellipse cx="164" cy="184" rx="110" ry="17" fill={p.shadow} />

      <circle cx="66" cy="60" r="4.5" fill={p.accent} fillOpacity="0.58" />
      <circle cx="270" cy="66" r="5.5" fill={p.accent} fillOpacity="0.5" />
      <g stroke={p.accentBright} strokeWidth="2.8" strokeLinecap="round" opacity="0.62">
        <line x1="256" y1="128" x2="269" y2="122" />
        <line x1="258" y1="142" x2="272" y2="144" />
      </g>

      {/* White timeline ruler card peeking above */}
      <g transform="rotate(-7 174 56)">
        <rect x="122" y="26" width="106" height="52" rx="10" fill={p.paper} />
        <line x1="138" y1="44" x2="210" y2="44" stroke={p.paperLine} strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="174" cy="44" r="5" fill={p.accent} />
      </g>

      {/* Tilted dark timeline body */}
      <g transform="rotate(-5 166 122)">
        <rect x="82" y="72" width="168" height="90" rx="18" fill="url(#v3-body)" />
        <rect x="82" y="88" width="168" height="12" fill={p.sheen} />
        {/* Track slots */}
        <rect x="102" y="102" width="94" height="12" rx="6" fill={p.paper} fillOpacity="0.92" />
        <rect x="202" y="102" width="28" height="12" rx="6" fill={p.slot} />

        <rect x="118" y="122" width="112" height="12" rx="6" fill={p.accent} fillOpacity="0.88" />
        <rect x="102" y="142" width="84" height="10" rx="5" fill={p.slot} />

        {/* Playhead needle */}
        <line x1="168" y1="82" x2="168" y2="156" stroke={p.paper} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="168" cy="82" r="4" fill={p.emerald} />
      </g>

      {/* Floating translucent keyframe diamond badge */}
      <g transform="rotate(4 90 146)">
        <rect x="58" y="122" width="66" height="44" rx="11" fill="url(#v3-badge)" fillOpacity="0.93" />
        <g transform="translate(91, 144) rotate(45)">
          <rect x="-10" y="-10" width="20" height="20" rx="4" fill={p.paper} fillOpacity="0.94" />
        </g>
      </g>
    </svg>
  );
}

/**
 * 4. Audio y mezcla de ondas minimalista
 */
function AudioMinimalVector({ p }: { p: VectorPalette }) {
  return (
    <svg viewBox="0 0 320 220" fill="none" className="w-full h-full">
      <defs>
        <linearGradient id="v4-body" x1="88" y1="68" x2="246" y2="176" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.bodyWash} stopOpacity="0.92" />
          <stop offset="48%" stopColor={p.bodyStart} />
          <stop offset="100%" stopColor={p.bodyEnd} />
        </linearGradient>
        <linearGradient id="v4-badge" x1="58" y1="116" x2="128" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.accentBright} />
          <stop offset="100%" stopColor={p.accent} />
        </linearGradient>
      </defs>

      <ellipse cx="166" cy="184" rx="108" ry="17" fill={p.shadow} />

      <circle cx="62" cy="74" r="5" fill={p.accent} fillOpacity="0.56" />
      <circle cx="268" cy="58" r="6" fill={p.accent} fillOpacity="0.52" />
      <g stroke={p.accentBright} strokeWidth="2.8" strokeLinecap="round" opacity="0.62">
        <line x1="68" y1="100" x2="77" y2="112" />
        <line x1="56" y1="114" x2="68" y2="118" />
      </g>

      {/* Rising white waveform card */}
      <g transform="rotate(8 192 58)">
        <rect x="142" y="22" width="90" height="64" rx="10" fill={p.paper} />
        <path
          d="M156 54 C164 38 172 68 180 50 C188 34 196 68 204 52 C210 42 214 58 220 52"
          stroke={p.accent}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>

      {/* Tilted dark mixer block */}
      <g transform="rotate(-5 166 122)">
        <rect x="86" y="74" width="160" height="86" rx="18" fill="url(#v4-body)" />
        <rect x="86" y="90" width="160" height="12" fill={p.sheen} />
        <circle cx="212" cy="96" r="2.8" fill={p.emerald} />
        <circle cx="226" cy="96" r="4" fill={p.accent} />

        {/* Inner equalizer slot */}
        <rect x="114" y="108" width="108" height="36" rx="10" fill={p.slot} />
        {[128, 144, 160, 176, 192, 208].map((bx, i) => {
          const h = [12, 22, 16, 26, 14, 20][i];
          return (
            <rect
              key={bx}
              x={bx}
              y={126 - h / 2}
              width="7"
              height={h}
              rx="3.5"
              fill={i === 3 ? p.accent : p.paper}
              fillOpacity={i === 3 ? 0.96 : 0.85}
            />
          );
        })}
      </g>

      {/* Floating translucent wave badge */}
      <g transform="rotate(4 92 146)">
        <rect x="58" y="122" width="68" height="44" rx="11" fill="url(#v4-badge)" fillOpacity="0.93" />
        {[74, 86, 98, 110].map((x, idx) => {
          const h = [12, 22, 16, 10][idx];
          return <rect key={x} x={x} y={144 - h / 2} width="5" height={h} rx="2.5" fill={p.paper} fillOpacity="0.94" />;
        })}
      </g>
    </svg>
  );
}

/**
 * 5. Efectos, máscaras y corrección de color minimalista
 */
function EffectsMinimalVector({ p }: { p: VectorPalette }) {
  return (
    <svg viewBox="0 0 320 220" fill="none" className="w-full h-full">
      <defs>
        <linearGradient id="v5-body" x1="88" y1="68" x2="246" y2="176" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.bodyWash} stopOpacity="0.94" />
          <stop offset="48%" stopColor={p.bodyStart} />
          <stop offset="100%" stopColor={p.bodyEnd} />
        </linearGradient>
        <linearGradient id="v5-badge" x1="58" y1="116" x2="128" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.accentBright} />
          <stop offset="100%" stopColor={p.accent} />
        </linearGradient>
      </defs>

      <ellipse cx="166" cy="184" rx="108" ry="17" fill={p.shadow} />

      <circle cx="62" cy="64" r="4.5" fill={p.accent} fillOpacity="0.58" />
      <circle cx="272" cy="62" r="6" fill={p.accent} fillOpacity="0.52" />
      <g stroke={p.accentBright} strokeWidth="2.8" strokeLinecap="round" opacity="0.62">
        <line x1="252" y1="98" x2="265" y2="90" />
        <line x1="258" y1="112" x2="272" y2="112" />
      </g>

      {/* Cream grading sheet emerging */}
      <g transform="rotate(-10 182 58)">
        <rect x="136" y="22" width="90" height="62" rx="10" fill={p.paper} />
        <circle cx="166" cy="52" r="14" fill={p.accent} fillOpacity="0.85" />
        <circle cx="186" cy="52" r="14" fill={p.paperLine} fillOpacity="0.85" />
      </g>

      {/* Tilted dark effects console */}
      <g transform="rotate(-5 166 122)">
        <rect x="88" y="74" width="156" height="86" rx="18" fill="url(#v5-body)" />
        <rect x="88" y="90" width="156" height="12" fill={p.sheen} />
        <circle cx="210" cy="96" r="2.8" fill={p.emerald} />
        <circle cx="224" cy="96" r="4" fill={p.accent} />

        {/* Rounded mask cutout preview */}
        <rect x="118" y="106" width="96" height="40" rx="10" fill={p.slot} />
        <circle cx="166" cy="126" r="13" fill={p.paper} fillOpacity="0.92" />
        <circle cx="180" cy="126" r="13" fill={p.accent} fillOpacity="0.72" />
      </g>

      {/* Floating translucent sparkle badge */}
      <g transform="rotate(4 92 146)">
        <rect x="58" y="122" width="68" height="44" rx="11" fill="url(#v5-badge)" fillOpacity="0.93" />
        <path
          d="M92 131 L95.5 140.5 L105 144 L95.5 147.5 L92 157 L88.5 147.5 L79 144 L88.5 140.5 Z"
          fill={p.paper}
          fillOpacity="0.96"
        />
      </g>
    </svg>
  );
}

const SLIDES: ReadonlyArray<{
  id: string;
  label: string;
  render: (p: VectorPalette) => React.ReactNode;
}> = [
  { id: 'export', label: 'Exportación y render', render: (p) => <ExportFrameVector p={p} /> },
  { id: 'clapper', label: 'Montaje y claqueta', render: (p) => <ClapperMinimalVector p={p} /> },
  { id: 'timeline', label: 'Línea de tiempo y keyframes', render: (p) => <TimelineMinimalVector p={p} /> },
  { id: 'audio', label: 'Audio y mezcla', render: (p) => <AudioMinimalVector p={p} /> },
  { id: 'effects', label: 'Efectos y máscaras', render: (p) => <EffectsMinimalVector p={p} /> },
];

interface HeroIllustrationCarouselProps {
  isDark: boolean;
}

export function HeroIllustrationCarousel({ isDark }: HeroIllustrationCarouselProps) {
  const theme = usePreferencesStore((s) => s.preferences.theme);
  const accentPrimary = usePreferencesStore((s) => s.preferences.accentCustomPrimary);
  const accentSecondary = usePreferencesStore((s) => s.preferences.accentCustomSecondary);
  const palette = useMemo(
    () => getVectorPalette(theme, accentPrimary, accentSecondary),
    [theme, accentPrimary, accentSecondary]
  );

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((curr) => (curr + 1) % SLIDES.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [paused]);

  const prev = () => setIndex((curr) => (curr - 1 + SLIDES.length) % SLIDES.length);
  const next = () => setIndex((curr) => (curr + 1) % SLIDES.length);

  return (
    <div
      className="relative z-10 w-full max-w-[330px] flex flex-col items-center gap-2.5 select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Pure transparent stage */}
      <div className="relative w-full aspect-[320/220] flex items-center justify-center">
        {SLIDES.map((slide, idx) => {
          const active = idx === index;
          return (
            <div
              key={slide.id}
              aria-hidden={!active}
              className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ease-out ${
                active
                  ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
              }`}
            >
              <div className={`w-full h-full ${active ? 'animate-[bcFloat_6s_ease-in-out_infinite]' : ''}`}>
                {slide.render(palette)}
              </div>
            </div>
          );
        })}

        {/* Subtle side arrows visible on hover */}
        <button
          type="button"
          onClick={prev}
          aria-label="Ilustración anterior"
          className={`absolute -left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full border flex items-center justify-center opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity ${
            isDark
              ? 'bg-[#1D1538]/80 border-white/15 text-white hover:bg-white/15'
              : 'bg-white/90 border-slate-200 text-slate-800 hover:bg-white'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label="Siguiente ilustración"
          className={`absolute -right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full border flex items-center justify-center opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity ${
            isDark
              ? 'bg-[#1D1538]/80 border-white/15 text-white hover:bg-white/15'
              : 'bg-white/90 border-slate-200 text-slate-800 hover:bg-white'
          }`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Minimal pill pagination matching reference screenshot */}
      <div className="flex items-center gap-2" role="tablist" aria-label="Ilustraciones del menú principal">
        {SLIDES.map((slide, idx) => {
          const active = idx === index;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={slide.label}
              aria-label={slide.label}
              onClick={() => setIndex(idx)}
              style={{
                backgroundColor: active ? palette.accent : palette.dotMuted,
              }}
              className={`h-2 rounded-full transition-all duration-300 ${
                active ? 'w-6' : 'w-2 hover:opacity-85'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
