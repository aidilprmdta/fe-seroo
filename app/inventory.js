// InventoryScreen — stok aktif + form Stok Masuk / Stok Sesuai
// Figma: 03 · Manager · Inventaris · Tablet (298:6894)
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  useWindowDimensions,
} from 'react-native';
import Icon from '../src/components/Icon';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { createInventoryApi } from '../src/api/inventory';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import { stockStatus } from '../src/inventory/stockHistory';
import ListItem from '../src/components/ListItem';
import BaseButton from '../src/components/BaseButton';
import Input from '../src/components/Input';
import Notice from '../src/components/Notice';
import Modal from '../src/components/Modal';
import Badge from '../src/components/Badge';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';

function uuidv4() {
  const bytes = Crypto.getRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function InventoryScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection.activeOutletId;
  const activeRole = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection.activeRole;
  const isOwner = activeRole === 'OWNER_MITRA' || activeRole === 'OWNER';
  const navRole = navRoleForRole(activeRole);
  const canMutateStock = activeRole === 'MANAGER';
  const roleLabel = activeRole || 'MANAGER';
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  // Figma 37:672: Crew di HP hanya melihat status, tanpa jumlah persediaan rinci.
  const crewPhone = activeRole === 'CREW' && !isTablet;
  // Figma 26:849: Owner Mitra di HP melihat ringkasan persediaan read-only.
  const ownerPhone = isOwner && !isTablet;

  const [stocks, setStocks] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [mode, setMode] = useState('IN');
  const [inventoryItemId, setInventoryItemId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [direction, setDirection] = useState('INCREASE');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const loadStock = useCallback(async () => {
    try {
      const inventoryApi = createInventoryApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await inventoryApi.getStock(outletId, { page: 1, pageSize: 50 });
      const items = data?.data?.stocks || [];
      setStocks(items);
      return items;
    } catch (err) {
      setError(err?.message || 'Stok gagal dimuat.');
      setStocks([]);
      return [];
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId]);

  const loadMovements = useCallback(async () => {
    try {
      const api = createInventoryApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.getStockMovements(outletId, { pageSize: 50 });
      setMovements(data?.data?.movements || []);
    } catch {
      // riwayat bersifat opsional
    }
  }, [outletId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadStock();
        loadMovements();
      }
    });
    return () => {
      active = false;
    };
  }, [loadStock, loadMovements]);

  // Satuan dasar hanya ditampilkan: backend menolak field tambahan (schema .strict()).
  const selectedUnit =
    stocks.find((item) => (item.inventoryItemId ?? item.id) === inventoryItemId)?.unit || '';

  const openModal = useCallback(async (nextMode) => {
    setMode(nextMode);
    setQuantity('');
    setDirection('INCREASE');
    setNote('');
    setError(null);
    // Muat ulang daftar item supaya modal tidak kosong bila muat awal gagal.
    const items = await loadStock();
    setInventoryItemId(items[0]?.inventoryItemId ?? '');
    setModalVisible(true);
  }, [loadStock]);

  const handleSubmit = useCallback(async () => {
    setError(null);
    if (!inventoryItemId.trim()) {
      setError('Pilih item stok terlebih dahulu.');
      return;
    }
    if (!(Number(quantity) > 0)) {
      setError('Jumlah harus lebih dari nol.');
      return;
    }
    if (mode === 'ADJUSTMENT' && !note.trim()) {
      setError('Alasan penyesuaian wajib diisi.');
      return;
    }

    const payload = {
      clientTransactionId: uuidv4(),
      inventoryItemId: inventoryItemId.trim(),
      type: mode,
      quantity: String(Number(quantity)),
      ...(mode === 'ADJUSTMENT'
        ? { direction, note: note.trim() }
        : note.trim()
          ? { note: note.trim() }
          : {}),
    };

    setSubmitting(true);
    try {
      const api = createInventoryApi({ request: createApiRequestWrapper(apiRequest) });
      if (mode === 'ADJUSTMENT') {
        await api.createStockAdjustment(outletId, payload);
      } else {
        await api.createStockReceipt(outletId, payload);
      }
      Alert.alert('Berhasil', 'Pergerakan stok berhasil dicatat.');
      setModalVisible(false);
      loadStock();
      loadMovements();
    } catch (err) {
      setError(err?.message || 'Pergerakan stok gagal disimpan.');
    } finally {
      setSubmitting(false);
    }
  }, [inventoryItemId, quantity, mode, direction, note, outletId, loadStock, loadMovements]);

  return (
    <AppShell
      navRole={navRole}
      active="stok"
      title={ownerPhone ? 'Persediaan outlet' : crewPhone ? 'Status stok' : 'Inventaris outlet'}
      subtitle={
        ownerPhone
          ? 'Jumlah, satuan, dan status mengikuti master persediaan outlet.'
          : crewPhone
            ? 'Status bahan minuman saja, tanpa jumlah persediaan rinci.'
            : isOwner
              ? 'Memantau jumlah, satuan, batas minimum, dan pergerakan stok.'
              : 'Manager melihat jumlah, satuan, batas minimum, dan pergerakan stok.'
      }
      roleLabel={roleLabel}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
    >
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              loadStock();
              loadMovements();
            }}
          />
        }
      >
        {error && !modalVisible && <Notice message={error} type="error" />}

        {canMutateStock && (
          <View style={styles.actionsCard}>
            <View style={[styles.actions, !isTablet && styles.actionsRow]}>
              <View style={styles.actionSlot}>
                <BaseButton
                  label="Stok masuk"
                  onPress={() => openModal('IN')}
                  fullWidth
                  size="lg"
                  variant="primary"
                />
              </View>
              <View style={styles.actionSlot}>
                <BaseButton
                  label="Penyesuaian"
                  onPress={() => openModal('ADJUSTMENT')}
                  fullWidth
                  size="lg"
                  variant="secondary"
                />
              </View>
            </View>
          </View>
        )}

        {isTablet && <Text style={styles.sectionTitle}>Daftar barang</Text>}
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.text}>Memuat stok…</Text>
          </View>
        ) : stocks.length === 0 ? (
          <EmptyState
            icon={<Icon name="cube-outline" size={40} />}
            title="Belum ada data stok"
            subtitle="Stok muncul setelah Stok masuk dicatat untuk outlet ini."
          />
        ) : isTablet ? (
          <View style={styles.table}>
            <View style={styles.headRow}>
              <Text style={[styles.headCell, styles.colName]}>Barang</Text>
              <Text style={[styles.headCell, styles.colUnit]}>Satuan</Text>
              <Text style={[styles.headCell, styles.colQty]}>Sisa</Text>
              <Text style={[styles.headCell, styles.colMin]}>Minimum</Text>
              <Text style={[styles.headCell, styles.colStatus]}>Status</Text>
              <Text style={[styles.headCell, styles.colAction]}>Aksi</Text>
            </View>
            {stocks.map((item) => {
              const status = stockStatus(item);
              return (
                <View key={item.inventoryItemId} style={styles.tableRow}>
                  <Text style={[styles.cellName, styles.colName]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.cell, styles.colUnit]} numberOfLines={1}>
                    {item.unit || '—'}
                  </Text>
                  <Text style={[styles.cell, styles.colQty]}>{item.quantity || 0}</Text>
                  <Text style={[styles.cell, styles.colMin]}>{item.minimumQuantity || '—'}</Text>
                  <View style={styles.colStatus}>
                    <Badge label={status.label} variant={status.tone} size="sm" />
                  </View>
                  <TouchableOpacity
                    style={styles.colAction}
                    onPress={() =>
                      router.push({
                        pathname: '/inventory-detail',
                        params: { id: item.inventoryItemId },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Buka detail ${item.name}`}
                  >
                    <Text style={styles.cellAction}>DETAIL</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : crewPhone ? (
          <>
            <View style={styles.stockCard}>
              <View style={styles.stockHead}>
                <Text style={styles.stockTitle}>Ketersediaan outlet</Text>
                <View style={styles.noQtyBadge}>
                  <Text style={styles.noQtyBadgeText}>TANPA JUMLAH</Text>
                </View>
              </View>
              {stocks.map((item, index) => {
                const status = stockStatus(item);
                return (
                  <View key={item.inventoryItemId}>
                    {index > 0 ? <View style={styles.stockDivider} /> : null}
                    <TouchableOpacity
                      style={styles.stockRow}
                      onPress={() =>
                        router.push({
                          pathname: '/inventory-detail',
                          params: { id: item.inventoryItemId },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Buka detail ${item.name}, status ${status.label}`}
                    >
                      <Text style={styles.stockName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Badge label={status.label} variant={status.tone} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>

            <View style={styles.stockHelp}>
              <Text style={styles.stockHelpText}>
                Hubungi Manager jika bahan Menipis atau Habis.
              </Text>
            </View>

            <BaseButton
              label="Ajukan permintaan stok"
              onPress={() => router.push('/stock-requests')}
              fullWidth
              size="lg"
            />
          </>
        ) : ownerPhone ? (
          // Figma HP (26:849): kartu "Ringkasan persediaan" + kartu "Riwayat pergerakan".
          <>
            <View style={styles.stockCard}>
              <View style={styles.stockHead}>
                <Text style={styles.stockTitle}>Ringkasan persediaan</Text>
              </View>
              {stocks.map((item, index) => {
                const status = stockStatus(item);
                return (
                  <View key={item.inventoryItemId}>
                    {index > 0 ? <View style={styles.stockDivider} /> : null}
                    <TouchableOpacity
                      style={styles.stockRow}
                      onPress={() =>
                        router.push({
                          pathname: '/inventory-detail',
                          params: { id: item.inventoryItemId },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Buka detail ${item.name}, ${item.quantity || 0} ${item.unit || ''}, status ${status.label}`}
                    >
                      <View style={styles.ownerItemBlock}>
                        <Text style={styles.stockName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.ownerQty}>
                          {item.quantity || 0} {item.unit || ''}
                        </Text>
                      </View>
                      <Badge label={status.label} variant={status.tone} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
            <View style={styles.stockCard}>
              <Text style={styles.stockTitle}>Riwayat pergerakan</Text>
              <Text style={styles.ownerHistoryText}>
                Penerimaan · Pemakaian · Waste · Penyesuaian
              </Text>
              <View style={styles.ownerReadOnlyPill}>
                <Text style={styles.ownerReadOnlyText}>BACA SAJA</Text>
              </View>
            </View>
          </>
        ) : (
          // Figma HP (26:425): kartu "Daftar barang" + pill OUTLET INI + tabel
          // Barang / Jumlah-satuan / Status. Tablet memakai tabel 6 kolom di atas.
          <View style={styles.recordsCard}>
            <View style={styles.recordsHeader}>
              <Text style={styles.recordsTitle}>Daftar barang</Text>
              <View style={styles.scopePill}>
                <Text style={styles.scopePillText}>OUTLET INI</Text>
              </View>
            </View>
            <View style={styles.hpHeadRow}>
              <Text style={[styles.headCell, styles.hpColName]}>Barang</Text>
              <Text style={[styles.headCell, styles.hpColQty]}>Jumlah / satuan</Text>
              <Text style={[styles.headCell, styles.hpColStatus]}>Status</Text>
            </View>
            {stocks.map((item) => {
              const status = stockStatus(item);
              return (
                <TouchableOpacity
                  key={item.inventoryItemId}
                  style={styles.hpRow}
                  onPress={() =>
                    router.push({
                      pathname: '/inventory-detail',
                      params: { id: item.inventoryItemId },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Buka detail ${item.name}, status ${status.label}`}
                >
                  <Text style={[styles.cellName, styles.hpColName]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.cell, styles.hpColQty]} numberOfLines={1}>
                    {item.quantity || 0} {item.unit || ''}
                  </Text>
                  <View style={styles.hpColStatus}>
                    <Badge label={status.label} variant={status.tone} size="sm" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        {isTablet && (
          <>
            <Text style={styles.sectionTitle}>Mutasi Stok</Text>
            {movements.length === 0 ? (
              <EmptyState
                icon={<Icon name="cube-outline" size={40} />}
                title="Belum ada mutasi"
                subtitle="Mutasi stok akan muncul setelah dicatat."
              />
            ) : (
              movements.map((item) => (
                <ListItem
                  key={item.id}
                  title={`${item.inventoryItem?.name || item.inventoryItemId || 'Item'} · ${item.type}`}
                  subtitle={`${item.quantity} · ${item.note || 'Tanpa catatan'}`}
                  right={<Badge label={(item.createdAt || '').slice(0, 10)} />}
                />
              ))
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title={mode === 'IN' ? 'Catat stok masuk' : 'Penyesuaian stok'}
        subtitle={
          mode === 'IN'
            ? 'Stok bertambah berdasarkan jumlah aktual yang diterima.'
            : 'Setiap perubahan jumlah wajib memiliki alasan dan tersimpan di riwayat.'
        }
        footer={
          <BaseButton
            label={mode === 'IN' ? 'Simpan stok masuk' : 'Simpan penyesuaian'}
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        }
      >
        <View style={styles.modalContent}>
          {error && <Notice message={error} type="error" />}

          <Text style={styles.modalLabel}>Barang</Text>
          <View style={styles.itemChips}>
            {stocks.map((item, idx) => {
              const itemId = item.inventoryItemId ?? item.id ?? `inv-${idx}`;
              return (
                <TouchableOpacity
                  key={itemId}
                  style={[styles.chip, inventoryItemId === itemId && styles.chipActive]}
                  onPress={() => setInventoryItemId(itemId)}
                >
                  <Text style={[styles.chipText, inventoryItemId === itemId && styles.chipTextActive]}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {stocks.length === 0 ? (
            <Text style={styles.text}>
              Belum ada item stok di outlet ini. Item muncul setelah stok masuk dicatat, atau daftar
              stok gagal dimuat: tutup lalu buka kembali formulir ini.
            </Text>
          ) : null}
          {/* Frame "Satuan dasar": satuan mengikuti master bahan baku, jadi hanya ditampilkan. */}
          {selectedUnit ? (
            <Text style={styles.modalLabel}>Satuan dasar · {selectedUnit}</Text>
          ) : null}
          <Input
            label={mode === 'IN' ? 'Jumlah diterima' : 'Jumlah'}
            value={quantity}
            onChangeText={setQuantity}
            placeholder={mode === 'IN' ? 'Hitung jumlah aktual' : 'Masukkan jumlah dan satuan'}
            keyboardType="numeric"
          />

          {mode === 'ADJUSTMENT' && (
            <>
              <Text style={styles.modalLabel}>Jenis perubahan</Text>
              <View style={styles.roleRow}>
                {[
                  { value: 'INCREASE', label: 'Tambah' },
                  { value: 'DECREASE', label: 'Kurangi' },
                ].map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.chip, direction === option.value && styles.chipActive]}
                    onPress={() => setDirection(option.value)}
                  >
                    <Text style={[styles.chipText, direction === option.value && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Input
                label="Alasan wajib"
                value={note}
                onChangeText={setNote}
                placeholder="Jelaskan hasil pemeriksaan"
              />
              <Text style={styles.modalNote}>
                Riwayat menyimpan jumlah sebelum, sesudah, waktu, pelaku, dan alasan.
              </Text>
            </>
          )}
          {mode === 'IN' && (
            <Input
              label="Keterangan selisih"
              value={note}
              onChangeText={setNote}
              placeholder="Wajib jika jumlah berbeda"
            />
          )}
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.sm, justifyContent: 'center' },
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
  actionsCard: {
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  actions: { flexDirection: 'column', gap: spacing.sm },
  actionsRow: { flexDirection: 'row' },
  actionSlot: { flex: 1 },
  // Figma HP (26:425): kartu "Daftar barang" dengan pill OUTLET INI.
  recordsCard: {
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: 12,
    padding: 13,
    gap: spacing.sm,
  },
  recordsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordsTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 15,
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
  hpHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 7,
    backgroundColor: colors.light.background,
  },
  hpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  hpColName: { flex: 13 },
  hpColQty: { flex: 12 },
  hpColStatus: { flex: 5, alignItems: 'flex-end' },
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
  // Figma "03 · Manager · Inventaris · Tablet": tabel 962px, header 36, baris 54.
  table: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    padding: 15,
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
    minHeight: 54,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  cell: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  cellName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.maroon,
  },
  cellAction: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.primary,
  },
  colName: { flex: 20 },
  colUnit: { flex: 8 },
  colQty: { flex: 12 },
  colMin: { flex: 12 },
  colStatus: { flex: 14 },
  colAction: { flex: 10, justifyContent: 'center' },
  modalContent: { padding: spacing.md, gap: spacing.md },
  // Frame "Penyesuaian stok" (26:506): catatan audit di bawah field.
  modalNote: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.light.textPrimary,
  },
  modalLabel: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  itemChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  roleRow: { flexDirection: 'row', gap: spacing.sm },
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
  // Figma 37:693: kartu "Ketersediaan outlet" 354, radius 12, padding 12.
  stockCard: {
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  stockHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  stockTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  noQtyBadge: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 12,
    height: 23,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  noQtyBadgeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  stockDivider: { height: 1, backgroundColor: colors.light.border },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  stockName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.textPrimary,
    flexShrink: 1,
  },
  // Figma 37:720: kartu bantuan 58px.
  stockHelp: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    paddingVertical: 16,
    paddingHorizontal: spacing.md,
  },
  stockHelpText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.maroon,
    textAlign: 'center',
  },
  // Figma 26:849: baris persediaan owner (nama + jumlah · satuan, badge status kanan).
  ownerItemBlock: { flexShrink: 1, gap: 2 },
  ownerQty: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  ownerHistoryText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  ownerReadOnlyPill: {
    alignSelf: 'flex-start',
    height: 25,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: colors.light.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerReadOnlyText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
});
