// backend/server.js
// Express server for Gemini API calls (Google blocks client-side calls)

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Gemini API Key (server-side only - NEVER expose to client!)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Gemini API - Erişilebilir modeller (API key'inizin erişebildiği modeller)
// Model adında "models/" prefix'i YOK (URL'de zaten var)
const MODELS_TO_TRY = [
  { name: 'gemini-2.5-flash', version: 'v1' },      // En mantıklı default - hızlı ve yeterli
  { name: 'gemini-2.0-flash', version: 'v1' },      // Alternatif hızlı
  { name: 'gemini-2.0-flash-lite', version: 'v1' }, // En hızlı + ucuz
  { name: 'gemini-2.5-pro', version: 'v1' },        // En güçlü (daha pahalı)
];

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend server is running' });
});

// Debug endpoint - Available models listesi
app.get('/debug/models', async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      return res.status(500).json({ error: 'API key not configured' });
    }
    const url = `https://generativelanguage.googleapis.com/v1/models?key=${encodeURIComponent(key)}`;
    console.log('🔍 Debug: Fetching models from:', url.substring(0, 80) + '...');
    const r = await fetch(url);
    const text = await r.text();
    console.log('🔍 Debug: Response status:', r.status);
    console.log('🔍 Debug: Response:', text.substring(0, 500));
    res.status(r.status).send(text);
  } catch (error) {
    console.error('Debug error:', error);
    res.status(500).json({ error: error.message });
  }
});

