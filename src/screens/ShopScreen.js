// Commander : choisir un distributeur, voir ses règles (minimum, frais, jours de livraison), composer le panier depuis
// son catalogue, envoyer la commande. « Livraison partielle » : on peut demander plus que le stock, le reste est un
// reliquat livré plus tard.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { Text, TextInput } from '../AppText';
import { joinParts } from '../format';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../api';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, Title, money, s } from '../ui';
import { t } from '../i18n';
import SpeakButton from '../i18n/SpeakButton';
import { speak, spokenNumber } from '../i18n/speech';
import { orderReceipt } from '../receipt';
import ReceiptSheet from '../receipt/ReceiptSheet';
import { cachedGet } from '../offline/cache';
import { pendingOrderQty, submit as sendOrQueue, useOfflineStatus } from '../offline/queue';
import ProductThumb from '../ProductThumb';
import SupplierCard from '../SupplierCard';
import useBack from '../useBack';

export default function ShopScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const [suppliers, setSuppliers] = useState(null);
  const [supplier, setSupplier] = useState(null);
  useBack(Boolean(supplier), () => setSupplier(null));  // retour Android : revenir à la liste des distributeurs
  const [rawCatalog, setCatalog] = useState([]);
  const { queue: offlineQueue, pending: pendingCount } = useOfflineStatus();
  const [cart, setCart] = useState({}); // { variantId: quantity }
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [receipt, setReceipt] = useState(null); // { order, supplier } : reçu proposé après la commande
  const [myShop, setMyShop] = useState(null);
  const [rules, setRules] = useState(null);      // règles de commande du fournisseur choisi
  const [partial, setPartial] = useState(false); // accepter un reliquat si le stock manque

  useEffect(() => {
    // Distributeurs et catalogues gardés en cache : on peut préparer et envoyer une commande hors ligne.
    cachedGet('suppliers', () => api('/boutique/suppliers/')).then((r) => setSuppliers(r.data)).catch((e) => setError(e.message));
    cachedGet('boutique-me', () => api('/boutique/me/')).then((r) => setMyShop(r.data.shop)).catch(() => {});
  }, []);

  // Distributeur touché depuis l'accueil : ouvrir directement son catalogue
  useEffect(() => {
    const id = route.params?.supplierId;
    if (!id || !suppliers) return;
    const chosen = suppliers.find((x) => x.id === id);
    if (chosen) { setSupplier(chosen); setCart({}); }
    navigation.setParams({ supplierId: undefined });
  }, [route.params?.supplierId, suppliers, navigation]);

  // Réassort proposé depuis l'accueil : présélectionne le distributeur et les quantités
  useEffect(() => {
    const prefill = route.params?.prefill;
    if (!prefill?.length || !suppliers) return;
    const first = suppliers.find((x) => x.id === prefill[0].supplier);
    if (first) {
      setSupplier(first);
      setCart(Object.fromEntries(prefill.filter((p) => p.supplier === first.id).map((p) => [p.variant, p.quantity || 1])));
    }
    navigation.setParams({ prefill: undefined });
  }, [route.params?.prefill, suppliers, navigation]);

  useEffect(() => {
    setRules(null); setPartial(false);
    if (!supplier) return;
    cachedGet(`order-options-${supplier.id}`, () => api(`/boutique/order-options/?supplier=${supplier.id}`))
      .then((r) => setRules(r.data.rules)).catch(() => {});
  }, [supplier]);

  const loadCatalog = useCallback(async () => {
    if (!supplier) return;
    try {
      const { data } = await cachedGet(`catalog-${supplier.id}`, () => api(`/boutique/catalog/?supplier=${supplier.id}`));
      setCatalog(data);
    } catch (e) { setError(e.message); }
  }, [supplier]);
  useEffect(() => { loadCatalog(); }, [loadCatalog, pendingCount === 0]);

  // Stock du distributeur moins les commandes pas encore envoyées (hors ligne).
  const catalog = useMemo(
    () => rawCatalog.map((v) => ({ ...v, stock: Math.max(0, v.stock - pendingOrderQty(offlineQueue, v.id)) })),
    [rawCatalog, offlineQueue],
  );

  const byId = useMemo(() => Object.fromEntries(catalog.map((v) => [v.id, v])), [catalog]);
  const lines = Object.entries(cart).filter(([id, q]) => q > 0 && byId[id]);
  const total = lines.reduce((sum, [id, q]) => sum + Number(byId[id].price) * q, 0);
  // Produit épuisé : masqué, sauf livraison partielle acceptée (il se commande alors en reliquat) ou déjà au panier
  const visible = catalog.filter((v) => (v.stock > 0 || partial || cart[v.id] > 0)
    && (!search || `${v.product} ${v.format}`.toLowerCase().includes(search.toLowerCase())));
  const groups = visible.reduce((acc, v) => ({ ...acc, [v.category]: [...(acc[v.category] || []), v] }), {});

  const setQty = (variant, qty) => setCart((c) => ({ ...c, [variant.id]: Math.max(0, partial ? qty : Math.min(variant.stock, qty)) }));
  const owed = lines.reduce((n, [id, q]) => n + Math.max(0, q - byId[id].stock), 0);
  const fee = rules && rules.delivery_fee && !(rules.free_delivery_from && total >= rules.free_delivery_from) ? rules.delivery_fee : 0;
  const belowMin = rules && rules.min_amount && total < rules.min_amount;
  const ruleLines = rules ? [
    rules.min_amount ? `Commande minimum : ${money(rules.min_amount)}` : null,
    rules.delivery_fee ? `Livraison : ${money(rules.delivery_fee)}${rules.free_delivery_from ? `, offerte dès ${money(rules.free_delivery_from)}` : ''}` : null,
    rules.delivery_days?.length ? `Livre le ${rules.delivery_days.join(', ')}${rules.next_delivery ? ` (prochaine livraison le ${new Date(rules.next_delivery).toLocaleDateString('fr-FR')})` : ''}` : null,
    rules.approval_threshold ? `Au-delà de ${money(rules.approval_threshold)}, la commande est validée par le distributeur avant envoi` : null,
    rules.block_unpaid_days ? `Pas de nouvelle commande avec un impayé de plus de ${rules.block_unpaid_days} jours` : null,
  ].filter(Boolean) : [];

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      // Envoyée tout de suite si possible, sinon mise en file (envoi au retour du réseau, sans doublon).
      const res = await sendOrQueue('order', {
        supplier: supplier.id, notes, partial, items: lines.map(([id, q]) => ({ variant: Number(id), quantity: q })) },
      `Commande · ${supplier.name} (${money(total)})`);
      setCart({}); setNotes('');
      if (!res.sent) {
        Alert.alert('Commande enregistrée hors ligne',
          `Commande de ${money(total)} pour ${supplier.name}. Elle sera transmise au retour du réseau ; vous la verrez alors dans Mes commandes.`);
        return;
      }
      const order = res.result;
      loadCatalog();
      if (order.backorder_units > 0 || order.approval_status === 'a_valider') {
        Alert.alert('À savoir', [
          order.backorder_units > 0 ? `${order.backorder_units} unité(s) manquent au stock : elles restent dues et seront livrées dès que le distributeur en aura.` : '',
          order.approval_status === 'a_valider' ? 'Cette commande doit être validée par le distributeur avant d\'être préparée.' : '',
        ].filter(Boolean).join('\n\n'));
      }
      speak('speak.orderSent', { id: order.id, amount: spokenNumber(order.total) });
      Alert.alert(t('shop.sent'), t('shop.sentText', { id: order.id, amount: money(order.total), supplier: supplier.name }), [
        { text: t('shop.shareReceipt'), onPress: () => setReceipt({ order, supplier }) },
        { text: t('shop.seeOrders'), onPress: () => navigation.navigate('Commandes') }, { text: t('common.ok') }]);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!suppliers && !error) return <Loading />;

  if (!supplier) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <ErrorText message={error} />
        <Text style={s.muted}>{t('shop.chooseSupplier')}</Text>
        {(suppliers || []).length === 0 ? <Empty icon="business-outline" title={t('shop.noSupplier')} text={t('shop.noCatalog')} /> :
          suppliers.map((sup) => <SupplierCard key={sup.id} supplier={sup} onPress={() => { setSupplier(sup); setCart({}); }} />)}
      </ScrollView>
    );
  }

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: 160 }]}>
        <Pressable onPress={() => setSupplier(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name="chevron-back" size={16} color={C.blue} />
          <Text style={{ color: C.blue, fontWeight: '600' }}>{t('shop.suppliers')}</Text>
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>{supplier.name}</Text>
        {ruleLines.length > 0 && (
          <Card style={{ backgroundColor: C.bluePale, borderWidth: 0 }} testID="supplier-rules">
            <Title icon="information-circle-outline">Conditions de ce distributeur</Title>
            {ruleLines.map((r) => <Text key={r} style={[s.muted, { color: C.text }]}>• {r}</Text>)}
          </Card>
        )}
        <Pressable onPress={() => setPartial((p) => !p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} testID="partial-toggle">
          {/* L'interrupteur n'intercepte pas le toucher : c'est la ligne entière qui bascule (une seule fois) */}
          <View pointerEvents="none"><Switch value={partial} /></View>
          <Text style={[s.muted, { flex: 1 }]}>Accepter une livraison partielle : je peux demander plus que le stock, le reste me sera livré plus tard</Text>
        </Pressable>
        <TextInput style={s.input} placeholder={t('shop.search')} value={search} onChangeText={setSearch} />
        <ErrorText message={error} />
        {Object.keys(groups).length === 0 && <Empty icon="cube-outline" title={t('shop.noStock')} />}
        {Object.entries(groups).map(([category, variants]) => (
          <Card key={category}>
            <Title icon="pricetags-outline">{category}</Title>
            {variants.map((v) => {
              const qty = cart[v.id] || 0;
              return (
                <View key={v.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10, borderTopWidth: 1, borderColor: C.bg }}>
                  <ProductThumb src={v.thumbnail || v.image} name={v.product} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: C.text }}>{v.product} {v.format}</Text>
                    <Text style={s.muted}>
                      {Number(v.base_price) > Number(v.price) && <Text style={{ textDecorationLine: 'line-through' }}>{money(v.base_price)} </Text>}
                      {money(v.price)} · {t('shop.inStock', { count: v.stock })}
                    </Text>
                    {qty > v.stock && <Text style={{ color: C.amber, fontSize: 12, fontWeight: '700' }}>{qty - v.stock} en reliquat</Text>}
                    {(v.promotions || []).length > 0 && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
                        {v.promotions.map((p) => <Badge key={p.id} label={p.label} tone="green" />)}
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable onPress={() => setQty(v, qty - 1)} hitSlop={8}><Ionicons name="remove-circle-outline" size={28} color={qty ? C.blue : C.soft} /></Pressable>
                    <Text style={{ minWidth: 28, textAlign: 'center', fontWeight: '800', fontSize: 15 }}>{qty}</Text>
                    <Pressable onPress={() => setQty(v, qty + 1)} hitSlop={8} testID={`add-${v.id}`}><Ionicons name="add-circle" size={28} color={C.blue} /></Pressable>
                  </View>
                </View>
              );
            })}
          </Card>
        ))}
        {lines.length > 0 && (
          <View>
            <Text style={s.label}>{t('shop.note')}</Text>
            <TextInput style={s.input} value={notes} onChangeText={setNotes} placeholder={t('shop.notePlaceholder')} />
          </View>
        )}
      </ScrollView>
      {lines.length > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10 }}>
            <Text style={[s.muted, { flex: 1 }]}>{t('shop.items', { count: lines.reduce((n, [, q]) => n + q, 0) })}</Text>
            <SpeakButton messageKey="speak.cart" testID="speak-cart"
              params={{ count: lines.reduce((n, [, q]) => n + q, 0), amount: spokenNumber(total) }} />
            <Text style={{ fontWeight: '800', fontSize: 16, color: C.text }}>{money(total)}</Text>
          </View>
          {fee > 0 && <Text style={[s.muted, { fontSize: 12, marginBottom: 4 }]}>+ {money(fee)} de livraison</Text>}
          {owed > 0 && <Text style={{ color: C.amber, fontSize: 12, marginBottom: 4 }}>{owed} unité(s) en reliquat, livrées plus tard</Text>}
          {belowMin && <Text style={{ color: C.red, fontSize: 12, marginBottom: 4 }}>Minimum de commande : {money(rules.min_amount)} (il manque {money(rules.min_amount - total)})</Text>}
          {lines.some(([id]) => (byId[id].promotions || []).length) && (
            <Text style={[s.muted, { fontSize: 11, marginBottom: 8 }]}>{t('shop.promoNote')}</Text>
          )}
          <Button label={t('shop.submit')} icon="send" onPress={submit} busy={busy} disabled={Boolean(belowMin)} />
        </View>
      )}
      <ReceiptSheet visible={Boolean(receipt)} onClose={() => setReceipt(null)}
        build={(lang) => orderReceipt(lang, receipt.order, myShop?.name)}
        phone={receipt?.supplier?.phone}
        contacts={[{ label: t('receipt.supplierPhone'), phone: receipt?.supplier?.phone, icon: 'business' },
          { label: t('receipt.myPhone'), phone: myShop?.phone, icon: 'storefront' }]}
        speakKey="speak.orderSent" speakParams={{ id: receipt?.order.id, amount: spokenNumber(receipt?.order.total) }} />
    </View>
  );
}
