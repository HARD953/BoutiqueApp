// Mon activité : ma boutique, mon LanfiaScore expliqué, ce qui reste à payer, les réassorts suggérés.
// (L'accueil ne montre que les distributeurs chez qui commander.)
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '../AppText';
import { dec, joinParts } from '../format';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Title, money, s } from '../ui';
import { t } from '../i18n';
import SpeakButton from '../i18n/SpeakButton';
import { spokenNumber } from '../i18n/speech';

const GRADE_TONE = { A: 'green', B: 'blue', C: 'amber', D: 'red' };
const LOYALTY_COLOR = { bronze: '#B87333', argent: '#8A96A3', or: '#D4A017' };

export default function StatsScreen() {
  const navigation = useNavigation();
  const [data, setData] = useState(null);
  const [restock, setRestock] = useState([]);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [me, suggestions] = await Promise.all([api('/boutique/me/'), api('/boutique/restock/')]);
      setData(me); setRestock(suggestions); setError(null);
    } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (!data && !error) return <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}
      refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={refresh} />}>
      <ErrorText message={error} />
      {data && <>
        <View style={{ backgroundColor: C.blueDeep, borderRadius: 16, padding: 16 }}>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700' }}>{data.shop.merchant_id}</Text>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 2 }}>{data.shop.name}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>{joinParts([joinParts([data.shop.quartier, data.shop.commune]), data.shop.type], ' · ')}</Text>
          <SpeakButton messageKey="speak.home" color="#fff" label={t('common.listen')} style={{ marginTop: 10 }} testID="speak-home"
            params={{ shop: data.shop.name, amount: spokenNumber(Number(data.to_pay) + Number(data.credit?.outstanding || 0)), count: data.open_orders }} />
        </View>

        {data.loyalty && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="ribbon" size={30} color={LOYALTY_COLOR[data.loyalty.level]} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', color: C.text, fontSize: 15 }}>{t('home.loyalty', { level: data.loyalty.label, points: data.loyalty.points })}</Text>
              <Text style={s.muted}>
                {data.loyalty.next ? t('home.loyaltyNext', { missing: data.loyalty.next.missing, level: data.loyalty.next.level }) : t('home.loyaltyTop')}
              </Text>
              <Text style={{ fontSize: 11, color: C.soft, marginTop: 2 }}>{t('home.loyaltyNote')}</Text>
            </View>
          </Card>
        )}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[
            ['receipt-outline', t('home.monthOrders'), String(data.month.orders), money(data.month.amount)],
            ['bicycle-outline', t('home.open'), String(data.open_orders), t('home.toDeliver')],
            ['wallet-outline', t('home.toPay'), money(Number(data.to_pay) + Number(data.credit?.outstanding || 0)),
              Number(data.credit?.outstanding) > 0 ? `dont ${money(data.credit.outstanding)} de crédit` : ''],
          ].map(([icon, label, value, sub]) => (
            <Card key={label} style={{ flex: 1, padding: 12 }}>
              <Ionicons name={icon} size={22} color={C.blue} style={{ marginBottom: 4 }} />
              <Text style={{ fontSize: 11, color: C.muted, fontWeight: '600' }}>{label}</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: C.text, marginTop: 4 }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
              {sub ? <Text style={{ fontSize: 11, color: C.muted }}>{sub}</Text> : null}
            </Card>
          ))}
        </View>

        <Card>
          <Title icon="speedometer-outline" right={<Badge label={t('home.grade', { grade: data.score.grade })} tone={GRADE_TONE[data.score.grade]} />}>
            {t('home.score', { score: dec(data.score.score) })}
          </Title>
          {data.score.breakdown.map((line) => (
            <View key={line.key} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: C.text }}>{line.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700' }}>{dec(line.points)}/{dec(line.weight)}</Text>
              </View>
              <View style={{ height: 6, backgroundColor: C.bg, borderRadius: 3, marginTop: 4 }}>
                <View style={{ height: 6, borderRadius: 3, width: `${(100 * line.points) / line.weight}%`, backgroundColor: line.has_data ? C.blue : C.soft }} />
              </View>
            </View>
          ))}
          <Text style={[s.label, { marginTop: 6 }]}>{t('home.progress')}</Text>
          {data.score.tips.map((tip) => <Text key={tip} style={[s.muted, { marginBottom: 4 }]}>• {tip}</Text>)}
          <Text style={{ fontSize: 11, color: C.soft, marginTop: 6 }}>
            {t('home.scoreNote')}
          </Text>
        </Card>

        <Card>
          <Title icon="refresh-circle-outline">{t('home.restock')}</Title>
          {restock.length === 0 ? <Empty icon="checkmark-circle-outline" title={t('home.restockEmpty')} /> :
            restock.map((r, i) => (
              <View key={`${r.name}-${i}`} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: C.bg }}>
                <Text style={{ fontWeight: '700', color: C.text }}>{r.name}{r.quantity ? ` × ${r.quantity}` : ''}</Text>
                <Text style={s.muted}>{r.reason}</Text>
                {r.supplier_name ? <Text style={{ fontSize: 12, color: C.muted }}>{r.supplier_name} · {money(r.price)}</Text> : null}
              </View>
            ))}
          {restock.some((r) => r.supplier) && (
            <Button label={t('home.orderThese')} icon="cart-outline" style={{ marginTop: 8 }}
              onPress={() => navigation.navigate('Accueil', { prefill: restock.filter((r) => r.supplier && r.in_stock) })} />
          )}
        </Card>
      </>}
    </ScrollView>
  );
}
