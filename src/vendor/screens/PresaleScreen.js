// Onglet « Commander » du commercial : prévente. Il choisit une boutique de son secteur, compose la commande au
// prix de cette boutique (tarif de sa catégorie, promotions), l'envoie au distributeur, qui livre ensuite.
// Hors ligne : la commande part au retour du réseau (file d'envoi, sans doublon).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { ScreenModal } from '../../Sheet';
import useBack from '../../useBack';
import PaymentPicker, { MOBILE_MONEY } from '../../PaymentPicker';
import { Text, TextInput } from '../../AppText';
import { joinParts } from '../../format';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Title, date, money, s } from '../../ui';
import AppHeader from '../ui/AppHeader';
import Segmented from '../ui/Segmented';
import { PALETTE } from '../ui/theme';
import ProductThumb from '../../ProductThumb';
import OrderHistory from '../../OrderHistory';
import { cachedGet } from '../../offline/cache';
import { submit as sendOrQueue } from '../../offline/queue';

const ORDER_TONE = { pending: 'amber', confirmed: 'blue', shipped: 'blue', delivered: 'green', cancelled: 'grey' };

export default function PresaleScreen() {
  const [tab, setTab] = useState('new');
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.bg }}>
      <AppHeader title="Commander" subtitle={tab === 'new' ? 'Prendre la commande d’une boutique' : 'Commandes prises ces 60 derniers jours'}>
        <Segmented options={[{ value: 'new', label: 'Nouvelle commande' }, { value: 'list', label: 'Mes commandes' }]} value={tab} onChange={setTab} />
      </AppHeader>
      {tab === 'new' ? <NewOrder onDone={() => setTab('list')} /> : <MyOrders />}
    </View>
  );
}

