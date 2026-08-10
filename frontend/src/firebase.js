import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import axios from 'axios';
import api from './services/api';

// ✅ Bridge auth token to native iOS WebView whenever it's saved to localStorage
// This works regardless of which file/component performs the login,
// since it intercepts ANY localStorage.setItem call.
(function bridgeAuthTokenToNative() {
  if (typeof window === 'undefined') return;

  const isIOSWebView = () =>
    window.webkit &&
    window.webkit.messageHandlers &&
    window.webkit.messageHandlers.authTokenHandler;

  const AUTH_KEYS = ['token', 'authToken', 'accessToken', 'jwt', 'userToken', 'supplierToken']; // common key names + app-specific tokens

  const sendTokenToNative = (value) => {
    if (isIOSWebView() && value) {
      window.webkit.messageHandlers.authTokenHandler.postMessage(value);
      console.log('✅ Bridged auth token to native iOS');
    }
  };

  // Patch localStorage.setItem to catch the login token the moment it's saved
  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (key, value) {
    originalSetItem(key, value);
    if (AUTH_KEYS.includes(key)) {
      sendTokenToNative(value);
    }
  };

  // Also check immediately on app load — covers case where token
  // was already saved from a previous session (app re-opened)
  for (const key of AUTH_KEYS) {
    const existing = localStorage.getItem(key);
    if (existing) {
      sendTokenToNative(existing);
      break;
    }
  }
})();

const firebaseConfig = {
  apiKey: "AIzaSyDxCjkGFPZT9ik2WJD0mUnYRiyEu7TYoTA",
  authDomain: "invexpenses.firebaseapp.com",
  projectId: "invexpenses",
  storageBucket: "invexpenses.firebasestorage.app",
  messagingSenderId: "832674896654",
  appId: "1:832674896654:web:03715c553d8b0b82afd55f",
  measurementId: "G-BHJ1KFVW6N"
};

const VAPID_KEY = "BLAighWR_S5zNjBNoycDIpHHMhlB1qOsfmfMhHZ3viEVBCtMD9lshBU9Qbgj0M2wi_TPlLwlv2rthx0F-nBDvps";

const determinePushApp = () => {
  if (typeof window === 'undefined') return 'invexpenses';
  const supplierToken = localStorage.getItem('supplierToken');
  if (supplierToken) return 'ninjasuppliers';

  const path = window.location.pathname.toLowerCase();
  if (path.includes('/supplier') || path.includes('/supplier-login')) {
    return 'ninjasuppliers';
  }

  return 'invexpenses';
};

let app;
let messaging;

try {
  app = initializeApp(firebaseConfig);
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    messaging = getMessaging(app);
  }
} catch (error) {
  console.warn('Firebase init error:', error);
}

export const requestNotificationPermission = async () => {
  // Check if running inside Android APK WebView with FCM Interface injected
  if (typeof window !== 'undefined' && window.AndroidFcmInterface && typeof window.AndroidFcmInterface.getFcmToken === 'function') {
    try {
      const androidToken = window.AndroidFcmInterface.getFcmToken();
      if (androidToken) {
        const appName = determinePushApp();
        await api.post('/fcm/register', { token: androidToken, platform: 'android', app: appName });
        localStorage.setItem('fcmToken', androidToken);
        console.log('Registered FCM Token from Android Native:', androidToken, appName);
        return androidToken;
      }
    } catch (e) {
      console.error('Error fetching FCM from native interface:', e);
    }
  }

  // Web fallback
  if (!messaging) return null;

  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const token = await getToken(messaging, { vapidKey: VAPID_KEY });
      if (token) {
        const appName = determinePushApp();
        // Register token with backend
        try {
          await api.post('/fcm/register', { token, platform: 'web', app: appName });
          localStorage.setItem('fcmToken', token);
          console.log('FCM Token registered with backend:', token, appName);
        } catch (backendErr) {
          console.error('Failed to register FCM token with backend:', backendErr);
        }
        return token;
      }
    } else {
      console.log('Notification permission denied');
    }
  } catch (error) {
    console.error('An error occurred while retrieving token:', error);
  }
  return null;
};

/**
 * Listen for foreground push messages
 */
export const onMessageListener = (callback) => {
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => {
    if (callback) callback(payload);
  });
};

export { app, messaging };