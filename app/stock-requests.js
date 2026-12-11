// StockRequestsScreen — permintaan stok crew + antrean verifikasi manager
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import Icon from '../src/components/Icon';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { createStockRequestsApi } from '../src/api/stock-requests';
import { createInventoryApi } from '../src/api/inventory';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Input from '../src/components/Input';
import BaseButton from '../src/components/BaseButton';
import Badge from '../src/components/Badge';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import Modal from '../src/components/Modal';

function uuidv4() {
  const bytes = Crypto.getRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function statusLabel(status) {
  if (status === 'PENDING') return 'Menunggu';
  if (status === 'APPROVED') return 'Disetujui';
  if (status === 'REJECTED') return 'Ditolak';
  return 'Selesai';
}

export default function StockRequestsScreen() {
  const { user, selection, apiRequest } = useAuth();
  const router = useRouter();
  const outletId = selection.activeOutletId;
  const membership = user?.memberships?.find((m) => m.outletId === outletId);
  const role = membership?.role;
  const outletLabel = membership?.outletName || 'Outlet';
  const { width } = useWindowDimensions();
  const isPhone = width < 768;

  const [requests, setRequests] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [stocksError, setStocksError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ inventoryItemId: '', quantity: '', note: '' });
  const [success, setSuccess] = useState(null);

  const getApi = useCallback(() => {
    const request = createApiRequestWrapper(apiRequest);
    return {
      stockApi: createStockRequestsApi({ request }),
      inventoryApi: createInventoryApi({ request }),
    };
  }, [apiRequest]);

  const loadRequests = useCallback(async () => {
    try {
      const data = await getApi().stockApi.listRequests(outletId);
      setRequests(data?.data?.requests || []);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Permintaan stok gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, getApi]);

  const loadStocks = useCallback(async () => {
    try {
      const data = await getApi().inventoryApi.getStock(outletId);
      const items = data?.data?.stocks || [];
      setStocks(items);
      setStocksError(null);
      return items;
    } catch (err) {
      // Tampilkan penyebabnya: daftar kosong bisa berarti belum ada item atau request gagal.
      setStocks([]);
      setStocksError(err?.message || 'Daftar item stok gagal dimuat.');
      return [];
    }
  }, [outletId, getApi]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      loadRequests();
      if (role === 'CREW') loadStocks();
    });
    return () => {
      active = false;
    };
  }, [loadRequests, loadStocks, role]);

  const openCreate = useCallback(async () => {
    setError(null);
    setSuccess(null);
    // Muat ulang daftar item supaya modal tidak memakai hasil muat awal yang gagal.
    const items = await loadStocks();
    setForm({
      inventoryItemId: items[0]?.inventoryItemId ?? items[0]?.id ?? '',
      quantity: '',
      note: '',
    });
    setModal('create');
  }, [loadStocks]);

  const handleCreate = useCallback(async () => {
    setError(null);
    if (!form.inventoryItemId || !(Number(form.quantity) > 0)) {
      setError('Pilih item dan isi jumlah lebih dari nol.');
      return;
    }
    setSubmitting(true);
    try {
      await getApi().stockApi.createRequest(outletId, {
        clientTransactionId: uuidv4(),
        items: [
          {
            inventoryItemId: form.inventoryItemId,
            quantity: String(Number(form.quantity)),
          },
        ],
        note: form.note.trim() || undefined,
      });
      setSuccess('Permintaan stok berhasil dibuat.');
      setModal(null);
      loadRequests();
    } catch (err) {
      setError(err?.message || 'Permintaan stok gagal dibuat.');
    } finally {
      setSubmitting(false);
    }
  }, [form, getApi, outletId, loadRequests]);

  const openDetail = useCallback(
    (requestId) => {
      router.push({ pathname: '/stock-request-detail', params: { id: requestId } });
    },
    [router],
  );

  return (
    <AppShell
      navRole={role === 'MANAGER' ? 'manager' : 'crew'}
      active="permintaan"
      title={role === 'MANAGER' ? 'Permintaan stok' : 'Permintaan Stok'}
      subtitle={
        role === 'MANAGER'
          ? 'Tinjau permintaan Crew untuk outlet ini.'
          : `Outlet: ${outletLabel}`
      }
      roleLabel={role === 'MANAGER' ? 'Manager' : 'CREW · OUTLET'}
      outletLabel={outletLabel}
      contentStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRequests} />}
    >
        {error && !modal && <Notice message={error} type="error" />}
        {!error && success && !modal && <Notice message={success} type="success" />}

        {role === 'CREW' && (
          <BaseButton label="Buat Permintaan Stok" onPress={openCreate} fullWidth size="lg" />
        )}

        {!(role === 'MANAGER' && isPhone) && (
          <Text style={styles.sectionTitle}>Permintaan Aktif</Text>
        )}
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.text}>Memuat permintaan…</Text>
          </View>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<Icon name="cube-outline" size={40} />}
            title="Tidak ada permintaan"
            subtitle="Permintaan stok akan muncul di sini."
          />
        ) : role === 'MANAGER' && isPhone ? (
          <>
            {/* Figma HP (64:510): kartu "Permintaan masuk" dengan baris dipisah divider,
                pill status, dan tombol aksi per status. Keputusan tetap di layar detail. */}
            <Card style={styles.inboxCard}>
              <Text style={styles.inboxTitle}>Permintaan masuk</Text>
              {requests.map((r, idx) => {
                const item = r.items?.[0];
                const pending = r.status === 'PENDING';
                return (
                  <View key={r.id}>
                    {idx > 0 ? <View style={styles.inboxDivider} /> : null}
                    <Text style={styles.inboxItem} numberOfLines={1}>
                      {item?.itemName || 'Tanpa item'}
                    </Text>
                    <Text style={styles.inboxMeta}>
                      Jumlah · Satuan: {item?.quantity || 0} {item?.unit || ''}
                    </Text>
                    <View style={styles.inboxBadgeRow}>
                      <Badge label={statusLabel(r.status).toUpperCase()} size="sm" />
                    </View>
                    <BaseButton
                      label={pending ? 'Tinjau dan proses' : 'Lihat detail'}
                      variant={pending ? 'primary' : 'secondary'}
                      onPress={() => openDetail(r.id)}
                      fullWidth
                      size="sm"
                    />
                  </View>
                );
              })}
            </Card>
            <Card style={styles.ruleCard}>
              <Text style={styles.ruleTitle}>Aturan stok</Text>
              <Text style={styles.ruleText}>
                Menyetujui permintaan tidak otomatis menambah saldo. Catat jumlah aktual pada proses
                Stok Masuk setelah barang diterima.
              </Text>
            </Card>
          </>
        ) : (
          requests.map((r) => (
            <TouchableOpacity
              key={r.id}
              activeOpacity={0.8}
              onPress={() => openDetail(r.id)}
              accessibilityRole="button"
              accessibilityLabel={`Buka detail permintaan ${r.items?.[0]?.itemName || 'stok'}`}
            >
              <Card style={styles.requestCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.requestTitle}>
                    {r.items?.[0]?.itemName || 'Tanpa item'}
                  </Text>
                  <Badge label={statusLabel(r.status)} />
                </View>
                <Text style={styles.requestMeta}>
                  Qty: {r.items?.[0]?.quantity || 0}
                  {r.note ? ` · ${r.note}` : ''}
                </Text>
                <Text style={styles.detailLink}>
                  {role === 'MANAGER' && r.status === 'PENDING' ? 'PERIKSA PERMINTAAN' : 'LIHAT DETAIL'}
                </Text>
              </Card>
            </TouchableOpacity>
          ))
        )}

      <Modal
        visible={modal === 'create'}
        onClose={() => setModal(null)}
        title="Buat Permintaan Stok"
        subtitle="Pilih item dan jumlah yang dibutuhkan."
        footer={
          <BaseButton label="Kirim Permintaan" onPress={handleCreate} loading={submitting} fullWidth size="lg" />
        }
      >
        <View style={styles.modalContent}>
          {error && <Notice message={error} type="error" />}
          <Text style={styles.modalLabel}>Item Stok</Text>
          <View style={styles.chipRow}>
            {stocks.map((item, idx) => {
              const itemId = item.inventoryItemId ?? item.id ?? `stock-${idx}`;
              const selected = form.inventoryItemId === itemId;
              return (
                <TouchableOpacity
                  key={itemId}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setForm({ ...form, inventoryItemId: itemId })}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {stocks.length === 0 ? (
            <Text style={styles.modalText}>
              {stocksError ||
                'Belum ada item stok yang bisa diminta. Item muncul setelah Manager mencatat stok masuk di outlet ini.'}
            </Text>
          ) : null}
          <Input label="Jumlah" value={form.quantity} onChangeText={(v) => setForm({ ...form, quantity: v })} placeholder="0" keyboardType="numeric" />
          <Input label="Catatan" value={form.note} onChangeText={(v) => setForm({ ...form, note: v })} placeholder="Opsional" />
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.lg,
  },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textSecondary,
  },
  icon: { fontSize: 40 },
  requestCard: { gap: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  requestTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
    flex: 1,
  },
  requestMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  detailLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.primary,
  },
  // Figma HP (64:510): kartu "Permintaan masuk" + kartu "Aturan stok".
  inboxCard: { gap: spacing.md },
  inboxTitle: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  inboxItem: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  inboxMeta: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
    marginTop: 2,
  },
  inboxBadgeRow: { flexDirection: 'row', marginVertical: spacing.sm },
  inboxDivider: {
    height: 1,
    backgroundColor: colors.light.border,
    marginVertical: spacing.md,
  },
  ruleCard: {
    backgroundColor: colors.light.surfaceMuted,
    borderColor: colors.light.border,
    gap: spacing.xs,
  },
  ruleTitle: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  ruleText: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.light.maroon,
  },
  modalContent: { padding: spacing.md, gap: spacing.md },
  modalLabel: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  modalText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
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
});
