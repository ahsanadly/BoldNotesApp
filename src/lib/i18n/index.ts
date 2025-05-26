// src/i18n/index.ts
import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import * as RNLocalize from 'react-native-localize';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './en.json';
import es from './es.json';
import pt from './pt.json';
import de from './de.json';
import fr from './fr.json';
import ja from './ja.json';
import ko from './ko.json';
import it from './it.json';

export const languages = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
  },
  {
    code: 'ko',
    name: 'Korean',
    nativeName: '한국어',
  },
  {
    code: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
  },
];

const resources = {
  en: {translation: en},
  es: {translation: es},
  pt: {translation: pt},
  de: {translation: de},
  fr: {translation: fr},
  ja: {translation: ja},
  ko: {translation: ko},
  it: {translation: it},
};

const LANGUAGE_DETECTOR = {
  type: 'languageDetector' as const,
  async: true,
  detect: async (callback: (lng: string) => void) => {
    try {
      const savedLanguage = await AsyncStorage.getItem('user-language');
      if (savedLanguage) {
        callback(savedLanguage);
        return;
      }
      const deviceLanguage = RNLocalize.getLocales()[0]?.languageCode || 'en';
      callback(deviceLanguage);
    } catch (error) {
      callback('en');
    }
  },
  init: () => {},
  cacheUserLanguage: async (lng: string) => {
    try {
      await AsyncStorage.setItem('user-language', lng);
    } catch (error) {
      console.error('Error saving language:', error);
    }
  },
};

const fallbackLng = 'en';

i18n
  .use(LANGUAGE_DETECTOR as any)
  .use(initReactI18next)
  .init({
    compatibilityJSON: 'v3' as any,
    resources,
    fallbackLng,
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
