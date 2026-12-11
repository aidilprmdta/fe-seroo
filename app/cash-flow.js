// CashFlowScreen — arus kas outlet per hari (Figma 03 · Cash Flow · Tablet)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { createReportsApi } from '../src/api/reports';
import { createApiRequestWrapper } from '../src/api/api';
import { normalizeCashFlow, defaultCashFlowRange } from '../src/reports/cashFlow';
import { colors, spacing, typography } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Input from '../src/components/Input';
import BaseButton from '../src/components/BaseButton';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import BarChart from '../src/components/BarChart';

const CHART_DAYS = 14;

function formatRupiah(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toLocaleString('id-ID') : '0';
}

const initialRange = defaultCashFlowRange();

export default function CashFlowScreen() {
  const router = useRouter();
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const activeRole =
    user?.memberships?.find((m) => m.outletId === outletId)?.role || selection?.activeRole;
  const navRole = navRoleForRole(activeRole);
  const roleLabel = activeRole || 'Manager';

  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [cashFlow, setCashFlow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!outletId) return;
    if (!startDate.trim() || !endDate.trim()) {
      setError('Tanggal awal dan akhir wajib diisi (YYYY-MM-DD).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const api = createReportsApi({ request: createApiRequestWrapper(apiRequest) });
      const response = await api.getCashFlow(outletId, {
        startDate: startDate.trim(),
        endDate: endDate.trim(),
        format: 'CSV',
      });
      setCashFlow(normalizeCashFlow(response?.data?.report || response?.data || response));
    } catch (err) {
      setCashFlow(null);
      setError(err?.message || 'Arus kas gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [outletId, startDate, endDate, apiRequest]);

  useEffect(() => {
    load();
    // Muat sekali saat layar dibuka; perubahan tanggal memakai tombol "Muat data".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletId]);

  const summary = cashFlow?.summary;
  const chartData = React.useMemo(() => {
    const rows = cashFlow?.rows || [];
    return rows.slice(-CHART_DAYS).map((row) => ({
      label: String(row.day || '').slice(5).replace('-', '/'),
      value: row.totalSales,
      secondaryValue: row.totalExpenses,
    }));
  }, [cashFlow]);


  return (
    <AppShell
      navRole={navRole}
      active="laporan"
      title="Cash flow outlet"
      subtitle={`${startDate} s.d. ${endDate} · transaksi tercatat`}
      roleLabel={roleLabel}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
    >
      <ScrollView>
        {error && <Notice message={error} type="error" />}

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Periode</Text>
          <Input label="Tanggal awal (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} />
          <Input label="Tanggal akhir (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} />
          <BaseButton
            label="Muat data"
            onPress={load}
            loading={loading}
            fullWidth
            size="md"
            variant="secondary"
          />
        </Card>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
          </View>
        ) : !summary ? (
          <EmptyState
            title="Belum ada data"
            subtitle="Arus kas akan muncul setelah ada transaksi dan pengeluaran pada rentang tanggal ini."
          />
        ) : (
          <>
            <View style={styles.kpiRow}>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Pendapatan</Text>
                <Text style={styles.kpiValue}>Rp {formatRupiah(summary.totalSales)}</Text>
                <Text style={styles.kpiNote}>penjualan kotor · order COMPLETED</Text>
              </Card>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Pengeluaran</Text>
                <Text style={styles.kpiValue}>Rp {formatRupiah(summary.totalExpenses)}</Text>
                <Text style={styles.kpiNote}>expense AKTIF</Text>
              </Card>
            </View>
            <View style={styles.kpiRow}>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Kas bersih (tunai)</Text>
                <Text style={styles.kpiValue}>Rp {formatRupiah(summary.netCash)}</Text>
                <Text style={styles.kpiNote}>penjualan tunai − pengeluaran laci kasir</Text>
              </Card>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Transaksi</Text>
                <Text style={styles.kpiValue}>{summary.orderCount}</Text>
                <Text style={styles.kpiNote}>order tercatat</Text>
              </Card>
            </View>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Rincian pendapatan</Text>
              <Text style={styles.rowLine}>
                Penjualan kotor (gross): Rp {formatRupiah(summary.totalSales)}
              </Text>
              <Text style={styles.rowLine}>
                Pembayaran diterima: Rp {formatRupiah(summary.collectedSalesAmount)}
              </Text>
              {Number(summary.refundedPaymentsAmount) > 0 ? (
                <Text style={styles.rowLine}>
                  Pengembalian dana (refund): Rp {formatRupiah(summary.refundedPaymentsAmount)}
                </Text>
              ) : null}
              <Text style={styles.cardNote}>
                Kas bersih (tunai) hanya dihitung dari penjualan tunai dan pengeluaran laci kasir;
                QRIS dan transfer bank Owner tidak masuk laci.
              </Text>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Pendapatan vs pengeluaran</Text>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: colors.light.primary }]} />
                <Text style={styles.legendLabel}>Pendapatan</Text>
                <View style={[styles.legendDot, { backgroundColor: colors.light.primaryLight }]} />
                <Text style={styles.legendLabel}>Pengeluaran</Text>
              </View>
              <BarChart data={chartData} height={170} />
              <Text style={styles.cardNote}>
                Menampilkan {Math.min(CHART_DAYS, cashFlow.rows.length)} hari terakhir pada rentang ini.
              </Text>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Sumber & metode</Text>
              {cashFlow.byMethod.length === 0 ? (
                <Text style={styles.cardNote}>Belum ada pembayaran tercatat pada rentang ini.</Text>
              ) : (
                cashFlow.byMethod.map((entry) => (
                  <View key={entry.method} style={styles.methodRow}>
                    <Text style={styles.rowDay}>{entry.label}</Text>
                    <Text style={styles.rowLine}>
                      {entry.count} pembayaran · Rp {formatRupiah(entry.total)}
                    </Text>
                  </View>
                ))
              )}
            </Card>

            <Text style={styles.sectionTitle}>Arus kas harian</Text>
            {cashFlow.rows.length === 0 ? (
              <EmptyState title="Tidak ada baris harian" subtitle="Tidak ada transaksi pada rentang ini." />
            ) : (
              cashFlow.rows.map((row) => (
                <Card key={row.day} style={styles.rowCard}>
                  <Text style={styles.rowDay}>{row.day}</Text>
                  <Text style={styles.rowLine}>
                    Pendapatan Rp {formatRupiah(row.totalSales)} · {row.orderCount} trx
                  </Text>
                  <Text style={styles.rowLine}>Pengeluaran Rp {formatRupiah(row.totalExpenses)}</Text>
                  <Text style={styles.rowNet}>Bersih Rp {formatRupiah(row.netCash)}</Text>
                </Card>
              ))
            )}

            <Card style={styles.card}>
              <Text style={styles.cardNote}>
                Angka ini adalah arus kas dari transaksi dan pengeluaran tercatat, bukan laba
                bersih. HPP, gaji, dan aturan pembagian laba belum termasuk.
              </Text>
            </Card>

            <BaseButton
              label="Kembali ke laporan keuangan"
              onPress={() => router.back()}
              fullWidth
              size="lg"
              variant="secondary"
            />
          </>
        )}
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.sm },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  cardNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  kpiRow: { flexDirection: 'row', gap: spacing.sm },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    marginRight: spacing.sm,
  },
  kpiCard: { flex: 1, gap: spacing.xs, padding: spacing.md },
  kpiLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  kpiValue: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.lg,
    color: colors.light.textPrimary,
  },
  kpiNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  rowCard: { gap: spacing.xs },
  methodRow: {
    gap: 2,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.divider,
  },
  rowDay: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  rowLine: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  rowNet: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.maroon,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
});
