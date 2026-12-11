// ManagerTransactionsScreen — Riwayat transaksi outlet (HP & Tablet)
// Figma: "13 · Manager · Riwayat transaksi outlet · Tablet · Prototype" (node 134:824, kanvas 39:2)
// 4 KPI 242.5x66, 3 select filter 328x34, tabel 5 kolom 198/138/158/138/138, baris 38px.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../../src/auth/AuthContext";
import { createApiRequestWrapper } from "../../src/api/api";
import { createOrdersApi } from "../../src/api/orders";
import AppShell from "../../src/components/AppShell";
import Badge from "../../src/components/Badge";
import BaseButton from "../../src/components/BaseButton";
import Card from "../../src/components/Card";
import EmptyState from "../../src/components/EmptyState";
import Modal from "../../src/components/Modal";
import Notice from "../../src/components/Notice";
import { colors, radii, spacing, typography } from "../../src/theme/tokens";

const PAGE_SIZE = 100;

const PERIOD_OPTIONS = [
  { value: "SEMUA", label: "Semua" },
  { value: "HARI_INI", label: "Hari ini" },
];
const STATUS_OPTIONS = [
  { value: "SEMUA", label: "Semua" },
  { value: "Selesai", label: "Selesai" },
  { value: "Perlu ditinjau", label: "Perlu ditinjau" },
  { value: "Dibatalkan", label: "Dibatalkan" },
];
const SOURCE_OPTIONS = [
  { value: "SEMUA", label: "Semua" },
  { value: "POS", label: "POS" },
  { value: "ShopeeFood", label: "ShopeeFood" },
];
const STATE_VARIANT = {
  Selesai: "success",
  "Perlu ditinjau": "warning",
  Dibatalkan: "danger",
};

const DATE_KEY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const TIME_FORMAT = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function jakartaDateKey(value) {
  return DATE_KEY_FORMAT.format(new Date(value));
}

function formatTime(value) {
  if (!value) return "-";
  return TIME_FORMAT.format(new Date(value));
}

function formatRupiah(value) {
  if (value === null || value === undefined) return "0";
  return Number(value).toLocaleString("id-ID");
}

function orderSource(order) {
  return order.paymentMethod?.startsWith("SHOPEEFOOD") ? "ShopeeFood" : "POS";
}

function orderState(order) {
  if (order.status === "CANCELLED") return "Dibatalkan";
  if (order.paymentStatus === "PENDING_RECONCILIATION") return "Perlu ditinjau";
  return "Selesai";
}

