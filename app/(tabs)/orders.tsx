import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { auth, db } from '../../firebaseConfig';
import OrderDetailModal from '../../components/OrderDetailModal';

export default function OrdersScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [showOrderDetail, setShowOrderDetail] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        const q = query(
          collection(db, "orders"),
          where("userId", "==", currentUser.uid)
        );
        
        const unsubscribeOrders = onSnapshot(q, (snapshot) => {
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

  const getStatusText = (status: string) => {
    switch (status) {
      case 'Bekliyor':
        return 'Bekliyor';
      case 'Yıkanıyor':
      case 'Yıkamada':
        return 'Yıkamada';
      case 'Teslim Edildi':
        return 'Teslim Edildi';
      case 'İptal Edildi':
        return 'İptal Edildi';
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
      case 'İptal Edildi':
        return '#EF4444';
      default:
        return '#6B7280';
    }
  };

  const filteredOrders = orders.filter((order: any) => {
    if (filter === 'active') {
      return order.status === 'Bekliyor' || order.status === 'Yıkanıyor' || order.status === 'Yıkamada';
    }
    if (filter === 'completed') {
      return order.status === 'Teslim Edildi';
    }
    return true;
  });

  const formatDate = (createdAt: any) => {
    if (!createdAt) return 'Tarih yok';
    const date = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
    return new Date(date).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <LinearGradient
        colors={['#2563EB', '#3B82F6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>Siparişlerim</Text>
        <Text style={styles.headerSubtitle}>{orders.length} sipariş bulundu</Text>
      </LinearGradient>

      {/* FİLTRE BUTONLARI */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
            Tümü ({orders.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filter === 'active' && styles.filterButtonActive]}
          onPress={() => setFilter('active')}
        >
          <Text style={[styles.filterText, filter === 'active' && styles.filterTextActive]}>
            Aktif ({orders.filter((o: any) => o.status === 'Bekliyor' || o.status === 'Yıkanıyor' || o.status === 'Yıkamada').length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filter === 'completed' && styles.filterButtonActive]}
          onPress={() => setFilter('completed')}
        >
          <Text style={[styles.filterText, filter === 'completed' && styles.filterTextActive]}>
            Tamamlanan ({orders.filter((o: any) => o.status === 'Teslim Edildi').length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* SİPARİŞ LİSTESİ */}
      <ScrollView 
        style={styles.content} 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="document-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>
              {filter === 'all' ? 'Henüz siparişiniz yok' : 
               filter === 'active' ? 'Aktif siparişiniz yok' : 
               'Tamamlanan siparişiniz yok'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filter === 'all' && 'Yeni sipariş oluşturmak için "Yeni Sipariş" sekmesine gidin'}
            </Text>
          </View>
        ) : (
          filteredOrders.map((order: any) => (
            <TouchableOpacity
              key={order.id}
              style={styles.orderCard}
              onPress={() => {
                setSelectedOrder(order);
                setShowOrderDetail(true);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.orderCardHeader}>
                <View style={styles.orderCardInfo}>
                  <View style={styles.orderIdRow}>
                    <Text style={styles.orderCardId}>#{order.id.slice(0, 8)}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                      <View style={[styles.statusDot, { backgroundColor: getStatusColor(order.status) }]} />
                      <Text style={[styles.statusBadgeText, { color: getStatusColor(order.status) }]}>
                        {getStatusText(order.status)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.orderCardType}>
                    {order.items && order.items.length > 0 
                      ? order.items.length > 1 
                        ? `${order.items.length} Halı (${order.items.map((item: any) => item.carpetType).join(', ')})`
                        : order.items[0].carpetType || 'Klasik Halı'
                      : order.carpetType || 'Klasik Halı'
                    }
                  </Text>
                  <Text style={styles.orderCardDate}>{formatDate(order.createdAt)}</Text>
                </View>
              </View>
              
              <View style={styles.orderCardDetails}>
                <View style={styles.orderDetailItem}>
                  <Ionicons name="cube-outline" size={18} color="#6B7280" />
                  <Text style={styles.orderDetailText}>{order.quantity} adet</Text>
                </View>
                <View style={styles.orderDetailItem}>
                  <Ionicons name="cash-outline" size={18} color="#6B7280" />
                  <Text style={styles.orderDetailText}>₺{order.estimatedPrice || 'Belirtilmemiş'}</Text>
                </View>
                <View style={styles.orderDetailItem}>
                  <Ionicons name="time-outline" size={18} color="#6B7280" />
                  <Text style={styles.orderDetailText}>{order.estimatedDeliveryDays || 2} gün</Text>
                </View>
              </View>

              {order.aiSuggestion && (
                <View style={styles.aiSuggestionBox}>
                  <Ionicons name="sparkles" size={14} color="#10B981" />
                  <Text style={styles.aiSuggestionText} numberOfLines={2}>
                    {order.aiSuggestion}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
      
      <OrderDetailModal
        visible={showOrderDetail}
        onClose={() => {
          setShowOrderDetail(false);
          setSelectedOrder(null);
        }}
        order={selectedOrder}
        onOrderCancelled={() => {
          // Sipariş iptal edildiğinde modal'ı kapat
          setShowOrderDetail(false);
          setSelectedOrder(null);
        }}
      />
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
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#2563EB',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterTextActive: {
    color: '#fff',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100, // Tab bar için ekstra alan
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
    borderLeftColor: '#2563EB',
  },
  orderCardHeader: {
    marginBottom: 12,
  },
  orderCardInfo: {
    flex: 1,
  },
  orderIdRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderCardId: {
    fontSize: 12,
    color: '#6B7280',
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  orderCardType: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  orderCardDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  orderCardDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginTop: 8,
  },
  orderDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderDetailText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  aiSuggestionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B98110',
    padding: 10,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  aiSuggestionText: {
    fontSize: 12,
    color: '#10B981',
    flex: 1,
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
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

