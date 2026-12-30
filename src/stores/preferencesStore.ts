import { create } from 'zustand';
import {
  DEFAULT_PREFERENCES,
  THEME_DEFAULTS,
  type AccentId,
  type BreatheCutPreferences,
  type ThemeId,
} from '../types/preferences';

const PREFS_STORAGE_KEY = 'breathecut:preferences:v2';

const ACCENT_HEX: Record<AccentId, { primary: string; secondary: string }> = {
  blue: { primary: '#2563EB', secondary: '#38BDF8' },
  teal: { primary: '#059669', secondary: '#34D399' },
  indigo: { primary: '#4F46E5', secondary: '#6366F1' },
  amber: { primary: '#EAB308', secondary: '#FACC15' },
  rose: { primary: '#E11D48', secondary: '#F97316' },
};

const THEME_BASE_COLORS: Record<
  ThemeId,
  {
    isLight: boolean;
    stage: string;
    base: string;
    rail: string;
    panel: string;
    elevated: string;
    hover: string;
    input: string;
    laneA: string;
    laneB: string;
    border: string;
    borderStrong: string;
    borderSubtle: string;
    innerHighlight: string;
  }
> = {
  obsidian: {
    isLight: false,
    stage: '#07080B',
    base: '#0B0D12',
    rail: '#0D1017',
    panel: '#12151E',
    elevated: '#181C28',
    hover: '#212737',
    input: '#0B0E14',
    laneA: '#10131B',
    laneB: '#0B0D13',
    border: 'rgba(226, 232, 240, 0.11)',
    borderStrong: 'rgba(226, 232, 240, 0.22)',
    borderSubtle: 'rgba(226, 232, 240, 0.065)',
    innerHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.045)',
  },
  slate: {
    isLight: false,
    stage: '#090D14',
    base: '#0E131B',
    rail: '#0C1119',
    panel: '#131924',
    elevated: '#1A2231',
    hover: '#232E42',
    input: '#0C1119',
    laneA: '#121823',
    laneB: '#0E131B',
    border: 'rgba(203, 213, 225, 0.12)',
    borderStrong: 'rgba(203, 213, 225, 0.24)',
    borderSubtle: 'rgba(203, 213, 225, 0.07)',
    innerHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.05)',
  },
  midnight: {
    isLight: false,
    stage: '#030406',
    base: '#06070A',
    rail: '#080A0E',
    panel: '#0D1016',
    elevated: '#141821',
    hover: '#1D2330',
    input: '#06080C',
    laneA: '#0B0E14',
    laneB: '#06080B',
    border: 'rgba(226, 232, 240, 0.11)',
    borderStrong: 'rgba(226, 232, 240, 0.22)',
    borderSubtle: 'rgba(226, 232, 240, 0.06)',
    innerHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
  },
  forest: {
    isLight: false,
    stage: '#050C09',
    base: '#08130F',
    rail: '#0A1712',
    panel: '#0F2019',
    elevated: '#152B22',
    hover: '#1D392E',
    input: '#08140F',
    laneA: '#0D1C16',
    laneB: '#08120E',
    border: 'rgba(167, 243, 208, 0.13)',
    borderStrong: 'rgba(167, 243, 208, 0.25)',
    borderSubtle: 'rgba(167, 243, 208, 0.07)',
    innerHighlight: 'inset 0 1px 0 rgba(167, 243, 208, 0.05)',
  },
  light: {
    isLight: true,
    stage: '#E7ECF4',
    base: '#F4F6FA',
    rail: '#EFF3F9',
    panel: '#FFFFFF',
    elevated: '#F3F6FB',
    hover: '#E8EEF7',
    input: '#FFFFFF',
    laneA: '#F7F9FC',
    laneB: '#EEF2F7',
    border: 'rgba(15, 23, 42, 0.12)',
    borderStrong: 'rgba(15, 23, 42, 0.22)',
    borderSubtle: 'rgba(15, 23, 42, 0.07)',
    innerHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.9)',
  },
  paper: {
    isLight: true,
    stage: '#EDE6D8',
    base: '#F6F1E7',
    rail: '#EFE8D9',
    panel: '#FCF9F2',
    elevated: '#F4EDE0',
    hover: '#E7DEC9',
    input: '#FFFFFF',
    laneA: '#F7F2E8',
    laneB: '#EFE8D9',
    border: 'rgba(68, 52, 29, 0.14)',
    borderStrong: 'rgba(68, 52, 29, 0.25)',
    borderSubtle: 'rgba(68, 52, 29, 0.08)',
    innerHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.85)',
  },
};

