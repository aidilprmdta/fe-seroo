// AdminRecipesScreen — Owner Pusat: komposisi resep per varian produk
// Figma: 14 · Owner Pusat · Konfigurasi resep produk · Tablet (146:1042), 19 · Input komposisi (158:601)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import Icon from '../../src/components/Icon';
import { useAuth } from '../../src/auth/AuthContext';
import { createCatalogApi } from '../../src/api/catalog';
import { createRecipeApi } from '../../src/recipes/api';
import { createApiRequestWrapper } from '../../src/api/api';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';
import Card from '../../src/components/Card';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import Notice from '../../src/components/Notice';

export default function AdminRecipesScreen() {
  const { apiRequest } = useAuth();
  const router = useRouter();
  const [variants, setVariants] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [ingredientId, setIngredientId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [loading, setLoading] = useState(true);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const getRequest = useCallback(() => createApiRequestWrapper(apiRequest), [apiRequest]);

  const loadMasters = useCallback(async () => {
    try {
      const request = getRequest();
      const [catalogResult, ingredientsResult] = await Promise.allSettled([
        createCatalogApi({ request }).getAdminProducts(),
        createRecipeApi({ request }).listIngredients(),
      ]);
      const errors = [];

      if (catalogResult.status === 'fulfilled') {
        const products = catalogResult.value?.data?.products || [];
        setVariants(
          products.flatMap((product) =>
            (product.variants || [])
              .filter((variant) => variant.isActive !== false)
              .map((variant) => ({
                id: variant.id,
                productName: product.name,
                variantName: variant.name,
              })),
          ),
        );
      } else {
        setVariants([]);
        errors.push(catalogResult.reason?.message || 'Data katalog gagal dimuat.');
      }

      if (ingredientsResult.status === 'fulfilled') {
        setIngredients(ingredientsResult.value);
      } else {
        setIngredients([]);
        errors.push(ingredientsResult.reason?.message || 'Data bahan baku resep gagal dimuat.');
      }

      setError(errors.length > 0 ? errors.join(' ') : null);
    } catch (err) {
      setError(err?.message || 'Data katalog dan bahan baku gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [getRequest]);

  useEffect(() => {
    let active = true;
    // Pola rumah: hindari setState langsung di body effect.
    Promise.resolve().then(() => {
      if (active) loadMasters();
    });
    return () => {
      active = false;
    };
  }, [loadMasters]);

  const openVariant = useCallback(
    async (variant) => {
      setSelected(variant);
      setRecipeLoading(true);
      setError(null);
      setSuccess(null);
      setIngredientId('');
      setQuantity('');
      try {
        const recipe = await createRecipeApi({ request: getRequest() }).getVariantRecipe(
          variant.id,
        );
        setItems(
          (recipe?.items || []).map((item) => ({
            inventoryItemId: item.inventoryItemId,
            name: item.ingredientName || item.name || 'Bahan',
            unit: item.unit || '',
            quantity: item.quantity ?? '',
          })),
        );
      } catch (err) {
        setItems([]);
        setError(err?.message || 'Komposisi resep gagal dimuat.');
      } finally {
        setRecipeLoading(false);
      }
    },
    [getRequest],
  );

  const addIngredient = () => {
    setError(null);
    setSuccess(null);
    if (!ingredientId) {
      setError('Pilih bahan baku terlebih dahulu.');
      return;
    }
    if (!(Number(quantity) > 0)) {
      setError('Jumlah pemakaian harus lebih dari 0.');
      return;
    }
    if (items.some((item) => item.inventoryItemId === ingredientId)) {
      setError('Bahan ini sudah ada di resep. Hapus dulu bila ingin mengubah jumlahnya.');
      return;
    }
    const ingredient = ingredients.find((row) => row.id === ingredientId);
    setItems([
      ...items,
      {
        inventoryItemId: ingredientId,
        name: ingredient?.name || 'Bahan',
        unit: ingredient?.unit || '',
        quantity: String(Number(quantity)),
      },
    ]);
    setIngredientId('');
    setQuantity('');
  };

  const handleSave = async () => {
    if (!selected) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await createRecipeApi({ request: getRequest() }).setVariantRecipe(
        selected.id,
        items.map((item) => ({
          inventoryItemId: item.inventoryItemId,
          quantity: item.quantity,
        })),
      );
      setSuccess(`Resep ${selected.productName} ${selected.variantName} tersimpan.`);
    } catch (err) {
      setError(err?.message || 'Resep gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      navRole="ownerPusat"
      active="resep"
      title="Konfigurasi resep"
      subtitle="Tetapkan komposisi bahan per produk dan ukuran."
      roleLabel="OWNER PUSAT"
      outletLabel="AKSES GLOBAL"
      scopeLabel="AKSES GLOBAL"
      contentStyle={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {error && <Notice message={error} type="error" />}
        {success && <Notice message={success} type="success" />}

        {/* Figma 146:876: tautan ke master bahan baku pusat. */}
        <TouchableOpacity
          onPress={() => router.push('/admin/ingredients')}
          accessibilityRole="button"
          accessibilityLabel="Kelola master bahan baku"
        >
          <Text style={styles.masterLink}>Kelola master bahan baku →</Text>
        </TouchableOpacity>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
          </View>
        ) : variants.length === 0 ? (
          <EmptyState
            icon={<Icon name="grid-outline" size={40} />}
            title="Belum ada varian produk"
            subtitle="Tambahkan produk dan ukuran lewat Master menu sebelum menyusun resep."
          />
        ) : (
          <>
            <Text style={styles.sectionTitle}>Produk dan ukuran</Text>
            <Text style={styles.hint}>Nama produk mengikuti master katalog pusat.</Text>
            <View style={styles.chipRow}>
              {variants.map((variant) => (
                <TouchableOpacity
                  key={variant.id}
                  style={[styles.chip, selected?.id === variant.id && styles.chipActive]}
                  onPress={() => openVariant(variant)}
                  accessibilityRole="button"
                  accessibilityLabel={`Pilih resep ${variant.productName} ${variant.variantName}`}
                >
                  <Text
                    style={[styles.chipText, selected?.id === variant.id && styles.chipTextActive]}
                    numberOfLines={1}
                  >
                    {variant.productName} · {variant.variantName}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {selected ? (
          <>
            <Text style={styles.sectionTitle}>Resep dasar produk</Text>
            <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>
                {selected.productName} · {selected.variantName}
              </Text>
              <Badge label={`${items.length} bahan`} variant="info" size="sm" />
            </View>

            {recipeLoading ? (
              <ActivityIndicator size="small" color={colors.light.primary} />
            ) : items.length === 0 ? (
              // Figma 146:876: panel komposisi kosong.
              <View style={styles.emptyRecipe}>
                <Text style={styles.emptyRecipeTitle}>Komposisi belum dikonfigurasi</Text>
                <Text style={styles.hint}>
                  Tambahkan bahan dan takaran resmi untuk ukuran terpilih.
                </Text>
              </View>
            ) : (
              items.map((item) => (
                <View key={item.inventoryItemId} style={styles.itemRow}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.itemQty}>
                    {item.quantity} {item.unit}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(items.filter((row) => row.inventoryItemId !== item.inventoryItemId))
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus ${item.name} dari resep`}
                  >
                    <Text style={styles.removeText}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}

            <Text style={styles.fieldLabel}>Tambah bahan baku</Text>
            <View style={styles.chipRow}>
              {ingredients
                .filter((row) => !items.some((item) => item.inventoryItemId === row.id))
                .map((row) => (
                  <TouchableOpacity
                    key={row.id}
                    style={[styles.chip, ingredientId === row.id && styles.chipActive]}
                    onPress={() => setIngredientId(row.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Pilih bahan ${row.name}`}
                  >
                    <Text
                      style={[styles.chipText, ingredientId === row.id && styles.chipTextActive]}
                      numberOfLines={1}
                    >
                      {row.name}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
            {ingredients.length === 0 ? (
              <Text style={styles.hint}>
                Belum ada bahan baku aktif. Tambahkan lewat Master bahan baku.
              </Text>
            ) : null}
            <Input
              label="Jumlah pemakaian"
              value={quantity}
              onChangeText={setQuantity}
              placeholder="Contoh: 15"
              keyboardType="numeric"
            />
            <BaseButton
              label="+ Tambah komposisi bahan"
              onPress={addIngredient}
              variant="secondary"
              size="md"
              fullWidth
            />
            <BaseButton
              label="Simpan konfigurasi resep"
              onPress={handleSave}
              loading={saving}
              size="lg"
              fullWidth
            />
            <Text style={styles.hint}>
              Menyimpan konfigurasi mengganti seluruh komposisi varian ini. Stok otomatis hanya
              dapat dihitung setelah komposisi dan satuan disahkan.
            </Text>
          </Card>
          </>
        ) : variants.length > 0 ? (
          <Text style={styles.hint}>Pilih varian untuk melihat dan menyusun komposisinya.</Text>
        ) : null}
      </ScrollView>
    </AppShell>
  );
}
const styles = StyleSheet.create({
  container: { gap: spacing.md },
  scroll: { gap: spacing.md, paddingBottom: spacing.xl },
  loading: { padding: spacing.xl, alignItems: 'center' },
  sectionTitle: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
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
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  chipTextActive: { color: colors.light.onPrimary },
  card: { padding: spacing.lg, gap: spacing.md },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
    flex: 1,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.light.divider,
  },
  itemName: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
  },
  itemQty: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.maroon,
  },
  removeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.danger,
  },
  fieldLabel: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  hint: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
  // Figma 146:876: tautan master bahan baku + panel komposisi kosong.
  masterLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.maroon,
  },
  emptyRecipe: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  emptyRecipeTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
});


