// Saisie de quantité au pouce : − / champ / +, bornée entre 0 et max.
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { TextInput } from '../../AppText';
import { Ionicons } from '@expo/vector-icons';
import { PALETTE as C } from './theme';

const QuantityStepper = ({ value, onChange, max, large }) => {
  const n = parseInt(value, 10) || 0;
  const set = (v) => onChange(v > 0 ? String(Math.min(v, max ?? v)) : '');
  return (
    <View style={s.row}>
      <TouchableOpacity style={[s.btn, large && s.btnLarge, n <= 0 && s.btnOff]} onPress={() => set(n - 1)} disabled={n <= 0}
        accessibilityLabel="Diminuer">
        <Ionicons name="remove" size={large ? 28 : 22} color={n <= 0 ? C.textSoft : C.blue} />
      </TouchableOpacity>
      <TextInput style={[s.input, large && s.inputLarge]} keyboardType="number-pad" value={value} placeholder="0" placeholderTextColor={C.textSoft}
        onChangeText={(t) => set(parseInt(t.replace(/[^0-9]/g, ''), 10) || 0)} textAlign="center" />
      <TouchableOpacity style={[s.btn, large && s.btnLarge, max != null && n >= max && s.btnOff]} onPress={() => set(n + 1)}
        disabled={max != null && n >= max} accessibilityLabel="Augmenter">
        <Ionicons name="add" size={large ? 28 : 22} color={max != null && n >= max ? C.textSoft : C.blue} />
      </TouchableOpacity>
    </View>
  );
};

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { width: 52, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
    alignItems: 'center', justifyContent: 'center' },
  btnOff: { backgroundColor: C.bluePale2 },
  input: { flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
    fontSize: 20, fontWeight: '700', color: C.textMain },
  // Vente : grandes touches pour le pouce
  btnLarge: { width: 64, height: 60, borderRadius: 14 },
  inputLarge: { height: 60, borderRadius: 14, fontSize: 26 },
});

export default QuantityStepper;
