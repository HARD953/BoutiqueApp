// Mon camion : ce que le dépôt m'a chargé ce matin, ce que j'ai vendu, ce qui doit me rester (à rendre le soir).
// La clôture de la journée (retour au dépôt, écart) se fait au dépôt, sur le dashboard.
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '../../AppText';
import { useFocusEffect } from '@react-navigation/native';

import { apiFetch } from '../api';
import { Badge, C, Card, Empty, ErrorText, Loading, Title, money, num, s } from '../../ui';
import AppHeader from '../ui/AppHeader';

const when = (d) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function VanLines({ van }) {
  return van.lines.map((l) => (
    <View key={l.variant} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderColor: C.bg }}>
      <Text style={{ flex: 1, color: C.text, fontWeight: '600' }}>{l.product}</Text>
      <Text style={s.muted}>{l.sold}/{l.loaded} vendus</Text>
      <Badge label={`${l.remaining} restant${l.remaining > 1 ? 's' : ''}`} tone={l.remaining ? 'amber' : 'green'} />
    </View>
  ));
}

const fmt = num;

// Mon véhicule : ce qu'il porte (camion chargé + commandes confiées, pas encore vendu) face à sa capacité
function VehicleCard({ vehicle }) {
  const pct = vehicle.fill?.pct;
  const tone = pct == null ? C.muted : pct > 100 ? C.red : pct >= 90 ? C.amber : C.green;
  const measures = [
    vehicle.max_weight_kg && `${fmt(vehicle.load.weight_kg)} / ${fmt(vehicle.max_weight_kg)} kg`,
    vehicle.max_volume_l && `${fmt(vehicle.load.volume_l)} / ${fmt(vehicle.max_volume_l)} L`,
    vehicle.max_units && `${vehicle.load.units} / ${vehicle.max_units} unités`,
  ].filter(Boolean);
  return (
    <Card>
      <Title icon="car-outline">{vehicle.name}{vehicle.plate ? ` · ${vehicle.plate}` : ''}</Title>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: C.bg, overflow: 'hidden', marginTop: 4 }}>
        <View style={{ width: `${Math.min(pct || 0, 100)}%`, height: '100%', backgroundColor: tone }} />
      </View>
      <Text style={{ color: tone, fontWeight: '800', marginTop: 6 }}>
        {pct == null ? 'Capacité non renseignée' : `Rempli à ${Math.round(pct)} %`}
      </Text>
      {measures.length > 0 && <Text style={s.muted}>{measures.join(' · ')}</Text>}
      {vehicle.load.unknown.length > 0 && (
        <Text style={[s.muted, { marginTop: 4 }]}>Sans poids ni volume (comptés en unités seulement) : {vehicle.load.unknown.join(', ')}</Text>
      )}
    </Card>
  );
}

export default function VanScreen() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try { setData(await apiFetch('/mobile-vendor/van/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const van = data?.current;
  return (
    <View style={s.screen}>
      <AppHeader title="Mon camion" subtitle="Chargé ce matin, vendu, à rendre ce soir" />
      <ScrollView contentContainerStyle={s.content}
        refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <ErrorText message={error} />
        {!data && !error && <Loading />}
        {data?.vehicle && <VehicleCard vehicle={data.vehicle} />}
        {data && !van && <Empty icon="car-outline" title="Pas de camion chargé" text="Quand le dépôt charge votre camion, son contenu apparaît ici." />}
        {van && (
          <>
            <Card style={{ backgroundColor: C.blueDeep, borderWidth: 0 }}>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700' }}>CHARGÉ LE {when(van.loaded_at).toUpperCase()} · {van.distributor.name}</Text>
              <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 2 }}>{van.sold} / {van.loaded} vendus</Text>
              <Text style={{ color: '#fff', fontSize: 13, marginTop: 4 }}>{money(van.sold_value)} de ventes · {van.remaining} unité(s) encore dans le camion</Text>
            </Card>
            <Card>
              <Title icon="cube-outline">Produit par produit</Title>
              <VanLines van={van} />
              <Text style={[s.muted, { marginTop: 8 }]}>Ce soir, rendez au dépôt ce qui reste : le gérant clôture votre journée. Un manquant est enregistré comme écart.</Text>
            </Card>
          </>
        )}
        {(data?.history || []).length > 0 && (
          <Card>
            <Title icon="time-outline">Mes dernières journées</Title>
            {data.history.map((h) => (
              <View key={h.order} style={{ paddingVertical: 6, borderTopWidth: 1, borderColor: C.bg }}>
                <Text style={{ color: C.text, fontWeight: '600' }}>{when(h.loaded_at)} · {h.sold}/{h.loaded} vendus · {money(h.sold_value)}</Text>
                {!!h.notes && <Text style={s.muted}>{h.notes.split('\n').slice(-1)[0]}</Text>}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
