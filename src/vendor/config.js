// Même adresse d'API que le reste de l'app.
import { API_BASE_URL } from '../config';

export { API_BASE_URL };
export const MEDIA_ROOT = API_BASE_URL.replace(/\/api$/, '');
