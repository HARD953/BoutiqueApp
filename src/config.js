// Adresse de l'API Django (EXPO_PUBLIC_API_URL dans .env.local).
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');
