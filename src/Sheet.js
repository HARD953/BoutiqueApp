// Fenêtres de l'application, au même rendu sur Android et sur iPhone.
// Android (affichage bord à bord) : la fenêtre passe sous la barre d'état et la barre de navigation ; on réserve leur
// hauteur, sinon le titre et la croix se retrouvent sous l'heure et les boutons du bas sous la barre de gestes.
// Clavier : le contenu remonte au-dessus du clavier sur les deux systèmes (Android ne redimensionne plus la fenêtre).
import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ANDROID = Platform.OS === 'android';

/** Fenêtre plein écran (feuille sur iPhone). */
export function ScreenModal({ visible = true, onClose, children, background = '#F4F6F9' }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}
      statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding"
        style={{ flex: 1, backgroundColor: background, paddingTop: ANDROID ? insets.top : 0, paddingBottom: ANDROID ? insets.bottom : 0 }}>
        {children}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Fenêtre qui monte du bas (saisie courte, confirmation). Toucher le fond la ferme. */
export function BottomSheet({ visible = true, onClose, children, style }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={[s.sheet, { paddingBottom: 20 + Math.max(insets.bottom, 24) }, style]}>
          <View style={s.grabber} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,30,46,0.4)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10, gap: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#E2E8F0', marginBottom: 6 },
});
