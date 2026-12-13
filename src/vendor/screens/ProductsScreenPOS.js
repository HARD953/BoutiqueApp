import React, { useState, useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView,
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Modal,
  FlatList,
  ActivityIndicator,
  Dimensions,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { Text, TextInput } from '../../AppText';
import { formatPhone } from '../../phone';
import { money } from '../../format';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { API_BASE_URL } from '../config';
import { PALETTE } from '../ui/theme';
import AppHeader, { HeaderButton } from '../ui/AppHeader';
import KpiStrip from '../ui/KpiStrip';
import SaleSheet from '../ui/SaleSheet';
import { t } from '../../i18n';
import { speak, spokenNumber } from '../../i18n/speech';
import SaleReceiptSheet, { describeSale } from '../SaleReceiptSheet';
import { apiFetch } from '../api';
import { cachedGet } from '../../offline/cache';
import { submit as sendOrQueue, useOfflineStatus } from '../../offline/queue';
import { lineRemaining, stockLines } from '../stockLines';
import ProductThumb from '../../ProductThumb';

// ─── Palette LanfiaLink Bleue (identique à PointOfSaleScreen) ─────────────────
const C_BASE = {
  // Header & accents
  headerStart:   '#3DAEE8',
  headerMid:     '#1A8FD1',
  headerEnd:     '#1476B8',

  // Bleus
  blue:          '#1A8FD1',
  blueDeep:      '#1476B8',
  blueLight:     '#3DAEE8',
  bluePale:      '#E1F2FB',
  bluePale2:     '#EEF7FD',

  // Fonds
  bg:            '#F0F8FF',
  surface:       '#FFFFFF',
  surfaceAlt:    '#F5FBFF',

  // Bordures
  border:        '#B8D9EF',
  borderLight:   '#D4EAF7',

  // Textes
  textMain:      '#1A3550',
  textMuted:     '#5A7A99',
  textSoft:      '#8AADC5',
  white:         '#FFFFFF',
  whiteAlpha:    'rgba(255,255,255,0.92)',
  blackAlpha:    'rgba(20,80,130,0.45)',

  // Sémantiques
  success:       '#2CB67D',
  successLight:  '#E8F8F2',
  error:         '#E05C3A',
  errorLight:    '#FDECEA',
  warning:       '#F0A830',
  warningLight:  '#FEF5E4',

  // Ocre/Or pour branding
  ocre:          '#F0A830',
  ocreDeep:      '#C07A2F',
  gold:          '#F0C878',
};
const C = { ...C_BASE, ...PALETTE };

const { width, height } = Dimensions.get('window');

// ─── Micro-composants (même style que PointOfSaleScreen) ──────────────────────

/** Bande accent bleue */
// Liseré décoratif retiré (charte sobre).
const AccentBand = () => null;

/** Badge statut stock */
const StockBadge = ({ status, color, icon }) => (
  <View style={[s.stockBadge, { backgroundColor: color + '20' }]}>
    <Ionicons name={icon} size={11} color={color} />
    <Text style={[s.stockBadgeText, { color }]}>{status}</Text>
  </View>
);

// ─── Normalisation des données Point de Vente ─────────────────────────────────
// L'endpoint /points-vente/ renvoie une structure différente de /purchases/ :
// "name" (nom de la boutique), "owner" (nom du gérant), "quartier"/"commune"/
// "address" (localisation) — pas de "full_name" ni de "zone" comme attendu
// par l'UI. On normalise ici une seule fois pour que tout le reste du
// composant (recherche, affichage, initiales, sélection) continue de
// fonctionner avec les mêmes noms de champs que sur l'écran de vente client.
const normalizeCustomer = (item) => ({
  ...item,
  full_name: item.full_name || item.name || item.owner || 'Point de vente sans nom',
  zone:      item.zone || item.quartier || item.commune || item.address || '',
});

export default function ProductsScreenPOS({ embedded = false }) {
  const [activities, setActivities]                     = useState([]);
  const [summary, setSummary]                           = useState({
    total_products: 0,
    total_amount: 0,
    remaining_products: 0,
    sold_amount: 0,
    sold_quantity: 0,
    remaining_amount: 0,
    vendu: 0,
  });
  const [isRefreshing, setIsRefreshing]                 = useState(false);
  const [saleModalVisible, setSaleModalVisible]         = useState(false);
  const [selectedProduct, setSelectedProduct]           = useState(null);
  const [saleQuantity, setSaleQuantity]                 = useState('');
  const [customers, setCustomers]                       = useState([]);
  const [filteredCustomers, setFilteredCustomers]       = useState([]);
  const [selectedCustomer, setSelectedCustomer]         = useState(null);
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [loading, setLoading]                           = useState(true);
  const [searchQuery, setSearchQuery]                   = useState('');
  const [totalAmount, setTotalAmount]                   = useState(0);
  const [activeTab, setActiveTab]                       = useState('all');
  const [searchProductQuery, setSearchProductQuery]     = useState('');
  const [selectedVendorActivity, setSelectedVendorActivity] = useState(null);
  const [location, setLocation]                         = useState(null);
  const [locationLoading, setLocationLoading]           = useState(false);
  const [saleProcessing, setSaleProcessing]             = useState(false);
  const [lastSale, setLastSale]                         = useState(null); // reçu proposé après une vente

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const scaleAnim = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    loadData();
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 450, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 40, friction: 8, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (selectedProduct && saleQuantity) {
      const qty = parseInt(saleQuantity);
      if (!isNaN(qty) && qty > 0) {
        setTotalAmount(qty * parseFloat(selectedProduct.product_variant?.price || 0));
      } else setTotalAmount(0);
    } else setTotalAmount(0);
  }, [saleQuantity, selectedProduct]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredCustomers(customers);
    } else {
      const q = searchQuery.toLowerCase();
      setFilteredCustomers(customers.filter(c =>
        c?.full_name?.toLowerCase().includes(q) ||
        c?.zone?.toLowerCase().includes(q) ||
        c?.phone?.includes(searchQuery.replace(/\s/g, ''))
      ));
    }
  }, [searchQuery, customers]);

  // Ventes en attente d'envoi (déduites du stock) ; rechargement quand elles sont parties.
  const { queue: offlineQueue, pending: pendingCount } = useOfflineStatus();
  const lastPending = useRef(pendingCount);
  useEffect(() => {
    if (pendingCount < lastPending.current) {
      Promise.all([loadActivities(), loadSalesSummary()]).catch(() => {});
    }
    lastPending.current = pendingCount;
  }, [pendingCount]);

  const getAuthHeader = async () => {
    const token = await AsyncStorage.getItem('accessToken');
    return { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
  };

  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission refusée', 'La géolocalisation est nécessaire pour enregistrer les ventes.');
        return null;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, timeout: 10000 });
      const { latitude, longitude } = loc.coords;
      setLocation({ latitude, longitude });
      return { latitude, longitude };
    } catch { return null; }
    finally { setLocationLoading(false); }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      await Promise.all([loadActivities(), loadSalesSummary(), loadCustomers()]);
    } catch (e) {
      console.warn('[ventes boutiques] chargement', e?.message);
      Alert.alert('Erreur', `Impossible de charger les données${e?.message ? ` (${e.message})` : ''}`);
    }
    finally { setLoading(false); }
  };

  // Lectures avec repli sur le cache : l'écran reste utilisable sans réseau.
  const loadActivities = async () => {
    const { data } = await cachedGet('vendor-activities', () => apiFetch('/vendor-activities/'));
    setActivities(data);
    let totalAssignedProducts = 0, totalAssignedAmount = 0;
    data.forEach(a => {
      if (a.activity_type === 'stock_replenishment') {
        totalAssignedProducts += a.quantity_assignes || 0;
        totalAssignedAmount   += parseFloat(a.total_amount || 0);
      }
    });
    setSummary(prev => ({ ...prev, total_products: totalAssignedProducts, total_amount: totalAssignedAmount }));
  };

  const loadSalesSummary = async () => {
    const { data } = await cachedGet('salespos-summary', () => apiFetch('/salespos/summary/'));
    setSummary(prev => ({
      ...prev,
      sold_amount:        data.total_revenue || 0,
      sold_quantity:      data.total_quantity_assigne || 0,
      remaining_products: data.total_quantite_restant || 0,
      vendu:              (data.total_quantity_assigne || 0) - (data.total_quantite_restant || 0),
      remaining_amount:   prev.total_amount - (data.total_revenue || 0),
    }));
  };

  // ── Chargement des points de vente (clients POS) ──────────────────────────
  // /points-vente/ renvoie un tableau brut (pas de pagination DRF ici), mais
  // avec une structure différente de /purchases/ : "name"/"owner" au lieu de
  // "full_name", et "quartier"/"commune"/"address" au lieu de "zone".
  // normalizeCustomer() comble cet écart pour que le reste de l'écran
  // (recherche, affichage, initiales) fonctionne sans autre changement.
  const loadCustomers = async () => {
    const { data } = await cachedGet('points-vente', () => apiFetch('/points-vente/'));
    const rawList = Array.isArray(data) ? data : (data.results || []);
    const list = rawList.map(normalizeCustomer);
    setCustomers(list);
    setFilteredCustomers(list);
  };

  const onRefresh = async () => { setIsRefreshing(true); await loadData(); setIsRefreshing(false); };

  // Stock de CE produit dans CETTE commande (voir stockLines) ; les ventes hors ligne sont déjà déduites.
  const getAvailableStock = (product) => lineRemaining(product, activities, offlineQueue);

  const handleSalePress = (product) => {
    if (getAvailableStock(product) <= 0) { Alert.alert('Stock épuisé', 'Plus de stock disponible'); return; }
    const va = product._activity;
    // Stock d'une commande de pushcart : il se vend depuis la vente ambulante, à ce pushcart uniquement.
    if (va?.reserved_for?.kind === 'pushcart') {
      Alert.alert('Stock réservé', `Ce stock livre la commande du pushcart « ${va.reserved_for.name} » : vendez-le depuis la vente ambulante, à ce pushcart uniquement.`);
      return;
    }
    setSelectedProduct(product);
    setSelectedVendorActivity(va);
    setSaleQuantity('');
    // Stock d'une commande de boutique : le client est imposé (seule cette boutique peut l'acheter).
    const reserved = va?.reserved_for;
    setSelectedCustomer(reserved
      ? (customers.find((c) => c.id === reserved.id) || normalizeCustomer({ id: reserved.id, name: reserved.name, phone: reserved.phone }))
      : null);
    setTotalAmount(0);
    setSaleModalVisible(true);
  };

  const confirmSale = async () => {
    if (!saleQuantity || isNaN(saleQuantity) || parseInt(saleQuantity) <= 0) {
      Alert.alert('Erreur', 'Veuillez entrer une quantité valide'); return;
    }
    const qty = parseInt(saleQuantity);
    const available = getAvailableStock(selectedProduct);
    if (qty > available) { Alert.alert('Erreur', `Quantité supérieure au stock disponible (${available} unités)`); return; }
    if (!selectedCustomer) { Alert.alert('Information', 'Veuillez sélectionner un client'); setCustomerModalVisible(true); return; }
    if (!selectedVendorActivity) { Alert.alert('Erreur', 'Aucune activité de vendeur trouvée'); return; }
    try {
      setSaleProcessing(true);
      const locationData = await getCurrentLocation();
      const saleData = {
        product_variant: selectedProduct.product_variant.id,
        customer:        selectedCustomer.id,
        quantity:        qty,
        total_amount:    totalAmount.toFixed(2),
        vendor_activity: selectedVendorActivity.id,
        ...(locationData && { latitude: locationData.latitude, longitude: locationData.longitude }),
      };
      // Envoyée tout de suite si possible, sinon mise en file (envoi au retour du réseau, sans doublon).
      const res = await sendOrQueue('sale_pos', saleData,
        `Vente boutique · ${qty} × ${selectedProduct.product_name || 'produit'} à ${selectedCustomer.full_name}`);
      const sale = describeSale(selectedProduct, selectedCustomer, qty, totalAmount);
      const done = () => { setSaleModalVisible(false); if (res.sent) loadData(); };
      const buttons = [{ text: t('shop.shareReceipt'), onPress: () => { done(); setTimeout(() => setLastSale(sale), 500); } }, { text: t('common.ok'), onPress: done }];
      if (res.sent) {
        speak('speak.saleSaved', { qty, customer: selectedCustomer.full_name, amount: spokenNumber(totalAmount) });
        Alert.alert(t('sale.saved'), t('sale.savedText', { qty, customer: selectedCustomer.full_name, amount: formatPrice(totalAmount) }), buttons);
      } else {
        Alert.alert('Vente enregistrée hors ligne',
          `${qty} × ${selectedProduct.product_name || 'produit'} à ${selectedCustomer.full_name} (${formatPrice(totalAmount)}). Elle sera envoyée au retour du réseau ; le stock affiché en tient déjà compte.`,
          buttons);
      }
    } catch (e) { Alert.alert('Erreur', e.message || "Impossible d'enregistrer la vente"); }
    finally { setSaleProcessing(false); }
  };

  const formatPrice = (price) => money(price);

  const getStockStatus = (product) => {
    if (!product?.product_variant)
      return { status: 'Inconnu', color: C.textSoft, icon: 'help-circle-outline', priority: 4 };
    const remaining = getAvailableStock(product);
    const minStock  = product.product_variant.min_stock || 0;
    if (remaining === 0)           return { status: 'Épuisé',      color: C.error,   icon: 'close-circle-outline',    priority: 0 };
    if (remaining <= minStock)     return { status: 'Stock faible', color: C.warning, icon: 'warning-outline',          priority: 1 };
    if (remaining <= minStock * 2) return { status: 'Stock moyen',  color: C.blue,    icon: 'alert-circle-outline',     priority: 2 };
    return                                { status: 'Stock bon',    color: C.success, icon: 'checkmark-circle-outline', priority: 3 };
  };

  const getFilteredProducts = () => {
    // Seulement ce qui se vend ici : ni le stock épuisé, ni le stock réservé à une commande de l'autre canal
    // (une commande de pushcart ne s'affiche pas dans cette vente).
    let allProducts = stockLines(activities).filter((p) =>
      p._activity?.reserved_for?.kind !== 'pushcart' && getAvailableStock(p) > 0);
    if (searchProductQuery.trim()) {
      const q = searchProductQuery.toLowerCase();
      allProducts = allProducts.filter(p =>
        p?.product_name?.toLowerCase().includes(q) ||
        p?.product_variant?.product?.sku?.toLowerCase().includes(q)
      );
    }
    if (activeTab !== 'all') {
      allProducts = allProducts.filter(p => {
        const st = getStockStatus(p);
        return (activeTab === 'low'    && st.priority <= 1) ||
               (activeTab === 'medium' && st.priority === 2) ||
               (activeTab === 'good'   && st.priority === 3);
      });
    }
    return allProducts.sort((a, b) => (getStockStatus(a)?.priority || 0) - (getStockStatus(b)?.priority || 0));
  };

  const getProductSections = () => {
    const products = getFilteredProducts();
    const sections = [
      { title: 'Stock Critique', data: [], color: C.error,   icon: 'close-circle-outline' },
      { title: 'Stock Faible',   data: [], color: C.warning, icon: 'warning-outline' },
      { title: 'Stock Moyen',    data: [], color: C.blue,    icon: 'alert-circle-outline' },
      { title: 'Stock Bon',      data: [], color: C.success, icon: 'checkmark-circle-outline' },
    ];
    products.forEach(p => {
      const pr = getStockStatus(p).priority;
      if      (pr === 0) sections[0].data.push(p);
      else if (pr === 1) sections[1].data.push(p);
      else if (pr === 2) sections[2].data.push(p);
      else               sections[3].data.push(p);
    });
    return sections.filter(sec => sec.data.length > 0);
  };

  // ── Taux de vente ──────────────────────────────────────────────────────────
  const taux = summary.sold_quantity > 0
    ? Math.round((summary.vendu / summary.sold_quantity) * 100)
    : 0;

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[s.root, s.centered]}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={s.loadingTxt}>Chargement des produits…</Text>
      </View>
    );
  }

  const filteredProducts = getFilteredProducts();
  const productSections  = getProductSections();

  return (
    <Animated.View style={[s.root, { opacity: fadeAnim }]}>

      {!embedded && (
        <AppHeader title="Vente en boutique" subtitle="Stock confié et ventes aux boutiques"
          right={<HeaderButton icon="refresh" onPress={onRefresh} accessibilityLabel="Actualiser" />} />
      )}
      <KpiStrip items={[
              { value: summary.sold_quantity, label: 'Confiés' },
              { value: summary.vendu, label: 'Vendus' },
              { value: summary.remaining_products, label: 'Restants' },
              { value: formatPrice(summary.sold_amount), label: 'Encaissé' },
                  ]} />

      {/* ══ CONTENU ═════════════════════════════════════════════════════════ */}
      <View style={s.screen}>

        {/* ── Barre de recherche + filtres ── */}
        <View style={s.controlsWrap}>
          <View style={s.searchBox}>
            <Ionicons name="search" size={16} color={C.textSoft} />
            <TextInput
              style={s.searchInput}
              placeholder="Rechercher un produit…"
              placeholderTextColor={C.textSoft}
              value={searchProductQuery}
              onChangeText={setSearchProductQuery}
            />
            {searchProductQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchProductQuery('')}>
                <Ionicons name="close-circle" size={16} color={C.textSoft} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { key: 'all',    label: 'Tous',   icon: null },
                { key: 'low',    label: 'Faible', icon: 'warning-outline',           color: C.warning },
                { key: 'medium', label: 'Moyen',  icon: 'alert-circle-outline',      color: C.blue },
                { key: 'good',   label: 'Bon',    icon: 'checkmark-circle-outline',  color: C.success },
              ].map(f => (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setActiveTab(f.key)}
                  style={[s.filterChip, activeTab === f.key && s.filterChipActive]}
                >
                  {f.icon && (
                    <Ionicons name={f.icon} size={12} color={activeTab === f.key ? C.white : f.color} />
                  )}
                  <Text style={[s.filterChipTxt, activeTab === f.key && s.filterChipTxtActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* ── Liste produits ── */}
        {filteredProducts.length === 0 ? (
          <View style={s.centered}>
            <View style={s.emptyIcon}>
              <Ionicons name="cube-outline" size={32} color={C.textSoft} />
            </View>
            <Text style={s.emptyTitle}>Aucun produit trouvé</Text>
            <Text style={s.emptyDesc}>Ajustez vos filtres ou votre recherche</Text>
          </View>
        ) : (
          <Animated.ScrollView
            style={{ flex: 1, transform: [{ translateY: slideAnim }] }}
            contentContainerStyle={s.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl colors={["#0B5FB8"]} refreshing={isRefreshing} onRefresh={onRefresh} tintColor={C.blue} />
            }
          >
            

            {productSections.map((section, idx) => (
              <View key={idx}>

                {section.data.map(product => {
                  const stockInfo   = getStockStatus(product);
                  const remaining   = getAvailableStock(product);
                  const maxStock    = product.product_variant.max_stock || 100;
                  const progressPct = Math.min(100, (remaining / maxStock) * 100);

                  return (
                    <TouchableOpacity
                      key={product._key}
                      style={s.card}
                      onPress={() => handleSalePress(product)}
                      activeOpacity={0.8}
                    >
                      {/* Stripe gauche colorée selon statut */}
                      <View style={[s.cardStripe, { backgroundColor: stockInfo.color }]} />

                      <View style={s.cardInner}>
                        <View style={s.cardHead}>
                          {/* Image produit */}
                          <ProductThumb src={product.thumbnail || product.product_variant.thumbnail} name={product.product_name || product.name} size={46} />

                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <View style={s.cardTitleRow}>
                              <Text style={s.cardName} numberOfLines={2}>{product.product_name}</Text>
                              <Text style={s.cardPrice}>{formatPrice(product.product_variant.price)}</Text>
                            </View>
                            {!!product.product_variant.format?.name && (
                              <Text style={s.cardFormat}>{product.product_variant.format.name}</Text>
                            )}
                            {!!product._activity?.reserved_for && (
                              <Text style={[s.cardFormat, { color: C.warning }]} numberOfLines={1}>
                                Commande #{product._activity.related_order} · {product._activity.reserved_for.name}
                              </Text>
                            )}
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                              <StockBadge
                                status={stockInfo.status}
                                color={stockInfo.color}
                                icon={stockInfo.icon}
                              />
                            </View>
                          </View>
                        </View>

                        {/* Infos stock */}
                        <View style={s.cardInfo}>
                          <View style={s.infoItem}>
                            <Ionicons name="archive-outline" size={11} color={C.textSoft} />
                            <Text style={[s.infoTxt, { fontWeight: '700', color: stockInfo.color }]}>
                              Il reste {remaining} {remaining > 1 ? "unités" : "unité"}
                            </Text>
                          </View>
                        </View>

                        {/* Pied de carte : barre + bouton */}
                        <View style={s.cardFoot}>
                          <View style={[s.miniProgressTrack, { flex: 1 }]}>
                            <View
                              style={[
                                s.miniProgressFill,
                                { width: `${progressPct}%`, backgroundColor: stockInfo.color },
                              ]}
                            />
                          </View>
                          <Text style={[s.progressPct, { color: stockInfo.color }]}>
                            {Math.round(progressPct)}%
                          </Text>
                          <TouchableOpacity
                            style={[s.saleBtn, remaining === 0 && s.saleBtnDisabled]}
                            onPress={() => handleSalePress(product)}
                            disabled={remaining === 0}
                          >
                            <Ionicons name="cart-outline" size={14} color={C.white} />
                            <Text style={s.saleBtnTxt}>Vendre</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </Animated.ScrollView>
        )}
      </View>

      {/* ══ MODAL VENTE ══════════════════════════════════════════════════════ */}
      <Modal
        animationType="slide"
        transparent
        visible={saleModalVisible}
        onRequestClose={() => setSaleModalVisible(false)}
       statusBarTranslucent navigationBarTranslucent>
<KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <SaleSheet
            product={selectedProduct && {
              name: selectedProduct.product_name,
              format: selectedProduct.product_variant?.format?.name,
              price: selectedProduct.product_variant?.price || 0,
              thumbnail: selectedProduct.thumbnail || selectedProduct.product_variant?.thumbnail,
              stock: getAvailableStock(selectedProduct),
              stockColor: getStockStatus(selectedProduct).color,
            }}
            quantity={saleQuantity} onQuantity={setSaleQuantity}
            customer={selectedCustomer} onPickCustomer={() => setCustomerModalVisible(true)}
            pickLocked={!!selectedVendorActivity?.reserved_for}
            reservedNote={selectedVendorActivity?.reserved_for ? `Stock de la commande #${selectedVendorActivity.related_order} : réservé à ce client.` : null}
            located={!!location} busy={saleProcessing}
            onConfirm={confirmSale} onClose={() => setSaleModalVisible(false)}
            customerLabel={"Client"}
          />
        {/* Liste des clients : imbriquée, car iOS n'affiche pas deux fenêtres côte à côte */}
        {/* ══ MODAL CLIENT ═════════════════════════════════════════════════════ */}
        <Modal
          animationType="slide"
          transparent
          visible={customerModalVisible}
          onRequestClose={() => setCustomerModalVisible(false)}
          statusBarTranslucent navigationBarTranslucent
        >
        <View style={{ flex: 1 }}>
          <View style={s.modalOverlay}>
            {/*
              FIX: `modalContainerTall` a une `height` déterminée (au lieu d'un
              simple `maxHeight`), ce qui permet au FlatList en flex:1
              ci-dessous de savoir sur quelle hauteur se répartir. Sans ça,
              les points de vente étaient bien chargés (JSON confirmé) mais
              le FlatList se rendait avec une hauteur de 0, donc invisible.
            */}
            <View style={s.modalContainerTall}>
              <LinearGradient
                colors={[C.headerStart, C.headerMid, C.headerEnd]}
                style={s.modalHeader}
              >
                <AccentBand />
                <View style={s.modalHeaderInner}>
                  <Text style={s.modalTitle}>Sélectionner un client</Text>
                  <TouchableOpacity style={s.modalCloseBtn} onPress={() => setCustomerModalVisible(false)}>
                    <Ionicons name="close" size={20} color={C.white} />
                  </TouchableOpacity>
                </View>
              </LinearGradient>

              <View style={s.modalSearchWrap}>
                <View style={s.searchBox}>
                  <Ionicons name="search" size={16} color={C.textSoft} />
                  <TextInput
                    style={s.searchInput}
                    placeholder="Rechercher un client…"
                    placeholderTextColor={C.textSoft}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={16} color={C.textSoft} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <FlatList
                data={filteredCustomers}
                keyExtractor={item => item.id.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={s.customerItem}
                    onPress={() => { setSelectedCustomer(item); setCustomerModalVisible(false); }}
                  >
                    <View style={s.customerAvatar}>
                      <Text style={s.customerInitialsLg}>
                        {item.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={s.customerName}>{item.full_name}</Text>
                      {!![item.zone, item.phone].filter(Boolean).length && (
                        <Text style={[s.infoTxt, { marginTop: 3 }]} numberOfLines={1}>
                          {[item.zone, item.phone && formatPhone(item.phone)].filter(Boolean).join(' · ')}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={C.textSoft} />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={s.centered}>
                    <Ionicons name="people-outline" size={40} color={C.textSoft} />
                    <Text style={[s.emptyTitle, { marginTop: 12 }]}>
                      {searchQuery ? 'Aucun client trouvé' : 'Aucun client disponible'}
                    </Text>
                  </View>
                }
                style={{ flex: 1 }}
                contentContainerStyle={filteredCustomers.length === 0 ? { flexGrow: 1 } : undefined}
              />
            </View>
          </View>
        </View>
        </Modal>
        </KeyboardAvoidingView>
      </Modal>

      <SaleReceiptSheet sale={lastSale} onClose={() => setLastSale(null)} />
    </Animated.View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STYLES — Palette & motifs PointOfSaleScreen
// ═══════════════════════════════════════════════════════════════════════════════

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: C.headerMid },
  screen:  { flex: 1, backgroundColor: C.bg },
  centered:{ alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: 20 },

  // ── Header ──────────────────────────────────────────────────────────────
  headerWrap:    { overflow: 'hidden' },
  headerContent: {
    paddingTop: Platform.OS === 'ios' ? 52 : 24,
    paddingBottom: 14, paddingHorizontal: 16,
  },
  headerTop:   { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: C.white },
  headerSub:   { fontSize: 11, color: 'rgba(255,255,255,.65)', marginTop: 2 },
  headerIconBtn: {
    height: 36, paddingHorizontal: 12, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,.28)',
    alignItems: 'center', justifyContent: 'center',
  },

  // ── Stats dans header ──────────────────────────────────────────────────
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1, backgroundColor: 'rgba(255,255,255,.14)',
    borderRadius: 12, paddingVertical: 10, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,.22)',
  },
  statNum: { fontSize: 16, fontWeight: '700', color: C.white },
  statLbl: { fontSize: 9, color: 'rgba(255,255,255,.6)', marginTop: 2, textAlign: 'center' },

  // ── Contrôles ─────────────────────────────────────────────────────────
  controlsWrap: {
    paddingHorizontal: 14, paddingVertical: 12,
    backgroundColor: C.bg,
    borderBottomWidth: 1, borderBottomColor: C.borderLight,
  },
  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.bluePale2, borderRadius: 12,
    paddingHorizontal: 12, gap: 8, height: 42,
    borderWidth: 1.5, borderColor: C.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: C.textMain },

  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: C.border,
    backgroundColor: C.bluePale2,
  },
  filterChipActive:    { backgroundColor: C.blue, borderColor: C.blue },
  filterChipTxt:       { fontSize: 12, color: C.textMuted, fontWeight: '500' },
  filterChipTxtActive: { color: C.white },

  // ── Carte résumé ───────────────────────────────────────────────────────
  summaryCard: {
    marginHorizontal: 14, marginTop: 14, marginBottom: 6,
    backgroundColor: C.surface, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: C.borderLight,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, elevation: 2,
  },
  summaryCardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  summaryCardIcon: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  summaryCardTitle:  { fontSize: 14, fontWeight: '700', color: C.textMain, flex: 1 },
  summaryCardPct:    { fontSize: 15, fontWeight: '700', color: C.blue },
  summaryAmountRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  summaryAmountLabel:{ fontSize: 13, color: C.textMuted },
  summaryAmountValue:{ fontSize: 15, fontWeight: '700', color: C.blue },
  progressTrack:     { height: 5, backgroundColor: C.borderLight, borderRadius: 3, overflow: 'hidden' },
  progressFill:      { height: '100%', borderRadius: 3, backgroundColor: C.gold },

  // ── Liste ──────────────────────────────────────────────────────────────
  listContent:  { padding: 14, paddingBottom: 40 },
  listCountTxt: { fontSize: 12, fontWeight: '700', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 },

  // ── Section ────────────────────────────────────────────────────────────
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 12, marginBottom: 10,
  },
  sectionStripe:   { width: 3, height: 15, borderRadius: 2 },
  sectionHeaderTxt:{ fontSize: 12, fontWeight: '700', flex: 1 },
  sectionBadge:    { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  sectionBadgeTxt: { fontSize: 11, fontWeight: '700' },

  // ── Card produit ────────────────────────────────────────────────────────
  card: {
    flexDirection: 'row', backgroundColor: C.surface,
    borderRadius: 16, marginBottom: 10, overflow: 'hidden',
    borderWidth: 1, borderColor: C.borderLight,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, elevation: 2,
  },
  cardStripe: { width: 4 },
  cardInner:  { flex: 1, padding: 13 },
  cardHead:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  cardAvatar: { width: 50, height: 50, borderRadius: 12 },
  cardAvatarPlaceholder: {
    width: 50, height: 50, borderRadius: 12,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center',
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 3 },
  cardName:     { fontSize: 14, fontWeight: '700', color: C.textMain, flex: 1, marginRight: 8 },
  cardPrice:    { fontSize: 13, fontWeight: '700', color: C.blue },
  cardFormat:   { fontSize: 12, color: C.ocreDeep, marginBottom: 1 },
  cardSku:      { fontSize: 10, color: C.textSoft, marginBottom: 4 },

  cardInfo: { gap: 4, marginBottom: 10 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  infoTxt:  { fontSize: 12, color: C.textMuted, flex: 1 },

  cardFoot: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingTop: 8, borderTopWidth: 1, borderTopColor: C.borderLight,
  },
  miniProgressTrack: { height: 5, backgroundColor: C.borderLight, borderRadius: 3, overflow: 'hidden', flex: 1 },
  miniProgressFill:  { height: '100%', borderRadius: 3 },
  progressPct:       { fontSize: 11, fontWeight: '700', minWidth: 34, textAlign: 'right' },

  saleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: C.blue, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  saleBtnDisabled: { backgroundColor: C.textSoft },
  saleBtnTxt:      { color: C.white, fontSize: 12, fontWeight: '700' },

  // ── Stock badge ─────────────────────────────────────────────────────────
  stockBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  stockBadgeText: { fontSize: 10, fontWeight: '700' },

  // ── Empty / Loading ────────────────────────────────────────────────────
  emptyIcon:  { width: 64, height: 64, borderRadius: 16, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.textMain, textAlign: 'center' },
  emptyDesc:  { fontSize: 13, color: C.textSoft, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  loadingTxt: { fontSize: 13, color: C.textSoft, marginTop: 10 },

  // ── Modal ──────────────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1, backgroundColor: C.blackAlpha,
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalContainer: {
    backgroundColor: C.surface, borderRadius: 20,
    width: '100%', maxHeight: '85%', overflow: 'hidden',
  },
  // FIX: hauteur DÉTERMINÉE (pas juste maxHeight) pour que le FlatList
  // en flex:1 à l'intérieur sache sur quelle hauteur se répartir.
  modalContainerTall: {
    backgroundColor: C.surface, borderRadius: 20,
    width: '100%', height: height * 0.85, overflow: 'hidden',
  },
  modalHeader:     { overflow: 'hidden' },
  modalHeaderInner:{
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14,
  },
  modalTitle:    { fontSize: 16, fontWeight: '700', color: C.white },
  modalCloseBtn: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,.28)',
    alignItems: 'center', justifyContent: 'center',
  },
  modalBody: { maxHeight: 400 },

  modalProductRow: {
    flexDirection: 'row', padding: 16,
    borderBottomWidth: 1, borderBottomColor: C.borderLight, alignItems: 'flex-start',
  },
  modalProductImg:            { width: 60, height: 60, borderRadius: 12 },
  modalProductImgPlaceholder: {
    width: 60, height: 60, borderRadius: 12,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center',
  },
  modalProductName:   { fontSize: 14, fontWeight: '700', color: C.textMain, marginBottom: 2 },
  modalProductFormat: { fontSize: 12, color: C.ocreDeep, marginBottom: 2 },
  modalProductPrice:  { fontSize: 13, fontWeight: '600', color: C.blue, marginBottom: 2 },
  modalProductStock:  { fontSize: 12, color: C.textMuted },

  modalInputGroup: { paddingHorizontal: 16, paddingTop: 14 },
  modalInputLabel: {
    fontSize: 10.5, fontWeight: '600', color: C.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 7,
  },
  modalInput: {
    height: 44, paddingHorizontal: 14, borderRadius: 12,
    borderWidth: 1.5, borderColor: C.border,
    backgroundColor: C.bluePale2, fontSize: 14, color: C.textMain,
  },

  customerSelector: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    height: 44, paddingHorizontal: 14, borderRadius: 12,
    borderWidth: 1.5, borderColor: C.border, backgroundColor: C.bluePale2,
  },
  customerAvatarSmall: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center',
  },
  customerInitials:   { color: C.blue, fontWeight: '700', fontSize: 11 },
  customerSelectedTxt:{ fontSize: 14, color: C.textMain, fontWeight: '500' },
  customerPlaceholder:{ fontSize: 14, color: C.textSoft },

  customerInfoBox: {
    marginHorizontal: 16, marginTop: 8, padding: 12,
    backgroundColor: C.bluePale2, borderRadius: 12,
    borderWidth: 1, borderColor: C.borderLight, gap: 6,
  },

  totalBox: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    margin: 16, marginTop: 12, padding: 14,
    backgroundColor: C.bluePale, borderRadius: 12,
    borderWidth: 1, borderColor: C.borderLight,
  },
  totalLabel: { fontSize: 13, color: C.textMuted },
  totalValue: { fontSize: 17, fontWeight: '700', color: C.blue },

  gpsInfoRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, marginHorizontal: 16, marginBottom: 12,
    padding: 10, backgroundColor: C.bluePale2, borderRadius: 10,
  },
  gpsInfoTxt: { fontSize: 11, fontWeight: '600' },

  modalActions: {
    flexDirection: 'row', gap: 12,
    padding: 16, borderTopWidth: 1, borderTopColor: C.borderLight,
  },
  modalBtn: {
    flex: 1, height: 46, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1.5,
  },
  modalBtnCancel:     { backgroundColor: C.bluePale2, borderColor: C.border },
  modalBtnConfirm:    { backgroundColor: C.blue, borderColor: C.blue },
  modalBtnDisabled:   { opacity: 0.5 },
  modalBtnCancelTxt:  { fontSize: 14, fontWeight: '600', color: C.textMuted },
  modalBtnConfirmTxt: { fontSize: 14, fontWeight: '700', color: C.white },

  // ── Modal client ───────────────────────────────────────────────────────
  modalSearchWrap: {
    paddingHorizontal: 14, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.borderLight,
  },
  customerItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: C.borderLight,
  },
  customerAvatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center',
  },
  customerInitialsLg: { color: C.blue, fontWeight: '700', fontSize: 15 },
  customerName:       { fontSize: 14, fontWeight: '600', color: C.textMain },
});