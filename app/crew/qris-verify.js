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
import ScreenFrame from '../../src/components/ScreenFrame';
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
    setError(null);
  }, []);

  const confirmVerify = useCallback(async () => {
    if (!verifyTarget) return;
    setSubmitting(true);
    try {
      await getApi().verifyQris(outletId, verifyTarget.id);
      setVerifyTarget(null);
      loadOrders();
      Alert.alert('Berhasil', 'Pembayaran QRIS telah diverifikasi.');
    } catch (err) {
      setError(err?.message || 'Verifikasi QRIS gagal.');
    } finally {
      setSubmitting(false);
    }
  }, [verifyTarget, outletId, getApi, loadOrders]);

  const pendingOrders = orders.filter(
    (order) => order.paymentStatus === 'PENDING_RECONCILIATION',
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
                  <Badge label="PENDING" variant="warning" />
                </View>
                <View style={styles.itemList}>
                  {order.items?.map((item, idx) => (
                    <View key={idx} style={styles.itemRow}>
                      <Text style={styles.itemName}>{item.productName}</Text>
                      <Text style={styles.itemQty}>x {item.quantity}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.rowActions}>
                  <TouchableOpacity
                    style={[styles.action, styles.actionPrimary]}
                    onPress={() => handleVerify(order)}
                  >
                    <Text style={[styles.actionText, styles.actionPrimaryText]}>Verifikasi QRIS</Text>
                  </TouchableOpacity>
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
