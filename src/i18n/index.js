// Langues de l'application : français par défaut, dioula et baoulé (traductions à valider).
// t('clé', { param }) lit la langue courante ; une clé absente retombe sur le français.
// Changer de langue est rare : l'app racine remonte la navigation (key={lang}) pour tout réafficher.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import fr from './fr';
import dyu from './dyu';
import bci from './bci';

export const LANGUAGES = [
  { code: 'fr', name: 'Français', native: 'Français', short: 'FR' },
  { code: 'dyu', name: 'Dioula', native: 'Julakan', short: 'DY', pending: dyu.status === 'a_valider' },
  { code: 'bci', name: 'Baoulé', native: 'Wawle', short: 'BA', pending: bci.status === 'a_valider' },
];

const DICTS = { fr, dyu: dyu.strings, bci: bci.strings };
const STORAGE_KEY = 'app_language';
const VOICE_KEY = 'app_voice';

let current = 'fr';
let voice = true;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(current));

const fill = (text, params) => (params
  ? text.replace(/\{(\w+)\}/g, (m, name) => (params[name] !== undefined ? String(params[name]) : m))
  : text);

/** Texte dans une langue donnée (reçu dans la langue du client, lecture vocale en français…). */
export const tIn = (lang, key, params) => fill(DICTS[lang]?.[key] ?? fr[key] ?? key, params);
export const t = (key, params) => tIn(current, key, params);

export const getLanguage = () => current;
export const isPending = (code) => Boolean(LANGUAGES.find((l) => l.code === code)?.pending);

export const loadLanguage = async () => {
  try {
    const [[, lang], [, v]] = await AsyncStorage.multiGet([STORAGE_KEY, VOICE_KEY]);
    if (DICTS[lang]) current = lang;
    if (v !== null) voice = v === '1';
  } catch { /* français par défaut */ }
  return current;
};

export const setLanguage = async (lang) => {
  if (!DICTS[lang] || lang === current) return;
  current = lang;
  notify();
  await AsyncStorage.setItem(STORAGE_KEY, lang).catch(() => {});
};

export const voiceEnabled = () => voice;
export const setVoiceEnabled = async (on) => {
  voice = on;
  notify();
  await AsyncStorage.setItem(VOICE_KEY, on ? '1' : '0').catch(() => {});
};

/** Langue courante, qui provoque un nouveau rendu quand elle change. */
export const useLanguage = () => {
  const [lang, setLang] = useState(current);
  useEffect(() => {
    const fn = (l) => setLang(l);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  return lang;
};

/** Réglage « lecture vocale » courant, avec nouveau rendu quand il change. */
export const useVoice = () => {
  const [on, setOn] = useState(voice);
  useEffect(() => {
    const fn = () => setOn(voice);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  return on;
};
