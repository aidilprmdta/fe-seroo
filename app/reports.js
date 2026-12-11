// ReportsScreen — laporan harian/bulanan + ekspor PDF & Excel asli
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { getOutletLabel, navRoleForRole } from '../src/auth/routePolicy';
import { createReportsApi } from '../src/api/reports';
import { createApiRequestWrapper } from '../src/api/api';
import { createReportPdf, createReportXlsx } from '../src/lib/reportFiles';
import { downloadExportFile, mimeTypeForKind } from '../src/lib/exportStorage';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import { useResponsive } from '../src/theme/responsive';
import Card from '../src/components/Card';
import Input from '../src/components/Input';
import BaseButton from '../src/components/BaseButton';
import AppShell from '../src/components/AppShell';
import StateCard from '../src/components/StateCard';
import Notice from '../src/components/Notice';

function formatRupiah(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toLocaleString('id-ID') : '0';
}

export default function ReportsScreen() {
  const r = useResponsive();
  const router = useRouter();
  const { selection, user, apiRequest } = useAuth();
  const activeRole = user?.memberships?.find((m) => m.outletId === selection.activeOutletId)?.role;
  const navRole = navRoleForRole(activeRole);
  const outletId = selection.activeOutletId;
  const outletLabel = getOutletLabel(user, outletId);
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [date, setDate] = useState(`${yyyy}-${mm}-${dd}`);
  const [monthKey, setMonthKey] = useState(`${yyyy}-${mm}`);
  const [mode, setMode] = useState('DAILY');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [reportError, setReportError] = useState(null);
  const [productFilter, setProductFilter] = useState('SEMUA');

  const periodLabel = mode === 'MONTHLY' ? monthKey : date;

  const loadReport = useCallback(async () => {
    try {
      const reportsApi = createReportsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = mode === 'MONTHLY'
        ? await reportsApi.getMonthlyReport(outletId, monthKey)
        : await reportsApi.getDailyReport(outletId, date);
      // Backend membungkus report dalam { success, data }; layar memakai isi report.
      setReport(data?.data || data);
      setReportError(null);
    } catch (err) {
      setReportError(err?.message || 'Laporan gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, date, monthKey, mode]);

  const handleDownload = useCallback(async (kind) => {
    if (!report) return;
    setGenerating(true);
    setError(null);
    try {
      const bytes = kind === 'pdf'
        ? createReportPdf(report, periodLabel, outletLabel)
        : createReportXlsx(report, periodLabel, outletLabel);
      const extension = kind === 'pdf' ? 'pdf' : 'xlsx';

      const filename = `laporan-seroo-${periodLabel}.${extension}`;
      const result = await downloadExportFile(
        FileSystem,
        filename,
        bytes,
        mimeTypeForKind(kind),
      );

      if (result.savedToDevice) {
        Alert.alert(
          'Berhasil Diunduh',
          `${filename} telah disimpan ke folder perangkat Anda.`,
        );
      }

      // Figma 09 · Laporan siap diekspor: konfirmasi di layar khusus.
      router.push({
        pathname: '/report-export',
        params: {
          period: periodLabel,
          type: mode,
          kind,
          filename,
          uri: result.uri,
          saved: result.savedToDevice ? 'true' : 'false',
        },
      });
    } catch (err) {
      setError(err?.message || 'Gagal membuat file laporan.');
    } finally {
      setGenerating(false);
    }
  }, [report, periodLabel, mode, router, outletLabel]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadReport();
    });
    return () => {
      active = false;
    };
  }, [loadReport]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setProductFilter('SEMUA');
    });
    return () => {
      active = false;
    };
  }, [report]);

  const summary = report?.summary || {};
  const payment = report?.paymentSummary || {};
  const productSales = Array.isArray(report?.productSales) ? report.productSales : [];
  const expenseCategories = Array.isArray(report?.expenseSummary?.categories)
    ? report.expenseSummary.categories
    : [];
  const summaryCardStyle = [
    styles.summaryCard,
    { flex: 1, minWidth: r.isSmallPhone ? '100%' : r.isPhone ? 140 : 180 },
  ];

  const totalUnits = productSales.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0,
  );

  const productRows = useMemo(() => {
    const map = new Map();
    for (const item of productSales) {
      const name = item.productName || 'Tanpa nama';
      const variantName = item.variantName || 'Tanpa varian';
      const row = map.get(name) || {
        productName: name,
        variants: {},
        totalQuantity: 0,
        addOnQuantity: 0,
      };
      row.variants[variantName] =
        (row.variants[variantName] || 0) + Number(item.quantity || 0);
      row.totalQuantity += Number(item.quantity || 0);
      row.addOnQuantity += Number(item.addOnQuantity || 0);
      map.set(name, row);
    }
    return [...map.values()].sort((a, b) => b.totalQuantity - a.totalQuantity);
  }, [productSales]);

  const variantNames = useMemo(() => {
    const names = [];
    for (const item of productSales) {
      const variantName = item.variantName || 'Tanpa varian';
      if (!names.includes(variantName)) names.push(variantName);
    }
    const rank = { Medium: 0, Large: 1, Regular: 2 };
    return names.sort(
      (a, b) => (rank[a] ?? 9) - (rank[b] ?? 9) || a.localeCompare(b),
    );
  }, [productSales]);

  const filteredProductRows = useMemo(
    () =>
      productFilter === 'SEMUA'
        ? productRows
        : productRows.filter((row) => row.productName === productFilter),
    [productRows, productFilter],
  );

  return (
    <AppShell
      navRole={navRole}
      active="laporan"
      title={navRole === 'ownerMitra' ? 'Laporan keuangan' : 'Laporan outlet'}
      subtitle={
        navRole === 'ownerMitra'
          ? 'Ringkasan berdasarkan transaksi dan pengeluaran yang tercatat.'
          : 'Rekap penjualan dan pengeluaran berdasarkan outlet serta periode.'
      }
      roleLabel={navRole === 'ownerMitra' ? 'OWNER MITRA' : 'MANAGER'}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={[styles.container, { padding: r.padding, gap: r.gap }]}
    >
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadReport} />}
      >
        {reportError && <Notice message={reportError} type="error" />}
        {error && <Notice message={error} type="error" />}

        <Card style={[styles.filterCard, { flexWrap: 'wrap' }]}>
          <View style={[styles.filterBody, r.isPhone && styles.filterBodyFull]}>
            <View style={styles.modeRow}>
              <TouchableOpacity
                style={[styles.chip, mode === 'DAILY' && styles.chipActive]}
                onPress={() => setMode('DAILY')}
              >
                <Text style={[styles.chipText, mode === 'DAILY' && styles.chipTextActive]}>Harian</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, mode === 'MONTHLY' && styles.chipActive]}
                onPress={() => setMode('MONTHLY')}
              >
                <Text style={[styles.chipText, mode === 'MONTHLY' && styles.chipTextActive]}>Bulanan</Text>
              </TouchableOpacity>
            </View>
            {mode === 'DAILY' ? (
              <Input
                label="Tanggal"
                value={date}
                onChangeText={setDate}
                placeholder="Pilih tanggal (YYYY-MM-DD)"
                keyboardType="numeric"
              />
            ) : (
              <Input
                label="Bulan"
                value={monthKey}
                onChangeText={setMonthKey}
                placeholder="Format YYYY-MM"
              />
            )}
          </View>
          <TouchableOpacity style={[styles.button, styles.buttonPrimary]} onPress={loadReport}>
            <Text style={styles.buttonText}>Load</Text>
          </TouchableOpacity>
        </Card>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.text}>Memuat laporan…</Text>
          </View>
        ) : report ? (
          <>
            <View style={styles.summary}>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>Total unit terjual</Text>
                <Text style={styles.summaryValue}>{totalUnits}</Text>
              </Card>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>Transaksi</Text>
                <Text style={styles.summaryValue}>{summary.transactionCount ?? 0}</Text>
              </Card>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>Tunai</Text>
                <Text style={styles.summaryValue}>Rp {formatRupiah(payment.cash?.total)}</Text>
              </Card>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>QRIS</Text>
                <Text style={styles.summaryValue}>Rp {formatRupiah(payment.qris?.total)}</Text>
              </Card>
            </View>

            <View style={styles.summary}>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>Total Pendapatan</Text>
                <Text style={styles.summaryValue}>Rp {formatRupiah(summary.totalIncome)}</Text>
              </Card>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>Total Pengeluaran</Text>
                <Text style={styles.summaryValue}>Rp {formatRupiah(summary.totalExpense)}</Text>
              </Card>
              <Card style={summaryCardStyle}>
                <Text style={styles.summaryLabel}>Rekap arus kas berdasarkan data</Text>
                <Text style={[styles.summaryValue, styles.valuePositive]}>
                  Rp {formatRupiah(summary.netBalance)}
                </Text>
              </Card>
            </View>

            <Text style={styles.sectionTitle}>Rincian Pembayaran</Text>
            <Card style={styles.tableCard}>
              <View style={styles.tableHeader}>
                <Text style={styles.tableHeaderItem}>Metode</Text>
                <Text style={styles.tableHeaderItem}>Jumlah</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableItem}>CASH ({payment.cash?.count ?? 0} trx)</Text>
                <Text style={styles.tableItem}>Rp {formatRupiah(payment.cash?.total)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableItem}>QRIS ({payment.qris?.count ?? 0} trx)</Text>
                <Text style={styles.tableItem}>Rp {formatRupiah(payment.qris?.total)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableItem}>ShopeeFood In-App ({payment.shopeeFood?.inApp?.count ?? 0} trx)</Text>
                <Text style={styles.tableItem}>Rp {formatRupiah(payment.shopeeFood?.inApp?.total)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableItem}>ShopeeFood COD ({payment.shopeeFood?.cod?.count ?? 0} trx)</Text>
                <Text style={styles.tableItem}>Rp {formatRupiah(payment.shopeeFood?.cod?.total)}</Text>
              </View>
              <View style={[styles.tableRow, styles.tableRowTotal]}>
                <Text style={[styles.tableItem, styles.tableItemTotal]}>Total pendapatan</Text>
                <Text style={[styles.tableItem, styles.tableItemTotal]}>
                  Rp {formatRupiah(summary.totalIncome)}
                </Text>
              </View>
              <Text style={styles.sectionHint}>
                QRIS terverifikasi Rp {formatRupiah(payment.qris?.recorded?.total)} · menunggu
                rekonsiliasi Rp {formatRupiah(payment.qris?.pendingReconciliation?.total)}
              </Text>
            </Card>

            <Text style={styles.sectionTitle}>Penjualan per produk</Text>
            <Text style={styles.sectionHint}>
              Angka mengikuti transaksi pada periode yang dipilih.
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChips}
            >
              {['SEMUA', ...productRows.map((row) => row.productName)].map((name) => {
                const active = productFilter === name;
                return (
                  <TouchableOpacity
                    key={name}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setProductFilter(name)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {name === 'SEMUA' ? 'Semua produk' : name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <Card style={styles.tableCard}>
              {filteredProductRows.length === 0 ? (
                <Text style={styles.emptyRow}>Tidak ada penjualan.</Text>
              ) : r.isTablet ? (
                <>
                  <View style={styles.tableHeader}>
                    <Text style={[styles.tableHeaderItem, styles.colProduct]}>Produk</Text>
                    {variantNames.map((variant) => (
                      <Text
                        key={variant}
                        style={[styles.tableHeaderItem, styles.colVariant]}
                      >
                        {variant}
                      </Text>
                    ))}
                    <Text style={[styles.tableHeaderItem, styles.colVariant]}>
                      Topping
                    </Text>
                    <Text style={[styles.tableHeaderItem, styles.colVariant]}>Total</Text>
                  </View>
                  {filteredProductRows.map((row) => (
                    <View key={row.productName} style={styles.tableRow}>
                      <Text
                        style={[styles.tableItem, styles.colProduct]}
                        numberOfLines={1}
                      >
                        {row.productName}
                      </Text>
                      {variantNames.map((variant) => (
                        <Text
                          key={variant}
                          style={[styles.tableItem, styles.colVariant]}
                        >
                          {row.variants[variant] ?? '-'}
                        </Text>
                      ))}
                      <Text style={[styles.tableItem, styles.colVariant]}>
                        {row.addOnQuantity || '-'}
                      </Text>
                      <Text style={[styles.tableItem, styles.colVariant]}>
                        {row.totalQuantity}
                      </Text>
                    </View>
                  ))}
                </>
              ) : (
                filteredProductRows.map((row) => (
                  <View key={row.productName} style={styles.tableRow}>
                    <Text style={styles.tableItem} numberOfLines={1}>
                      {row.productName}
                    </Text>
                    <Text style={styles.tableItem}>
                      {variantNames
                        .filter((variant) => row.variants[variant])
                        .map((variant) => `${variant} ${row.variants[variant]}`)
                        .join(' · ')}
                      {row.addOnQuantity ? ` · Topping ${row.addOnQuantity}` : ''}
                      {' · Total '}
                      {row.totalQuantity}
                    </Text>
                  </View>
                ))
              )}
            </Card>

            <Text style={styles.sectionTitle}>Pengeluaran per Kategori</Text>
            <Card style={styles.tableCard}>
              <View style={styles.tableHeader}>
                <Text style={styles.tableHeaderItem}>Kategori</Text>
                <Text style={styles.tableHeaderItem}>Jumlah</Text>
              </View>
              {expenseCategories.length === 0 ? (
                <Text style={styles.emptyRow}>Tidak ada pengeluaran.</Text>
              ) : (
                expenseCategories.map((item) => (
                  <View key={item.categoryId} style={styles.tableRow}>
                    <Text style={styles.tableItem}>
                      {item.categoryName} ({item.count} trx)
                    </Text>
                    <Text style={styles.tableItem}>Rp {formatRupiah(item.total)}</Text>
                  </View>
                ))
              )}
            </Card>

            {/* Figma 26:839: apa yang dipisahkan laporan dan apa yang belum. */}
            <Card style={styles.tableCard}>
              <Text style={styles.separationTitle}>Pemisahan sumber dan metode</Text>
              <View style={styles.separationRow}>
                <Text style={styles.separationLabel}>Metode pembayaran</Text>
                <Text style={styles.separationValue}>Cash / QRIS / In-App / COD</Text>
              </View>
              <View style={styles.separationRow}>
                <Text style={styles.separationLabel}>Settlement ShopeeFood</Text>
                <Text style={styles.separationValue}>Belum disamakan dengan penjualan</Text>
              </View>
            </Card>

            <View style={styles.actions}>
              <BaseButton
                label="Buka cash flow"
                onPress={() => router.push('/cash-flow')}
                fullWidth
                variant="secondary"
                size="lg"
              />
              <BaseButton
                label="Unduh PDF"
                onPress={() => handleDownload('pdf')}
                fullWidth
                variant="primary"
                size="lg"
                loading={generating}
                disabled={generating}
              />
              <BaseButton
                label="Unduh Excel"
                onPress={() => handleDownload('xlsx')}
                fullWidth
                variant="secondary"
                size="lg"
                loading={generating}
                disabled={generating}
              />
            </View>

            {/* Figma 26:847: batas tafsir angka laporan. */}
            <View style={styles.disclaimer}>
              <Text style={styles.disclaimerText}>
                Bukan saldo kas fisik, saldo rekening, atau laba bersih.
              </Text>
            </View>
          </>
        ) : (
          <StateCard
            title="Belum ada data"
            tone="empty"
            description="Belum ada transaksi pada rentang tanggal ini."
            detail="Ubah periode laporan atau periksa kembali setelah ada transaksi."
          />
        )}
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.sm },
  title: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.xxl,
    color: colors.light.textPrimary,
  },
  subtitle: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textSecondary,
  },
  filterCard: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  filterBody: { flex: 1, gap: spacing.sm },
  filterBodyFull: { flexBasis: '100%' },
  modeRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  chipActive: { backgroundColor: colors.light.primary, borderColor: colors.light.primary },
  chipText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  chipTextActive: { color: colors.light.onPrimary },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textSecondary,
  },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  summaryCard: { minWidth: 0 },
  summaryLabel: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  summaryValue: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.lg,
    color: colors.light.textPrimary,
    marginTop: spacing.xs,
  },
  valuePositive: { color: colors.light.success },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.lg,
  },
  sectionHint: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    marginTop: spacing.xs,
  },
  filterChips: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  colProduct: { flex: 1.6 },
  colVariant: { flex: 1, textAlign: 'right' },
  tableCard: { marginTop: spacing.sm },
  tableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  tableHeaderItem: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  tableItem: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  tableRowTotal: {
    backgroundColor: colors.light.surfaceMuted,
    borderBottomWidth: 0,
  },
  tableItemTotal: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    color: colors.light.textPrimary,
  },
  emptyRow: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    padding: spacing.sm,
  },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
  button: { borderRadius: radii.md, padding: spacing.md },
  buttonPrimary: { backgroundColor: colors.light.primary, borderColor: colors.light.primary },
  buttonText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    color: colors.light.onPrimary,
  },
  icon: { fontSize: 40 },
  // Figma 26:839: kartu pemisahan sumber & metode.
  separationTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 15,
    color: colors.light.textPrimary,
    marginBottom: spacing.md,
  },
  separationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  separationLabel: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textPrimary,
    flexShrink: 1,
  },
  separationValue: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
    textAlign: 'right',
    flexShrink: 1,
  },
  // Figma 26:847: disclaimer 42px, radius 8, latar muted.
  disclaimer: {
    borderRadius: 8,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.light.surfaceMuted,
  },
  disclaimerText: {
    ...typography.fontFamily.medium,
    fontSize: 12,
    color: colors.light.maroon,
    textAlign: 'center',
  },
});
