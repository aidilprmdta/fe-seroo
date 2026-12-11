// CrewOrdersScreen — riwayat order + verifikasi QRIS + pembatalan
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity, Pressable } from 'react-native';
import Icon from '../../src/components/Icon';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { getOutletLabel, paymentMethodLabel } from '../../src/auth/routePolicy';
import { createOrdersApi } from '../../src/api/orders';
import { createApiRequestWrapper } from '../../src/api/api';
import { colors, spacing, typography } from '../../src/theme/tokens';
import Input from '../../src/components/Input';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import Notice from '../../src/components/Notice';

const FILTERS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'PAID', label: 'Selesai' },
  { key: 'CANCELLED', label: 'Dibatalkan' },
];

function statusLabel(order) {
  if (order.status === 'CANCELLED') return 'Dibatalkan';
  if (order.paymentStatus === 'LUNAS') return 'Lunas';
  if (order.paymentStatus === 'PENDING_RECONCILIATION') return 'Perlu verifikasi';
  if (order.paymentStatus === 'REFUNDED') return 'Refund';
  return order.paymentStatus || '-';
}

function statusVariant(order) {
  if (order.status === 'CANCELLED' || order.paymentStatus === 'REFUNDED') return 'danger';
  if (order.paymentStatus === 'LUNAS') return 'success';
  return 'warning';
}

export default function CrewOrdersScreen() {
  const { user, selection, apiRequest } = useAuth();
  const router = useRouter();
  const outletId = selection?.activeOutletId;
  const outletLabel = getOutletLabel(user, outletId);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');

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
      setError(err?.message || 'Riwayat pesanan gagal dimuat.');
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

  const openDetail = useCallback((order) => {
    router.push({ pathname: '/crew/transaction-detail', params: { id: order.id } });
  }, [router]);

  const openReceipt = useCallback((order) => {
    router.push({ pathname: '/crew/receipt-preview', params: { orderId: order.id } });
  }, [router]);

  const openCancel = useCallback((order) => {
    router.push({ pathname: '/crew/cancel-request', params: { id: order.id } });
  }, [router]);

  const filteredOrders = orders.filter((order) => {
    if (filter === 'PAID' && !(order.status !== 'CANCELLED' && order.paymentStatus === 'LUNAS')) {
      return false;
    }
    if (filter === 'CANCELLED' && order.status !== 'CANCELLED') {
      return false;
    }
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [order.orderNumber, order.id]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(needle));
  });

  return (
    <AppShell
      navRole="crew"
      active="pesanan"
      title="Riwayat transaksi saya"
      subtitle="Hanya transaksi yang dibuat akun Crew ini."
      roleLabel="CREW · OUTLET"
      outletLabel={outletLabel}
      scopeLabel={outletLabel}
      contentStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadOrders} />}
    >
        {error && <Notice message={error} type="error" />}

        <Input
          value={search}
          onChangeText={setSearch}
          placeholder="Cari ID transaksi"
        />

        <View style={styles.filters}>
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.filter, active && styles.filterActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.text}>Memuat pesanan…</Text>
          </View>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<Icon name="clipboard-outline" size={40} />}
            title="Belum ada pesanan"
            subtitle="Pesanan kamu akan muncul di sini."
          />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon={<Icon name="search-outline" size={36} />}
            title="Tidak ada transaksi"
            subtitle="Tidak ada transaksi yang cocok dengan filter atau pencarian ini."
          />
        ) : (
          <>
            <View style={styles.historyCard}>
              <Text style={styles.historyTitle}>Transaksi saya</Text>
              {filteredOrders.map((order, index) => (
                <View key={order.id}>
                  {index > 0 ? <View style={styles.rowDivider} /> : null}
                  <Pressable
                    style={styles.historyRow}
                    onPress={() => openDetail(order)}
                    accessibilityRole="button"
                    accessibilityLabel={`Buka detail order ${order.orderNumber || order.id}`}
                  >
                    <View style={styles.historyTop}>
                      <Text style={styles.historyId} numberOfLines={1}>
                        {order.orderNumber || order.id}
                      </Text>
                      <Badge label={statusLabel(order)} variant={statusVariant(order)} />
                    </View>
                    <View style={styles.historyBottom}>
                      <Text style={styles.historyMeta} numberOfLines={1}>
                        {order.items?.length || 0} item · {paymentMethodLabel(order.paymentMethod)}
                      </Text>
                      <View style={styles.historyLinks}>
                        <TouchableOpacity
                          onPress={() => openReceipt(order)}
                          accessibilityRole="button"
                          accessibilityLabel={`Buka struk ${order.orderNumber || order.id}`}
                        >
                          <Text style={styles.link}>Struk</Text>
                        </TouchableOpacity>
                        {order.status !== 'CANCELLED' ? (
                          <TouchableOpacity
                            onPress={() => openCancel(order)}
                            accessibilityRole="button"
                            accessibilityLabel={`Ajukan pembatalan ${order.orderNumber || order.id}`}
                          >
                            <Text style={[styles.link, styles.linkDanger]}>Batalkan</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                </View>
              ))}
              <Text style={styles.ruleNote}>
                Pembatalan: Crew boleh membatalkan sebelum item diproses. Setelah mulai
                dibuat, Manager memutuskan dengan alasan dan mempertimbangkan permintaan
                pelanggan. Transaksi lunas bukan pembatalan biasa; metode refund belum
                ditetapkan dan perlu konfirmasi Seroo.
              </Text>
            </View>
            <Text style={styles.privacyNote}>
              Crew tidak melihat transaksi Crew lain atau laporan Cash Flow.
            </Text>
          </>
        )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textSecondary,
  },
  // Figma 37:585–37:590: segmented pill 106x23 radius 12, aktif merah.
  filters: { flexDirection: 'row', gap: spacing.sm },
  filter: {
    flex: 1,
    height: 23,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.light.surface,
  },
  filterActive: { backgroundColor: colors.light.primary },
  filterText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  filterTextActive: { color: colors.light.onPrimary },
  // Figma 37:591: kartu riwayat 354x462, radius 12, padding 12.
  historyCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  historyTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  rowDivider: { height: 1, backgroundColor: colors.light.border },
  historyRow: { gap: 4, paddingVertical: spacing.xs },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyId: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.textPrimary,
    flexShrink: 1,
  },
  historyBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyMeta: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    color: colors.light.textSecondary,
    flexShrink: 1,
  },
  historyLinks: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  link: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.primary,
  },
  linkDanger: { color: colors.light.danger },
  ruleNote: {
    ...typography.fontFamily.regular,
    fontSize: 8.5,
    lineHeight: 13,
    color: colors.light.maroon,
  },
  privacyNote: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
});
