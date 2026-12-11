// recipes/api.js — komposisi resep per varian produk (bahan baku + kuantitas).
// Kontrak: backend/src/recipes/routes.js (di-mount di /api/v1/recipes setelah prisma generate).
export function createRecipeApi({ request }) {
  return {
    async listIngredients() {
      const data = await request.get('/recipes/ingredients');
      return data?.data?.ingredients || [];
    },
    async getVariantRecipe(variantId) {
      const data = await request.get(`/recipes/variants/${encodeURIComponent(variantId)}`);
      return data?.data || null;
    },
    // Mengganti seluruh komposisi varian; item duplikat & kuantitas <= 0 ditolak server.
    async setVariantRecipe(variantId, items) {
      const data = await request.put(`/recipes/variants/${encodeURIComponent(variantId)}`, {
        items,
      });
      return data?.data || null;
    },
  };
}
