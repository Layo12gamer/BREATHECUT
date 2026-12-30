import type { ProjectBackgroundConfig, ProjectSettings } from '../../types/project';

export interface ProjectBackgroundPreset {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly config: ProjectBackgroundConfig;
}

export const PROJECT_BACKGROUND_PRESETS: ReadonlyArray<ProjectBackgroundPreset> = [
  {
    id: 'obsidian-black',
    name: 'Negro Estudio',
    subtitle: 'Fondo neutro profesional',
    config: {
      presetId: 'obsidian-black',
      kind: 'solid',
      primaryColor: '#07080B',
      secondaryColor: '#12151E',
      angleDeg: 135,
      vignette: 0,
    },
  },
  {
    id: 'graphite-radial',
    name: 'Grafito Spotlight',
    subtitle: 'Halo central suave',
    config: {
      presetId: 'graphite-radial',
      kind: 'radial',
      primaryColor: '#242C3D',
      secondaryColor: '#090B10',
      angleDeg: 135,
      vignette: 0.25,
    },
  },
  {
    id: 'indigo-cinema',
    name: 'Azul Noche',
    subtitle: 'Degradado editorial frío',
    config: {
      presetId: 'indigo-cinema',
      kind: 'linear',
      primaryColor: '#0C1631',
      secondaryColor: '#1D3568',
      angleDeg: 135,
      vignette: 0.22,
    },
  },
  {
    id: 'teal-studio',
    name: 'Esmeralda Oscuro',
    subtitle: 'Atmósfera profunda',
    config: {
      presetId: 'teal-studio',
      kind: 'radial',
      primaryColor: '#11423C',
      secondaryColor: '#061314',
      angleDeg: 145,
      vignette: 0.24,
    },
  },
  {
    id: 'sunset-warm',
    name: 'Atardecer Cálido',
    subtitle: 'Contraste cinematográfico',
    config: {
      presetId: 'sunset-warm',
      kind: 'linear',
      primaryColor: '#2B111E',
      secondaryColor: '#8F2D14',
      angleDeg: 140,
      vignette: 0.2,
    },
  },
  {
    id: 'warm-editorial',
    name: 'Crema Editorial',
    subtitle: 'Luz cálida para gráficos',
    config: {
      presetId: 'warm-editorial',
      kind: 'linear',
      primaryColor: '#F7F1E5',
      secondaryColor: '#E6DAC3',
      angleDeg: 145,
      vignette: 0.06,
    },
  },
  {
    id: 'arctic-sky',
    name: 'Luz Ártica',
    subtitle: 'Fondo claro luminoso',
    config: {
      presetId: 'arctic-sky',
      kind: 'linear',
      primaryColor: '#EFF6FF',
      secondaryColor: '#CBD5E1',
      angleDeg: 155,
      vignette: 0,
    },
  },
  {
    id: 'pure-paper',
    name: 'Blanco Papel',
    subtitle: 'Blanco puro sin textura',
    config: {
      presetId: 'pure-paper',
      kind: 'solid',
      primaryColor: '#FFFFFF',
      secondaryColor: '#F1F5F9',
      angleDeg: 135,
      vignette: 0,
    },
  },
  {
    id: 'lime-pop',
    name: 'Verde Ácido Minimal',
    subtitle: 'Verde intenso de alto contraste',
    config: {
      presetId: 'lime-pop',
      kind: 'solid',
      primaryColor: '#8ACE00',
      secondaryColor: '#6EB000',
      angleDeg: 135,
      vignette: 0,
      pattern: 'none',
    },
  },
  {
    id: 'transparent',
    name: 'Transparente',
    subtitle: 'Lienzo con canal alfa',
    config: {
      presetId: 'transparent',
      kind: 'transparent',
      primaryColor: '#000000',
      secondaryColor: '#1E293B',
      angleDeg: 135,
      vignette: 0,
      pattern: 'none',
    },
  },
];

export const DEFAULT_PROJECT_BACKGROUND: ProjectBackgroundConfig =
  PROJECT_BACKGROUND_PRESETS[0].config;

export function resolveProjectBackground(
  settings: Pick<ProjectSettings, 'backgroundColor' | 'background'>
): ProjectBackgroundConfig {
  if (settings.background) {
    return {
      presetId: settings.background.presetId,
      kind: settings.background.kind,
      primaryColor: settings.background.primaryColor || settings.backgroundColor || '#07080B',
      secondaryColor: settings.background.secondaryColor || '#182235',
      angleDeg: Number.isFinite(settings.background.angleDeg) ? settings.background.angleDeg : 135,
      vignette: Number.isFinite(settings.background.vignette) ? settings.background.vignette : 0,
      pattern: settings.background.pattern ?? 'none',
    };
  }

  return {
    kind: 'solid',
    primaryColor: settings.backgroundColor || '#000000',
    secondaryColor: '#182235',
    angleDeg: 135,
    vignette: 0,
    pattern: 'none',
  };
}

export const CHECKERBOARD_CSS =
  'repeating-conic-gradient(#1B202C 0% 25%, #11151E 0% 50%) 50% / 18px 18px';

