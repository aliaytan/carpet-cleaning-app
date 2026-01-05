import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { auth, db } from '../firebaseConfig';
import OrderDetailModal from '../components/OrderDetailModal';

const STATUS_FLOW = ['Bekliyor', 'Yıkamada', 'Teslim Edildi'];

export default function OwnerOrdersScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'washing' | 'completed'>('all');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [showOrderDetail, setShowOrderDetail] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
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
      Alert.alert("Başarılı", `Sipariş durumu "${nextStatus}" olarak güncellendi.`);
    } catch (error: any) {
      console.error("Durum güncelleme hatası:", error);
      Alert.alert("Hata", "Durum güncellenirken bir hata oluştu.");
    }
  };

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

  const filteredOrders = orders.filter((order: any) => {
    if (filter === 'pending') return order.status === 'Bekliyor';
    if (filter === 'washing') return order.status === 'Yıkanıyor' || order.status === 'Yıkamada';
    if (filter === 'completed') return order.status === 'Teslim Edildi';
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
        colors={['#1E40AF', '#3B82F6', '#10B981']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tüm Siparişler</Text>
        <Text style={styles.headerSubtitle}>{orders.length} sipariş bulundu</Text>
      </LinearGradient>

      {/* FİLTRE BUTONLARI */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
            onPress={() => setFilter('all')}
          >
            <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
              Tümü ({orders.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'pending' && styles.filterButtonActive]}
            onPress={() => setFilter('pending')}
          >
            <Text style={[styles.filterText, filter === 'pending' && styles.filterTextActive]}>
              Bekleyen ({orders.filter((o: any) => o.status === 'Bekliyor').length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'washing' && styles.filterButtonActive]}
            onPress={() => setFilter('washing')}
          >
            <Text style={[styles.filterText, filter === 'washing' && styles.filterTextActive]}>
              Yıkamada ({orders.filter((o: any) => o.status === 'Yıkanıyor' || o.status === 'Yıkamada').length})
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
        </ScrollView>
      </View>

      {/* SİPARİŞ LİSTESİ */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {filteredOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="document-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>
              {filter === 'all' ? 'Henüz sipariş yok' : 
               filter === 'pending' ? 'Bekleyen sipariş yok' : 
               filter === 'washing' ? 'Yıkamada sipariş yok' :
               'Tamamlanan sipariş yok'}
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
                  <Text style={styles.orderCardType}>{order.carpetType || 'Klasik Halı'}</Text>
                  <Text style={styles.orderCardDate}>{formatDate(order.createdAt)}</Text>
                  <Text style={styles.orderUserId}>Müşteri: {order.userId?.slice(0, 8)}...</Text>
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

              {order.stainNote && (
                <View style={styles.noteBox}>
                  <Ionicons name="information-circle-outline" size={14} color="#6B7280" />
                  <Text style={styles.noteText} numberOfLines={2}>{order.stainNote}</Text>
                </View>
              )}

              {order.aiSuggestion && (
                <View style={styles.aiSuggestionBox}>
                  <Ionicons name="sparkles" size={14} color="#10B981" />
                  <Text style={styles.aiSuggestionText} numberOfLines={2}>
                    {order.aiSuggestion}
                  </Text>
                </View>
              )}

              {(order.status === 'Bekliyor' || order.status === 'Yıkamada' || order.status === 'Yıkanıyor') && (
                <TouchableOpacity
                  style={[styles.statusButton, { backgroundColor: getStatusColor(order.status) }]}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleStatusChange(order.id, order.status);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="arrow-forward-circle-outline" size={18} color="#fff" />
                  <Text style={styles.statusButtonText}>
                    {order.status === 'Bekliyor' ? 'Yıkamaya Al' : 'Teslim Et'}
                  </Text>
                </TouchableOpacity>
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
        isOwner={true}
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
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 24,
    top: 50,
    padding: 8,
    zIndex: 1,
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
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filterScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    marginRight: 8,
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
    padding: 16,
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
    marginBottom: 4,
  },
  orderUserId: {
    fontSize: 11,
    color: '#9CA3AF',
    fontFamily: 'monospace',
  },
  orderCardDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginTop: 8,
    marginBottom: 12,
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
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    gap: 8,
  },
  noteText: {
    fontSize: 12,
    color: '#92400E',
    flex: 1,
  },
  aiSuggestionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B98110',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  aiSuggestionText: {
    fontSize: 12,
    color: '#10B981',
    flex: 1,
    fontWeight: '500',
  },
  statusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  statusButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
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
});

