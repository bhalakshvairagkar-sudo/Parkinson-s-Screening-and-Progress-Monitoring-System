import { createContext, useContext } from 'react';
import { AppTranslations, LanguageCode, TRANSLATIONS } from './translations';

export interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: AppTranslations;
}

export const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  t: TRANSLATIONS.en,
});

export function useTranslation(): LanguageContextValue {
  return useContext(LanguageContext);
}