export function projectBackgroundToCss(bg: ProjectBackgroundConfig): string {
  if (bg.kind === 'transparent') {
    return CHECKERBOARD_CSS;
  }
  if (bg.kind === 'linear') {
    return `linear-gradient(${bg.angleDeg}deg, ${bg.primaryColor} 0%, ${bg.secondaryColor} 100%)`;
  }
  if (bg.kind === 'radial') {
    return `radial-gradient(circle at 50% 48%, ${bg.primaryColor} 0%, ${bg.secondaryColor} 88%)`;
  }
  return bg.primaryColor || '#07080B';
}

export function describeProjectBackground(bg: ProjectBackgroundConfig): string {
  if (bg.kind === 'transparent') return 'Transparente (Alfa)';
  const preset = bg.presetId
    ? PROJECT_BACKGROUND_PRESETS.find((p) => p.id === bg.presetId)
    : undefined;
  if (preset) return preset.name;
  if (bg.kind === 'linear') return `Degradado ${Math.round(bg.angleDeg)}°`;
  if (bg.kind === 'radial') return 'Halo radial';
  return bg.primaryColor.toUpperCase();
}

export function drawBackgroundFillRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  bg: ProjectBackgroundConfig,
  patternOverride?: ProjectBackgroundConfig['pattern']
): void {
  if (bg.kind === 'transparent') {
    return;
  }

  if (bg.kind === 'linear') {
    const rad = ((bg.angleDeg - 90) * Math.PI) / 180;
    const cx = x + width / 2;
    const cy = y + height / 2;
    const halfLen = (Math.abs(width * Math.cos(rad)) + Math.abs(height * Math.sin(rad))) / 2;
    const x0 = cx - Math.cos(rad) * halfLen;
    const y0 = cy - Math.sin(rad) * halfLen;
    const x1 = cx + Math.cos(rad) * halfLen;
    const y1 = cy + Math.sin(rad) * halfLen;
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, bg.primaryColor || '#07080B');
    grad.addColorStop(1, bg.secondaryColor || '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, width, height);
  } else if (bg.kind === 'radial') {
    const r = Math.hypot(width, height) * 0.56;
    const grad = ctx.createRadialGradient(
      x + width * 0.5,
      y + height * 0.48,
      r * 0.05,
      x + width * 0.5,
      y + height * 0.5,
      r
    );
    grad.addColorStop(0, bg.primaryColor || '#1E293B');
    grad.addColorStop(1, bg.secondaryColor || '#07080B');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, width, height);
  } else {
    ctx.fillStyle = bg.primaryColor || '#000000';
    ctx.fillRect(x, y, width, height);
  }

  const pattern = patternOverride ?? bg.pattern ?? 'none';
  if (pattern !== 'none') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    if (pattern === 'grid') {
      const step = Math.max(28, Math.round(Math.min(width, height) / 18));
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      for (let gx = x; gx <= x + width; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + height);
        ctx.stroke();
      }
      for (let gy = y; gy <= y + height; gy += step) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + width, gy);
        ctx.stroke();
      }
    } else if (pattern === 'dots') {
      const step = Math.max(26, Math.round(Math.min(width, height) / 20));
      ctx.fillStyle = 'rgba(255,255,255,0.11)';
      for (let gy = y + step * 0.5; gy < y + height; gy += step) {
        for (let gx = x + step * 0.5; gx < x + width; gx += step) {
          ctx.beginPath();
          ctx.arc(gx, gy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pattern === 'stripes') {
      const step = 36;
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 10;
      for (let sx = x - height; sx < x + width + height; sx += step) {
        ctx.beginPath();
        ctx.moveTo(sx, y + height);
        ctx.lineTo(sx + height, y);
        ctx.stroke();
      }
    } else if (pattern === 'noise') {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      const count = 420;
      for (let i = 0; i < count; i++) {
        const px = x + (((i * 9301 + 49297) % 233280) / 233280) * width;
        const py = y + (((i * 4519 + 21911) % 233280) / 233280) * height;
        ctx.fillRect(px, py, 2.5, 2.5);
      }
    }
    ctx.restore();
  }

  const vig = Math.max(0, Math.min(0.85, bg.vignette ?? 0));
  if (vig > 0.01) {
    const maxR = Math.hypot(width, height) * 0.58;
    const vGrad = ctx.createRadialGradient(
      x + width * 0.5,
      y + height * 0.5,
      maxR * 0.32,
      x + width * 0.5,
      y + height * 0.5,
      maxR
    );
    vGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vGrad.addColorStop(1, `rgba(0,0,0,${vig.toFixed(3)})`);
    ctx.fillStyle = vGrad;
    ctx.fillRect(x, y, width, height);
  }
}

export function renderProjectBackgroundToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bg: ProjectBackgroundConfig
): void {
  ctx.save();
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (bg.kind === 'transparent') {
    ctx.clearRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  drawBackgroundFillRect(ctx, 0, 0, width, height, bg);
  ctx.restore();
}
