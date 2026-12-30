import { useEffect, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { HELP_TOPICS, type HelpTopicId } from './helpCatalog';
import { useEditorStore } from '../../stores/editorStore';

interface HelpButtonProps {
  topicId: HelpTopicId;
  label?: string;
}

/** Compact contextual help trigger placed alongside tool names and section titles. */
export function HelpButton({ topicId, label }: HelpButtonProps) {
  const openHelpTopic = useEditorStore((s) => s.openHelpTopic);
  const topic = HELP_TOPICS[topicId];
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openHelpTopic(topicId);
      }}
      title={`Ayuda: ${label ?? topic.title}`}
      aria-label={`Ayuda sobre ${label ?? topic.title}`}
      className="h-4.5 w-4.5 inline-flex items-center justify-center rounded-full text-[var(--bc-text-muted)] hover:text-[var(--bc-accent)] hover:bg-[var(--bc-accent-soft)] transition-colors shrink-0"
    >
      <HelpCircle className="w-3.5 h-3.5" />
    </button>
  );
}

function InteractiveDemo({ topicId }: { topicId: HelpTopicId }) {
  const [tick, setTick] = useState(0);
  const [corners, setCorners] = useState<[number, number][]>([
    [36, 22],
    [164, 14],
    [152, 86],
    [28, 76],
  ]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => (t + 1) % 120), 40);
    return () => window.clearInterval(id);
  }, []);

  const p = (tick % 60) / 60;
  const wave = (1 - Math.cos(p * Math.PI * 2)) / 2;

  if (topicId === 'corner-pin') {
    const moveCorner = (idx: number, clientX: number, clientY: number, svg: SVGSVGElement) => {
      const r = svg.getBoundingClientRect();
      const x = Math.max(10, Math.min(190, ((clientX - r.left) / r.width) * 200));
      const y = Math.max(10, Math.min(90, ((clientY - r.top) / r.height) * 100));
      setCorners((prev) => prev.map((c, i) => (i === idx ? [x, y] : c)));
    };
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)] touch-none">
        <defs>
          <linearGradient id="cpGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <polygon
          points={corners.map((c) => c.join(',')).join(' ')}
          fill="url(#cpGrad)"
          stroke="#ECEDF0"
          strokeWidth="1.5"
        />
        <line x1={(corners[0][0] + corners[1][0]) / 2} y1={(corners[0][1] + corners[1][1]) / 2} x2={(corners[3][0] + corners[2][0]) / 2} y2={(corners[3][1] + corners[2][1]) / 2} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
        <line x1={(corners[0][0] + corners[3][0]) / 2} y1={(corners[0][1] + corners[3][1]) / 2} x2={(corners[1][0] + corners[2][0]) / 2} y2={(corners[1][1] + corners[2][1]) / 2} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
        {corners.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={6}
            fill="#FFFFFF"
            stroke="#6D28D9"
            strokeWidth="2"
            className="cursor-grab"
            onPointerMove={(e) => {
              if (e.buttons === 1 && e.currentTarget.ownerSVGElement) {
                moveCorner(idx, e.clientX, e.clientY, e.currentTarget.ownerSVGElement);
              }
            }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          />
        ))}
      </svg>
    );
  }

  if (topicId === 'keyframes') {
    const x = 28 + wave * 144;
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <line x1="28" y1="74" x2="172" y2="74" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
        <line x1="28" y1="74" x2={x} y2="74" stroke="#6D28D9" strokeWidth="2.5" />
        <polygon points="28,68 34,74 28,80 22,74" fill="#6D28D9" />
        <polygon points="172,68 178,74 172,80 166,74" fill="#14B8A6" />
        <rect x={x - 14} y={24 - Math.sin(wave * Math.PI) * 10} width="28" height="28" rx="7" fill="#6D28D9" stroke="#FFFFFF" strokeWidth="1.5" />
        <text x="28" y="92" fontSize="8" textAnchor="middle" fill="#A1A7B3">KF 1</text>
        <text x="172" y="92" fontSize="8" textAnchor="middle" fill="#A1A7B3">KF 2</text>
      </svg>
    );
  }

  if (topicId === 'curves') {
    const lin = p;
    const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const back = 1 + 2.70158 * Math.pow(p - 1, 3) + 1.70158 * Math.pow(p - 1, 2);
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        {[
          { y: 24, v: lin, label: 'Linear', color: '#94A3B8' },
          { y: 52, v: ease, label: 'Suave', color: '#6D28D9' },
          { y: 80, v: Math.max(0, Math.min(1.08, back)), label: 'Back', color: '#14B8A6' },
        ].map((row) => (
          <g key={row.label}>
            <text x="12" y={row.y + 3} fontSize="8" fill="#A1A7B3">{row.label}</text>
            <line x1="56" y1={row.y} x2="178" y2={row.y} stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
            <circle cx={56 + row.v * 122} cy={row.y} r="6" fill={row.color} />
          </g>
        ))}
      </svg>
    );
  }

  if (topicId === 'masks') {
    const r = 16 + wave * 28;
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <defs>
          <radialGradient id="mkGrad">
            <stop offset="65%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#000000" />
          </radialGradient>
          <mask id="demoMask">
            <circle cx="100" cy="50" r={r} fill="url(#mkGrad)" />
          </mask>
          <linearGradient id="bgScene" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
        </defs>
        <rect x="20" y="14" width="160" height="72" rx="6" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" strokeDasharray="3 3" />
        <rect x="20" y="14" width="160" height="72" rx="6" fill="url(#bgScene)" mask="url(#demoMask)" />
        <circle cx="100" cy="50" r={r} fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="3 2" opacity="0.65" />
      </svg>
    );
  }

  if (topicId === 'crop-lasso') {
    const dashOffset = 220 - wave * 220;
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <rect x="28" y="14" width="144" height="72" rx="6" fill="#1E293B" />
        <path
          d="M 62 56 C 58 26, 98 18, 128 32 C 154 44, 146 78, 110 78 C 82 78, 66 72, 62 56 Z"
          fill="rgba(109,40,217,0.45)"
          stroke="#A78BFA"
          strokeWidth="2"
          strokeDasharray="6 4"
          strokeDashoffset={dashOffset}
        />
        <circle cx={62 + wave * 66} cy={56 - Math.sin(wave * Math.PI) * 26} r="4" fill="#FFFFFF" />
      </svg>
    );
  }

  if (topicId === 'shapes-roundness') {
    const rx = wave * 34;
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <rect x="66" y="16" width="68" height="68" rx={rx} fill="#6D28D9" stroke="#FFFFFF" strokeWidth="2" />
        <text x="100" y="96" fontSize="8" textAnchor="middle" fill="#A1A7B3">
          Redondeo: {Math.round(rx)} px
        </text>
      </svg>
    );
  }

  if (topicId === 'charts') {
    const bars = [0.45, 0.72, 0.92, 0.6];
    const colors = ['#6D28D9', '#3B82F6', '#14B8A6', '#F59E0B'];
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <line x1="28" y1="80" x2="176" y2="80" stroke="rgba(255,255,255,0.2)" />
        {bars.map((b, i) => {
          const h = Math.max(4, b * 60 * Math.min(1, p * 1.4));
          return (
            <rect
              key={i}
              x={40 + i * 32}
              y={80 - h}
              width="20"
              height={h}
              rx="4"
              fill={colors[i]}
            />
          );
        })}
      </svg>
    );
  }

  if (topicId === 'chroma-key') {
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <rect x="20" y="12" width="160" height="76" rx="6" fill="#0EA5E9" opacity="0.25" />
        <rect x="20" y="12" width={160 * (1 - wave)} height="76" rx="6" fill="#16A34A" opacity="0.7" />
        <circle cx="100" cy="40" r="14" fill="#FDE68A" />
        <path d="M 78 88 C 78 62, 122 62, 122 88" fill="#F8FAFC" />
        <line x1={20 + 160 * (1 - wave)} y1="12" x2={20 + 160 * (1 - wave)} y2="88" stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>
    );
  }

  if (topicId === 'outline') {
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        <rect x="24" y="18" width="58" height="62" rx="4" fill="none" stroke="#F8FAFC" strokeWidth="3" />
        <circle cx="53" cy="49" r="16" fill="#6D28D9" />
        <text x="53" y="92" fontSize="8" textAnchor="middle" fill="#A1A7B3">Modo A</text>
        <circle cx="144" cy="49" r="20" fill="none" stroke="#14B8A6" strokeWidth="4" />
        <circle cx="144" cy="49" r="16" fill="#6D28D9" />
        <text x="144" y="92" fontSize="8" textAnchor="middle" fill="#A1A7B3">Modo B (Alfa)</text>
      </svg>
    );
  }

  if (topicId === 'audio-dsp') {
    const heights = [0.4, 0.7, 0.5, 0.85, 0.6];
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
        {heights.map((h, i) => {
          const val = 18 + Math.sin(wave * Math.PI * 2 + i * 1.1) * 14 + h * 26;
          return (
            <g key={i}>
              <rect x={34 + i * 30} y={80 - val} width="14" height={val} rx="4" fill="#10B981" />
              <text x={41 + i * 30} y="92" fontSize="7" textAnchor="middle" fill="#A1A7B3">
                {['60', '230', '910', '3.6k', '12k'][i]}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  if (topicId === 'transitions') {
    const x = -60 + wave * 120;
    return (
      <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)] overflow-hidden">
        <rect x="28" y="18" width="144" height="64" rx="6" fill="#1E293B" />
        <rect x={28 + Math.max(0, x)} y="18" width={Math.max(0, 144 - Math.max(0, x))} height="64" rx="6" fill="#6D28D9" />
        <rect x="28" y="18" width={Math.max(0, Math.min(144, wave * 144))} height="64" rx="6" fill="#0EA5E9" opacity="0.85" />
      </svg>
    );
  }

  // timeline-adapt
  const tlH = 26 + wave * 34;
  return (
    <svg viewBox="0 0 200 100" className="w-full h-32 rounded-md bg-[var(--bc-bg-stage)] border border-[var(--bc-border)]">
      <rect x="16" y="10" width="168" height={80 - tlH - 6} rx="4" fill="#1E293B" />
      <rect x="16" y={90 - tlH} width="168" height={tlH} rx="4" fill="#312E81" stroke="#818CF8" strokeWidth="1" />
      <line x1="72" y1={90 - tlH - 3} x2="128" y2={90 - tlH - 3} stroke="#ECEDF0" strokeWidth="2" strokeLinecap="round" />
      <rect x="24" y={96 - tlH} width="64" height="8" rx="2" fill="#3B82F6" />
      <rect x="94" y={96 - tlH} width="54" height="8" rx="2" fill="#10B981" />
    </svg>
  );
}

export function InteractiveHelpDrawer() {
  const activeHelpTopicId = useEditorStore((s) => s.activeHelpTopicId);
  const closeHelpTopic = useEditorStore((s) => s.closeHelpTopic);

  if (!activeHelpTopicId) return null;
  const topic = HELP_TOPICS[activeHelpTopicId];

  return (
    <div
      role="dialog"
      aria-label={`Ayuda: ${topic.title}`}
      className="fixed bottom-6 right-6 z-[120] w-[360px] max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] shadow-2xl text-[var(--bc-text-primary)] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
        <div className="flex items-center gap-2 min-w-0">
          <HelpCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--bc-accent)' }} />
          <h3 className="font-display text-[13.5px] font-semibold truncate">{topic.title}</h3>
        </div>
        <button
          type="button"
          onClick={closeHelpTopic}
          aria-label="Cerrar ayuda"
          className="h-6 w-6 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-muted)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
        <p className="text-[12px] leading-relaxed text-[var(--bc-text-secondary)]">{topic.summary}</p>

        <div className="space-y-1.5">
          <InteractiveDemo topicId={topic.id} />
          <p className="text-[11px] text-[var(--bc-text-muted)]">{topic.demoCaption}</p>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[var(--bc-border-subtle)]">
          <p className="text-[11.5px] font-semibold">Controles principales</p>
          <div className="space-y-1.5">
            {topic.controls.map((c) => (
              <div key={c.label} className="text-[11px] leading-snug">
                <span className="font-semibold text-[var(--bc-text-primary)]">{c.label}: </span>
                <span className="text-[var(--bc-text-secondary)]">{c.description}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1 pt-2 border-t border-[var(--bc-border-subtle)]">
          <p className="text-[11.5px] font-semibold">Cómo usarlo paso a paso</p>
          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[var(--bc-text-secondary)] leading-snug">
            {topic.steps.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
