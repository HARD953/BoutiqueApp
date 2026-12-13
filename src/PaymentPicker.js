// Choix du moyen de paiement : les quatre Mobile Money utilisés en Côte d'Ivoire, chacun à sa couleur,
// plus les espèces ou le crédit selon l'écran. Deux colonnes : lisible même sur un petit téléphone Android.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';

export const PAY = {
  wave: { label: 'Wave', color: '#1DC3FF', icon: 'water' },
  orange_money: { label: 'Orange Money', color: '#FF7900', icon: 'phone-portrait' },
  mtn_momo: { label: 'MTN MoMo', color: '#E0B000', icon: 'phone-portrait' },
  moov_money: { label: 'Moov Money', color: '#0066B3', icon: 'phone-portrait' },
  especes: { label: 'Espèces', color: '#15803D', icon: 'cash' },
  credit: { label: 'Crédit boutique', color: '#5B6B7F', icon: 'wallet' },
};
export const MOBILE_MONEY = ['wave', 'orange_money', 'mtn_momo', 'moov_money'];

export default function PaymentPicker({ methods, value, onChange, testIDPrefix = 'method' }) {
  return (
    <View style={s.grid}>
      {methods.map((key) => {
        const m = PAY[key];
        const on = value === key;
        return (
          <Pressable key={key} onPress={() => onChange(key)} testID={`${testIDPrefix}-${key}`} accessibilityRole="radio"
            accessibilityState={{ selected: on }} android_ripple={{ color: '#E8F0FA' }}
            style={[s.option, on && { borderColor: m.color, backgroundColor: `${m.color}14` }]}>
            <View style={[s.dot, { backgroundColor: m.color }]}>
              <Ionicons name={m.icon} size={14} color="#fff" />
            </View>
            <Text style={[s.label, on && { color: '#0F1E33' }]} numberOfLines={1}>{m.label}</Text>
            {on && <Ionicons name="checkmark-circle" size={18} color={m.color} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48,
    paddingHorizontal: 10, borderRadius: 12, borderWidth: 1.5, borderColor: '#DCE3EB', backgroundColor: '#fff', overflow: 'hidden' },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontWeight: '700', fontSize: 13, color: '#5B6B7F' },
});
