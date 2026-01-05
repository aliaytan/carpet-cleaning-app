# Backend Server Başlatma (Windows)

## Adımlar:

1. **PowerShell veya Terminal açın**

2. **Proje dizinine gidin:**
```powershell
cd "C:\Users\Ali\Desktop\carpet-cleaning-app\backend"
```

3. **Backend server'ı başlatın:**
```powershell
npm start
```

4. **Başarılı mesajı görmelisiniz:**
```
🚀 Backend server running on http://localhost:3000
📡 AI endpoint: http://localhost:3000/api/ai/suggestion
```

## Önemli:

- Backend server'ı **ayrı bir terminal penceresinde** çalıştırın
- Expo server ile birlikte çalışacak
- Backend çalışırken terminal penceresini kapatmayın
- Durdurmak için: `Ctrl + C`

## Sorun Giderme:

**"Cannot find path" hatası:**
- Proje dizinine doğru gittiğinizden emin olun
- Tam yol: `C:\Users\Ali\Desktop\carpet-cleaning-app\backend`

**"Port 3000 already in use" hatası:**
- Başka bir uygulama port 3000'i kullanıyor
- `.env` dosyasında `PORT=3001` yapıp tekrar deneyin







