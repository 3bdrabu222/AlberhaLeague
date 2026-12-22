'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import playersData from '@/data/players.json';
import { Player } from '@/types';

type Language = 'ar' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  /** Inline bilingual text: tx(arabic, english) */
  tx: (ar: string, en: string) => string;
  translatePlayerName: (name: string) => string;
  translateTeamName: (teamName: string) => string;
  translateChipName: (chipName: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};

const NAMES_AR = Object.fromEntries((playersData.players as Player[]).map((p) => [p.name, p.nameAr || p.name]));
const TEAMS_AR: Record<string, string> = { 'The dark passenger': 'ذا دارك باسنجر' };
const CHIPS_AR: Record<string, string> = {
  Wildcard: 'وايلد كارد',
  'Bench Boost': 'بنش بوست',
  'Free Hit': 'فري هت',
  'Triple Captain': 'تريبل كابتن',
};

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>('ar');

  useEffect(() => {
    const saved = localStorage.getItem('language');
    if (saved === 'ar' || saved === 'en') setLanguageState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  };

  const tx = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const pick = (map: Record<string, string>) => (text: string) => (language === 'ar' ? map[text] || text : text);

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, tx, translatePlayerName: pick(NAMES_AR), translateTeamName: pick(TEAMS_AR), translateChipName: pick(CHIPS_AR) }}
    >
      {children}
    </LanguageContext.Provider>
  );
};
