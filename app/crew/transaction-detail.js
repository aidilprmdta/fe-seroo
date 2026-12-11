// CrewTransactionDetailScreen — Detail transaksi & pembayaran (terpisah)
// Figma: 12 · Detail transaksi & pembayaran · Tablet · Prototype
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { createOrdersApi } from '../../src/api/orders';
import { createApiRequestWrapper } from '../../src/api/api';
import { extractOrderFromResponse } from '../../src/pos/receiptState';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';
import Card from '../../src/components/Card';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import Badge from '../../src/components/Badge';
import AppShell from '../../src/components/AppShell';
import Notice from '../../src/components/Notice';

function formatRupiah(value) {
  if (!value) return '0';
  return Number(value).toLocaleString('id-ID');
}

export default function CrewTransactionDetailScreen() {
  const { id: orderId } = useLocalSearchParams();
  const router = useRouter();
  const { selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelItemTarget, setCancelItemTarget] = useState(null);
  const [cancelItemReason, setCancelItemReason] = useState('');
  const [savingCancel, setSavingCancel] = useState(false);

  const canCancelItems = order?.paymentStatus !== 'LUNAS' && order?.status === 'COMPLETED';

  const getApi = useCallback(() => {
    return createOrdersApi({ request: createApiRequestWrapper(apiRequest) });
  }, [apiRequest]);

  const loadOrder = useCallback(async () => {
    if (!outletId || !orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getApi().getOrder(outletId, orderId);
      const fetchedOrder = extractOrderFromResponse(data);
      if (!fetchedOrder) {
        throw new Error('Detail transaksi tidak ditemukan.');
      }
      setOrder(fetchedOrder);
      setError(null);
    } catch (err) {
      setOrder(null);
      setError(err?.message || 'Detail pesanan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [orderId, outletId, getApi]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadOrder();
      }
    });
    return () => {
      active = false;
    };
  }, [loadOrder]);

  const handleCancelItem = useCallback(async () => {
    if (!cancelItemTarget) return;
    if (cancelItemReason.trim().length < 5) {
      setError('Alasan pembatalan item wajib diisi (minimal 5 karakter).');
      return;
    }
    try {
      setSavingCancel(true);
      await getApi().cancelItem(outletId, orderId, cancelItemTarget.id, {
        reason: cancelItemReason.trim(),
      });
      setCancelItemTarget(null);
      setCancelItemReason('');
      await loadOrder();
      Alert.alert('Berhasil', 'Item berhasil dibatalkan dan total transaksi diperbarui.');
    } catch (err) {
      setError(err?.message || 'Pembatalan item gagal.');
    } finally {
      setSavingCancel(false);
    }
  }, [cancelItemTarget, cancelItemReason, getApi, outletId, orderId, loadOrder]);

  if (!orderId) {
    return (
      <AppShell
        navRole="crew"
        active="transaction-detail"
        title="Detail Transaksi"
        subtitle="Pilih pesanan dulu."
        roleLabel="CREW · OUTLET"
        outletLabel={outletId || 'Outlet'}
        scopeLabel={outletId || 'Outlet'}
        contentStyle={styles.container}
      >
        <Notice message="Pilih pesanan dari daftar untuk lihat detail." type="info" />
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell
        navRole="crew"
        active="transaction-detail"
        title="Detail Transaksi"
        subtitle="Memuat detail…"
        roleLabel="CREW · OUTLET"
        outletLabel={outletId || 'Outlet'}
        scopeLabel={outletId || 'Outlet'}
        contentStyle={styles.container}
      >
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.light.primary} />
          <Text style={styles.text}>Memuat…</Text>
        </View>
      </AppShell>
    );
  }

  if (error && !order) {
    return (
      <AppShell
        navRole="crew"
        active="transaction-detail"
        title="Detail Transaksi"
        subtitle="Gagal memuat detail."
        roleLabel="CREW · OUTLET"
        outletLabel={outletId || 'Outlet'}
        scopeLabel={outletId || 'Outlet'}
        contentStyle={styles.container}
      >
        <Notice message={error} type="error" />
      </AppShell>
    );
  }

  return (
    <AppShell
      navRole="crew"
      active="transaction-detail"
      title="Detail Transaksi"
      subtitle={order?.orderNumber || 'Order #'}
      roleLabel="CREW · OUTLET"
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
    >
      {error && <Notice message={error} type="error" />}

      <Card style={styles.summaryCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>Order #</Text>
          <Text style={styles.value}>{order?.orderNumber || '—'}</Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>Tanggal</Text>
          <Text style={styles.value}>
            {order?.createdAt
              ? new Date(order.createdAt).toLocaleString('id-ID')
              : '—'}
          </Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>Status</Text>
          <Badge label={order?.status || '—'} />
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>Metode Bayar</Text>
          <Text style={styles.value}>{order?.paymentMethod || '—'}</Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>Total</Text>
          <Text style={styles.value}>Rp {formatRupiah(order?.total || 0)}</Text>
        </View>
      </Card>

      {order?.items?.length > 0 && (
        <Card style={styles.itemsCard}>
          <Text style={styles.sectionTitle}>Item pesanan</Text>
          {order.items.map((item, idx) => (
            <View key={item.id || idx} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.productName}</Text>
                <Text style={styles.itemMeta}>
                  x {item.quantity} · {item.variantName || '—'}
                  {item.cancelledAt ? ' · DIBATALKAN' : ''}
                </Text>
              </View>
              <Text style={styles.itemPrice}>Rp {formatRupiah(item.unitPrice || 0)}</Text>
              {canCancelItems && !item.cancelledAt && (
                <TouchableOpacity
                  onPress={() => {
                    setCancelItemTarget(item);
                    setCancelItemReason('');
                    setError(null);
                  }}
                >
                  <Text style={styles.cancelItemText}>Batalkan item</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}

          {cancelItemTarget && (
            <View style={styles.cancelPanel}>
              <Text style={styles.sectionTitle}>
                Batalkan: {cancelItemTarget.productName} ({cancelItemTarget.variantName})
              </Text>
              <Input
                label="Alasan pembatalan"
                value={cancelItemReason}
                onChangeText={setCancelItemReason}
                placeholder="Contoh: salah input jumlah"
              />
              <View style={styles.cancelActions}>
                <BaseButton
                  label="Batal"
                  variant="secondary"
                  onPress={() => setCancelItemTarget(null)}
                />
                <BaseButton
                  label="Konfirmasi batal item"
                  onPress={handleCancelItem}
                  loading={savingCancel}
                  disabled={savingCancel}
                />
              </View>
            </View>
          )}
        </Card>
      )}

      {order?.payments?.length > 0 && (
        <Card style={styles.paymentsCard}>
          <Text style={styles.sectionTitle}>Pembayaran</Text>
          {order.payments.map((p, idx) => (
            <View key={idx} style={styles.paymentRow}>
              <Text style={styles.paymentMethod}>{p.paymentMethod}</Text>
              <Text style={styles.paymentAmount}>Rp {formatRupiah(p.amount || 0)}</Text>
              <Badge label={p.paymentStatus || '—'} />
            </View>
          ))}
        </Card>
      )}

      <Card style={styles.actionsCard}>
        <View style={styles.row}>
          {order?.id && (
            <View style={{ flex: 1 }}>
              <BaseButton
                label="Lihat Struk"
                onPress={() =>
                  router.push({ pathname: '/crew/receipt-preview', params: { orderId: order.id } })
                }
                fullWidth
                size="lg"
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <BaseButton
              label="Kembali ke riwayat"
              variant="secondary"
              onPress={() => router.push('/crew/orders')}
              fullWidth
              size="lg"
            />
          </View>
        </View>
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: { color: colors.light.textSecondary },
  summaryCard: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  value: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  itemsCard: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  cancelItemText: {
    ...typography.fontFamily.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.danger,
  },
  cancelPanel: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.light.border,
  },
  cancelActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    backgroundColor: colors.light.surface,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  itemMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  itemPrice: {
    ...typography.fontFamily.bold,
    fontSize: typography.sizes.sm,
    color: colors.light.primary,
  },
  paymentsCard: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    backgroundColor: colors.light.surface,
  },
  paymentMethod: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.primary,
  },
  paymentAmount: {
    ...typography.fontFamily.bold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  actionsCard: {
    gap: spacing.sm,
  },
  row: {
    gap: spacing.md,
  },
});
