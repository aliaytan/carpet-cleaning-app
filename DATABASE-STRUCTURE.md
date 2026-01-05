# 📊 Veritabanı Yapısı (Firestore)

Bu dokümantasyon, Halı Yıkama Uygulaması'nın Firebase Firestore veritabanı yapısını açıklamaktadır.

## 🔥 Firebase Projesi

- **Project ID**: `carpet-cleaning-app-5f6b8`
- **Database**: Firestore (NoSQL)
- **Authentication**: Firebase Authentication (Email/Password)

---

## 📁 Koleksiyonlar (Collections)

### 1. `users` Koleksiyonu

Kullanıcı bilgilerini saklar. Her doküman bir kullanıcıyı temsil eder.

**Doküman ID**: Firebase Auth UID (otomatik)

**Alanlar (Fields)**:
```typescript
{
  name: string;              // Kullanıcı adı soyadı
  phone: string;              // Telefon numarası (örn: "05551234567")
  address: string;            // Adres bilgisi
  role: string;                // "user" veya "admin" (varsayılan: "user")
  createdAt: Timestamp;        // Kayıt tarihi
}
```

**Örnek Doküman**:
```json
{
  "name": "Ali Yılmaz",
  "phone": "05551234567",
  "address": "İstanbul, Kadıköy",
  "role": "user",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

**Admin Kullanıcı Oluşturma**:
- Firebase Console → Firestore → `users` koleksiyonu
- İlgili kullanıcı dokümanını aç
- `role` alanını `"admin"` olarak değiştir

---

### 2. `orders` Koleksiyonu

Sipariş bilgilerini saklar. Her doküman bir siparişi temsil eder.

**Doküman ID**: Otomatik (Firestore tarafından oluşturulur)

**Alanlar (Fields)**:
```typescript
{
  userId: string;                    // Siparişi oluşturan kullanıcının UID'si
  carpetType: string;                // Halı tipi (örn: "Yünlü", "Sentetik", "İpek")
  quantity: number;                  // Adet (opsiyonel)
  squareMeter: number;               // Metrekare (m²)
  stainNote: string;                 // Leke notu/açıklaması
  pickupAddress: string;             // Teslim alınacak adres
  contactPhone: string;              // İletişim telefonu
  estimatedPrice: number | null;      // AI tarafından tahmin edilen fiyat (TL)
  estimatedDeliveryDays: number;     // Tahmini teslimat günü (varsayılan: 2)
  aiSuggestion: string;              // AI'ın teknik yorumu (fiyat, süre, leke yorumu)
  status: string;                    // Sipariş durumu:
                                     //   - "Bekliyor" (yeni sipariş)
                                     //   - "Yıkanıyor" veya "Yıkamada" (işlemde)
                                     //   - "Teslim Edildi" (tamamlandı)
                                     //   - "İptal Edildi" (iptal edildi)
  createdAt: Timestamp;              // Sipariş oluşturulma tarihi
  updatedAt?: Timestamp;             // Son güncelleme tarihi (opsiyonel)
}
```

**Örnek Doküman**:
```json
{
  "userId": "abc123xyz",
  "carpetType": "Yünlü",
  "quantity": 1,
  "squareMeter": 12.5,
  "stainNote": "Kahve lekesi var, eski leke",
  "pickupAddress": "İstanbul, Kadıköy, Moda Caddesi No:15",
  "contactPhone": "05551234567",
  "estimatedPrice": 450,
  "estimatedDeliveryDays": 3,
  "aiSuggestion": "Tahmini fiyat: 450 TL. Teslimat süresi: 3 gün. Kahve lekesi için özel temizlik gerekebilir.",
  "status": "Bekliyor",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

**Sipariş Durumları**:
- `"Bekliyor"`: Yeni oluşturulmuş sipariş, henüz işleme alınmamış
- `"Yıkanıyor"` veya `"Yıkamada"`: Halı yıkanma sürecinde
- `"Teslim Edildi"`: İşlem tamamlandı, halı teslim edildi
- `"İptal Edildi"`: Sipariş iptal edildi (müşteri tarafından)

---

## 🔗 İlişkiler

### Users ↔ Orders İlişkisi
- **One-to-Many**: Bir kullanıcı birden fazla sipariş oluşturabilir
- **Foreign Key**: `orders.userId` → `users` doküman ID'si

**Sorgu Örneği**:
```typescript
// Bir kullanıcının tüm siparişlerini getir
const userOrders = query(
  collection(db, "orders"),
  where("userId", "==", currentUser.uid)
);
```

---

## 📈 İndeksler (Indexes)

Firestore otomatik olarak basit sorgular için indeks oluşturur. Aşağıdaki sorgular için manuel indeks gerekebilir:

1. **Kullanıcıya göre siparişler** (zaten otomatik)
2. **Duruma göre siparişler** (zaten otomatik)
3. **Tarihe göre sıralama** (zaten otomatik)

---

## 🔐 Güvenlik Kuralları (Security Rules)

**Önerilen Firestore Security Rules**:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users koleksiyonu
    match /users/{userId} {
      // Kullanıcı sadece kendi bilgilerini okuyabilir
      allow read: if request.auth != null && request.auth.uid == userId;
      // Kullanıcı sadece kendi bilgilerini oluşturabilir/güncelleyebilir
      allow create: if request.auth != null && request.auth.uid == userId;
      allow update: if request.auth != null && request.auth.uid == userId;
    }
    
    // Orders koleksiyonu
    match /orders/{orderId} {
      // Kullanıcılar kendi siparişlerini okuyabilir
      allow read: if request.auth != null && 
        (resource.data.userId == request.auth.uid || 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      
      // Kullanıcılar sipariş oluşturabilir
      allow create: if request.auth != null && 
        request.resource.data.userId == request.auth.uid;
      
      // Sadece admin veya sipariş sahibi güncelleyebilir
      allow update: if request.auth != null && 
        (resource.data.userId == request.auth.uid || 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      
      // Sadece sipariş sahibi silebilir
      allow delete: if request.auth != null && 
        resource.data.userId == request.auth.uid;
    }
  }
}
```

---

## 📊 Veri İstatistikleri

- **Toplam Kullanıcı Sayısı**: `users` koleksiyonundaki doküman sayısı
- **Toplam Sipariş Sayısı**: `orders` koleksiyonundaki doküman sayısı
- **Aktif Siparişler**: `status != "Teslim Edildi" && status != "İptal Edildi"` olan siparişler
- **Tamamlanan Siparişler**: `status == "Teslim Edildi"` olan siparişler

---

## 🧪 Test Verileri

Test için örnek veri oluşturma:

1. **Test Kullanıcısı**:
   - Email: `test@test.com`
   - Password: `123456`
   - Firebase Console'dan `role: "admin"` yapılabilir

2. **Test Siparişi**:
   - Uygulama üzerinden normal sipariş oluşturma akışı kullanılabilir

---

## 📝 Notlar

- Tüm tarih alanları Firestore `Timestamp` tipinde saklanır
- `estimatedPrice` ve `aiSuggestion` alanları AI servisi çalışmazsa `null` olabilir
- Sipariş durumu güncellemeleri gerçek zamanlı olarak tüm cihazlara yansır (Firestore real-time listeners)
- Admin kullanıcılar tüm siparişleri görebilir ve yönetebilir

---

## 🔄 Veri Yedekleme

Firebase Console → Firestore → Settings → Backups bölümünden otomatik yedekleme ayarlanabilir.

---

**Son Güncelleme**: 2024-01-15





