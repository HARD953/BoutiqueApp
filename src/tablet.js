// Tablettes : le contenu des onglets s'affiche dans une colonne centrée de largeur confortable,
// au lieu d'être étiré sur tout l'écran. Sur téléphone, rien ne change.
import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from './ui';

export const TABLET_MIN_SIDE = 600; // plus petit côté de l'écran à partir duquel on est sur tablette
export const COLUMN_MAX_WIDTH = 760;

export const useIsTablet = () => {
  const { width, height } = useWindowDimensions();
  return Math.min(width, height) >= TABLET_MIN_SIDE;
};

export function Column({ children }) {
  const tablet = useIsTablet();
  const insets = useSafeAreaInsets();
  if (!tablet) return children;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Bande de couleur sous la barre d'état (texte blanc), sur toute la largeur */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.blueDeep }} />
      <View style={{ flex: 1, width: '100%', maxWidth: COLUMN_MAX_WIDTH, alignSelf: 'center' }}>{children}</View>
    </View>
  );
}

/** Écran d'onglet enveloppé dans la colonne (à créer une fois, hors du rendu). */
export const withColumn = (Screen) => {
  const Wrapped = (props) => <Column><Screen {...props} /></Column>;
  Wrapped.displayName = `Column(${Screen.displayName || Screen.name || 'Screen'})`;
  return Wrapped;
};
