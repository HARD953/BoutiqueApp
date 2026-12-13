// Écran de marque plein écran (démarrage et connexion), dans l'esprit des grandes applis grand public :
// couleur LanfiaLink pleine page, logo qui apparaît d'un rebond, puis le formulaire monte du bas en feuille blanche.
// Même composant dans LanfiaLink Terrain et LanfiaLink Commerce (seul le nom du produit change).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Keyboard, Platform, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const BRAND = '#0B5FB8';
export const BRAND_DEEP = '#08498F';
const ACCENT = '#FFC93C'; // point jaune du logo
const { height: H } = Dimensions.get('window');

/** Logo texte « lanfialink » + nom du produit. */
export function BrandMark({ product, size = 44 }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <Text style={[st.word, { fontSize: size }]}>lanfialink</Text>
        <View style={[st.dot, { width: size * 0.22, height: size * 0.22, borderRadius: size * 0.11, marginBottom: size * 0.16 }]} />
      </View>
      {!!product && <Text style={[st.product, { fontSize: Math.max(12, size * 0.32) }]}>{product}</Text>}
    </View>
  );
}

/** Trois points qui respirent (chargement sans roue). */
function Dots() {
  const values = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = values.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 160),
      Animated.timing(v, { toValue: 1, duration: 380, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.3, duration: 380, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [values]);
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 28 }}>
      {values.map((v, i) => <Animated.View key={i} style={[st.loadDot, { opacity: v }]} />)}
    </View>
  );
}

/**
 * <BrandSplash product="terrain" />                 démarrage (logo + chargement)
 * <BrandSplash product="terrain">{formulaire}</…>   connexion : le logo remonte, la feuille du bas apparaît
 */
export default function BrandSplash({ product, children, color = BRAND }) {
  const insets = useSafeAreaInsets();
  const markScale = useRef(new Animated.Value(0.55)).current;
  const markOpacity = useRef(new Animated.Value(0)).current;
  const markY = useRef(new Animated.Value(0)).current;
  const sheetY = useRef(new Animated.Value(H)).current;
  const withSheet = !!children;
  const { width, height } = useWindowDimensions();
  const tablet = Math.min(width, height) >= 600;
  // Clavier : la feuille remonte de la hauteur que le clavier couvre réellement, et son contenu défile si la place manque.
  // iOS ne redimensionne jamais la fenêtre ; Android, en affichage bord à bord (SDK 58), non plus en général,
  // mais certains appareils le font encore : on mesure donc le bas de l'écran pour ne pas décaler deux fois.
  const rootRef = useRef(null);
  const keyboardShift = useRef(new Animated.Value(0)).current;
  const [keyboardCover, setKeyboardCover] = useState(0);

  useEffect(() => {
    if (!withSheet) return undefined;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const move = (to, duration) => Animated.timing(keyboardShift, {
      toValue: to, duration: duration || 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const apply = (cover, duration) => {
      setKeyboardCover(cover);
      move(-Math.max(0, cover - insets.bottom), duration);
    };
    const onShow = Keyboard.addListener(showEvent, (e) => {
      const { height: kh, screenY } = e.endCoordinates;
      if (Platform.OS === 'ios' || !rootRef.current) { apply(kh, e.duration); return; }
      // Android : partie de l'écran de connexion qui se trouve sous le haut du clavier
      rootRef.current.measureInWindow((x, y, w, h) => apply(Math.max(0, Math.min(kh, y + h - screenY)), e.duration));
    });
    const onHide = Keyboard.addListener(hideEvent, (e) => apply(0, e?.duration));
    return () => { onShow.remove(); onHide.remove(); };
  }, [withSheet, keyboardShift, insets.bottom]);

  const sheetMax = keyboardCover ? height - keyboardCover - insets.top - 12 : height * 0.9;

  useEffect(() => {
    const appear = Animated.parallel([
      Animated.spring(markScale, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }),
      Animated.timing(markOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]);
    if (!withSheet) { appear.start(); return; }
    Animated.sequence([
      appear,
      Animated.delay(500),
      Animated.parallel([
        Animated.timing(markY, { toValue: -H * (tablet ? 0.17 : 0.27), duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(markScale, { toValue: 0.78, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(sheetY, { toValue: 0, duration: 560, delay: 60, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    ]).start();
  }, [withSheet, tablet, markScale, markOpacity, markY, sheetY]);

  return (
    <View ref={rootRef} collapsable={false} style={[st.root, { backgroundColor: color }]}>
      <StatusBar barStyle="light-content" backgroundColor={color} />
      {/* Formes décoratives discrètes */}
      <View style={[st.blob, { width: H * 0.55, height: H * 0.55, top: -H * 0.18, right: -H * 0.2 }]} />
      <View style={[st.blob, { width: H * 0.4, height: H * 0.4, bottom: H * 0.18, left: -H * 0.22, opacity: 0.6 }]} />

      <Animated.View style={[st.center, { opacity: markOpacity, transform: [{ translateY: markY }, { scale: markScale }] }]}>
        <BrandMark product={product} size={tablet ? 64 : 44} />
        {!withSheet && <Dots />}
      </Animated.View>

      {withSheet && (
        <Animated.View style={[st.sheetWrap, tablet && st.sheetWrapTablet,
          { transform: [{ translateY: Animated.add(sheetY, keyboardShift) }] }]}>
          <View style={[st.sheet, tablet && st.sheetTablet, { maxHeight: sheetMax,
            paddingBottom: tablet ? 28 : Math.max(insets.bottom, 16) + 8 }]}>
            {!tablet && <View style={st.grabber} />}
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} bounces={false}>
              {children}
            </ScrollView>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 9999, backgroundColor: 'rgba(255,255,255,0.07)' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  word: { color: '#fff', fontWeight: '900', letterSpacing: -1.5 },
  dot: { backgroundColor: ACCENT, marginLeft: 3 },
  product: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', letterSpacing: 4, textTransform: 'uppercase', marginTop: 2 },
  loadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff' },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // Tablette : carte centrée de largeur fixe, posée au-dessus du bas d'écran
  sheetWrapTablet: { alignItems: 'center', bottom: '14%' },
  sheetTablet: { width: 520, borderRadius: 28, paddingHorizontal: 36, paddingTop: 28 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 10,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 12 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#E2E8F0', marginBottom: 14 },
});
