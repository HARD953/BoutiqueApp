// Fichier local à joindre à un FormData envoyé par apiFetch / XMLHttpRequest.
// Le nom doit garder l'extension pour que Django reconnaisse l'image.
export const fileFor = (uri, name = uri.split('/').pop() || 'photo.jpg') => ({
  uri,
  name,
  type: /\.png$/i.test(name) ? 'image/png' : 'image/jpeg',
});
