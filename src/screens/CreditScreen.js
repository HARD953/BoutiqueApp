// Mon crédit : plafond, disponible, échéances des achats à crédit, remboursement par Wave ou Orange Money.
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../AppText';
import PaymentPicker, { MOBILE_MONEY } from '../PaymentPicker';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Row, Title, date, money, s } from '../ui';

const LINE_TONE = { active: 'green', demande: 'blue', suspendu: 'amber', cloture: 'grey', aucun: 'grey' };
const PAY_TONE = { success: 'green', pending: 'amber', failed: 'red', refunded: 'grey' };

export default function CreditScreen() {
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api('/boutique/credit/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const run = async (fn) => {
    setBusy(true); setError(null);
    try { await fn(); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const [repayMethod, setRepayMethod] = useState('wave');
  const repay = () => run(async () => {
    const r = await api('/boutique/credit/repay/', { method: 'POST', json: { amount: Number(amount), method: repayMethod } });
    setAmount('');
    Alert.alert('Demande de remboursement envoyée',
      `Validez le paiement de ${money(r.amount)} sur votre téléphone (${r.method_label}).\nRéférence : ${r.reference}`);
  });
  const requestLine = () => run(async () => {
    await api('/boutique/credit/request/', { method: 'POST', json: Number(amount) ? { amount: Number(amount) } : {} });
    setAmount('');
    Alert.alert('Demande envoyée', 'Votre demande de crédit est transmise à votre gestionnaire. Vous serez prévenu de sa réponse.');
  });

  if (!data && !error) return <Loading />;
  const toRepay = data ? Number(data.outstanding || 0) - Number(data.pending_repayment || 0) : 0;
  const open = (data?.drawdowns || []).filter((d) => Number(d.remaining) > 0);
  const used = data?.limit > 0 ? Math.min(Number(data.outstanding) / Number(data.limit), 1) : 0;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}
      refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <ErrorText message={error} />
      {data && data.status === 'aucun' && (
        <Card>
          <Title icon="wallet-outline">Acheter maintenant, payer plus tard</Title>
          {[['cart-outline', 'Vous commandez votre stock chez le distributeur'], ['time-outline', `Vous remboursez sous ${data.term_days || 30} jours`],
            ['phone-portrait-outline', 'Vous payez par Wave ou Orange Money']].map(([icon, text]) => (
            <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <Ionicons name={icon} size={20} color={C.blue} />
              <Text style={{ flex: 1, color: C.text }}>{text}</Text>
            </View>
          ))}
          {Number(data.suggested_limit) > 0 && <Row label="Montant proposé pour vous" value={money(data.suggested_limit)} />}
          <Text style={[s.label, { marginTop: 10 }]}>Montant souhaité (FCFA)</Text>
          <TextInput style={[s.input, { fontSize: 22, fontWeight: '800' }]} keyboardType="number-pad" value={amount} onChangeText={setAmount}
            placeholder={Number(data.suggested_limit) > 0 ? String(Math.round(Number(data.suggested_limit))) : '50000'} testID="credit-request-amount" />
          <Button label="Demander un crédit" icon="paper-plane-outline" style={{ marginTop: 10 }} busy={busy}
            disabled={!Number(amount) && !(Number(data.suggested_limit) > 0)} onPress={requestLine} />
          <Text style={{ fontSize: 11, color: C.soft, marginTop: 8 }}>Votre gestionnaire étudie la demande et fixe le montant accordé.</Text>
        </Card>
      )}
      {data && data.status !== 'aucun' && <>
        <View style={{ backgroundColor: C.blueDeep, borderRadius: 16, padding: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700' }}>CRÉDIT DISPONIBLE</Text>
            <Badge label={data.status_label} tone={LINE_TONE[data.status]} />
          </View>
          <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 4 }} testID="credit-available">{money(data.available)}</Text>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 10 }}>
            <View style={{ height: 6, borderRadius: 3, width: `${used * 100}%`, backgroundColor: data.overdue_count ? '#F5A3A3' : '#fff' }} />
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 6 }}>
            Utilisé {money(data.outstanding)} sur un plafond de {money(data.limit)} · remboursement sous {data.term_days} jours
          </Text>
        </View>

        {data.block_reason && data.status === 'active' ? (
          <Text style={{ color: data.overdue_count ? C.red : C.amber, backgroundColor: data.overdue_count ? C.redBg : C.amberBg,
            padding: 10, borderRadius: 10, fontSize: 13 }}>{data.block_reason}</Text>
        ) : data.block_reason ? <Text style={s.muted}>{data.block_reason}</Text> : null}

        <Card>
          <Title icon="calendar-outline">Mes échéances</Title>
          {open.length === 0 ? <Empty icon="checkmark-circle-outline" title="Rien à rembourser" text="Payez une commande « à crédit » depuis Mes commandes." /> :
            open.map((d) => (
              <View key={d.reference} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.bg }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontWeight: '700', color: C.text }}>{money(d.remaining)}</Text>
                  <Badge label={d.late ? `En retard de ${d.days_late} j` : `Avant le ${date(d.due_date)}`} tone={d.late ? 'red' : 'blue'} />
                </View>
                <Text style={s.muted}>Commande n°{d.order} · {d.supplier}</Text>
                {Number(d.repaid) > 0 && <Text style={{ fontSize: 11, color: C.muted }}>Achat {money(d.amount)}, déjà remboursé {money(d.repaid)}</Text>}
              </View>
            ))}
        </Card>

        {toRepay > 0 && (
          <Card>
            <Title icon="phone-portrait-outline">Rembourser</Title>
            <View style={{ marginBottom: 10 }}>
              <PaymentPicker methods={MOBILE_MONEY} value={repayMethod} onChange={setRepayMethod} testIDPrefix="repay" />
            </View>
            {Number(data.pending_repayment) > 0 && <Text style={[s.muted, { marginBottom: 8 }]}>{money(data.pending_repayment)} en attente de validation sur votre téléphone.</Text>}
            <Text style={s.label}>Montant (FCFA)</Text>
            <TextInput style={s.input} keyboardType="number-pad" value={amount} onChangeText={setAmount}
              placeholder={`max ${Math.round(toRepay)}`} testID="repay-amount" />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {Number(data.overdue_amount) > 0 && Number(data.overdue_amount) <= toRepay && (
                <Button label="Montant en retard" kind="ghost" style={{ flex: 1, paddingVertical: 8 }} onPress={() => setAmount(String(Math.round(Number(data.overdue_amount))))} />
              )}
              <Button label="Tout" kind="ghost" style={{ flex: 1, paddingVertical: 8 }} onPress={() => setAmount(String(Math.round(toRepay)))} />
            </View>
            <Button label={`Rembourser ${money(amount)}`} icon="checkmark-circle-outline" style={{ marginTop: 10 }} busy={busy}
              disabled={!Number(amount)} onPress={repay} />
          </Card>
        )}

        {data.repayments.length > 0 && (
          <Card>
            <Title icon="receipt-outline">Mes remboursements</Title>
            {data.repayments.map((r) => (
              <View key={r.reference} style={{ paddingVertical: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700' }}>{money(r.amount)} · {r.method_label}</Text>
                  <Badge label={r.status_label} tone={PAY_TONE[r.status]} />
                </View>
                <Text style={{ fontSize: 11, color: C.muted }}>{r.reference} · {date(r.paid_at || r.created_at)}</Text>
              </View>
            ))}
          </Card>
        )}
        <Text style={{ fontSize: 11, color: C.soft }}>
          Un retard bloque les nouveaux achats à crédit et baisse votre LanfiaScore. Remboursez avant chaque échéance.
        </Text>
      </>}
    </ScrollView>
  );
}
