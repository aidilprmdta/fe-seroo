// ManagerAvailabilityScreen — Ketersediaan Menu Outlet (Manager)
// Figma (rinci): klik satu menu -> Toggle "Tersedia" -> PATCH
// /outlets/:outletId/catalog/products/:productId/availability
//
// Aturan bisnis (Rule 43):
//   - Produk tanpa record ketersediaan dianggap TIDAK TERSEDIA di kasir (POS menyembunyikan).
//   - Menyalakan toggle menciptakan record isAvailable=true.
//   - Mematikan toggle menciptakan record isAvailable=false.
//
// Hanya MANAGER / OWNER / OWNER_MITRA (peran outlet aktif) yang boleh mengakses.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  View,
} from 'react-native';
import Icon from '../../src/components/Icon';
import { useAuth } from '../../src/auth/AuthContext';
import { useResponsive } from '../../src/theme/responsive';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';
import { createCatalogApi } from '../../src/api/catalog';
import { createApiRequestWrapper } from '../../src/api/api';
import Notice from '../../src/components/Notice';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';

export default function ManagerAvailabilityScreen() {
  const { selection, apiRequest } = useAuth();
  const { isTablet } = useResponsive();
  const outletId = selection?.activeOutletId;

  const [products, setProducts] = useState([]);
  const [outletName, setOutletName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // product.id -> sedang menyimpan perubahan
  const [busy, setBusy] = useState(() => new Set());

  const catalogApi = useMemo(
    () => createCatalogApi({ request: createApiRequestWrapper(apiRequest) }),
    [apiRequest],
  );

  const load = useCallback(async () => {
    if (!outletId) return;
    setError(null);
    setProducts([]);
    try {
      const data = await catalogApi.getProductAvailability(outletId);
      setOutletName(data?.outletName || 'Outlet');
      setProducts(Array.isArray(data?.products) ? data.products : []);
    } catch (err) {
      setError(err?.message || 'Gagal memuat ketersediaan menu.');
    } finally {
      setLoading(false);
    }
  }, [outletId, catalogApi]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const handleToggle = useCallback(
    async (productId, wantOn) => {
      if (busy.has(productId)) return;
      setBusy((prev) => {
        const next = new Set(prev);
        next.add(productId);
        return next;
      });
      try {
        const res = await catalogApi.setProductAvailability(
          outletId,
          productId,
          wantOn,
        );
        const nextAvailable = res?.data?.isAvailable ?? wantOn;
        setProducts((prev) =>
          prev.map((p) =>
            p.id === productId
              ? { ...p, isAvailable: nextAvailable, hasAvailabilityRecord: true }
              : p,
          ),
        );
      } catch (err) {
        setError(err?.message || 'Gagal mengubah ketersediaan menu.');
      } finally {
        setBusy((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
      }
    },
    [outletId, catalogApi, busy],
  );

  const getStatusLabel = (product) => {
    if (!product.hasAvailabilityRecord) {
      return 'Belum diatur';
    }
    return product.isAvailable ? 'Tersedia' : 'Tidak Tersedia';
  };

  return (
    <AppShell
      navRole="manager"
      active="menu"
      roleLabel="Manager"
      title="Ketersediaan menu outlet"
      subtitle={
        outletName
          ? `Outlet: ${outletName}`
          : 'Pilih outlet terlebih dahulu di layar sebelumnya.'
      }
      outletLabel={outletName || 'Outlet'}
      contentStyle={styles.container}
    >
        {error ? (
          <Notice message={error} type="error" />
        ) : (
          <View style={styles.legend}>
            <Text style={styles.legendText}>
              • Produk tanpa record ketersediaan → dianggap{' '}
              <Text style={styles.legendEmphasis}> tidak tersedia</Text> di kasir.
              • Menyalakan tombol membuat record{' '}
              <Text style={styles.legendEmphasis}> isAvailable=true</Text>; mematikan
              membuat{' '}
              <Text style={styles.legendEmphasis}> isAvailable=false</Text>.
            </Text>
          </View>
        )}

        {!outletId ? (
          <EmptyState
            icon={<Icon name="storefront-outline" size={40} />}
            title="Belum ada outlet terpilih"
            subtitle="Pilih outlet terlebih dahulu pada layar sebelumnya."
          />
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.loadingText}>Memuat ketersediaan menu…</Text>
          </View>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Icon name="clipboard-outline" size={40} />}
            title="Tidak ada menu"
            subtitle="Produk katalog belum tersedia untuk outlet ini."
          />
        ) : (
          <>
            {!isTablet && (
              <Text style={styles.listHeading}>
                {products.length} menu dari master Owner
              </Text>
            )}
            {isTablet ? (
              <View style={styles.table}>
                <View style={styles.tableTitleRow}>
                  <Text style={styles.tableTitle}>
                    {products.length} menu dari master pusat
                  </Text>
                  <View style={styles.scopePill}>
                    <Text style={styles.scopePillText}>KHUSUS OUTLET INI</Text>
                  </View>
                </View>
                <View style={styles.headRow}>
                  <Text style={[styles.headCell, styles.colProduct]}>Produk</Text>
                  <Text style={[styles.headCell, styles.colSize]}>Ukuran</Text>
                  <Text style={[styles.headCell, styles.colPrice]}>Harga pusat</Text>
                  <Text style={[styles.headCell, styles.colStatus]}>Ketersediaan</Text>
                  <Text style={[styles.headCell, styles.colAction]}>Aksi</Text>
                </View>
                {products.map((product) => (
                  <View key={product.id} style={styles.tableRow}>
                    <Text style={[styles.cellProduct, styles.colProduct]} numberOfLines={1}>
                      {product.name}
                    </Text>
                    <Text style={[styles.cell, styles.colSize]} numberOfLines={1}>
                      {product.variants.map((variant) => variant.name).join(" · ") || "—"}
                    </Text>
                    <Text style={[styles.cell, styles.colPrice]} numberOfLines={1}>
                      Mengikuti master
                    </Text>
                    <Text style={[styles.cellStatus, styles.colStatus]} numberOfLines={1}>
                      {getStatusLabel(product).toUpperCase()}
                    </Text>
                    <TouchableOpacity
                      style={styles.colAction}
                      onPress={() => handleToggle(product.id, !product.isAvailable)}
                      disabled={busy.has(product.id)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        product.isAvailable
                          ? `Matikan menu ${product.name} di outlet ini`
                          : `Aktifkan menu ${product.name} di outlet ini`
                      }
                    >
                      <Text style={styles.cellAction}>
                        {busy.has(product.id) ? "…" : "UBAH"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <Text style={styles.tableNote}>
                  Produk tanpa record ketersediaan dianggap tidak tersedia di kasir.
                  Menekan UBAH membuat atau membalik record ketersediaan outlet ini.
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.listHelper}>
                  Status ketersediaan hanya berlaku untuk outlet ini.
                </Text>
                <View style={styles.hpList}>
                  {products.map((product) => (
                    <TouchableOpacity
                      key={product.id}
                      style={styles.hpRow}
                      onPress={() => handleToggle(product.id, !product.isAvailable)}
                      disabled={busy.has(product.id)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        product.isAvailable
                          ? `Matikan menu ${product.name} di outlet ini`
                          : `Aktifkan menu ${product.name} di outlet ini`
                      }
                    >
                      <Text style={styles.hpName} numberOfLines={1}>
                        {product.name}
                      </Text>
                      <Text style={styles.hpStatus} numberOfLines={1}>
                        {getStatusLabel(product).toUpperCase()}
                      </Text>
                      <Text style={styles.hpAction}>
                        {busy.has(product.id)
                          ? '…'
                          : product.hasAvailabilityRecord
                            ? 'UBAH'
                            : 'ATUR'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.listNote}>
                  Manager mengatur ketersediaan menu per outlet. Harga tetap dari Owner.
                </Text>
              </>
            )}
          </>
        )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.fontFamily.display,
    fontSize: 26,
    fontWeight: '800',
    color: colors.light.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: colors.light.textSecondary,
    lineHeight: 18,
  },
  legend: {
    marginBottom: spacing.md,
  },
  legendText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textTertiary,
    lineHeight: 16,
  },
  legendEmphasis: {
    fontWeight: '600',
    color: colors.light.primary,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...typography.fontFamily.medium,
    fontSize: 13,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  emptyIcon: {
    fontSize: 40,
  },
  // Figma "02 · Manager · Ketersediaan menu": tabel 5 kolom, baris 34px di HP.
  table: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    padding: 15,
  },
  tableTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tableTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 16,
    color: colors.light.textPrimary,
  },
  scopePill: {
    height: 25,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: colors.light.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopePillText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 7,
    backgroundColor: colors.light.surfaceMuted,
  },
  headCell: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 28,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  cell: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  cellProduct: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  cellStatus: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.maroon,
  },
  cellAction: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.primary,
  },
  // Proporsi kolom mengikuti Figma: 250 / 130 / 140 / 155 / 90 dari 930px.
  colProduct: { flex: 25 },
  colSize: { flex: 13 },
  colPrice: { flex: 14 },
  colStatus: { flex: 15.5 },
  colAction: { flex: 9, alignItems: 'flex-start' },
  tableNote: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.light.textSecondary,
    marginTop: 10,
  },
  tabletList: {
    gap: spacing.md,
  },
  tabletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.light.divider,
  },
  tabletLeft: {
    flex: 1,
    gap: spacing.xs,
  },
  tabletName: {
    ...typography.fontFamily.medium,
    fontSize: 14,
    fontWeight: '600',
    color: colors.light.textPrimary,
  },
  tabletMeta: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textTertiary,
  },
  tabletRight: {
    alignItems: 'flex-end',
  },
  tabletToggle: {
    width: 44,
    height: 26,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.light.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabletToggleOn: {
    backgroundColor: colors.light.success,
    borderColor: colors.light.success,
  },
  tabletDot: {
    color: colors.light.textTertiary,
    fontSize: 12,
    fontWeight: '600',
  },
  tabletDotOn: {
    color: colors.light.onPrimary,
  },
  productCard: {
    marginBottom: spacing.md,
  },
  // Figma "02 · Manager · Ketersediaan menu" HP (26:378): daftar baris 34px.
  hpList: {
    gap: 2,
  },
  hpRow: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    paddingHorizontal: 12,
  },
  hpName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.textPrimary,
    flex: 1,
  },
  hpStatus: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.textSecondary,
    width: 88,
    textAlign: 'center',
  },
  hpAction: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.primary,
    width: 48,
    textAlign: 'center',
  },
  listNote: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.light.textSecondary,
    marginTop: 2,
  },
});