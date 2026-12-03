// Helper format katalog Admin Pusat. Dipisah dari layar supaya bisa diuji
// tanpa React Native (lihat mobile/tests/admin-mitra-api.test.js).

export function formatRupiah(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return Math.round(num).toLocaleString("id-ID");
}

// Produk yang tampil di master menu: yang sudah dihapus (nonaktif) disembunyikan.
export function activeProducts(products = []) {
  return products.filter((product) => product.isActive !== false);
}

// Kolom "Ukuran": "Medium · Large".
export function sizeLine(product) {
  const variants = product?.variants ?? [];
  if (variants.length === 0) return "-";
  return variants.map((variant) => variant.name).join(" · ");
}

// Kolom "Harga": nominal resmi, atau "Menunggu harga resmi" bila belum ada.
export function priceColumn(product) {
  const variants = (product?.variants ?? []).filter(
    (variant) => variant.price !== null && variant.price !== undefined,
  );
  if (variants.length === 0) return "Menunggu harga resmi";
  return variants.map((variant) => `Rp ${formatRupiah(variant.price)}`).join(" · ");
}

// Baris ringkas untuk layar sempit: ukuran + harga dalam satu baris.
export function productPriceLine(product) {
  const variants = product?.variants ?? [];
  if (variants.length === 0) return "Belum ada ukuran & harga";
  return `${sizeLine(product)} · ${priceColumn(product)}`;
}

// Panel "Harga topping": topping dikelompokkan per harga.
export function toppingSummary(addOns = []) {
  if (addOns.length === 0) return "Belum ada topping terdaftar.";
  const groups = new Map();
  addOns.forEach((addOn) => {
    const key = String(Math.round(Number(addOn.price) || 0));
    groups.set(key, [...(groups.get(key) ?? []), addOn.name]);
  });
  return Array.from(groups.entries())
    .map(([price, names]) => `${names.join("/")} Rp ${formatRupiah(price)}`)
    .join(" · ");
}
