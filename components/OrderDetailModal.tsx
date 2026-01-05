import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { doc, deleteDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';

interface OrderDetailModalProps {
  visible: boolean;
  onClose: () => void;
  order: any;
  onOrderCancelled?: () => void;
  isOwner?: boolean; // İşletme modu için
}

export default function OrderDetailModal({ visible, onClose, order, onOrderCancelled, isOwner = false }: OrderDetailModalProps) {
  const [cancelling, setCancelling] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<any>(null);
  const [loadingCustomer, setLoadingCustomer] = useState(false);
  
  // Müşteri bilgilerini çek (owner modunda)
  useEffect(() => {
    if (isOwner && order?.userId && visible) {
      setLoadingCustomer(true);
      setCustomerInfo(null); // Reset
      getDoc(doc(db, "users", order.userId))
        .then((userDoc) => {
          if (userDoc.exists()) {
            setCustomerInfo(userDoc.data());
          }
          setLoadingCustomer(false);
        })
        .catch((error) => {
          console.error("Müşteri bilgisi alınamadı:", error);
          setLoadingCustomer(false);
        });
    } else if (!visible) {
      // Modal kapandığında state'i temizle
      setCustomerInfo(null);
      setLoadingCustomer(false);
    }
  }, [isOwner, order?.userId, visible]);
  
  // Modal açılmadan önce order kontrolü
  if (!order || !visible) return null;

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const canCancel = order.status === 'Bekliyor';

  const handleCancelOrder = async () => {
    Alert.alert(
      'Siparişi İptal Et',
      'Bu siparişi tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz.',
      [
        { text: 'Hayır', style: 'cancel' },
        {
          text: 'Evet, Sil',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              await deleteDoc(doc(db, 'orders', order.id));
              Alert.alert('Başarılı', 'Siparişiniz silindi.');
              if (onOrderCancelled) {
                onOrderCancelled();
              }
              onClose();
            } catch (error) {
              console.error('Sipariş silme hatası:', error);
              Alert.alert('Hata', 'Sipariş silinirken bir hata oluştu.');
            } finally {
              setCancelling(false);
            }
          },
        },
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

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderLeft}>
              <Text style={styles.modalTitle}>Sipariş Detayları</Text>
              <Text style={styles.modalSubtitle}>#{order.id?.slice(0, 8) || 'N/A'}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <View style={styles.scrollWrapper}>
            <ScrollView 
              style={styles.content} 
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
            >
            {/* Durum */}
            <View style={[styles.section, styles.firstSection]}>
              <Text style={styles.sectionTitle}>Durum</Text>
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(order.status) }]} />
                <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
                  {getStatusText(order.status)}
                </Text>
              </View>
            </View>

            {/* Sipariş Bilgileri */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sipariş Bilgileri</Text>
              
              {/* Halılar Listesi (Eğer items varsa) */}
              {order.items && order.items.length > 0 ? (
                <>
                  {order.items.map((item: any, index: number) => (
                    <View key={index} style={styles.infoRow}>
                      <Ionicons name="water-outline" size={20} color="#3B82F6" />
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Halı {index + 1}</Text>
                        <Text style={styles.infoValue}>
                          {item.carpetType || 'Belirtilmemiş'}
                          {item.squareMeter ? ` • ${item.squareMeter} m²` : ''}
                          {item.estimatedPrice ? ` • ₺${item.estimatedPrice}` : ''}
                        </Text>
                        {item.stainNote && (
                          <Text style={styles.stainNoteText}>{item.stainNote}</Text>
                        )}
                      </View>
                    </View>
                  ))}
                  <View style={styles.divider} />
                </>
              ) : (
                <View style={styles.infoRow}>
                  <Ionicons name="cube-outline" size={20} color="#6B7280" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Halı Tipi</Text>
                    <Text style={styles.infoValue}>{order.carpetType || 'Belirtilmemiş'}</Text>
                  </View>
                </View>
              )}
              
              <View style={styles.infoRow}>
                <Ionicons name="layers-outline" size={20} color="#6B7280" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Toplam Adet</Text>
                  <Text style={styles.infoValue}>{order.quantity} adet</Text>
                </View>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="cash-outline" size={20} color="#6B7280" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Tahmini Fiyat</Text>
                  <Text style={styles.infoValue}>₺{order.estimatedPrice || 'Belirtilmemiş'}</Text>
                </View>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="time-outline" size={20} color="#6B7280" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Tahmini Süre</Text>
                  <Text style={styles.infoValue}>{order.estimatedDeliveryDays || 2} gün</Text>
                </View>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="calendar-outline" size={20} color="#6B7280" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Oluşturulma Tarihi</Text>
                  <Text style={styles.infoValue}>{formatDate(order.createdAt)}</Text>
                </View>
              </View>
              {order.squareMeter && !order.items && (
                <View style={styles.infoRow}>
                  <Ionicons name="square-outline" size={20} color="#6B7280" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Toplam Metrekare</Text>
                    <Text style={styles.infoValue}>{order.squareMeter} m²</Text>
                  </View>
                </View>
              )}
              {order.items && order.items.length > 0 && (
                <View style={styles.infoRow}>
                  <Ionicons name="square-outline" size={20} color="#6B7280" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Toplam Metrekare</Text>
                    <Text style={styles.infoValue}>
                      {order.items.reduce((sum: number, item: any) => sum + (parseFloat(item.squareMeter) || 0), 0).toFixed(1)} m²
                    </Text>
                  </View>
                </View>
              )}
              {order.cancelledAt && (
                <View style={styles.infoRow}>
                  <Ionicons name="close-circle-outline" size={20} color="#EF4444" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>İptal Tarihi</Text>
                    <Text style={styles.infoValue}>{formatDate(order.cancelledAt)}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Müşteri Bilgileri (Owner Modunda) */}
            {isOwner && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Müşteri Bilgileri</Text>
                {loadingCustomer ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="#2563EB" />
                    <Text style={styles.loadingText}>Müşteri bilgileri yükleniyor...</Text>
                  </View>
                ) : (
                  <>
                    {customerInfo?.name && (
                      <View style={styles.infoRow}>
                        <Ionicons name="person-outline" size={20} color="#2563EB" />
                        <View style={styles.infoContent}>
                          <Text style={styles.infoLabel}>Müşteri Adı</Text>
                          <Text style={styles.infoValue}>{customerInfo.name}</Text>
                        </View>
                      </View>
                    )}
                    {(order.contactPhone || customerInfo?.phone) && (
                      <TouchableOpacity 
                        style={styles.infoRow}
                        onPress={() => handleCall(order.contactPhone || customerInfo?.phone)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="call-outline" size={20} color="#10B981" />
                        <View style={styles.infoContent}>
                          <Text style={styles.infoLabel}>İletişim Telefonu</Text>
                          <View style={styles.phoneContainer}>
                            <Text style={[styles.infoValue, styles.phoneText]}>
                              {order.contactPhone || customerInfo?.phone || 'Belirtilmemiş'}
                            </Text>
                            <Ionicons name="call" size={18} color="#10B981" />
                          </View>
                        </View>
                      </TouchableOpacity>
                    )}
                    {order.pickupAddress && (
                      <View style={styles.infoRow}>
                        <Ionicons name="location-outline" size={20} color="#F59E0B" />
                        <View style={styles.infoContent}>
                          <Text style={styles.infoLabel}>Teslim Alınacak Adres</Text>
                          <Text style={styles.infoValue}>{order.pickupAddress}</Text>
                        </View>
                      </View>
                    )}
                    {customerInfo?.address && !order.pickupAddress && (
                      <View style={styles.infoRow}>
                        <Ionicons name="home-outline" size={20} color="#6B7280" />
                        <View style={styles.infoContent}>
                          <Text style={styles.infoLabel}>Kayıtlı Adres</Text>
                          <Text style={styles.infoValue}>{customerInfo.address}</Text>
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>
            )}

            {/* Adres ve İletişim (Müşteri Modunda) */}
            {!isOwner && (order.pickupAddress || order.contactPhone) && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Teslimat Bilgileri</Text>
                {order.pickupAddress && (
                  <View style={styles.infoRow}>
                    <Ionicons name="location-outline" size={20} color="#6B7280" />
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>Teslim Alınacak Adres</Text>
                      <Text style={styles.infoValue}>{order.pickupAddress}</Text>
                    </View>
                  </View>
                )}
                {order.contactPhone && (
                  <View style={styles.infoRow}>
                    <Ionicons name="call-outline" size={20} color="#6B7280" />
                    <View style={styles.infoContent}>
                      <Text style={styles.infoLabel}>İletişim Telefonu</Text>
                      <Text style={styles.infoValue}>{order.contactPhone}</Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Leke/Not */}
            {order.stainNote && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Leke / Not</Text>
                <View style={styles.noteBox}>
                  <Ionicons name="information-circle-outline" size={20} color="#F59E0B" />
                  <Text style={styles.noteText}>{order.stainNote}</Text>
                </View>
              </View>
            )}

            {/* AI Önerisi */}
            {order.aiSuggestion && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>AI Önerisi</Text>
                <View style={styles.aiSuggestionBox}>
                  <Ionicons name="sparkles" size={20} color="#10B981" />
                  <Text style={styles.aiSuggestionText}>{order.aiSuggestion}</Text>
                </View>
              </View>
            )}
            </ScrollView>
          </View>

          <View style={styles.modalFooter}>
            {canCancel && (
              <TouchableOpacity 
                style={styles.cancelButton} 
                onPress={handleCancelOrder}
                disabled={cancelling}
              >
                {cancelling ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="close-circle-outline" size={20} color="#fff" />
                    <Text style={styles.cancelButtonText}>Siparişi İptal Et</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.closeButtonFull} onPress={onClose}>
              <Text style={styles.closeButtonText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
    alignItems: 'stretch',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '85%',
    width: '100%',
    flexDirection: 'column',
  },
  scrollWrapper: {
    flex: 1,
    minHeight: 0,
    maxHeight: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalHeaderLeft: {
    flex: 1,
    marginRight: 12,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
    fontFamily: 'monospace',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 4,
  },
  section: {
    marginTop: 20,
    marginBottom: 4,
  },
  firstSection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF3C7',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  noteText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  aiSuggestionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#10B98110',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  aiSuggestionText: {
    flex: 1,
    fontSize: 14,
    color: '#10B981',
    fontWeight: '500',
    lineHeight: 20,
  },
  modalFooter: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 12,
  },
  cancelButton: {
    backgroundColor: '#EF4444',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  closeButtonFull: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
  },
  phoneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneText: {
    color: '#10B981',
    fontWeight: '600',
  },
  emptyNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  emptyNoteText: {
    fontSize: 14,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
    marginLeft: 32,
  },
  stainNoteText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
});


