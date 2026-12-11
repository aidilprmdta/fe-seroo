// CrewShopeeFoodScreen — Pemesanan dari platform eksternal (ShopeeFood/Grab)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import Icon from '../../src/components/Icon';
import { useAuth } from '../../src/auth/AuthContext';
import { createCatalogApi } from '../../src/api/catalog';
import { createOrdersApi } from '../../src/api/orders';
import { createApiRequestWrapper } from '../../src/api/api';
import { colors, spacing, typography } from '../../src/theme/tokens';
import Card from '../../src/components/Card';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import AppShell from '../../src/components/AppShell';
import Modal from '../../src/components/Modal';
import Notice from '../../src/components/Notice';

// Figma 37:545/88:4: dua pil 156x32 per baris. Dua opsi tambahan dipertahankan
// karena pesanan ShopeeFood di lapangan juga dibayar tunai atau QRIS di outlet.
const PAYMENT_OPTIONS = [
  { key: 'SHOPEEFOOD_IN_APP', label: 'IN-APP' },
  { key: 'SHOPEEFOOD_COD', label: 'COD' },
  { key: 'CASH', label: 'TUNAI' },
  { key: 'QRIS', label: 'QRIS' },
];

// Figma 37:553–37:560: empat titik progres pada kartu "Status pesanan".
const HANDOFF_STEPS = ['Dicatat', 'Sedang dibuat', 'Siap diserahkan', 'Diserahkan ke driver'];

function formatRupiah(value) {
  if (!value) return '0';
  return Number(value).toLocaleString('id-ID');
}

