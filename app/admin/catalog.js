// AdminCatalogScreen — Master menu Seroo (Owner Pusat / Admin Pusat)
// Figma: 07 · Owner Pusat · Handphone
//   02 · Owner Pusat · Master katalog  -> daftar ringkas + tombol Tambah produk
//   03 · Owner Pusat · Atur harga dan varian -> modal harga per produk
//
// Aturan bisnis: nama produk, ukuran, dan harga dikelola Owner Pusat dan berlaku
// global; Manager hanya mengatur ketersediaan menu per outlet (layar terpisah).

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../../src/auth/AuthContext";
import Notice from "../../src/components/Notice";
import PrimaryButton from "../../src/components/PrimaryButton";
import AppShell from "../../src/components/AppShell";
import Badge from "../../src/components/Badge";
import { createCatalogAdminApi } from "../../src/catalog/api";
import { getOutletLabel } from "../../src/auth/routePolicy";
import {
  activeProducts,
  priceColumn,
  productPriceLine,
  sizeLine,
  toppingSummary,
} from "../../src/catalog/format";
import { colors, spacing, typography, radii } from "../../src/theme/tokens";

function changedVariants(product, priceInputs) {
  return (product?.variants ?? []).filter((variant) => {
    const raw = priceInputs[variant.id];
    if (raw === undefined || raw === "") return false;
    return Number(raw) !== Math.round(Number(variant.price) || 0);
  });
}