export function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [37, 99, 235];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [37, 99, 235];
  return [r, g, b];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function mixHexToHex(aHex: string, bHex: string, weightB: number): string {
  const w = Math.max(0, Math.min(1, weightB));
  const [ar, ag, ab] = parseHex(aHex);
  const [br, bg, bb] = parseHex(bHex);
  const r = Math.round(ar * (1 - w) + br * w);
  const g = Math.round(ag * (1 - w) + bg * w);
  const b = Math.round(ab * (1 - w) + bb * w);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function contrastTextForHex(hex: string): string {
  const [r, g, b] = parseHex(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#0B101A' : '#FFFFFF';
}

function readableAccentText(primary: string, secondary: string, isLight: boolean): string {
  const [r, g, b] = parseHex(primary);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (isLight) {
    // Ensure bright accents (e.g., yellow/cyan) remain sharp and legible on light panels
    if (lum > 0.52) return mixHexToHex(primary, '#111827', 0.48);
    return primary;
  }
  // Ensure dark accents (e.g., pure black / dark graphite) stay readable on dark panels
  if (lum < 0.22) return '#CBD5E1';
  return secondary || primary;
}

function loadPreferences(): BreatheCutPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<BreatheCutPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function savePreferences(prefs: BreatheCutPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyPreferencesToDom(prefs: BreatheCutPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const baseTheme = THEME_BASE_COLORS[prefs.theme] ?? THEME_BASE_COLORS.obsidian;
  const isLightLike = baseTheme.isLight;

  root.setAttribute('data-theme', prefs.theme);
  root.setAttribute('data-accent', prefs.accent);
  root.setAttribute('data-compact', String(prefs.compactUi));
  root.setAttribute('data-corner-style', prefs.cornerStyle);
  root.setAttribute('data-accent-style', prefs.accentStyle);

  if (isLightLike) root.classList.remove('dark');
  else root.classList.add('dark');

  const pair = ACCENT_HEX[prefs.accent] ?? ACCENT_HEX.blue;
  const primary = prefs.accentCustomPrimary || pair.primary;
  const secondary = prefs.accentCustomSecondary || pair.secondary;
  const intensity = Math.max(0, Math.min(1, (prefs.ambientIntensity ?? 50) / 100));

  const glowSource =
    prefs.ambientPreset === 'follow-accent'
      ? primary
      : prefs.ambientGlowColor || THEME_DEFAULTS[prefs.theme].ambientGlowColor;
  const baseSource = isLightLike
    ? prefs.ambientBaseColor && prefs.ambientBaseColor.startsWith('#F')
      ? prefs.ambientBaseColor
      : baseTheme.base
    : prefs.ambientBaseColor || baseTheme.base;

  // Clean atmospheric backdrop gradient (keeps panels/cards crisp and true to the Base Theme!)
  const ambientBg =
    intensity <= 0.01
      ? 'none'
      : isLightLike
        ? `radial-gradient(ellipse 75% 58% at 88% 4%, ${hexToRgba(glowSource, intensity * 0.65)} 0%, transparent 68%), radial-gradient(ellipse 60% 48% at 8% 96%, ${hexToRgba(primary, intensity * 0.14)} 0%, transparent 64%), linear-gradient(160deg, ${baseSource} 0%, ${baseTheme.base} 100%)`
        : `radial-gradient(ellipse 76% 60% at 86% 4%, ${hexToRgba(glowSource, 0.25 + intensity * 0.65)} 0%, transparent 70%), radial-gradient(ellipse 62% 50% at 10% 94%, ${hexToRgba(glowSource, intensity * 0.35)} 0%, transparent 68%), linear-gradient(165deg, ${mixHexToHex(baseSource, glowSource, intensity * 0.18)} 0%, ${baseSource} 58%, ${baseTheme.stage} 100%)`;

  const accentFill =
    prefs.accentStyle === 'gradient'
      ? `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`
      : primary;

  // Independent button color styling
  const btnPrimary =
    prefs.buttonColorMode === 'custom' ? prefs.buttonCustomPrimary || primary : primary;
  const btnSecondary =
    prefs.buttonColorMode === 'custom' ? prefs.buttonCustomSecondary || secondary : secondary;
  const btnFillStyle =
    prefs.buttonColorMode === 'custom' ? prefs.buttonFillStyle : prefs.accentStyle;
  const buttonFill =
    btnFillStyle === 'gradient'
      ? `linear-gradient(135deg, ${btnPrimary} 0%, ${btnSecondary} 100%)`
      : btnPrimary;

  root.style.setProperty('--bc-accent', primary);
  root.style.setProperty('--bc-accent-secondary', secondary);
  root.style.setProperty('--bc-accent-text', readableAccentText(primary, secondary, isLightLike));
  root.style.setProperty('--bc-accent-hover', secondary);
  root.style.setProperty('--bc-accent-fill', accentFill);
  root.style.setProperty('--bc-accent-contrast', contrastTextForHex(primary));
  root.style.setProperty('--bc-accent-soft', hexToRgba(primary, isLightLike ? 0.12 : 0.14));
  root.style.setProperty('--bc-accent-border', hexToRgba(primary, isLightLike ? 0.45 : 0.52));

  root.style.setProperty('--bc-button-primary', btnPrimary);
  root.style.setProperty('--bc-button-secondary', btnSecondary);
  root.style.setProperty('--bc-button-fill', buttonFill);
  root.style.setProperty('--bc-button-contrast', contrastTextForHex(btnPrimary));

  root.style.setProperty('--bc-ambient-intensity', String(intensity));
  root.style.setProperty('--bc-ambient-base', baseSource);
  root.style.setProperty('--bc-ambient-glow', glowSource);
  root.style.setProperty('--bc-ambient-bg', ambientBg);

  root.style.setProperty('--bc-bg-base', baseTheme.base);
  root.style.setProperty('--bc-bg-stage', baseTheme.stage);
  root.style.setProperty('--bc-bg-rail', baseTheme.rail);
  root.style.setProperty('--bc-bg-panel', baseTheme.panel);
  root.style.setProperty('--bc-bg-elevated', baseTheme.elevated);
  root.style.setProperty('--bc-bg-hover', baseTheme.hover);
  root.style.setProperty('--bc-bg-input', baseTheme.input);
  root.style.setProperty('--bc-track-lane-a', baseTheme.laneA);
  root.style.setProperty('--bc-track-lane-b', baseTheme.laneB);

  root.style.setProperty('--bc-border', baseTheme.border);
  root.style.setProperty('--bc-border-strong', baseTheme.borderStrong);
  root.style.setProperty('--bc-border-subtle', baseTheme.borderSubtle);
  root.style.setProperty('--bc-inner-highlight', baseTheme.innerHighlight);

  if (prefs.cornerStyle === 'editorial') {
    root.style.setProperty('--bc-radius-panel', '10px');
    root.style.setProperty('--bc-radius-card', '8px');
    root.style.setProperty('--bc-radius-btn', '6px');
  } else {
    root.style.setProperty('--bc-radius-panel', '18px');
    root.style.setProperty('--bc-radius-card', '14px');
    root.style.setProperty('--bc-radius-btn', '10px');
  }
}

interface PreferencesStoreState {
  preferences: BreatheCutPreferences;
  updatePreferences: (patch: Partial<BreatheCutPreferences>) => void;
  setTheme: (theme: ThemeId) => void;
  applyThemeDefault: (theme: ThemeId) => void;
  setAccent: (accent: AccentId) => void;
  resetPreferences: () => void;
}

const initialPrefs = loadPreferences();
applyPreferencesToDom(initialPrefs);

export const usePreferencesStore = create<PreferencesStoreState>((set, get) => ({
  preferences: initialPrefs,

  updatePreferences: (patch) => {
    const next = { ...get().preferences, ...patch };
    applyPreferencesToDom(next);
    savePreferences(next);
    set({ preferences: next });
  },

  setTheme: (theme) => {
    const curr = get().preferences;
    const prevIsLight = curr.theme === 'light' || curr.theme === 'paper';
    const nextIsLight = theme === 'light' || theme === 'paper';
    const defaults = THEME_DEFAULTS[theme];
    const prevDefaults = THEME_DEFAULTS[curr.theme];

    // Switch ambient backdrop cleanly when crossing light/dark polarity or when still on previous theme's default ambient
    const crossingPolarity = prevIsLight !== nextIsLight;
    const isUsingDefaultAmbient =
      curr.ambientPreset === prevDefaults.ambientPreset &&
      curr.ambientBaseColor.toLowerCase() === prevDefaults.ambientBaseColor.toLowerCase();

    if (crossingPolarity || isUsingDefaultAmbient) {
      get().updatePreferences({
        theme,
        ambientPreset: defaults.ambientPreset,
        ambientIntensity: defaults.ambientIntensity,
        ambientBaseColor: defaults.ambientBaseColor,
        ambientGlowColor: defaults.ambientGlowColor,
      });
      return;
    }

    get().updatePreferences({ theme });
  },

  applyThemeDefault: (theme) => {
    const d = THEME_DEFAULTS[theme];
    get().updatePreferences({
      theme: d.theme,
      accent: d.accent,
      accentStyle: d.accentStyle,
      accentCustomPrimary: d.accentCustomPrimary,
      accentCustomSecondary: d.accentCustomSecondary,
      buttonColorMode: 'follow-accent',
      buttonFillStyle: d.accentStyle,
      buttonCustomPrimary: d.accentCustomPrimary,
      buttonCustomSecondary: d.accentCustomSecondary,
      ambientPreset: d.ambientPreset,
      ambientIntensity: d.ambientIntensity,
      ambientBaseColor: d.ambientBaseColor,
      ambientGlowColor: d.ambientGlowColor,
    });
  },

  setAccent: (accent) => {
    const pair = ACCENT_HEX[accent] ?? ACCENT_HEX.blue;
    get().updatePreferences({
      accent,
      accentCustomPrimary: pair.primary,
      accentCustomSecondary: pair.secondary,
    });
  },

  resetPreferences: () => {
    applyPreferencesToDom(DEFAULT_PREFERENCES);
    savePreferences(DEFAULT_PREFERENCES);
    set({ preferences: DEFAULT_PREFERENCES });
  },
}));
