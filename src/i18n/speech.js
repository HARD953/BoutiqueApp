// Lecture vocale (expo-speech) des montants et messages clés, pour les utilisateurs qui lisent peu.
// Les téléphones n'ont pas de voix dioula ni baoulé : on lit le texte français, quelle que soit la langue
// d'affichage. Plus tard : enregistrements audio par des locuteurs (même clés que les textes).
import * as Speech from 'expo-speech';
import { tIn, voiceEnabled } from './index';

/** 12500.4 → « 12500 » (le moteur vocal lit mieux un nombre sans séparateur). */
export const spokenNumber = (value) => String(Math.round(Number(value || 0)));

export const speakText = (text) => {
  Speech.stop();
  Speech.speak(text, { language: 'fr-FR', rate: 0.92 });
};

/** Lit un message clé (en français), seulement si la lecture vocale est activée dans Compte. */
export const speak = (key, params, { force = false } = {}) => {
  if (!force && !voiceEnabled()) return;
  speakText(tIn('fr', key, params));
};

export const speakAmount = (value) => speak('speak.amount', { amount: spokenNumber(value) }, { force: true });

export const stopSpeaking = () => Speech.stop();