export default function AdminCatalogScreen() {
  const { user, selection, apiRequest, notice: authNotice } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const outletId = selection?.activeOutletId ?? null;
  const isAdminPusat = (user?.memberships ?? []).some(
    (membership) => membership.role === "ADMIN_PUSAT",
  );
  const outletName = getOutletLabel(user, outletId);
  // Admin Pusat mengelola produk global; Owner Mitra hanya menu outletnya.
  const scopeOutletId = isAdminPusat ? null : outletId;
  const scopeFields = scopeOutletId ? { outletId: scopeOutletId } : {};
  const canEdit = (product) =>
    isAdminPusat || (Boolean(product.outletId) && product.outletId === outletId);

  const api = useMemo(
    () => createCatalogAdminApi({ request: apiRequest }),
    [apiRequest],
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [catalog, setCatalog] = useState({ products: [], addOns: [] });

  // Modal tambah produk
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [prodName, setProdName] = useState("");
  const [prodCategory, setProdCategory] = useState("Minuman");
  const [prodDesc, setProdDesc] = useState("");
  const [prodImageUrl, setProdImageUrl] = useState("");
  const [regPrice, setRegPrice] = useState("10000");
  const [lrgPrice, setLrgPrice] = useState("13000");
  const [savingProduct, setSavingProduct] = useState(false);

  // Modal atur harga & varian
  const [priceProduct, setPriceProduct] = useState(null);
  const [priceInputs, setPriceInputs] = useState({});
  const [savingPrice, setSavingPrice] = useState(false);

  // Modal ganti gambar & konfirmasi hapus
  const [imageProduct, setImageProduct] = useState(null);
  const [imageInput, setImageInput] = useState("");
  const [savingImage, setSavingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCatalog(scopeOutletId);
      setCatalog(res);
    } catch (err) {
      setError(err.message || "Gagal memuat katalog brand.");
    } finally {
      setLoading(false);
    }
  }, [api, scopeOutletId]);

  useEffect(() => {
    let active = true;
    // Pola rumah: hindari setState langsung di body effect.
    Promise.resolve().then(() => {
      if (active) loadCatalog();
    });
    return () => {
      active = false;
    };
  }, [loadCatalog]);

  // Topping dikelompokkan per harga, seperti panel "Harga topping" di Figma.
  const toppingText = useMemo(
    () => toppingSummary(catalog.addOns),
    [catalog.addOns],
  );

  const products = useMemo(
    () => activeProducts(catalog.products),
    [catalog.products],
  );

  const openPriceEditor = (product) => {
    setError(null);
    setSuccessMsg(null);
    setPriceInputs(
      Object.fromEntries(
        (product.variants ?? []).map((variant) => [
          variant.id,
          String(Math.round(Number(variant.price) || 0)),
        ]),
      ),
    );
    setPriceProduct(product);
  };

  const closePriceEditor = () => {
    setPriceProduct(null);
    setPriceInputs({});
  };

  const openImageEditor = (product) => {
    setError(null);
    setSuccessMsg(null);
    setImageInput(product.imageUrl ?? "");
    setImageProduct(product);
  };

  const closeImageEditor = () => {
    setImageProduct(null);
    setImageInput("");
  };

  const handleSaveImage = async () => {
    if (!imageProduct) return;
    const imageUrl = imageInput.trim();
    setSavingImage(true);
    setError(null);
    try {
      await api.updateProduct(imageProduct.id, { imageUrl, ...scopeFields });
      closeImageEditor();
      setSuccessMsg(
        imageUrl
          ? "Link gambar produk berhasil diperbarui."
          : "Gambar produk berhasil dihapus.",
      );
      await loadCatalog();
    } catch (err) {
      setError(err.message || "Gagal memperbarui gambar produk.");
    } finally {
      setSavingImage(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeletingProduct(true);
    setError(null);
    try {
      await api.updateProduct(deleteTarget.id, { isActive: false, ...scopeFields });
      setDeleteTarget(null);
      setSuccessMsg(
        `${deleteTarget.name} dihapus dari daftar menu dan katalog POS.`,
      );
      await loadCatalog();
    } catch (err) {
      setError(err.message || "Gagal menghapus produk.");
    } finally {
      setDeletingProduct(false);
    }
  };

  const handleCreateProduct = async () => {
    if (!prodName.trim()) {
      setError("Nama produk wajib diisi.");
      return;
    }
    setSavingProduct(true);
    setError(null);
    try {
      await api.createProduct({
        name: prodName.trim(),
        category: prodCategory.trim(),
        description: prodDesc.trim() || undefined,
        imageUrl: prodImageUrl.trim() || undefined,
        variants: [
          { name: "Regular", price: regPrice },
          { name: "Large", price: lrgPrice },
        ],
        ...scopeFields,
      });
      setShowAddProductModal(false);
      setProdName("");
      setProdDesc("");
      setProdImageUrl("");
      setSuccessMsg("Produk dan harga baru berhasil ditambahkan untuk seluruh outlet.");
      await loadCatalog();
    } catch (err) {
      setError(err.message || "Gagal menambahkan produk.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSavePrices = async () => {
    if (!priceProduct) return;
    for (const variant of priceProduct.variants ?? []) {
      const raw = priceInputs[variant.id];
      if (raw === undefined || raw === "") {
        setError(`Harga ${variant.name} wajib diisi.`);
        return;
      }
      if (!Number.isFinite(Number(raw)) || Number(raw) < 0) {
        setError(`Harga ${variant.name} harus berupa angka 0 atau lebih.`);
        return;
      }
    }
    const changes = changedVariants(priceProduct, priceInputs);
    if (changes.length === 0) {
      setError("Tidak ada harga yang berubah.");
      return;
    }
    setSavingPrice(true);
    setError(null);
    try {
      for (const variant of changes) {
        await api.updateVariant(variant.id, {
          price: priceInputs[variant.id],
          ...scopeFields,
        });
      }
      closePriceEditor();
      setSuccessMsg("Harga varian berhasil diperbarui dan berlaku di seluruh outlet.");
      await loadCatalog();
    } catch (err) {
      setError(err.message || "Gagal memperbarui harga.");
    } finally {
      setSavingPrice(false);
    }
  };

  const hasPriceChanges = changedVariants(priceProduct, priceInputs).length > 0;

  return (
    <AppShell
      navRole={isAdminPusat ? "ownerPusat" : "ownerMitra"}
      active="menu"
      title={isAdminPusat ? "Master menu Seroo" : "Menu & harga outlet"}
      subtitle={
        isAdminPusat
          ? "Produk dan ukuran dikelola pusat. Harga berlaku sebagai master dan tersimpan sebagai snapshot."
          : `Menu dan harga untuk ${outletName}. Produk pusat hanya bisa dilihat.`
      }
      roleLabel={isAdminPusat ? "OWNER PUSAT" : "OWNER MITRA"}
      outletLabel={isAdminPusat ? "AKSES GLOBAL" : outletName}
      scopeLabel={isAdminPusat ? "AKSES GLOBAL" : outletName}
    >
      <View style={styles.container}>
        {authNotice ? <Notice type="info">{authNotice}</Notice> : null}
        {error ? <Notice type="error">{error}</Notice> : null}
        {successMsg ? <Notice type="success">{successMsg}</Notice> : null}

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.loadingText}>Memuat master menu...</Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>
                  {products.length} {isAdminPusat ? "produk" : "menu"} minuman
                </Text>
                {isWide ? (
                  <PrimaryButton
                    label="Tambah produk"
                    onPress={() => {
                      setError(null);
                      setSuccessMsg(null);
                      setShowAddProductModal(true);
                    }}
                  />
                ) : null}
              </View>

              {products.length === 0 ? (
                <Text style={styles.emptyText}>Belum ada menu produk terdaftar.</Text>
              ) : isWide ? (
                <View style={styles.table}>
                  <View style={[styles.row, styles.rowFirst, styles.tableHeadRow]}>
                    <Text style={[styles.colName, styles.colHead]}>Produk</Text>
                    <Text style={[styles.colSize, styles.colHead]}>Ukuran</Text>
                    <Text style={[styles.colStatus, styles.colHead]}>Status</Text>
                    <Text style={[styles.colPrice, styles.colHead]}>Harga</Text>
                    <Text style={[styles.colActions, styles.colHead]}>Aksi</Text>
                  </View>
                  {products.map((product) => (
                    <View key={product.id} style={styles.row}>
                      <Text style={styles.colName} numberOfLines={1}>
                        {product.name}
                      </Text>
                      <Text style={styles.colSize} numberOfLines={1}>
                        {sizeLine(product)}
                      </Text>
                      <View style={styles.colStatus}>
                        <Badge
                          variant={product.isActive ? "success" : "danger"}
                          size="sm"
                          label={product.isActive ? "AKTIF" : "NONAKTIF"}
                        />
                      </View>
                      <Text style={styles.colPrice} numberOfLines={1}>
                        {priceColumn(product)}
                      </Text>
                      <View style={styles.colActions}>
                        {canEdit(product) ? (
                          <>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Atur harga ${product.name}`}
                              onPress={() => openPriceEditor(product)}
                            >
                              <Text style={styles.editLink}>Harga</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Ganti gambar ${product.name}`}
                              onPress={() => openImageEditor(product)}
                            >
                              <Text style={styles.editLink}>Gambar</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Hapus ${product.name}`}
                              onPress={() => setDeleteTarget(product)}
                            >
                              <Text style={styles.deleteLink}>Hapus</Text>
                            </Pressable>
                          </>
                        ) : (
                          <Text style={styles.readOnlyNote}>Produk pusat</Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.table}>
                  {products.map((product, index) => (
                    <View
                      key={product.id}
                      style={[styles.row, styles.rowNarrow, index === 0 && styles.rowFirst]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          canEdit(product)
                            ? `Atur harga ${product.name}`
                            : `${product.name} produk pusat`
                        }
                        onPress={
                          canEdit(product)
                            ? () => openPriceEditor(product)
                            : undefined
                        }
                        style={styles.rowTopLine}
                      >
                        <View style={styles.rowMain}>
                          <Text style={styles.rowName} numberOfLines={1}>
                            {product.name}
                          </Text>
                          <Text style={styles.rowMeta} numberOfLines={1}>
                            {productPriceLine(product)}
                          </Text>
                        </View>
                        <Badge
                          variant={product.isActive ? "success" : "danger"}
                          size="sm"
                          label={product.isActive ? "AKTIF" : "NONAKTIF"}
                        />
                      </Pressable>
                      <View style={styles.rowActions}>
                        {canEdit(product) ? (
                          <>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Atur harga ${product.name}`}
                              onPress={() => openPriceEditor(product)}
                            >
                              <Text style={styles.editLink}>Harga</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Ganti gambar ${product.name}`}
                              onPress={() => openImageEditor(product)}
                            >
                              <Text style={styles.editLink}>Gambar</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Hapus ${product.name}`}
                              onPress={() => setDeleteTarget(product)}
                            >
                              <Text style={styles.deleteLink}>Hapus</Text>
                            </Pressable>
                          </>
                        ) : (
                          <Text style={styles.readOnlyNote}>Produk pusat</Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {!isWide ? (
                <View style={styles.addProductRow}>
                  <PrimaryButton
                    label="Tambah produk"
                    onPress={() => {
                      setError(null);
                      setSuccessMsg(null);
                      setShowAddProductModal(true);
                    }}
                  />
                </View>
              ) : null}
            </View>

            {isAdminPusat ? (
              // Figma 26:1019: kartu "Aturan master katalog" menggantikan bilah footer.
              <View style={styles.ruleCard}>
                <Text style={styles.ruleTitle}>Aturan master katalog</Text>
                <Text style={styles.ruleText}>
                  Owner Pusat mengelola nama produk, ukuran, dan harga. Manager hanya mengatur
                  ketersediaan menu per outlet.
                </Text>
                <View style={styles.rulePill}>
                  <Text style={styles.rulePillText}>
                    {catalog.addOns.length
                      ? `${catalog.addOns.length} TOPPING BERLAKU UNTUK SEMUA MENU`
                      : "BELUM ADA TOPPING TERDAFTAR"}
                  </Text>
                </View>
                <Text style={styles.ruleAddOns}>
                  {catalog.addOns.length
                    ? catalog.addOns.map((addOn) => addOn.name).join(" · ")
                    : "Belum ada topping terdaftar."}
                </Text>
                <Text style={styles.ruleFootnote}>
                  Harga add-on masih menunggu konfirmasi Seroo.
                </Text>
              </View>
            ) : (
              <View style={styles.footerBand}>
                <Text style={styles.footerBandText}>
                  Semua topping berlaku untuk seluruh produk:{" "}
                  {catalog.addOns.length
                    ? catalog.addOns.map((addOn) => addOn.name).join(" · ")
                    : "belum ada topping terdaftar"}
                  . Harga add-on menunggu konfirmasi. Manager hanya mengatur
                  ketersediaan per outlet.
                </Text>
              </View>
            )}
          </>
        )}

        {/* Modal Tambah produk */}
        <Modal
          visible={showAddProductModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowAddProductModal(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Tambah produk</Text>
              <Text style={styles.modalSubtitle}>
                {isAdminPusat
                  ? "Produk baru langsung masuk katalog POS seluruh outlet mitra."
                  : `Produk baru hanya berlaku untuk ${outletName}.`}
              </Text>

              <Text style={styles.fieldLabel}>Nama produk *</Text>
              <TextInput
                style={styles.input}
                placeholder="Masukkan nama resmi produk"
                value={prodName}
                onChangeText={setProdName}
              />
              <Text style={styles.fieldHint}>Nama mengikuti katalog resmi Seroo.</Text>

              <Text style={styles.fieldLabel}>Kategori</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Kopi / Teh / Special"
                value={prodCategory}
                onChangeText={setProdCategory}
              />
              <Text style={styles.fieldHint}>
                Kategori digunakan untuk pengelompokan menu.
              </Text>

              <Text style={styles.fieldLabel}>Deskripsi produk</Text>
              <TextInput
                style={styles.input}
                placeholder="Deskripsi singkat produk"
                value={prodDesc}
                onChangeText={setProdDesc}
              />

              <Text style={styles.fieldLabel}>URL gambar menu (opsional)</Text>
              <TextInput
                style={styles.input}
                placeholder="https://..."
                value={prodImageUrl}
                onChangeText={setProdImageUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Text style={styles.sectionLabel}>Ukuran dan harga</Text>
              <View style={styles.priceRow}>
                <View style={styles.priceCol}>
                  <Text style={styles.fieldLabel}>Harga Regular (Rp) *</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={regPrice}
                    onChangeText={setRegPrice}
                  />
                </View>
                <View style={styles.priceCol}>
                  <Text style={styles.fieldLabel}>Harga Large (Rp) *</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={lrgPrice}
                    onChangeText={setLrgPrice}
                  />
                </View>
              </View>

              <View style={styles.modalActionRow}>
                <PrimaryButton
                  label="Batal"
                  secondary
                  onPress={() => setShowAddProductModal(false)}
                />
                <PrimaryButton
                  label={savingProduct ? "Menyimpan..." : "Simpan produk"}
                  disabled={savingProduct}
                  onPress={handleCreateProduct}
                />
              </View>
            </View>
          </View>
        </Modal>


        {/* Modal ganti link gambar */}
        <Modal
          visible={Boolean(imageProduct)}
          transparent
          animationType="fade"
          onRequestClose={closeImageEditor}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Ganti gambar produk</Text>
              <Text style={styles.modalSubtitle}>
                Tempel link gambar menu. Kosongkan lalu simpan untuk menghapus gambar.
              </Text>

              <Text style={styles.fieldLabel}>Link gambar</Text>
              <TextInput
                style={styles.input}
                placeholder="https://..."
                value={imageInput}
                onChangeText={setImageInput}
                autoCapitalize="none"
                autoCorrect={false}
              />

              {imageInput.trim() ? (
                <Image
                  source={{ uri: imageInput.trim() }}
                  style={styles.imagePreview}
                  resizeMode="cover"
                />
              ) : null}

              <View style={styles.modalActionCol}>
                <PrimaryButton
                  label={savingImage ? "Menyimpan..." : "Simpan gambar"}
                  disabled={savingImage}
                  onPress={handleSaveImage}
                />
                <PrimaryButton label="Batal" secondary onPress={closeImageEditor} />
              </View>
            </View>
          </View>
        </Modal>

        {/* Konfirmasi hapus produk */}
        <Modal
          visible={Boolean(deleteTarget)}
          transparent
          animationType="fade"
          onRequestClose={() => setDeleteTarget(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Hapus produk?</Text>
              <Text style={styles.modalSubtitle}>
                {deleteTarget?.name} akan dihapus dari daftar menu dan katalog POS
                seluruh outlet. Riwayat transaksi yang sudah tercatat tetap tersimpan.
              </Text>

              <View style={styles.modalActionCol}>
                <PrimaryButton
                  label={deletingProduct ? "Menghapus..." : "Hapus produk"}
                  disabled={deletingProduct}
                  onPress={handleDeleteProduct}
                />
                <PrimaryButton
                  label="Batal"
                  secondary
                  onPress={() => setDeleteTarget(null)}
                />
              </View>
            </View>
          </View>
        </Modal>

        {/* Modal atur harga dan varian */}
        <Modal
          visible={Boolean(priceProduct)}
          transparent
          animationType="fade"
          onRequestClose={closePriceEditor}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Atur harga dan varian</Text>
              <Text style={styles.modalSubtitle}>
                Harga mengikuti daftar menu resmi Seroo.
              </Text>

              <Text style={styles.sectionLabel}>Konfigurasi produk</Text>

              <Text style={styles.fieldLabel}>Produk</Text>
              <View style={styles.productPill}>
                {priceProduct?.imageUrl ? (
                  <Image
                    source={{ uri: priceProduct.imageUrl }}
                    style={styles.productPillPhoto}
                    resizeMode="cover"
                  />
                ) : null}
                <Text style={styles.productPillName} numberOfLines={1}>
                  {priceProduct?.name}
                </Text>
              </View>

              <View style={styles.sizeChipRow}>
                {(priceProduct?.variants ?? []).map((variant) => (
                  <View key={variant.id} style={styles.sizeChip}>
                    <Text style={styles.sizeChipText}>{variant.name}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.priceGrid}>
                {(priceProduct?.variants ?? []).map((variant) => (
                  <View key={variant.id} style={styles.priceGridCol}>
                    <Text style={styles.fieldLabel}>Harga {variant.name}</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      placeholder="Masukkan harga resmi"
                      value={priceInputs[variant.id] ?? ""}
                      onChangeText={(text) =>
                        setPriceInputs((prev) => ({
                          ...prev,
                          [variant.id]: text.replace(/[^0-9]/g, ""),
                        }))
                      }
                    />
                  </View>
                ))}
              </View>

              <View style={styles.snapshotBand}>
                <Text style={styles.snapshotBandText}>
                  Harga akan menjadi snapshot pada transaksi.
                </Text>
              </View>

              <Text style={styles.sectionLabel}>Harga topping</Text>
              <Text style={styles.ruleNote}>
                Ketersediaan dan harga add-on masih menunggu konfirmasi.
              </Text>
              <View style={styles.toppingPanel}>
                <Text style={styles.toppingPanelText}>{toppingText}</Text>
              </View>
              <Badge variant="warning" size="sm" label="MENUNGGU KONFIRMASI" />

              <View style={styles.modalActionCol}>
                <PrimaryButton
                  label={savingPrice ? "Menyimpan..." : "Simpan perubahan harga"}
                  disabled={savingPrice || !hasPriceChanges}
                  onPress={handleSavePrices}
                />
                <PrimaryButton label="Batal" secondary onPress={closePriceEditor} />
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </AppShell>
  );
}


const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  loadingBox: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  loadingText: {
    ...typography.fontFamily.regular,
    color: colors.light.textSecondary,
    fontSize: 14,
  },
  card: {
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap",
  },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 16,
    color: colors.light.textPrimary,
  },
  emptyText: {
    ...typography.fontFamily.regular,
    fontSize: 13,
    color: colors.light.textSecondary,
  },
  table: {
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    overflow: "hidden",
  },
  tableHeadRow: {
    backgroundColor: colors.light.surfaceMuted,
  },
  colHead: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  colName: {
    flex: 2.2,
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.medium,
    fontSize: 13,
    color: colors.light.textPrimary,
  },
  colSize: {
    flex: 1.1,
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  colStatus: {
    flex: 0.8,
    alignItems: "flex-start",
  },
  colPrice: {
    flex: 1.6,
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.medium,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  colActions: {
    flex: 1.4,
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: spacing.md,
  },
  editLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.primary,
  },
  deleteLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.danger,
  },
  readOnlyNote: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textTertiary,
  },
  footerBand: {
    backgroundColor: colors.light.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  footerBandText: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.light.textSecondary,
  },
  // Figma 26:1019 (HP owner pusat): tombol tambah di dalam kartu + kartu aturan.
  addProductRow: { marginTop: spacing.sm },
  ruleCard: {
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  ruleTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 15,
    color: colors.light.textPrimary,
  },
  ruleText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 17,
    color: colors.light.textSecondary,
  },
  rulePill: {
    alignSelf: "flex-start",
    height: 24,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.light.surfaceMuted,
    justifyContent: "center",
  },
  rulePillText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.maroon,
  },
  ruleAddOns: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textPrimary,
  },
  ruleFootnote: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    fontStyle: "italic",
    color: colors.light.textSecondary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.light.divider,
  },
  rowFirst: {
    borderTopWidth: 0,
  },
  rowNarrow: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: spacing.xs,
  },
  rowTopLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  rowMeta: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  ruleNote: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textTertiary,
  },
  sectionLabel: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.textPrimary,
    marginTop: spacing.sm,
  },
  snapshotBand: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  snapshotBandText: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.medium,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  priceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  priceGridCol: {
    flexBasis: "46%",
    flexGrow: 1,
    gap: spacing.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.light.overlay,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
  },
  modalBox: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: colors.light.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modalTitle: {
    ...typography.fontFamily.display,
    fontSize: 18,
    fontWeight: typography.weights.bold,
    color: colors.light.textPrimary,
  },
  modalSubtitle: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  fieldLabel: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
    marginTop: spacing.xs,
  },
  // Figma 158:275: hint di bawah field form produk.
  fieldHint: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  priceRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  priceCol: {
    flex: 1,
  },
  productPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  productPillPhoto: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceMuted,
  },
  imagePreview: {
    width: "100%",
    height: 140,
    borderRadius: radii.md,
    backgroundColor: colors.light.surfaceMuted,
  },
  productPillName: {
    flex: 1,
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.medium,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  sizeChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  sizeChip: {
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  sizeChipText: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.medium,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.light.textPrimary,
  },
  toppingPanel: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  toppingPanelText: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.light.textPrimary,
  },
  modalActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalActionCol: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});

