// Bandeau commun au-dessus des onglets : « Hors ligne », « N envois en attente » (+ Envoyer), envois refusés.
// Invisible quand tout est envoyé et que le réseau est là.
import React from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../AppText';
import { Ionicons } from '@expo/vector-icons';
import { flushQueue, useOfflineStatus } from './queue';
import { PALETTE as C } from '../vendor/ui/theme';

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

const OfflineBar = ({ onShowFailed }) => {
  const { online, pending, failed, sending, lastError } = useOfflineStatus();
  if (online && !pending && !failed) return null;

  if (failed && !pending && online) {
    return (
      <TouchableOpacity style={[s.bar, { backgroundColor: C.errorLight }]} onPress={onShowFailed}
        accessibilityRole="button" accessibilityLabel="Voir les envois refusés">
        <Ionicons name="alert-circle-outline" size={16} color={C.error} />
        <Text style={[s.txt, { color: C.error }]}>{plural(failed, 'envoi')} refusé{failed > 1 ? 's' : ''} par le serveur</Text>
        <Text style={[s.link, { color: C.error }]}>Voir</Text>
      </TouchableOpacity>
    );
  }

  const tone = online ? C.blue : C.warning;
  const title = !online
    ? (pending ? `Hors ligne · ${plural(pending, 'envoi')} en attente` : 'Hors ligne · saisies gardées sur le téléphone')
    : sending ? `Envoi en cours · ${pending} restant${pending > 1 ? 's' : ''}` : `${plural(pending, 'envoi')} en attente`;

  return (
    <View style={[s.bar, { backgroundColor: online ? C.bluePale : C.warningLight }]} accessibilityLiveRegion="polite">
      <Ionicons name={online ? 'cloud-upload-outline' : 'cloud-offline-outline'} size={16} color={tone} />
      <View style={{ flex: 1 }}>
        <Text style={[s.txt, { color: tone }]} numberOfLines={1}>{title}</Text>
        {online && !sending && !!lastError && <Text style={s.sub} numberOfLines={1}>Dernier essai : {lastError}</Text>}
      </View>
      {pending > 0 && (
        <TouchableOpacity style={[s.btn, { borderColor: tone }]} onPress={() => flushQueue()} disabled={sending}
          accessibilityRole="button" accessibilityLabel="Envoyer maintenant">
          {sending ? <ActivityIndicator size="small" color={tone} /> : <Text style={[s.btnTxt, { color: tone }]}>Envoyer</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
};

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: C.border },
  txt: { flex: 1, fontSize: 13, fontWeight: '600' },
  sub: { fontSize: 11, color: C.textMuted, marginTop: 1 },
  link: { fontSize: 13, fontWeight: '700' },
  btn: { minWidth: 76, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, borderWidth: 1 },
  btnTxt: { fontSize: 12, fontWeight: '700' },
});

export default OfflineBar;
