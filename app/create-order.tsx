import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, doc, getDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { auth, db } from '../firebaseConfig';
import { getAISuggestion } from '../services/aiService';

const CARPET_TYPES = [
  'Yün Halı',
  'Sentetik Halı',
  'Kilim',
  'Şal',
  'Klasik Halı',
  'Shaggy',
  'Diğer'
];

export default function CreateOrderScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [userAddress, setUserAddress] = useState('');
  const [carpetType, setCarpetType] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [stainNote, setStainNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [estimatedPrice, setEstimatedPrice] = useState<number | null>(null);
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState<number | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [showEstimate, setShowEstimate] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // Kullanıcı adresini çek
        try {
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          if (userDoc.exists()) {
            setUserAddress(userDoc.data().address || '');
          }
        } catch (error) {
          console.error("Adres alınamadı:", error);
        }
      } else {
        router.replace('/');
      }
    });

    return () => unsubscribe();
  }, []);

  // AI suggestion'dan sadece günü parse et (fiyat parse edilmiyor)
  const parseAIDays = (suggestion: string): number | null => {
    let days: number | null = null;

    // Gün parse et: "2-3 gün", "3 gün", "4-5 gün", vs.
    const daysRegex = /(\d+)(?:\s*-\s*(\d+))?\s*gün/i;
    const daysMatch = suggestion.match(daysRegex);
    if (daysMatch) {
      if (daysMatch[2]) {
        // Aralık varsa (örn: 2-3 gün), ilk sayıyı al
        days = parseInt(daysMatch[1], 10);
      } else {
        // Tek sayı varsa (örn: 3 gün)
        days = parseInt(daysMatch[1], 10);
      }
      if (isNaN(days) || days <= 0) {
        days = null;
      }
    }

    return days;
  };

  // AI ile tahmin hesaplama
  const calculateEstimate = async () => {
    if (!carpetType || !quantity) {
      Alert.alert("Uyarı", "Lütfen Halı Türü ve Adet bilgilerini giriniz.");
      return;
    }

    const qty = parseInt(quantity) || 1;
    let basePrice = 300; // Temel fiyat
    
    // Halı tipine göre fiyat ayarlaması
    if (carpetType === 'Yün Halı') basePrice = 400;
    else if (carpetType === 'Sentetik Halı') basePrice = 300;
    else if (carpetType === 'Kilim') basePrice = 250;
    else if (carpetType === 'Şal') basePrice = 200;
    else if (carpetType === 'Klasik Halı') basePrice = 350;
    else if (carpetType === 'Shaggy') basePrice = 450;

    // Leke notuna göre ek ücret
    const noteLower = stainNote.toLowerCase();
    let extraPrice = 0;
    
    if (noteLower.includes('kahve') || noteLower.includes('çay') || noteLower.includes('yağ')) {
      extraPrice = 50;
    } else if (noteLower.includes('kan') || noteLower.includes('mürekkep')) {
      extraPrice = 100;
    }

    const totalPrice = (basePrice + extraPrice) * qty;
    setEstimatedPrice(totalPrice);
    
    // Geçici tahmini teslim günü (AI'dan sonra güncellenecek)
    if (qty <= 2) {
      setEstimatedDeliveryDays(2);
    } else if (qty <= 5) {
      setEstimatedDeliveryDays(3);
    } else {
      setEstimatedDeliveryDays(4);
    }

    // AI önerisi al (async)
    setLoading(true);
    try {
      const aiResponse = await getAISuggestion(carpetType, qty, stainNote);
      const suggestionText = aiResponse.suggestion || '';
      setAiSuggestion(suggestionText);
      
      // Fiyat kod içinde hesaplanan değeri kullanıyoruz (AI'dan fiyat almıyoruz)
      // AI'dan sadece gün tahminini alıyoruz
      const aiDays = parseAIDays(suggestionText);
      if (aiDays && aiDays > 0) {
        setEstimatedDeliveryDays(aiDays);
        console.log('✅ AI günü kullanılıyor:', aiDays);
      } else {
        console.log('⚠️ AI günü parse edilemedi, mevcut gün kullanılıyor');
      }
    } catch (error) {
      console.error('AI önerisi alınamadı:', error);
      // Hata durumunda basit öneri
      setAiSuggestion('Profesyonel halı temizleme hizmeti uygulanacak.');
    } finally {
      setLoading(false);
      setShowEstimate(true);
    }
  };

  const handleSubmit = async () => {
    if (!carpetType || !quantity) {
      Alert.alert("Uyarı", "Lütfen Halı Türü ve Adet bilgilerini giriniz.");
      return;
    }

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty <= 0) {
      Alert.alert("Uyarı", "Geçerli bir adet giriniz.");
      return;
    }

    if (!user) {
      Alert.alert("Hata", "Kullanıcı bilgisi bulunamadı.");
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, "orders"), {
        userId: user.uid,
        carpetType: carpetType,
        quantity: qty,
        stainNote: stainNote || '',
        pickupAddress: userAddress || '',
        estimatedPrice: estimatedPrice || null,
        estimatedDeliveryDays: estimatedDeliveryDays || 2,
        aiSuggestion: aiSuggestion || '',
        status: 'Bekliyor',
        createdAt: new Date(),
      });

      Alert.alert("Başarılı", "Siparişiniz oluşturuldu.", [
        { text: "Tamam", onPress: () => router.back() }
      ]);
    } catch (error: any) {
      console.error("Sipariş oluşturma hatası:", error);
      Alert.alert("Hata", "Sipariş oluşturulurken bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={{flexGrow: 1}} keyboardShouldPersistTaps="handled">
        
        {/* YEŞİL HEADER */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Yeni Sipariş</Text>
          <Text style={styles.headerSubtitle}>Halı bilgilerinizi girin</Text>
        </View>

        {/* FORM ALANI */}
        <View style={styles.formContainer}>
          
          {/* Halı Türü */}
          <Text style={styles.label}>Halı Türü</Text>
          <TouchableOpacity 
            style={styles.dropdown}
            onPress={() => {
              // Basit bir seçim için Alert kullanıyoruz
              Alert.alert(
                "Halı Türü Seçin",
                "",
                CARPET_TYPES.map(type => ({
                  text: type,
                  onPress: () => setCarpetType(type)
                })).concat([{ text: "İptal", style: "cancel" }])
              );
            }}
          >
            <Text style={[styles.dropdownText, !carpetType && styles.dropdownPlaceholder]}>
              {carpetType || 'Halı türünü seçin'}
            </Text>
            <Ionicons name="chevron-down-outline" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          {/* Adet */}
          <Text style={styles.label}>Adet</Text>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="1"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="number-pad"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          {/* Leke / Not */}
          <Text style={styles.label}>Leke / Not</Text>
          <View style={[styles.inputContainer, styles.textAreaContainer]}>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Halınızda leke var mı? Özel talimatlarınız..."
              value={stainNote}
              onChangeText={setStainNote}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          {/* AI ile Tahmin Butonu */}
          <TouchableOpacity 
            style={[styles.aiButton, (!carpetType || !quantity) && styles.aiButtonDisabledContainer]}
            onPress={calculateEstimate}
            activeOpacity={0.8}
            disabled={loading || !carpetType || !quantity}
          >
            <LinearGradient
              colors={(!carpetType || !quantity) ? ['#9CA3AF', '#6B7280'] : ['#3B82F6', '#10B981']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.aiButtonGradient}
            >
              {loading ? (
                <>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={styles.aiButtonText}>AI Analiz Ediyor...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="sparkles" size={20} color="#fff" />
                  <Text style={styles.aiButtonText}>AI ile Tahmini Fiyat & Süre Al</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
          
          {/* Bilgi Notu */}
          {!carpetType || !quantity ? (
            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={16} color="#3B82F6" />
              <Text style={styles.infoText}>Halı türü ve adet bilgilerini giriniz</Text>
            </View>
          ) : null}

          {/* Tahmini Fiyat ve Süre Gösterimi */}
          {showEstimate && estimatedPrice && (
            <View style={styles.estimateCard}>
              <View style={styles.estimateRow}>
                <Text style={styles.estimateLabel}>Tahmini Fiyat</Text>
                <Text style={styles.estimateValue}>₺{estimatedPrice}</Text>
              </View>
              <View style={styles.estimateRow}>
                <Text style={styles.estimateLabel}>Tahmini Süre</Text>
                <Text style={styles.estimateValue}>{estimatedDeliveryDays}-{estimatedDeliveryDays + 1} Gün</Text>
              </View>
              {aiSuggestion && (
                <View style={styles.aiSuggestionBox}>
                  <Ionicons name="sparkles" size={16} color="#10B981" />
                  <Text style={styles.aiSuggestionText}>{aiSuggestion}</Text>
                </View>
              )}
            </View>
          )}

          {/* Siparişi Gönder Butonu */}
          <TouchableOpacity 
            style={styles.submitButton} 
            onPress={handleSubmit} 
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="send-outline" size={20} color="#fff" />
                <Text style={styles.submitButtonText}>Siparişi Gönder</Text>
              </>
            )}
          </TouchableOpacity>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    backgroundColor: '#10B981',
    paddingTop: 50,
    paddingBottom: 24,
    paddingHorizontal: 24,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 24,
    top: 50,
    padding: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  formContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 16,
  },
  dropdown: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownText: {
    fontSize: 14,
    color: '#1F2937',
  },
  dropdownPlaceholder: {
    color: '#9CA3AF',
  },
  inputContainer: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    minHeight: 50,
    justifyContent: 'center',
  },
  textAreaContainer: {
    minHeight: 100,
    paddingTop: 12,
    paddingBottom: 12,
  },
  input: {
    flex: 1,
    color: '#1F2937',
    fontSize: 14,
  },
  textArea: {
    minHeight: 80,
    paddingTop: 0,
  },
  aiButton: {
    marginTop: 24,
    borderRadius: 12,
    overflow: 'hidden',
  },
  aiButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  aiButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  estimateCard: {
    backgroundColor: '#E0F2FE',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  estimateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  estimateLabel: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  estimateValue: {
    fontSize: 18,
    color: '#1F2937',
    fontWeight: 'bold',
  },
  aiSuggestionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B98120',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  aiSuggestionText: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '500',
    flex: 1,
  },
  submitButton: {
    backgroundColor: '#10B981',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    flexDirection: 'row',
    gap: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  aiButtonDisabledContainer: {
    opacity: 0.6,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  infoText: {
    fontSize: 13,
    color: '#3B82F6',
    flex: 1,
  },
});
