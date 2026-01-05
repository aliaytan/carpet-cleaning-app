# Backend Server Başlatma

## Hızlı Başlangıç

1. **Terminal'de backend klasörüne gidin:**
```bash
cd backend
```

2. **Dependencies yükleyin (ilk kez):**
```bash
npm install
```

3. **.env dosyası oluşturun:**
```bash
# Windows PowerShell
echo GEMINI_API_KEY=AIzaSyB8LgUn3gZOcVLpTT9QYR0uQrer8xYM15A > .env
echo PORT=3000 >> .env
```

4. **Server'ı başlatın:**
```bash
npm start
```

Server başladığında şunu göreceksiniz:
```
🚀 Backend server running on http://localhost:3000
📡 AI endpoint: http://localhost:3000/api/ai/suggestion
```

## Expo App'te Backend URL'i Ayarlama

### Android Emülatör için:
`.env` dosyasına ekleyin:
```
EXPO_PUBLIC_BACKEND_URL=http://10.0.2.2:3000
```

### iOS Simulator için:
```
EXPO_PUBLIC_BACKEND_URL=http://localhost:3000
```

### Fiziksel Cihaz için:
1. Bilgisayarınızın IP adresini bulun:
   - Windows: `ipconfig` komutu
   - Mac/Linux: `ifconfig` komutu
   
2. `.env` dosyasına ekleyin:
```
EXPO_PUBLIC_BACKEND_URL=http://192.168.1.XXX:3000
```
(XXX yerine bilgisayarınızın IP adresini yazın)

## Test

Backend çalıştıktan sonra:
1. Expo app'i yeniden başlatın
2. AI önerisi butonuna tıklayın
3. Konsolda "AI: Backend'den öneri alındı" mesajını görmelisiniz

## Sorun Giderme

**"Network request failed" hatası:**
- Backend server çalışıyor mu kontrol edin
- Backend URL'i doğru mu kontrol edin
- Firewall backend portunu engelliyor mu kontrol edin

**"Connection refused" hatası:**
- Backend server'ı başlatın: `cd backend && npm start`
- Port 3000 kullanımda mı kontrol edin







