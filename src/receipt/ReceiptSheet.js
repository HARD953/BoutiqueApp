// Fenêtre « Envoyer le reçu » : aperçu, numéro du client, langue du reçu, WhatsApp / SMS / écouter.
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenModal } from '../Sheet';
import { Text, TextInput } from '../AppText';
import { Ionicons } from '@expo/vector-icons';

import { LANGUAGES, getLanguage, t } from '../i18n';
import { speak } from '../i18n/speech';
import { openUrl, smsUrl, whatsappUrl } from './index';
import { formatPhone, isValidPhone, operatorOf } from '../phone';

const C = { blue: '#0B5FB8', pale: '#E8F0FA', bg: '#F4F6F9', border: '#DCE3EB', text: '#0F1E33', muted: '#5B6B7F',
  whatsapp: '#1FA855', amber: '#B26A00' };

/**
 * visible, onClose
 * build(lang) → texte du reçu
 * phone : numéro proposé ; contacts : [{ label, phone }] raccourcis (distributeur, boutique…)
 * speakKey / speakParams : message lu par le bouton « Écouter »
 */
export default function ReceiptSheet({ visible, onClose, build, phone: initialPhone, contacts = [], speakKey, speakParams }) {
  const [phone, setPhone] = useState(formatPhone(initialPhone || ''));
  const [lang, setLang] = useState(getLanguage());
  useEffect(() => { if (visible) { setPhone(formatPhone(initialPhone || '')); setLang(getLanguage()); } }, [visible, initialPhone]);

  if (!visible) return null;
  const text = build(lang);

  const open = async (kind) => {
    // Numéro facultatif (WhatsApp propose alors de choisir le contact), mais complet s'il est saisi
    if (phone.trim() && !isValidPhone(phone)) {
      Alert.alert(t('receipt.phone'), 'Numéro incomplet : saisissez les 10 chiffres, par exemple 07 08 09 10 11.');
      return;
    }
    const ok = await openUrl(kind === 'whatsapp' ? whatsappUrl(phone, text) : smsUrl(phone, text));
    if (!ok) Alert.alert(t('common.error'), t('receipt.noApp', { app: kind === 'whatsapp' ? 'WhatsApp' : 'SMS' }));
  };

  return (
    <ScreenModal onClose={onClose} background={C.bg}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.head}>
            <Ionicons name="receipt" size={26} color={C.blue} />
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{t('receipt.title')}</Text>
              <Text style={s.sub}>{t('receipt.subtitle')}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} testID="receipt-close" accessibilityLabel={t('common.close')}>
              <Ionicons name="close" size={26} color={C.muted} />
            </Pressable>
          </View>

          <View style={s.preview}><Text style={s.previewTxt} testID="receipt-text">{text.replace(/\*/g, '')}</Text></View>

          <Text style={s.label}>{t('receipt.phone')}</Text>
          <View style={s.phoneRow}>
            <Ionicons name="call" size={20} color={C.blue} />
            <TextInput style={s.input} value={phone} onChangeText={(v) => setPhone(formatPhone(v))} keyboardType="phone-pad"
              placeholder={t('receipt.phonePlaceholder')} maxLength={14} testID="receipt-phone" />
            {!!operatorOf(phone) && <Text style={{ fontWeight: '700', fontSize: 12, color: operatorOf(phone).color }}>{operatorOf(phone).label}</Text>}
          </View>
          {contacts.filter((c) => c.phone).length > 0 && (
            <View style={s.chips}>
              {contacts.filter((c) => c.phone).map((c) => (
                <Pressable key={c.label} onPress={() => setPhone(formatPhone(c.phone))} style={[s.chip, phone === formatPhone(c.phone) && s.chipOn]}>
                  <Ionicons name={c.icon || 'person'} size={14} color={C.blue} />
                  <Text style={s.chipTxt}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={s.label}>{t('receipt.language')}</Text>
          <View style={s.chips}>
            {LANGUAGES.map((l) => (
              <Pressable key={l.code} onPress={() => setLang(l.code)} style={[s.chip, lang === l.code && s.chipOn]}
                testID={`receipt-lang-${l.code}`}>
                <Text style={[s.chipTxt, lang === l.code && { color: C.blue }]}>{l.name}</Text>
                {l.pending && <Text style={s.pending}>{t('lang.pending')}</Text>}
              </Pressable>
            ))}
          </View>

          <View style={s.actions}>
            <Pressable style={({ pressed }) => [s.big, { backgroundColor: C.whatsapp }, pressed && { opacity: 0.85 }]}
              onPress={() => open('whatsapp')} testID="receipt-whatsapp" accessibilityRole="button">
              <Ionicons name="logo-whatsapp" size={34} color="#fff" />
              <Text style={s.bigTxt}>{t('receipt.whatsapp')}</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [s.big, { backgroundColor: C.blue }, pressed && { opacity: 0.85 }]}
              onPress={() => open('sms')} testID="receipt-sms" accessibilityRole="button">
              <Ionicons name="chatbubble-ellipses" size={32} color="#fff" />
              <Text style={s.bigTxt}>{t('receipt.sms')}</Text>
            </Pressable>
            {speakKey && (
              <Pressable style={({ pressed }) => [s.big, s.bigGhost, pressed && { opacity: 0.85 }]}
                onPress={() => speak(speakKey, speakParams, { force: true })} testID="receipt-listen" accessibilityRole="button">
                <Ionicons name="volume-high" size={32} color={C.blue} />
                <Text style={[s.bigTxt, { color: C.blue }]}>{t('common.listen')}</Text>
              </Pressable>
            )}
          </View>
          <Pressable onPress={onClose} style={s.later}><Text style={s.laterTxt}>{t('common.later')}</Text></Pressable>
        </ScrollView>
    </ScreenModal>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  title: { fontSize: 20, fontWeight: '800', color: C.text },
  sub: { fontSize: 13, color: C.muted },
  preview: { backgroundColor: '#E7F6EC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#CBEBD5' },
  previewTxt: { fontSize: 13, color: C.text, lineHeight: 19 },
  label: { fontSize: 12, fontWeight: '700', color: C.muted, marginTop: 6 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1,
    borderColor: C.border, paddingHorizontal: 12 },
  input: { flex: 1, fontSize: 18, paddingVertical: 12, color: C.text, letterSpacing: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18,
    borderWidth: 1, borderColor: C.border, backgroundColor: '#fff' },
  chipOn: { borderColor: C.blue, backgroundColor: C.pale },
  chipTxt: { fontWeight: '600', color: C.text },
  pending: { fontSize: 9, fontWeight: '700', color: C.amber },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  big: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16, paddingVertical: 16, minHeight: 92 },
  bigGhost: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.blue },
  bigTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
  later: { alignItems: 'center', paddingVertical: 12 },
  laterTxt: { color: C.muted, fontWeight: '600', fontSize: 15 },
});
