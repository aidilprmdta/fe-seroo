// InventoryDetailScreen — detail stok per item + riwayat mutasi (read-only)
// Figma: 09 · Owner Mitra · Detail persediaan · Tablet
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import Icon from '../src/components/Icon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { createInventoryApi } from '../src/api/inventory';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Badge from '../src/components/Badge';
import ListItem from '../src/components/ListItem';
import BaseButton from '../src/components/BaseButton';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import { stockStatus, findStock, buildMovementRows } from '../src/inventory/stockHistory';

export default function InventoryDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const activeRole = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection?.activeRole;
  const isOwner = activeRole === 'OWNER_MITRA' || activeRole === 'OWNER';
  const navRole = navRoleForRole(activeRole);
  const roleLabel = activeRole || 'MANAGER';

  const [stock, setStock] = useState(null);
  const [movementRows, setMovementRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDetail = useCallback(async () => {
    if (!id || !outletId) return;
    try {
      const request = createApiRequestWrapper(apiRequest);
      const api = createInventoryApi({ request });
      const [stockBody, movementBody] = await Promise.all([
        api.getStock(outletId, {}),
        api.getStockMovements(outletId, {}),
      ]);
      const stocks = stockBody?.data?.stocks || stockBody?.stocks || [];
      const movements = movementBody?.data?.movements || movementBody?.movements || [];
      const found = findStock(stocks, id);
      setStock(found);
      setMovementRows(buildMovementRows(movements, id));
      setError(found ? null : 'Item persediaan tidak ditemukan pada outlet aktif.');
    } catch (err) {
      setError(err?.message || 'Detail persediaan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [id, outletId, apiRequest]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const status = stock ? stockStatus(stock) : null;

  return (
    <AppShell
      navRole={navRole}
      active="stok"
      title="Detail persediaan"
      subtitle="Jumlah stok, batas minimum, dan riwayat pergerakan (read-only)."
      roleLabel={roleLabel}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
    >
      <ScrollView>
        {error && <Notice message={error} type="error" />}
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
          </View>
        ) : !stock ? (
          <EmptyState icon={<Icon name="cube-outline" size={40} />} title="Item tidak ditemukan" subtitle="Kembali ke daftar persediaan untuk memilih item lain." />
        ) : (
          <>
            <Card style={styles.card}>
              <View style={styles.headerRow}>
                <Badge label={status.label} variant={status.tone} size="sm" />
                <Badge label={`Unit: ${stock.unit}`} size="sm" />
              </View>
              <Text style={styles.cardTitle}>{stock.name}</Text>
              <Text style={styles.cardMeta}>
                {stock.updatedAt ? `Diperbarui ${stock.updatedAt.slice(0, 10)}` : 'Belum ada pembaruan stok'}
              </Text>
            </Card>

            <View style={styles.metricRow}>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>Stok saat ini</Text>
                <Text style={styles.metricValue}>{stock.quantity ?? '0'}</Text>
                <Text style={styles.metricNote}>{stock.unit || 'unit'}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>Batas minimum</Text>
                <Text style={styles.metricValue}>{stock.minimumQuantity ?? '0'}</Text>
                <Text style={styles.metricNote}>{stock.unit || 'unit'}</Text>
              </Card>
              <Card style={styles.metricCard}>
                <Text style={styles.metricLabel}>Status</Text>
                <Text style={styles.metricValue}>{status.label}</Text>
                <Text style={styles.metricNote}>berdasarkan batas minimum</Text>
              </Card>
            </View>

            <Text style={styles.sectionTitle}>Riwayat pergerakan</Text>
            {movementRows.length === 0 ? (
              <EmptyState icon={<Icon name="cube-outline" size={40} />} title="Belum ada mutasi" subtitle="Pergerakan stok item ini akan muncul di sini." />
            ) : (
              movementRows.map((row) => (
                <ListItem
                  key={row.id}
                  title={`${row.typeLabel} · ${row.quantity}`}
                  subtitle={`${(row.date || '').slice(0, 10)}${row.actor ? ` · ${row.actor}` : ''}${row.note ? ` · ${row.note}` : ''}`}
                  showChevron={false}
                />
              ))
            )}

            {isOwner ? (
              <Card style={styles.card}>
                <Text style={styles.cardMeta}>
                  Mode read-only: Owner Mitra dapat memantau stok dan riwayatnya, tetapi tidak dapat
                  mencatat stok masuk atau penyesuaian.
                </Text>
              </Card>
            ) : null}

            <BaseButton label="Kembali ke daftar" onPress={() => router.back()} fullWidth size="lg" />
          </>
        )}
      </ScrollView>
    </AppShell>
  );
}


const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.sm },
  headerRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  cardMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  metricRow: { flexDirection: 'row', gap: spacing.sm },
  metricCard: { flex: 1, gap: spacing.xs, padding: spacing.md },
  metricLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  metricValue: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.xxl,
    color: colors.light.textPrimary,
  },
  metricNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.lg,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
  icon: { fontSize: 40 },
});

