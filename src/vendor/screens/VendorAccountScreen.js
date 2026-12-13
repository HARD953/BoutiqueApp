// Compte du commercial : identité, secteur, commission du mois, espèces à remettre au dépôt, déconnexion.
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../AppText';
import { formatPhone } from '../../phone';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Constants from 'expo-constants';

import AppHeader from '../ui/AppHeader';
import { PALETTE as C, RADIUS } from '../ui/theme';
import { apiFetch } from '../api';
import { money } from '../../format';
import { t } from '../../i18n';
import LanguagePicker from '../../i18n/LanguagePicker';
import { cachedGet } from '../../offline/cache';
import { useOfflineStatus } from '../../offline/queue';
import PendingPanel, { confirmLogout } from '../../offline/PendingPanel';

const VendorAccountScreen = ({ onLogout }) => {
  const { pending } = useOfflineStatus();
  const [me, setMe] = useState(null);
  const [vendor, setVendor] = useState(null);
  const [commission, setCommission] = useState(null);
  const [cash, setCash] = useState(null);

  useFocusEffect(useCallback(() => {
    cachedGet('me', () => apiFetch('/me/')).then((r) => setMe(r.data)).catch(() => {});
    cachedGet('vendor-profile', () => apiFetch('/mobile-vendor/profile-generic/')).then((r) => setVendor(r.data)).catch(() => {});
    cachedGet('vendor-commission', () => apiFetch('/performance/commissions/')).then((r) => setCommission(r.data.rows?.[0] || null)).catch(() => {});
    cachedGet('vendor-cash', () => apiFetch('/mobile-vendor/cash/')).then((r) => setCash(r.data)).catch(() => {});
  }, []));

  const name = vendor?.full_name || [me?.first_name, me?.last_name].filter(Boolean).join(' ') || me?.username || '…';
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  // Envois en attente : la déconnexion les effacerait, on prévient.
  const logout = () => (pending
    ? confirmLogout(pending, onLogout, { title: t('common.logout'), label: t('common.logout') })
    : Alert.alert(t('common.logout'), t('common.logoutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.logout'), style: 'destructive', onPress: onLogout },
    ]));

  return (
    <View style={s.screen}>
      <AppHeader title={t('tabs.account')} />
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.card}>
          <View style={s.avatar}><Text style={s.avatarTxt}>{initials}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{name}</Text>
            <Text style={s.sub}>{t('account.salesRep')}</Text>
            {!!vendor?.zones?.length && <Text style={s.sub}>{t('account.sector', { zones: vendor.zones.join(', ') })}</Text>}
            {!!vendor?.phone && <Text style={s.sub}>{formatPhone(vendor.phone)}</Text>}
          </View>
        </View>
        {commission && commission.rate > 0 && (
          <View style={[s.card, { marginTop: 16 }]}>
            <Ionicons name="cash-outline" size={26} color={C.blue} />
            <View style={{ flex: 1 }}>
              <Text style={s.sub}>Commission du mois ({String(commission.rate).replace('.', ',')} % des ventes)</Text>
              <Text style={s.name}>{money(commission.commission)}</Text>
              <Text style={s.sub}>sur {money(commission.ca)} de ventes</Text>
            </View>
          </View>
        )}
        {cash && (cash.amount > 0 || cash.handovers?.length > 0) && (
          <View style={[s.card, { marginTop: 16 }]}>
            <Ionicons name="wallet-outline" size={26} color={cash.amount > 0 ? C.warning : C.blue} />
            <View style={{ flex: 1 }}>
              <Text style={s.sub}>Espèces à remettre au dépôt</Text>
              <Text style={s.name}>{money(cash.amount)}</Text>
              <Text style={s.sub}>
                {cash.amount > 0 ? `${cash.payments.length} encaissement(s) depuis le ${new Date(cash.payments[0].created_at).toLocaleDateString('fr-FR')}`
                  : 'Tout est remis'}
                {cash.handovers?.[0] ? ` · dernière remise le ${new Date(cash.handovers[0].received_at).toLocaleDateString('fr-FR')}`
                  + (cash.handovers[0].gap ? ` (écart ${money(cash.handovers[0].gap)})` : '') : ''}
              </Text>
            </View>
          </View>
        )}
        <View style={{ marginTop: 16 }}><PendingPanel /></View>
        <View style={{ marginTop: 4 }}><LanguagePicker /></View>
        <View style={[s.card, { marginTop: 16, padding: 0, flexDirection: 'column', alignItems: 'stretch' }]}>
          <View style={s.row}>
            <Ionicons name="information-circle-outline" size={20} color={C.blue} />
            <Text style={s.rowTxt}>{t('common.version')}</Text>
            <Text style={s.sub}>{Constants.expoConfig?.version || '1.0.0'}</Text>
          </View>
          <TouchableOpacity style={[s.row, { borderTopWidth: 1, borderTopColor: C.borderLight }]} onPress={logout}>
            <Ionicons name="log-out-outline" size={20} color={C.error} />
            <Text style={[s.rowTxt, { color: C.error }]}>{t('common.logout')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.surface, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: C.border, padding: 16 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: C.blue, fontWeight: '700', fontSize: 18 },
  name: { fontSize: 17, fontWeight: '700', color: C.textMain },
  sub: { fontSize: 14, color: C.textMuted, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52 },
  rowTxt: { flex: 1, fontSize: 16, color: C.textMain },
});

export default VendorAccountScreen;
