// aiService.ts
// Google Gemini API ile halı temizleme önerileri
// ⚠️ ÖNEMLİ: Gemini API client-side'dan çağrılamaz, backend gerekli!

// Backend URL - Android emülatör için 10.0.2.2 kullanılır
// Android emülatör: 10.0.2.2 (localhost yerine)
// iOS simulator: localhost
// Fiziksel cihaz: Bilgisayarın IP adresi
// NOT: .env dosyasında EXPO_PUBLIC_BACKEND_URL=http://192.168.1.165:3000 olmalı
const BACKEND_API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://192.168.1.165:3000';

export interface AIResponse {
  suggestion: string;
  estimatedPrice?: number;
  estimatedDays?: number;
}

export interface UserContext {
  userName?: string;
  userAddress?: string;
  previousOrders?: Array<{
    carpetType: string;
    quantity: number;
    stainNote?: string;
    status: string;
  }>;
  totalOrdersCount?: number;
}

export const getAISuggestion = async (
  carpetType: string,
  quantity: number,
  stainNote: string,
  userContext?: UserContext,
  squareMeter?: number
): Promise<AIResponse> => {
  try {
    // Backend üzerinden AI önerisi al
    console.log('AI: Backend üzerinden öneri alınıyor...', BACKEND_API_URL);
    
    const backendUrl = `${BACKEND_API_URL}/api/ai/suggestion`;
    
    try {
      // Timeout ile fetch (30 saniye - Gemini API yavaş olabilir)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 saniye timeout

      try {
        const response = await fetch(backendUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            carpetType,
            quantity,
            stainNote,
            userContext,
            squareMeter,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          if (data.suggestion) {
            const suggestionText = data.suggestion;
            console.log('✅ AI: Backend\'den öneri alındı');
            console.log('📏 AI: Öneri uzunluğu:', suggestionText.length, 'karakter');
            console.log('📝 AI: Öneri başlangıcı:', suggestionText.substring(0, 100));
            console.log('📝 AI: Öneri sonu:', suggestionText.substring(Math.max(0, suggestionText.length - 100)));
            return { suggestion: suggestionText };
          }
        } else {
          console.warn('AI: Backend hatası', response.status);
          const errorText = await response.text().catch(() => '');
          console.warn('AI: Backend error response:', errorText);
        }
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          console.warn('AI: Request timeout (30 saniye)');
          throw new Error('Bağlantı zaman aşımına uğradı (30 saniye). Backend server çalışıyor mu kontrol edin: cd backend && npm start');
        }
        throw fetchError;
      }
    } catch (error: any) {
      console.warn('AI: Backend bağlantı hatası:', error.message);
      console.warn('AI: Backend URL:', BACKEND_API_URL);
      console.warn('AI: Backend server çalışıyor mu kontrol edin! (cd backend && npm start)');
      throw error; // Hatayı yukarı fırlat ki kullanıcıya gösterilebilsin
    }
    
    // Eğer buraya geldiysek, backend cevap verdi ama suggestion yok
    console.warn('AI: Backend cevap verdi ama suggestion yok, fallback kullanılıyor');
    return getFallbackSuggestion(carpetType, quantity, stainNote, userContext);
  } catch (error: any) {
    // Network/connection hatası - kullanıcıya göster
    console.error('AI servis hatası:', error);
    throw error; // Kullanıcıya gösterilmek üzere yukarı fırlat
  }
};

