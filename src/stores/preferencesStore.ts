import { create } from 'zustand';
import {
  DEFAULT_PREFERENCES,
  type AccentId,
  type BreatheCutPreferences,
  type ThemeId,
} from '../types/preferences';

const PREFS_STORAGE_KEY = 'breathecut:preferences:v1';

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
  root.setAttribute('data-theme', prefs.theme);
  root.setAttribute('data-accent', prefs.accent);
  root.setAttribute('data-compact', String(prefs.compactUi));
  if (prefs.theme === 'light') {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }
}

interface PreferencesStoreState {
  preferences: BreatheCutPreferences;
  updatePreferences: (patch: Partial<BreatheCutPreferences>) => void;
  setTheme: (theme: ThemeId) => void;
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

  setTheme: (theme) => get().updatePreferences({ theme }),
  setAccent: (accent) => get().updatePreferences({ accent }),

  resetPreferences: () => {
    applyPreferencesToDom(DEFAULT_PREFERENCES);
    savePreferences(DEFAULT_PREFERENCES);
    set({ preferences: DEFAULT_PREFERENCES });
  },
}));
