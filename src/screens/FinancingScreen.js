// Financement de stock : éligibilité (LanfiaScore), demande auprès d'un partenaire, suivi des dossiers.
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../AppText';
import { useFocusEffect } from '@react-navigation/native';

import { api } from '../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Row, Title, date, money, s } from '../ui';

const STATUS_TONE = { preparation: 'blue', transmis: 'blue', approuve: 'green', decaisse: 'green', rembourse: 'grey', refuse: 'red', suspendu: 'amber' };

export default function FinancingScreen() {
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api('/boutique/financing/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const request = async () => {
    setBusy(true); setError(null); setMessage(null);
    try {
      await api('/boutique/financing/', { method: 'POST', json: { amount: Number(amount) } });
      setMessage(data?.eligible
        ? 'Demande envoyée. Votre dossier est en préparation : vous serez informé de la réponse du partenaire.'
        : 'Demande envoyée. Votre gestionnaire va l\'étudier et vous recontacter.');
      setAmount('');
      load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!data && !error) return <Loading />;
  const pending = data?.dossiers?.some((d) => ['preparation', 'transmis'].includes(d.status));
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}
      refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <ErrorText message={error} />
      {message && <Text style={{ color: C.green, backgroundColor: C.greenBg, padding: 10, borderRadius: 10 }}>{message}</Text>}
      {data && <>
        <Card>
          <Title icon="cash-outline" right={<Badge label={data.eligible ? 'Éligible' : 'Pas encore'} tone={data.eligible ? 'green' : 'amber'} />}>
            Financer mon stock
          </Title>
          <Text style={s.muted}>{data.reason}</Text>
          <Row label="Mon LanfiaScore" value={`${data.score}/100 (classe ${data.grade})`} />
          {data.eligible && <Row label="Montant maximum" value={money(data.ceiling)} />}
          {data.partners.map((p) => (
            <Text key={p.id} style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
              {p.name} : environ {p.monthly_rate} % par mois, jusqu'à {p.max_duration_days} jours.
            </Text>
          ))}
          {!pending && (
            <View style={{ marginTop: 12 }}>
              {!data.eligible && <Text style={[s.muted, { marginBottom: 8 }]}>Vous pouvez quand même faire une demande : votre gestionnaire l'étudiera.</Text>}
              <Text style={s.label}>Montant souhaité (FCFA)</Text>
              <TextInput style={[s.input, { fontSize: 22, fontWeight: '800' }]} keyboardType="number-pad" value={amount} onChangeText={setAmount}
                placeholder={data.eligible ? `max ${Math.round(Number(data.ceiling))}` : '100000'} testID="financing-amount" />
              <Button label="Demander un financement" icon="paper-plane-outline" style={{ marginTop: 10 }} busy={busy}
                disabled={!Number(amount)} onPress={request} />
            </View>
          )}
          {pending && <Text style={[s.muted, { marginTop: 8 }]}>Une demande est déjà en cours d'étude.</Text>}
          <Text style={{ fontSize: 11, color: C.soft, marginTop: 10 }}>
            Le financement est accordé par un partenaire agréé (banque ou microfinance), qui décide seul. LanfiaLink transmet votre dossier.
          </Text>
        </Card>

        <Card>
          <Title icon="folder-open-outline">Mes dossiers</Title>
          {data.dossiers.length === 0 ? <Empty icon="folder-outline" title="Aucune demande" /> :
            data.dossiers.map((d) => (
              <View key={d.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.bg }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700' }}>{money(d.requested_amount)}</Text>
                  <Badge label={d.is_late ? 'En retard' : d.status_label} tone={d.is_late ? 'red' : STATUS_TONE[d.status]} />
                </View>
                <Text style={s.muted}>{d.partner || 'Partenaire à désigner'} · mis à jour le {date(d.updated_at)}</Text>
                {Number(d.approved_amount) > 0 && <Text style={s.muted}>Accordé {money(d.approved_amount)} · remboursé {money(d.repaid_amount)}{d.due_date ? ` · échéance ${date(d.due_date)}` : ''}</Text>}
              </View>
            ))}
        </Card>
      </>}
    </ScrollView>
  );
}
