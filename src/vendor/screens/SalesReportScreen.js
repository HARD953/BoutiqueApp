import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { Text } from '../../AppText';
import { formatPhone } from '../../phone';
import { money } from '../../format';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import { API_BASE_URL } from '../config';
import { PALETTE } from '../ui/theme';
import AppHeader, { HeaderButton } from '../ui/AppHeader';
import KpiStrip from '../ui/KpiStrip';
import Segmented from '../ui/Segmented';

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
  blackAlpha:    'rgba(20,80,130,0.45)',

  // Sémantiques
  success:       '#2CB67D',
  successLight:  '#E8F8F2',
  error:         '#E05C3A',
  errorLight:    '#FDECEA',
  warning:       '#F0A830',
  warningLight:  '#FEF5E4',

  // Ocre/Or
  ocre:          '#F0A830',
  ocreDeep:      '#C07A2F',
  gold:          '#F0C878',

  // Autre
  purple:        '#6C63FF',
};
const C = { ...C_BASE, ...PALETTE };


// ─── Micro-composants (même style que PointOfSaleScreen) ──────────────────────

/** Bande accent bleue */
// Liseré décoratif retiré (charte sobre).
const AccentBand = () => null;

/** Empty state */
const EmptyState = ({ icon, title, message, onRefresh }) => (
  <View style={s.emptyContainer}>
    <View style={s.emptyIcon}>
      <Ionicons name={icon} size={40} color={C.textSoft} />
    </View>
    <Text style={s.emptyTitle}>{title}</Text>
    <Text style={s.emptyDesc}>{message}</Text>
    <TouchableOpacity style={s.emptyBtn} onPress={onRefresh}>
      <Ionicons name="refresh" size={16} color={C.white} />
      <Text style={s.emptyBtnTxt}>Rafraîchir</Text>
    </TouchableOpacity>
  </View>
);

