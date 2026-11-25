import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Subject } from '../types';

export type Theme = 'dark' | 'light';

export interface SubjectThemeToken {
  subject: Subject;
  name: string;
  accent: string;
  accentRgb: string;
  darkAccent: string;
  darkAccentRgb: string;
  bg: string;
  border: string;
  darkBg: string;
  darkBorder: string;
}

export const SUBJECT_THEME_TOKENS: Record<Subject, SubjectThemeToken> = {
  chemistry: {
    subject: 'chemistry',
    name: 'Chemistry',
    accent: '#C2410C',
    accentRgb: '194, 65, 12',
    darkAccent: '#FB923C',
    darkAccentRgb: '251, 146, 60',
    bg: '#FFF7ED',
    border: '#FED7AA',
    darkBg: 'rgba(249, 115, 22, 0.16)',
    darkBorder: 'rgba(251, 146, 60, 0.35)',
  },
  physics: {
    subject: 'physics',
    name: 'Physics',
    accent: '#1D4ED8',
    accentRgb: '29, 78, 216',
    darkAccent: '#60A5FA',
    darkAccentRgb: '96, 165, 250',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    darkBg: 'rgba(59, 130, 246, 0.16)',
    darkBorder: 'rgba(96, 165, 250, 0.35)',
  },
  mathematics: {
    subject: 'mathematics',
    name: 'Mathematics',
    accent: '#7E22CE',
    accentRgb: '126, 34, 206',
    darkAccent: '#C084FC',
    darkAccentRgb: '192, 132, 252',
    bg: '#FAF5FF',
    border: '#E9D5FF',
    darkBg: 'rgba(168, 85, 247, 0.16)',
    darkBorder: 'rgba(192, 132, 252, 0.35)',
  },
};

export function applySubjectThemeVariables(
  subject: Subject,
  themeMode: Theme = 'light'
): SubjectThemeToken {
  const token = SUBJECT_THEME_TOKENS[subject] || SUBJECT_THEME_TOKENS.chemistry;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const isDark = themeMode === 'dark' || root.classList.contains('dark');
    root.style.setProperty('--subject-accent', isDark ? token.darkAccent : token.accent);
    root.style.setProperty('--subject-accent-rgb', isDark ? token.darkAccentRgb : token.accentRgb);
    root.style.setProperty('--subject-glow-rgb', isDark ? token.darkAccentRgb : token.accentRgb);
    root.style.setProperty('--subject-bg', isDark ? token.darkBg : token.bg);
    root.style.setProperty('--subject-border', isDark ? token.darkBorder : token.border);
    root.setAttribute('data-subject', token.subject);
  }
  return token;
}

const DARK_PAPER_STORAGE_KEY = 'ial_dark_paper';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  darkPaper: boolean;
  setDarkPaper: (enabled: boolean) => void;
  toggleDarkPaper: () => void;
  isDarkPaperActive: boolean;
  activeSubject: Subject;
  subjectTheme: SubjectThemeToken;
  setSubjectTheme: (subject: Subject) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'dark') {
        return 'dark';
      }
    } catch {
      // ignore
    }
    return 'light';
  });

  const [darkPaper, setDarkPaperState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_PAPER_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activeSubject, setActiveSubjectState] = useState<Subject>(() => {
    try {
      const saved = localStorage.getItem('edexcel_active_subject');
      if (saved === 'chemistry' || saved === 'physics' || saved === 'mathematics') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'chemistry';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      root.setAttribute('data-theme', 'light');
    }
    applySubjectThemeVariables(activeSubject, theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // ignore
    }
  }, [theme, activeSubject]);

  useEffect(() => {
    try {
      localStorage.setItem(DARK_PAPER_STORAGE_KEY, darkPaper ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [darkPaper]);

  useEffect(() => {
    applySubjectThemeVariables(activeSubject, theme);
    try {
      localStorage.setItem('edexcel_active_subject', activeSubject);
    } catch {
      // ignore
    }
  }, [activeSubject, theme]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
  }, []);

  const setDarkPaper = useCallback((enabled: boolean) => {
    setDarkPaperState(enabled);
  }, []);

  const toggleDarkPaper = useCallback(() => {
    setDarkPaperState((prev) => !prev);
  }, []);

  const setSubjectTheme = useCallback(
    (subject: Subject) => {
      setActiveSubjectState(subject);
      applySubjectThemeVariables(subject, theme);
    },
    [theme]
  );

  const subjectTheme = SUBJECT_THEME_TOKENS[activeSubject] || SUBJECT_THEME_TOKENS.chemistry;
  const isDarkPaperActive = theme === 'dark' && darkPaper;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        darkPaper,
        setDarkPaper,
        toggleDarkPaper,
        isDarkPaperActive,
        activeSubject,
        subjectTheme,
        setSubjectTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
