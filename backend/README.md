# Backend Server - Gemini API

## ⚠️ ÖNEMLİ
Google Gemini API **client-side'dan çağrılamaz**. Bu backend server gereklidir.

## Kurulum

1. **Dependencies yükleyin:**
```bash
cd backend
npm install
```

2. **.env dosyası oluşturun:**
```bash
cp .env.example .env
```

3. **API key'i ekleyin:**
`.env` dosyasına Gemini API key'inizi ekleyin:
```
GEMINI_API_KEY=AIzaSyB8LgUn3gZOcVLpTT9QYR0uQrer8xYM15A
```

4. **Server'ı başlatın:**
```bash
npm start
```

veya development için:
```bash
npm run dev
```

## Expo App'te Kullanım

`.env` dosyasına backend URL'ini ekleyin:
```
EXPO_PUBLIC_BACKEND_URL=http://localhost:3000
```

Production için:
```
EXPO_PUBLIC_BACKEND_URL=https://your-backend-url.com
```

## Güvenlik

- ✅ API key server-side'da saklanıyor
- ✅ Client'a asla gönderilmiyor
- ✅ CORS korumalı
- ✅ Rate limiting eklenebilir