function NewOrder({ onDone }) {
  const [shops, setShops] = useState(null);
  const [search, setSearch] = useState('');
  const [shop, setShop] = useState(null);
  useBack(Boolean(shop), () => setShop(null));  // retour Android : revenir à la liste des boutiques
  const [catalog, setCatalog] = useState(null);
  const [distributor, setDistributor] = useState(null);  // vendeur-livreur lié à plusieurs distributeurs : celui choisi
  const [cart, setCart] = useState({});
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    cachedGet('vendor-shops', () => api('/mobile-vendor/shops/')).then((r) => setShops(r.data)).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!shop) return;
    setCatalog(null); setCart({});
    const q = distributor ? `&distributor=${distributor}` : '';
    cachedGet(`vendor-catalog-${shop.id}-${distributor || 'principal'}`, () => api(`/mobile-vendor/catalog/?shop=${shop.id}${q}`))
      .then((r) => setCatalog(r.data)).catch((e) => setError(e.message));
  }, [shop, distributor]);

  const products = catalog?.products || [];
  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const lines = Object.entries(cart).filter(([id, q]) => q > 0 && byId[id]);
  const total = lines.reduce((sum, [id, q]) => sum + Number(byId[id].price) * q, 0);
  const setQty = (p, q) => setCart((c) => ({ ...c, [p.id]: Math.max(0, Math.min(p.stock, q)) }));

  const send = async () => {
    setBusy(true); setError(null);
    try {
      const res = await sendOrQueue('presale', { shop: shop.id, distributor: catalog?.distributor?.id, notes, items: lines.map(([id, q]) => ({ variant: Number(id), quantity: q })) },
        `Prévente · ${shop.name} (${money(total)})`);
      const name = shop.name;
      setCart({}); setNotes(''); setShop(null);
      if (res.sent) {
        Alert.alert('Commande envoyée', `Commande n°${res.result.id} de ${money(res.result.total)} pour ${name}, transmise à ${catalog.distributor.name}.`,
          [{ text: 'Voir mes commandes', onPress: onDone }, { text: 'OK' }]);
      } else {
        Alert.alert('Commande enregistrée hors ligne', `Commande pour ${name} : elle partira au retour du réseau.`);
      }
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!shop) {
    const visible = (shops || []).filter((x) => !search || `${x.name} ${x.owner} ${x.quartier} ${x.phone}`.toLowerCase().includes(search.toLowerCase()));
    return (
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <MyMonth />
        <ErrorText message={error} />
        <TextInput style={s.input} placeholder="Rechercher une boutique (nom, gérant, quartier, téléphone)" value={search} onChangeText={setSearch} testID="presale-search" />
        {!shops ? <Loading /> : visible.length === 0 ? <Empty icon="storefront-outline" title="Aucune boutique" text="Les boutiques de votre secteur apparaissent ici." /> :
          visible.slice(0, 60).map((x) => (
            <Pressable key={x.id} onPress={() => { setShop(x); setCart({}); }} testID={`presale-shop-${x.id}`}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Ionicons name="storefront" size={24} color={C.blue} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: C.text }}>{x.name}</Text>
                  <Text style={s.muted}>{joinParts([x.owner, joinParts([x.quartier, x.commune])], ' · ')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.soft} />
              </Card>
            </Pressable>
          ))}
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: 170 }]}>
        <Pressable onPress={() => setShop(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name="chevron-back" size={16} color={C.blue} /><Text style={{ color: C.blue, fontWeight: '600' }}>Boutiques</Text>
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>{shop.name}</Text>
        {catalog?.distributors?.length > 1 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {catalog.distributors.map((d) => {
              const on = d.id === catalog.distributor.id;
              return (
                <Pressable key={d.id} onPress={() => setDistributor(d.id)} testID={`presale-distributor-${d.id}`}
                  style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1,
                    borderColor: on ? C.blue : C.border, backgroundColor: on ? C.bluePale : '#fff' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: on ? C.blue : C.text }}>{d.name}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {catalog && <Text style={s.muted}>Livrée par {catalog.distributor.name} · prix de cette boutique, promotions comprises</Text>}
        <ErrorText message={error} />
        <ShopSheet shopId={shop.id} onPrefill={(items) => setCart(Object.fromEntries(items.map((i) => [i.variant, i.quantity])))}
          onAdd={(variant) => setCart((c) => ({ ...c, [variant]: (c[variant] || 0) + 1 }))} />
        {!catalog ? <Loading /> : products.length === 0 ? <Empty icon="cube-outline" title="Aucun produit en stock chez votre distributeur" /> : (
          <Card>
            <Title icon="pricetags-outline">Produits</Title>
            {products.map((p) => {
              const q = cart[p.id] || 0;
              return (
                <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderColor: C.bg }}>
                  <ProductThumb src={p.thumbnail} name={p.product} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: C.text }}>{p.product} {p.format}</Text>
                    <Text style={s.muted}>
                      {Number(p.base_price) > Number(p.price) && <Text style={{ textDecorationLine: 'line-through' }}>{money(p.base_price)} </Text>}
                      {money(p.price)} · {p.stock} en stock
                    </Text>
                    {(p.promotions || []).length > 0 && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
                        {p.promotions.map((pr) => <Badge key={pr.id} label={pr.label} tone="green" />)}
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable onPress={() => setQty(p, q - 1)} hitSlop={8}><Ionicons name="remove-circle-outline" size={28} color={q ? C.blue : C.soft} /></Pressable>
                    <Text style={{ minWidth: 28, textAlign: 'center', fontWeight: '800', fontSize: 15 }}>{q}</Text>
                    <Pressable onPress={() => setQty(p, q + 1)} hitSlop={8} testID={`presale-add-${p.id}`}><Ionicons name="add-circle" size={28} color={C.blue} /></Pressable>
                  </View>
                </View>
              );
            })}
          </Card>
        )}
        {lines.length > 0 && (
          <View>
            <Text style={s.label}>Note pour la livraison (facultatif)</Text>
            <TextInput style={s.input} value={notes} onChangeText={setNotes} placeholder="Livrer avant midi, payer à la livraison…" />
          </View>
        )}
      </ScrollView>
      {lines.length > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={s.muted}>{lines.reduce((n, [, q]) => n + q, 0)} article(s)</Text>
            <Text style={{ fontWeight: '800', fontSize: 16, color: C.text }}>{money(total)}</Text>
          </View>
          <Text style={[s.muted, { fontSize: 11, marginBottom: 8 }]}>Montant final (paliers, produits offerts) calculé à l'envoi.</Text>
          <Button label="Envoyer la commande" icon="send" onPress={send} busy={busy} testID="presale-send" />
        </View>
      )}
    </View>
  );
}

