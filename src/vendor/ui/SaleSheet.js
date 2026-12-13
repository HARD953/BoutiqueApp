// Feuille « Vendre » commune à la vente ambulante et à la vente en boutique, pensée pour le pouce :
// elle monte du bas sur toute la largeur, le produit en haut, la quantité en grand avec des raccourcis,
// le client en une touche, et en bas, toujours visibles, le total et un seul grand bouton « Encaisser ».
// Toucher le fond, la croix ou le bouton retour d'Android la ferme.
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../AppText';
import { money } from '../../format';
import { formatPhone } from '../../phone';
import ProductThumb from '../../ProductThumb';
import QuantityStepper from './QuantityStepper';
import { PALETTE as C } from './theme';

const QUICK = [1, 2, 5, 10];

export default function SaleSheet({
  product, quantity, onQuantity, customer, onPickCustomer, pickLocked, reservedNote,
  located, busy, onConfirm, onClose, customerLabel = 'Client',
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  if (!product) return null;
  const n = parseInt(quantity, 10) || 0;
  const total = n * Number(product.price || 0);
  const ready = n > 0 && !!customer && !busy;
  const missing = !n ? 'Choisissez une quantité' : !customer ? `Choisissez le ${customerLabel.toLowerCase()}` : null;

  return (
    <View style={s.root}>
      <Pressable style={s.backdrop} onPress={busy ? undefined : onClose} accessibilityLabel="Fermer" />
      <View style={[s.sheet, { maxHeight: height * 0.92 }]}>
        <View style={s.grabber} />

        {/* Produit */}
        <View style={s.head}>
          <ProductThumb src={product.thumbnail} name={product.name} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={2}>{product.name}{product.format ? ` · ${product.format}` : ''}</Text>
            <Text style={s.price}>{money(product.price)} l'unité</Text>
            <Text style={[s.stock, { color: product.stockColor || C.textMuted }]}>{product.stock} en stock</Text>
          </View>
          <TouchableOpacity onPress={onClose} disabled={busy} hitSlop={12} style={s.close} accessibilityLabel="Fermer">
            <Ionicons name="close" size={22} color={C.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" bounces={false}>
          {/* Quantité */}
          <Text style={s.label}>Quantité</Text>
          <QuantityStepper value={quantity} onChange={onQuantity} max={product.stock} large />
          <View style={s.chips}>
            {QUICK.filter((q) => q <= product.stock).map((q) => (
              <Pressable key={q} onPress={() => onQuantity(String(q))} style={[s.chip, n === q && s.chipOn]}
                android_ripple={{ color: C.bluePale }} accessibilityRole="button">
                <Text style={[s.chipTxt, n === q && s.chipTxtOn]}>{q}</Text>
              </Pressable>
            ))}
            {product.stock > 0 && (
              <Pressable onPress={() => onQuantity(String(product.stock))} style={[s.chip, n === product.stock && s.chipOn]}
                android_ripple={{ color: C.bluePale }} accessibilityRole="button">
                <Text style={[s.chipTxt, n === product.stock && s.chipTxtOn]}>Tout ({product.stock})</Text>
              </Pressable>
            )}
          </View>

          {/* Client */}
          <Text style={[s.label, { marginTop: 18 }]}>{customerLabel}</Text>
          {!!reservedNote && <Text style={s.reserved}>{reservedNote}</Text>}
          <TouchableOpacity style={[s.customer, !customer && s.customerEmpty]} onPress={onPickCustomer} disabled={pickLocked}
            activeOpacity={0.8} accessibilityRole="button">
            <View style={[s.avatar, !customer && { backgroundColor: C.surface }]}>
              <Ionicons name={customer ? 'person' : 'person-add-outline'} size={18} color={C.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={customer ? s.customerName : s.customerPlaceholder} numberOfLines={1}>
                {customer ? customer.full_name : `Choisir le ${customerLabel.toLowerCase()}`}
              </Text>
              {!!customer && (
                <Text style={s.customerSub} numberOfLines={1}>
                  {[customer.zone, customer.phone && formatPhone(customer.phone)].filter(Boolean).join(' · ')}
                </Text>
              )}
            </View>
            {!pickLocked && <Text style={s.change}>{customer ? 'Changer' : ''}</Text>}
            {!pickLocked && <Ionicons name="chevron-forward" size={18} color={C.textSoft} />}
          </TouchableOpacity>

          <View style={s.gps}>
            <Ionicons name={located ? 'location' : 'location-outline'} size={14} color={located ? C.success : C.textSoft} />
            <Text style={[s.gpsTxt, { color: located ? C.success : C.textSoft }]}>
              {located ? 'Position enregistrée avec la vente' : 'Recherche de la position…'}
            </Text>
          </View>
        </ScrollView>

        {/* Total et validation, toujours visibles */}
        <View style={[s.footer, { paddingBottom: 12 + Math.max(insets.bottom, 24) }]}>
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>{n > 0 ? `${n} × ${money(product.price)}` : 'Total'}</Text>
            <Text style={s.total}>{money(total)}</Text>
          </View>
          <Pressable onPress={onConfirm} disabled={!ready} android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
            style={({ pressed }) => [s.confirm, !ready && s.confirmOff, pressed && { opacity: 0.9 }]} accessibilityRole="button">
            {busy ? <ActivityIndicator color={C.white} /> : (
              <>
                <Ionicons name="checkmark-circle" size={22} color={C.white} />
                <Text style={s.confirmTxt}>{ready ? `Encaisser ${money(total)}` : missing}</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,30,46,0.45)' },
  sheet: { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.border, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: C.borderLight },
  name: { fontSize: 16, fontWeight: '800', color: C.textMain },
  price: { fontSize: 14, fontWeight: '700', color: C.blue, marginTop: 2 },
  stock: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  label: { fontSize: 13, fontWeight: '700', color: C.textMuted, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minWidth: 52, height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: C.border,
    backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  chipOn: { borderColor: C.blue, backgroundColor: C.bluePale },
  chipTxt: { fontSize: 15, fontWeight: '700', color: C.textMain },
  chipTxtOn: { color: C.blue },
  reserved: { fontSize: 12, color: C.warning, marginBottom: 6 },
  customer: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14, borderRadius: 14,
    borderWidth: 1.5, borderStyle: 'solid', borderColor: C.border, backgroundColor: C.surface },
  customerEmpty: { borderStyle: 'dashed', borderColor: C.blue, backgroundColor: C.bluePale2 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center' },
  customerName: { fontSize: 16, fontWeight: '700', color: C.textMain },
  customerPlaceholder: { fontSize: 16, fontWeight: '700', color: C.blue },
  customerSub: { fontSize: 13, color: C.textMuted, marginTop: 2 },
  change: { fontSize: 13, fontWeight: '600', color: C.blue },
  gps: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  gpsTxt: { fontSize: 12 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.borderLight, backgroundColor: C.surface },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  totalLabel: { fontSize: 14, color: C.textMuted },
  total: { fontSize: 24, fontWeight: '800', color: C.textMain },
  confirm: { height: 56, borderRadius: 16, backgroundColor: C.success, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, overflow: 'hidden' },
  confirmOff: { backgroundColor: C.textSoft },
  confirmTxt: { color: C.white, fontSize: 17, fontWeight: '800' },
});
