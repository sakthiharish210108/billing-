'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { applyThemeCssVars, DEFAULT_THEME } from '@/lib/theme';

const STORAGE_KEY = 'glory_bibbls_domain_theme_v1';

const ThemeContext = createContext({
  theme: DEFAULT_THEME,
  previewTheme: () => {},
  saveTheme: async () => ({ ok: false }),
  reloadTheme: async () => {},
});

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);

  const applyAndCache = useCallback((nextTheme, { persistLocal = true } = {}) => {
    setTheme(nextTheme);
    applyThemeCssVars(nextTheme);
    if (persistLocal && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTheme));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const reloadTheme = useCallback(async () => {
    try {
      const res = await fetch('/api/theme', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json.theme) {
        applyAndCache(json.theme);
      }
    } catch {
      // Keep default/cached theme
    }
  }, [applyAndCache]);

  useEffect(() => {
    // Hydrate cached theme immediately to avoid flash, then sync from MongoDB
    if (typeof window !== 'undefined') {
      try {
        const cached = window.localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          applyAndCache(parsed, { persistLocal: false });
        } else {
          applyThemeCssVars(DEFAULT_THEME);
        }
      } catch {
        applyThemeCssVars(DEFAULT_THEME);
      }
    }
    reloadTheme();
  }, [applyAndCache, reloadTheme]);

  const previewTheme = useCallback((candidate) => {
    setTheme(candidate);
    applyThemeCssVars(candidate);
  }, []);

  const saveTheme = useCallback(
    async (nextTheme) => {
      const res = await fetch('/api/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextTheme),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || 'Failed to save theme.' };
      }
      applyAndCache(json.theme);
      return { ok: true, theme: json.theme, message: json.message };
    },
    [applyAndCache]
  );

  return (
    <ThemeContext.Provider
      value={{ theme, previewTheme, saveTheme, reloadTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useDomainTheme() {
  return useContext(ThemeContext);
}