// Figma "13 · Manager · Riwayat transaksi outlet": 3 kontrol filter 328x34 berupa select.
function FilterSelect({ label, options, value, onChange, stacked }) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value) ?? options[0];
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current.label}. Ketuk untuk mengganti.`}
        onPress={() => setOpen(true)}
        style={[styles.select, stacked && styles.selectStacked]}
      >
        <Text style={styles.selectText} numberOfLines={1}>
          {current.label}
        </Text>
        <Text style={styles.selectCaret}>▾</Text>
      </Pressable>
      <Modal
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        subtitle={`Filter ${label.toLowerCase()} transaksi yang ditampilkan.`}
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              style={[styles.option, active && styles.optionActive]}
            >
              <Text
                style={[styles.optionText, active && styles.optionTextActive]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </Modal>
    </>
  );
}
function TransactionRow({ order, isWide, alt, selected, onPress, onOpenDetail }) {
  const crewName = order.crew?.name || "-";
  const label = `${order.orderNumber || order.id} · ${formatTime(order.createdAt)}`;
  const state = orderState(order);

  if (!isWide) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.rowPhone,
          selected && styles.rowSelected,
          selected && styles.rowSelectedBorder,
          pressed && styles.rowPressed,
        ]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.rowMeta}>
            {crewName} · {orderSource(order)} · Rp {formatRupiah(order.total)}
          </Text>
        </View>
        <Badge label={state} variant={STATE_VARIANT[state]} />
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tr,
        alt && styles.trAlt,
        selected && styles.rowSelected,
        selected && styles.rowSelectedBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <Text style={[styles.td, styles.colId, styles.cellId]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.td, styles.colCrew]} numberOfLines={1}>
        {crewName}
      </Text>
      <Text style={[styles.td, styles.colSource]}>{orderSource(order)}</Text>
      <Text style={[styles.td, styles.colStatus]} numberOfLines={1}>
        {state}
      </Text>
      <View style={styles.colDetail}>
        <Pressable accessibilityRole="button" onPress={onOpenDetail} hitSlop={8}>
          <Text style={styles.detailLink}>Lihat detail</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

function DetailItem({ label, value }) {
  return (
    <View style={styles.detailItem}>
      <Text style={styles.detailItemLabel}>{label}</Text>
      <Text style={styles.detailItemText} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default function ManagerTransactionsScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const memberships = user?.memberships ?? [];
  const selectedOutlet = memberships.find(
    (membership) => membership.outletId === outletId,
  );
  const outletLabel = selectedOutlet?.outletName ?? "Outlet";
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [orders, setOrders] = useState([]);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [detailOrder, setDetailOrder] = useState(null);
  const [period, setPeriod] = useState("HARI_INI");
  const [status, setStatus] = useState("SEMUA");
  const [source, setSource] = useState("SEMUA");

  const loadOrders = useCallback(async () => {
    if (!outletId) return;
    setError(null);
    try {
      const api = createOrdersApi({
        request: createApiRequestWrapper(apiRequest),
      });
      const res = await api.listOrders(outletId, {
        page: 1,
        pageSize: PAGE_SIZE,
      });
      setOrders(res?.data?.orders ?? []);
      setHasNextPage(Boolean(res?.data?.pagination?.hasNextPage));
    } catch (err) {
      setError(err?.message || "Riwayat transaksi gagal dimuat.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiRequest, outletId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOrders();
    });
    return () => {
      active = false;
    };
  }, [loadOrders]);

  const today = jakartaDateKey(new Date());
  const summary = useMemo(() => {
    let todayCount = 0;
    let pending = 0;
    let cancelled = 0;
    for (const order of orders) {
      if (
        order.status === "COMPLETED" &&
        jakartaDateKey(order.createdAt) === today
      ) {
        todayCount += 1;
      }
      if (orderState(order) === "Perlu ditinjau") pending += 1;
      if (order.status === "CANCELLED") cancelled += 1;
    }
    return { todayCount, pending, cancelled };
  }, [orders, today]);

  const filtered = useMemo(() => {
    return orders.filter((order) => {
      if (period === "HARI_INI" && jakartaDateKey(order.createdAt) !== today) {
        return false;
      }
      if (status !== "SEMUA" && orderState(order) !== status) return false;
      if (source !== "SEMUA" && orderSource(order) !== source) return false;
      return true;
    });
  }, [orders, period, status, source, today]);

  const selectedOrder = orders.find((order) => order.id === selectedId) ?? null;

  const summaryCards = [
    { label: "Transaksi hari ini", value: String(summary.todayCount) },
    { label: "Perlu ditinjau", value: String(summary.pending) },
    { label: "Dibatalkan", value: String(summary.cancelled) },
    {
      label: "Sumber pesanan",
      value:
        SOURCE_OPTIONS.find((option) => option.value === source)?.label ?? "Semua",
    },
  ];

  const renderItem = (order, index) => (
    <TransactionRow
      key={order.id}
      order={order}
      isWide={isWide}
      alt={index % 2 === 0}
      selected={order.id === selectedId}
      onPress={() =>
        setSelectedId((current) => (current === order.id ? null : order.id))
      }
      onOpenDetail={() => setDetailOrder(order)}
    />
  );
  return (
    <AppShell
      navRole="manager"
      active="transaksi"
      roleLabel="Manager"
      title="Riwayat transaksi outlet"
      subtitle="Semua transaksi pada outlet yang ditugaskan."
      outletLabel={outletLabel}
      contentStyle={styles.stack}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadOrders();
          }}
        />
      }
    >
      <View style={styles.summaryGrid}>
        {summaryCards.map((card) => (
          <View key={card.label} style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>{card.label}</Text>
            <Text style={styles.summaryValue} numberOfLines={1}>
              {card.value}
            </Text>
          </View>
        ))}
      </View>

      <View style={[styles.filterRow, !isWide && styles.filterRowStacked]}>
        <FilterSelect
          label="Periode"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
          stacked={!isWide}
        />
        <FilterSelect
          label="Status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={setStatus}
          stacked={!isWide}
        />
        <FilterSelect
          label="Sumber"
          options={SOURCE_OPTIONS}
          value={source}
          onChange={setSource}
          stacked={!isWide}
        />
      </View>

      {error ? <Notice message={error} type="error" /> : null}

      <Card style={styles.listCard}>
        <Text style={styles.listTitle}>Daftar transaksi</Text>
        <Text style={styles.listSubtitle}>
          Pilih transaksi untuk melihat detail item dan pembayaran.
        </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.loadingText}>Memuat transaksi…</Text>
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi"
            subtitle="Transaksi POS dan ShopeeFood pada outlet ini akan muncul di sini."
          />
        ) : (
          <>
            {isWide ? (
              <View style={styles.table}>
                <View style={[styles.tr, styles.thead]}>
                  <Text style={[styles.th, styles.colId]} numberOfLines={1}>
                    ID / Waktu
                  </Text>
                  <Text style={[styles.th, styles.colCrew]} numberOfLines={1}>
                    Crew
                  </Text>
                  <Text style={[styles.th, styles.colSource]} numberOfLines={1}>
                    Sumber
                  </Text>
                  <Text style={[styles.th, styles.colStatus]} numberOfLines={1}>
                    Status
                  </Text>
                  <Text style={[styles.th, styles.colDetail]} numberOfLines={1}>
                    Detail
                  </Text>
                </View>
                {filtered.map(renderItem)}
              </View>
            ) : (
              <View style={styles.phoneList}>{filtered.map(renderItem)}</View>
            )}
            {hasNextPage ? (
              <Text style={styles.limitNote}>
                Menampilkan {PAGE_SIZE} transaksi terbaru. Filter berlaku pada
                transaksi yang termuat.
              </Text>
            ) : null}
          </>
        )}
      </Card>

      <View style={[styles.actionWrap, isWide && styles.actionWrapWide]}>
        <View style={isWide ? styles.actionButtonWide : styles.actionButtonPhone}>
          <BaseButton
            label="Lihat detail transaksi"
            disabled={!selectedOrder}
            onPress={() => setDetailOrder(selectedOrder)}
            fullWidth
            size="md"
          />
        </View>
      </View>
      <Modal
        visible={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={
          detailOrder
            ? `Transaksi ${detailOrder.orderNumber || detailOrder.id}`
            : ""
        }
        subtitle={
          detailOrder
            ? `${jakartaDateKey(detailOrder.createdAt)} ${formatTime(detailOrder.createdAt)} WIB`
            : null
        }
      >
        {detailOrder ? (
          <>
            <View style={styles.detailGrid}>
              <DetailItem label="Crew" value={detailOrder.crew?.name || "-"} />
              <DetailItem label="Sumber" value={orderSource(detailOrder)} />
              <DetailItem label="Status" value={orderState(detailOrder)} />
              <DetailItem
                label="Metode"
                value={detailOrder.paymentMethod || "-"}
              />
            </View>

            <Text style={styles.detailSection}>Item</Text>
            {(detailOrder.items ?? []).length === 0 ? (
              <Text style={styles.detailEmpty}>Tidak ada item.</Text>
            ) : (
              detailOrder.items.map((item) => (
                <View key={item.id} style={styles.detailRow}>
                  <Text style={styles.detailItemName} numberOfLines={1}>
                    {item.quantity}x {item.productName}
                    {item.variantName ? ` (${item.variantName})` : ""}
                  </Text>
                  <Text style={styles.detailItemValue}>
                    Rp {formatRupiah(item.subtotal)}
                  </Text>
                </View>
              ))
            )}

            <Text style={styles.detailSection}>Pembayaran</Text>
            {(detailOrder.payments ?? []).length === 0 ? (
              <Text style={styles.detailEmpty}>Tidak ada data pembayaran.</Text>
            ) : (
              detailOrder.payments.map((payment) => (
                <View key={payment.id} style={styles.detailRow}>
                  <Text style={styles.detailItemName}>
                    {payment.paymentMethod}
                    {payment.paymentStatus ? ` · ${payment.paymentStatus}` : ""}
                  </Text>
                  <Text style={styles.detailItemValue}>
                    Rp {formatRupiah(payment.amount)}
                  </Text>
                </View>
              ))
            )}

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>
                Rp {formatRupiah(detailOrder.total)}
              </Text>
            </View>
          </>
        ) : null}
      </Modal>
    </AppShell>
  );
}
const styles = StyleSheet.create({
  stack: {
    gap: spacing.md,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 150,
    minHeight: 66,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.light.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    gap: 6,
  },
  summaryLabel: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 13,
    color: colors.light.maroon,
  },
  summaryValue: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  filterRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  filterRowStacked: {
    flexDirection: "column",
  },
  select: {
    flex: 1,
    height: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  selectStacked: {
    flex: 0,
    width: "100%",
  },
  selectText: {
    ...typography.fontFamily.medium,
    fontSize: 13,
    color: colors.light.textSecondary,
    flexShrink: 1,
  },
  selectCaret: {
    fontSize: 10,
    color: colors.light.textTertiary,
  },
  option: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  optionActive: {
    backgroundColor: colors.light.surfaceMuted,
  },
  optionText: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.md,
    color: colors.light.textPrimary,
  },
  optionTextActive: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    color: colors.light.maroon,
  },
  listCard: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  listTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 13,
    color: colors.light.maroon,
  },
  listSubtitle: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
    marginBottom: spacing.sm,
  },
  loadingBox: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  loadingText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  table: {
    gap: 4,
  },
  tr: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 38,
    paddingHorizontal: 8,
    borderRadius: 7,
  },
  trAlt: {
    backgroundColor: colors.light.surfaceMuted,
  },
  thead: {
    height: 32,
    backgroundColor: colors.light.surfaceMuted,
  },
  th: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 11,
    color: colors.light.maroon,
  },
  td: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  // Proporsi kolom Figma "13 · Manager · Riwayat transaksi outlet": 198/138/158/138/138.
  colId: { flex: 20 },
  colCrew: { flex: 14 },
  colSource: { flex: 16 },
  colStatus: { flex: 14 },
  colDetail: { flex: 14 },
  cellId: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    color: colors.light.maroon,
  },
  detailLink: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.maroon,
  },
  rowSelected: {
    backgroundColor: colors.light.surfaceSecondary,
  },
  rowSelectedBorder: {
    borderWidth: 1,
    borderColor: colors.light.primary,
  },
  rowPressed: { opacity: 0.75 },
  rowPhone: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surface,
  },
  phoneList: {
    gap: spacing.xs,
  },
  rowTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  rowMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  limitNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  actionWrap: {
    marginTop: spacing.xs,
  },
  actionWrapWide: {
    alignItems: "flex-end",
  },
  // Tombol Figma: 230x42 di kanan bawah kartu daftar.
  actionButtonWide: {
    width: 230,
  },
  actionButtonPhone: {
    alignSelf: "stretch",
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  detailItem: {
    flexBasis: "47%",
    flexGrow: 1,
    gap: 2,
  },
  detailItemLabel: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    textTransform: "uppercase",
  },
  detailItemText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  detailSection: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    marginTop: spacing.xs,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  detailItemName: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
  },
  detailItemValue: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  detailEmpty: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.light.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  totalLabel: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  totalValue: {
    ...typography.fontFamily.bold,
    ...typography.weights.bold,
    fontSize: typography.sizes.base,
    color: colors.light.primary,
  },
});






