export interface AndroidEmdBridge {
  isAndroid?: () => boolean;
  getDeviceLocale?: () => string;
  printDocument: (title: string) => void;
  shareTextFile: (fileName: string, content: string, mimeType: string) => void;
  shareBase64File: (fileName: string, base64: string, mimeType: string) => void;
  openFilePicker: () => void;
  hapticTick: () => void;
  setFullscreen?: (enabled: boolean) => void;
}

export function getAndroidBridge(): AndroidEmdBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AndroidEmd?: AndroidEmdBridge };
  return w.AndroidEmd ?? null;
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export interface RecentDocEntry {
  name: string;
  title: string;
  savedAt: string;
  markdown: string;
}

const RECENTS_KEY = 'emd_recent_docs_v1';
const THEME_KEY = 'emd_preferred_theme_v1';
const SCALE_KEY = 'emd_font_scale_v1';
const MAX_RECENTS = 12;

export function loadRecents(): RecentDocEntry[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentDoc(entry: RecentDocEntry): RecentDocEntry[] {
  try {
    const existing = loadRecents().filter((r) => r.name !== entry.name);
    const updated = [entry, ...existing].slice(0, MAX_RECENTS);
    localStorage.setItem(RECENTS_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return loadRecents();
  }
}

export function loadSavedTheme(): string | null {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

export function savePreferredTheme(theme: string): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage quota errors
  }
}

export function loadFontScale(): number {
  try {
    const v = Number(localStorage.getItem(SCALE_KEY));
    return v === 90 || v === 100 || v === 115 ? v : 100;
  } catch {
    return 100;
  }
}

export function saveFontScale(scale: number): void {
  try {
    localStorage.setItem(SCALE_KEY, String(scale));
  } catch {
    // ignore
  }
}
