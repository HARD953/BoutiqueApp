// Bloc « Langue » de l'écran Compte : choix de la langue (grandes cases) et lecture vocale.
import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Text } from '../AppText';
import { Ionicons } from '@expo/vector-icons';

import { LANGUAGES, isPending, setLanguage, setVoiceEnabled, t, useLanguage, useVoice } from './index';
import { speakText } from './speech';

const C = { blue: '#0B5FB8', pale: '#E8F0FA', border: '#DCE3EB', text: '#0F1E33', muted: '#5B6B7F', soft: '#94A3B8',
  amber: '#B26A00', amberBg: '#FFF4E0' };

export default function LanguagePicker() {
  const lang = useLanguage();
  const voice = useVoice();
  return (
    <View style={s.card} testID="language-picker">
      <View style={s.head}>
        <Ionicons name="language" size={22} color={C.blue} />
        <Text style={s.title}>{t('lang.title')}</Text>
      </View>
      <View style={s.grid}>
        {LANGUAGES.map((l) => {
          const on = l.code === lang;
          return (
            <Pressable key={l.code} onPress={() => setLanguage(l.code)} testID={`lang-${l.code}`}
              accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l.name}
              style={({ pressed }) => [s.option, on && s.optionOn, pressed && { opacity: 0.8 }]}>
              <View style={[s.badge, on && { backgroundColor: C.blue }]}>
                <Text style={[s.badgeTxt, on && { color: '#fff' }]}>{l.short}</Text>
              </View>
              <Text style={[s.name, on && { color: C.blue }]}>{l.name}</Text>
              {l.native !== l.name && <Text style={s.native}>{l.native}</Text>}
              {l.pending && <Text style={s.pending}>{t('lang.pending')}</Text>}
              {on && <Ionicons name="checkmark-circle" size={20} color={C.blue} style={s.check} />}
            </Pressable>
          );
        })}
      </View>
      {isPending(lang) && <Text style={s.note}>{t('lang.pendingNote')}</Text>}

      <View style={s.voiceRow}>
        <Ionicons name="volume-high" size={22} color={C.blue} />
        <View style={{ flex: 1 }}>
          <Text style={s.voiceTitle}>{t('lang.voice')}</Text>
          <Text style={s.voiceSub}>{t('lang.voiceOn')}</Text>
        </View>
        <Switch value={voice} onValueChange={(on) => { setVoiceEnabled(on); if (on) speakText('Lecture vocale activée.'); }}
          testID="voice-switch" />
      </View>
      {lang !== 'fr' && <Text style={s.note}>{t('lang.voiceNote')}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: C.text },
  grid: { flexDirection: 'row', gap: 8 },
  option: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4, borderRadius: 12, borderWidth: 1.5,
    borderColor: C.border, gap: 4, minHeight: 112 },
  optionOn: { borderColor: C.blue, backgroundColor: C.pale },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { fontWeight: '800', color: C.blue, fontSize: 14 },
  name: { fontSize: 15, fontWeight: '700', color: C.text },
  native: { fontSize: 12, color: C.muted },
  pending: { fontSize: 10, fontWeight: '700', color: C.amber, backgroundColor: C.amberBg, borderRadius: 6,
    paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  check: { position: 'absolute', top: 6, right: 6 },
  note: { fontSize: 12, color: C.muted },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#E9EEF3', paddingTop: 12 },
  voiceTitle: { fontSize: 15, fontWeight: '600', color: C.text },
  voiceSub: { fontSize: 12, color: C.muted },
});

/** Choix rapide de la langue sur l'écran de connexion (fond bleu par défaut, `light` sur fond clair). */
export function LanguageChips({ light = false }) {
  const lang = useLanguage();
  return (
    <View style={sChips.chips}>
      <Ionicons name="language" size={18} color={light ? C.blue : 'rgba(255,255,255,0.85)'} />
      {LANGUAGES.map((l) => (
        <Pressable key={l.code} onPress={() => setLanguage(l.code)} testID={`login-lang-${l.code}`}
          style={[sChips.chip, light && sChips.chipLight, l.code === lang && (light ? sChips.chipLightOn : sChips.chipOn)]}
          accessibilityLabel={l.name}>
          <Text style={[sChips.chipTxt, light && { color: C.text }, l.code === lang && { color: light ? '#fff' : C.blue }]}>{l.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const sChips = StyleSheet.create({
  chips: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  chipOn: { backgroundColor: '#fff', borderColor: '#fff' },
  chipLight: { borderColor: C.border, backgroundColor: '#fff' },
  chipLightOn: { backgroundColor: C.blue, borderColor: C.blue },
  chipTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
