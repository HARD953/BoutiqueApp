// Identifie l'application auprès de l'API (en-tête X-Client-App) : le serveur n'ouvre à un compte que les
// applications que « Comptes & accès » lui autorise, et trace connexions et déconnexions par application.
import { API_BASE_URL } from './config';

export const CLIENT_APP = 'commerce';

const originalFetch = global.fetch;
global.fetch = (input, init = {}) => {
  const url = typeof input === 'string' ? input : input?.url;
  if (url && url.startsWith(API_BASE_URL)) {
    const headers = new Headers(init.headers || {});
    headers.set('X-Client-App', CLIENT_APP);
    return originalFetch(input, { ...init, headers });
  }
  return originalFetch(input, init);
};
