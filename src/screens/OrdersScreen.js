// Mes commandes : suivi, paiement (Wave, Orange Money ou crédit boutique), réception, retours, annulation et litige.
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { ScreenModal } from '../Sheet';
import PaymentPicker, { MOBILE_MONEY } from '../PaymentPicker';
import { Text, TextInput } from '../AppText';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Row, Title, date, money, s } from '../ui';
import { t } from '../i18n';
import SpeakButton from '../i18n/SpeakButton';
import { spokenNumber } from '../i18n/speech';
import { orderReceipt } from '../receipt';
import ReceiptSheet from '../receipt/ReceiptSheet';
import ProductThumb from '../ProductThumb';
import OrderHistory from '../OrderHistory';

const ORDER_TONE = { pending: 'amber', confirmed: 'blue', shipped: 'blue', delivered: 'green', cancelled: 'grey' };
const PAY = {
  solde: ['Payée', 'green'], partiel: ['Paiement partiel', 'blue'], en_cours: ['Paiement en cours', 'blue'],
  impaye: ['À payer', 'amber'], echec: ['Paiement échoué', 'red'], trop_percu: ['Trop-perçu', 'amber'],
  a_rembourser: ['À rembourser', 'red'], annule: ['Annulée', 'grey'],
};
// Moyens de paiement proposés aux boutiques : Mobile Money maintenant, ou crédit boutique (remboursé plus tard).
const METHODS = [...MOBILE_MONEY, 'credit'];
// Retours : motif, et si la marchandise revient chez le distributeur
const REASONS = [['casse', 'Casse'], ['perime', 'Périmé'], ['defaut', 'Défaut'], ['erreur', 'Erreur de livraison']];
const RETURN_TONE = { demande: 'amber', accepte: 'green', refuse: 'grey' };

