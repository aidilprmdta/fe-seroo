// CrewQrisVerifyScreen — Verifikasi pembayaran QRIS (terpisah dari riwayat)
// Figma: 11 · Status verifikasi QRIS · Tablet · Prototype
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Icon from '../../src/components/Icon';
import { useAuth } from '../../src/auth/AuthContext';
import { getOutletLabel } from '../../src/auth/routePolicy';
import { createOrdersApi } from '../../src/api/orders';
import { createApiRequestWrapper } from '../../src/api/api';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';
import Card from '../../src/components/Card';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import Notice from '../../src/components/Notice';
import Modal from '../../src/components/Modal';

function formatRupiah(value) {
  if (!value) return '0';
  return Number(value).toLocaleString('id-ID');
}

export default function CrewQrisVerifyScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const outletLabel = getOutletLabel(user, outletId);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notReceivedTarget, setNotReceivedTarget] = useState(null);
  const [notReceivedNote, setNotReceivedNote] = useState('');
  const [submittingNotReceived, setSubmittingNotReceived] = useState(false);

  const getApi = useCallback(() => {
    return createOrdersApi({ request: createApiRequestWrapper(apiRequest) });
  }, [apiRequest]);

  const loadOrders = useCallback(async () => {
    if (!outletId) {
      setOrders([]);
      setError('Outlet aktif tidak ditemukan pada sesi pengguna.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await getApi().listOrders(outletId, { page: 1, pageSize: 20 });
      setOrders(data?.data?.orders || []);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Daftar pesanan gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, getApi]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadOrders();
      }
    });
    return () => {
      active = false;
    };
  }, [loadOrders]);

  const handleVerify = useCallback((order) => {
    setVerifyTarget(order);
    setReferenceNumber('');
    setError(null);
  }, []);

  const confirmVerify = useCallback(async () => {
    if (!verifyTarget) return;
    const rrn = referenceNumber.trim();
    if (!/^\d{6,24}$/.test(rrn)) {
      setError('Nomor referensi (RRN) wajib diisi, 6-24 digit dari struk atau mutasi QRIS.');
      return;
    }
    setSubmitting(true);
    try {
      await getApi().verifyQris(outletId, verifyTarget.id, rrn);
      setVerifyTarget(null);
      loadOrders();
      Alert.alert('Berhasil', 'Pembayaran QRIS telah diverifikasi.');
    } catch (err) {
      setError(err?.message || 'Verifikasi QRIS gagal.');
    } finally {
      setSubmitting(false);
    }
  }, [verifyTarget, referenceNumber, outletId, getApi, loadOrders]);

  const confirmNotReceived = useCallback(async () => {
    if (!notReceivedTarget) return;
    setSubmittingNotReceived(true);
    try {
      await getApi().markPaymentNotReceived(outletId, notReceivedTarget.id, {
        notes: notReceivedNote.trim() || undefined,
      });
      setNotReceivedTarget(null);
      setNotReceivedNote('');
      loadOrders();
      Alert.alert('Tercatat', 'Pembayaran ditandai belum diterima dan keluar dari antrean verifikasi.');
    } catch (err) {
      setError(err?.message || 'Status pembayaran gagal diubah.');
    } finally {
      setSubmittingNotReceived(false);
    }
  }, [notReceivedTarget, notReceivedNote, outletId, getApi, loadOrders]);

  const pendingOrders = orders.filter(
    (order) =>
      order.paymentStatus === 'PENDING_RECONCILIATION' || order.paymentStatus === 'BELUM_LUNAS',
  );

  return (
    <AppShell
      navRole="crew"
      active="qris"
      title="Verifikasi QRIS"
      subtitle="Tandai pembayaran QRIS yang masih menunggu konfirmasi."
      roleLabel="CREW · OUTLET"
      outletLabel={outletLabel}
      scopeLabel={outletLabel}
      contentStyle={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadOrders}
          />
        }
      >
        {error && <Notice message={error} type="error" />}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.text}>Memuat pesanan…</Text>
          </View>
        ) : pendingOrders.length === 0 ? (
          <EmptyState
            icon={<Icon name="clipboard-outline" size={40} />}
            title="Belum ada pesanan"
            subtitle="Pesanan yang menunggu verifikasi akan muncul di sini."
          />
        ) : (
          pendingOrders
            .map((order) => (
              <Card key={order.id} style={styles.orderCard}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.orderTitle}>Order #{order.orderNumber}</Text>
                    <Text style={styles.orderMeta}>
                      {order.items?.length} item · {order.paymentMethod} · {order.createdAt
                        ? new Date(order.createdAt).toLocaleString('id-ID')
                        : ''}
                    </Text>
                  </View>
                  <Badge
                    label={
                      order.paymentStatus === 'BELUM_LUNAS' ? 'BELUM DIBAYAR' : 'PENDING'
                    }
                    variant={order.paymentStatus === 'BELUM_LUNAS' ? 'danger' : 'warning'}
                  />
                </View>
                <View style={styles.itemList}>
                  {order.items?.map((item, idx) => (
                    <View key={idx} style={styles.itemRow}>
                      <Text style={styles.itemName}>{item.productName}</Text>
                      <Text style={styles.itemQty}>x {item.quantity}</Text>
                    </View>
                  ))}
                </View>
                {/* Figma 23 · Verifikasi pembayaran: alokasi per metode + peringatan sebelum menandai lunas. */}
                <View style={styles.allocation}>
                  <Text style={styles.allocationTitle}>ALOKASI PEMBAYARAN</Text>
                  {(order.payments || []).map((payment, idx) => (
                    <View key={payment.id || idx} style={styles.allocationRow}>
                      <Text style={styles.allocationLabel}>
                        {payment.paymentMethod === 'CASH' ? 'Tunai' : 'QRIS'}
                      </Text>
                      <Text style={styles.allocationValue}>
                        Rp {formatRupiah(payment.amount)}
                      </Text>
                    </View>
                  ))}
                  <View style={styles.allocationRow}>
                    <Text style={styles.allocationLabel}>Total</Text>
                    <Text style={styles.allocationTotal}>Rp {formatRupiah(order.total)}</Text>
                  </View>
                </View>
                <Text style={styles.policyText}>
                  Pastikan nominal QRIS sama dengan alokasi pembayaran. Jangan tandai lunas sebelum
                  transaksi ditemukan di aplikasi merchant.
                </Text>
                <View style={styles.rowActions}>
                  <TouchableOpacity
                    style={[styles.action, styles.actionPrimary]}
                    onPress={() => handleVerify(order)}
                  >
                    <Text style={[styles.actionText, styles.actionPrimaryText]}>
                      Konfirmasi diterima
                    </Text>
                  </TouchableOpacity>
                  {order.paymentStatus === 'PENDING_RECONCILIATION' ? (
                    <TouchableOpacity
                      style={[styles.action, styles.actionDanger]}
                      onPress={() => {
                        setNotReceivedTarget(order);
                        setNotReceivedNote('');
                        setError(null);
                      }}
                    >
                      <Text style={[styles.actionText, styles.actionDangerText]}>
                        Belum diterima
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </Card>
            ))
        )}

        <Modal
          visible={!!verifyTarget}
          onClose={() => setVerifyTarget(null)}
          title="Verifikasi QRIS"
          footer={
            <View style={styles.modalActions}>
              <View style={styles.modalActionItem}>
                <BaseButton
                  label="Batal"
                  variant="secondary"
                  onPress={() => setVerifyTarget(null)}
                  fullWidth
                />
              </View>
              <View style={styles.modalActionItem}>
                <BaseButton
                  label="Verifikasi"
                  onPress={confirmVerify}
                  loading={submitting}
                  disabled={submitting}
                  fullWidth
                />
              </View>
            </View>
          }
        >
          <Text style={styles.modalBody}>Order #{verifyTarget?.orderNumber}</Text>
          <Text style={styles.modalSub}>
            Tandakan pembayaran order ini sebagai lunas? Pembayaran akan masuk ke rekap outlet.
          </Text>
          <Input
            label="Nomor referensi (RRN)"
            value={referenceNumber}
            onChangeText={setReferenceNumber}
            keyboardType="number-pad"
            placeholder="Contoh: 123456789012"
            maxLength={24}
          />
          <Text style={styles.modalSub}>
            Ambil RRN dari struk atau mutasi aplikasi merchant. Verifikasi ditolak bila kosong.
          </Text>
        </Modal>

        <Modal
          visible={!!notReceivedTarget}
          onClose={() => setNotReceivedTarget(null)}
          title="Belum diterima / nominal tidak sesuai"
          subtitle={`Order #${notReceivedTarget?.orderNumber || ''}`}
          footer={
            <View style={styles.modalActions}>
              <View style={styles.modalActionItem}>
                <BaseButton
                  label="Batal"
                  variant="secondary"
                  onPress={() => setNotReceivedTarget(null)}
                  fullWidth
                />
              </View>
              <View style={styles.modalActionItem}>
                <BaseButton
                  label="Tandai belum diterima"
                  variant="danger"
                  onPress={confirmNotReceived}
                  loading={submittingNotReceived}
                  disabled={submittingNotReceived}
                  fullWidth
                />
              </View>
            </View>
          }
        >
          <Text style={styles.modalSub}>
            Order akan berstatus belum lunas dan keluar dari antrean verifikasi QRIS. Periksa
            kembali di aplikasi merchant sebelum transaksi ditutup.
          </Text>
          <Input
            label="Catatan (opsional)"
            value={notReceivedNote}
            onChangeText={setNotReceivedNote}
            placeholder="Contoh: nominal QRIS 12.000 tidak ditemukan"
            maxLength={500}
          />
        </Modal>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg },
  scrollContent: { paddingBottom: spacing.lg, gap: spacing.md },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: { color: colors.light.textSecondary },
  icon: { fontSize: 40 },
  orderCard: { gap: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  orderMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  itemList: { gap: spacing.xs },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    backgroundColor: colors.light.surface,
  },
  itemName: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
  },
  itemQty: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.primary,
  },
  rowActions: { flexDirection: 'row', gap: spacing.sm },
  // Figma 23 · Verifikasi pembayaran: alokasi per metode sebelum konfirmasi.
  allocation: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceSecondary,
    gap: spacing.xs,
  },
  allocationTitle: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 9,
    letterSpacing: 0.6,
    color: colors.light.textSecondary,
  },
  allocationRow: { flexDirection: 'row', justifyContent: 'space-between' },
  allocationLabel: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  allocationValue: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  allocationTotal: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.maroon,
  },
  policyText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  actionDanger: { backgroundColor: colors.light.dangerSurface },
  actionDangerText: { color: colors.light.danger },
  action: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceSecondary,
    alignItems: 'center',
  },
  actionPrimary: {
    backgroundColor: colors.light.primary,
  },
  actionText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  actionPrimaryText: {
    color: colors.light.onPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modalActionItem: {
    flex: 1,
  },
  modalBody: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  modalSub: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    lineHeight: 18,
  },
});
