import { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../../src/auth/AuthContext";
import { ROUTES } from "../../src/auth/routePolicy";
import AppShell from "../../src/components/AppShell";
import Notice from "../../src/components/Notice";
import BarChart from "../../src/components/BarChart";
import { createDashboardApi } from "../../src/dashboard/api";
import { createReportApi } from "../../src/reports/api";
import { getSevenDaySales } from "../../src/dashboard/chartData";
import { colors, spacing } from "../../src/theme/tokens";

function formatRupiah(value) {
  if (value === null || value === undefined) return "0";
  const num = Math.round(Number(value));
  return num.toLocaleString("id-ID");
}

export default function ManagerDashboardScreen() {
  const { user, selection, apiRequest, notice: authNotice } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const outletId = selection?.activeOutletId;
  const memberships = user?.memberships ?? [];

  const selectedOutlet = memberships.find(
    (membership) => membership.outletId === outletId,
  );
  const outletLabel = selectedOutlet?.outletName ?? "Outlet";

  const api = useMemo(
    () => createDashboardApi({ request: apiRequest }),
    [apiRequest],
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [chartSeries, setChartSeries] = useState([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!outletId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard(outletId);
      setData(res);
    } catch (err) {
      setError(err.message || "Gagal memuat data dashboard.");
    } finally {
      setLoading(false);
    }
  }, [api, outletId]);

  const loadChart = useCallback(async () => {
    if (!outletId) {
      setChartLoading(false);
      return;
    }
    setChartLoading(true);
    setChartError(null);
    try {
      const reportsApi = createReportApi({ request: apiRequest });
      const series = await getSevenDaySales({ reportsApi, outletId });
      setChartSeries(series);
    } catch (err) {
      setChartError(err.message || "Gagal memuat tren penjualan.");
    } finally {
      setChartLoading(false);
    }
  }, [apiRequest, outletId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      loadDashboard();
      loadChart();
    });
    return () => {
      active = false;
    };
  }, [loadDashboard, loadChart]);

  const dailyStatus = data?.closingStatus?.daily?.status || "OPEN";
  const closingLabel =
    dailyStatus === "CLOSED"
      ? "Sudah closing"
      : dailyStatus === "REOPENED"
        ? "Reopen aktif"
        : "Belum closing";

  // Figma HP (26:328) "Tindak lanjut": judul kiri, aksi teks kanan. Frame tidak punya
  // baris QRIS, jadi entri itu tetap memakai detail pendek di bawah judul.
  const followUps = [
    data?.stock?.lowStockCount > 0 && {
      key: "stock",
      title: "Stok menipis / habis",
      detail: `${data.stock.lowStockCount} bahan di bawah batas aman`,
      action: "Periksa ketersediaan",
      route: ROUTES.inventory,
    },
    data?.sales?.qris?.pendingReconciliationCount > 0 && {
      key: "qris",
      title: `${data.sales.qris.pendingReconciliationCount} transaksi QRIS belum direkonsiliasi`,
      detail: "Verifikasi setelah dana masuk ke aplikasi merchant.",
      action: "Transaksi",
      route: ROUTES.managerTransactions,
    },
    data?.waste?.todayCount > 0 && {
      key: "waste",
      title: "Laporan waste baru",
      detail: `${data.waste.todayCount} catatan hari ini`,
      action: "Tinjau laporan Crew",
      route: ROUTES.waste,
    },
    dailyStatus !== "CLOSED" && {
      key: "closing",
      title: "Closing tertunda",
      detail: "Angka hari ini masih dapat berubah sebelum closing.",
      action: "Selesaikan tanggal sebelumnya",
      route: ROUTES.closings,
    },
  ].filter(Boolean);
  const chartRangeLabel = chartSeries.length
    ? `${chartSeries[0].label} – ${chartSeries[chartSeries.length - 1].label}`
    : "";
  const chartTotal = chartSeries.reduce((sum, item) => sum + item.value, 0);

  return (
    <AppShell
      navRole="manager"
      active="beranda"
      roleLabel="Manager"
      title="Ringkasan outlet"
      subtitle="Pantau outlet yang ditugaskan kepadamu."
      outletLabel={outletLabel}
      contentStyle={styles.container}
    >
      {authNotice ? <Notice variant="info">{authNotice}</Notice> : null}
      {error ? <Notice variant="danger">{error}</Notice> : null}

        {/* Figma "01 · Manager · Dashboard" HP (26:328): kartu outlet + 4 ringkasan,
            lalu tindak lanjut dan tren; menu operasional tetap dipertahankan di bawah
            karena pintu masuk Permintaan stok / Waste / Kehilangan tidak ada di frame. */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Memuat ringkasan dashboard...</Text>
          </View>
        ) : data ? (
          <>
            {/* Figma "01 · Manager · Dashboard": konteks outlet + 4 KPI. */}
            <View style={styles.outletContext}>
              <View style={styles.outletContextMain}>
                <Text style={styles.outletName}>{outletLabel}</Text>
                <Text style={styles.outletContextHelp}>
                  Outlet aktif menentukan seluruh angka pada layar ini.
                </Text>
              </View>
              <View
                style={[
                  styles.statusPill,
                  dailyStatus === "CLOSED" && styles.statusPillClosed,
                ]}
              >
                <Text style={styles.statusPillText}>{closingLabel}</Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              {[
                {
                  key: "sales",
                  label: "Penjualan hari ini",
                  value: `Rp ${formatRupiah(data.sales.totalIncome)}`,
                  foot: `${data.sales.transactionCount} transaksi selesai`,
                },
                {
                  key: "transactions",
                  label: "Transaksi",
                  value: `${data.sales.transactionCount}`,
                  foot: "transaksi selesai",
                },
                {
                  key: "waste",
                  label: "Waste menunggu review",
                  value: `${data.waste.todayCount}`,
                  foot: `Kuantitas ${data.waste.todayQuantity}`,
                },
                {
                  key: "closing",
                  label: "Closing harian",
                  value: closingLabel,
                  foot: data.closingStatus.daily.closedBy
                    ? `Oleh ${data.closingStatus.daily.closedBy}`
                    : "Belum ada laporan final",
                },
              ].map((kpi) => (
                <View key={kpi.key} style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>{kpi.label}</Text>
                  <Text style={styles.kpiValue}>{kpi.value}</Text>
                  <Text style={styles.kpiFoot}>{kpi.foot}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.summaryRow, !isWide && styles.summaryRowStacked]}>
              <View style={styles.summaryMain}>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Tindak lanjut</Text>
                  <Text style={styles.cardSubtitle}>
                    Diambil dari data outlet aktif saat ini.
                  </Text>
                  {followUps.length === 0 ? (
                    <Text style={styles.emptyActivityText}>
                      Tidak ada tindakan mendesak hari ini.
                    </Text>
                  ) : (
                    followUps.map((item) => (
                      <View key={item.key} style={styles.followUpRow}>
                        <View style={styles.followUpMain}>
                          <Text style={styles.followUpTitle}>{item.title}</Text>
                          <Text style={styles.followUpDetail}>{item.detail}</Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => router.push(item.route)}
                          style={styles.followUpAction}
                        >
                          <Text style={styles.followUpActionText}>{item.action}</Text>
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>Tren penjualan</Text>
                    <Pressable onPress={loadChart} disabled={chartLoading}>
                      <Text style={styles.cardMeta}>
                        {chartLoading ? "Memuat…" : "7 hari terakhir"}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={styles.cardSubtitle}>
                    {chartRangeLabel ? `${chartRangeLabel} · ` : ""}Transaksi POS selesai,
                    dihitung per hari
                  </Text>
                  {chartLoading ? (
                    <View style={styles.loadingBox}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={styles.loadingText}>Memuat tren penjualan…</Text>
                    </View>
                  ) : chartError ? (
                    <Notice variant="danger">{chartError}</Notice>
                  ) : (
                    <>
                      <BarChart data={chartSeries} height={isWide ? 96 : 120} />
                      <Text style={styles.chartTotal}>
                        Total 7 hari: Rp {formatRupiah(chartTotal)}
                      </Text>
                    </>
                  )}
                </View>
              </View>

              <View style={styles.summarySide}>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Akses cepat</Text>
                  {[
                    {
                      label: "Menu outlet",
                      detail: "Atur ketersediaan produk",
                      route: ROUTES.managerAvailability,
                    },
                    { label: "Inventaris", detail: "Stok bahan dan peringatan", route: ROUTES.inventory },
                    { label: "Pengeluaran", detail: "Catat biaya outlet", route: ROUTES.expenses },
                    { label: "Laporan", detail: "Penjualan dan arus kas", route: ROUTES.reports },
                  ].map((tile) => (
                    <Pressable
                      key={tile.label}
                      accessibilityRole="button"
                      onPress={() => router.push(tile.route)}
                      style={({ pressed }) => [styles.quickTile, pressed && styles.actionPressed]}
                    >
                      <Text style={styles.quickTileTitle}>{tile.label}</Text>
                      <Text style={styles.quickTileDetail}>{tile.detail}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          </>
        ) : null}

        {/* Pintu masuk layanan: frame HP memuat tombol "Permintaan stok Crew" di sini. */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(ROUTES.stockRequests)}
          style={({ pressed }) => [styles.primaryCta, pressed && styles.actionPressed]}
        >
          <Text style={styles.primaryCtaText}>Permintaan stok Crew</Text>
        </Pressable>

        {/* Pintu masuk layar operasional. Frame HP tidak memuatnya, tetapi tanpa blok ini
            Waste, Kehilangan, dan Ketersediaan menu tidak bisa dijangkau dari Beranda. */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Menu operasional</Text>
          <View style={styles.actionGrid}>
            {[
              { label: "Closing & Reopen", route: ROUTES.closings },
              { label: "Permintaan stok", route: ROUTES.stockRequests },
              { label: "Catatan waste", route: ROUTES.waste },
              { label: "Laporan kehilangan", route: ROUTES.lossReports },
              { label: "Ketersediaan menu", route: ROUTES.managerAvailability },
              { label: "Pengeluaran", route: ROUTES.expenses },
              ...(memberships.length > 1
                ? [{ label: "Ganti outlet", route: ROUTES.selectOutlet }]
                : []),
            ].map((action) => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                onPress={() => router.push(action.route)}
                style={({ pressed }) => [styles.actionBtn, pressed && styles.actionPressed]}
              >
                <Text style={styles.actionBtnText}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },

  loadingBox: {
    padding: spacing.xl,
    alignItems: "center",
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textSecondary,
  },
  chartTotal: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontWeight: "700",
    color: colors.textPrimary,
    textAlign: "right",
  },
  outletContext: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  outletContextMain: { flex: 1, gap: 2 },
  outletName: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  outletContextHelp: { fontSize: 11, color: colors.textSecondary },
  statusPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.warningSurface,
  },
  statusPillClosed: { backgroundColor: colors.successSurface },
  statusPillText: { fontSize: 10, fontWeight: "700", color: colors.textPrimary },
  kpiRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  kpiCard: {
    flex: 1,
    minWidth: 200,
    minHeight: 92,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: colors.textSecondary },
  kpiValue: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.textPrimary,
    marginTop: 4,
  },
  kpiFoot: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  summaryRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  summaryRowStacked: { flexDirection: "column", alignItems: "stretch" },
  summaryMain: { flex: 1, gap: spacing.md, alignSelf: "stretch" },
  summarySide: { width: 350, alignSelf: "stretch" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  cardMeta: { fontSize: 11, fontWeight: "600", color: colors.primary },
  followUpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  followUpMain: { flex: 1, gap: 2 },
  followUpTitle: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  followUpDetail: { fontSize: 11, color: colors.textSecondary },
  followUpAction: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
  },
  followUpActionText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  quickTile: {
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  quickTileTitle: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  quickTileDetail: { fontSize: 11, color: colors.textSecondary },
  actionPressed: { opacity: 0.72 },
  actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  actionBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  actionBtnText: { fontSize: 12, fontWeight: "700", color: colors.primary },
  primaryCta: {
    height: 44,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryCtaText: { fontSize: 12, fontWeight: "700", color: colors.onPrimary },

  emptyActivityText: {
    fontSize: 12,
    fontStyle: "italic",
    color: colors.textSecondary,
  },
});
