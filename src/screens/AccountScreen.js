// Compte : informations de la boutique, langue et voix, commande par SMS, consentement, déconnexion.
import React, { useCallback, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { Text } from '../AppText';
import { joinParts } from '../format';
import { formatPhone } from '../phone';
import { useFocusEffect } from '@react-navigation/native';

import { api } from '../api';
import { API_BASE_URL } from '../config';
import { t } from '../i18n';
import LanguagePicker from '../i18n/LanguagePicker';
import { Button, C, Card, ErrorText, Loading, Row, Title, date, s } from '../ui';
import { cachedGet } from '../offline/cache';
import { useOfflineStatus } from '../offline/queue';
import PendingPanel, { confirmLogout } from '../offline/PendingPanel';

export default function AccountScreen({ onLogout }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const { pending } = useOfflineStatus();

  const load = useCallback(async () => {
    try { setData((await cachedGet('boutique-me', () => api('/boutique/me/'))).data); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleConsent = async (granted) => {
    setSaving(true);
    try {
      const r = await api('/boutique/consent/', { method: 'POST', json: { granted } });
      setData((d) => ({ ...d, shop: { ...d.shop, consent_data_sharing: r.consent_data_sharing, consent_date: r.consent_date } }));
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  if (!data && !error) return <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <ErrorText message={error} />
      <PendingPanel />
      <LanguagePicker />
      {data && <>
        <Card>
          <Title icon="storefront-outline">{t('account.shop')}</Title>
          <Row label="Merchant ID" value={data.shop.merchant_id} />
          <Row label={t('account.name')} value={data.shop.name} />
          <Row label={t('account.owner')} value={data.shop.owner} />
          <Row label={t('account.phone')} value={data.shop.phone ? formatPhone(data.shop.phone) : '—'} />
          <Row label={t('account.address')} value={joinParts([data.shop.quartier, data.shop.commune]) || '—'} />
          <Row label={t('account.lastCheck')} value={date(data.shop.last_verified_at)} />
          <Text style={{ fontSize: 11, color: C.soft, marginTop: 6 }}>{t('account.wrongInfo')}</Text>
        </Card>
        <Card>
          <Title icon="chatbubbles-outline">{t('account.smsTitle')}</Title>
          <Text style={[s.muted, { lineHeight: 20 }]}>{t('account.smsText')}</Text>
        </Card>
        <Card>
          <Title icon="shield-checkmark-outline">{t('account.consentTitle')}</Title>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={[s.muted, { flex: 1 }]}>{t('account.consentText')}</Text>
            <Switch value={data.shop.consent_data_sharing} onValueChange={toggleConsent} disabled={saving} testID="consent" />
          </View>
          <Text style={{ fontSize: 11, color: C.soft, marginTop: 6 }}>
            {data.shop.consent_data_sharing ? t('account.consentOn', { date: date(data.shop.consent_date) }) : t('account.consentOff')}
          </Text>
        </Card>
      </>}
      <Button label={t('common.logout')} icon="log-out-outline" kind="ghost" onPress={() => confirmLogout(pending, onLogout)} />
      <Text style={{ fontSize: 10, color: C.soft, textAlign: 'center' }}>{t('account.server', { url: API_BASE_URL })}</Text>
    </ScrollView>
  );
}