// Onglet à part entière dans LanfiaLink Commerce : pas de bouton retour.
export default function SalesReportScreen() {
  const onBack = undefined;
  const [salesData, setSalesData]     = useState([]);
  const [clients, setClients]         = useState([]);
  const [products, setProducts]       = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading]     = useState(true);
  const [summary, setSummary]         = useState({
    purchase_count: 0, sales_count: 0, total_amounts: 0, total_quantitys: 0,
  });
  const [activeTab, setActiveTab]     = useState('overview');
  const [hasError, setHasError]       = useState(false);

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const scaleAnim = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    loadAllData();
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 450, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 40, friction: 8, useNativeDriver: true }),
    ]).start();
  }, []);

  const getAuthHeader = async () => {
    try {
      const token = await AsyncStorage.getItem('accessToken');
      return { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
    } catch { return {}; }
  };

  const loadSalesData = async () => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE_URL}/sales/`, { headers });
      if (res.ok) { const d = await res.json(); setSalesData(Array.isArray(d) ? d : []); }
      else setSalesData([]);
    } catch { setSalesData([]); }
  };

  const loadSalesSummary = async () => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE_URL}/sales/summary/`, { headers });
      if (!res.ok) throw new Error();
      const d = await res.json();
      setSummary({
        purchase_count:  d.purchase_count  || 0,
        sales_count:     d.sales_count     || 0,
        total_amounts:   d.total_amounts   || 0,
        total_quantitys: d.total_quantitys || 0,
      });
    } catch { setSummary({ purchase_count: 0, sales_count: 0, total_amounts: 0, total_quantitys: 0 }); }
  };

  const loadClientsData = async () => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE_URL}/purchases/`, { headers });
      if (res.ok) setClients(await res.json()); else setClients([]);
    } catch { setClients([]); }
  };

  const loadProductsData = async () => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`${API_BASE_URL}/vendor-activities/`, { headers });
      if (res.ok) setProducts(await res.json()); else setProducts([]);
    } catch { setProducts([]); }
  };

  const loadAllData = async () => {
    setIsLoading(true); setHasError(false);
    try { await Promise.all([loadSalesData(), loadSalesSummary(), loadClientsData(), loadProductsData()]); }
    catch { setHasError(true); Alert.alert('Erreur', 'Impossible de charger les données'); }
    finally { setIsLoading(false); }
  };

  const onRefresh = async () => { setIsRefreshing(true); await loadAllData(); setIsRefreshing(false); };

  const formatPrice = (price) => money(price);

  const formatDate = (dateString) => {
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return 'Date invalide';
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return 'Date invalide'; }
  };

  const getSalesStats = () => {
    const totalRevenue   = salesData.reduce((sum, s) => sum + (parseFloat(s?.total_amount) || 0), 0);
    const totalQuantity  = salesData.reduce((sum, s) => sum + (parseInt(s?.quantity) || 0), 0);
    const totalSales     = salesData.length;
    const averageSaleValue = totalSales > 0 ? totalRevenue / totalSales : 0;
    const hourlySales = Array.from({ length: 24 }, (_, hour) => ({ hour, sales: 0, revenue: 0 }));
    salesData.forEach(sale => {
      try {
        const d = new Date(sale?.created_at);
        if (!isNaN(d.getTime())) {
          const h = d.getHours();
          if (h >= 0 && h < 24) { hourlySales[h].sales += 1; hourlySales[h].revenue += parseFloat(sale?.total_amount || 0); }
        }
      } catch {}
    });
    return { totalRevenue, totalQuantity, averageSaleValue, totalSales, hourlySales };
  };

  const getClientStats = () => {
    const totalClients       = clients.length;
    const totalClientRevenue = clients.reduce((sum, c) => sum + (parseFloat(c?.amount) || 0), 0);
    const averageClientValue = totalClients > 0 ? totalClientRevenue / totalClients : 0;
    const zoneStats = clients.reduce((acc, c) => {
      const zone = c?.zone || 'Non spécifié';
      if (!acc[zone]) acc[zone] = { count: 0, revenue: 0 };
      acc[zone].count += 1; acc[zone].revenue += parseFloat(c?.amount || 0);
      return acc;
    }, {});
    const topClients = [...clients]
      .sort((a, b) => (parseFloat(b?.amount) || 0) - (parseFloat(a?.amount) || 0))
      .slice(0, 5);
    return { totalClients, totalClientRevenue, averageClientValue, zoneStats: Object.entries(zoneStats).map(([zone, data]) => ({ zone, ...data })), topClients };
  };

  const getProductStats = () => {
    let allProducts = [];
    products.forEach(activity => {
      if (activity?.order_items && Array.isArray(activity.order_items)) {
        activity.order_items.forEach(item => {
          if (item?.product_variant) allProducts.push({
            ...item,
            product_name:       item.product_name || 'Produit sans nom',
            soldQuantity:       parseInt(activity.quantity_sales)   || 0,
            assignedQuantity:   parseInt(activity.quantity_assignes) || 0,
          });
        });
      }
    });
    const totalAssigned      = allProducts.reduce((sum, p) => sum + (p.assignedQuantity || 0), 0);
    const totalSold          = allProducts.reduce((sum, p) => sum + (p.soldQuantity      || 0), 0);
    const totalProductRevenue = salesData.reduce((sum, s) => sum + (parseFloat(s?.total_amount) || 0), 0);
    const remainingStock     = totalAssigned - totalSold;
    const sellRate           = totalAssigned > 0 ? (totalSold / totalAssigned) * 100 : 0;
    const topProducts        = allProducts
      .filter(p => (p.soldQuantity || 0) > 0)
      .sort((a, b) => (b.soldQuantity || 0) - (a.soldQuantity || 0))
      .slice(0, 5);
    return { totalAssigned, totalSold, totalProductRevenue, remainingStock, sellRate, topProducts, hasProducts: allProducts.length > 0 };
  };

  const salesStats   = getSalesStats();
  const clientStats  = getClientStats();
  const productStats = getProductStats();

  // Palette graphiques cohérente avec la charte bleue
  const chartColors = [C.blue, C.blueLight, C.success, C.purple, C.warning, C.blueDeep];

  const revenueChartData = salesStats.hourlySales.map(h => ({
    value:       Math.max(h.revenue, 0),
    label:       `${h.hour}h`,
    frontColor:  h.revenue > 0 ? C.blue    : C.borderLight,
    gradientColor: h.revenue > 0 ? C.blueLight : C.borderLight,
  })).filter(item => !isNaN(item.value));

  const zoneChartData = (clientStats.zoneStats || []).slice(0, 6).map((zone, i) => ({
    value:      Math.max(zone.revenue || 0, 0),
    label:      (zone.zone || '').substring(0, 6),
    frontColor: chartColors[i % chartColors.length],
  })).filter(item => !isNaN(item.value));

  const productChartData = (productStats.topProducts || []).map((p, i) => ({
    value:      Math.max(p.soldQuantity || 0, 0),
    label:      (p.product_name || 'Prod').substring(0, 6),
    frontColor: chartColors[i % chartColors.length],
  })).filter(item => !isNaN(item.value));

  const pieData = zoneChartData.map((z, i) => ({
    value: z.value,
    color: chartColors[i % chartColors.length],
    text:  z.label,
  }));

  // ── Loading ──────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <View style={[s.root, s.centered]}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={s.loadingTxt}>Chargement des rapports…</Text>
      </View>
    );
  }

  // ── Erreur ───────────────────────────────────────────────────────────────
  if (hasError) {
    return (
      <View style={s.root}>
        <AppHeader title="Mes résultats" onBack={onBack} />
        <View style={s.screen}>
          <EmptyState icon="warning-outline" title="Erreur de chargement" message="Vérifiez votre connexion internet" onRefresh={onRefresh} />
        </View>
      </View>
    );
  }

  const hasData = salesData.length > 0 || clients.length > 0 || products.length > 0;

  return (
    <View style={s.root}>

      <AppHeader title="Mes résultats" subtitle="Ventes, clients et produits" onBack={onBack}
        right={<HeaderButton icon="refresh" onPress={onRefresh} accessibilityLabel="Actualiser" />}>
        <Segmented value={activeTab} onChange={setActiveTab} options={[
          { value: 'overview', label: 'Aperçu' },
          { value: 'clients', label: 'Clients' },
          { value: 'products', label: 'Produits' },
        ]} />
      </AppHeader>
      {/* ══ CONTENU ═════════════════════════════════════════════════════════ */}
      <View style={s.screen}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.scrollContent}
          refreshControl={<RefreshControl colors={["#0B5FB8"]} refreshing={isRefreshing} onRefresh={onRefresh} tintColor={C.blue} />}
          showsVerticalScrollIndicator={false}
        >
          {!hasData && activeTab === 'overview' ? (
            <EmptyState
              icon="stats-chart-outline"
              title="Aucune donnée"
              message="Commencez par effectuer des ventes"
              onRefresh={onRefresh}
            />
          ) : (
            <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

              {/* ══ ONGLET APERÇU ══════════════════════════════════════════ */}
              {activeTab === 'overview' && (
                <>
                  {/* Carte principale CA */}
                  <View style={s.mainCard}>
                    <LinearGradient
                      colors={[C.headerStart, C.headerMid, C.headerEnd]}
                      style={s.mainCardGradient}
                    >
                      <AccentBand />
                      <View style={s.mainCardInner}>
                        <View style={s.mainCardHead}>
                          <View style={s.mainCardIconWrap}>
                            <Ionicons name="trending-up-outline" size={24} color={C.white} />
                          </View>
                          <Text style={s.mainCardLabel}>Chiffre d'affaires total</Text>
                        </View>
                        <Text style={s.mainCardValue}>{formatPrice(salesStats.totalRevenue)}</Text>
                        <Text style={s.mainCardSub}>{salesStats.totalSales} ventes réalisées</Text>
                        <View style={s.mainCardFooter}>
                          <View style={s.mainCardStat}>
                            <Text style={s.mainCardStatLbl}>Panier moyen</Text>
                            <Text style={s.mainCardStatVal}>{formatPrice(salesStats.averageSaleValue)}</Text>
                          </View>
                          <View style={s.mainCardDivider} />
                          <View style={s.mainCardStat}>
                            <Text style={s.mainCardStatLbl}>Quantité totale</Text>
                            <Text style={s.mainCardStatVal}>{salesStats.totalQuantity}</Text>
                          </View>
                        </View>
                      </View>
                    </LinearGradient>
                  </View>

                  {/* Grille stats secondaires */}
                  <View style={s.grid2}>
                    {[
                      { icon: 'people-outline',      value: clientStats.totalClients,               label: 'Clients',         color: C.purple },
                      { icon: 'cube-outline',        value: productStats.totalSold,                 label: 'Produits vendus', color: C.success },
                      { icon: 'cash-outline',        value: formatPrice(salesStats.averageSaleValue), label: 'Panier moyen',   color: C.ocre },
                      { icon: 'speedometer-outline', value: `${Math.round(productStats.sellRate)}%`, label: 'Taux de vente',  color: C.blue },
                    ].map(({ icon, value, label, color }) => (
                      <View key={label} style={s.gridCard}>
                        <View style={[s.gridCardIcon, { backgroundColor: color + '18' }]}>
                          <Ionicons name={icon} size={22} color={color} />
                        </View>
                        <Text style={s.gridCardVal}>{value}</Text>
                        <Text style={s.gridCardLbl}>{label}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Graphique revenus par heure */}
                  <View style={s.chartCard}>
                    <View style={s.chartHead}>
                      <View style={[s.chartHeadIcon, { backgroundColor: C.bluePale }]}>
                        <Ionicons name="bar-chart-outline" size={16} color={C.blue} />
                      </View>
                      <Text style={s.chartTitle}>Revenus par heure</Text>
                    </View>
                    {revenueChartData.some(d => d.value > 0) ? (
                      <BarChart
                        data={revenueChartData}
                        barWidth={22} spacing={20} roundedTop roundedBottom
                        hideRules xAxisThickness={0} yAxisThickness={0}
                        noOfSections={4}
                        maxValue={Math.max(...revenueChartData.map(d => d.value)) * 1.2 || 100}
                        height={160} initialSpacing={10}
                        yAxisTextStyle={{ color: C.textMuted, fontSize: 10 }}
                        xAxisLabelTextStyle={{ color: C.textMuted, fontSize: 9 }}
                      />
                    ) : (
                      <View style={s.emptyChart}>
                        <Ionicons name="bar-chart-outline" size={36} color={C.textSoft} />
                        <Text style={s.emptyChartTxt}>Pas de données de vente</Text>
                      </View>
                    )}
                  </View>

                  {/* Graphiques zones + top produits */}
                  <View style={s.chartRow}>
                    <View style={[s.chartCard, { flex: 1 }]}>
                      <View style={s.chartHead}>
                        <View style={[s.chartHeadIcon, { backgroundColor: C.bluePale }]}>
                          <Ionicons name="pie-chart-outline" size={15} color={C.blueLight} />
                        </View>
                        <Text style={s.chartTitle}>Zones</Text>
                      </View>
                      {pieData.length > 0 && pieData.some(d => d.value > 0) ? (
                        <PieChart
                          data={pieData}
                          donut showGradient sectionAutoFocus
                          radius={65} innerRadius={46}
                          innerCircleColor={C.surface}
                          centerLabelComponent={() => (
                            <View style={{ alignItems: 'center' }}>
                              <Text style={{ fontSize: 16, fontWeight: '700', color: C.textMain }}>
                                {clientStats.zoneStats.length}
                              </Text>
                              <Text style={{ fontSize: 9, color: C.textMuted }}>Zones</Text>
                            </View>
                          )}
                        />
                      ) : (
                        <View style={s.emptyChart}>
                          <Ionicons name="pie-chart-outline" size={36} color={C.textSoft} />
                          <Text style={s.emptyChartTxt}>Pas de clients</Text>
                        </View>
                      )}
                    </View>

                    <View style={[s.chartCard, { flex: 1 }]}>
                      <View style={s.chartHead}>
                        <View style={[s.chartHeadIcon, { backgroundColor: C.warningLight }]}>
                          <Ionicons name="star-outline" size={15} color={C.ocre} />
                        </View>
                        <Text style={s.chartTitle}>Top Produits</Text>
                      </View>
                      {productChartData.some(d => d.value > 0) ? (
                        <BarChart
                          data={productChartData}
                          barWidth={16} spacing={14} roundedTop roundedBottom
                          hideRules xAxisThickness={0} yAxisThickness={0}
                          noOfSections={3} height={140} initialSpacing={10}
                          yAxisTextStyle={{ color: C.textMuted, fontSize: 10 }}
                        />
                      ) : (
                        <View style={s.emptyChart}>
                          <Ionicons name="cube-outline" size={36} color={C.textSoft} />
                          <Text style={s.emptyChartTxt}>Pas de produits</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </>
              )}

              {/* ══ ONGLET CLIENTS ═════════════════════════════════════════ */}
              {activeTab === 'clients' && (
                <>
                  {/* Tuiles insight */}
                  <View style={s.insightRow}>
                    {[
                      { icon: 'people-outline',     value: clientStats.totalClients,              label: 'Clients',      color: C.purple },
                      { icon: 'trending-up-outline', value: formatPrice(clientStats.totalClientRevenue), label: 'Revenus', color: C.success },
                      { icon: 'calculator-outline', value: formatPrice(clientStats.averageClientValue), label: 'Panier moy.', color: C.blue },
                    ].map(({ icon, value, label, color }) => (
                      <View key={label} style={s.insightCard}>
                        <View style={[s.insightIcon, { backgroundColor: color + '18' }]}>
                          <Ionicons name={icon} size={20} color={color} />
                        </View>
                        <Text style={s.insightVal}>{value}</Text>
                        <Text style={s.insightLbl}>{label}</Text>
                      </View>
                    ))}
                  </View>

                  {clientStats.zoneStats.length > 0 && (
                    <View style={s.chartCard}>
                      <View style={s.chartHead}>
                        <View style={[s.chartHeadIcon, { backgroundColor: C.bluePale }]}>
                          <Ionicons name="map-outline" size={16} color={C.blue} />
                        </View>
                        <Text style={s.chartTitle}>Performance par zone</Text>
                      </View>
                      <BarChart
                        data={zoneChartData}
                        barWidth={28} spacing={16} roundedTop roundedBottom
                        showGradient gradientColor={C.blueLight} frontColor={C.blue}
                        height={200} initialSpacing={10}
                        yAxisTextStyle={{ color: C.textMuted, fontSize: 11 }}
                        xAxisLabelTextStyle={{ color: C.textMuted, fontSize: 10 }}
                      />
                    </View>
                  )}

                  {clientStats.topClients.length > 0 && (
                    <View style={s.listCard}>
                      <View style={s.listCardHead}>
                        <View style={[s.chartHeadIcon, { backgroundColor: C.warningLight }]}>
                          <Ionicons name="trophy-outline" size={15} color={C.ocre} />
                        </View>
                        <Text style={s.listCardTitle}>Top Clients</Text>
                      </View>
                      {clientStats.topClients.map((client, i) => (
                        <View
                          key={client.id || i}
                          style={[s.listItem, { backgroundColor: i % 2 === 0 ? C.surface : C.bluePale2 }]}
                        >
                          <View style={[s.rankBadge,
                            i === 0 && { backgroundColor: '#FFD700' },
                            i === 1 && { backgroundColor: '#C0C0C0' },
                            i === 2 && { backgroundColor: '#CD7F32' },
                            i > 2  && { backgroundColor: C.border },
                          ]}>
                            <Text style={s.rankTxt}>{i + 1}</Text>
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={s.clientName}>{client.full_name || 'Client sans nom'}</Text>
                            <View style={s.infoItem}>
                              <Ionicons name="location-outline" size={10} color={C.textSoft} />
                              <Text style={s.infoTxt}>{client.zone || 'Non spécifié'}</Text>
                            </View>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={s.clientAmount}>{formatPrice(client.amount)}</Text>
                            <Text style={s.infoTxt}>{client.phone ? formatPhone(client.phone) : '—'}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}

              {/* ══ ONGLET PRODUITS ════════════════════════════════════════ */}
              {activeTab === 'products' && (
                <>
                  <View style={s.insightRow}>
                    {[
                      { icon: 'cube-outline',              value: productStats.totalAssigned,   label: 'Assignés',  color: C.purple },
                      { icon: 'checkmark-circle-outline',  value: productStats.totalSold,       label: 'Vendus',    color: C.success },
                      { icon: 'time-outline',              value: productStats.remainingStock,  label: 'Restants',  color: C.warning },
                    ].map(({ icon, value, label, color }) => (
                      <View key={label} style={s.insightCard}>
                        <View style={[s.insightIcon, { backgroundColor: color + '18' }]}>
                          <Ionicons name={icon} size={20} color={color} />
                        </View>
                        <Text style={s.insightVal}>{value}</Text>
                        <Text style={s.insightLbl}>{label}</Text>
                      </View>
                    ))}
                  </View>

                  {productChartData.length > 0 && (
                    <View style={s.chartCard}>
                      <View style={s.chartHead}>
                        <View style={[s.chartHeadIcon, { backgroundColor: C.bluePale }]}>
                          <Ionicons name="bar-chart-outline" size={16} color={C.blue} />
                        </View>
                        <Text style={s.chartTitle}>Top Produits Vendus</Text>
                      </View>
                      <BarChart
                        data={productChartData}
                        barWidth={32} spacing={20} roundedTop roundedBottom
                        showGradient gradientColor={C.blueLight} frontColor={C.blue}
                        height={200} initialSpacing={10}
                        yAxisTextStyle={{ color: C.textMuted, fontSize: 11 }}
                        xAxisLabelTextStyle={{ color: C.textMuted, fontSize: 10 }}
                      />
                    </View>
                  )}

                  {productStats.topProducts.length > 0 && (
                    <View style={s.listCard}>
                      <View style={s.listCardHead}>
                        <View style={[s.chartHeadIcon, { backgroundColor: C.warningLight }]}>
                          <Ionicons name="star-outline" size={15} color={C.ocre} />
                        </View>
                        <Text style={s.listCardTitle}>Produits Performants</Text>
                      </View>
                      {productStats.topProducts.map((product, i) => (
                        <View
                          key={product.product_variant?.id || i}
                          style={[s.listItem, { backgroundColor: i % 2 === 0 ? C.surface : C.bluePale2 }]}
                        >
                          <View style={s.productImgPlaceholder}>
                            <Ionicons name="cube-outline" size={18} color={C.blue} />
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={s.clientName} numberOfLines={1}>
                              {product.product_name || 'Produit'}
                            </Text>
                            <Text style={s.infoTxt}>
                              SKU: {product.product_variant?.product?.sku || 'N/A'}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={s.clientAmount}>
                              {formatPrice((product.soldQuantity || 0) * (product.product_variant?.price || 0))}
                            </Text>
                            <Text style={s.infoTxt}>{product.soldQuantity || 0} vendus</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}

              {/* Footer */}
              <View style={s.footer}>
                <Ionicons name="information-circle-outline" size={13} color={C.textSoft} />
                <Text style={s.footerTxt}>
                  Mise à jour : {formatDate(new Date().toISOString())}
                </Text>
              </View>

            </Animated.View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STYLES — Palette & motifs PointOfSaleScreen
// ═══════════════════════════════════════════════════════════════════════════════

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: C.bg },
  screen:  { flex: 1, backgroundColor: C.bg },
  centered:{ flex: 1, alignItems: 'center', justifyContent: 'center' },

  loadingTxt: { fontSize: 13, color: C.textSoft, marginTop: 10 },

  // ── Header ──────────────────────────────────────────────────────────────
  headerWrap:    { overflow: 'hidden' },
  headerContent: {
    paddingTop: Platform.OS === 'ios' ? 52 : 24,
    paddingBottom: 0, paddingHorizontal: 16,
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
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statBox: {
    flex: 1, backgroundColor: 'rgba(255,255,255,.14)',
    borderRadius: 12, paddingVertical: 10, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,.22)',
  },
  statNum: { fontSize: 15, fontWeight: '700', color: C.white },
  statLbl: { fontSize: 9, color: 'rgba(255,255,255,.6)', marginTop: 2, textAlign: 'center' },

  // ── Onglets ────────────────────────────────────────────────────────────
  tabContainer: {
    flexDirection: 'row', gap: 4,
    backgroundColor: 'rgba(255,255,255,.12)',
    borderRadius: 14, padding: 4, marginBottom: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,.2)',
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 9, borderRadius: 10, gap: 5,
  },
  tabActive:   { backgroundColor: C.white },
  tabTxt:      { fontSize: 12, fontWeight: '500', color: 'rgba(255,255,255,.55)' },
  tabTxtActive:{ color: C.blue, fontWeight: '700' },

  // ── Scroll ────────────────────────────────────────────────────────────
  scrollContent: { padding: 14, paddingBottom: 40 },

  // ── Carte principale ───────────────────────────────────────────────────
  mainCard: {
    borderRadius: 20, overflow: 'hidden', marginBottom: 16,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18, shadowRadius: 10, elevation: 5,
  },
  mainCardGradient: { overflow: 'hidden' },
  mainCardInner:    { padding: 20 },
  mainCardHead:     { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  mainCardIconWrap: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  mainCardLabel:   { fontSize: 13, color: 'rgba(255,255,255,.75)' },
  mainCardValue:   { fontSize: 30, fontWeight: '700', color: C.white, marginBottom: 4 },
  mainCardSub:     { fontSize: 12, color: 'rgba(255,255,255,.65)', marginBottom: 18 },
  mainCardFooter:  {
    flexDirection: 'row',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.2)',
    paddingTop: 14,
  },
  mainCardDivider: { width: 1, backgroundColor: 'rgba(255,255,255,.2)', marginHorizontal: 16 },
  mainCardStat:    { flex: 1 },
  mainCardStatLbl: { fontSize: 11, color: 'rgba(255,255,255,.6)', marginBottom: 4 },
  mainCardStatVal: { fontSize: 15, fontWeight: '700', color: C.white },

  // ── Grille 2×2 ─────────────────────────────────────────────────────────
  grid2: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', gap: 10, marginBottom: 16,
  },
  gridCard: {
    width: '48%', // deux colonnes, quelle que soit la largeur (téléphone ou tablette)
    backgroundColor: C.surface, borderRadius: 16, padding: 14, alignItems: 'center',
    borderWidth: 1, borderColor: C.borderLight,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  gridCardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  gridCardVal:  { fontSize: 16, fontWeight: '700', color: C.textMain, marginBottom: 4, textAlign: 'center' },
  gridCardLbl:  { fontSize: 11, color: C.textMuted, textAlign: 'center' },

  // ── Insight row (3 colonnes) ────────────────────────────────────────────
  insightRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  insightCard: {
    flex: 1, backgroundColor: C.surface, borderRadius: 16, padding: 14, alignItems: 'center',
    borderWidth: 1, borderColor: C.borderLight,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  insightIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  insightVal:  { fontSize: 14, fontWeight: '700', color: C.textMain, textAlign: 'center', marginBottom: 2 },
  insightLbl:  { fontSize: 10, color: C.textMuted, textAlign: 'center' },

  // ── Chart card ─────────────────────────────────────────────────────────
  chartCard: {
    backgroundColor: C.surface, borderRadius: 16, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: C.borderLight,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  chartRow:  { flexDirection: 'row', gap: 12 },
  chartHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 8 },
  chartHeadIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chartTitle:    { fontSize: 13, fontWeight: '700', color: C.textMain },
  emptyChart:    { height: 140, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyChartTxt: { fontSize: 12, color: C.textSoft },

  // ── List card ──────────────────────────────────────────────────────────
  listCard: {
    backgroundColor: C.surface, borderRadius: 16,
    marginBottom: 16, overflow: 'hidden',
    borderWidth: 1, borderColor: C.borderLight,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  listCardHead: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 14, borderBottomWidth: 1, borderBottomColor: C.borderLight,
  },
  listCardTitle: { fontSize: 13, fontWeight: '700', color: C.textMain },
  listItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.borderLight,
  },
  rankBadge: {
    width: 26, height: 26, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
  },
  rankTxt:    { color: C.white, fontWeight: '700', fontSize: 11 },
  clientName: { fontSize: 14, fontWeight: '600', color: C.textMain, marginBottom: 2 },
  clientAmount:{ fontSize: 13, fontWeight: '700', color: C.blue, marginBottom: 2 },

  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  infoTxt:  { fontSize: 11, color: C.textMuted },

  productImgPlaceholder: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center',
  },

  // ── Footer ─────────────────────────────────────────────────────────────
  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, padding: 14, backgroundColor: C.surface,
    borderRadius: 12, marginTop: 4,
    borderWidth: 1, borderColor: C.borderLight,
  },
  footerTxt: { fontSize: 11, color: C.textSoft },

  // ── Empty state ────────────────────────────────────────────────────────
  emptyContainer: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 20 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.textMain, textAlign: 'center', marginBottom: 6 },
  emptyDesc:  { fontSize: 13, color: C.textSoft, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.blue, borderRadius: 12,
    paddingHorizontal: 20, paddingVertical: 12,
    borderWidth: 1.5, borderColor: C.blue,
  },
  emptyBtnTxt: { color: C.white, fontSize: 14, fontWeight: '700' },
});