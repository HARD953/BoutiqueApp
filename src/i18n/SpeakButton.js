// Bouton « haut-parleur » : lit à voix haute un message clé (montant, total, statut).
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../AppText';
import { Ionicons } from '@expo/vector-icons';

import { t } from './index';
import { speak } from './speech';

export default function SpeakButton({ messageKey, params, label, color = '#0B5FB8', size = 20, style, testID }) {
  return (
    <Pressable onPress={() => speak(messageKey, params, { force: true })} hitSlop={10} testID={testID}
      accessibilityRole="button" accessibilityLabel={t('common.listen')}
      style={({ pressed }) => [s.btn, { borderColor: color }, pressed && { opacity: 0.7 }, style]}>
      <Ionicons name="volume-high" size={size} color={color} />
      {label ? <Text style={[s.txt, { color }]}>{label}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 18, paddingHorizontal: 8,
    paddingVertical: 5, alignSelf: 'flex-start' },
  txt: { fontSize: 13, fontWeight: '700' },
});
