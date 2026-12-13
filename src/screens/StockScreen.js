// Mon stock : ce que mes commandes livrées m'ont apporté, ce que j'ai vendu, ce qui me reste.
// Une vente déclarée ici fait baisser le stock (et entre dans le journal de la boutique).
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { BottomSheet } from '../Sheet';
import { Text, TextInput } from '../AppText';
import { useFocusEffect } from '@react-navigation/native';

import { api } from '../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Row, Title, date, money, s } from '../ui';
import ProductThumb from '../ProductThumb';

export default function StockScreen() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selling, setSelling] = useState(null);

  const load = useCallback(async () => {
    try { setData(await api('/boutique/stock/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!data && !error) return <Loading />;
  const items = data?.items ?? [];
  return (
    <>
      <ScrollView style={s.screen} contentContainerStyle={s.content}
        refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <ErrorText message={error} />
        {data && (
          <Card>
            <Title icon="cube-outline">Mon stock</Title>
            <Row label="Unités en stock" value={String(data.totals.units)} />
            <Row label="Valeur" value={money(data.totals.value)} />
            <Row label="Produits" value={String(data.totals.products)} />
          </Card>
        )}
        {items.length === 0 && (
          <Empty icon="cube-outline" title="Aucun stock pour l'instant"
            text="Votre stock se remplit quand vous confirmez la réception d'une commande." />
        )}
        {items.map((i) => (
          <Card key={i.variant}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <ProductThumb src={i.thumbnail} name={i.product} size={40} />
              <Text style={{ fontWeight: '800', color: C.text, flex: 1 }}>{i.product} {i.format}</Text>
              <Badge label={`${i.stock} en stock`} tone={i.stock === 0 ? 'red' : i.low ? 'amber' : 'green'} />
            </View>
            <Text style={s.muted}>Reçu : {i.received} · Vendu : {i.sold} · {money(i.price)} l'unité</Text>
            <Button label="Déclarer une vente" icon="cash-outline" kind="secondary" disabled={i.stock === 0}
              onPress={() => setSelling(i)} style={{ marginTop: 8 }} />
          </Card>
        ))}
        {data?.movements?.length > 0 && (
          <Card>
            <Title icon="swap-vertical-outline">Derniers mouvements</Title>
            {data.movements.slice(0, 10).map((m, idx) => (
              <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                <ProductThumb src={m.thumbnail} name={m.product} size={24} />
                <Text style={[s.muted, { flex: 1 }]}>{date(m.date)} · {m.product}
                  {m.origin && m.origin !== 'Saisie manuelle' ? ` · ${m.origin}` : m.reason ? ` · ${m.reason}` : ''}</Text>
                <Text style={{ fontWeight: '800', color: m.type === 'entree' ? C.green : C.red }}>
                  {m.type === 'entree' ? '+' : '−'}{m.quantity}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
      {selling && <SaleSheet item={selling} onClose={() => setSelling(null)} onDone={(fresh) => { setData(fresh); setSelling(null); }} />}
    </>
  );
}

function SaleSheet({ item, onClose, onDone }) {
  const [quantity, setQuantity] = useState('1');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const n = parseInt(quantity, 10);
    if (!n || n <= 0 || n > item.stock) { Alert.alert('Quantité', `Entre 1 et ${item.stock}.`); return; }
    setBusy(true);
    try {
      onDone(await api('/boutique/stock/sale/', { method: 'POST', json: { variant: item.variant, quantity: n } }));
    } catch (e) { Alert.alert('Vente', e.message); } finally { setBusy(false); }
  };
  return (
    <BottomSheet onClose={onClose}>
      <View>
        <Text style={{ fontWeight: '800', fontSize: 16, color: C.text }}>Vente : {item.product}</Text>
        <Text style={[s.muted, { marginBottom: 10 }]}>{item.stock} en stock · {money(item.price)} l'unité</Text>
        <TextInput value={quantity} onChangeText={setQuantity} keyboardType="number-pad" style={s.input}
          accessibilityLabel="Quantité vendue" />
        <Text style={[s.muted, { marginVertical: 8 }]}>Total : {money((parseInt(quantity, 10) || 0) * Number(item.price))}</Text>
        <Button label="Enregistrer la vente" icon="checkmark-circle-outline" onPress={submit} busy={busy} />
      </View>
    </BottomSheet>
  );
}
