// En-tête unique de l'application : titre, sous-titre, actions et, en dessous, un contenu libre
// (ex. sélecteur d'onglets). Gère l'encoche / la barre d'état.
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../AppText';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PALETTE as C } from './theme';
import useBack from '../../useBack';

export const HeaderButton = ({ icon, label, onPress, accessibilityLabel }) => (
  <TouchableOpacity onPress={onPress} style={[s.btn, label && s.btnLabel]} hitSlop={8}
    accessibilityRole="button" accessibilityLabel={accessibilityLabel || label}>
    <Ionicons name={icon} size={20} color={C.white} />
    {!!label && <Text style={s.btnTxt}>{label}</Text>}
  </TouchableOpacity>
);

const AppHeader = ({ title, subtitle, onBack, right, children }) => {
  const insets = useSafeAreaInsets();
  useBack(Boolean(onBack), onBack);
  return (
    <View style={[s.wrap, { paddingTop: insets.top + 6 }]}>
      <StatusBar style="light" />
      <View style={s.row}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={s.back} hitSlop={10} accessibilityLabel="Retour">
            <Ionicons name="chevron-back" size={24} color={C.white} />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>{title}</Text>
          {!!subtitle && <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text>}
        </View>
        {!!right && <View style={s.right}>{right}</View>}
      </View>
      {children}
    </View>
  );
};

const s = StyleSheet.create({
  wrap: { backgroundColor: C.headerMid, paddingHorizontal: 16, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  back: { marginLeft: -6 },
  title: { color: C.white, fontSize: 20, fontWeight: '700' },
  subtitle: { color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 1 },
  right: { flexDirection: 'row', gap: 8 },
  btn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center', justifyContent: 'center' },
  btnLabel: { width: 'auto', paddingHorizontal: 12, flexDirection: 'row', gap: 4 },
  btnTxt: { color: C.white, fontWeight: '600', fontSize: 14 },
});

export default AppHeader;
