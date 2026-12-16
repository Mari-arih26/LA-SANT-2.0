/**
 * Service Worker seguro — La Santé · Gestión Humana (LA-SANT-2.0)
 * Política de privacidad estricta:
 * - SOLO almacena en caché recursos estáticos de la interfaz (íconos, logo, CSS/JS/manifest).
 * - NUNCA almacena en caché pública llamadas a Firebase, Cloud Firestore, Firebase Auth,
 *   Firebase Storage, sesiones privadas ni datos sensibles de colaboradores.
 */

const STATIC_CACHE = 'lasante-gh-static-v3';
const PRECACHE_ASSETS = [
  '/manifest.webmanifest',
  '/logo-la-sante.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

const BLOCKED_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebasestorage.googleapis.com',
  'firebaseinstallations.googleapis.com',
];

const STATIC_EXT_REGEX = /\.(?:js|css|png|jpg|jpeg|svg|webp|woff2|woff|webmanifest|ico)$/i;
const CODE_EXT_REGEX = /\.(?:js|css|webmanifest)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca cachear endpoints de autenticación, Firestore, Storage o APIs privadas
  if (
    BLOCKED_HOSTS.some((h) => url.hostname.includes(h)) ||
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('firestore') ||
    url.pathname.includes('auth')
  ) {
    return;
  }

  // Solo cachear recursos estáticos del mismo origen
  if (url.origin !== self.location.origin) return;
  if (!STATIC_EXT_REGEX.test(url.pathname)) return;

  // Network-first para JS/CSS/manifest (garantiza que cada despliegue se refleje al instante)
  if (CODE_EXT_REGEX.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
