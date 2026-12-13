// Onglet « Crédit » : Mon crédit boutique (acheter maintenant, rembourser plus tard) et financement de stock.
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../AppText';
import { useNavigation, useRoute } from '@react-navigation/native';

import { C } from '../ui';
import CreditScreen from './CreditScreen';
import FinancingScreen from './FinancingScreen';

const TABS = [['credit', 'Crédit boutique'], ['financing', 'Financement de stock']];

export default function MoneyScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const [tab, setTab] = useState(route.params?.tab || 'credit');
  // Bouton « Crédit » ou « Financement » de l'accueil : ouvrir le bon onglet
  useEffect(() => {
    if (!route.params?.tab) return;
    setTab(route.params.tab);
    navigation.setParams({ tab: undefined });
  }, [route.params?.tab, navigation]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', margin: 16, marginBottom: 0, backgroundColor: '#E6EBF1', borderRadius: 12, padding: 3 }}>
        {TABS.map(([key, label]) => (
          <Pressable key={key} onPress={() => setTab(key)} testID={`money-tab-${key}`}
            style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: tab === key ? '#fff' : 'transparent' }}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: tab === key ? C.blue : C.muted }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'credit' ? <CreditScreen /> : <FinancingScreen />}
    </View>
  );
}
