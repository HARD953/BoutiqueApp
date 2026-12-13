// Sélecteur de sous-onglets, placé dans l'en-tête.
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../AppText';
import { PALETTE as C } from './theme';

const Segmented = ({ options, value, onChange }) => (
  <View style={s.wrap} accessibilityRole="tablist">
    {options.map((o) => {
      const on = value === o.value;
      return (
        <TouchableOpacity key={o.value} onPress={() => onChange(o.value)} style={[s.item, on && s.itemOn]}
          accessibilityRole="tab" accessibilityState={{ selected: on }}>
          <Text style={[s.txt, on && s.txtOn]} numberOfLines={1}>{o.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 10, padding: 3, marginTop: 10 },
  item: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  itemOn: { backgroundColor: C.white },
  txt: { color: C.white, fontWeight: '600', fontSize: 14 },
  txtOn: { color: C.headerMid },
});

export default Segmented;
