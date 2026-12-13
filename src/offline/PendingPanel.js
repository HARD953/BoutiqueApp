// Bloc « Envois » de l'onglet Compte : envois en attente (bouton Envoyer) et envois refusés par le serveur
// (Réessayer / Abandonner). Plus la confirmation de déconnexion quand des envois ne sont pas partis.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../AppText';
import { Ionicons } from '@expo/vector-icons';
import { PALETTE as C, RADIUS } from '../vendor/ui/theme';
import { discardFailed, flushQueue, readFailed, retryFailed, useOfflineStatus } from './queue';

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Déconnexion : avertit si des envois en attente vont être perdus. */
export const confirmLogout = (pending, onLogout, { title = 'Se déconnecter', label = 'Se déconnecter' } = {}) => {
  Alert.alert(title, pending
    ? `${plural(pending, 'envoi')} n’${pending > 1 ? 'ont' : 'a'} pas encore été transmis et ser${pending > 1 ? 'ont' : 'a'} perdu${pending > 1 ? 's' : ''}. Envoyez-les d’abord si possible.`
    : 'Vous devrez saisir à nouveau vos identifiants.', [
    { text: 'Annuler', style: 'cancel' },
    { text: pending ? 'Se déconnecter quand même' : label, style: 'destructive', onPress: onLogout },
  ]);
};

const PendingPanel = () => {
  const { online, pending, failed: failedCount, sending } = useOfflineStatus();
  const [failed, setFailed] = useState([]);
  useEffect(() => { readFailed().then(setFailed); }, [failedCount]);

  const discard = (job) => Alert.alert('Abandonner cet envoi ?', job.label || 'Envoi refusé', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Abandonner', style: 'destructive', onPress: () => discardFailed(job.id) },
  ]);

  return (
    <View style={s.group}>
      <View style={[s.row, !failed.length && { borderBottomWidth: 0 }]}>
        <Ionicons name={online ? 'cloud-upload-outline' : 'cloud-offline-outline'} size={18} color={C.blue} />
        <Text style={s.label}>Envois en attente</Text>
        {pending > 0 ? (
          <TouchableOpacity style={s.sendBtn} onPress={() => flushQueue()} disabled={sending}>
            {sending ? <ActivityIndicator size="small" color={C.white} /> : <Text style={s.sendTxt}>Envoyer ({pending})</Text>}
          </TouchableOpacity>
        ) : <Text style={s.value}>{online ? 'Aucun' : 'Aucun · hors ligne'}</Text>}
      </View>
      {failed.map((job, i) => (
        <View key={job.id} style={[s.row, { alignItems: 'flex-start' }, i === failed.length - 1 && { borderBottomWidth: 0 }]}>
          <Ionicons name="alert-circle" size={18} color={C.error} />
          <View style={{ flex: 1 }}>
            <Text style={s.failedTitle} numberOfLines={2}>{job.label || 'Envoi'}</Text>
            <Text style={s.failedErr} numberOfLines={3}>Refusé : {job.error}</Text>
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 6 }}>
              <TouchableOpacity onPress={() => retryFailed(job.id)}><Text style={s.action}>Réessayer</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => discard(job)}><Text style={[s.action, { color: C.error }]}>Abandonner</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

const s = StyleSheet.create({
  group: { backgroundColor: C.surface, borderRadius: RADIUS.md, borderWidth: 1, borderColor: C.border, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 52,
    borderBottomWidth: 1, borderBottomColor: C.borderLight },
  label: { flex: 1, fontSize: 16, color: C.textMain },
  value: { fontSize: 15, color: C.textMuted },
  sendBtn: { backgroundColor: C.blue, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, minWidth: 90, alignItems: 'center' },
  sendTxt: { color: C.white, fontWeight: '600', fontSize: 13 },
  failedTitle: { fontSize: 15, fontWeight: '600', color: C.textMain },
  failedErr: { fontSize: 13, color: C.textMuted, marginTop: 2 },
  action: { fontSize: 14, fontWeight: '600', color: C.blue },
});

export default PendingPanel;