export default function CrewShopeeFoodScreen() {
  const { selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;

  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    platformOrderNumber: '',
    quantity: '',
    paymentMethod: 'SHOPEEFOOD_IN_APP',
  });
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const loadCatalog = useCallback(async () => {
    if (!outletId) return;
    try {
      const catalogApi = createCatalogApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await catalogApi.getCatalog(outletId);
      setCatalog(data);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Katalog gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [outletId, apiRequest]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadCatalog();
    });
    return () => {
      active = false;
    };
  }, [loadCatalog]);

  const products = catalog?.data?.products ?? [];
  const flatVariants = products.flatMap((product) =>
    product.variants.map((variant) => ({ ...variant, productName: product.name })),
  );

  const handleSubmit = async () => {
    setError(null);
    if (!form.platformOrderNumber.trim()) {
      setError('Nomor pesanan platform wajib diisi.');
      return;
    }
    if (!selectedVariant) {
      setError('Pilih produk dan varian dari katalog.');
      return;
    }
    if (!(Number(form.quantity) > 0)) {
      setError('Jumlah harus lebih dari 0.');
      return;
    }

    try {
      setSaving(true);
      const ordersApi = createOrdersApi({ request: createApiRequestWrapper(apiRequest) });
      await ordersApi.createOrder(outletId, {
        platformOrderId: form.platformOrderNumber.trim(),
        recordedOffline: false,
        paymentMethod: form.paymentMethod,
        items: [
          {
            productVariantId: selectedVariant.id,
            quantity: Number(form.quantity),
            expectedVariantPrice: selectedVariant.price,
            addOns: [],
          },
        ],
      });
      setSaved(true);
      Alert.alert('Berhasil', 'Pesanan ShopeeFood berhasil disimpan sebagai pesanan POS berlabel ShopeeFood.');
      setForm({ platformOrderNumber: '', quantity: '', paymentMethod: 'SHOPEEFOOD_IN_APP' });
      setSelectedVariant(null);
    } catch (err) {
      setError(err?.message || 'Pesanan ShopeeFood gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      navRole="crew"
      active="menu"
      title="Pesanan ShopeeFood"
      subtitle="Sumber: ShopeeFood · Dicatat manual, tanpa sinkron otomatis."
      roleLabel="CREW · OUTLET"
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
    >
      {error && <Notice message={error} type="error" />}

      {!saved ? (
        <View style={styles.formCard}>
          <View style={styles.sourcePill}>
            <Text style={styles.sourcePillText}>SHOPEEFOOD</Text>
          </View>

          <Text style={styles.fieldLabel}>Nomor pesanan</Text>
          <Input
            value={form.platformOrderNumber}
            onChangeText={(v) => setForm({ ...form, platformOrderNumber: v })}
            placeholder="Masukkan ID order"
          />

          <Text style={styles.fieldLabel}>Menu dan ukuran</Text>
          <Pressable
            style={styles.fieldButton}
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Pilih produk dan ukuran"
          >
            <Text
              style={selectedVariant ? styles.fieldValue : styles.fieldPlaceholder}
              numberOfLines={1}
            >
              {selectedVariant
                ? `${selectedVariant.productName} · ${selectedVariant.name}`
                : 'Pilih produk dan ukuran'}
            </Text>
          </Pressable>

          <Text style={styles.fieldLabel}>Jumlah cup</Text>
          <Input
            value={form.quantity}
            onChangeText={(v) => setForm({ ...form, quantity: v })}
            placeholder="Masukkan jumlah"
            keyboardType="numeric"
          />

          <Text style={styles.fieldLabel}>Metode pembayaran pelanggan</Text>
          <View style={styles.paymentRow}>
            {PAYMENT_OPTIONS.map((option) => {
              const active = form.paymentMethod === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setForm({ ...form, paymentMethod: option.key })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.paymentOption, active && styles.paymentOptionActive]}
                >
                  <Text
                    style={[styles.paymentOptionText, active && styles.paymentOptionTextActive]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <BaseButton
            label="Simpan pesanan"
            onPress={handleSubmit}
            fullWidth
            size="lg"
            loading={saving}
            disabled={saving}
          />

          <Text style={styles.priceNote}>
            Total dihitung backend dari harga katalog. Pesanan tercatat sebagai pesanan POS dengan
            penanda sumber ShopeeFood.
          </Text>
        </View>
      ) : (
        <Card style={styles.successCard}>
          <View style={styles.successIcon}>
            <Icon name="checkmark-circle" size={24} color={colors.light.success} />
          </View>
          <Text style={styles.successTitle}>Pesanan tersimpan</Text>
          <Text style={styles.successSubtitle}>
            Pesanan ShopeeFood berhasil dicatat. Langkah berikutnya: serah terima ke driver.
          </Text>
        </Card>
      )}

      <View style={styles.handoffCard}>
        <Text style={styles.handoffTitle}>Status pesanan</Text>
        <View style={styles.steps}>
          {HANDOFF_STEPS.map((step) => (
            <View key={step} style={styles.step}>
              <View style={styles.stepDot} />
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.handoffNote}>
          Serah ke driver bukan bukti pembayaran pelanggan atau settlement outlet telah diterima.
        </Text>
        <Text style={styles.paymentState}>
          Status pembayaran pelanggan: mengikuti detail pada aplikasi ShopeeFood.
        </Text>

        <View style={styles.settlementRow}>
          <Text style={styles.settlementLabel}>Settlement outlet</Text>
          <View style={styles.settlementPill}>
            <Text style={styles.settlementPillText}>BELUM DIREKONSILIASI</Text>
          </View>
        </View>
        <Text style={styles.settlementHint}>
          Catat pendapatan sesuai angka pada aplikasi; rekonsiliasi outlet dilakukan terpisah.
        </Text>
      </View>

      <Modal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Menu dan ukuran"
        subtitle="Pilih dari katalog outlet ini."
      >
        {loading ? (
          <Text style={styles.fieldPlaceholder}>Memuat katalog…</Text>
        ) : flatVariants.length === 0 ? (
          <Text style={styles.fieldPlaceholder}>
            Tidak ada produk aktif untuk outlet ini.
          </Text>
        ) : (
          flatVariants.map((variant) => {
            const active = selectedVariant?.id === variant.id;
            return (
              <Pressable
                key={variant.id}
                onPress={() => {
                  setSelectedVariant(variant);
                  setPickerOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.pickerRow, active && styles.pickerRowActive]}
              >
                <Text style={styles.pickerText}>
                  {variant.productName} · {variant.name} · Rp {formatRupiah(variant.price)}
                </Text>
              </Pressable>
            );
          })
        )}
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg },
  // Figma 37:529: kartu form 354, radius 12, padding 12.
  formCard: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  sourcePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 12,
    height: 23,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 112,
    paddingHorizontal: 12,
  },
  sourcePillText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  fieldLabel: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  fieldButton: {
    height: 37,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  fieldValue: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textPrimary,
  },
  fieldPlaceholder: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  // Figma 37:545/88:4: pil 156x32 radius 12.
  paymentOption: {
    flex: 1,
    minWidth: 140,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.light.surfaceMuted,
  },
  paymentOptionActive: { backgroundColor: colors.light.primary },
  paymentOptionText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  paymentOptionTextActive: { color: colors.light.onPrimary },
  priceNote: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    lineHeight: 13,
    color: colors.light.textSecondary,
  },
  successCard: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  successIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.light.successSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    ...typography.fontFamily.semibold,
    fontSize: 16,
    color: colors.light.textPrimary,
  },
  successSubtitle: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textSecondary,
    textAlign: 'center',
  },
  // Figma 37:551: kartu status 354, radius 12, padding 12.
  handoffCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  handoffTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 13,
    color: colors.light.textPrimary,
  },
  steps: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  stepDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.light.primary },
  stepText: {
    ...typography.fontFamily.medium,
    fontSize: 8,
    lineHeight: 11,
    color: colors.light.textSecondary,
    textAlign: 'center',
  },
  handoffNote: {
    ...typography.fontFamily.regular,
    fontSize: 8.5,
    lineHeight: 12,
    color: colors.light.maroon,
  },
  paymentState: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  settlementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  settlementLabel: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  settlementPill: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 11,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 162,
    paddingHorizontal: 12,
  },
  settlementPillText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 8.5,
    color: colors.light.maroon,
  },
  settlementHint: {
    ...typography.fontFamily.regular,
    fontSize: 8.5,
    lineHeight: 12,
    color: colors.light.textSecondary,
  },
  pickerRow: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  pickerRowActive: {
    borderColor: colors.light.primary,
    backgroundColor: colors.light.surfaceMuted,
  },
  pickerText: {
    ...typography.fontFamily.medium,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
});
