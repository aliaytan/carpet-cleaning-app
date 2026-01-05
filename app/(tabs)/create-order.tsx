import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, query, where, getDocs } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { auth, db } from '../../firebaseConfig';
import { getAISuggestion } from '../../services/aiService';
import CarpetTypeModal from '../../components/CarpetTypeModal';

export default function CreateOrderScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [userAddress, setUserAddress] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userName, setUserName] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [carpetItems, setCarpetItems] = useState<Array<{
    id: string;
    carpetType: string;
    squareMeter: string;
    stainNote: string;
    estimatedPrice?: number;
  }>>([]);
  const [currentCarpetType, setCurrentCarpetType] = useState('');
  const [currentSquareMeter, setCurrentSquareMeter] = useState('');
  const [currentStainNote, setCurrentStainNote] = useState('');
  const [generalNote, setGeneralNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [totalEstimatedPrice, setTotalEstimatedPrice] = useState<number | null>(null);
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState<number | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [showEstimate, setShowEstimate] = useState(false);
  const [showCarpetTypeModal, setShowCarpetTypeModal] = useState(false);
  const [previousOrders, setPreviousOrders] = useState<any[]>([]);
  const [step, setStep] = useState<'carpets' | 'details'>('carpets');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // Kullanıcı bilgilerini çek
        try {
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setUserAddress(userData.address || '');
            setUserPhone(userData.phone || '');
            setUserName(userData.name || '');
            // Varsayılan olarak kullanıcının kayıtlı bilgilerini kullan
            setPickupAddress(userData.address || '');
            setContactPhone(userData.phone || '');
          }
          
          // Kullanıcının önceki siparişlerini çek (AI kişiselleştirme için)
          const ordersQuery = query(
            collection(db, "orders"),
            where("userId", "==", currentUser.uid)
          );
          const ordersSnapshot = await getDocs(ordersQuery);
          const ordersData = ordersSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          setPreviousOrders(ordersData);
        } catch (error) {
          console.error("Kullanıcı bilgisi alınamadı:", error);
        }
      } else {
        router.replace('/');
      }
    });

    return () => unsubscribe();
  }, []);

  // Tek bir halı için fiyat hesaplama
  const calculateItemPrice = (carpetType: string, squareMeter: number, stainNote: string): number => {
    // Halı tipine göre metrekare başına fiyat (TL/m²)
    let pricePerSqm = 60; // Temel fiyat
    
    if (carpetType === 'Yün Halı') pricePerSqm = 90;
    else if (carpetType === 'Sentetik Halı') pricePerSqm = 60;
    else if (carpetType === 'Kilim') pricePerSqm = 55;
    else if (carpetType === 'Şal') pricePerSqm = 50;
    else if (carpetType === 'Klasik Halı') pricePerSqm = 75;
    else if (carpetType === 'Shaggy') pricePerSqm = 100;

    // Leke notuna göre ek ücret (metrekare başına)
    const noteLower = stainNote.toLowerCase();
    let extraPricePerSqm = 0;
    
    if (noteLower.includes('kahve') || noteLower.includes('çay') || noteLower.includes('yağ')) {
      extraPricePerSqm = 12;
    } else if (noteLower.includes('kan') || noteLower.includes('mürekkep')) {
      extraPricePerSqm = 20;
    } else if (stainNote && stainNote.trim().length > 0) {
      extraPricePerSqm = 8;
    }

    // Minimum fiyat kontrolü
    const basePrice = (pricePerSqm + extraPricePerSqm) * squareMeter;
    const minPrice = 250;
    return Math.round(basePrice < minPrice ? minPrice : basePrice);
  };

  // Halı ekle
  const addCarpetItem = () => {
    if (!currentCarpetType || !currentSquareMeter) {
      Alert.alert("Uyarı", "Lütfen Halı Türü ve Metrekare bilgilerini giriniz.");
      return;
    }

    const sqm = parseFloat(currentSquareMeter);
    if (isNaN(sqm) || sqm <= 0) {
      Alert.alert("Uyarı", "Geçerli bir metrekare giriniz.");
      return;
    }
    
    const newItem = {
      id: Date.now().toString(),
      carpetType: currentCarpetType,
      squareMeter: currentSquareMeter,
      stainNote: currentStainNote,
      estimatedPrice: undefined,
    };

    setCarpetItems([...carpetItems, newItem]);
    setCurrentCarpetType('');
    setCurrentSquareMeter('');
    setCurrentStainNote('');
  };

  // Sonraki adıma geç
  const goToNextStep = () => {
    if (carpetItems.length === 0) {
      Alert.alert("Uyarı", "Lütfen en az bir halı ekleyiniz.");
      return;
    }
    setStep('details');
  };

  // Önceki adıma dön
  const goToPreviousStep = () => {
    setStep('carpets');
  };

  // Halı sil
  const removeCarpetItem = (id: string) => {
    const updatedItems = carpetItems.filter(item => item.id !== id);
    setCarpetItems(updatedItems);
    
    // Eğer fiyatlar hesaplanmışsa toplam fiyatı güncelle
    if (showEstimate && totalEstimatedPrice) {
      const newTotal = updatedItems.reduce((sum, item) => sum + (item.estimatedPrice || 0), 0);
      setTotalEstimatedPrice(newTotal);
    }
  };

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
    if (carpetItems.length === 0) {
      Alert.alert("Uyarı", "Lütfen en az bir halı ekleyiniz.");
      return;
    }

    // Toplam metrekare
    const totalSqm = carpetItems.reduce((sum, item) => sum + parseFloat(item.squareMeter || '0'), 0);
    
    // Tüm halılar için fiyatları hesapla
    const updatedItems = carpetItems.map(item => {
      const sqm = parseFloat(item.squareMeter || '0');
      const itemPrice = calculateItemPrice(item.carpetType, sqm, item.stainNote);
      return {
        ...item,
        estimatedPrice: itemPrice,
      };
    });
    setCarpetItems(updatedItems);
    
    // Toplam fiyatı hesapla (3 katı yok, direkt toplam)
    const baseTotalPrice = updatedItems.reduce((sum, item) => sum + (item.estimatedPrice || 0), 0);
    setTotalEstimatedPrice(baseTotalPrice);
    
    // Geçici tahmini teslim günü (AI'dan sonra güncellenecek)
    if (carpetItems.length <= 2) {
      setEstimatedDeliveryDays(2);
    } else if (carpetItems.length <= 5) {
      setEstimatedDeliveryDays(3);
    } else {
      setEstimatedDeliveryDays(4);
    }

    // AI önerisi al
    setLoading(true);
    try {
      const allStainNotes = carpetItems.map(item => item.stainNote).filter(n => n).join(', ');
      const carpetTypesSummary = carpetItems.map(item => `${item.carpetType} (${item.squareMeter}m²)`).join(', ');
      
      const userContext = {
        userName: userName,
        userAddress: userAddress,
        previousOrders: previousOrders.map((o: any) => ({
          carpetType: o.carpetType || '',
          quantity: o.quantity || 0,
          stainNote: o.stainNote || '',
          status: o.status || ''
        })),
        totalOrdersCount: previousOrders.length
      };
      
      // AI'a gönderilecek özet bilgi
      const summaryText = `${carpetItems.length} halı: ${carpetTypesSummary}. ${allStainNotes ? `Leke notları: ${allStainNotes}` : ''}`;
      
      const aiResponse = await getAISuggestion(
        carpetTypesSummary, 
        carpetItems.length, 
        allStainNotes || generalNote, 
        userContext, 
        totalSqm
      );
      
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
    } catch (error: any) {
      console.error('AI önerisi alınamadı:', error);
      Alert.alert(
        "Bağlantı Hatası", 
        error.message || "Backend server'a bağlanılamadı. Backend server çalışıyor mu kontrol edin.\n\nPowerShell'de: cd backend && npm start",
        [{ text: "Tamam" }]
      );
      setAiSuggestion('Profesyonel halı temizleme hizmeti uygulanacak.');
    } finally {
      setLoading(false);
      setShowEstimate(true);
    }
  };

  const handleSubmit = async () => {
    if (carpetItems.length === 0) {
      Alert.alert("Uyarı", "Lütfen en az bir halı ekleyiniz.");
      return;
    }

    if (!pickupAddress || !contactPhone) {
      Alert.alert("Uyarı", "Lütfen Teslim Alınacak Adres ve İletişim Numarası bilgilerini giriniz.");
      return;
    }

    if (contactPhone.length < 10) {
      Alert.alert("Uyarı", "Geçerli bir telefon numarası giriniz (en az 10 haneli).");
      return;
    }

    if (!user) {
      Alert.alert("Hata", "Kullanıcı bilgisi bulunamadı.");
      return;
    }

    // Toplam metrekare hesapla
    const totalSqm = carpetItems.reduce((sum, item) => sum + parseFloat(item.squareMeter || '0'), 0);

    setLoading(true);
    try {
      await addDoc(collection(db, "orders"), {
        userId: user.uid,
        items: carpetItems.map(item => ({
          carpetType: item.carpetType,
          squareMeter: parseFloat(item.squareMeter),
          stainNote: item.stainNote || '',
          estimatedPrice: item.estimatedPrice || 0,
        })),
        quantity: carpetItems.length,
        totalSquareMeter: totalSqm,
        squareMeter: totalSqm, // Geriye uyumluluk için
        carpetType: carpetItems[0]?.carpetType || '', // İlk halı tipi (geriye uyumluluk)
        stainNote: generalNote || carpetItems.map(item => item.stainNote).filter(n => n).join(', ') || '',
        pickupAddress: pickupAddress,
        contactPhone: contactPhone,
        estimatedPrice: totalEstimatedPrice || null,
        estimatedDeliveryDays: estimatedDeliveryDays || 2,
        aiSuggestion: aiSuggestion || '',
        status: 'Bekliyor',
        createdAt: new Date(),
      });

      Alert.alert("Başarılı", "Siparişiniz oluşturuldu.", [
        { text: "Tamam", onPress: () => router.replace('/(tabs)/home') }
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
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* YEŞİL HEADER */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Yeni Sipariş</Text>
          <Text style={styles.headerSubtitle}>
            {step === 'carpets' ? 'Halı bilgilerinizi girin' : 'İletişim bilgilerinizi girin'}
          </Text>
          {/* Adım Göstergesi */}
          <View style={styles.stepIndicator}>
            <View style={[styles.stepDot, step === 'carpets' && styles.stepDotActive]} />
            <View style={styles.stepLine} />
            <View style={[styles.stepDot, step === 'details' && styles.stepDotActive]} />
          </View>
        </View>

        {/* FORM ALANI */}
        <View style={styles.formContainer}>
          
          {step === 'carpets' ? (
            <>
          
          {/* Halı Listesi */}
          {carpetItems.length > 0 && (
            <View style={styles.itemsSection}>
              <Text style={styles.itemsTitle}>Eklenen Halılar ({carpetItems.length})</Text>
              {carpetItems.map((item, index) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemType}>{item.carpetType}</Text>
                    <Text style={styles.itemDetails}>
                      {item.squareMeter} m²
                    </Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.removeButton}
                    onPress={() => removeCarpetItem(item.id)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Yeni Halı Ekleme Formu */}
          <View style={styles.addItemSection}>
            <Text style={styles.sectionTitle}>Yeni Halı Ekle</Text>
            
            {/* Halı Türü */}
            <Text style={styles.label}>Halı Türü</Text>
            <TouchableOpacity 
              style={styles.dropdown}
              onPress={() => setShowCarpetTypeModal(true)}
              activeOpacity={0.7}
            >
              <Text style={[styles.dropdownText, !currentCarpetType && styles.dropdownPlaceholder]}>
                {currentCarpetType || 'Halı türünü seçin'}
              </Text>
              <Ionicons name="chevron-down-outline" size={20} color="#9CA3AF" />
            </TouchableOpacity>
            
            <CarpetTypeModal
              visible={showCarpetTypeModal}
              onClose={() => setShowCarpetTypeModal(false)}
              onSelect={(type) => setCurrentCarpetType(type)}
              selectedType={currentCarpetType}
            />

            {/* Metrekare */}
            <Text style={styles.label}>Metrekare (m²)</Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Örn: 12.5"
                value={currentSquareMeter}
                onChangeText={(text) => {
                  const numericValue = text.replace(/[^0-9.]/g, '');
                  const parts = numericValue.split('.');
                  if (parts.length > 2) {
                    setCurrentSquareMeter(parts[0] + '.' + parts.slice(1).join(''));
                  } else {
                    setCurrentSquareMeter(numericValue);
                  }
                }}
                keyboardType="decimal-pad"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Leke Notu (Bu Halı İçin) */}
            <Text style={styles.label}>Leke / Not (Opsiyonel)</Text>
            <View style={[styles.inputContainer, styles.textAreaContainer]}>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Bu halı için özel not..."
                value={currentStainNote}
                onChangeText={setCurrentStainNote}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                placeholderTextColor="#9CA3AF"
                autoCorrect={true}
                autoCapitalize="sentences"
              />
            </View>

            {/* Halı Ekle Butonu */}
            <TouchableOpacity 
              style={[styles.addItemButton, (!currentCarpetType || !currentSquareMeter) && styles.addItemButtonDisabled]}
              onPress={addCarpetItem}
              activeOpacity={0.8}
              disabled={!currentCarpetType || !currentSquareMeter}
            >
              <LinearGradient
                colors={(!currentCarpetType || !currentSquareMeter) ? ['#9CA3AF', '#6B7280'] : ['#10B981', '#059669']}
                style={styles.addItemButtonGradient}
              >
                <Ionicons name="add-circle" size={20} color="#fff" />
                <Text style={styles.addItemButtonText}>Halıyı Ekle</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Sonraki Adım Butonu */}
          {carpetItems.length > 0 && (
            <TouchableOpacity 
              style={styles.nextStepButton}
              onPress={goToNextStep}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#2563EB', '#3B82F6']}
                style={styles.nextStepButtonGradient}
              >
                <Text style={styles.nextStepButtonText}>Sonraki Adım</Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* Bilgi Notu */}
          {carpetItems.length === 0 && (
            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={16} color="#3B82F6" />
              <Text style={styles.infoText}>En az bir halı ekleyiniz</Text>
            </View>
          )}
            </>
          ) : (
            <>
              {/* İKİNCİ ADIM: İletişim Bilgileri */}
              
              {/* Eklenen Halılar Özeti */}
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Sipariş Özeti</Text>
                {carpetItems.map((item) => (
                  <View key={item.id} style={styles.summaryCarpetRow}>
                    <View style={styles.summaryCarpetInfo}>
                      <Text style={styles.summaryCarpetType}>{item.carpetType}</Text>
                      <Text style={styles.summaryCarpetDetails}>
                        {item.squareMeter} m² {item.estimatedPrice ? `• ₺${item.estimatedPrice.toLocaleString('tr-TR')}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity 
                      style={styles.summaryRemoveButton}
                      onPress={() => removeCarpetItem(item.id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="close-circle" size={24} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))}
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Halı Sayısı:</Text>
                  <Text style={styles.summaryValue}>{carpetItems.length} adet</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Toplam Metrekare:</Text>
                  <Text style={styles.summaryValue}>
                    {carpetItems.reduce((sum, item) => sum + parseFloat(item.squareMeter || '0'), 0).toFixed(1)} m²
                  </Text>
                </View>
                {totalEstimatedPrice && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Tahmini Toplam:</Text>
                    <Text style={styles.summaryValue}>
                      ₺{totalEstimatedPrice.toLocaleString('tr-TR')}
                    </Text>
                  </View>
                )}
              </View>

              {/* Teslim Alınacak Adres */}
              <Text style={styles.label}>Teslim Alınacak Adres *</Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <Ionicons name="location-outline" size={20} color="#6B7280" style={styles.inputIconTextArea} />
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Halının teslim alınacağı adres"
                  value={pickupAddress}
                  onChangeText={setPickupAddress}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  placeholderTextColor="#9CA3AF"
                  autoCorrect={true}
                  autoCapitalize="words"
                />
              </View>

              {/* İletişim Numarası */}
              <Text style={styles.label}>İletişim Numarası *</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="call-outline" size={20} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="05XX XXX XX XX"
                  value={contactPhone}
                  onChangeText={(text) => {
                    const numericValue = text.replace(/[^0-9]/g, '');
                    setContactPhone(numericValue);
                  }}
                  keyboardType="phone-pad"
                  placeholderTextColor="#9CA3AF"
                  maxLength={11}
                  autoCorrect={false}
                />
              </View>

              {/* Genel Not */}
              <Text style={styles.label}>Genel Not (Tüm Halılar İçin)</Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Tüm halılar için genel talimatlarınız..."
                  value={generalNote}
                  onChangeText={setGeneralNote}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  placeholderTextColor="#9CA3AF"
                  autoCorrect={true}
                  autoCapitalize="sentences"
                />
              </View>

              {/* AI ile Tahmin Butonu */}
              <TouchableOpacity 
                style={[styles.aiButton, styles.aiButtonDetails]}
                onPress={calculateEstimate}
                activeOpacity={0.8}
                disabled={loading}
              >
                <LinearGradient
                  colors={loading ? ['#9CA3AF', '#6B7280'] : ['#3B82F6', '#10B981']}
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

              {/* Tahmini Fiyat ve Süre Gösterimi */}
              {showEstimate && totalEstimatedPrice && (
                <View style={styles.estimateCard}>
                  <View style={styles.estimateRow}>
                    <Text style={styles.estimateLabel}>Toplam Tahmini Fiyat</Text>
                    <Text style={styles.estimateValue}>
                      {totalEstimatedPrice ? `₺${totalEstimatedPrice.toLocaleString('tr-TR')}` : 'Hesaplanıyor...'}
                    </Text>
                  </View>
                  <View style={styles.estimateRow}>
                    <Text style={styles.estimateLabel}>Halı Sayısı</Text>
                    <Text style={styles.estimateValue}>{carpetItems.length} adet</Text>
                  </View>
                  <View style={styles.estimateRow}>
                    <Text style={styles.estimateLabel}>Toplam Metrekare</Text>
                    <Text style={styles.estimateValue}>
                      {carpetItems.reduce((sum, item) => sum + parseFloat(item.squareMeter || '0'), 0).toFixed(1)} m²
                    </Text>
                  </View>
                  <View style={styles.estimateRow}>
                    <Text style={styles.estimateLabel}>Tahmini Süre</Text>
                    <Text style={styles.estimateValue}>
                      {estimatedDeliveryDays ? `${estimatedDeliveryDays}-${estimatedDeliveryDays + 1} Gün` : 'Hesaplanıyor...'}
                    </Text>
                  </View>
                  {aiSuggestion && (
                    <View style={styles.aiSuggestionBox}>
                      <View style={styles.aiSuggestionHeader}>
                        <Ionicons name="sparkles" size={20} color="#10B981" />
                        <Text style={styles.aiSuggestionTitle}>AI Önerisi</Text>
                      </View>
                      <Text 
                        style={styles.aiSuggestionText}
                        selectable={true}
                      >
                        {aiSuggestion}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* Geri Dön Butonu */}
              <TouchableOpacity 
                style={styles.backButton}
                onPress={goToPreviousStep}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={20} color="#6B7280" />
                <Text style={styles.backButtonText}>Geri Dön</Text>
              </TouchableOpacity>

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
            </>
          )}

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
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 120, // Tab bar için ekstra alan (artırıldı)
  },
  header: {
    backgroundColor: '#10B981',
    paddingTop: 50,
    paddingBottom: 24,
    paddingHorizontal: 24,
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
    marginBottom: 16,
  },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  stepDotActive: {
    backgroundColor: '#fff',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  formContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    paddingBottom: 100, // Tab bar için ekstra alan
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
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputIcon: {
    marginRight: 10,
  },
  inputIconTextArea: {
    marginRight: 10,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  textAreaContainer: {
    minHeight: 100,
    paddingTop: 12,
    paddingBottom: 12,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  },
  input: {
    flex: 1,
    color: '#1F2937',
    fontSize: 14,
  },
  textArea: {
    minHeight: 80,
    paddingTop: 0,
    paddingBottom: 0,
    marginTop: 0,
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
    backgroundColor: '#10B98115',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#10B98140',
    width: '100%', // Tam genişlik
    // height yok, maxHeight yok, overflow yok - kart büyüyebilir
  },
  aiSuggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  aiSuggestionTitle: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '700',
  },
  aiSuggestionText: {
    fontSize: 14,
    color: '#065F46',
    fontWeight: '500',
    lineHeight: 20,
    flexShrink: 1,
    flexWrap: 'wrap',
    width: '100%', // Tam genişlik kullan
    // numberOfLines yok - tüm metin gösterilir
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
  itemsSection: {
    marginBottom: 24,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  itemsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  itemCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  itemInfo: {
    flex: 1,
  },
  itemType: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  itemDetails: {
    fontSize: 13,
    color: '#6B7280',
  },
  removeButton: {
    padding: 8,
  },
  itemsTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  itemsTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  itemsTotalPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
  },
  addItemSection: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 20,
  },
  addItemButton: {
    marginTop: 20,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  addItemButtonDisabled: {
    opacity: 0.6,
  },
  addItemButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  addItemButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  nextStepButton: {
    marginTop: 24,
    marginBottom: 16,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  nextStepButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  nextStepButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: '#E0F2FE',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '700',
  },
  summaryCarpetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#BAE6FD',
  },
  summaryCarpetInfo: {
    flex: 1,
  },
  summaryCarpetType: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  summaryCarpetDetails: {
    fontSize: 13,
    color: '#6B7280',
  },
  summaryRemoveButton: {
    padding: 4,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#BAE6FD',
    marginVertical: 12,
  },
  aiButtonDetails: {
    marginTop: 0,
    marginBottom: 16,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 12,
    gap: 8,
  },
  backButtonText: {
    fontSize: 15,
    color: '#6B7280',
    fontWeight: '600',
  },
});

