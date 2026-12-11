import React, { useEffect, useState } from 'react';
import { applyLanguage, getInitialLanguage, LanguageCode, TRANSLATIONS } from './translations';
import { LanguageContext } from './useTranslation';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => getInitialLanguage());

  useEffect(() => {
    applyLanguage(language);
  }, [language]);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
    applyLanguage(lang);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent<LanguageCode>('pi-ui-language-changed', { detail: lang }));
    }
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: TRANSLATIONS[language] }}>
      {children}
    </LanguageContext.Provider>
  );
};
