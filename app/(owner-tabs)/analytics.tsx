import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { auth, db } from '../../firebaseConfig';

export default function OwnerAnalyticsScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        const unsubscribeOrders = onSnapshot(collection(db, "orders"), (snapshot) => {
          const ordersData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          setOrders(ordersData);
          setLoading(false);
        }, (error) => {
          console.error("Siparişler yüklenirken hata:", error);
          setLoading(false);
        });

        return () => unsubscribeOrders();
      } else {
        router.replace('/');
      }
    });

    return () => unsubscribe();
  }, []);

  // İstatistikleri hesapla
  const totalOrders = orders.length;
  const completedOrders = orders.filter((o: any) => o.status === 'Teslim Edildi').length;
  const pendingOrders = orders.filter((o: any) => o.status === 'Bekliyor' || !o.status).length;
  const washingOrders = orders.filter((o: any) => o.status === 'Yıkanıyor' || o.status === 'Yıkamada').length;
  
  const totalRevenue = orders
    .filter((o: any) => o.status === 'Teslim Edildi')
    .reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0);
  
  const averageOrderValue = totalOrders > 0 
    ? Math.round(orders.reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0) / totalOrders)
    : 0;
  
  const completionRate = totalOrders > 0 
    ? Math.round((completedOrders / totalOrders) * 100)
    : 0;

  // Bu ayın istatistikleri
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonthOrders = orders.filter((o: any) => {
    const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || 0);
    return orderDate >= startOfMonth;
  });
  const thisMonthRevenue = thisMonthOrders
    .filter((o: any) => o.status === 'Teslim Edildi')
    .reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0);

  // Bugünün istatistikleri
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayOrders = orders.filter((o: any) => {
    const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || 0);
    orderDate.setHours(0, 0, 0, 0);
    return orderDate.getTime() === today.getTime();
  });
  const todayRevenue = todayOrders
    .filter((o: any) => o.status === 'Teslim Edildi')
    .reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0);

  // Halı tipine göre dağılım
  const carpetTypeStats: { [key: string]: number } = {};
  orders.forEach((o: any) => {
    const type = o.carpetType || 'Belirtilmemiş';
    carpetTypeStats[type] = (carpetTypeStats[type] || 0) + 1;
  });

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <LinearGradient
        colors={['#1E40AF', '#3B82F6', '#10B981']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>İstatistikler</Text>
        <Text style={styles.headerSubtitle}>Detaylı analiz ve raporlar</Text>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Genel İstatistikler */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Genel İstatistikler</Text>
          
          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="document-text-outline" size={24} color="#2563EB" />
                <Text style={styles.statLabel}>Toplam Sipariş</Text>
              </View>
              <Text style={styles.statValue}>{totalOrders}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="checkmark-circle-outline" size={24} color="#10B981" />
                <Text style={styles.statLabel}>Tamamlanan</Text>
              </View>
              <Text style={styles.statValue}>{completedOrders}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="time-outline" size={24} color="#F59E0B" />
                <Text style={styles.statLabel}>Bekleyen</Text>
              </View>
              <Text style={styles.statValue}>{pendingOrders}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="water-outline" size={24} color="#3B82F6" />
                <Text style={styles.statLabel}>Yıkamada</Text>
              </View>
              <Text style={styles.statValue}>{washingOrders}</Text>
            </View>
          </View>
        </View>

        {/* Finansal İstatistikler */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Finansal İstatistikler</Text>
          
          <View style={[styles.statCard, styles.revenueCard]}>
            <LinearGradient
              colors={['#10B981', '#059669']}
              style={styles.revenueGradient}
            >
              <Ionicons name="cash-outline" size={32} color="#fff" />
              <Text style={styles.revenueLabel}>Toplam Gelir</Text>
              <Text style={styles.revenueValue}>₺{totalRevenue.toLocaleString('tr-TR')}</Text>
            </LinearGradient>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="trending-up-outline" size={24} color="#10B981" />
                <Text style={styles.statLabel}>Bu Ay Gelir</Text>
              </View>
              <Text style={styles.statValue}>₺{thisMonthRevenue.toLocaleString('tr-TR')}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="calendar-outline" size={24} color="#3B82F6" />
                <Text style={styles.statLabel}>Bugün Gelir</Text>
              </View>
              <Text style={styles.statValue}>₺{todayRevenue.toLocaleString('tr-TR')}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="calculator-outline" size={24} color="#8B5CF6" />
                <Text style={styles.statLabel}>Ortalama Sipariş Değeri</Text>
              </View>
              <Text style={styles.statValue}>₺{averageOrderValue.toLocaleString('tr-TR')}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statRow}>
              <View style={styles.statLeft}>
                <Ionicons name="pie-chart-outline" size={24} color="#F59E0B" />
                <Text style={styles.statLabel}>Tamamlanma Oranı</Text>
              </View>
              <Text style={styles.statValue}>{completionRate}%</Text>
            </View>
          </View>
        </View>

        {/* Halı Tipi Dağılımı */}
        {Object.keys(carpetTypeStats).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Halı Tipi Dağılımı</Text>
            {Object.entries(carpetTypeStats)
              .sort((a, b) => b[1] - a[1])
              .map(([type, count]) => (
                <View key={type} style={styles.statCard}>
                  <View style={styles.statRow}>
                    <View style={styles.statLeft}>
                      <Ionicons name="color-filter-outline" size={24} color="#6B7280" />
                      <Text style={styles.statLabel}>{type}</Text>
                    </View>
                    <View style={styles.statRight}>
                      <Text style={styles.statValue}>{count}</Text>
                      <Text style={styles.statPercentage}>
                        ({Math.round((count / totalOrders) * 100)}%)
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
    marginTop: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  statRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statLabel: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '500',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  statPercentage: {
    fontSize: 14,
    color: '#6B7280',
  },
  revenueCard: {
    padding: 0,
    overflow: 'hidden',
  },
  revenueGradient: {
    padding: 24,
    alignItems: 'center',
  },
  revenueLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 12,
    marginBottom: 8,
  },
  revenueValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
});






