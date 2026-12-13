// LanfiaLink Commerce : vendre et livrer (vendeurs-livreurs), commander (boutiques).
// L'écran s'adapte au compte connecté : profil « commercial » (vendeur-livreur) ou « boutique ».
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './src/AppText';

import { detectProfile, hasSession, logout, savedProfile, setSessionExpiredHandler } from './src/api';
import { C } from './src/ui';
import LoginScreen from './src/screens/LoginScreen';
import StatsScreen from './src/screens/StatsScreen';
import ShopScreen from './src/screens/ShopScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import StockScreen from './src/screens/StockScreen';
import MoneyScreen from './src/screens/MoneyScreen';
import AccountScreen from './src/screens/AccountScreen';
import SalesScreen from './src/vendor/screens/SalesScreen';
import PresaleScreen from './src/vendor/screens/PresaleScreen';
import SalesReportScreen from './src/vendor/screens/SalesReportScreen';
import VendorAccountScreen from './src/vendor/screens/VendorAccountScreen';
import DeliveriesScreen from './src/vendor/screens/DeliveriesScreen';
import VanScreen from './src/vendor/screens/VanScreen';
import { apiFetch as vendorFetch } from './src/vendor/api';
import { onNotificationTap, registerPush, unregisterPush } from './src/push';
import { setSessionExpiredHandler as setVendorSessionExpired } from './src/vendor/api';
import { loadLanguage, t, useLanguage } from './src/i18n';
import { claimOfflineData, clearOfflineData, startQueueSync } from './src/offline/queue';
import OfflineBar from './src/offline/OfflineBar';
import BrandSplash from './src/BrandSplash';
import { Column, withColumn } from './src/tablet';

const Tab = createBottomTabNavigator();
const navigation = createNavigationContainerRef();

// Onglet qui répond à une notification touchée, selon le profil (voir push.js › onNotificationTap)
const tabFor = (profile, data) => {
  if (data.run_id) return profile === 'boutique' ? null : 'Livraisons';
  if (data.order_id) return profile === 'boutique' ? 'Commandes' : profile === 'commercial' ? 'Prévente' : 'Livraisons';
  return null;
};

// Tablette : chaque écran d'onglet dans une colonne centrée (composants créés une fois, hors du rendu)
const col = Object.fromEntries(Object.entries({
  StatsScreen, ShopScreen, OrdersScreen, StockScreen, MoneyScreen, SalesScreen, PresaleScreen, SalesReportScreen, DeliveriesScreen, VanScreen,
}).map(([name, Screen]) => [name, withColumn(Screen)]));
const ICONS = {
  Accueil: 'home', Activité: 'stats-chart', Commander: 'cart', Commandes: 'receipt', Stock: 'cube', Crédit: 'wallet', Compte: 'person-circle',
  Vendre: 'cart', Prévente: 'clipboard', Performances: 'stats-chart', Livraisons: 'car', Camion: 'bus',
};
// Libellés traduits des onglets (les noms de route restent fixes : navigate('Commandes')…)
const LABELS = {
  Accueil: 'tabs.home', Activité: 'tabs.activity', Commander: 'tabs.order', Commandes: 'tabs.orders', Stock: 'tabs.stock', Crédit: 'tabs.credit', Compte: 'tabs.account',
  Vendre: 'tabs.sell', Prévente: 'tabs.presale', Performances: 'tabs.performance', Livraisons: 'tabs.deliveries', Camion: 'tabs.van',
};

// Bandeau hors ligne / envois en attente, visible sur tous les onglets.
const tabBar = (props) => (
  <>
    <OfflineBar onShowFailed={() => props.navigation.navigate('Compte')} />
    <BottomTabBar {...props} />
  </>
);

