importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyDxCjkGFPZT9ik2WJD0mUnYRiyEu7TYoTA",
  authDomain: "invexpenses.firebaseapp.com",
  projectId: "invexpenses",
  storageBucket: "invexpenses.firebasestorage.app",
  messagingSenderId: "832674896654",
  appId: "1:832674896654:web:03715c553d8b0b82afd55f",
  measurementId: "G-BHJ1KFVW6N"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

self.addEventListener('push', (event) => {
  const payload = event.data && event.data.json ? event.data.json() : null;
  const appLabel = payload?.data?.app || 'invexpenses';
  const notificationTitle = payload?.notification?.title || payload?.title || (appLabel === 'ninjasuppliers' ? 'Ninja Suppliers' : 'InvExpenses');
  const notificationBody = payload?.notification?.body || payload?.body || '';
  const appIcon = appLabel === 'ninjasuppliers' ? '/ninjalogo-black.png' : '/invexpenses-icon.png';
  const notificationOptions = {
    body: notificationBody,
    icon: appIcon,
    badge: appIcon,
    data: payload?.data || {},
    silent: false,
    tag: payload?.data?.type || 'general-notification',
  };

  if (notificationTitle) {
    event.waitUntil(self.registration.showNotification(notificationTitle, notificationOptions));
  }
});

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const appLabel = payload.data?.app || 'invexpenses';
  const notificationTitle = payload.notification?.title || (appLabel === 'ninjasuppliers' ? 'Ninja Suppliers' : 'InvExpenses');
  const appIcon = appLabel === 'ninjasuppliers' ? '/ninjalogo-black.png' : '/invexpenses-icon.png';
  const notificationOptions = {
    body: payload.notification?.body || '',
    icon: appIcon,
    badge: appIcon,
    data: { ...(payload.data || {}), sound: 'default' },
    silent: false,
    tag: payload.data?.type || 'general-notification',
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const appLabel = event.notification?.data?.app || (event.notification?.data?.type || '').toLowerCase().includes('supplier') ? 'ninjasuppliers' : 'invexpenses';
  const appRoute = appLabel === 'ninjasuppliers' ? '/supplier-login' : '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(appRoute);
      }
    })
  );
});