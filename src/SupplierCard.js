// Ligne d'un distributeur chez qui commander : son image (logo ou façade, sinon initiales), nom, quartier,
// nombre de produits. Toute la ligne se touche pour ouvrir son catalogue.
import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { joinParts } from './format';
import ProductThumb from './ProductThumb';
import { Badge, C, Card, s } from './ui';
import { t } from './i18n';

export default function SupplierCard({ supplier, onPress }) {
  return (
    <Pressable onPress={onPress} testID={`supplier-${supplier.id}`}
      accessibilityRole="button" accessibilityLabel={t('shop.orderAt', { name: supplier.name })}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ProductThumb src={supplier.image} name={supplier.name} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 15, color: C.text }}>{supplier.name}</Text>
          <Text style={s.muted}>{joinParts([joinParts([supplier.quartier, supplier.commune]), t('shop.products', { count: supplier.products })], ' · ')}</Text>
        </View>
        {supplier.same_commune && <Badge label={t('shop.near')} tone="green" />}
        <Ionicons name="chevron-forward" size={18} color={C.soft} />
      </Card>
    </Pressable>
  );
}
