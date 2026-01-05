import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { auth, db } from '../firebaseConfig';

const STATUS_FLOW = ['Bekliyor', 'Yıkamada', 'Teslim Edildi'];

export default function OwnerScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        
        // Tüm siparişleri dinle
        const unsubscribeOrders = onSnapshot(collection(db, "orders"), (snapshot) => {
          const ordersData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          // Tarihe göre sırala (en yeni üstte)
          ordersData.sort((a: any, b: any) => {
            const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt || 0);
            const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt || 0);
            return dateB.getTime() - dateA.getTime();
          });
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

  const handleLogout = async () => {
    Alert.alert(
      "Çıkış Yap",
      "Çıkış yapmak istediğinize emin misiniz?",
      [
        { text: "İptal", style: "cancel" },
        {
          text: "Çıkış Yap",
          style: "destructive",
          onPress: async () => {
            try {
              await signOut(auth);
              router.replace('/');
            } catch (error: any) {
              Alert.alert("Hata", "Çıkış yapılırken bir hata oluştu.");
            }
          }
        }
      ]
    );
  };

  const handleStatusChange = async (orderId: string, currentStatus: string) => {
    const currentIndex = STATUS_FLOW.indexOf(currentStatus);
    if (currentIndex === -1) return;

    const nextIndex = (currentIndex + 1) % STATUS_FLOW.length;
    const nextStatus = STATUS_FLOW[nextIndex];

    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: nextStatus,
        updatedAt: new Date(),
      });
    } catch (error: any) {
      console.error("Durum güncelleme hatası:", error);
      Alert.alert("Hata", "Durum güncellenirken bir hata oluştu.");
    }
  };

  // İstatistikleri hesapla
  const pendingOrders = orders.filter((o: any) => o.status === 'Bekliyor' || !o.status).length;
  const washingOrders = orders.filter((o: any) => o.status === 'Yıkanıyor' || o.status === 'Yıkamada').length;
  const readyOrders = orders.filter((o: any) => o.status === 'Teslim Edildi').length;
  const totalOrders = orders.length;

  // Bugünün özeti
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayOrders = orders.filter((o: any) => {
    const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || 0);
    orderDate.setHours(0, 0, 0, 0);
    return orderDate.getTime() === today.getTime();
  });
  const newOrdersToday = todayOrders.length;
  const completedToday = todayOrders.filter((o: any) => o.status === 'Teslim Edildi').length;
  
  // Bugünkü gelir (tamamlanan siparişlerin tahmini fiyatları)
  const revenueToday = todayOrders
    .filter((o: any) => o.status === 'Teslim Edildi')
    .reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* GRADIENT HEADER */}
      <LinearGradient
        colors={['#1E40AF', '#3B82F6', '#10B981']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <Text style={styles.headerTitle}>Sahibi Paneli</Text>
        <Text style={styles.headerSubtitle}>İşletme Yönetimi</Text>
      </LinearGradient>

      {/* İÇERİK */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* İstatistik Kartları */}
        <View style={styles.statsGrid}>
          {/* Bekleyen Siparişler */}
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="time-outline" size={24} color="#F59E0B" />
            </View>
            <Text style={styles.statNumber}>{pendingOrders}</Text>
            <Text style={styles.statLabel}>Bekleyen Siparişler</Text>
          </View>

          {/* Yıkamada */}
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#DBEAFE' }]}>
              <Ionicons name="water-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.statNumber}>{washingOrders}</Text>
            <Text style={styles.statLabel}>Yıkamada</Text>
          </View>

          {/* Teslim Edildi */}
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#D1FAE5' }]}>
              <Ionicons name="checkmark-circle-outline" size={24} color="#10B981" />
            </View>
            <Text style={styles.statNumber}>{readyOrders}</Text>
            <Text style={styles.statLabel}>Teslim Edildi</Text>
          </View>

          {/* Toplam Sipariş */}
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#E9D5FF' }]}>
              <Ionicons name="bag-outline" size={24} color="#8B5CF6" />
            </View>
            <Text style={styles.statNumber}>{totalOrders}</Text>
            <Text style={styles.statLabel}>Toplam Sipariş</Text>
          </View>
        </View>

        {/* Bugünün Özeti Kartı */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Bugünün Özeti</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Yeni Siparişler</Text>
            <Text style={styles.summaryValue}>{newOrdersToday}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tamamlanan</Text>
            <Text style={styles.summaryValue}>{completedToday}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Gelir</Text>
            <Text style={styles.summaryValue}>₺{revenueToday.toLocaleString('tr-TR')}</Text>
          </View>
        </View>

        {/* Hızlı Erişim Butonları */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.quickActionCard, { backgroundColor: '#2563EB' }]}
            onPress={() => router.push('/owner-orders')}
            activeOpacity={0.8}
          >
            <View style={styles.quickActionIcon}>
              <Ionicons name="list-outline" size={28} color="#fff" />
            </View>
            <Text style={styles.quickActionTitle}>Tüm Siparişler</Text>
            <Text style={styles.quickActionSubtitle}>{totalOrders} sipariş</Text>
          </TouchableOpacity>
        </View>

        {/* Toplam Gelir Kartı */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Genel İstatistikler</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Toplam Gelir</Text>
            <Text style={[styles.summaryValue, { color: '#10B981' }]}>
              ₺{orders
                .filter((o: any) => o.status === 'Teslim Edildi')
                .reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0)
                .toLocaleString('tr-TR')}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Ortalama Sipariş Değeri</Text>
            <Text style={styles.summaryValue}>
              ₺{orders.length > 0 
                ? Math.round(
                    orders.reduce((sum: number, o: any) => sum + (o.estimatedPrice || 0), 0) / orders.length
                  ).toLocaleString('tr-TR')
                : '0'}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tamamlanma Oranı</Text>
            <Text style={styles.summaryValue}>
              {orders.length > 0 
                ? Math.round((readyOrders / orders.length) * 100) 
                : 0}%
            </Text>
          </View>
        </View>

        {/* Son Siparişler Özeti */}
        {orders.length > 0 && (
          <View style={styles.recentOrdersSection}>
            <View style={styles.recentOrdersHeader}>
              <Text style={styles.recentOrdersTitle}>Son Siparişler</Text>
              <TouchableOpacity onPress={() => router.push('/owner-orders')}>
                <Text style={styles.viewAllText}>Tümünü Gör →</Text>
              </TouchableOpacity>
            </View>
            {orders.slice(0, 3).map((order: any) => (
              <TouchableOpacity
                key={order.id}
                style={styles.recentOrderCard}
                onPress={() => router.push('/owner-orders')}
                activeOpacity={0.7}
              >
                <View style={styles.recentOrderInfo}>
                  <Text style={styles.recentOrderId}>#{order.id.slice(0, 8)}</Text>
                  <Text style={styles.recentOrderType}>{order.carpetType || 'Klasik Halı'}</Text>
                </View>
                <View style={[styles.recentOrderStatus, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                  <View style={[styles.statusDot, { backgroundColor: getStatusColor(order.status) }]} />
                  <Text style={[styles.recentOrderStatusText, { color: getStatusColor(order.status) }]}>
                    {getStatusText(order.status)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {orders.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name="document-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Henüz sipariş yok</Text>
            <Text style={styles.emptySubtitle}>Müşteriler sipariş oluşturduğunda burada görünecek</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const getStatusText = (status: string) => {
  switch (status) {
    case 'Bekliyor':
      return 'Bekliyor';
    case 'Yıkanıyor':
    case 'Yıkamada':
      return 'Yıkamada';
    case 'Teslim Edildi':
      return 'Teslim Edildi';
    default:
      return 'Bekliyor';
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Bekliyor':
      return '#F59E0B';
    case 'Yıkanıyor':
    case 'Yıkamada':
      return '#3B82F6';
    case 'Teslim Edildi':
      return '#10B981';
    default:
      return '#6B7280';
  }
};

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
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 16,
  },
  logoutButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '47%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  viewOrdersButton: {
    backgroundColor: '#2563EB',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  viewOrdersButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  ordersSection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
    marginTop: 8,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderInfo: {
    flex: 1,
  },
  orderId: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
    fontFamily: 'monospace',
  },
  orderType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  orderDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 8,
  },
  orderDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderDetailText: {
    fontSize: 13,
    color: '#6B7280',
  },
  aiSuggestionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B98110',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
    gap: 6,
  },
  aiSuggestionBadgeText: {
    fontSize: 11,
    color: '#10B981',
    flex: 1,
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  quickActionCard: {
    flex: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  quickActionIcon: {
    marginBottom: 12,
  },
  quickActionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  quickActionSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
  },
  recentOrdersSection: {
    marginTop: 8,
  },
  recentOrdersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  recentOrdersTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  viewAllText: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '600',
  },
  recentOrderCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  recentOrderInfo: {
    flex: 1,
  },
  recentOrderId: {
    fontSize: 11,
    color: '#6B7280',
    fontFamily: 'monospace',
    marginBottom: 4,
  },
  recentOrderType: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
  },
  recentOrderStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  recentOrderStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
  },
});
