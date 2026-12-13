// Bouton « retour » d'Android : dans un sous-écran (catalogue d'un distributeur, boutique choisie…), il revient
// à l'écran précédent de l'onglet au lieu de quitter l'application. Actif seulement quand l'onglet est affiché.
import { useCallback, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

export default function useBack(active, onBack) {
  const handler = useRef(onBack);
  handler.current = onBack;
  useFocusEffect(useCallback(() => {
    if (!active) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { handler.current?.(); return true; });
    return () => sub.remove();
  }, [active]));
}
