// Text et TextInput de l'application : à utiliser à la place de ceux de react-native.
// - Taille de police : beaucoup de téléphones Android sont réglés en « très grande police » ; on suit ce réglage
//   jusqu'à 1,3 fois pour rester lisible sans que les écrans débordent (boutons coupés, montants sur deux lignes).
// - Android ajoute une marge interne au-dessus et au-dessous du texte (includeFontPadding) : le texte paraît
//   décalé vers le bas dans les boutons, badges et pastilles, et mal aligné avec les icônes. On la retire.
// - Champs Android : pas de soulignement natif, texte d'un champ multiligne calé en haut comme sur iPhone.
import React, { forwardRef } from 'react';
import { Text as RNText, TextInput as RNTextInput } from 'react-native';

export const MAX_FONT_SCALE = 1.3;
const ANDROID_TEXT = { includeFontPadding: false };

export const Text = forwardRef(({ style, ...props }, ref) => (
  <RNText ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} style={[ANDROID_TEXT, style]} />
));
Text.displayName = 'Text';

export const TextInput = forwardRef(({ style, multiline, ...props }, ref) => (
  <RNTextInput ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} underlineColorAndroid="transparent"
    placeholderTextColor="#94A3B8" multiline={multiline}
    style={[ANDROID_TEXT, multiline && { textAlignVertical: 'top' }, style]} {...props} />
));
TextInput.displayName = 'TextInput';
