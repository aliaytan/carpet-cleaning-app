// Firebase yapılandırma dosyası
// Bu dosyayı kendi Firebase projenizin bilgileriyle doldurun

import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

// Firebase yapılandırma bilgileri
// Project ID: carpet-cleaning-app-5f6b8

// ÖNEMLİ: apiKey, messagingSenderId ve appId değerlerini Firebase Console'dan almanız gerekiyor!
// 
// Adımlar:
// 1. https://console.firebase.google.com/ adresine gidin
// 2. "carpet-cleaning-app-5f6b8" projesini seçin
// 3. Sol menüden ⚙️ (Settings) > Project settings'e tıklayın
// 4. "Your apps" bölümünde Web uygulaması yoksa "Add app" > Web (</>) butonuna tıklayın
// 5. App nickname: "Web App" yazın ve "Register app" butonuna tıklayın
// 6. Açılan ekrandaki config bilgilerini kopyalayıp aşağıdaki ilgili yerlere yapıştırın

const firebaseConfig = {
  apiKey: "AIzaSyByfqWbXaodrf0eS-_QRL4FAdx71Sm_xZA",
  authDomain: "carpet-cleaning-app-5f6b8.firebaseapp.com",
  projectId: "carpet-cleaning-app-5f6b8",
  storageBucket: "carpet-cleaning-app-5f6b8.firebasestorage.app",
  messagingSenderId: "146866704232",
  appId: "1:146866704232:web:7765b44b6e92075ee1d0dd"
};

// Firebase'i başlat
const app = initializeApp(firebaseConfig);

// Auth'u AsyncStorage ile başlat (session'lar arasında persist edilir)
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});

// Firestore'u export et
export const db = getFirestore(app);

