// Historique d'une commande, du plus ancien au plus récent : statuts (qui, d'où), mise en tournée, livraison prouvée,
// transfert lié, facture, paiements, retours. Même historique que dans le dashboard.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';

import { api } from './api';
import { C, Card, Title, money, s } from './ui';

const ICON = { statut: 'time-outline', ecart: 'alert-circle-outline', livraison: 'car-outline', facture: 'document-text-outline',
  paiement: 'card-outline', retour: 'return-down-back-outline' };
const SOURCE = { Dashboard: 'le dashboard', 'App mobile': "l'app mobile" };

/** path : '/boutique/orders/12/history/' (boutique) ou '/mobile-vendor/orders/12/history/' (commercial). */
// Montants du serveur (« 1350.00 FCFA ») affichés à l'ivoirienne (« 1 350 FCFA »)
const prettyAmounts = (text) => String(text).replace(/(\d+(?:\.\d+)?)\s*FCFA/g, (_, n) => money(n));

export default function OrderHistory({ path, version }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    api(path).then((e) => alive && setEvents(e)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [path, version]);
  return (
    <Card>
      <Title icon="git-commit-outline">Suivi de la commande</Title>
      {error ? <Text style={s.muted}>{error}</Text> : null}
      {!events && !error ? <Text style={s.muted}>Chargement…</Text> : null}
      {(events || []).map((e, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
          <Ionicons name={ICON[e.kind] || 'time-outline'} size={18} color={e.kind === 'ecart' ? C.amber : C.blue} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontWeight: '700', color: C.text, flex: 1 }}>{e.label}</Text>
              <Text style={s.muted}>{new Date(e.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Text>
            </View>
            {(e.actor || e.source) ? (
              <Text style={s.muted}>{[e.actor && `par ${e.actor}`, e.source && `depuis ${SOURCE[e.source] || e.source}`].filter(Boolean).join(' · ')}</Text>
            ) : null}
            {e.detail ? <Text style={s.muted}>{prettyAmounts(e.detail)}</Text> : null}
          </View>
        </View>
      ))}
    </Card>
  );
}
