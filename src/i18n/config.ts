import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import es from './locales/es.json';

const savedLanguage = window.localStorage.getItem('ocelwave-language');

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: savedLanguage === 'en' ? 'en' : 'es',
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
}).then(() => {
  document.documentElement.lang = i18n.language;
  document.title = i18n.t('documentTitle');
});

export default i18n;