export default function OrdersScreen() {
  const [orders, setOrders] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setOrders(await api('/boutique/orders/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const replace = (order) => { setOrders((list) => list.map((o) => (o.id === order.id ? order : o))); setOpen(order); };

  if (!orders && !error) return <Loading />;
  return (
    <>
      <ScrollView style={s.screen} contentContainerStyle={s.content}
        refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <ErrorText message={error} />
        {(orders || []).length === 0 && <Empty icon="receipt-outline" title={t('orders.empty')} text={t('orders.emptyText')} />}
        {(orders || []).map((o) => (
          <Pressable key={o.id} onPress={() => setOpen(o)} testID={`order-${o.id}`}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontWeight: '800', color: C.text }}>{t('orders.number', { id: o.id })}</Text>
                <Badge label={o.status_label} tone={ORDER_TONE[o.status]} />
              </View>
              <Text style={s.muted}>{o.supplier.name} · {date(o.date)} · {t('orders.productsCount', { count: o.items.length })}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, alignItems: 'center' }}>
                <Text style={{ fontWeight: '800', fontSize: 15 }}>{money(o.total)}</Text>
                {/* Commande annulée : le statut du haut suffit (pas deux « Annulée ») */}
                {o.status !== 'cancelled' && (
                  <Badge label={PAY[o.payment_status]?.[0] ?? o.payment_status} tone={PAY[o.payment_status]?.[1] ?? 'grey'} />
                )}
              </View>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
      {open && <OrderDetail order={open} onClose={() => setOpen(null)} onChange={replace} />}
    </>
  );
}

function OrderDetail({ order, onClose, onChange }) {
  const [mode, setMode] = useState(null); // pay | dispute | return | cancel
  const [cancelReasons, setCancelReasons] = useState([]);
  const [cancelReason, setCancelReason] = useState('');
  const [method, setMethod] = useState('wave');
  const [ret, setRet] = useState({ item: null, quantity: '1', reason: 'casse', expiry_date: '', note: '' });
  const returnable = order.returnable || {};
  const canReturn = order.status === 'delivered' && Object.values(returnable).some((n) => n > 0);
  const [amount, setAmount] = useState(String(Math.round(Number(order.balance))));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [credit, setCredit] = useState(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (mode === 'pay') api('/boutique/credit/').then(setCredit).catch(() => setCredit(null));
    if (mode === 'cancel' && !cancelReasons.length) {
      api('/boutique/order-options/').then((r) => setCancelReasons(r.cancel_reasons || [])).catch(() => setCancelReasons(['Autre']));
    }
  }, [mode]);

  const act = async (action, json) => {
    setBusy(true); setError(null);
    try {
      const updated = await api(`/boutique/orders/${order.id}/${action}/`, { method: 'POST', json });
      onChange(updated); setMode(null);
      if (action === 'return') {
        Alert.alert('Retour envoyé', 'Le distributeur va accepter ou refuser votre retour. Accepté, le montant est déduit de la commande.');
      }
      if (action === 'pay') {
        const last = updated.payments[0];
        if (last.method === 'credit') {
          Alert.alert('Commande payée à crédit', `${money(last.amount)} réglés au distributeur.\nÀ rembourser avant le ${date(last.due_date)} (onglet Crédit).`);
        } else {
          Alert.alert('Demande de paiement envoyée', `Validez le paiement de ${money(last.amount)} sur votre téléphone (${last.method_label}).\nRéférence : ${last.reference}`);
        }
      }
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const canPay = order.status !== 'cancelled' && Number(order.balance) > 0;

  return (
    <ScreenModal onClose={onClose}>
      <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: C.text }}>{t('orders.number', { id: order.id })}</Text>
          <Pressable onPress={onClose} hitSlop={10} testID="close-order"><Ionicons name="close" size={24} color={C.muted} /></Pressable>
        </View>
        <ErrorText message={error} />
        <Card>
          <Row label={t('orders.supplier')} value={order.supplier.name} />
          <Row label={t('orders.date')} value={date(order.date)} />
          <Row label={t('orders.status')} value={order.status_label} />
          {order.delivery_date ? <Row label={order.status === 'delivered' ? t('orders.deliveredOn') : 'Livraison prévue le'}
            value={date(order.delivery_date)} /> : null}
          {order.approval_status === 'a_valider' ? <Row label="Validation" value="En attente du fournisseur" /> : null}
          {order.status === 'cancelled' && order.cancel_reason ? <Row label="Motif" value={order.cancel_reason} /> : null}
          {order.backorder_units > 0 && order.status !== 'cancelled' ? <Row label="Reliquat à recevoir" value={`${order.backorder_units} unité(s)`} /> : null}
          {order.backorder_of ? <Row label="Reliquat de" value={`Commande n°${order.backorder_of}`} /> : null}
        </Card>
        <Card>
          <Title icon="cube-outline" right={<SpeakButton messageKey="speak.orderSummary" testID="speak-order" params={{
            id: order.id, status: order.status_label, total: spokenNumber(order.total), balance: spokenNumber(order.balance) }} />}>
            {t('orders.products')}
          </Title>
          {order.items.map((i) => (
            <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
              <ProductThumb src={i.thumbnail} name={i.name} size={32} />
              <Text style={{ flex: 1, color: C.text }}>{i.name} × {i.quantity}</Text>
              <Text style={{ fontWeight: '700', color: C.text }}>{money(i.total)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: C.bg, marginVertical: 6 }} />
          <Row label={t('orders.total')} value={money(order.total)} />
          <Row label={t('orders.paid')} value={money(order.paid)} />
          {Number(order.pending) > 0 && <Row label={t('orders.pendingPay')} value={money(order.pending)} />}
          <Row label={t('orders.balance')} value={money(order.balance)} />
        </Card>

        {order.payments.length > 0 && (
          <Card>
            <Title icon="card-outline">{t('orders.payments')}</Title>
            {order.payments.map((p) => (
              <View key={p.id} style={{ paddingVertical: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700' }}>{money(p.amount)} · {p.method_label}</Text>
                  <Badge label={p.status_label} tone={{ success: 'green', pending: 'amber', failed: 'red', refunded: 'grey' }[p.status]} />
                </View>
                <Text style={{ fontSize: 11, color: C.muted }}>{p.reference} · {date(p.created_at)}</Text>
              </View>
            ))}
          </Card>
        )}

        {mode === 'pay' && (
          <Card>
            <Title icon="card-outline">Comment payer ?</Title>
            <View style={{ marginBottom: 10 }}>
              <PaymentPicker methods={METHODS} value={method} onChange={setMethod} />
            </View>
            {method === 'credit' && <CreditHint credit={credit} amount={Number(amount)} />}
            <Text style={s.label}>Montant (FCFA)</Text>
            <TextInput style={s.input} keyboardType="number-pad" value={amount} onChangeText={setAmount} />
            <Button label={method === 'credit' ? `Payer ${money(amount)} à crédit` : `Payer ${money(amount)}`} icon="checkmark-circle-outline"
              style={{ marginTop: 10 }} busy={busy} disabled={!Number(amount)}
              onPress={() => act('pay', { method, amount: Number(amount) })} />
          </Card>
        )}
        {mode === 'cancel' && (
          <Card>
            <Title icon="close-circle-outline">Pourquoi annuler ?</Title>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {cancelReasons.map((r) => (
                <Pressable key={r} onPress={() => setCancelReason(r)} testID={`cancel-reason-${r}`}
                  style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1,
                    borderColor: cancelReason === r ? C.blue : C.border, backgroundColor: cancelReason === r ? C.bluePale : '#fff' }}>
                  <Text style={{ color: cancelReason === r ? C.blue : C.text, fontSize: 13 }}>{r}</Text>
                </Pressable>
              ))}
            </View>
            <Button label={t('orders.cancelYes')} kind="danger" style={{ marginTop: 10 }} busy={busy} disabled={!cancelReason}
              onPress={() => act('cancel', { reason: cancelReason })} testID="confirm-cancel" />
          </Card>
        )}
        {mode === 'dispute' && (
          <Card>
            <Title icon="alert-circle-outline">Signaler un problème</Title>
            <TextInput style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]} multiline value={text} onChangeText={setText}
              placeholder="Produit manquant, abîmé, erreur de prix…" />
            <Button label="Envoyer le signalement" kind="danger" style={{ marginTop: 10 }} busy={busy} disabled={!text.trim()}
              onPress={() => act('dispute', { description: text })} />
          </Card>
        )}
        {mode === 'return' && (
          <Card>
            <Title icon="return-down-back-outline">Retourner un produit</Title>
            <Text style={s.label}>Produit</Text>
            {order.items.filter((i) => (returnable[i.id] || 0) > 0).map((i) => (
              <Pressable key={i.id} onPress={() => setRet((r) => ({ ...r, item: i.id, quantity: '1' }))} testID={`return-item-${i.id}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, marginBottom: 4,
                  borderWidth: 1, borderColor: ret.item === i.id ? C.blue : C.border, backgroundColor: ret.item === i.id ? C.bluePale : '#fff' }}>
                <ProductThumb src={i.thumbnail} name={i.name} size={28} />
                <Text style={{ flex: 1, color: C.text }}>{i.name}</Text>
                <Text style={s.muted}>{returnable[i.id]} max</Text>
              </Pressable>
            ))}
            <Text style={[s.label, { marginTop: 8 }]}>Motif</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {REASONS.map(([key, label]) => (
                <Pressable key={key} onPress={() => setRet((r) => ({ ...r, reason: key }))} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10,
                  borderWidth: 1, borderColor: ret.reason === key ? C.blue : C.border, backgroundColor: ret.reason === key ? C.bluePale : '#fff' }}>
                  <Text style={{ fontWeight: '700', color: ret.reason === key ? C.blue : C.text }}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[s.label, { marginTop: 8 }]}>Quantité</Text>
            <TextInput style={s.input} keyboardType="number-pad" value={ret.quantity} onChangeText={(v) => setRet((r) => ({ ...r, quantity: v }))} />
            {ret.reason === 'perime' && <>
              <Text style={[s.label, { marginTop: 8 }]}>Date limite indiquée sur le produit (AAAA-MM-JJ, facultatif)</Text>
              <TextInput style={s.input} value={ret.expiry_date} onChangeText={(v) => setRet((r) => ({ ...r, expiry_date: v }))} placeholder="2026-10-15" />
            </>}
            <Text style={[s.label, { marginTop: 8 }]}>Précision (facultatif)</Text>
            <TextInput style={s.input} value={ret.note} onChangeText={(v) => setRet((r) => ({ ...r, note: v }))} placeholder="Bouteilles cassées au déchargement…" />
            <Button label="Envoyer la demande de retour" icon="return-down-back" style={{ marginTop: 10 }} busy={busy}
              disabled={!ret.item || !Number(ret.quantity)}
              onPress={() => act('return', { item: ret.item, quantity: Number(ret.quantity), reason: ret.reason,
                expiry_date: ret.expiry_date || null, note: ret.note })} />
          </Card>
        )}
        {(order.returns || []).length > 0 && (
          <Card>
            <Title icon="return-down-back-outline">Retours</Title>
            {order.returns.map((r) => (
              <View key={r.id} style={{ paddingVertical: 6, gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ flex: 1, fontWeight: '700', color: C.text }}>{r.quantity} × {r.product}</Text>
                  <Badge label={r.status_label} tone={RETURN_TONE[r.status]} />
                </View>
                <Text style={{ fontSize: 12, color: C.muted }}>
                  {r.reason_label}{r.status === 'accepte' ? ` · avoir de ${money(r.credit_amount)}` : ''}{r.decision_note ? ` · ${r.decision_note}` : ''}
                </Text>
              </View>
            ))}
          </Card>
        )}
        {order.disputes.length > 0 && (
          <Card>
            <Title icon="alert-circle-outline">Litiges</Title>
            {order.disputes.map((d) => <Text key={d.id} style={s.muted}>• {d.description} ({d.status.replace('_', ' ')})</Text>)}
          </Card>
        )}

        <OrderHistory path={`/boutique/orders/${order.id}/history/`} version={`${order.status}-${order.paid}`} />

        <View style={{ gap: 10 }}>
          {canPay && mode !== 'pay' && <Button label={t('orders.pay')} icon="card" onPress={() => setMode('pay')} />}
          <Button label={t('orders.share')} icon="logo-whatsapp" kind="ghost" onPress={() => setSharing(true)} testID="share-receipt" />
          {['pending', 'confirmed', 'shipped'].includes(order.status) && (
            <Button label={t('orders.received')} icon="checkmark-done-circle" kind="ghost" busy={busy} onPress={() => act('confirm-delivery')} />
          )}
          {canReturn && mode !== 'return' && (
            <Button label="Retourner un produit" icon="return-down-back" kind="ghost" onPress={() => setMode('return')} testID="start-return" />
          )}
          {order.status !== 'cancelled' && mode !== 'dispute' && (
            <Button label={t('orders.report')} icon="alert-circle" kind="ghost" onPress={() => setMode('dispute')} />
          )}
          {order.status === 'pending' && (
            mode !== 'cancel' && <Button label={t('orders.cancel')} icon="close-circle" kind="ghost" busy={busy} onPress={() => setMode('cancel')} testID="start-cancel" />
          )}
        </View>
      </ScrollView>
      <ReceiptSheet visible={sharing} onClose={() => setSharing(false)} build={(lang) => orderReceipt(lang, order)}
        phone={order.supplier.phone} contacts={[{ label: t('receipt.supplierPhone'), phone: order.supplier.phone, icon: 'business' }]}
        speakKey="speak.orderSummary" speakParams={{ id: order.id, status: order.status_label,
          total: spokenNumber(order.total), balance: spokenNumber(order.balance) }} />
    </ScreenModal>
  );
}

// Ce que le crédit boutique permet pour ce paiement (plafond, échéance, blocage).
function CreditHint({ credit, amount }) {
  if (!credit) return <Text style={[s.muted, { marginBottom: 8 }]}>Chargement de votre crédit…</Text>;
  if (credit.status === 'aucun') {
    return <Text style={{ color: C.amber, backgroundColor: C.amberBg, padding: 10, borderRadius: 10, fontSize: 13, marginBottom: 10 }}>
      Vous n'avez pas encore de crédit boutique. Demandez-le depuis l'onglet Crédit.</Text>;
  }
  const blocked = credit.block_reason || amount > Number(credit.available);
  return (
    <View style={{ backgroundColor: blocked ? C.redBg : C.greenBg, padding: 10, borderRadius: 10, marginBottom: 10, gap: 2 }}>
      <Text style={{ fontWeight: '700', color: blocked ? C.red : C.green }}>Crédit disponible : {money(credit.available)}</Text>
      <Text style={{ fontSize: 12, color: blocked ? C.red : C.green }}>
        {credit.block_reason || (amount > Number(credit.available)
          ? 'Montant supérieur à votre crédit disponible.'
          : `Le distributeur est payé tout de suite. Vous remboursez par Wave ou Orange Money sous ${credit.term_days} jours.`)}
      </Text>
    </View>
  );
}
