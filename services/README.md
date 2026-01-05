# AI Servis Kurulumu

## Google Gemini API Key Alma

1. **Google AI Studio'ya gidin:**
   - https://aistudio.google.com/ adresine gidin
   - Google hesabınızla giriş yapın

2. **API Key oluşturun:**
   - Sol menüden "Get API Key" butonuna tıklayın
   - "Create API Key" butonuna tıklayın
   - Yeni bir proje oluşturun veya mevcut projeyi seçin
   - API key'iniz oluşturulacak

3. **API Key'i ekleyin:**
   
   **Yöntem 1: .env dosyası (Önerilen)**
   - Proje kök dizininde `.env` dosyası oluşturun
   - İçine şunu ekleyin:
   ```
   EXPO_PUBLIC_GEMINI_API_KEY=AIza... (API key'inizi buraya yapıştırın)
   ```
   - Uygulamayı yeniden başlatın
   
   **Yöntem 2: Direkt kod içinde (Güvenlik açısından önerilmez)**
   - `services/aiService.ts` dosyasını açın
   - 4-8. satırlar arasındaki kısmı bulun ve API key'i ekleyin:
   ```typescript
   const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || 'AIza...'; // API key buraya
   ```

## Alternatif: OpenAI API Kullanımı

Eğer OpenAI kullanmak isterseniz, `aiService.ts` dosyasını şu şekilde güncelleyebilirsiniz:

```typescript
const OPENAI_API_KEY = 'YOUR_OPENAI_API_KEY';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

export const getAISuggestion = async (
  carpetType: string,
  quantity: number,
  stainNote: string
): Promise<AIResponse> => {
  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'Sen bir halı temizleme uzmanısın. Kısa ve net öneriler ver.',
          },
          {
            role: 'user',
            content: `Halı Tipi: ${carpetType}, Adet: ${quantity}, Leke: ${stainNote || 'Yok'}`,
          },
        ],
        max_tokens: 100,
      }),
    });

    const data = await response.json();
    return {
      suggestion: data.choices[0].message.content,
    };
  } catch (error) {
    return getFallbackSuggestion(carpetType, quantity, stainNote);
  }
};
```

## Not

- Gemini API ücretsiz tier'da günde 60 istek limiti var
- API key olmadan da çalışır (fallback modu)
- API key ekledikten sonra uygulamayı yeniden başlatın