function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [collecting, setCollecting] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [following, setFollowing] = useState(null);  // commande dont on affiche le suivi
  const load = useCallback(async () => {
    try { setOrders(await api('/mobile-vendor/orders/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!orders && !error) return <Loading />;
  return (
    <ScrollView contentContainerStyle={s.content}
      refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <ErrorText message={error} />
      {collecting && <CollectModal order={{ id: collecting.id, balance: collecting.balance, shop: collecting.shop.name }}
        onClose={() => setCollecting(null)} onDone={() => { setCollecting(null); load(); }} />}
      {(orders || []).length === 0 && <Empty icon="receipt-outline" title="Aucune commande prise" text="Les commandes que vous prenez pour vos boutiques apparaissent ici, avec leur avancement." />}
      {(orders || []).map((o) => (
        <Card key={o.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontWeight: '800', color: C.text, flex: 1 }}>{o.shop.name}</Text>
            <Badge label={o.status_label} tone={ORDER_TONE[o.status]} />
          </View>
          <Text style={s.muted}>Commande n°{o.id} · {date(o.date)} · {o.items.length} produit(s)</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
            <Text style={{ fontWeight: '800' }}>{money(o.total)}</Text>
            {Number(o.balance) > 0 && o.status !== 'cancelled' && <Text style={{ color: C.amber, fontWeight: '700' }}>Reste {money(o.balance)}</Text>}
          </View>
          {Number(o.balance) > 0 && o.status !== 'cancelled' && (
            <Button label="Encaisser" icon="cash-outline" kind="ghost" style={{ marginTop: 8 }} onPress={() => setCollecting(o)} testID={`collect-${o.id}`} />
          )}
          <Button label={following === o.id ? 'Masquer le suivi' : 'Suivi de la commande'} icon="git-commit-outline" kind="ghost"
            style={{ marginTop: 8 }} onPress={() => setFollowing(following === o.id ? null : o.id)} testID={`follow-${o.id}`} />
          {following === o.id && <OrderHistory path={`/mobile-vendor/orders/${o.id}/history/`} version={o.status} />}
        </Card>
      ))}
    </ScrollView>
  );
}

// ─── Mon mois : objectif, rang dans l'équipe, commission ─────────────────────
function MyMonth() {
  const [m, setM] = useState(null);
  useFocusEffect(useCallback(() => {
    cachedGet('vendor-month', () => api('/mobile-vendor/performance/')).then((r) => setM(r.data)).catch(() => {});
  }, []));
  if (!m) return null;
  const ca = m.targets.find((t) => t.metric === 'ca');
  return (
    <Card style={{ backgroundColor: C.blueDeep, borderWidth: 0 }}>
      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700' }}>MON MOIS · encore {m.days_left} jour(s)</Text>
      <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 2 }}>{money(m.ca)} vendus</Text>
      {ca ? (
        <>
          <View style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 4, marginTop: 8 }}>
            <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, ca.percent || 0)}%`, backgroundColor: (ca.projection_percent ?? ca.percent) >= 100 ? '#4ADE80' : '#FBBF24' }} />
          </View>
          <Text style={{ color: '#fff', fontSize: 13, marginTop: 6 }}>
            {Math.round(ca.percent || 0)} % de l'objectif ({money(ca.goal)}) · il manque {money(Math.max(0, ca.goal - ca.done))}
          </Text>
          {ca.projection_percent != null && <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>À ce rythme : {Math.round(ca.projection_percent)} % en fin de mois</Text>}
        </>
      ) : <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 4 }}>Pas d'objectif fixé ce mois-ci.</Text>}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
        {m.rank && <Text style={{ color: '#fff', fontWeight: '700' }}>🏆 {m.rank}{m.rank === 1 ? 'er' : 'e'} sur {m.team_size}</Text>}
        {m.rate > 0 && <Text style={{ color: '#fff', fontWeight: '700' }}>Commission : {money(m.commission)}</Text>}
      </View>
      {m.targets.filter((t) => t.metric !== 'ca').map((t) => (
        <Text key={t.metric + (t.product || '')} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 4 }}>
          {t.label}{t.product ? ` · ${t.product}` : ''} : {Math.round(t.done)} / {Math.round(t.goal)} ({Math.round(t.percent || 0)} %)
        </Text>
      ))}
    </Card>
  );
}

// ─── Fiche boutique : avant d'entrer ─────────────────────────────────────────
function ShopSheet({ shopId, onPrefill, onAdd }) {
  const [d, setD] = useState(null);
  const [collecting, setCollecting] = useState(null);
  const load = useCallback(() => {
    cachedGet(`vendor-shop-${shopId}`, () => api(`/mobile-vendor/shops/${shopId}/`)).then((r) => setD(r.data)).catch(() => {});
  }, [shopId]);
  useEffect(() => { load(); }, [load]);
  if (!d) return null;
  const usualInStock = d.usual.filter((u) => u.in_stock && u.quantity > 0);
  return (
    <>
      {(d.unpaid.length > 0 || d.credit?.block_reason) && (
        <Card style={{ borderColor: C.amber }}>
          <Title icon="alert-circle-outline">Reste à encaisser : {money(d.unpaid_total)}</Title>
          {d.credit?.block_reason ? <Text style={[s.muted, { color: C.red, marginBottom: 6 }]}>Crédit bloqué : {d.credit.block_reason}</Text> : null}
          {d.unpaid.map((u) => (
            <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderColor: C.bg }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: C.text }}>Commande n°{u.id} · {money(u.balance)}</Text>
                <Text style={s.muted}>{u.supplier} · il y a {u.days} jour(s)</Text>
              </View>
              {u.can_collect && <Button label="Encaisser" kind="ghost" style={{ paddingVertical: 6 }} onPress={() => setCollecting(u)} testID={`collect-unpaid-${u.id}`} />}
            </View>
          ))}
        </Card>
      )}
      {usualInStock.length > 0 && (
        <Card>
          <Title icon="repeat-outline">Commande habituelle</Title>
          {usualInStock.slice(0, 6).map((u) => (
            <Text key={u.variant} style={[s.muted, { marginBottom: 2 }]}>• {u.quantity} × {u.product} <Text style={{ fontSize: 11 }}>(pris {u.times} fois)</Text></Text>
          ))}
          <Button label="Reprendre la commande habituelle" icon="refresh" style={{ marginTop: 8 }} onPress={() => onPrefill(usualInStock)} testID="prefill-usual" />
        </Card>
      )}
      {d.to_push.length > 0 && (
        <Card>
          <Title icon="bulb-outline">À proposer</Title>
          {d.to_push.slice(0, 5).map((p) => (
            <View key={p.variant} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderColor: C.bg }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: C.text }}>{p.product} · {money(p.price)}</Text>
                {p.reasons.map((r) => <Text key={r} style={{ fontSize: 12, color: C.muted }}>{r}</Text>)}
              </View>
              <Pressable onPress={() => onAdd(p.variant)} hitSlop={8} testID={`push-${p.variant}`}><Ionicons name="add-circle" size={28} color={C.blue} /></Pressable>
            </View>
          ))}
        </Card>
      )}
      {d.last_orders.length > 0 && (
        <Card>
          <Title icon="time-outline">Dernières commandes</Title>
          {d.last_orders.slice(0, 3).map((o) => (
            <View key={o.id} style={{ paddingVertical: 4 }}>
              <Text style={{ fontWeight: '700', color: C.text }}>{date(o.date)} · {money(o.total)} <Text style={{ fontWeight: '400', color: C.muted }}>({o.status_label})</Text></Text>
              <Text style={{ fontSize: 12, color: C.muted }} numberOfLines={2}>{o.items.join(', ')}</Text>
            </View>
          ))}
        </Card>
      )}
      {collecting && <CollectModal order={{ id: collecting.id, balance: collecting.balance, shop: d.shop.name }}
        onClose={() => setCollecting(null)} onDone={() => { setCollecting(null); load(); }} />}
    </>
  );
}

// ─── Encaisser : espèces, Wave ou Orange Money ───────────────────────────────
function CollectModal({ order, onClose, onDone }) {
  const [method, setMethod] = useState('especes');
  const [amount, setAmount] = useState(String(Math.round(Number(order.balance))));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const res = await sendOrQueue('payment', { order: order.id, method, amount: Number(amount) },
        `Encaissement · ${order.shop} (${money(amount)})`);
      if (!res.sent) {
        Alert.alert('Encaissement enregistré hors ligne', 'Il sera transmis au retour du réseau.');
      } else if (method === 'especes') {
        Alert.alert('Encaissement enregistré', `${money(res.result.amount)} reçus en espèces. Reste à payer : ${money(res.result.balance)}.`);
      } else {
        Alert.alert('Demande envoyée', `Le client valide ${money(res.result.amount)} sur son téléphone (${res.result.method_label}).\nRéférence : ${res.result.reference}`);
      }
      onDone();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <ScreenModal onClose={onClose}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: C.text }}>Encaisser</Text>
          <Pressable onPress={onClose} hitSlop={10}><Ionicons name="close" size={24} color={C.muted} /></Pressable>
        </View>
        <Text style={s.muted}>{order.shop} · commande n°{order.id} · reste {money(order.balance)}</Text>
        <ErrorText message={error} />
        <PaymentPicker methods={['especes', ...MOBILE_MONEY]} value={method} onChange={setMethod} testIDPrefix="collect-method" />
        <Text style={s.label}>Montant (FCFA)</Text>
        <TextInput style={s.input} keyboardType="number-pad" value={amount} onChangeText={setAmount} testID="collect-amount" />
        <Text style={[s.muted, { fontSize: 12 }]}>
          {method === 'especes' ? "L'argent reçu est enregistré tout de suite et déduit du reste à payer." : 'Le client reçoit une demande de paiement à valider sur son téléphone.'}
        </Text>
        <Button label={`Encaisser ${money(amount)}`} icon="checkmark-circle-outline" busy={busy} disabled={!Number(amount)} onPress={submit} testID="collect-submit" />
      </ScrollView>
    </ScreenModal>
  );
}
