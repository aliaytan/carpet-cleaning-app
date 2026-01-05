import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { auth, db } from '../firebaseConfig';

export default function RegisterScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name || !phone || !address || !email || !password) {
      Alert.alert("Uyarı", "Lütfen tüm alanları doldurunuz.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Uyarı", "Şifre en az 6 karakter olmalıdır.");
      return;
    }

    setLoading(true);
    try {
      // 1. Firebase Auth ile kullanıcı oluştur
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      // 2. Firestore 'users' koleksiyonuna kaydet
      await setDoc(doc(db, "users", uid), {
        name: name,
        phone: phone,
        address: address,
        role: 'user',
        createdAt: new Date(),
      });

      Alert.alert("Başarılı", "Kayıt işlemi tamamlandı. Giriş yapabilirsiniz.", [
        { text: "Tamam", onPress: () => router.replace('/') }
      ]);
    } catch (error: any) {
      let msg = error.message;
      if (error.code === 'auth/email-already-in-use') msg = "Bu e-posta adresi zaten kullanılıyor.";
      if (error.code === 'auth/invalid-email') msg = "Geçersiz e-posta adresi.";
      if (error.code === 'auth/weak-password') msg = "Şifre çok zayıf.";
      Alert.alert("Kayıt Başarısız", msg);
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
        
        {/* MAVİ HEADER ALANI */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Kayıt Ol</Text>
          <Text style={styles.headerSubtitle}>Yeni hesap oluştur</Text>
        </View>

        {/* BEYAZ FORM ALANI */}
        <View style={styles.formContainer}>
          
          {/* Ad Soyad Input */}
          <Text style={styles.label}>Ad Soyad</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="Adınız Soyadınız"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoCorrect={true}
              autoComplete="name"
              textContentType="name"
              placeholderTextColor="#999"
            />
          </View>

          {/* Telefon Input */}
          <Text style={styles.label}>Telefon</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="call-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="05XX XXX XX XX"
              value={phone}
              onChangeText={(text) => {
                // Sadece rakam girişine izin ver
                const numericValue = text.replace(/[^0-9]/g, '');
                setPhone(numericValue);
              }}
              keyboardType="phone-pad"
              placeholderTextColor="#999"
              maxLength={11}
              autoCorrect={false}
            />
          </View>

          {/* Adres Input */}
          <Text style={styles.label}>Adres</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="location-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="Adresiniz"
              value={address}
              onChangeText={setAddress}
              placeholderTextColor="#999"
              autoCorrect={true}
              autoCapitalize="words"
              autoComplete="street-address"
            />
          </View>

          {/* E-posta Input */}
          <Text style={styles.label}>E-posta</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="ornek@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              placeholderTextColor="#999"
            />
          </View>

          {/* Şifre Input */}
          <Text style={styles.label}>Şifre</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="........"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete="password"
              placeholderTextColor="#999"
            />
          </View>


          {/* Kayıt Ol Butonu */}
          <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Kayıt Ol</Text>
            )}
          </TouchableOpacity>

          {/* Giriş Yap Linki */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Zaten hesabın var mı? </Text>
            <TouchableOpacity onPress={() => router.back()}>
              <Text style={styles.link}>Giriş Yap</Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// --- STİLLER (Giriş Ekranı ile Aynı) ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    backgroundColor: '#2563EB',
    height: 250,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
  },
  formContainer: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 24,
    marginTop: -20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    height: 50,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    color: '#1F2937',
  },
  button: {
    backgroundColor: '#2563EB',
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 32,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    color: '#6B7280',
  },
  link: {
    color: '#2563EB',
    fontWeight: '600',
  },
});

