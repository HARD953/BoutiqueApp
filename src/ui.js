// Thème et composants communs de l'app commerçant (même palette que l'app agent).
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';

export const C = {
  blue: '#0B5FB8', blueDeep: '#0B4F9C', bluePale: '#E8F0FA', bg: '#F4F6F9', surface: '#FFFFFF',
  border: '#DCE3EB', text: '#0F1E33', muted: '#5B6B7F', soft: '#94A3B8',
  green: '#15803D', greenBg: '#E7F5EC', red: '#C0392B', redBg: '#FDECEA', amber: '#B26A00', amberBg: '#FFF4E0',
};

export { money, num } from './format';
export const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');

const TONES = {
  green: [C.greenBg, C.green], red: [C.redBg, C.red], amber: [C.amberBg, C.amber], blue: [C.bluePale, C.blue], grey: ['#EEF1F5', C.muted],
};

export const Badge = ({ label, tone = 'grey' }) => (
  <View style={[s.badge, { backgroundColor: TONES[tone][0] }]}>
    <Text style={[s.badgeText, { color: TONES[tone][1] }]}>{label}</Text>
  </View>
);

export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;

export const Title = ({ icon, children, right }) => (
  <View style={s.titleRow}>
    <View style={s.titleLeft}>
      {icon && <Ionicons name={icon} size={16} color={C.blue} />}
      <Text style={s.title}>{children}</Text>
    </View>
    {right}
  </View>
);

export const Button = ({ label, onPress, icon, kind = 'primary', disabled, busy, style }) => {
  const ghost = kind === 'ghost';
  const danger = kind === 'danger';
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button"
      android_ripple={{ color: ghost ? '#E8F0FA' : 'rgba(255,255,255,0.25)' }}
      style={({ pressed }) => [s.btn, ghost && s.btnGhost, danger && s.btnDanger,
        (disabled || busy) && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}>
      {busy ? <ActivityIndicator color={ghost ? C.blue : '#fff'} /> : <>
        {icon && <Ionicons name={icon} size={16} color={ghost ? C.blue : '#fff'} />}
        <Text style={[s.btnText, ghost && { color: C.blue }]}>{label}</Text>
      </>}
    </Pressable>
  );
};

export const Empty = ({ icon = 'file-tray-outline', title, text }) => (
  <View style={s.empty}>
    <Ionicons name={icon} size={30} color={C.soft} />
    <Text style={s.emptyTitle}>{title}</Text>
    {text ? <Text style={s.emptyText}>{text}</Text> : null}
  </View>
);

export const ErrorText = ({ message }) => (message ? <Text style={s.error}>{message}</Text> : null);

export const Loading = () => <View style={s.empty}><ActivityIndicator color={C.blue} /></View>;

export const Row = ({ label, value }) => (
  <View style={s.row}><Text style={s.rowLabel}>{label}</Text><Text style={s.rowValue}>{value}</Text></View>
);

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: C.surface, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  titleLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 15, fontWeight: '700', color: C.text },
  // Toujours posé dans une rangée (titre + badge) : centré sur la ligne, jamais collé en haut
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'center' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.blue,
    borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, minHeight: 48, overflow: 'hidden' },
  btnGhost: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.border },
  btnDanger: { backgroundColor: C.red },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  empty: { alignItems: 'center', padding: 30, gap: 6 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: C.text, textAlign: 'center' },
  emptyText: { fontSize: 13, color: C.muted, textAlign: 'center' },
  error: { color: C.red, backgroundColor: C.redBg, padding: 10, borderRadius: 10, fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 12 },
  rowLabel: { color: C.muted, fontSize: 13 },
  rowValue: { color: C.text, fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  input: { borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11,
    fontSize: 15, color: C.text, backgroundColor: '#fff' },
  label: { fontSize: 12, fontWeight: '600', color: C.muted, marginBottom: 4 },
  muted: { fontSize: 13, color: C.muted },
});