// Fallback: API olmadan akıllı öneriler
const getFallbackSuggestion = (
  carpetType: string,
  quantity: number,
  stainNote: string,
  userContext?: UserContext
): AIResponse => {
  const noteLower = (stainNote || '').toLowerCase();
  let suggestion = '';
  let method = '';
  let specialCare = '';

  // Halı tipine göre temel yöntem
  switch (carpetType) {
    case 'Yün Halı':
      method = 'Yün halı için pH dengeli (6.5-7.5) özel temizleme solüsyonu';
      specialCare = 'düşük ısı (maksimum 30°C) ve yumuşak fırçalama';
      break;
    case 'Sentetik Halı':
      method = 'Sentetik halı için standart buharlı temizleme yöntemi';
      specialCare = 'orta ısı (40-50°C) ve normal fırçalama';
      break;
    case 'Kilim':
      method = 'Kilim için nazik el yıkama veya düşük basınçlı buharlı temizleme';
      specialCare = 'hızlı kurutma ve gölgede asma';
      break;
    case 'Shaggy':
      method = 'Shaggy halı için özel düşük basınçlı buharlı temizleme';
      specialCare = 'düşük ısı (25-30°C), yumuşak fırça ve dikey fırçalama';
      break;
    case 'Şal':
      method = 'Şal için nazik el yıkama veya düşük basınçlı temizleme';
      specialCare = 'özenli kurutma ve düzgün asma';
      break;
    case 'Klasik Halı':
      method = 'Klasik halı için profesyonel buharlı temizleme';
      specialCare = 'orta ısı ve standart fırçalama';
      break;
    default:
      method = 'Standart profesyonel halı temizleme yöntemi';
      specialCare = 'uygun ısı ve fırçalama';
  }

  // Leke tipine göre özel öneriler
  if (noteLower.includes('kahve') || noteLower.includes('çay') || noteLower.includes('cay')) {
    suggestion = `${method} kullanılmalı. Kahve/çay lekeleri için önce soğuk su ile ön işlem, ardından organik çözücü uygulanır. ${specialCare} ile işlem tamamlanır.`;
  } else if (noteLower.includes('yağ') || noteLower.includes('yag')) {
    suggestion = `${method} kullanılmalı. Yağ lekeleri için önce yağ çözücü ön işlem, sonra derin yıkama uygulanır. ${specialCare} ile işlem tamamlanır.`;
  } else if (noteLower.includes('kan')) {
    suggestion = `${method} kullanılmalı. Kan lekesi için soğuk su ve enzim bazlı temizleyici ile ön işlem yapılır. ${specialCare} ile işlem tamamlanır.`;
  } else if (noteLower.includes('mürekkep') || noteLower.includes('murekkep')) {
    suggestion = `${method} kullanılmalı. Mürekkep lekesi için uygun solvent ile lokal işlem ve düşük ısı tercih edilir. ${specialCare} ile işlem tamamlanır.`;
  } else if (noteLower.includes('çamur') || noteLower.includes('camur')) {
    suggestion = `${method} kullanılmalı. Çamur için önce kurutma, sonra vakumlama ve ardından derin temizleme uygulanır. ${specialCare} ile işlem tamamlanır.`;
  } else if (noteLower.includes('şarap') || noteLower.includes('sarap') || noteLower.includes('kırmızı') || noteLower.includes('kirmizi')) {
    suggestion = `${method} kullanılmalı. Şarap/kırmızı leke için tuz ve soğuk su ile ön işlem, ardından özel leke çıkarıcı uygulanır. ${specialCare} ile işlem tamamlanır.`;
  } else if (noteLower.includes('çikolata') || noteLower.includes('cikolata')) {
    suggestion = `${method} kullanılmalı. Çikolata lekesi için önce kazıma, sonra soğuk su ve enzim bazlı temizleyici uygulanır. ${specialCare} ile işlem tamamlanır.`;
  } else if (stainNote && stainNote.trim().length > 0) {
    suggestion = `${method} kullanılmalı. Belirtilen leke tipine uygun lokal ön işlem uygulanıp ardından profesyonel yıkama yapılır. ${specialCare} ile işlem tamamlanır.`;
  } else {
    // Leke yoksa sadece halı tipine göre öneri
    suggestion = `${method} kullanılmalı. ${specialCare.charAt(0).toUpperCase() + specialCare.slice(1)} uygulanarak işlem tamamlanır.`;
  }

  // Adet bilgisine göre ek not
  if (quantity > 3) {
    suggestion += ` Toplu işlem nedeniyle ekstra süre ayrılacaktır.`;
  }

  // Müşteri bağlamına göre kişiselleştirme
  if (userContext) {
    if (userContext.previousOrders && userContext.previousOrders.length > 0) {
      const sameTypeOrders = userContext.previousOrders.filter(
        o => o.carpetType === carpetType
      );
      if (sameTypeOrders.length > 0) {
        suggestion += ` Bu müşteri daha önce ${sameTypeOrders.length} kez aynı tip halı temizletmiş, benzer yöntem uygulanacaktır.`;
      }
    }
    
    if (userContext.totalOrdersCount && userContext.totalOrdersCount >= 5) {
      suggestion += ` Sadık müşteri olduğu için özel özen gösterilecektir.`;
    }
  }

  return { suggestion: suggestion.trim() };
};
