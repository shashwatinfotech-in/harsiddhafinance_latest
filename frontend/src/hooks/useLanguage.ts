import { useTranslation } from 'react-i18next';
import { useCallback } from 'react';

export function useLanguage() {
  const { i18n } = useTranslation();

  const changeLanguage = useCallback((lng: 'en' | 'gu') => {
    i18n.changeLanguage(lng);
    localStorage.setItem('hf-language', lng);
  }, [i18n]);

  return {
    language: i18n.language as 'en' | 'gu',
    changeLanguage,
    isGujarati: i18n.language === 'gu'
  };
}
