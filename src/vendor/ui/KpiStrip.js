// Bandeau de chiffres clés (3 ou 4 valeurs) affiché en haut d'un écran.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../AppText';
import { PALETTE as C, RADIUS } from './theme';

const KpiStrip = ({ items, style }) => (
  <View style={[s.card, style]}>
    {items.map((k, i) => (
      <View key={k.label} style={[s.item, i > 0 && s.sep]}>
        <Text style={[s.value, k.color && { color: k.color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{k.value}</Text>
        <Text style={s.label} numberOfLines={1}>{k.label}</Text>
      </View>
    ))}
  </View>
);

const s = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: RADIUS.md, borderWidth: 1,
    borderColor: C.border, paddingVertical: 12, marginHorizontal: 16, marginTop: 12 },
  item: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  sep: { borderLeftWidth: 1, borderLeftColor: C.borderLight },
  value: { fontSize: 18, lineHeight: 24, height: 24, fontWeight: '700', color: C.textMain, textAlignVertical: 'center' },
  label: { fontSize: 12, color: C.textMuted, marginTop: 2 },
});

export default KpiStrip;
