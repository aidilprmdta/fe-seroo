// AdminIngredientsScreen — Owner Pusat: master bahan baku (global, bukan stok per outlet)
// Figma: 13 · Owner Pusat · Master bahan baku · Tablet (146:997)
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import Icon from '../../src/components/Icon';
import { useAuth } from '../../src/auth/AuthContext';
import { createInventoryApi } from '../../src/api/inventory';
import { createApiRequestWrapper } from '../../src/api/api';
import { colors, spacing, typography } from '../../src/theme/tokens';
import Card from '../../src/components/Card';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import Notice from '../../src/components/Notice';
import Modal from '../../src/components/Modal';
import { confirmAction } from '../../src/lib/confirm';

export default function AdminIngredientsScreen() {
  const { apiRequest } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Figma 146:851 (HP): form tambah bahan tampil inline, bukan modal seperti tablet.
  const isPhone = width < 768;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ name: '', unit: '' });
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const getApi = useCallback(
    () => createInventoryApi({ request: createApiRequestWrapper(apiRequest) }),
    [apiRequest],
  );

  const loadItems = useCallback(async () => {
    try {
      setItems(await getApi().listItems());
      setError(null);
    } catch (err) {
      setError(err?.message || 'Master bahan baku gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [getApi]);

  useEffect(() => {
    let active = true;
    // Pola rumah: hindari setState langsung di body effect.
    Promise.resolve().then(() => {
      if (active) loadItems();
    });
    return () => {
      active = false;
    };
  }, [loadItems]);

  const handleSave = async () => {
    setError(null);
    setSuccess(null);
    if (form.name.trim().length < 2 || !form.unit.trim()) {
      setError('Nama bahan minimal 2 karakter dan satuan wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await getApi().createItem({ name: form.name.trim(), unit: form.unit.trim() });
      setForm({ name: '', unit: '' });
      setModalVisible(false);
      setSuccess('Bahan baku berhasil ditambahkan.');
      await loadItems();
    } catch (err) {
      setError(err?.message || 'Bahan baku gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = async (item) => {
    setError(null);
    setSuccess(null);
    setBusyId(item.id);
    try {
      await getApi().updateItem(item.id, { isActive: !item.isActive });
      await loadItems();
    } catch (err) {
      setError(err?.message || 'Status bahan baku gagal diubah.');
    } finally {
      setBusyId(null);
    }
  };

  // Figma 146:997: hapus permanen hanya berhasil untuk bahan yang belum dipakai.
  const handleDelete = async (item) => {
    const ok = await confirmAction({
      title: 'Hapus bahan baku?',
      message: `${item.name} dihapus permanen dan tidak bisa dikembalikan. Bahan yang sudah dipakai stok, resep, waste, atau laporan kehilangan akan ditolak server; nonaktifkan saja.`,
      confirmLabel: 'Hapus permanen',
      destructive: true,
    });
    if (!ok) return;

    setBusyId(item.id);
    setError(null);
    setSuccess(null);
    try {
      await getApi().deleteItem(item.id);
      setSuccess(`Bahan ${item.name} dihapus permanen.`);
      await loadItems();
    } catch (err) {
      setError(err?.message || 'Bahan baku gagal dihapus.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      navRole="ownerPusat"
      active="bahan"
      title="Master bahan baku"
      subtitle="Daftar bahan baku pusat yang digunakan outlet."
      roleLabel="OWNER PUSAT"
      outletLabel="AKSES GLOBAL"
      scopeLabel="AKSES GLOBAL"
      contentStyle={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {error && <Notice message={error} type="error" />}
        {success && <Notice message={success} type="success" />}

        {/* Figma 146:851: batas wewenang pusat vs pencatatan jumlah per outlet. */}
        <View style={styles.scopeNote}>
          <Text style={styles.scopeNoteText}>
            Nama bahan dan satuan ditetapkan pusat. Manager mencatat jumlah persediaan per outlet.
          </Text>
        </View>

        {isPhone ? <Text style={styles.listHeading}>Daftar bahan baku</Text> : null}

        {!isPhone ? (
          <BaseButton
            label="Tambah bahan baku"
            onPress={() => {
              setForm({ name: '', unit: '' });
              setError(null);
              setSuccess(null);
              setModalVisible(true);
            }}
            size="lg"
            fullWidth
          />
        ) : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Icon name="cube-outline" size={40} />}
            title="Belum ada bahan baku terdaftar"
            subtitle="Tambahkan bahan resmi beserta satuan dasarnya sebelum menyusun resep."
          />
        ) : null}

        {!loading && items.length > 0
          ? items.map((item) => (
              <Card key={item.id} style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.itemMeta}>Satuan: {item.unit}</Text>
                  </View>
                  <Badge
                    label={item.isActive ? 'Aktif' : 'Nonaktif'}
                    variant={item.isActive ? 'success' : 'danger'}
                    size="sm"
                  />
                  <TouchableOpacity
                    onPress={() => toggleItem(item)}
                    disabled={busyId === item.id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      item.isActive
                        ? `Nonaktifkan bahan ${item.name}`
                        : `Aktifkan kembali bahan ${item.name}`
                    }
                  >
                    <Text style={styles.toggleText}>
                      {busyId === item.id ? '…' : item.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDelete(item)}
                    disabled={busyId === item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus permanen bahan ${item.name}`}
                  >
                    <Text style={styles.deleteText}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ))
          : null}

        <BaseButton
          label="Konfigurasi resep"
          onPress={() => router.push('/admin/recipes')}
          variant="secondary"
          size="md"
        />

        {isPhone ? (
          <>
            <Input
              label="Nama bahan baku"
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="Masukkan nama resmi"
              maxLength={120}
            />
            <Text style={styles.hint}>Nama bahan dipakai pada resep, stok, dan waste.</Text>
            <Input
              label="Satuan dasar"
              value={form.unit}
              onChangeText={(v) => setForm({ ...form, unit: v })}
              placeholder="gram / ml / pcs"
              maxLength={24}
            />
            <Text style={styles.hint}>
              Gunakan satuan konsisten pada resep dan stok outlet.
            </Text>
            <BaseButton
              label="Simpan bahan baku"
              onPress={handleSave}
              loading={saving}
              fullWidth
              size="lg"
            />
            <View style={styles.scopeNote}>
              <Text style={styles.scopeNoteText}>
                Hindari membuat duplikat nama bahan dengan satuan berbeda.
              </Text>
            </View>
          </>
        ) : (
          <Text style={styles.hint}>
            Bahan baku nonaktif tidak muncul saat menyusun resep atau mencatat stok baru, tetapi
            riwayat lama tetap tersimpan.
          </Text>
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        onClose={() => {
          if (!saving) setModalVisible(false);
        }}
        title="Tambah bahan baku"
        subtitle="Nama dan satuan berlaku untuk seluruh outlet."
        footer={
          <BaseButton
            label="Simpan bahan baku"
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <View style={styles.modalContent}>
          {error && <Notice message={error} type="error" />}
          <Input
            label="Nama bahan"
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
            placeholder="Contoh: Bubuk Teh"
            maxLength={120}
          />
          <Input
            label="Satuan"
            value={form.unit}
            onChangeText={(v) => setForm({ ...form, unit: v })}
            placeholder="gram / ml / pcs"
            maxLength={24}
          />
          <Text style={styles.hint}>
            Satuan dipakai pada resep, stok masuk, penyesuaian, dan waste. Periksa dulu sebelum
            menyimpan.
          </Text>
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  scroll: { gap: spacing.md, paddingBottom: spacing.xl },
  loading: { padding: spacing.xl, alignItems: 'center' },
  itemCard: { padding: spacing.lg },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemInfo: { flex: 1 },
  itemName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  itemMeta: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  toggleText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.primary,
  },
  deleteText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.danger,
  },
  hint: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
  modalContent: { padding: spacing.md, gap: spacing.md },
  // Figma 146:851: kartu cakupan (soft) + heading daftar di HP.
  scopeNote: {
    padding: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.light.surfaceMuted,
  },
  scopeNoteText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textPrimary,
  },
  listHeading: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
});