// AI Suggestion endpoint
app.post('/api/ai/suggestion', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'API key not configured' });
    }

    const { carpetType, quantity, stainNote, userContext, squareMeter } = req.body;

    // Müşteri bağlamı bilgileri (kısa format - token tasarrufu)
    let contextInfo = '';
    if (userContext) {
      if (userContext.userName) {
        contextInfo += `Müşteri: ${userContext.userName}. `;
      }
      if (userContext.totalOrdersCount && userContext.totalOrdersCount > 0) {
        contextInfo += `${userContext.totalOrdersCount} sipariş. `;
      }
    }

    // SADECE teknik bilgi - hiçbir işlem mesajı yok
    const stainInfo = stainNote?.trim() || 'Leke yok';
    const sqmInfo = squareMeter ? `, ${squareMeter} m²` : '';
    
    // Fiyat aralığı hesapla (referans için)
    // carpetType bir özet string olabilir (örn: "Yün Halı (12m²), Sentetik Halı (8m²)")
    // Ortalama fiyat hesaplamak için basit bir yaklaşım
    let basePricePerSqm = 60; // Varsayılan
    const carpetTypeStr = (carpetType || '').toString().toLowerCase();
    if (carpetTypeStr.includes('yün')) basePricePerSqm = 90;
    else if (carpetTypeStr.includes('sentetik')) basePricePerSqm = 60;
    else if (carpetTypeStr.includes('kilim')) basePricePerSqm = 55;
    else if (carpetTypeStr.includes('şal')) basePricePerSqm = 50;
    else if (carpetTypeStr.includes('klasik')) basePricePerSqm = 75;
    else if (carpetTypeStr.includes('shaggy')) basePricePerSqm = 100;
    
    // Leke varsa ek ücret hesabı
    let extraPricePerSqm = 0;
    const stainInfoLower = stainInfo.toLowerCase();
    if (stainInfoLower.includes('kahve') || stainInfoLower.includes('çay') || stainInfoLower.includes('yağ')) {
      extraPricePerSqm = 12;
    } else if (stainInfoLower.includes('kan') || stainInfoLower.includes('mürekkep')) {
      extraPricePerSqm = 20;
    } else if (stainInfo && stainInfo.trim().length > 0 && stainInfo !== 'Leke yok') {
      extraPricePerSqm = 8;
    }
    
    const pricePerSqm = basePricePerSqm + extraPricePerSqm;
    const estimatedPriceRange = squareMeter ? Math.round(pricePerSqm * squareMeter) : null;
    const minPrice = quantity * 250; // Minimum fiyat
    
    // Frontend'de fiyat zaten hesaplanıyor, AI'dan fiyat tahmini almıyoruz
    // AI sadece gün tahmini yapacak
    // Basit gün tahmini başlangıç değeri (AI bunu geliştirecek)
    const baseSuggestedDays = quantity <= 2 ? 2 : quantity <= 5 ? 3 : 4;
    
    const prompt = `KRİTİK KURAL: FİYAT YAZMAYACAKSIN! Sadece TESLİM SÜRESİ ve LEKE YORUMU yazacaksın.

Halı: ${carpetType}, ${quantity} adet${sqmInfo}. Leke: ${stainInfo}.

KESİNLİKLE YAZMAYACAKLARIN (YASAK KELİMELER):
❌ Fiyat, ₺, TL, para, ücret, maliyet, bedel, tutar
❌ Fiyat bilgisi, fiyat tahmini, fiyat hesaplama
❌ "Fiyat: ...", "Tahmini fiyat: ...", "Toplam fiyat: ..."
❌ Herhangi bir rakamı fiyat olarak yazmak
❌ "bize ulaştı", "ulaştı", "aldık", "gördük"
❌ "teslim edilecek", "teslim edeceğiz", "yola çıkacak"
❌ "hazırladık", "temizlenip", "göndereceğiz"
❌ "Merhaba", "İyi günler", "endişelenmeyin", "teşekkür ederiz"
❌ Herhangi bir işlem/eylem bildirimi
❌ Herhangi bir nezaket ifadesi

SADECE YAZACAKLARIN (ZORUNLU):
✅ Tahmini teslim süresi (sadece gün sayısı)
✅ Leke durumu hakkında teknik yorum (varsa)

SÜRE TAHMİNİ KURALLARI:
- Halı sayısına, metrekareye ve leke durumuna göre gerçekçi bir süre tahmin et
- ${quantity} adet halı için başlangıç tahmini: ${baseSuggestedDays}-${baseSuggestedDays + 1} gün
- Eğer leke durumu karmaşıksa veya metrekare büyükse süreyi artırabilirsin
- Eğer çok basit bir siparişse süreyi azaltabilirsin
- Tahmini süreyi "X-Y gün" veya "X gün" formatında belirt

ÇIKTI FORMATI (SADECE 2 CÜMLE):
1. "Bu sipariş için tahmini teslim süresi X-Y gün." (sadece bu, başka bir şey yazma!)
2. Leke varsa: "Leke durumu hakkında teknik yorum." (sadece teknik bilgi)

DOĞRU ÖRNEK (AYNEN BÖYLE YAZ):
"Bu sipariş için tahmini teslim süresi 3-4 gün. Kırmızı kan lekesi için özel ön işlem ve enzim bazlı temizleyici kullanılacak."

YANLIŞ ÖRNEKLER (KESINLIKLE YAPMA!):
❌ "Bu sipariş için tahmini fiyat ₺450 ve teslim süresi 3-4 gün."
❌ "Fiyat tahmini yapıldı. Teslim süresi 3-4 gün."
❌ "Toplam ücret hesaplandı. Teslim süresi 3-4 gün."
❌ Herhangi bir fiyat bilgisi içeren cümle

ÖNEMLİ: Eğer fiyat hakkında bir şey yazarsan, yanıtın REDDEDİLECEK. Sadece teslim süresi ve leke yorumu yaz!`;

    const requestBody = {
      contents: [
        {
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1500, // Yüksek limit - tam mesajlar için
        topP: 0.9,
        topK: 40,
      },
    };

    // Modelleri sırayla dene - DOĞRU FORMAT
    for (const modelConfig of MODELS_TO_TRY) {
      // Doğru format: https://generativelanguage.googleapis.com/{version}/models/{model}:generateContent?key=API_KEY
      const url = `https://generativelanguage.googleapis.com/${modelConfig.version}/models/${modelConfig.name}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      
      console.log(`Trying model: ${modelConfig.name} (${modelConfig.version})`);
      console.log(`URL: ${url.substring(0, 100)}...`);
      
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        });

        // Response'u tam olarak oku
        const rawText = await response.text();
        console.log(`📥 Raw response length: ${rawText.length} characters`);
        console.log(`📥 Raw response preview: ${rawText.substring(0, 200)}...`);

        if (response.ok) {
          let data;
          try {
            data = JSON.parse(rawText);
          } catch (parseError) {
            console.error(`❌ JSON parse error for ${modelConfig.name}:`, parseError);
            console.error(`Raw text:`, rawText);
            continue;
          }

          if (data.error) {
            console.warn(`Model ${modelConfig.name} error:`, data.error.message);
            continue; // Sonraki modeli dene
          }

          // Tüm parts'ları birleştir (bazı durumlarda birden fazla part olabilir)
          const parts = data.candidates?.[0]?.content?.parts || [];
          console.log(`📦 Number of parts: ${parts.length}`);
          
          let fullSuggestion = '';
          for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            if (part.text) {
              console.log(`📝 Part ${i} length: ${part.text.length} chars`);
              fullSuggestion += part.text;
            }
          }
          const suggestion = fullSuggestion.trim();

          console.log(`📝 Full suggestion (${suggestion.length} chars):`, suggestion);
          console.log(`📝 Suggestion ends with: "...${suggestion.substring(suggestion.length - 50)}"`);

          if (suggestion && suggestion.length >= 10) {
          // Finish reason kontrolü
          const finishReason = data.candidates?.[0]?.finishReason;
          console.log(`🏁 Finish reason: ${finishReason}`);
          
          if (finishReason && finishReason !== 'STOP') {
            console.warn(`⚠️ Warning: Finish reason is ${finishReason}`);
          }
          
          console.log(`✅ Success with model: ${modelConfig.name}`);
          return res.json({ suggestion: suggestion });
          }
        } else if (response.status === 404) {
          console.warn(`Model ${modelConfig.name} not found, trying next...`);
          continue; // Sonraki modeli dene
        } else {
          console.warn(`Model ${modelConfig.name} error (${response.status}):`, rawText.substring(0, 100));
          continue; // Sonraki modeli dene
        }
      } catch (error) {
        console.warn(`Model ${modelConfig.name} failed:`, error.message);
        continue; // Sonraki modeli dene
      }
    }

    // Hiçbir model çalışmadı
    console.error('All models failed, returning error');
    return res.status(500).json({ error: 'AI service unavailable - all models failed' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📡 AI endpoint: http://localhost:${PORT}/api/ai/suggestion`);
});

