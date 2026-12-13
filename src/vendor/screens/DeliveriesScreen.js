// Onglet « Livraisons » du vendeur-livreur : tournées confiées par le dépôt, arrêt par arrêt. Un arrêt livre
// un achat (enlevé chez le fabricant, livré au dépôt), un transfert entre dépôts ou une commande client. À l'arrivée,
// il confirme la réception (nom de la personne qui reçoit, quantités reçues, photo, position) ou signale un échec.
// Le stock du destinataire monte à cette confirmation.
import React, { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { BottomSheet } from '../../Sheet';
import { Text, TextInput } from '../../AppText';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import { apiFetch } from '../api';
import { fileFor } from '../upload';
import { Badge, Button, C, Card, Empty, ErrorText, Loading, date, money, s } from '../../ui';
import AppHeader from '../ui/AppHeader';
import { PALETTE } from '../ui/theme';

const stopLabel = (stop) => (stop.kind === 'transfert' ? `transfert n°${stop.reference}`
  : stop.kind === 'achat' ? `achat ${stop.reference}` : `commande n°${stop.reference ?? stop.order}`);
const KIND = {
  achat: { icon: 'business', color: '#B26A00', label: 'Achat au fabricant' },
  transfert: { icon: 'swap-horizontal', color: '#2E4DB0', label: 'Transfert entre dépôts' },
  commande: { icon: 'storefront', color: '#0B5FB8', label: 'Commande client' },
};

const STOP_TONE = { a_livrer: 'amber', livree: 'green', echec: 'red' };
const RUN_TONE = { planifiee: 'amber', en_cours: 'blue', terminee: 'green' };
const FAIL_REASONS = {
  commande: ['Boutique fermée', 'Client absent', 'Client refuse la livraison', 'Pas d’argent pour payer', 'Adresse introuvable'],
  transfert: ['Dépôt fermé', 'Personne pour réceptionner', 'Marchandise abîmée', 'Véhicule en panne'],
  achat: ['Marchandise pas prête chez le fabricant', 'Fabricant fermé', 'Marchandise refusée (abîmée)', 'Véhicule en panne'],
};

export default function DeliveriesScreen() {
  const [runs, setRuns] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState(null); // { stop, fail }

  const load = useCallback(async () => {
    try { setRuns(await apiFetch('/mobile-vendor/deliveries/')); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const active = (runs || []).filter((r) => r.status !== 'terminee');
  const done = (runs || []).filter((r) => r.status === 'terminee');
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.bg }}>
      <AppHeader title="Livraisons" subtitle="Vos tournées, client par client" />
      <ScrollView contentContainerStyle={s.content}
        refreshControl={<RefreshControl colors={["#0B5FB8"]} tintColor="#0B5FB8" refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <ErrorText message={error} />
        {runs === null ? <Loading /> : !runs.length ? (
          <Empty icon="car-outline" title="Aucune tournée" text="Le dépôt vous confiera ici les achats, transferts et commandes à livrer." />
        ) : (
          <>
            {active.map((r) => <RunCard key={r.id} run={r} onAct={setActing} />)}
            {done.length > 0 && <Text style={{ fontWeight: '700', color: C.soft, marginVertical: 8 }}>Terminées cette semaine</Text>}
            {done.map((r) => <RunCard key={r.id} run={r} onAct={setActing} />)}
          </>
        )}
      </ScrollView>
      {acting && <StopModal {...acting} onClose={() => setActing(null)} onDone={() => { setActing(null); load(); }} />}
    </View>
  );
}

function RunCard({ run, onAct }) {
  const [open, setOpen] = useState(run.status !== 'terminee');
  return (
    <Card style={{ marginBottom: 12 }}>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="car" size={20} color={C.blue} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '800', fontSize: 15 }}>Tournée du {date(run.date)}</Text>
          <Text style={{ color: C.soft, fontSize: 12 }}>{run.distributor.name}{run.vehicle ? ` · ${run.vehicle}` : ''} · {run.stops_done}/{run.stops_total} livrées · {money(run.amount)}</Text>
        </View>
        <Badge label={run.status === 'planifiee' ? 'Prévue' : run.status === 'en_cours' ? 'En cours' : 'Terminée'} tone={RUN_TONE[run.status]} />
      </Pressable>
      {open && run.stops.map((stop) => {
        const kind = KIND[stop.kind] || KIND.commande;
        return (
        <View key={stop.id} style={{ borderTopWidth: 1, borderTopColor: '#E3ECF3', marginTop: 10, paddingTop: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ width: 22, fontWeight: '800', color: C.blue }}>{stop.sequence}</Text>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name={kind.icon} size={12} color={kind.color} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: kind.color }}>{kind.label}</Text>
              </View>
              <Text style={{ fontWeight: '700' }}>{stop.shop?.name}</Text>
              <Text style={{ color: C.soft, fontSize: 12 }}>{[stop.shop?.quartier, stop.shop?.commune].filter(Boolean).join(', ')} · {stopLabel(stop)} · {money(stop.total)}</Text>
            </View>
            <Badge label={stop.status_label} tone={STOP_TONE[stop.status]} />
          </View>
          {stop.pickup && stop.status === 'a_livrer' && (
            <View style={{ marginLeft: 30, marginTop: 6, padding: 8, borderRadius: 10, backgroundColor: '#FFF4E0', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="arrow-up-circle" size={18} color="#B26A00" />
              <Text style={{ flex: 1, fontSize: 12, color: C.text }}>
                D'abord, enlever chez <Text style={{ fontWeight: '800' }}>{stop.pickup.name}</Text>{stop.pickup.address ? ` · ${stop.pickup.address}` : ''}
              </Text>
              {!!stop.pickup.phone && <Pressable hitSlop={8} onPress={() => Linking.openURL(`tel:${stop.pickup.phone}`)}><Ionicons name="call" size={18} color="#B26A00" /></Pressable>}
            </View>
          )}
          <Text style={{ color: C.soft, fontSize: 12, marginLeft: 30, marginTop: 4 }}>{stop.items.map((i) => `${i.quantity} × ${i.name}`).join(' · ')}</Text>
          {stop.status === 'a_livrer' ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginLeft: 30, flexWrap: 'wrap' }}>
              {!!stop.shop?.phone && <Button kind="ghost" icon="call-outline" label="Appeler" onPress={() => Linking.openURL(`tel:${stop.shop.phone}`)} />}
              {stop.shop?.latitude != null && <Button kind="ghost" icon="navigate-outline" label="Itinéraire"
                onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${stop.shop.latitude},${stop.shop.longitude}`)} />}
              <Button icon="checkmark-circle-outline" label="Livré et reçu" onPress={() => onAct({ stop, fail: false })} />
              <Button kind="ghost" icon="close-circle-outline" label="Échec" onPress={() => onAct({ stop, fail: true })} />
            </View>
          ) : (
            <Text style={{ fontSize: 12, marginLeft: 30, marginTop: 4, color: stop.status === 'echec' ? C.red : C.green }}>
              {stop.status === 'echec' ? stop.failure_reason : `Reçue par ${stop.recipient_name}`}
            </Text>
          )}
        </View>
        );
      })}
    </Card>
  );
}

function StopModal({ stop, fail, onClose, onDone }) {
  const [value, setValue] = useState('');
  // Quantités réellement reçues par le destinataire (par défaut : tout ce qui était prévu)
  const [qty, setQty] = useState(() => Object.fromEntries(stop.items.map((i) => [i.id, i.quantity])));
  const gap = stop.items.some((i) => qty[i.id] !== i.quantity);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const takePhoto = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return Alert.alert('Permission requise', "Autorisez l'appareil photo pour joindre la preuve de livraison.");
    const result = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      if (fail) {
        await apiFetch(`/mobile-vendor/deliveries/stops/${stop.id}/fail/`, { method: 'POST', json: { reason: value } });
      } else {
        const form = new FormData();
        form.append('recipient_name', value);
        if (stop.items.every((i) => i.id != null)) form.append('received', JSON.stringify(qty));
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            form.append('latitude', String(loc.coords.latitude));
            form.append('longitude', String(loc.coords.longitude));
          }
        } catch { /* position facultative */ }
        if (photo) form.append('photo', fileFor(photo));
        await apiFetch(`/mobile-vendor/deliveries/stops/${stop.id}/deliver/`, { method: 'POST', form });
      }
      onDone();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <BottomSheet onClose={onClose}>
      <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 17, fontWeight: '800' }}>{fail ? 'Livraison impossible' : 'Confirmer la réception'}</Text>
          <Text style={{ color: C.soft }}>{stop.shop?.name} · {stopLabel(stop)} · {money(stop.total)}</Text>
          <ErrorText message={error} />
          {fail ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(FAIL_REASONS[stop.kind] || FAIL_REASONS.commande).map((r) => (
                  <Pressable key={r} onPress={() => setValue(r)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                    borderWidth: 1, borderColor: value === r ? C.blue : '#D4E4F0', backgroundColor: value === r ? '#EDF5FA' : '#fff' }}>
                    <Text style={{ fontSize: 12, color: value === r ? C.blue : C.text }}>{r}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={s.input} placeholder="Autre motif" value={value} onChangeText={setValue} />
            </>
          ) : (
            <>
              <Text style={{ fontWeight: '700', color: C.text }}>Quantités reçues</Text>
              {stop.items.map((i) => (
                <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ flex: 1, fontSize: 13 }} numberOfLines={2}>{i.name} <Text style={{ color: C.soft }}>· prévu {i.quantity}</Text></Text>
                  <Pressable hitSlop={8} onPress={() => setQty({ ...qty, [i.id]: Math.max(0, qty[i.id] - 1) })}><Ionicons name="remove-circle-outline" size={28} color={C.blue} /></Pressable>
                  <Text style={{ minWidth: 30, textAlign: 'center', fontWeight: '800', fontSize: 15 }}>{qty[i.id]}</Text>
                  <Pressable hitSlop={8} onPress={() => setQty({ ...qty, [i.id]: Math.min(i.quantity, qty[i.id] + 1) })}><Ionicons name="add-circle" size={28} color={C.blue} /></Pressable>
                </View>
              ))}
              {gap && <Text style={{ color: C.amber, fontSize: 12 }}>Écart avec ce qui était prévu : il sera enregistré.</Text>}
              <TextInput style={s.input} placeholder="Nom de la personne qui reçoit" value={value} onChangeText={setValue} />
              <Button kind="ghost" icon={photo ? 'checkmark-circle' : 'camera-outline'} label={photo ? 'Photo prise (reprendre)' : 'Photo de la livraison (facultatif)'} onPress={takePhoto} />
            </>
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button kind="ghost" label="Annuler" onPress={onClose} style={{ flex: 1 }} />
            <Button label={fail ? 'Signaler' : 'Confirmer'} busy={busy} disabled={!value.trim()} onPress={submit} style={{ flex: 1 }} />
          </View>
      </View>
    </BottomSheet>
  );
}
