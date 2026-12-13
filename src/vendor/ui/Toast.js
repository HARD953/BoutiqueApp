// Message bref en bas d'écran (confirmation ou erreur), qui disparaît seul.
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../AppText';
import { Ionicons } from '@expo/vector-icons';
import { PALETTE as C } from './theme';

export const useToast = () => {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((msg, type = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ msg, type });
    timer.current = setTimeout(() => setToast(null), 2500);
  }, []);
  return { toast, show };
};

const Toast = ({ toast }) => {
  if (!toast) return null;
  const ok = toast.type !== 'error';
  return (
    <View pointerEvents="none" style={[s.toast, { backgroundColor: ok ? C.textMain : C.error }]}
      accessibilityLiveRegion="polite">
      <Ionicons name={ok ? 'checkmark-circle' : 'alert-circle'} size={18} color={ok ? '#4ADE80' : '#FFF'} />
      <Text style={s.txt}>{toast.msg}</Text>
    </View>
  );
};

const s = StyleSheet.create({
  toast: { position: 'absolute', bottom: 24, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12 },
  txt: { color: '#FFF', fontSize: 14, fontWeight: '600', flex: 1 },
});

export default Toast;