const tabOptions = ({ route }) => ({
  title: t(LABELS[route.name]),
  // Libellé à taille fixe, identique pour tous les onglets (six onglets tiennent sur un petit Android)
  tabBarLabel: ({ color }) => (
    <Text numberOfLines={1} allowFontScaling={false}
      style={{ fontSize: 10.5, fontWeight: '600', color }}>{t(LABELS[route.name])}</Text>
  ),
  headerStyle: { backgroundColor: C.blueDeep },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '700' },
  tabBarActiveTintColor: C.blue,
  tabBarInactiveTintColor: C.soft,
  tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
  tabBarAllowFontScaling: false,
  tabBarItemStyle: { paddingHorizontal: 0 },
  headerTitleAllowFontScaling: false,
  headerTitleAlign: 'center',
  tabBarIcon: ({ color, size, focused }) => (
    <Ionicons name={focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`} size={size - 2} color={color} />
  ),
});

// Commerçant (boutique ou pushcart) : commander, suivre ses commandes et son stock, payer, se financer.
const MerchantTabs = ({ onLogout }) => (
  <Tab.Navigator screenOptions={tabOptions} tabBar={tabBar}>
    {/* Accueil : les distributeurs chez qui commander (et leur catalogue) ; les chiffres sont dans « Activité » */}
    <Tab.Screen name="Accueil" component={col.ShopScreen} options={{ title: t('titles.order') }} />
    <Tab.Screen name="Commandes" component={col.OrdersScreen} options={{ title: t('titles.myOrders') }} />
    <Tab.Screen name="Stock" component={col.StockScreen} options={{ title: 'Mon stock' }} />
    <Tab.Screen name="Crédit" component={col.MoneyScreen} options={{ title: t('titles.credit') }} />
    <Tab.Screen name="Activité" component={col.StatsScreen} options={{ title: t('titles.myShop') }} />
    <Tab.Screen name="Compte">{() => <Column><AccountScreen onLogout={onLogout} /></Column>}</Tab.Screen>
  </Tab.Navigator>
);

// Vendeur-livreur : vendre (ambulant, boutiques, clients), prendre les commandes des boutiques, livrer les tournées
// confiées par le dépôt (achats, transferts, commandes) en confirmant chaque réception, suivre ses performances.
const VendorTabs = ({ onLogout }) => {
  const [van, setVan] = useState(false);  // onglet « Camion » : s'il a un véhicule ou si le dépôt lui a chargé un camion
  useEffect(() => {
    vendorFetch('/mobile-vendor/van/').then((r) => setVan(Boolean(r?.current || r?.vehicle || r?.history?.length))).catch(() => {});
  }, []);
  return (
    <Tab.Navigator screenOptions={(p) => ({ ...tabOptions(p), headerShown: false })} tabBar={tabBar}>
      <Tab.Screen name="Vendre" component={col.SalesScreen} />
      <Tab.Screen name="Prévente" component={col.PresaleScreen} />
      {van && <Tab.Screen name="Camion" component={col.VanScreen} />}
      <Tab.Screen name="Livraisons" component={col.DeliveriesScreen} />
      <Tab.Screen name="Performances" component={col.SalesReportScreen} />
      <Tab.Screen name="Compte">{() => <Column><VendorAccountScreen onLogout={onLogout} /></Column>}</Tab.Screen>
    </Tab.Navigator>
  );
};

export default function App() {
  const [profile, setProfile] = useState('loading'); // loading | out | boutique | commercial (vendeur-livreur)
  const lang = useLanguage();
  // Changer de langue remonte la navigation : on garde l'écran courant (ex. Compte) au lieu du premier onglet.
  const navState = useRef();

  // Déconnexion volontaire : les envois en attente et le cache de ce compte sont effacés.
  // (Session expirée : on garde la file, elle partira après la reconnexion.)
  const signOut = useCallback(async () => { await unregisterPush(); await logout(); await clearOfflineData().catch(() => {}); setProfile('out'); }, []);
  // Envoi des ventes et commandes saisies hors ligne, au démarrage et au retour du réseau.
  useEffect(() => startQueueSync(), []);
  // Notifications sur le téléphone, une fois connecté
  useEffect(() => { if (['boutique', 'commercial'].includes(profile)) registerPush(); }, [profile]);
  // Toucher une notification ouvre l'onglet où agir (si cet onglet existe pour ce compte)
  const pendingTab = useRef(null);  // notification touchée avant que la navigation soit prête (app fermée)
  const goTo = (tab) => { try { navigation.navigate(tab); } catch { /* onglet absent pour ce compte */ } };
  useEffect(() => onNotificationTap((data) => {
    const tab = tabFor(profile, data);
    if (!tab) return;
    if (navigation.isReady()) goTo(tab); else pendingTab.current = tab;
  }), [profile]);
  useEffect(() => {
    setSessionExpiredHandler(() => setProfile('out'));
    setVendorSessionExpired(async () => { await logout(); setProfile('out'); });
    (async () => {
      await loadLanguage();
      if (!(await hasSession())) return setProfile('out');
      const cached = await savedProfile();
      if (cached && cached !== 'livreur') return setProfile(cached);  // ancien profil « livreur » : devenu vendeur-livreur
      try { setProfile(await detectProfile()); } catch { setProfile('out'); }
    })();
  }, []);

  if (profile === 'loading') {
    // Démarrage : écran de marque plein écran pendant la vérification de la session
    return <SafeAreaProvider><BrandSplash product="commerce" /></SafeAreaProvider>;
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {profile === 'out' ? <LoginScreen onLogin={async (p) => { await claimOfflineData().catch(() => {}); setProfile(p); }} /> : (
        <NavigationContainer key={lang} ref={navigation}
          onReady={() => { if (pendingTab.current) { goTo(pendingTab.current); pendingTab.current = null; } }}
          initialState={navState.current?.who === profile ? navState.current.state : undefined}
          onStateChange={(state) => { navState.current = { who: profile, state }; }}>
          {profile === 'commercial' ? <VendorTabs onLogout={signOut} /> : <MerchantTabs onLogout={signOut} />}
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}
