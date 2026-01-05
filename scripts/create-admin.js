// Admin kullanıcı oluşturma scripti
// Kullanım: node scripts/create-admin.js

const admin = require('firebase-admin');
const readline = require('readline');

// Firebase Admin SDK'yı başlat (Firebase Console'dan service account key indirip buraya ekleyin)
// Veya Firestore Console'dan manuel olarak yapabilirsiniz

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('⚠️  Bu script Firebase Admin SDK gerektirir.');
console.log('📝 Daha kolay yöntem: Firebase Console\'dan manuel olarak yapın:\n');
console.log('1. Firebase Console\'a gidin: https://console.firebase.google.com/');
console.log('2. Projenizi seçin: carpet-cleaning-app-5f6b8');
console.log('3. Sol menüden "Firestore Database" > "Data" sekmesine gidin');
console.log('4. "users" koleksiyonunu bulun');
console.log('5. Bir kullanıcı dokümanını açın (veya yeni oluşturun)');
console.log('6. "role" alanını "admin" olarak ayarlayın');
console.log('7. Kaydedin\n');
console.log('✅ Artık bu kullanıcı ile giriş yaptığınızda işletme paneline yönlendirileceksiniz!\n');

rl.close();






