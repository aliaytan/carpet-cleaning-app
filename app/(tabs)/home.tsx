import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { auth, db } from '../../firebaseConfig';

export default function HomeScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [userName, setUserName] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        
        // Kullanıcı bilgilerini çek
        try {
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          if (userDoc.exists()) {
            setUserName(userDoc.data().name || 'Kullanıcı');
          }
        } catch (error) {
          console.error("Kullanıcı bilgisi alınamadı:", error);
        }

        // Kullanıcının siparişlerini dinle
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

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) {
      return 'Günaydın';
    } else if (hour >= 12 && hour < 18) {
      return 'İyi Günler';
    } else if (hour >= 18 && hour < 22) {
      return 'İyi Akşamlar';
    } else {
      return 'İyi Geceler';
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

  // Aktif siparişler (Bekliyor veya Yıkanıyor)
  const activeOrders = orders.filter((o: any) => 
    o.status === 'Bekliyor' || o.status === 'Yıkanıyor' || o.status === 'Yıkamada'
  );

  // Son sipariş
  const lastOrder = orders.length > 0 ? orders[0] : null;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  // İstatistikler
  const pendingOrders = orders.filter((o: any) => o.status === 'Bekliyor').length;
  const washingOrders = orders.filter((o: any) => o.status === 'Yıkanıyor' || o.status === 'Yıkamada').length;
  const completedOrders = orders.filter((o: any) => o.status === 'Teslim Edildi').length;

  return (
    <View style={styles.container}>
      {/* HEADER - Gradient */}
      <LinearGradient
        colors={['#2563EB', '#3B82F6', '#60A5FA']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>
                {userName ? userName.charAt(0).toUpperCase() : 'K'}
              </Text>
            </View>
            <View style={styles.headerGreeting}>
              <Text style={styles.headerGreetingText}>
                {getGreeting()}
              </Text>
              <Text style={styles.headerName}>{userName || 'Kullanıcı'}</Text>
            </View>
          </View>
          <TouchableOpacity 
            onPress={handleLogout} 
            style={styles.logoutButton}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* İÇERİK */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* İstatistikler Kartları */}
        <View style={styles.statsWrapper}>
          <View style={styles.statCard}>
            <View style={[styles.statIconWrapper, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="hourglass-outline" size={20} color="#F59E0B" />
            </View>
            <Text style={styles.statNumber}>{pendingOrders}</Text>
            <Text style={styles.statLabel}>Beklemede</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={[styles.statIconWrapper, { backgroundColor: '#DBEAFE' }]}>
              <Ionicons name="water-outline" size={20} color="#3B82F6" />
            </View>
            <Text style={styles.statNumber}>{washingOrders}</Text>
            <Text style={styles.statLabel}>Yıkamada</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={[styles.statIconWrapper, { backgroundColor: '#D1FAE5' }]}>
              <Ionicons name="checkmark-circle-outline" size={20} color="#10B981" />
            </View>
            <Text style={styles.statNumber}>{completedOrders}</Text>
            <Text style={styles.statLabel}>Tamamlanan</Text>
          </View>
        </View>

        {/* Hızlı Erişim Butonları */}
        <View style={styles.quickActionsGrid}>
          <TouchableOpacity 
            style={styles.quickActionCard}
            onPress={() => router.push('/(tabs)/create-order')}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.quickActionGradient}
            >
              <View style={styles.quickActionIconContainer}>
                <Ionicons name="add-circle" size={36} color="#fff" />
              </View>
            </LinearGradient>
            <View style={styles.quickActionContent}>
              <Text style={styles.quickActionTitle}>Yeni Sipariş</Text>
              <Text style={styles.quickActionSubtitle}>Halı yıkama siparişi oluştur</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickActionCard}
            onPress={() => router.push('/(tabs)/orders')}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#2563EB', '#3B82F6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.quickActionGradient}
            >
              <View style={styles.quickActionIconContainer}>
                <Ionicons name="list" size={36} color="#fff" />
              </View>
            </LinearGradient>
            <View style={styles.quickActionContent}>
              <Text style={styles.quickActionTitle}>Siparişlerim</Text>
              <Text style={styles.quickActionSubtitle}>{orders.length} sipariş</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Aktif Siparişler */}
        {activeOrders.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="time-outline" size={22} color="#2563EB" />
                <Text style={styles.sectionTitle}>Aktif Siparişler</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/(tabs)/orders')}>
                <Text style={styles.sectionLink}>Tümü</Text>
              </TouchableOpacity>
            </View>
            {activeOrders.slice(0, 3).map((order: any) => (
              <TouchableOpacity 
                key={order.id}
                style={styles.activeOrderCard}
                onPress={() => router.push('/(tabs)/orders')}
                activeOpacity={0.8}
              >
                <View style={styles.activeOrderLeft}>
                  <View style={[styles.activeOrderIcon, { backgroundColor: getStatusColor(order.status) + '15' }]}>
                    <Ionicons 
                      name={order.status === 'Bekliyor' ? 'hourglass-outline' : 'water-outline'} 
                      size={24} 
                      color={getStatusColor(order.status)} 
                    />
                  </View>
                  <View style={styles.activeOrderInfo}>
                    <Text style={styles.activeOrderType}>
                      {order.items && order.items.length > 0 
                        ? order.items.length > 1 
                          ? `${order.items.length} Halı` 
                          : order.items[0].carpetType || 'Klasik Halı'
                        : order.carpetType || 'Klasik Halı'
                      }
                    </Text>
                    <Text style={styles.activeOrderDetails}>
                      {order.items && order.items.length > 0
                        ? `${order.items.reduce((sum: number, item: any) => sum + (parseFloat(item.squareMeter) || 0), 0).toFixed(1)} m²`
                        : order.squareMeter ? `${order.squareMeter} m²` : `${order.quantity || 1} adet`
                      }
                      {' • '}
                      {order.createdAt?.toDate 
                        ? new Date(order.createdAt.toDate()).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
                        : 'Yeni'}
                    </Text>
                  </View>
                </View>
                <View style={styles.activeOrderRight}>
                  <View style={[styles.activeStatusBadge, { backgroundColor: getStatusColor(order.status) + '15' }]}>
                    <View style={[styles.statusDot, { backgroundColor: getStatusColor(order.status) }]} />
                    <Text style={[styles.activeStatusText, { color: getStatusColor(order.status) }]}>
                      {getStatusText(order.status)}
                    </Text>
                  </View>
                  {order.estimatedPrice && (
                    <Text style={styles.activeOrderPrice}>₺{order.estimatedPrice.toLocaleString('tr-TR')}</Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Son Siparişler */}
        {orders.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="document-text-outline" size={22} color="#2563EB" />
                <Text style={styles.sectionTitle}>Son Siparişler</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/(tabs)/orders')}>
                <Text style={styles.sectionLink}>Tümünü Gör</Text>
              </TouchableOpacity>
            </View>
            {orders.slice(0, 2).map((order: any) => (
              <TouchableOpacity 
                key={order.id}
                style={styles.recentOrderCard}
                onPress={() => router.push('/(tabs)/orders')}
                activeOpacity={0.8}
              >
                <View style={styles.recentOrderLeft}>
                  <View style={[styles.recentOrderIcon, { 
                    backgroundColor: order.status === 'Teslim Edildi' ? '#10B98115' : 
                                    order.status === 'Bekliyor' ? '#F59E0B15' : '#3B82F615'
                  }]}>
                    <Ionicons 
                      name={order.status === 'Teslim Edildi' ? 'checkmark-circle' : 
                            order.status === 'Bekliyor' ? 'time' : 'water'} 
                      size={20} 
                      color={getStatusColor(order.status)} 
                    />
                  </View>
                  <View style={styles.recentOrderInfo}>
                    <Text style={styles.recentOrderType}>
                      {order.items && order.items.length > 0 
                        ? order.items.length > 1 
                          ? `${order.items.length} Halı` 
                          : order.items[0].carpetType || 'Klasik Halı'
                        : order.carpetType || 'Klasik Halı'
                      }
                    </Text>
                    <Text style={styles.recentOrderId}>#{order.id.slice(0, 8).toUpperCase()}</Text>
                  </View>
                </View>
                <View style={styles.recentOrderRight}>
                  <View style={[styles.recentStatusBadge, { backgroundColor: getStatusColor(order.status) + '15' }]}>
                    <Text style={[styles.recentStatusText, { color: getStatusColor(order.status) }]}>
                      {getStatusText(order.status)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Boş Durum */}
        {orders.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconContainer}>
              <LinearGradient
                colors={['#E0E7FF', '#DBEAFE']}
                style={styles.emptyIconGradient}
              >
                <Ionicons name="document-text-outline" size={64} color="#2563EB" />
              </LinearGradient>
            </View>
            <Text style={styles.emptyTitle}>Henüz siparişiniz yok</Text>
            <Text style={styles.emptySubtitle}>
              İlk siparişinizi oluşturmak için{'\n'}
              "Yeni Sipariş" butonuna tıklayın
            </Text>
            <TouchableOpacity 
              style={styles.emptyButton}
              onPress={() => router.push('/(tabs)/create-order')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#2563EB', '#3B82F6']}
                style={styles.emptyButtonGradient}
              >
                <Ionicons name="add-circle-outline" size={20} color="#fff" />
                <Text style={styles.emptyButtonText}>Yeni Sipariş Oluştur</Text>
              </LinearGradient>
            </TouchableOpacity>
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
    paddingBottom: 20,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: -0.3,
  },
  headerGreeting: {
    flex: 1,
  },
  headerGreetingText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: 2,
    fontWeight: '500',
  },
  headerName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: -0.3,
  },
  logoutButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  statsWrapper: {
    flexDirection: 'row',
    gap: 12,
    marginTop: -24,
    marginBottom: 20,
    paddingHorizontal: 20,
    zIndex: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  statIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '600',
  },
  quickActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  quickActionGradient: {
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionContent: {
    padding: 16,
  },
  quickActionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  quickActionSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  sectionLink: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563EB',
  },
  activeOrderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  activeOrderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  activeOrderIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeOrderInfo: {
    flex: 1,
  },
  activeOrderType: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  activeOrderDetails: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  activeOrderRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  activeStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  activeStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  activeOrderPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10B981',
  },
  recentOrderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  recentOrderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  recentOrderIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentOrderInfo: {
    flex: 1,
  },
  recentOrderType: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  recentOrderId: {
    fontSize: 11,
    color: '#9CA3AF',
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  recentOrderRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  recentOrderPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  recentStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  recentStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  lastOrderCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  lastOrderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  lastOrderLeft: {
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 8,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  lastOrderId: {
    fontSize: 11,
    color: '#9CA3AF',
    fontFamily: 'monospace',
    fontWeight: '600',
    letterSpacing: 1,
  },
  lastOrderInfo: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  lastOrderMainInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  lastOrderType: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.3,
  },
  lastOrderSquareMeter: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    marginLeft: 30,
  },
  lastOrderBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastOrderPriceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lastOrderPrice: {
    fontSize: 20,
    fontWeight: '700',
    color: '#10B981',
    letterSpacing: -0.5,
  },
  lastOrderDate: {
    fontSize: 13,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyIconGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emptyButton: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});

