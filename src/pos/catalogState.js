// Pure helpers for POS Crew catalog mapping and validation against backend contract.

export function parseCatalogResponse(response, expectedOutletId) {
  const payload = response?.data ?? response;

  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(payload.products) ||
    !Array.isArray(payload.addOns)
  ) {
    throw new Error('Respons katalog dari server tidak sesuai kontrak.');
  }

  if (
    expectedOutletId &&
    typeof payload.outletId === 'string' &&
    payload.outletId !== expectedOutletId
  ) {
    throw new Error('Data katalog tidak sesuai dengan outlet aktif.');
  }

  const products = payload.products
    .filter((product) => product && product.isActive !== false && product.isAvailable !== false)
    .map((product) => {
      const variants = Array.isArray(product.variants)
        ? product.variants
            .filter((variant) => variant && variant.isActive !== false)
            .map((variant) => ({
              id: variant.id,
              name: variant.name,
              price: variant.price,
              isActive: variant.isActive !== false,
            }))
        : [];

      return {
        id: product.id,
        name: product.name,
        category: product.category ?? null,
        imageUrl: product.imageUrl ?? null,
        isAvailable: product.isAvailable !== false,
        variants,
      };
    })
    .filter((product) => product.variants.length > 0);

  const addOns = payload.addOns
    .filter((addOn) => addOn && addOn.isActive !== false)
    .map((addOn) => ({
      id: addOn.id,
      name: addOn.name,
      price: addOn.price,
    }));

  return {
    outletId: payload.outletId ?? expectedOutletId ?? null,
    products,
    addOns,
  };
}

export function filterProducts(products, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return products;
  return products.filter((product) =>
    [product.name, product.category]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(needle)),
  );
}

// Ringkasan harga varian untuk tile katalog: "Regular 10K · Large 12K".
export function formatVariantSummary(variants) {
  return (Array.isArray(variants) ? variants : [])
    .map((variant) => `${variant.name} ${shortPrice(variant.price)}`)
    .join(' · ');
}

function shortPrice(value) {
  const price = Number(value) || 0;
  if (price >= 1000 && price % 1000 === 0) return `${price / 1000}K`;
  return price.toLocaleString('id-ID');
}
