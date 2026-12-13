// Onglet « Ventes » : vente ambulante (pushcart), vente aux boutiques et clients pushcart.
import React, { useState } from 'react';
import { View } from 'react-native';
import AppHeader from '../ui/AppHeader';
import Segmented from '../ui/Segmented';
import { PALETTE } from '../ui/theme';
import ProductsScreen from './ProductsScreen';
import ProductsScreenPOS from './ProductsScreenPOS';
import CollectionScreen from './CollectionScreen';
import { t } from '../../i18n';

// Fonction (et non constante) : les libellés suivent la langue choisie dans Compte.
const modes = () => [
  { value: 'ambulant', label: t('sale.modes.ambulant'), subtitle: t('sale.modes.ambulantSub') },
  { value: 'boutique', label: t('sale.modes.shops'), subtitle: t('sale.modes.shopsSub') },
  { value: 'clients', label: t('sale.modes.clients'), subtitle: t('sale.modes.clientsSub') },
];

const SalesScreen = () => {
  const [mode, setMode] = useState('ambulant');
  const MODES = modes();
  const current = MODES.find((m) => m.value === mode);
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.bg }}>
      <AppHeader title={t('sale.title')} subtitle={current.subtitle}>
        <Segmented options={MODES} value={mode} onChange={setMode} />
      </AppHeader>
      {mode === 'ambulant' && <ProductsScreen embedded />}
      {mode === 'boutique' && <ProductsScreenPOS embedded />}
      {mode === 'clients' && <CollectionScreen embedded />}
    </View>
  );
};

export default SalesScreen;
