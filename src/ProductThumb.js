// Vignette d'un produit à côté de son nom (image de 128 px fournie par le serveur, ~5 Ko, mise en cache par
// le téléphone). Sans image : pastille colorée aux initiales du produit.
import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { Text } from './AppText';
import { API_BASE_URL } from './config';

const ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');
const COLORS = ['#0B5FB8', '#0A9E7A', '#D08A00', '#2E4DB0', '#B03318', '#0E8C8C', '#8E44AD', '#C0392B'];
const colorOf = (name) => COLORS[[...(name || '?')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const initialsOf = (name) => (name || '?').split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ0-9]/.test(w)).slice(0, 2)
  .map((w) => w[0]).join('').toUpperCase() || '?';

export default function ProductThumb({ src, name, size = 36 }) {
  const [broken, setBroken] = useState(false);
  const uri = src && src.startsWith('/') ? `${ORIGIN}${src}` : src;
  const box = { width: size, height: size, borderRadius: Math.round(size / 4), overflow: 'hidden' };
  if (uri && !broken) {
    return <Image source={{ uri }} style={[box, { backgroundColor: '#EDF2F7' }]} resizeMode="cover"
      onError={() => setBroken(true)} accessibilityLabel={name} />;
  }
  return (
    <View style={[box, { backgroundColor: colorOf(name), alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: Math.max(10, size * 0.36) }}>{initialsOf(name)}</Text>
    </View>
  );
}
